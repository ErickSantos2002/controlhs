# app/models/sso_ticket.py

from sqlalchemy import Column, ForeignKey, Integer, String, TIMESTAMP

from app.utils.db import Base


class SsoTicket(Base):
    """
    Ticket de uso único entre a volta da Microsoft e o front (60 s).

    Só o sha256 do ticket fica aqui, nem o ticket em claro nem o JWT: quem lê
    o banco não entra na conta de ninguém com o que achar nesta tabela. Quem
    grava e resgata é `app/services/sso_ticket_service.py`.

    `expira_em` é UTC sem fuso, calculado pela API (e não por `now()` do
    banco): os testes rodam em SQLite. Tabela criada pela migration
    `migrations/2026-12-21-add-login-microsoft.sql`.
    """

    __tablename__ = "sso_tickets"

    ticket_hash = Column(String(64), primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    expira_em = Column(TIMESTAMP, nullable=False, index=True)
