import asyncio, os, json, httpx, threading
from fastapi import HTTPException

gate = threading.Lock()
priority = threading.Lock()


def settings():
    base = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
    model = os.getenv("OLLAMA_MODEL", "llama3.2:latest")
    if ":" not in model:
        model += ":latest"
    from urllib.parse import urlsplit

    if urlsplit(base).hostname not in ("localhost", "127.0.0.1", "::1"):
        raise HTTPException(503, "Ollama must run on loopback")
    return base, model


async def installed(client, model):
    response = await client.get("/api/tags", timeout=4)
    response.raise_for_status()
    models = response.json()["models"]
    if not isinstance(models, list):
        raise ValueError()
    return any(
        m["name"] == model and not m.get("remote_host") and "cloud" not in model.lower()
        for m in models
    )


async def chat(messages):
    return await generate(None, messages, None)


async def generate(system, payload, schema):
    if schema is not None and schema.__name__ == "Assessment":
        if not priority.acquire(False):
            raise HTTPException(429, "Report judge busy")
        try:
            for _ in range(100):
                if gate.acquire(False):
                    break
                await asyncio.sleep(0.1)
            else:
                raise HTTPException(429, "Local model busy. Retry shortly.")
        finally:
            priority.release()
    elif priority.locked() or not gate.acquire(False):
        raise HTTPException(429, "Local model busy. Retry shortly.")
    try:
        return await request_json(system, payload, schema)
    finally:
        gate.release()


async def request_json(system, payload, schema):
    base, model = settings()
    try:
        async with httpx.AsyncClient(
            base_url=base,
            trust_env=False,
            timeout=httpx.Timeout(float(os.getenv("OLLAMA_TIMEOUT", "90")), connect=3),
        ) as client:
            if not await installed(client, model):
                raise HTTPException(503, "Configured local Ollama model unavailable")
            if schema is None:
                response = await client.post(
                    "/api/chat", json=dict(model=model, messages=payload, stream=False,
                        options=dict(temperature=0, seed=42, num_ctx=4096, num_predict=512))
                )
                response.raise_for_status()
                body = response.json()
                if body["done"] is not True or body.get("done_reason") == "length":
                    raise ValueError()
                message = body["message"]
                if message["role"] != "assistant" or not isinstance(message["content"], str) or not message["content"].strip():
                    raise ValueError()
                return message["content"].strip()
            response = await client.post(
                "/api/generate",
                json=dict(
                    model=model,
                    stream=False,
                    system=system,
                    prompt=json.dumps(payload),
                    format=schema.model_json_schema(),
                    options=dict(temperature=0, seed=42, num_ctx=4096, num_predict=700),
                ),
            )
            response.raise_for_status()
            body = response.json()
            if body["done"] is not True or body.get("done_reason") == "length":
                raise ValueError()
            return schema.model_validate_json(body["response"])
    except httpx.TimeoutException as exc:
        raise HTTPException(504, "Ollama timed out") from exc
    except (httpx.HTTPError, httpx.InvalidURL) as exc:
        raise HTTPException(503, "Ollama unavailable") from exc
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(502, "Invalid Ollama response") from exc
