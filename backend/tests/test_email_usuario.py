"""E-mail do usuário: base do login com Microsoft (card #2985).

O e-mail é o que liga a conta Microsoft ao usuário do ControlHS. Se dois
usuários tivessem o mesmo e-mail, ou se um colaborador pudesse trocar o
próprio, uma conta Microsoft entraria na conta de outra pessoa. Estes testes
falham se o e-mail deixar de ser normalizado, único, só do administrador e
registrado no log de auditoria.
"""

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import get_current_user, hash_password
from app.main import app
from app.models.log_auditoria import LogAuditoria
from app.models.role import Role
from app.models.user import User
from app.schemas.user import normalizar_email
from app.utils.db import Base, get_db


@pytest.fixture
def db():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    sessao = sessionmaker(bind=engine)()
    for nome in ("Administrador", "Gerente", "Gestor", "Usuário"):
        sessao.add(Role(name=nome))
    sessao.commit()
    papel = {r.name: r.id for r in sessao.query(Role).all()}
    sessao.add_all([
        User(id=1, username="admin", password_hash=hash_password("x"), role_id=papel["Administrador"]),
        User(id=2, username="fulano", password_hash=hash_password("x"), role_id=papel["Usuário"]),
        User(id=3, username="ciclano", password_hash=hash_password("x"), role_id=papel["Usuário"],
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


@pytest.mark.parametrize("entrada,saida", [
    ("  Fulano@Empresa.COM ", "fulano@empresa.com"),
    ("", None),
    ("   ", None),
    (None, None),
])
def test_normaliza_email(entrada, saida):
    assert normalizar_email(entrada) == saida


def test_recusa_email_invalido():
    with pytest.raises(ValueError):
        normalizar_email("isso não é e-mail")


def test_admin_grava_email_normalizado_e_fica_no_log(cliente, db, como):
    como(1)
    r = cliente.put("/users/2", json={"email": " Fulano@Empresa.com"})
    assert r.status_code == 200
    assert r.json()["email"] == "fulano@empresa.com"
    db.expire_all()
    assert db.get(User, 2).email == "fulano@empresa.com"
    log = db.query(LogAuditoria).filter_by(acao="alteracao_de_email", entidade_id=2).one()
    assert log.usuario_id == 1
    assert log.detalhes == {"de": None, "para": "fulano@empresa.com"}


def test_email_de_outro_usuario_e_recusado(cliente, db, como):
    como(1)
    r = cliente.put("/users/2", json={"email": "CICLANO@empresa.com"})
    assert r.status_code == 400
    assert r.json()["detail"] == "E-mail já cadastrado em outro usuário"


def test_null_apaga_e_omitir_nao_mexe(cliente, db, como):
    como(1)
    assert cliente.put("/users/3", json={"password": "nova"}).status_code == 200
    db.expire_all()
    assert db.get(User, 3).email == "ciclano@empresa.com"
    assert cliente.put("/users/3", json={"email": None}).status_code == 200
    db.expire_all()
    assert db.get(User, 3).email is None


def test_criar_usuario_com_email_grava_e_registra(cliente, db, como):
    como(1)
    r = cliente.post("/register", json={"username": "Novo", "password": "x", "email": "Novo@Empresa.com"})
    assert r.status_code == 200, r.text
    assert r.json()["email"] == "novo@empresa.com"
    assert db.query(LogAuditoria).filter_by(acao="alteracao_de_email").count() == 1


def test_criar_com_email_repetido_e_recusado(cliente, db, como):
    como(1)
    r = cliente.post("/register", json={"username": "outro", "password": "x", "email": "ciclano@empresa.com"})
    assert r.status_code == 400


def test_colaborador_nao_troca_o_proprio_email(cliente, db, como):
    como(2)
    assert cliente.put("/users/2", json={"email": "meu@empresa.com"}).status_code == 403
    assert cliente.put("/users/2", json={"password": "nova"}).status_code == 200


def test_lista_de_emails_so_para_administrador(cliente, db, como):
    como(2)
    assert cliente.get("/users/emails").status_code == 403
    como(1)
    r = cliente.get("/users/emails")
    assert r.status_code == 200
    assert r.json() == [{"user_id": 3, "email": "ciclano@empresa.com"}]


def test_listagem_geral_e_me_nao_mostram_email(cliente, db, como):
    como(2)
    assert all("email" not in u for u in cliente.get("/users/").json())
    assert "email" not in cliente.get("/users/3").json()
    assert "email" not in cliente.get("/me").json()
