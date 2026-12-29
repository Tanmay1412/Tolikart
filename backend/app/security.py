"""Password hashing and login tokens, using only Python's standard library."""

import hashlib
import hmac
import secrets

# scrypt settings recommended by OWASP: slow on purpose, so guessing is expensive.
SCRYPT = {"n": 2**14, "r": 8, "p": 5}


def hash_password(password: str) -> str:
    """Returns "salt:hash". The password itself is never stored."""
    salt = secrets.token_bytes(16)  # random, so equal passwords get different hashes
    digest = hashlib.scrypt(password.encode(), salt=salt, **SCRYPT)
    return f"{salt.hex()}:{digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    """Checks a password against a value made by hash_password."""
    salt, digest = stored.split(":")
    attempt = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), **SCRYPT)
    # Takes the same time wherever the difference is, so timing reveals nothing.
    return hmac.compare_digest(attempt, bytes.fromhex(digest))


# Checked when the email is unknown, so login takes equally long either way.
DUMMY_HASH = hash_password(secrets.token_hex(16))


def new_token() -> str:
    """A random login token that can't be guessed."""
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """Only this hash is stored, so a leaked database can't be used to log in."""
    return hashlib.sha256(token.encode()).hexdigest()
