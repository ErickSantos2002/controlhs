"""Login com Microsoft: início, volta da Microsoft, troca do ticket e status.

Copiado do ChamadosHS (card #2985). A Microsoft é simulada trocando as funções
de `app.core.microsoft`. O que se prova é o que a API decide com o que a
Microsoft devolve: quem entra, quem não entra e o que a pessoa vê em cada
falha (sempre um redirect para o front, nunca um 500). Defeitos que isto
pega: conta Microsoft entrando na conta errada, ticket reaproveitado, login
CSRF (state não conferido) e o state com acento derrubando a API.
"""

from datetime import timedelta
from urllib.parse import parse_qs, urlparse

import pytest

from app.core import microsoft
from app.core.config import settings
from app.main import ROTAS_PUBLICAS, app, rotas_sem_login
from app.models.sso_ticket import SsoTicket
from app.services import sso_ticket_service

FRONT = "https://front.exemplo"
CINCO = {
    "MS_TENANT_ID": "tenant",
    "MS_CLIENT_ID": "cliente",
    "MS_CLIENT_SECRET": "segredo",
    "MS_REDIRECT_URI": "https://api.exemplo/auth/microsoft/callback",
    "FRONTEND_URL": FRONT,
}
CALLBACK = "/auth/microsoft/callback"
COOKIE = "sso_state"


@pytest.fixture
def sso(monkeypatch):
    for chave, valor in CINCO.items():
        monkeypatch.setattr(settings, chave, valor)


@pytest.fixture
def microsoft_responde(monkeypatch):
    """Faz a Microsoft devolver o e-mail pedido (ou levantar ErroMicrosoft)."""

    def _com(email=None, erro=False):
        def trocar(code):
            if erro:
                raise microsoft.ErroMicrosoft("troca do code: HTTP 400")
            assert code == "codigo-bom"
            return "token-ms"

        monkeypatch.setattr(microsoft, "trocar_code_por_token", trocar)
        monkeypatch.setattr(microsoft, "email_do_usuario", lambda token: email)

    return _com


def _voltar(cliente, state="estado", cookie="estado", **params):
    if cookie is not None:
        cliente.cookies.set(COOKIE, cookie, path="/auth/microsoft")
    query = {"code": "codigo-bom", **params}
    if state is not None:
        query["state"] = state
    return cliente.get(CALLBACK, params=query, follow_redirects=False)


def _erro(resposta):
    assert resposta.status_code == 302, resposta.text
    destino = urlparse(resposta.headers["location"])
    assert f"{destino.scheme}://{destino.netloc}" == FRONT
    assert destino.path == "/login"
    return parse_qs(destino.query)["erro_sso"][0]


class TestStatus:
    def test_desligado(self, cliente):
        assert cliente.get("/auth/sso/status").json() == {"ativo": False}

    def test_ligado(self, cliente, sso):
        assert cliente.get("/auth/sso/status").json() == {"ativo": True}


class TestInicio:
    def test_redireciona_com_state_e_grava_cookie(self, cliente, sso):
        resposta = cliente.get("/auth/microsoft", follow_redirects=False)

        assert resposta.status_code == 302
        destino = resposta.headers["location"]
        assert destino.startswith("https://login.microsoftonline.com/tenant/")
        state = parse_qs(urlparse(destino).query)["state"][0]
        cookie = resposta.headers["set-cookie"]
        assert f"{COOKIE}={state}" in cookie
        assert "HttpOnly" in cookie
        assert "Secure" in cookie
        assert "samesite=lax" in cookie.lower()
        assert "Path=/auth/microsoft" in cookie

    def test_desligado_volta_ao_login(self, cliente, monkeypatch):
        monkeypatch.setattr(settings, "FRONTEND_URL", FRONT)
        assert _erro(cliente.get("/auth/microsoft", follow_redirects=False)) == "sso_desligado"

    def test_sem_frontend_url_e_404(self, cliente):
        assert cliente.get("/auth/microsoft", follow_redirects=False).status_code == 404


