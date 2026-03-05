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
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import Constants from 'expo-constants';

const { width, height } = Dimensions.get('window');

// Get backend URL from environment
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:8001';

console.log('BACKEND_URL:', BACKEND_URL);

type Screen = 'welcome' | 'home' | 'palmReading' | 'coffeeReading' | 'result' | 'history';

interface Reading {
  id: string;
  reading_type: string;
  interpretation: string;
  timestamp: string;
  image_base64: string;
}

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('welcome');
  const [userName, setUserName] = useState('');
  const [userId, setUserId] = useState('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [interpretation, setInterpretation] = useState('');
  const [readingType, setReadingType] = useState<'palm' | 'coffee'>('palm');
  const [history, setHistory] = useState<Reading[]>([]);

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
        setCurrentScreen('home');
      }
    } catch (error) {
      console.error('Error checking user:', error);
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
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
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
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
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

  const handleSubmitReading = async () => {
    if (!selectedImage) {
      Alert.alert('Hata', 'Lütfen bir fotoğraf seçin');
      return;
    }

    setIsLoading(true);
    try {
      const endpoint = readingType === 'palm' ? '/api/palm-reading' : '/api/coffee-reading';
      const response = await axios.post(`${BACKEND_URL}${endpoint}`, {
        user_id: userId,
        image_base64: selectedImage,
        reading_type: readingType,
      });

      if (response.data.success) {
        setInterpretation(response.data.interpretation);
        setCurrentScreen('result');
      }
    } catch (error) {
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

  const resetReading = () => {
    setSelectedImage(null);
    setInterpretation('');
    setCurrentScreen('home');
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
    return (
      <LinearGradient colors={['#1a1a2e', '#16213e', '#0f3460']} style={styles.container}>
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.header}>
            <Text style={styles.greeting}>Merhaba, {userName}</Text>
            <TouchableOpacity onPress={loadHistory}>
              <Ionicons name="time-outline" size={28} color="#ffd700" />
            </TouchableOpacity>
          </View>
          
          <View style={styles.goldLine} />
          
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
              <View style={styles.goldLine} />
            </LinearGradient>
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
            <View style={{ width: 28 }} />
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
  greeting: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
  },
  goldLine: {
    height: 2,
    backgroundColor: '#ffd700',
    marginVertical: 20,
    shadowColor: '#ffd700',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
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
  primaryButton: {
    backgroundColor: '#ffd700',
    paddingVertical: 15,
    paddingHorizontal: 50,
    borderRadius: 25,
    shadowColor: '#ffd700',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 8,
    elevation: 5,
  },
  primaryButtonText: {
    color: '#1a1a2e',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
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
});