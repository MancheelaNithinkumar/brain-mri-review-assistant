from fastapi import Request, HTTPException


async def read_image(request: Request):
    if request.headers.get("content-type") not in ("image/jpeg", "image/png"):
        raise HTTPException(415, "Send raw JPEG or PNG bytes")
    raw = bytearray()
    async for chunk in request.stream():
        if len(raw) + len(chunk) > 8 * 1024**2:
            raise HTTPException(413, "Maximum 8 MiB")
        raw.extend(chunk)
    return raw
