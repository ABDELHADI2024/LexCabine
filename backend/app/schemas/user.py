from pydantic import BaseModel, EmailStr, Field
from typing import Optional
from datetime import datetime


class UserBase(BaseModel):
    full_name: str
    email: EmailStr
    role: str = Field(..., pattern="^(ASSOCIE_ADMIN|AVOCAT_COLLAB|SECRETAIRE|COMPTABLE|CLIENT_PORTAIL)$")
    hourly_rate_mad: float = 0


class UserCreate(UserBase):
    password: str = Field(..., min_length=8)
    cabinet_name: Optional[str] = None  # si absent: nouveau cabinet créé
    cabinet_id: Optional[str] = None     # si fourni: rejoindre ce cabinet


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserOut(UserBase):
    id: str
    cabinet_id: Optional[str] = None
    cabinet_name: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
