"""Password hashing (PBKDF2-HMAC-SHA256, 310k iterations) and token generation."""

from __future__ import annotations

import base64
import hashlib
import hmac
import os
import secrets

ITERATIONS = 310_000
READABLE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789"  # omits ambiguous l, o, i, 0, 1


def generate_readable_password() -> str:
    return "-".join("".join(secrets.choice(READABLE_CHARS) for _ in range(5)) for _ in range(4))


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, ITERATIONS)
    salt_b64 = base64.b64encode(salt).decode("ascii")
    digest_b64 = base64.b64encode(digest).decode("ascii")
    return f"pbkdf2_sha256${ITERATIONS}${salt_b64}${digest_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        algo, rounds_str, salt_b64, expected_b64 = stored_hash.split("$")
        if algo != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(expected_b64)
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, int(rounds_str))
        return hmac.compare_digest(candidate, expected)
    except Exception:
        return False
