from supertonic import TTS

# First run downloads the model from Hugging Face automatically.
tts = TTS(auto_download=True)

style = tts.get_voice_style(voice_name="F1")

text = "Perpustakaan Nasional Republik Indonesia (Perpusnas) berlokasi di Jalan Medan Merdeka Selatan Nomor 11, Gambir, Jakarta Pusat (tepat di seberang Monas dan sejajar dengan Balai Kota DKI Jakarta), dengan kantor serta layanan deposit juga berada di Jalan Salemba Raya Nomor 28 A, Jakarta Pusat"
wav, duration = tts.synthesize(text, voice_style=style)

tts.save_audio(wav, "output.wav")
print(f"Generated {duration:.2f}s of audio")
