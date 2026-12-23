"""Configuração comum dos testes da API.

As variáveis precisam existir antes de importar `app`, porque o `Settings`
é criado na importação e exige DATABASE_URL e SECRET_KEY. O banco é SQLite
em memória: os testes daqui não tocam no PostgreSQL.
"""

import os
import sys
from pathlib import Path
from types import SimpleNamespace

os.environ.setdefault("DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "chave-so-para-teste")
os.environ.setdefault("DEBUG", "false")

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.api import auth  # noqa: E402
from app.core.security import get_current_user, hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models.role import Role  # noqa: E402
from app.models.user import User  # noqa: E402
from app.utils.db import Base, get_db  # noqa: E402


# Cifrar é lento de propósito: uma vez basta para todos os testes.
SENHA = hash_password("x")


@pytest.fixture(autouse=True)
def sem_falhas_de_login():
    """A conta de tentativas vive no processo: um teste não pode bloquear o outro."""
    auth._falhas_por_usuario.reset()
    auth._falhas_por_ip.reset()


@pytest.fixture
def cliente():
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def usuario_falso(role: str, user_id: int = 1, setor_id=None):
    """Usuário em memória, só com o que as checagens de perfil leem."""
    return SimpleNamespace(
        id=user_id,
        username=f"teste-{role.lower()}",
        role=SimpleNamespace(name=role),
        setor_id=setor_id,
    )


@pytest.fixture
def logar_como():
    """Faz `get_current_user` devolver um usuário falso com o perfil pedido."""

    def _logar(role: str, user_id: int = 1):
        app.dependency_overrides[get_current_user] = lambda: usuario_falso(role, user_id)

    return _logar


@pytest.fixture
def db():
    """Banco SQLite em memória com os perfis e três usuários: admin (1), fulano (2) e ciclano (3, com e-mail)."""
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    sessao = sessionmaker(bind=engine)()
    for nome in ("Administrador", "Gerente", "Gestor", "Usuário"):
        sessao.add(Role(name=nome))
    sessao.commit()
    papel = {r.name: r.id for r in sessao.query(Role).all()}
    sessao.add_all([
        User(id=1, username="admin", password_hash=SENHA, role_id=papel["Administrador"]),
        User(id=2, username="fulano", password_hash=SENHA, role_id=papel["Usuário"]),
        User(id=3, username="ciclano", password_hash=SENHA, role_id=papel["Usuário"],
             email="ciclano@empresa.com"),
    ])
    sessao.commit()
    app.dependency_overrides[get_db] = lambda: sessao
    yield sessao
    sessao.close()


@pytest.fixture
def como(db):
    def _como(user_id: int):
        usuario = db.get(User, user_id)
        app.dependency_overrides[get_current_user] = lambda: usuario
    return _como
