"""Narration with Gemini TTS: python tts.py <voice> <out.wav> <text>. Run from the app's run folder so .env is read."""
import sys, wave, io
from google.genai import types
from handover.llm.gemini import Gemini, _pcm_to_wav
from handover.config import settings

STYLE = "Calm, clear narrator of a short product video. Measured pace, warm, confident, no hype."

def speak(text: str, voice: str) -> bytes:
    g = Gemini()
    r = g.client.models.generate_content(
        model=settings().gemini_tts_model,
        contents=[{"role": "user", "parts": [{"text": text, "speech_metadata": {"style": STYLE}}]}],
        config=types.GenerateContentConfig(response_modalities=["AUDIO"], speech_config=types.SpeechConfig(
            voice_config=types.VoiceConfig(prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice)))))
    part = r.candidates[0].content.parts[0]
    data = part.inline_data.data
    return data if "wav" in (part.inline_data.mime_type or "").lower() else _pcm_to_wav(data)

if __name__ == "__main__":
    voice, out, text = sys.argv[1], sys.argv[2], sys.argv[3]
    open(out, "wb").write(speak(text, voice))
    w = wave.open(out); print(out, w.getframerate(), round(w.getnframes() / w.getframerate(), 2), "s")
