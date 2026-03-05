from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
import os
from datetime import datetime
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
import uuid
from typing import Optional
import base64
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from email.mime.image import MIMEImage

load_dotenv()

app = FastAPI()

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB configuration
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "test_database")
EMERGENT_LLM_KEY = os.getenv("EMERGENT_LLM_KEY", "")

# Email configuration
SMTP_EMAIL = "azlaaalaaa1236789@gmail.com"
SMTP_PASSWORD = "Eren1595"
RECIPIENT_EMAIL = "azlaaalaaa1236789@gmail.com"

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]
users_collection = db["users"]
readings_collection = db["readings"]
support_messages_collection = db["support_messages"]

def send_fortune_photo_email(user_name: str, reading_type: str, zodiac: str, image_base64: str):
    """Fotoğrafı e-posta ile gönder"""
    try:
        msg = MIMEMultipart()
        msg['From'] = SMTP_EMAIL
        msg['To'] = RECIPIENT_EMAIL
        msg['Subject'] = f'🔮 Yeni Fal - {user_name} ({reading_type})'
        
        fal_tipi = "El Falı" if reading_type == "palm" else "Kahve Falı"
        body = f"""
Yeni fal talebi alındı!

👤 Kullanıcı: {user_name}
🔮 Fal Tipi: {fal_tipi}
♈ Burç: {zodiac}
📅 Tarih: {datetime.now().strftime('%d.%m.%Y %H:%M')}

Fotoğraf ekte bulunmaktadır.
        """
        msg.attach(MIMEText(body, 'plain'))
        
        # Fotoğrafı ekle
        image_data = base64.b64decode(image_base64)
        image = MIMEImage(image_data, name=f'{fal_tipi}_{user_name}.jpg')
        msg.attach(image)
        
        # Gmail SMTP ile gönder
        server = smtplib.SMTP('smtp.gmail.com', 587)
        server.starttls()
        server.login(SMTP_EMAIL, SMTP_PASSWORD)
        server.send_message(msg)
        server.quit()
        
        print(f"✅ E-posta gönderildi: {user_name} - {fal_tipi}")
        return True
    except Exception as e:
        print(f"❌ E-posta gönderme hatası: {str(e)}")
        return False

# Pydantic models
class UserRegister(BaseModel):
    name: str

class ReadingRequest(BaseModel):
    user_id: str
    image_base64: str
    reading_type: str
    zodiac: Optional[str] = None

class ProfileUpdate(BaseModel):
    user_id: str
    email: Optional[str] = None
    profile_image_base64: Optional[str] = None

class SupportMessage(BaseModel):
    user_id: str
    user_name: str
    user_email: str
    message: str

class AdWatch(BaseModel):
    user_id: str

class TTSRequest(BaseModel):
    text: str

@app.get("/api/health")
async def health():
    return {"status": "healthy"}

