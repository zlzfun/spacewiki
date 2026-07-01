from app.core.security import (
    create_access_token,
    decode_access_token,
    decrypt_secret,
    encrypt_secret,
    hash_password,
    verify_password,
)


def test_password_hash_roundtrip():
    h = hash_password("s3cret-password")
    assert verify_password("s3cret-password", h)
    assert not verify_password("wrong", h)


def test_secret_encryption_roundtrip():
    token = encrypt_secret("sk-abc123")
    assert token != "sk-abc123"
    assert decrypt_secret(token) == "sk-abc123"


def test_jwt_roundtrip():
    tok = create_access_token("user-42")
    assert decode_access_token(tok) == "user-42"
    assert decode_access_token("garbage.token.here") is None
