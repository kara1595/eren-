import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Platform,
  Dimensions,
  Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import { captureRef } from 'react-native-view-shot';
import { Audio } from 'expo-av';
import { AVPlaybackStatus } from 'expo-av';
import * as Speech from 'expo-speech';

const { width, height } = Dimensions.get('window');

// Get backend URL from environment
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

console.log('BACKEND_URL:', BACKEND_URL);

type Screen = 'welcome' | 'home' | 'profile' | 'zodiacSelection' | 'palmReading' | 'coffeeReading' | 'result' | 'history' | 'support' | 'adWatch';

interface Reading {
  id: string;
  reading_type: string;
  interpretation: string;
  timestamp: string;
  image_base64: string;
}

interface UserData {
  id: string;
  name: string;
  email: string | null;
  points: number;
  fortune_count: number;
  profile_image_base64: string | null;
}

interface Zodiac {
  id: string;
  name: string;
  icon: string;
  dates: string;
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('welcome');
  const [userName, setUserName] = useState('');
  const [userId, setUserId] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPoints, setUserPoints] = useState(0);
  const [fortuneCount, setFortuneCount] = useState(0);
  const [profileImage, setProfileImage] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [interpretation, setInterpretation] = useState('');
  const [readingType, setReadingType] = useState<'palm' | 'coffee'>('palm');
  const [history, setHistory] = useState<Reading[]>([]);
  const [supportMessage, setSupportMessage] = useState('');
  const [adWatching, setAdWatching] = useState(false);
  const [adCountdown, setAdCountdown] = useState(5);
  const viewShotRef = React.useRef<View>(null);
  
  // Audio player states
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioPosition, setAudioPosition] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [selectedZodiac, setSelectedZodiac] = useState<Zodiac | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [showZodiacModal, setShowZodiacModal] = useState(false);

  const zodiacSigns: Zodiac[] = [
    { id: 'aries', name: 'Koç ♈', icon: '♈', dates: '21 Mart - 20 Nisan' },
    { id: 'taurus', name: 'Boğa ♉', icon: '♉', dates: '21 Nisan - 21 Mayıs' },
    { id: 'gemini', name: 'İkizler ♊', icon: '♊', dates: '22 Mayıs - 21 Haziran' },
    { id: 'cancer', name: 'Yengeç ♋', icon: '♋', dates: '22 Haziran - 22 Temmuz' },
    { id: 'leo', name: 'Aslan ♌', icon: '♌', dates: '23 Temmuz - 22 Ağustos' },
    { id: 'virgo', name: 'Başak ♍', icon: '♍', dates: '23 Ağustos - 22 Eylül' },
    { id: 'libra', name: 'Terazi ♎', icon: '♎', dates: '23 Eylül - 22 Ekim' },
    { id: 'scorpio', name: 'Akrep ♏', icon: '♏', dates: '23 Ekim - 22 Kasım' },
    { id: 'sagittarius', name: 'Yay ♐', icon: '♐', dates: '23 Kasım - 21 Aralık' },
    { id: 'capricorn', name: 'Oğlak ♑', icon: '♑', dates: '22 Aralık - 20 Ocak' },
    { id: 'aquarius', name: 'Kova ♒', icon: '♒', dates: '21 Ocak - 19 Şubat' },
    { id: 'pisces', name: 'Balık ♓', icon: '♓', dates: '20 Şubat - 20 Mart' },
  ];

  const getZodiacColors = (zodiacId: string) => {
    const colors: { [key: string]: string[] } = {
      aries: ['#ff4444', '#cc0000'],
      taurus: ['#8b0000', '#2b0000'],
      gemini: ['#ffa500', '#ff8c00'],
      cancer: ['#c0c0c0', '#e8e8e8'],
      leo: ['#ffd700', '#ffb700'],
      virgo: ['#556b2f', '#6b4423'],
      libra: ['#ffb6c1', '#ffc0cb'],
      scorpio: ['#800020', '#1a0000'],
      sagittarius: ['#6a0dad', '#4169e1'],
      capricorn: ['#696969', '#8b7355'],
      aquarius: ['#00bfff', '#20b2aa'],
      pisces: ['#5f9ea0', '#3cb371'],
    };
    return colors[zodiacId] || ['#4a148c', '#6a1b9a'];
  };

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      const storedUserId = await AsyncStorage.getItem('userId');
      const storedUserName = await AsyncStorage.getItem('userName');
      if (storedUserId && storedUserName) {
        setUserId(storedUserId);
        setUserName(storedUserName);
        await fetchUserData(storedUserId);
        setCurrentScreen('home');
      }
    } catch (error) {
      console.error('Error checking user:', error);
    }
  };

  const fetchUserData = async (uid: string) => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/user/${uid}`);
      if (response.data.success) {
        const user: UserData = response.data.user;
        setUserPoints(user.points);
        setFortuneCount(user.fortune_count);
        setUserEmail(user.email || '');
        setProfileImage(user.profile_image_base64);
      }
    } catch (error) {
      console.error('Error fetching user data:', error);
    }
  };

  const handleRegister = async () => {
    if (!userName.trim()) {
      Alert.alert('Hata', 'Lütfen bir isim girin');
      return;
    }

    setIsLoading(true);
    try {
      console.log('Registering user with URL:', `${BACKEND_URL}/api/register`);
      const response = await axios.post(`${BACKEND_URL}/api/register`, {
        name: userName.trim(),
      });

      console.log('Registration response:', response.data);

      if (response.data.success) {
        await AsyncStorage.setItem('userId', response.data.user_id);
        await AsyncStorage.setItem('userName', response.data.name);
        setUserId(response.data.user_id);
        setUserPoints(response.data.points);
        setFortuneCount(response.data.fortune_count);
        setCurrentScreen('home');
      } else {
        Alert.alert('Hata', 'Kayıt başarısız oldu');
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      console.error('Error details:', error.response?.data || error.message);
      Alert.alert('Hata', `Kayıt sırasında bir hata oluştu: ${error.response?.data?.detail || error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const requestPermissions = async () => {
    if (Platform.OS !== 'web') {
      const { status: cameraStatus } = await ImagePicker.requestCameraPermissionsAsync();
      const { status: mediaStatus } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      
      if (cameraStatus !== 'granted' || mediaStatus !== 'granted') {
        Alert.alert('İzin Gerekli', 'Kamera ve galeri erişimi için izin vermeniz gerekmektedir.');
        return false;
      }
    }
    return true;
  };

  const pickImageFromCamera = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setSelectedImage(result.assets[0].base64);
      }
    } catch (error) {
      console.error('Camera error:', error);
      Alert.alert('Hata', 'Kamera açılırken bir hata oluştu');
    }
  };

  const pickImageFromGallery = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setSelectedImage(result.assets[0].base64);
      }
    } catch (error) {
      console.error('Gallery error:', error);
      Alert.alert('Hata', 'Galeri açılırken bir hata oluştu');
    }
  };

  const pickProfileImage = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.5,
        base64: true,
      });

      if (!result.canceled && result.assets[0].base64) {
        setProfileImage(result.assets[0].base64);
        await updateProfile(result.assets[0].base64, null);
      }
    } catch (error) {
      console.error('Profile image error:', error);
      Alert.alert('Hata', 'Fotoğraf seçilirken bir hata oluştu');
    }
  };

  const updateProfile = async (image: string | null, email: string | null) => {
    setIsLoading(true);
    try {
      const payload: any = { user_id: userId };
      if (image !== null) payload.profile_image_base64 = image;
      if (email !== null) payload.email = email;

      const response = await axios.post(`${BACKEND_URL}/api/update-profile`, payload);
      
      if (response.data.success) {
        Alert.alert('Başarılı', 'Profil güncellendi!');
        if (email !== null) setUserEmail(email);
      }
    } catch (error: any) {
      console.error('Profile update error:', error);
      Alert.alert('Hata', 'Profil güncellenirken bir hata oluştu');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitReading = async () => {
    if (!selectedImage) {
      Alert.alert('Hata', 'Lütfen bir fotoğraf seçin');
      return;
    }

    if (!selectedZodiac) {
      Alert.alert('Burç Seçimi Gerekli', 'Lütfen burcunuzu seçin');
      return;
    }

    setIsLoading(true);
    try {
      const endpoint = readingType === 'palm' ? '/api/palm-reading' : '/api/coffee-reading';
      const response = await axios.post(`${BACKEND_URL}${endpoint}`, {
        user_id: userId,
        image_base64: selectedImage,
        reading_type: readingType,
        zodiac: selectedZodiac.name,
      });

      if (response.data.success === false && response.data.error === 'insufficient_points') {
        Alert.alert(
          'Puan Yetersiz! 🎯',
          `${response.data.message}\n\nGerekli: ${response.data.required_points} puan\nMevcut: ${response.data.current_points} puan\n\nReklam izleyerek puan kazanabilirsiniz!`,
          [
            { text: 'İptal', style: 'cancel' },
            { text: 'Reklam İzle', onPress: () => setCurrentScreen('adWatch') }
          ]
        );
        return;
      }

      if (response.data.success) {
        setInterpretation(response.data.interpretation);
        setUserPoints(prev => prev + response.data.points_earned);
        setFortuneCount(response.data.fortune_count);
        setCurrentScreen('result');
        
        Alert.alert(
          '🎉 Tebrikler!',
          `+${response.data.points_earned} puan kazandınız!\n\nToplam Falınız: ${response.data.fortune_count}`
        );
      }
    } catch (error: any) {
      console.error('Reading error:', error);
      Alert.alert('Hata', 'Fal yorumu alınırken bir hata oluştu');
    } finally {
      setIsLoading(false);
    }
  };

  const loadHistory = async () => {
    setIsLoading(true);
    try {
      const response = await axios.get(`${BACKEND_URL}/api/history/${userId}`);
      if (response.data.success) {
        setHistory(response.data.readings);
        setCurrentScreen('history');
      }
    } catch (error) {
      console.error('History error:', error);
      Alert.alert('Hata', 'Geçmiş yüklenirken bir hata oluştu');
    } finally {
      setIsLoading(false);
    }
  };

  const handleWatchAd = async () => {
    setAdWatching(true);
    setAdCountdown(5);
    
    const timer = setInterval(() => {
      setAdCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          completeAdWatch();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const completeAdWatch = async () => {
    try {
      const response = await axios.post(`${BACKEND_URL}/api/watch-ad`, {
        user_id: userId,
      });

      if (response.data.success) {
        setUserPoints(response.data.points);
        setAdWatching(false);
        Alert.alert('🎉 Tebrikler!', `+${response.data.earned} puan kazandınız!\n\nToplam Puanınız: ${response.data.points}`);
        setCurrentScreen('home');
      }
    } catch (error) {
      console.error('Ad watch error:', error);
      Alert.alert('Hata', 'Puan eklenirken bir hata oluştu');
      setAdWatching(false);
    }
  };

  const handleSendSupport = async () => {
    if (!supportMessage.trim()) {
      Alert.alert('Hata', 'Lütfen bir mesaj yazın');
      return;
    }

    if (!userEmail.trim()) {
      Alert.alert('Hata', 'Lütfen önce profilinizde e-posta adresinizi ekleyin');
      return;
    }

    setIsLoading(true);
    try {
      const response = await axios.post(`${BACKEND_URL}/api/support`, {
        user_id: userId,
        user_name: userName,
        user_email: userEmail,
        message: supportMessage.trim(),
      });

      if (response.data.success) {
        Alert.alert('✅ Başarılı', response.data.message);
        setSupportMessage('');
        setCurrentScreen('home');
      }
    } catch (error) {
      console.error('Support error:', error);
      Alert.alert('Hata', 'Mesaj gönderilirken bir hata oluştu');
    } finally {
      setIsLoading(false);
    }
  };

  const resetReading = () => {
    Speech.stop();
    setIsSpeaking(false);
    setSelectedImage(null);
    setInterpretation('');
    setCurrentScreen('home');
  };

  const handleSpeak = async () => {
    if (isSpeaking) {
      Speech.stop();
      setIsSpeaking(false);
    } else {
      setIsSpeaking(true);
      // Daha iyi ses kalitesi için ayarlar
      const speechOptions: any = {
        language: 'tr-TR',
        pitch: 1.1,
        rate: 0.75,
        onDone: () => setIsSpeaking(false),
        onStopped: () => setIsSpeaking(false),
        onError: (error: any) => {
          console.error('Speech error:', error);
          setIsSpeaking(false);
          Alert.alert('Hata', 'Sesli okuma başlatılamadı');
        },
      };

      Speech.speak(interpretation, speechOptions);
    }
  };

  const handleShare = async () => {
    try {
      // İzin kontrolü
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('İzin Gerekli', 'Galeri erişimi için izin vermeniz gerekmektedir.');
        return;
      }

      if (!viewShotRef.current) {
        Alert.alert('Hata', 'Ekran görüntüsü alınamadı');
        return;
      }

      // Ekran görüntüsü al
      const uri = await captureRef(viewShotRef, {
        format: 'png',
        quality: 1,
      });

      // Paylaş
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: 'Falınızı Paylaşın',
      });
    } catch (error) {
      console.error('Share error:', error);
      Alert.alert('Hata', 'Paylaşım sırasında bir hata oluştu');
    }
  };

  const getFreeFortunesLeft = () => {
    return Math.max(0, 3 - fortuneCount);
  };

  // Welcome Screen
  if (currentScreen === 'welcome') {
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.welcomeContent}>
            <Ionicons name="moon" size={80} color="#ffd700" style={styles.moonIcon} />
            <Text style={styles.welcomeTitle}>Fal Dünyasına Hoş Geldiniz</Text>
            <Text style={styles.welcomeSubtitle}>Geleceğinizi keşfedin</Text>
            
            <View style={styles.goldLine} />
            
            <TextInput
              style={styles.input}
              placeholder="İsminizi veya takma adınızı girin"
              placeholderTextColor="#8b8b9a"
              value={userName}
              onChangeText={setUserName}
            />
            
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleRegister}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#1a1a2e" />
              ) : (
                <Text style={styles.primaryButtonText}>Başla</Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </LinearGradient>
    );
  }

  // Home Screen
  if (currentScreen === 'home') {
    const freeLeft = getFreeFortunesLeft();
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setCurrentScreen('profile')}>
              {profileImage ? (
                <Image
                  source={{ uri: `data:image/jpeg;base64,${profileImage}` }}
                  style={styles.profileIconImage}
                />
              ) : (
                <Ionicons name="person-circle" size={40} color="#ffd700" />
              )}
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={styles.greeting}>Merhaba, {userName}</Text>
              <View style={styles.pointsContainer}>
                <Ionicons name="star" size={16} color="#ffd700" />
                <Text style={styles.pointsText}>{userPoints} Puan</Text>
              </View>
            </View>
            <TouchableOpacity onPress={loadHistory}>
              <Ionicons name="time-outline" size={28} color="#ffd700" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.goldLine} />

          {freeLeft > 0 && (
            <View style={styles.freeFortunesBanner}>
              <Ionicons name="gift" size={24} color="#ffd700" />
              <Text style={styles.freeFortunesText}>
                {freeLeft} Ücretsiz Falınız Kaldı! 🎁
              </Text>
            </View>
          )}

          {/* Burç Seçici */}
          <TouchableOpacity 
            style={styles.zodiacSelector}
            onPress={() => setShowZodiacModal(true)}
          >
            <View style={styles.zodiacSelectorInner}>
              <Ionicons name="sparkles" size={24} color="#ffd700" />
              <Text style={styles.zodiacSelectorText}>
                {selectedZodiac ? selectedZodiac.name : 'Burcunuzu Seçin'}
              </Text>
              <Ionicons name="chevron-down" size={24} color="#ffd700" />
            </View>
          </TouchableOpacity>
          
          <Text style={styles.homeTitle}>Hangi falınıza bakalım?</Text>
          
          <TouchableOpacity
            style={styles.fortuneCard}
            onPress={() => {
              setReadingType('palm');
              setCurrentScreen('palmReading');
            }}
          >
            <LinearGradient
              colors={['#4a148c', '#6a1b9a', '#7b1fa2']}
              style={styles.cardGradient}
            >
              <Ionicons name="hand-left" size={60} color="#ffd700" />
              <Text style={styles.cardTitle}>El Falı</Text>
              <Text style={styles.cardDescription}>Avuç içinizdeki çizgiler geleceğinizi anlatıyor</Text>
              <View style={styles.cardFooter}>
                <Text style={styles.cardPoints}>+10 Puan</Text>
                {fortuneCount >= 3 && <Text style={styles.cardCost}>30 Puan</Text>}
              </View>
              <View style={styles.goldLine} />
            </LinearGradient>
          </TouchableOpacity>
          
          <TouchableOpacity
            style={styles.fortuneCard}
            onPress={() => {
              setReadingType('coffee');
              setCurrentScreen('coffeeReading');
            }}
          >
            <LinearGradient
              colors={['#1b5e20', '#2e7d32', '#388e3c']}
              style={styles.cardGradient}
            >
              <Ionicons name="cafe" size={60} color="#ffd700" />
              <Text style={styles.cardTitle}>Kahve Falı</Text>
              <Text style={styles.cardDescription}>Fincanınızdaki şekiller sırlarınızı açığa çıkarıyor</Text>
              <View style={styles.cardFooter}>
                <Text style={styles.cardPoints}>+5 Puan</Text>
                {fortuneCount >= 3 && <Text style={styles.cardCost}>30 Puan</Text>}
              </View>
              <View style={styles.goldLine} />
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => setCurrentScreen('adWatch')}
            >
              <Ionicons name="play-circle" size={24} color="#ffd700" />
              <Text style={styles.actionButtonText}>Reklam İzle{'\n'}+15 Puan</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => setCurrentScreen('support')}
            >
              <Ionicons name="chatbubbles" size={24} color="#ffd700" />
              <Text style={styles.actionButtonText}>Destek</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Burç Seçim Modal */}
        <Modal
          visible={showZodiacModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowZodiacModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Burcunuzu Seçin ✨</Text>
                <TouchableOpacity onPress={() => setShowZodiacModal(false)}>
                  <Ionicons name="close-circle" size={32} color="#ffd700" />
                </TouchableOpacity>
              </View>
              <ScrollView style={styles.zodiacList}>
                {zodiacSigns.map((zodiac) => {
                  const colors = getZodiacColors(zodiac.id);
                  return (
                    <TouchableOpacity
                      key={zodiac.id}
                      onPress={() => {
                        setSelectedZodiac(zodiac);
                        setShowZodiacModal(false);
                      }}
                    >
                      <LinearGradient
                        colors={selectedZodiac?.id === zodiac.id ? colors : ['rgba(255,215,0,0.1)', 'rgba(255,215,0,0.05)']}
                        style={styles.zodiacItem}
                      >
                        <Text style={styles.zodiacItemIcon}>{zodiac.icon}</Text>
                        <View style={styles.zodiacItemInfo}>
                          <Text style={styles.zodiacItemName}>{zodiac.name}</Text>
                          <Text style={styles.zodiacItemDates}>{zodiac.dates}</Text>
                        </View>
                        {selectedZodiac?.id === zodiac.id && (
                          <Ionicons name="checkmark-circle" size={24} color="#ffd700" />
                        )}
                      </LinearGradient>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>
      </LinearGradient>
    );
  }

  // Profile Screen
  if (currentScreen === 'profile') {
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setCurrentScreen('home')}>
              <Ionicons name="arrow-back" size={28} color="#ffd700" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Profil</Text>
            <View style={{ width: 28 }} />
          </View>
          
          <View style={styles.goldLine} />

          <View style={styles.profileImageContainer}>
            <TouchableOpacity onPress={pickProfileImage}>
              {profileImage ? (
                <Image
                  source={{ uri: `data:image/jpeg;base64,${profileImage}` }}
                  style={styles.profileImage}
                />
              ) : (
                <View style={styles.profileImagePlaceholder}>
                  <Ionicons name="person" size={60} color="#8b8b9a" />
                </View>
              )}
              <View style={styles.editIconContainer}>
                <Ionicons name="camera" size={20} color="#ffd700" />
              </View>
            </TouchableOpacity>
          </View>

          <Text style={styles.profileName}>{userName}</Text>

          <View style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Ionicons name="star" size={32} color="#ffd700" />
              <Text style={styles.statValue}>{userPoints}</Text>
              <Text style={styles.statLabel}>Puan</Text>
            </View>

            <View style={styles.statBox}>
              <Ionicons name="analytics" size={32} color="#ffd700" />
              <Text style={styles.statValue}>{fortuneCount}</Text>
              <Text style={styles.statLabel}>Bakılan Fal</Text>
            </View>

            <View style={styles.statBox}>
              <Ionicons name="gift" size={32} color="#ffd700" />
              <Text style={styles.statValue}>{getFreeFortunesLeft()}</Text>
              <Text style={styles.statLabel}>Ücretsiz Fal</Text>
            </View>
          </View>

          <View style={styles.goldLine} />

          <Text style={styles.sectionTitle}>E-posta Adresi</Text>
          <TextInput
            style={styles.input}
            placeholder="E-posta adresinizi girin"
            placeholderTextColor="#8b8b9a"
            value={userEmail}
            onChangeText={setUserEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => updateProfile(null, userEmail)}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#1a1a2e" />
            ) : (
              <Text style={styles.primaryButtonText}>E-postayı Kaydet</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    );
  }

  // Ad Watch Screen
  if (currentScreen === 'adWatch') {
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <View style={styles.adContainer}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setCurrentScreen('home')}
            disabled={adWatching}
          >
            <Ionicons name="close" size={28} color="#ffd700" />
          </TouchableOpacity>

          <View style={styles.adContent}>
            {!adWatching ? (
              <>
                <Ionicons name="play-circle" size={100} color="#ffd700" />
                <Text style={styles.adTitle}>Reklam İzle</Text>
                <Text style={styles.adDescription}>
                  5 saniyelik reklam izleyerek{'\n'}15 puan kazanabilirsiniz!
                </Text>
                <TouchableOpacity
                  style={styles.primaryButton}
                  onPress={handleWatchAd}
                >
                  <Text style={styles.primaryButtonText}>Reklamı Başlat</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <ActivityIndicator size="large" color="#ffd700" />
                <Text style={styles.adCountdown}>{adCountdown}</Text>
                <Text style={styles.adDescription}>Reklam yükleniyor...</Text>
              </>
            )}
          </View>
        </View>
      </LinearGradient>
    );
  }

  // Support Screen
  if (currentScreen === 'support') {
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setCurrentScreen('home')}>
              <Ionicons name="arrow-back" size={28} color="#ffd700" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Destek</Text>
            <View style={{ width: 28 }} />
          </View>
          
          <View style={styles.goldLine} />

          <View style={styles.supportInfo}>
            <Ionicons name="chatbubbles" size={60} color="#ffd700" />
            <Text style={styles.supportTitle}>Bize Ulaşın</Text>
            <Text style={styles.supportDescription}>
              Sorunlarınız veya önerileriniz için mesaj gönderin.{'\n'}
              En kısa sürede size dönüş yapacağız!
            </Text>
          </View>

          {!userEmail && (
            <View style={styles.warningBox}>
              <Ionicons name="warning" size={24} color="#ff9800" />
              <Text style={styles.warningText}>
                Mesaj göndermek için profilinizde e-posta ekleyin!
              </Text>
              <TouchableOpacity
                style={styles.warningButton}
                onPress={() => setCurrentScreen('profile')}
              >
                <Text style={styles.warningButtonText}>Profile Git</Text>
              </TouchableOpacity>
            </View>
          )}

          <TextInput
            style={styles.textArea}
            placeholder="Mesajınızı buraya yazın..."
            placeholderTextColor="#8b8b9a"
            value={supportMessage}
            onChangeText={setSupportMessage}
            multiline
            numberOfLines={6}
            textAlignVertical="top"
          />

          <TouchableOpacity
            style={[styles.primaryButton, !userEmail && styles.disabledButton]}
            onPress={handleSendSupport}
            disabled={isLoading || !userEmail}
          >
            {isLoading ? (
              <ActivityIndicator color="#1a1a2e" />
            ) : (
              <Text style={styles.primaryButtonText}>Mesaj Gönder</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    );
  }

  // Palm/Coffee Reading Screen
  if (currentScreen === 'palmReading' || currentScreen === 'coffeeReading') {
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <TouchableOpacity onPress={() => setCurrentScreen('home')}>
              <Ionicons name="arrow-back" size={28} color="#ffd700" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {readingType === 'palm' ? 'El Falı' : 'Kahve Falı'}
            </Text>
            <View style={{ width: 28 }} />
          </View>
          
          <View style={styles.goldLine} />
          
          <Text style={styles.instructionText}>
            {readingType === 'palm'
              ? 'Avuç içinizin net bir fotoğrafını çekin'
              : 'Kahve fincanınızın net bir fotoğrafını çekin'}
          </Text>
          
          {selectedImage && (
            <View style={styles.imagePreview}>
              <Image
                source={{ uri: `data:image/jpeg;base64,${selectedImage}` }}
                style={styles.previewImage}
              />
            </View>
          )}
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity style={styles.imageButton} onPress={pickImageFromCamera}>
              <Ionicons name="camera" size={30} color="#ffd700" />
              <Text style={styles.imageButtonText}>Kamera</Text>
            </TouchableOpacity>
            
            <TouchableOpacity style={styles.imageButton} onPress={pickImageFromGallery}>
              <Ionicons name="images" size={30} color="#ffd700" />
              <Text style={styles.imageButtonText}>Galeri</Text>
            </TouchableOpacity>
          </View>
          
          {selectedImage && (
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={handleSubmitReading}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#1a1a2e" />
              ) : (
                <Text style={styles.primaryButtonText}>Falıma Bak</Text>
              )}
            </TouchableOpacity>
          )}
        </ScrollView>
      </LinearGradient>
    );
  }

  // Result Screen
  if (currentScreen === 'result') {
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <TouchableOpacity onPress={resetReading}>
              <Ionicons name="home" size={28} color="#ffd700" />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Falınız</Text>
            <TouchableOpacity onPress={handleShare}>
              <Ionicons name="share-social" size={28} color="#ffd700" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.goldLine} />

          {selectedImage && (
            <View style={styles.resultImageContainer}>
              <Image
                source={{ uri: `data:image/jpeg;base64,${selectedImage}` }}
                style={styles.resultImage}
              />
            </View>
          )}

          <View style={styles.actionButtonsRow}>
            <TouchableOpacity style={styles.actionButtonFlex} onPress={handleSpeak}>
              <Ionicons 
                name={isSpeaking ? "stop-circle" : "volume-high"} 
                size={24} 
                color="#ffd700" 
              />
              <Text style={styles.actionButtonText}>
                {isSpeaking ? 'Durdur' : 'Dinle'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.actionButtonFlex} onPress={handleShare}>
              <Ionicons name="share-social" size={24} color="#ffd700" />
              <Text style={styles.actionButtonText}>Paylaş</Text>
            </TouchableOpacity>
          </View>

          {/* Tam yorum metni */}
          <View style={styles.interpretationContainer}>
            <Text style={styles.interpretationText}>{interpretation}</Text>
          </View>
          
          <TouchableOpacity style={styles.primaryButton} onPress={resetReading}>
            <Text style={styles.primaryButtonText}>Ana Sayfaya Dön</Text>
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    );
  }

  // History Screen
  if (currentScreen === 'history') {
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setCurrentScreen('home')}>
            <Ionicons name="arrow-back" size={28} color="#ffd700" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Fal Geçmişi</Text>
          <View style={{ width: 28 }} />
        </View>
        
        <View style={styles.goldLine} />
        
        <ScrollView contentContainerStyle={styles.scrollContent}>
          {history.length === 0 ? (
            <Text style={styles.emptyText}>Henüz fal geçmişiniz yok</Text>
          ) : (
            history.map((reading) => (
              <View key={reading.id} style={styles.historyCard}>
                <View style={styles.historyHeader}>
                  <Ionicons
                    name={reading.reading_type === 'palm' ? 'hand-left' : 'cafe'}
                    size={24}
                    color="#ffd700"
                  />
                  <Text style={styles.historyType}>
                    {reading.reading_type === 'palm' ? 'El Falı' : 'Kahve Falı'}
                  </Text>
                  <Text style={styles.historyDate}>
                    {new Date(reading.timestamp).toLocaleDateString('tr-TR')}
                  </Text>
                </View>
                <Image
                  source={{ uri: `data:image/jpeg;base64,${reading.image_base64}` }}
                  style={styles.historyImage}
                />
                <Text style={styles.historyInterpretation} numberOfLines={3}>
                  {reading.interpretation}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      </LinearGradient>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    paddingTop: 50,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffd700',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  greeting: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  pointsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 5,
  },
  pointsText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffd700',
    marginLeft: 5,
  },
  profileIconImage: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#ffd700',
  },
  goldLine: {
    height: 2,
    backgroundColor: '#ffd700',
    marginVertical: 20,
  },
  welcomeContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  moonIcon: {
    marginBottom: 30,
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffd700',
    textAlign: 'center',
    marginBottom: 10,
  },
  welcomeSubtitle: {
    fontSize: 18,
    color: '#b8b8d1',
    textAlign: 'center',
    marginBottom: 40,
  },
  input: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    fontSize: 16,
    color: '#ffffff',
    marginBottom: 30,
  },
  textArea: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    fontSize: 16,
    color: '#ffffff',
    marginBottom: 30,
    minHeight: 150,
  },
  primaryButton: {
    backgroundColor: '#ffd700',
    paddingVertical: 15,
    paddingHorizontal: 50,
    borderRadius: 25,
    elevation: 5,
  },
  primaryButtonText: {
    color: '#1a1a2e',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  disabledButton: {
    backgroundColor: '#8b8b9a',
  },
  freeFortunesBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  freeFortunesText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffd700',
    marginLeft: 10,
  },
  homeTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 30,
  },
  fortuneCard: {
    marginBottom: 20,
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 5,
  },
  cardGradient: {
    padding: 30,
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffd700',
    marginTop: 15,
    marginBottom: 10,
  },
  cardDescription: {
    fontSize: 16,
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 15,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 15,
  },
  cardPoints: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#4caf50',
  },
  cardCost: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ff5252',
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
  },
  actionButton: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    width: width * 0.4,
  },
  actionButtonText: {
    color: '#ffd700',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
    textAlign: 'center',
  },
  profileImageContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#ffd700',
  },
  profileImagePlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#ffd700',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editIconContainer: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#1a1a2e',
    borderRadius: 20,
    padding: 8,
    borderWidth: 2,
    borderColor: '#ffd700',
  },
  profileName: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffd700',
    textAlign: 'center',
    marginBottom: 20,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 20,
  },
  statBox: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    width: width * 0.27,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffd700',
    marginTop: 5,
  },
  statLabel: {
    fontSize: 12,
    color: '#b8b8d1',
    marginTop: 5,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 15,
  },
  adContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  closeButton: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
  },
  adContent: {
    alignItems: 'center',
  },
  adTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffd700',
    marginTop: 20,
    marginBottom: 15,
  },
  adDescription: {
    fontSize: 18,
    color: '#b8b8d1',
    textAlign: 'center',
    marginBottom: 30,
  },
  adCountdown: {
    fontSize: 72,
    fontWeight: 'bold',
    color: '#ffd700',
    marginVertical: 20,
  },
  supportInfo: {
    alignItems: 'center',
    marginVertical: 20,
  },
  supportTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffd700',
    marginTop: 20,
    marginBottom: 10,
  },
  supportDescription: {
    fontSize: 16,
    color: '#b8b8d1',
    textAlign: 'center',
    marginBottom: 20,
  },
  warningBox: {
    backgroundColor: 'rgba(255, 152, 0, 0.2)',
    borderWidth: 2,
    borderColor: '#ff9800',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  warningText: {
    fontSize: 16,
    color: '#ff9800',
    textAlign: 'center',
    marginVertical: 10,
  },
  warningButton: {
    backgroundColor: '#ff9800',
    paddingVertical: 10,
    paddingHorizontal: 30,
    borderRadius: 20,
    marginTop: 10,
  },
  warningButtonText: {
    color: '#1a1a2e',
    fontSize: 16,
    fontWeight: 'bold',
  },
  instructionText: {
    fontSize: 18,
    color: '#b8b8d1',
    textAlign: 'center',
    marginBottom: 30,
  },
  imagePreview: {
    alignItems: 'center',
    marginBottom: 30,
  },
  previewImage: {
    width: width * 0.8,
    height: width * 0.8,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#ffd700',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 30,
  },
  imageButton: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 20,
    alignItems: 'center',
    width: width * 0.4,
  },
  imageButtonText: {
    color: '#ffd700',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 10,
  },
  resultImageContainer: {
    alignItems: 'center',
    marginBottom: 30,
  },
  resultImage: {
    width: width * 0.6,
    height: width * 0.6,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#ffd700',
  },
  shareableContent: {
    width: width - 40,
    alignSelf: 'center',
    marginVertical: 20,
  },
  shareableInner: {
    padding: 20,
    borderRadius: 20,
  },
  goldenFrame: {
    borderWidth: 6,
    borderColor: '#ffd700',
    borderRadius: 20,
    padding: 20,
    position: 'relative',
    backgroundColor: 'rgba(26, 26, 46, 0.9)',
  },
  cornerTopLeft: {
    position: 'absolute',
    top: -3,
    left: -3,
    width: 30,
    height: 30,
    borderTopWidth: 8,
    borderLeftWidth: 8,
    borderColor: '#ffed4e',
    borderTopLeftRadius: 20,
  },
  cornerTopRight: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 30,
    height: 30,
    borderTopWidth: 8,
    borderRightWidth: 8,
    borderColor: '#ffed4e',
    borderTopRightRadius: 20,
  },
  cornerBottomLeft: {
    position: 'absolute',
    bottom: -3,
    left: -3,
    width: 30,
    height: 30,
    borderBottomWidth: 8,
    borderLeftWidth: 8,
    borderColor: '#ffed4e',
    borderBottomLeftRadius: 20,
  },
  cornerBottomRight: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 30,
    height: 30,
    borderBottomWidth: 8,
    borderRightWidth: 8,
    borderColor: '#ffed4e',
    borderBottomRightRadius: 20,
  },
  embossedTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffd700',
    textAlign: 'center',
    marginBottom: 20,
    textShadowColor: '#000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
    letterSpacing: 2,
  },
  interpretationCard: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    marginTop: 15,
  },
  interpretationTextShare: {
    fontSize: 14,
    color: '#ffffff',
    lineHeight: 20,
    textAlign: 'center',
  },
  watermark: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#ffd700',
    textAlign: 'center',
    marginTop: 15,
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginVertical: 20,
  },
  actionButtonFlex: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    width: width * 0.4,
    justifyContent: 'center',
  },
  speakButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 20,
    padding: 15,
    marginBottom: 20,
  },
  speakButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffd700',
    marginLeft: 10,
  },
  interpretationContainer: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 20,
    padding: 20,
    marginBottom: 30,
  },
  interpretationText: {
    fontSize: 16,
    color: '#ffffff',
    lineHeight: 24,
  },
  emptyText: {
    fontSize: 18,
    color: '#b8b8d1',
    textAlign: 'center',
    marginTop: 50,
  },
  historyCard: {
    backgroundColor: 'rgba(255, 215, 0, 0.1)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  historyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
  },
  historyType: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffd700',
    marginLeft: 10,
    flex: 1,
  },
  historyDate: {
    fontSize: 14,
    color: '#b8b8d1',
  },
  historyImage: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    marginBottom: 15,
  },
  historyInterpretation: {
    fontSize: 14,
    color: '#ffffff',
    lineHeight: 20,
  },
  zodiacSelector: {
    backgroundColor: 'rgba(255, 215, 0, 0.2)',
    borderWidth: 2,
    borderColor: '#ffd700',
    borderRadius: 15,
    padding: 15,
    marginBottom: 20,
  },
  zodiacSelectorInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  zodiacSelectorText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 18,
    fontWeight: '600',
    color: '#ffd700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a2e',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 20,
    maxHeight: '75%',
    borderTopWidth: 3,
    borderColor: '#ffd700',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffd700',
  },
  zodiacList: {
    maxHeight: 500,
  },
  zodiacItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 15,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#ffd700',
  },
  zodiacItemIcon: {
    fontSize: 36,
    marginRight: 15,
  },
  zodiacItemInfo: {
    flex: 1,
  },
  zodiacItemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  zodiacItemDates: {
    fontSize: 13,
    color: '#b8b8d1',
    marginTop: 2,
  },
});
