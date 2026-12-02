"""
GetMyPair footwear background remover (rembg).

Runs next to the Node API (EC2, PM2, 127.0.0.1:8001) or on Cloud Run.

POST /remove  -> raw image bytes in, transparent PNG out.
Called only by getmypair-api (server-to-server). Protected by X-Service-Key.
"""

import asyncio
import hmac
import io
import os

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import Response
from PIL import Image, ImageOps
from rembg import new_session, remove
from starlette.concurrency import run_in_threadpool

MODEL = os.environ.get("BG_MODEL", "isnet-general-use")
SERVICE_KEY = os.environ.get("BG_SERVICE_KEY", "")

MAX_UPLOAD_BYTES = 8 * 1024 * 1024  # app caps article photos at 5MB
MAX_SIDE_PX = 2000  # bounds CPU time per request
CROP_MARGIN = 0.08  # same 8% margin the old remove.bg call used
# Cutouts run one at a time by default so a small EC2 instance never runs out
# of memory or starves the Node API. Extra requests simply wait their turn.
MAX_CONCURRENT = max(1, int(os.environ.get("BG_MAX_CONCURRENT", "1")))

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
session = new_session(MODEL)
_slots = asyncio.Semaphore(MAX_CONCURRENT)


def _crop_to_subject(cutout: Image.Image) -> Image.Image:
    alpha_box = cutout.getchannel("A").getbbox()
    if not alpha_box:
        return cutout
    left, top, right, bottom = alpha_box
    pad = int(max(right - left, bottom - top) * CROP_MARGIN)
    left = max(0, left - pad)
    top = max(0, top - pad)
    right = min(cutout.width, right + pad)
    bottom = min(cutout.height, bottom + pad)
    return cutout.crop((left, top, right, bottom))


def _process(raw: bytes) -> bytes:
    try:
        image = Image.open(io.BytesIO(raw))
        image = ImageOps.exif_transpose(image).convert("RGB")
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=400, detail="Could not read image") from exc

    if max(image.size) > MAX_SIDE_PX:
        image.thumbnail((MAX_SIDE_PX, MAX_SIDE_PX))

    cutout = remove(image, session=session)
    cutout = _crop_to_subject(cutout)

    out = io.BytesIO()
    cutout.save(out, format="PNG", optimize=True)
    return out.getvalue()


@app.get("/health")
def health() -> dict:
    return {"ok": True, "model": MODEL}


@app.post("/remove")
async def remove_background(request: Request) -> Response:
    if not SERVICE_KEY:
        raise HTTPException(status_code=503, detail="Service not configured")

    supplied = request.headers.get("x-service-key", "")
    if not hmac.compare_digest(supplied, SERVICE_KEY):
        raise HTTPException(status_code=401, detail="Unauthorized")

    raw = await request.body()
    if not raw:
        raise HTTPException(status_code=400, detail="Image file is required")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image too large")

    async with _slots:
        png = await run_in_threadpool(_process, raw)

    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "no-store"},
    )
