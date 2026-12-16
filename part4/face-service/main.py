import os
import io
import json
import logging
from typing import List, Optional
import numpy as np
from PIL import Image, ImageOps

from fastapi import FastAPI, File, UploadFile, Form, HTTPException, Header, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

# Configure Logging (DO NOT LOG BIOMETRIC VECTORS OR RAW IMAGES)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - [%(levelname)s] - %(name)s - %(message)s"
)
logger = logging.getLogger("face-service")

# Configuration via environment variables
MAX_UPLOAD_SIZE = int(os.getenv("MAX_UPLOAD_SIZE_BYTES", 10 * 1024 * 1024))  # Default 10 MB limit
DEFAULT_THRESHOLD = float(os.getenv("FACE_MATCH_THRESHOLD", "0.5"))
INTERNAL_SECRET = os.getenv("INTERNAL_SERVICE_SECRET", "")

app = FastAPI(
    title="Face Verification Service",
    description="Internal Python REST microservice for face encoding & verification",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load face_recognition library
try:
    import face_recognition
    FACE_RECOGNITION_AVAILABLE = True
    logger.info("✅ face_recognition (dlib) library loaded successfully")
except ImportError:
    FACE_RECOGNITION_AVAILABLE = False
    logger.error("❌ face_recognition library not found. Service will FAIL CLOSED for verification requests.")

# ==============================================================================
# Liveness Architecture Interface (Pluggable for V2 Anti-Spoofing Integration)
# ==============================================================================
ENABLE_LIVENESS_CHECK = os.getenv("ENABLE_LIVENESS_CHECK", "false").lower() == "true"

def evaluate_liveness_v2_stub(image_np: np.ndarray) -> dict:
    """
    Pluggable liveness detector stub interface.
    V1 returns liveness_enabled = false to avoid false security claims.
    """
    if not ENABLE_LIVENESS_CHECK:
        return {
            "liveness_enabled": False,
            "is_live": True,
            "liveness_score": None,
            "warning": "V1 performs biometric vector comparison only. Liveness model disabled."
        }
    
    # Placeholder for future V2 AI Anti-Spoofing model
    return {
        "liveness_enabled": True,
        "is_live": True,
        "liveness_score": 1.0,
        "warning": None
    }

def get_face_match_threshold() -> float:
    try:
        val = os.getenv("FACE_MATCH_THRESHOLD")
        if val is not None and val.strip():
            return float(val.strip())
    except ValueError:
        pass
    return DEFAULT_THRESHOLD

def verify_internal_secret(x_internal_secret: Optional[str] = Header(None)):
    """Validates internal secret key if configured."""
    if INTERNAL_SECRET and x_internal_secret != INTERNAL_SECRET:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized internal service call"
        )

def load_image_bytes(file_bytes: bytes) -> np.ndarray:
    if len(file_bytes) > MAX_UPLOAD_SIZE:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Image file size exceeds maximum limit of {MAX_UPLOAD_SIZE // (1024*1024)} MB"
        )
    
    try:
        image = Image.open(io.BytesIO(file_bytes))
        image = ImageOps.exif_transpose(image)  # Correct camera EXIF rotation
        image = image.convert("RGB")
        return np.array(image)
    except Exception as e:
        logger.error(f"Failed to decode image bytes: {type(e).__name__}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file format"
        )

@app.get("/health")
def health_check():
    return {
        "status": "UP" if FACE_RECOGNITION_AVAILABLE else "DEGRADED",
        "service": "face-verification",
        "threshold": get_face_match_threshold(),
        "face_recognition_available": FACE_RECOGNITION_AVAILABLE
    }

