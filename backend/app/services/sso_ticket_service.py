"""
Ticket de uso único entre a volta da Microsoft e o front.

O callback não pode mandar o JWT na URL (histórico do navegador, log do proxy,
`Referer`): grava um ticket opaco de 60 s apontando para o usuário e manda só
o ticket. O front troca por POST, e só aí o JWT é criado.

No banco fica só o sha256 do ticket e o id do usuário — nem o ticket em claro
nem o JWT: quem lê o banco não pode entrar na conta de ninguém.

Mora no PostgreSQL, e não num dict em memória: com dois workers ou duas
réplicas, a troca cairia num processo que não emitiu o ticket e o login
falharia em metade das tentativas, sem nada no log.

A hora é calculada aqui (UTC sem fuso), e não por `now()` do banco: a suíte
roda em SQLite, e a comparação precisa ser a mesma nos dois.
"""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models.sso_ticket import SsoTicket

VALIDADE_SEGUNDOS = 60


def _agora() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _hash(ticket: str) -> str:
    return hashlib.sha256(ticket.encode()).hexdigest()


def emitir(db: Session, user_id: int) -> str:
    """Grava o hash e devolve o ticket em claro (que nunca vai ao banco). Comita."""
    ticket = secrets.token_urlsafe(32)
    db.add(
        SsoTicket(
            ticket_hash=_hash(ticket),
            user_id=user_id,
            expira_em=_agora() + timedelta(seconds=VALIDADE_SEGUNDOS),
        )
    )
    db.commit()
    return ticket


def resgatar(db: Session, ticket: str) -> Optional[int]:
    """
    Devolve o id do usuário (users.id) e queima o ticket; `None` se não existe, venceu ou
    já foi usado. Comita.

    O `DELETE ... RETURNING` é atômico: de duas trocas simultâneas do mesmo
    ticket, a segunda espera a trava da linha, acha a linha apagada e volta
    vazia. Os vencidos saem na mesma transação — a tabela não acumula lixo.
    """
    if not ticket or "\x00" in ticket:
        return None
    agora = _agora()
    db.execute(delete(SsoTicket).where(SsoTicket.expira_em <= agora))
    user_id = db.execute(
        delete(SsoTicket)
        .where(SsoTicket.ticket_hash == _hash(ticket), SsoTicket.expira_em > agora)
        .returning(SsoTicket.user_id)
    ).scalar_one_or_none()
    db.commit()
    return user_id
