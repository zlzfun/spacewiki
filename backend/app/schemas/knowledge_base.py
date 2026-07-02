import uuid

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import KbRole


class KbCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str | None = None
    is_public: bool = False


class KbUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    is_public: bool | None = None
    schema_config: str | None = None


class KbOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    owner_id: uuid.UUID
    name: str
    description: str | None
    is_public: bool
    storage_used: int
    schema_config: str | None = None
    my_role: KbRole | None = None


class MemberAdd(BaseModel):
    email: EmailStr
    role: KbRole = KbRole.reader


class MemberRoleUpdate(BaseModel):
    role: KbRole


class MemberOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    email: EmailStr
    display_name: str
    role: KbRole
