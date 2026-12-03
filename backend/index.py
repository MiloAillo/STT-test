from fastapi import FastAPI, UploadFile, File
from faster_whisper import WhisperModel
import io
from fastapi.middleware.cors import CORSMiddleware
import os
import sys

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

# STT model init
model = WhisperModel("small", device="auto", device_index=0, compute_type="int8")

# fast API init
app = FastAPI()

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
 