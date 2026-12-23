from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.config import settings

BCRYPT_MAX_BYTES = 72


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(plain_password: str, hashed_password: str) -> bool:
    if len(plain_password.encode()) > BCRYPT_MAX_BYTES:
        return False
    return bcrypt.checkpw(plain_password.encode(), hashed_password.encode())


def create_access_token(subject: str, token_version: int = 0) -> str:
    expire = datetime.now(UTC) + timedelta(
        minutes=settings.jwt_access_token_expire_minutes
    )
    payload = {"sub": subject, "exp": expire, "type": "access", "ver": token_version}
    return jwt.encode(
        payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm
    )


def create_refresh_token(subject: str, token_version: int = 0, jti: str = "") -> str:
    expire = datetime.now(UTC) + timedelta(
        minutes=settings.jwt_refresh_token_expire_minutes
    )
    payload = {
        "sub": subject,
        "exp": expire,
        "type": "refresh",
        "ver": token_version,
        "jti": jti,
    }
    return jwt.encode(
        payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm
    )


def create_device_token(username: str, jti: str, max_age: int) -> str:
    """Marks a browser on which this username has signed in. It gives no access."""
    expire = datetime.now(UTC) + timedelta(seconds=max_age)
    payload = {"sub": username, "exp": expire, "type": "device", "jti": jti}
    return jwt.encode(
        payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm
    )


def decode_token(token: str) -> dict | None:
    try:
        payload = jwt.decode(
            token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm]
        )
        return payload
    except jwt.InvalidTokenError:
        return None
