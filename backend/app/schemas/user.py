# app/schemas/user.py

from pydantic import BaseModel, Field, field_validator
from typing import Optional
from email_validator import validate_email, EmailNotValidError
from datetime import datetime

# ========================================
# E-MAIL
# ========================================

def normalizar_email(valor: Optional[str]) -> Optional[str]:
    """
    A forma única do e-mail no ControlHS: sem espaço nas pontas e minúsculo.

    É por ela que o login com Microsoft acha a conta, comparando por igualdade.
    Vazio vira `None` (apaga). Formato inválido levanta `ValueError`. Não
    consulta DNS: o e-mail é corporativo e conferido pela Microsoft no login.
    """
    if valor is None:
        return None
    if not isinstance(valor, str):
        raise ValueError("e-mail precisa ser texto")
    limpo = valor.strip().lower()
    if not limpo:
        return None
    try:
        validate_email(limpo, check_deliverability=False)
    except EmailNotValidError as erro:
        raise ValueError(f"e-mail inválido: {erro}") from erro
    return limpo


# ========================================
# SCHEMAS DE SUPORTE
# ========================================

class RoleOut(BaseModel):
    id: int
    name: str

    model_config = {
        "from_attributes": True
    }

class SetorOut(BaseModel):
    """Schema simplificado de Setor para evitar imports circulares"""
    id: int
    nome: str

    model_config = {
        "from_attributes": True
    }

# ========================================
# SCHEMAS DE USER
# ========================================

class UserCreate(BaseModel):
    username: str
    password: str
    role_name: Optional[str] = None
    setor_id: Optional[int] = None  # 🆕 NOVO CAMPO
    email: Optional[str] = None

    _normalizar_email = field_validator("email", mode="before")(normalizar_email)
    
    class Config:
        json_schema_extra = {
            "example": {
                "username": "joao.silva",
                "password": "senha123",
                "role_name": "Gestor",
                "setor_id": 1
            }
        }

class UserLogin(BaseModel):
    # O nome fica na memória do limite de tentativas: não pode ser gigante.
    username: str = Field(max_length=255)
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    created_at: Optional[datetime]
    role: Optional[RoleOut]
    setor_id: Optional[int] = None  # 🆕 NOVO CAMPO
    setor: Optional[SetorOut] = None  # 🆕 NOVO CAMPO (objeto completo)

    model_config = {
        "from_attributes": True
    }

class UserAdminOut(UserOut):
    """Resposta das rotas de administração: inclui o e-mail."""
    email: Optional[str] = None


class EmailDeUsuario(BaseModel):
    user_id: int
    email: str


class UserUpdate(BaseModel):
    username: Optional[str] = None
    password: Optional[str] = None
    role_name: Optional[str] = None
    setor_id: Optional[int] = None  # 🆕 NOVO CAMPO
    # Omitido = não mexe; null ou vazio = apaga (ver model_fields_set na rota).
    email: Optional[str] = None

    _normalizar_email = field_validator("email", mode="before")(normalizar_email)