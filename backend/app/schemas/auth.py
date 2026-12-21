# app/schemas/auth.py

from pydantic import BaseModel, Field


class TicketRequest(BaseModel):
    """Corpo de `POST /auth/sso/exchange`: o ticket da volta da Microsoft."""
    ticket: str = Field(..., max_length=200)


class SsoStatus(BaseModel):
    """Se o login com Microsoft está configurado: o front mostra o botão só com `true`."""
    ativo: bool
