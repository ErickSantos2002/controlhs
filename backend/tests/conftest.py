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

from app.core.security import get_current_user  # noqa: E402
from app.main import app  # noqa: E402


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