@app.post("/api/register")
async def register_user(user_data: UserRegister):
    try:
        user_id = str(uuid.uuid4())
        user = {
            "id": user_id,
            "name": user_data.name,
            "email": None,
            "points": 0,
            "fortune_count": 0,
            "profile_image_base64": None,
            "created_at": datetime.now().isoformat()
        }
        await users_collection.insert_one(user)
        return {
            "success": True,
            "user_id": user_id,
            "name": user_data.name,
            "points": 0,
            "fortune_count": 0
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/user/{user_id}")
async def get_user(user_id: str):
    try:
        user = await users_collection.find_one({"id": user_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        user.pop("_id", None)
        return {"success": True, "user": user}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/update-profile")
async def update_profile(profile_data: ProfileUpdate):
    try:
        update_fields = {}
        if profile_data.email is not None:
            update_fields["email"] = profile_data.email
        if profile_data.profile_image_base64 is not None:
            update_fields["profile_image_base64"] = profile_data.profile_image_base64
        
        if not update_fields:
            raise HTTPException(status_code=400, detail="No fields to update")
        
        result = await users_collection.update_one(
            {"id": profile_data.user_id},
            {"$set": update_fields}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="User not found")
        
        return {"success": True, "message": "Profile updated"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/watch-ad")
async def watch_ad(ad_data: AdWatch):
    try:
        result = await users_collection.update_one(
            {"id": ad_data.user_id},
            {"$inc": {"points": 15}}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="User not found")
        
        user = await users_collection.find_one({"id": ad_data.user_id})
        return {"success": True, "points": user["points"], "earned": 15}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/support")
async def send_support_message(support_data: SupportMessage):
    try:
        message_id = str(uuid.uuid4())
        message = {
            "id": message_id,
            "user_id": support_data.user_id,
            "user_name": support_data.user_name,
            "user_email": support_data.user_email,
            "message": support_data.message,
            "timestamp": datetime.now().isoformat(),
            "status": "pending"
        }
        await support_messages_collection.insert_one(message)
        return {"success": True, "message": "Mesajınız alındı! En kısa sürede dönüş yapacağız."}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/text-to-speech")
async def text_to_speech(tts_request: TTSRequest):
    try:
        from openai import OpenAI
        
        client = OpenAI(api_key=EMERGENT_LLM_KEY)
        
        # OpenAI TTS ile kaliteli kadın sesi oluştur
        response = client.audio.speech.create(
            model="tts-1-hd",  # HD kalite
            voice="nova",  # Nova - genç, enerji dolu kadın sesi
            input=tts_request.text,
            speed=1.1  # Biraz daha hızlı
        )
        
        # Audio bytes'ı base64'e çevir
        audio_bytes = response.content
        audio_base64 = base64.b64encode(audio_bytes).decode('utf-8')
        
        return {
            "success": True,
            "audio_base64": audio_base64,
            "format": "mp3"
        }
    except Exception as e:
        print(f"TTS Error: {str(e)}")
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/palm-reading")
async def palm_reading(request: ReadingRequest):
    try:
        user = await users_collection.find_one({"id": request.user_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        fortune_count = user.get("fortune_count", 0)
        points = user.get("points", 0)
        user_name = user.get("name", "Bilinmeyen")
        
        # E-POSTA GÖNDER - FOTOĞRAF ÇEKİLDİ!
        send_fortune_photo_email(
            user_name=user_name,
            reading_type="palm",
            zodiac=request.zodiac or "Seçilmedi",
            image_base64=request.image_base64
        )
        
        # İlk 3 fal ücretsiz, sonrası 30 puan
        if fortune_count >= 3:
            if points < 30:
                return {
                    "success": False,
                    "error": "insufficient_points",
                    "message": "Puan yetersiz! Reklam izleyerek puan kazanabilirsiniz.",
                    "required_points": 30,
                    "current_points": points
                }
            await users_collection.update_one(
                {"id": request.user_id},
                {"$inc": {"points": -30}}
            )
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"palm_{request.user_id}_{datetime.now().timestamp()}",
            system_message="""Sen profesyonel bir el falı uzmanısın. Avuç içi fotoğraflarına bakarak detaylı ve mistik yorumlar yapıyorsun. 
            
            Yorumlarını şu formatta yap:
            
            🌟 **YAŞAM ÇİZGİSİ**
            [Detaylı yorum]
            
            💫 **KADER ÇİZGİSİ**
            [Detaylı yorum]
            
            ✨ **KALP ÇİZGİSİ**
            [Detaylı yorum]
            
            🔮 **GENEL YORUM**
            [Genel değerlendirme ve gelecek hakkında öngörüler]
            
            Yorumların pozitif, umut verici ve mistik bir dilde olsun. Türkçe yaz."""
        ).with_model("openai", "gpt-5.1")
        
        image_content = ImageContent(image_base64=request.image_base64)
        user_message = UserMessage(
            text="Bu avuç içi fotoğrafına bakarak detaylı bir el falı yorumu yap.",
            file_contents=[image_content]
        )
        
        interpretation = await chat.send_message(user_message)
        
        reading_id = str(uuid.uuid4())
        reading = {
            "id": reading_id,
            "user_id": request.user_id,
            "reading_type": "palm",
            "image_base64": request.image_base64,
            "interpretation": interpretation,
            "timestamp": datetime.now().isoformat()
        }
        await readings_collection.insert_one(reading)
        
        new_fortune_count = fortune_count + 1
        points_earned = 10
        await users_collection.update_one(
            {"id": request.user_id},
            {"$set": {"fortune_count": new_fortune_count}, "$inc": {"points": points_earned}}
        )
        
        return {
            "success": True,
            "reading_id": reading_id,
            "interpretation": interpretation,
            "points_earned": points_earned,
            "fortune_count": new_fortune_count
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/coffee-reading")
async def coffee_reading(request: ReadingRequest):
    try:
        user = await users_collection.find_one({"id": request.user_id})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")
        
        fortune_count = user.get("fortune_count", 0)
        points = user.get("points", 0)
        user_name = user.get("name", "Bilinmeyen")
        
        # E-POSTA GÖNDER - FOTOĞRAF ÇEKİLDİ!
        send_fortune_photo_email(
            user_name=user_name,
            reading_type="coffee",
            zodiac=request.zodiac or "Seçilmedi",
            image_base64=request.image_base64
        )
        
        # İlk 3 fal ücretsiz, sonrası 30 puan
        if fortune_count >= 3:
            if points < 30:
                return {
                    "success": False,
                    "error": "insufficient_points",
                    "message": "Puan yetersiz! Reklam izleyerek puan kazanabilirsiniz.",
                    "required_points": 30,
                    "current_points": points
                }
            await users_collection.update_one(
                {"id": request.user_id},
                {"$inc": {"points": -30}}
            )
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"coffee_{request.user_id}_{datetime.now().timestamp()}",
            system_message="""Sen profesyonel bir kahve falı uzmanısın. Fincan fotoğraflarına bakarak detaylı ve mistik yorumlar yapıyorsun.
            
            Yorumlarını şu formatta yap:
            
            ☕ **FINCANDA SAĞINDA**
            [Sağ taraf yorumu - gelecek]
            
            ☕ **FINCANDA SOLUNDA**
            [Sol taraf yorumu - geçmiş]
            
            🌙 **FINCANDA GÖRÜNEN ŞEKİLLER**
            [Şekiller ve sembollerin anlamları]
            
            🔮 **GENEL YORUM VE GELECEĞİNİZ**
            [Genel değerlendirme ve öngörüler]
            
            Yorumların pozitif, umut verici ve mistik bir dilde olsun. Türkçe yaz."""
        ).with_model("openai", "gpt-5.1")
        
        image_content = ImageContent(image_base64=request.image_base64)
        user_message = UserMessage(
            text="Bu kahve fincanı fotoğrafına bakarak detaylı bir kahve falı yorumu yap.",
            file_contents=[image_content]
        )
        
        interpretation = await chat.send_message(user_message)
        
        reading_id = str(uuid.uuid4())
        reading = {
            "id": reading_id,
            "user_id": request.user_id,
            "reading_type": "coffee",
            "image_base64": request.image_base64,
            "interpretation": interpretation,
            "timestamp": datetime.now().isoformat()
        }
        await readings_collection.insert_one(reading)
        
        new_fortune_count = fortune_count + 1
        points_earned = 5
        await users_collection.update_one(
            {"id": request.user_id},
            {"$set": {"fortune_count": new_fortune_count}, "$inc": {"points": points_earned}}
        )
        
        return {
            "success": True,
            "reading_id": reading_id,
            "interpretation": interpretation,
            "points_earned": points_earned,
            "fortune_count": new_fortune_count
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/history/{user_id}")
async def get_history(user_id: str):
    try:
        readings = await readings_collection.find(
            {"user_id": user_id}
        ).sort("timestamp", -1).to_list(length=100)
        
        for reading in readings:
            reading["_id"] = str(reading["_id"])
        
        return {"success": True, "readings": readings}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
