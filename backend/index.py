from fastapi import FastAPI, UploadFile, File
from faster_whisper import WhisperModel
import io
from fastapi.middleware.cors import CORSMiddleware
import os
import sys
import chromadb
from pydantic import BaseModel
from google import genai
from google.genai import types
from typing import Literal
from dotenv import load_dotenv
from fastapi import HTTPException
from supertonic import TTS
import soundfile as sf
import base64
import numpy as np

# Add NVIDIA pip package DLL directories to PATH on Windows
venv_base = sys.prefix
nvidia_cublas = os.path.join(
    venv_base, "Lib", "site-packages", "nvidia", "cublas", "bin"
)
nvidia_cudnn = os.path.join(
    venv_base, "Lib", "site-packages", "nvidia", "cudnn", "bin"
)

for path in [nvidia_cublas, nvidia_cudnn]:
  if os.path.exists(path):
    os.add_dll_directory(path)
    os.environ["PATH"] = path + os.pathsep + os.environ["PATH"]
##########################

# env init
load_dotenv()

# STT model init
model = WhisperModel("small", device="auto", device_index=0, compute_type="int8")

# chroma db init
client = chromadb.PersistentClient("./db")
collection = client.get_or_create_collection("vectra")

# genai init
ai = genai.Client()

# tts model init
tts = TTS(auto_download=True)
style = tts.get_voice_style(voice_name="F1")

# fast API init
app = FastAPI()

# fast API pydantic BaseModel init
class AnswerSchema(BaseModel):
    question: str

# structured output setup
class AssistantResponse(BaseModel):
    confidence: Literal["confident", "unsure"]
    text_answer: str
    text_tts: str

# cors setup
app.add_middleware(
    CORSMiddleware,
    allow_credentials=False,  # Allows cookies and authorization headers
    allow_origins=["*"],  # Allows specific origins
    allow_methods=["*"],  # Allows all HTTP methods (GET, POST, PUT, DELETE, etc.)
    allow_headers=["*"],  # Allows all headers
)


@app.post("/api/stt")
async def speech_to_text(audio: UploadFile = File(...)):
    # Read the uploaded audio bytes into an in-memory buffer
    audio_bytes = await audio.read()
    audio_stream = io.BytesIO(audio_bytes)

    segments, info = model.transcribe(audio_stream, beam_size=5, multilingual=True)
    text = " ".join(segment.text.strip() for segment in segments)

    return {
        "language": info.language,
        "text": text
    }
    
@app.post("/api/answer")
async def answer(item: AnswerSchema):
    question = item.question
    
    db_res = collection.query(
        query_texts=[question],
        n_results=10
    )
    
    db_res = [db_res["documents"], db_res["metadatas"]]
    
    
    ai_res = ai.models.generate_content(
        model="gemini-3.1-flash-lite",
        contents=question,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=AssistantResponse,
            temperature=0.0,
            system_instruction=f"You are a helper that answer user question based on a real data. When a user ask question, you look at the provided data and pick 'send_confident_answer' if the data provided really answer the user question, pick 'send_unsure_answer' if the provided data isn't aligned with the user question. You have to output 'text_answer' which is the answer that will get displayed in the user screen, and 'text_tts' is the same as text_answer but you must replace any number to explicit string, replace any marks to string. Here is the data: {db_res}",
        )   
    )
    
    parsed_data = ai_res.parsed
    if not isinstance(parsed_data, AssistantResponse):
        raise HTTPException(status_code=500, detail="Failed to parse AI response")

    wav, duration = tts.synthesize(parsed_data.text_tts, voice_style=style)

    wav = np.squeeze(wav).astype(np.float32)

    # 2. Write to in-memory WAV buffer
    wav_buffer = io.BytesIO()
    sf.write(wav_buffer, wav, samplerate=41000, format="WAV", subtype="PCM_16")
    wav_bytes = wav_buffer.getvalue()

    # 3. Encode to Base64
    audio_base64 = base64.b64encode(wav_bytes).decode("utf-8")
        
    return {
        "confidence": parsed_data.confidence,
        "text_answer": parsed_data.text_answer,
        "duration": float(np.squeeze(duration)),
        "audio_base64": audio_base64,
    }
