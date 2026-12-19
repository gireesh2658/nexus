"""Central secret, token, and connection-string redactor for server logs."""
import os
import re
from typing import Iterable

_ENV_SECRET_KEYS = (
    "GEMINI_API_KEY",
    "LIVEKIT_API_SECRET",
    "JWT_SECRET",
    "INTERNAL_API_TOKEN",
)


def redact_secrets(value: object, extra_secrets: Iterable[str] | None = None) -> str:
    """Scrub API keys, bearer tokens, and database credentials from log strings."""
    text = str(value) if value is not None else ""
    if not text:
        return ""

    for env_key in _ENV_SECRET_KEYS:
        secret = os.getenv(env_key)
        if secret and len(secret) > 6:
            text = text.replace(secret, f"[REDACTED_{env_key}]")

    if extra_secrets:
        for secret in extra_secrets:
            if secret and len(secret) > 6:
                text = text.replace(secret, "[REDACTED_API_KEY]")

    text = re.sub(r"AIza[0-9A-Za-z\-_]{20,}", "[REDACTED_KEY]", text)
    text = re.sub(r"Bearer\s+[A-Za-z0-9\-_.~+/]+=*", "Bearer [REDACTED]", text, flags=re.IGNORECASE)
    text = re.sub(r"://[^:\s]*:[^@\s]+@", "://[REDACTED_USER]:[REDACTED_PW]@", text)
    return text
