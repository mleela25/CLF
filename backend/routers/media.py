"""Speech-to-transcript and video-transcript-with-emotion endpoints."""

from __future__ import annotations

import shutil
import tempfile

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from services import media_ai

router = APIRouter(prefix="/media")


@router.post("/speech-transcript")
async def speech_transcript(
    file: UploadFile = File(...),
    language: str | None = Form(default=None),
):
    """Speech -> transcript using faster-whisper."""
    suffix = "." + ((file.filename or "audio.wav").split(".")[-1] if "." in (file.filename or "") else "wav")
    tmp_path = tempfile.mktemp(suffix=suffix)
    try:
        with open(tmp_path, "wb") as f:
            shutil.copyfileobj(file.file, f)
        result = media_ai.transcribe_audio(tmp_path, language=language)
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        media_ai.cleanup_temp_files(tmp_path)


@router.post("/video-transcript")
async def video_transcript(
    file: UploadFile = File(...),
    language: str | None = Form(default=None),
):
    """Video -> transcript (audio via faster-whisper) + facial emotion (DeepFace)."""
    filename = file.filename or "video.mp4"
    tmp_video = tempfile.mktemp(suffix="." + filename.split(".")[-1])
    audio_path = None
    frame_paths: list[str] = []
    try:
        with open(tmp_video, "wb") as f:
            shutil.copyfileobj(file.file, f)

        audio_path = media_ai.extract_audio_from_video(tmp_video)
        transcript_result = media_ai.transcribe_audio(audio_path, language=language)

        frame_paths = media_ai.extract_frames_from_video(tmp_video, every_n_seconds=1.0)
        emotion_result = media_ai.analyze_facial_emotion(frame_paths)

        return {
            "transcript": transcript_result["transcript"],
            "detected_language": transcript_result["detected_language"],
            "language_probability": transcript_result["language_probability"],
            "facial_emotion": emotion_result,
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    finally:
        media_ai.cleanup_temp_files(tmp_video, audio_path, *frame_paths)


@router.post("/youtube-transcript")
async def youtube_transcript(
    url: str = Form(...),
    language: str | None = Form(default=None),
):
    """Fetch a YouTube transcript by URL and return caption text for translation."""
    try:
        return media_ai.fetch_youtube_transcript(url, language=language)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
