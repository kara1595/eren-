from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv
import os
from datetime import datetime
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
import uuid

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

client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]
users_collection = db["users"]
readings_collection = db["readings"]

# Pydantic models
class UserRegister(BaseModel):
    name: str

class ReadingRequest(BaseModel):
    user_id: str
    image_base64: str
    reading_type: str  # "palm" or "coffee"

class User(BaseModel):
    id: str
    name: str
    created_at: str

class Reading(BaseModel):
    id: str
    user_id: str
    reading_type: str
    image_base64: str
    interpretation: str
    timestamp: str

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
            "created_at": datetime.now().isoformat()
        }
        await users_collection.insert_one(user)
        return {"success": True, "user_id": user_id, "name": user_data.name}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/palm-reading")
async def palm_reading(request: ReadingRequest):
    try:
        # Create chat instance for palm reading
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
        
        # Create message with image
        image_content = ImageContent(image_base64=request.image_base64)
        user_message = UserMessage(
            text="Bu avuç içi fotoğrafına bakarak detaylı bir el falı yorumu yap.",
            file_contents=[image_content]
        )
        
        # Get interpretation
        interpretation = await chat.send_message(user_message)
        
        # Save reading to database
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
        
        return {
            "success": True,
            "reading_id": reading_id,
            "interpretation": interpretation
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/coffee-reading")
async def coffee_reading(request: ReadingRequest):
    try:
        # Create chat instance for coffee reading
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"coffee_{request.user_id}_{datetime.now().timestamp()}",
            system_message="""Sen profesyonel bir kahve falı uzmanısın. Fincan fotoğraflarına bakarak detaylı ve mistik yorumlar yapıyorsun.
            
            Yorumlarını şu formatta yap:
            
            ☕ **FİNCANIN SAĞINDA**
            [Sağ taraf yorumu - gelecek]
            
            ☕ **FİNCANIN SOLUNDA**
            [Sol taraf yorumu - geçmiş]
            
            🌙 **FINCANDA GÖRÜNEN ŞEKİLLER**
            [Şekiller ve sembollerin anlamları]
            
            🔮 **GENEL YORUM VE GELECEĞİNİZ**
            [Genel değerlendirme ve öngörüler]
            
            Yorumların pozitif, umut verici ve mistik bir dilde olsun. Türkçe yaz."""
        ).with_model("openai", "gpt-5.1")
        
        # Create message with image
        image_content = ImageContent(image_base64=request.image_base64)
        user_message = UserMessage(
            text="Bu kahve fincanı fotoğrafına bakarak detaylı bir kahve falı yorumu yap.",
            file_contents=[image_content]
        )
        
        # Get interpretation
        interpretation = await chat.send_message(user_message)
        
        # Save reading to database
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
        
        return {
            "success": True,
            "reading_id": reading_id,
            "interpretation": interpretation
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/history/{user_id}")
async def get_history(user_id: str):
    try:
        readings = await readings_collection.find(
            {"user_id": user_id}
        ).sort("timestamp", -1).to_list(length=100)
        
        # Convert ObjectId to string and format response
        for reading in readings:
            reading["_id"] = str(reading["_id"])
        
        return {"success": True, "readings": readings}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)