class TestCallbackErros:
    def test_state_diferente(self, cliente, sso):
        assert _erro(_voltar(cliente, state="outro")) == "state_invalido"

    def test_state_ausente(self, cliente, sso):
        assert _erro(_voltar(cliente, state=None)) == "state_invalido"

    def test_cookie_ausente(self, cliente, sso):
        assert _erro(_voltar(cliente, cookie=None)) == "state_invalido"

    def test_state_com_acento_nao_e_500(self, cliente, sso):
        assert _erro(_voltar(cliente, state="estádo")) == "state_invalido"

    def test_cancelado(self, cliente, sso):
        assert _erro(_voltar(cliente, error="access_denied")) == "cancelado"

    def test_outro_erro_da_microsoft(self, cliente, sso):
        assert _erro(_voltar(cliente, error="server_error")) == "falha_microsoft"

    def test_sem_code(self, cliente, sso):
        cliente.cookies.set(COOKIE, "estado", path="/auth/microsoft")
        resposta = cliente.get(CALLBACK, params={"state": "estado"}, follow_redirects=False)
        assert _erro(resposta) == "falha_microsoft"

    def test_falha_na_troca(self, cliente, sso, microsoft_responde):
        microsoft_responde(erro=True)
        assert _erro(_voltar(cliente)) == "falha_microsoft"

    def test_email_sem_usuario(self, cliente, sso, db, microsoft_responde):
        microsoft_responde(email="ninguem@empresa.com")
        assert _erro(_voltar(cliente)) == "usuario_nao_encontrado"

    def test_sem_email(self, cliente, sso, db, microsoft_responde):
        microsoft_responde(email=None)
        assert _erro(_voltar(cliente)) == "usuario_nao_encontrado"

    def test_desligado(self, cliente, monkeypatch):
        monkeypatch.setattr(settings, "FRONTEND_URL", FRONT)
        assert _erro(_voltar(cliente)) == "sso_desligado"

    def test_erro_apaga_o_cookie(self, cliente, sso):
        cookie = _voltar(cliente, state="outro").headers["set-cookie"]
        assert f'{COOKIE}=""' in cookie or "Max-Age=0" in cookie


class TestCaminhoFeliz:
    def test_entra_e_troca_pelo_token(self, cliente, sso, db, microsoft_responde):
        # ciclano (id 3) tem ciclano@empresa.com; a Microsoft devolve com maiúsculas e espaço.
        microsoft_responde(email="  Ciclano@Empresa.COM ")

        resposta = _voltar(cliente)

        assert resposta.status_code == 302
        destino = urlparse(resposta.headers["location"])
        assert f"{destino.scheme}://{destino.netloc}{destino.path}" == f"{FRONT}/auth/callback"
        ticket = parse_qs(destino.query)["ticket"][0]
        cookie = resposta.headers["set-cookie"]
        assert "Max-Age=0" in cookie or f'{COOKIE}=""' in cookie

        troca = cliente.post("/auth/sso/exchange", json={"ticket": ticket})
        assert troca.status_code == 200, troca.text
        corpo = troca.json()
        assert corpo["user_id"] == 3
        assert corpo["username"] == "ciclano"
        assert corpo["role"] == "Usuário"
        assert corpo["token_type"] == "bearer"

        me = cliente.get("/me", headers={"Authorization": f"Bearer {corpo['access_token']}"})
        assert me.status_code == 200
        assert me.json()["id"] == 3

    def test_segunda_troca_falha(self, cliente, db):
        ticket = sso_ticket_service.emitir(db, 3)

        assert cliente.post("/auth/sso/exchange", json={"ticket": ticket}).status_code == 200
        segunda = cliente.post("/auth/sso/exchange", json={"ticket": ticket})
        assert segunda.status_code == 400
        assert segunda.json()["detail"] == "Link de acesso inválido ou expirado."

    def test_ticket_inexistente(self, cliente, db):
        assert cliente.post("/auth/sso/exchange", json={"ticket": "inventado"}).status_code == 400

    def test_ticket_vencido(self, cliente, db, monkeypatch):
        ticket = sso_ticket_service.emitir(db, 3)
        agora = sso_ticket_service._agora()
        monkeypatch.setattr(sso_ticket_service, "_agora", lambda: agora + timedelta(seconds=61))

        assert cliente.post("/auth/sso/exchange", json={"ticket": ticket}).status_code == 400
        db.expire_all()
        assert db.query(SsoTicket).count() == 0

    def test_banco_guarda_so_o_hash(self, db):
        ticket = sso_ticket_service.emitir(db, 3)
        guardado = db.query(SsoTicket).one()
        assert guardado.ticket_hash != ticket
        assert len(guardado.ticket_hash) == 64


def test_rotas_publicas_do_sso_estao_registradas():
    """A trava do main.py derrubaria a API se as rotas não estivessem na lista."""
    for rota in (
        ("GET", "/auth/sso/status"),
        ("GET", "/auth/microsoft"),
        ("GET", "/auth/microsoft/callback"),
        ("POST", "/auth/sso/exchange"),
    ):
        assert rota in ROTAS_PUBLICAS
    assert rotas_sem_login(app) == []
