from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    get_current_user_payload,
    hash_password,
    limiter,
    sanitize_text,
    verify_password,
)
from app.database.history import HistoryRepository
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UpdateLanguageRequest,
    UserResponse,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
settings = get_settings()


@router.post("/register", response_model=AuthResponse, status_code=status.HTTP_201_CREATED)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def register(request: Request, payload: RegisterRequest) -> AuthResponse:
    existing = HistoryRepository.get_user_by_email(payload.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    clean_name = sanitize_text(payload.full_name, max_length=80)
    hashed = hash_password(payload.password)
    user = HistoryRepository.create_user(
        full_name=clean_name,
        email=payload.email,
        password_hash=hashed,
        preferred_language=payload.preferred_language,
    )

    token = create_access_token(
        {"sub": str(user["id"]), "email": user["email"], "role": user.get("role", "user")}
    )
    return AuthResponse(
        access_token=token,
        user=UserResponse(**user),
    )


@router.post("/login", response_model=AuthResponse)
@limiter.limit(settings.RATE_LIMIT_AUTH)
def login(request: Request, payload: LoginRequest) -> AuthResponse:
    user = HistoryRepository.get_user_by_email(payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = create_access_token(
        {"sub": str(user["id"]), "email": user["email"], "role": user.get("role", "user")}
    )
    safe_user = UserResponse(
        id=user["id"],
        full_name=user["full_name"],
        email=user["email"],
        preferred_language=user["preferred_language"],
        role=user.get("role", "user"),
        created_at=user["created_at"],
    )
    return AuthResponse(access_token=token, user=safe_user)


@router.get("/me", response_model=UserResponse)
def get_me(user_payload: dict = Depends(get_current_user_payload)) -> UserResponse:
    user_id = int(user_payload["sub"])
    user = HistoryRepository.get_user_by_id(user_id)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
    return UserResponse(**user)


@router.patch("/language", response_model=UserResponse)
def update_language(
    payload: UpdateLanguageRequest,
    user_payload: dict = Depends(get_current_user_payload),
) -> UserResponse:
    user_id = int(user_payload["sub"])
    updated = HistoryRepository.update_user_language(user_id, payload.preferred_language)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
    return UserResponse(**updated)