@app.post("/encode")
async def encode_face(
    file: UploadFile = File(...),
    x_internal_secret: Optional[str] = Header(None)
):
    """
    Extracts 128-d face descriptor from reference photo.
    Rejects images with 0 faces or multiple faces.
    """
    verify_internal_secret(x_internal_secret)

    if not FACE_RECOGNITION_AVAILABLE:
        return JSONResponse(
            status_code=503,
            content={"success": False, "reason": "face_recognition_unavailable"}
        )

    try:
        file_bytes = await file.read()
        image_np = load_image_bytes(file_bytes)

        face_locations = face_recognition.face_locations(image_np)
        num_faces = len(face_locations)

        if num_faces == 0:
            logger.info("Encode request: No face detected")
            return {"success": False, "reason": "no_face_detected"}

        if num_faces > 1:
            logger.info(f"Encode request: Multiple faces detected ({num_faces})")
            return {"success": False, "reason": "multiple_faces_detected"}

        encodings = face_recognition.face_encodings(image_np, face_locations)
        if not encodings:
            return {"success": False, "reason": "no_face_detected"}

        encoding = encodings[0]
        if encoding.shape != (128,) or np.isnan(encoding).any() or np.isinf(encoding).any():
            logger.error("Encode request: Invalid encoding vector shape or values generated")
            return {"success": False, "reason": "invalid_encoding_generated"}

        descriptor = [float(x) for x in encoding]
        logger.info("Encode request: 128-d face encoding extracted successfully")
        return {"success": True, "descriptor": descriptor}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error handling /encode: {type(e).__name__}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "reason": "processing_error"}
        )

@app.post("/verify")
async def verify_face(
    selfie: UploadFile = File(...),
    reference_descriptor: str = Form(...),
    x_internal_secret: Optional[str] = Header(None)
):
    """
    Compares selfie against stored reference descriptor vector.
    Fails closed if face_recognition is unavailable or vector is invalid.
    """
    verify_internal_secret(x_internal_secret)

    if not FACE_RECOGNITION_AVAILABLE:
        return JSONResponse(
            status_code=503,
            content={"success": False, "match": False, "reason": "face_recognition_unavailable"}
        )

    try:
        # Validate and parse reference descriptor without logging raw vector content
        try:
            ref_vec_list = json.loads(reference_descriptor)
            if not isinstance(ref_vec_list, list) or len(ref_vec_list) != 128:
                logger.warning("Verify request rejected: reference_descriptor is not a 128-element list")
                return {"success": False, "match": False, "reason": "invalid_reference_descriptor"}
            
            ref_vec = np.array(ref_vec_list, dtype=np.float64)
            if ref_vec.shape != (128,) or np.isnan(ref_vec).any() or np.isinf(ref_vec).any():
                logger.warning("Verify request rejected: ref_vec contains NaN or Inf")
                return {"success": False, "match": False, "reason": "invalid_reference_descriptor"}
        except Exception:
            return JSONResponse(
                status_code=400,
                content={"success": False, "match": False, "reason": "invalid_reference_descriptor"}
            )

        file_bytes = await selfie.read()
        selfie_np = load_image_bytes(file_bytes)
        threshold = get_face_match_threshold()

        face_locations = face_recognition.face_locations(selfie_np)
        num_faces = len(face_locations)

        if num_faces == 0:
            logger.info("Verify request: No face detected in selfie")
            return {"success": False, "match": False, "reason": "no_face_detected"}

        if num_faces > 1:
            logger.info(f"Verify request: Multiple faces detected in selfie ({num_faces})")
            return {"success": False, "match": False, "reason": "multiple_faces_detected"}

        selfie_encodings = face_recognition.face_encodings(selfie_np, face_locations)
        if not selfie_encodings:
            return {"success": False, "match": False, "reason": "no_face_detected"}

        selfie_vec = selfie_encodings[0]
        if selfie_vec.shape != (128,) or np.isnan(selfie_vec).any() or np.isinf(selfie_vec).any():
            return {"success": False, "match": False, "reason": "invalid_selfie_encoding"}

        distance = float(np.linalg.norm(ref_vec - selfie_vec))
        is_match = bool(distance <= threshold)

        liveness_info = evaluate_liveness_v2_stub(selfie_np)
        logger.info(f"Verify request completed: match={is_match}, distance={distance:.4f}, threshold={threshold}")

        return {
            "success": True,
            "match": is_match,
            "distance": round(distance, 4),
            "threshold": threshold,
            "liveness": liveness_info,
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error handling /verify: {type(e).__name__}")
        return JSONResponse(
            status_code=500,
            content={"success": False, "match": False, "reason": "processing_error"}
        )

if __name__ == "__main__":
    import uvicorn
    port = int(os.getenv("PORT", 8000))
    uvicorn.run("main:app", host="0.0.0.0", port=port, reload=True)
