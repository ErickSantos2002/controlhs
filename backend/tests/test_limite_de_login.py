"""Limite de tentativas de senha no /login: 401 até o limite, depois 429."""

import pytest

from app.api import auth
from app.core.config import settings
from app.core.rate_limit import JanelaDeslizante

POR_USUARIO = settings.LOGIN_MAX_FALHAS_POR_USUARIO
POR_IP = settings.LOGIN_MAX_FALHAS_POR_IP


# ---- A janela, com o relógio passado à mão ----

def test_bloqueia_no_limite_e_libera_uma_vaga_por_vez():
    j = JanelaDeslizante(max_eventos=3, janela_segundos=100)
    for i in range(3):
        assert j.segundos_ate_liberar("a", 1000 + i) == 0
        j.registrar("a", 1000 + i)
    assert 0 < j.segundos_ate_liberar("a", 1003) <= 100
    assert j.segundos_ate_liberar("b", 1003) == 0
    assert j.segundos_ate_liberar("a", 1099.5) == 1
    assert j.segundos_ate_liberar("a", 1100) == 0
    j.registrar("a", 1100)
    assert j.segundos_ate_liberar("a", 1100) > 0


def test_limpar_zera_e_o_teto_segura_a_memoria():
    j = JanelaDeslizante(max_eventos=1, janela_segundos=100, max_chaves=10)
    j.registrar("a", 1000)
    j.limpar("a")
    assert j.segundos_ate_liberar("a", 1000) == 0
    for i in range(500):
        j.registrar(f"u{i}", 1000)
    assert len(j._eventos) == 10


# ---- A rota ----

@pytest.fixture
def tentar(cliente, db, monkeypatch):
    # Conferir a senha é lento de propósito; aqui a certa é "x".
    monkeypatch.setattr(auth, "verify_password", lambda senha, _: senha == "x")

    def _tentar(username="admin", password="errada", ip="203.0.113.1"):
        return cliente.post(
            "/login",
            json={"username": username, "password": password},
            headers={"X-Forwarded-For": ip},
        )

    return _tentar


def errar(tentar, vezes, **kw):
    for _ in range(vezes):
        assert tentar(**kw).status_code == 401


def test_bloqueia_o_usuario_ate_com_a_senha_certa(tentar):
    errar(tentar, POR_USUARIO)
    r = tentar(password="x")
    assert r.status_code == 429
    assert 0 < int(r.headers["retry-after"]) <= settings.LOGIN_JANELA_SEGUNDOS
    assert r.json()["detail"] == "Muitas tentativas de login. Tente de novo em 15 minutos."


def test_com_a_microsoft_ligada_a_mensagem_mostra_a_saida(tentar, monkeypatch):
    for campo in ("MS_TENANT_ID", "MS_CLIENT_ID", "MS_CLIENT_SECRET", "MS_REDIRECT_URI", "FRONTEND_URL"):
        monkeypatch.setattr(settings, campo, "x")
    errar(tentar, POR_USUARIO)
    assert tentar().json()["detail"].endswith("em 15 minutos ou entre com a Microsoft.")


def test_trocar_caixa_espaco_ou_ip_nao_escapa(tentar):
    errar(tentar, POR_USUARIO)
    for nome in ("ADMIN", " Admin "):
        assert tentar(username=nome, ip="198.51.100.7").status_code == 429


def test_usuario_que_nao_existe_tambem_conta(tentar):
    errar(tentar, POR_USUARIO, username="ninguem")
    assert tentar(username="ninguem").status_code == 429


def test_um_bloqueado_nao_tranca_os_outros(tentar):
    errar(tentar, POR_USUARIO)
    assert tentar(username="fulano", password="x").status_code == 200


def test_acertar_zera_a_conta_do_usuario(tentar):
    errar(tentar, POR_USUARIO - 1)
    assert tentar(password="x").status_code == 200
    errar(tentar, POR_USUARIO)


def test_varredura_do_mesmo_ip_bloqueia_mesmo_com_um_acerto_no_meio(tentar):
    for i in range(POR_IP):
        errar(tentar, 1, username=f"chute{i}")
        if i == 5:
            assert tentar(username="fulano", password="x").status_code == 200
    assert tentar(username="outro").status_code == 429
    assert tentar(username="outro", ip="198.51.100.7").status_code == 401


def test_ip_forjado_no_comeco_do_cabecalho_nao_escapa(tentar):
    for i in range(POR_IP):
        errar(tentar, 1, username=f"chute{i}", ip=f"10.9.8.{i}, 203.0.113.1")
    assert tentar(username="outro", ip="10.1.1.1, 203.0.113.1").status_code == 429


def test_cabecalho_repetido_vale_o_ultimo(tentar, cliente):
    def com_dois(nome):
        return cliente.post(
            "/login",
            json={"username": nome, "password": "errada"},
            headers=[("X-Forwarded-For", "9.9.9.9"), ("X-Forwarded-For", "203.0.113.1")],
        ).status_code

    for i in range(POR_IP):
        assert com_dois(f"chute{i}") == 401
    assert tentar(username="outro", ip="203.0.113.1").status_code == 429
    assert tentar(username="outro", ip="9.9.9.9").status_code == 401


def test_nome_gigante_e_recusado_sem_ocupar_memoria(tentar):
    assert tentar(username="a" * 256).status_code == 422
    assert not auth._falhas_por_usuario._eventos


@pytest.mark.parametrize("senha", ["a\0b", "a" * 5000])
def test_senha_que_nem_da_para_conferir_e_senha_errada(cliente, db, senha):
    """Antes dava 500 só quando o usuário existia, e não contava."""
    for nome in ("admin", "ninguem"):
        r = cliente.post("/login", json={"username": nome, "password": senha})
        assert r.status_code == 401
        assert auth._falhas_por_usuario._eventos[nome]


def test_senha_nova_do_administrador_libera(tentar, cliente, logar_como):
    errar(tentar, POR_USUARIO, username="fulano")
    logar_como("Administrador")
    assert cliente.put("/users/2", json={"setor_id": 0}).status_code == 200
    assert tentar(username="fulano", password="x").status_code == 429
    assert cliente.put("/users/2", json={"password": "nova-senha"}).status_code == 200
    assert tentar(username="fulano", password="x").status_code == 200
