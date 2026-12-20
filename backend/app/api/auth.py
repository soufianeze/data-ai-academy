from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, login_limiter
from app.core.config import get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db import get_db
from app.models import Role, User
from app.schemas.auth import AuthOut, LoginIn, PasswordChange, ProfileUpdate, RegisterIn, UserOut

router = APIRouter(prefix="/auth", tags=["Authentification"])


def _set_cookie(response: Response, token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=settings.COOKIE_NAME,
        value=token,
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite="lax",
        path="/",
    )


def _auth_response(response: Response, user: User) -> AuthOut:
    token = create_access_token(user.id, user.role)
    _set_cookie(response, token)
    return AuthOut(user=UserOut.model_validate(user), access_token=token)


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(data: RegisterIn, response: Response, db: Session = Depends(get_db)) -> AuthOut:
    if not get_settings().ALLOW_REGISTRATION:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Les inscriptions sont fermées. Contactez l'administrateur.")
    email = data.email.lower()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "Un compte existe déjà avec cette adresse e-mail.")
    user = User(email=email, full_name=data.full_name, password_hash=hash_password(data.password), role=Role.LEARNER)
    db.add(user)
    db.commit()
    db.refresh(user)
    return _auth_response(response, user)


@router.post("/login", response_model=AuthOut)
def login(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)) -> AuthOut:
    email = data.email.lower()
    key = f"{request.client.host if request.client else 'local'}:{email}"
    login_limiter.check(key, get_settings().LOGIN_RATE_LIMIT)
    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if user is None or not verify_password(data.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "E-mail ou mot de passe incorrect.")
    if not user.is_active:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Ce compte est désactivé. Contactez l'administrateur.")
    login_limiter.reset(key)
    return _auth_response(response, user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response) -> Response:
    response.delete_cookie(get_settings().COOKIE_NAME, path="/")
    response.status_code = status.HTTP_204_NO_CONTENT
    return response


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user


@router.patch("/me", response_model=UserOut)
def update_profile(data: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> User:
    user.full_name = " ".join(data.full_name.split())
    db.commit()
    return user


@router.post("/me/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    data: PasswordChange, user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> Response:
    if not verify_password(data.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Le mot de passe actuel est incorrect.")
    user.password_hash = hash_password(data.new_password)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
