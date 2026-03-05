# BURÇ VE SES SİSTEMİ GÜNCELLEMELERİ

## ✅ TAMAMLANDI:

### Burç Renk Paleti:
- Koç: Kırmızı tonlar (#ff4444, #cc0000)
- Boğa: Kırmızımsı-siyah (#8b0000, #2b0000) ⭐
- İkizler: Sarı-turuncu (#ffa500, #ff8c00)
- Yengeç: Gümüş-beyaz (#c0c0c0, #e8e8e8)
- Aslan: Altın-sarı (#ffd700, #ffb700)
- Başak: Yeşil-kahverengi (#556b2f, #6b4423)
- Terazi: Pembe-pastel (#ffb6c1, #ffc0cb)
- Akrep: Bordo-siyah (#800020, #1a0000)
- Yay: Mor-mavi (#6a0dad, #4169e1)
- Oğlak: Gri-kahverengi (#696969, #8b7355)
- Kova: Mavi-turkuaz (#00bfff, #20b2aa)
- Balık: Deniz mavisi-yeşil (#5f9ea0, #3cb371)

## 🔄 YAPILMASI GEREKENLER:

### 1. Ana Sayfa - Burç Seçimi Dropdown:
```typescript
// Home ekranında her fal kartına burç dropdown ekle
<View style={styles.zodiacSelector}>
  <Text style={styles.zodiacLabel}>Burcunuzu Seçin:</Text>
  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
    {zodiacSigns.map((zodiac) => (
      <TouchableOpacity
        key={zodiac.id}
        style={[
          styles.zodiacChip,
          selectedZodiac?.id === zodiac.id && styles.zodiacChipSelected
        ]}
        onPress={() => setSelectedZodiac(zodiac)}
      >
        <Text style={styles.zodiacIcon}>{zodiac.icon}</Text>
        <Text style={styles.zodiacName}>{zodiac.name}</Text>
      </TouchableOpacity>
    ))}
  </ScrollView>
</View>
```

### 2. Backend - Burç Entegrasyonu:
```python
# server.py - ReadingRequest modeline zodiac ekle
class ReadingRequest(BaseModel):
    user_id: str
    image_base64: str
    reading_type: str
    zodiac: Optional[str] = None  # Burç bilgisi

# AI promptına burç bilgisi ekle
system_message = f"""Sen profesyonel bir el falı uzmanısın. 
Kişinin burcu: {request.zodiac}
Burç özelliklerini de yoruma dahil et..."""
```

### 3. Ses Sistemi Düzeltme:
- expo-speech yerine simple ses çözümü
- Veya OpenAI TTS entegrasyonunu tamamla

## 📝 UYGULAMA AKIŞI:
1. Kullanıcı ana sayfada falını seçer (El/Kahve)
2. Burc dropdown'dan burcunu seçer
3. Burç seçimi zorunlu olsun
4. Fotoğraf çeker
5. Backend'e burç bilgisi ile gönderilir
6. AI burç özelliklerini yoruma ekler
