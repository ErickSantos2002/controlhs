"""Toda rota da API exige login, menos as públicas de propósito.

Defeito que motivou (21/12/2026): 24 rotas respondiam sem token em produção,
entre elas POST /register (criava até Administrador) e PUT /users/{id} (trocava
senha e perfil de qualquer um), além de criar/alterar/apagar categorias e
setores e listar patrimônios, anexos, baixas e transferências. Estes testes
falham se alguma rota voltar a ficar aberta.
"""

import pytest
from fastapi.routing import APIRoute

from app.main import ROTAS_PUBLICAS, app, rotas_sem_login


def test_nenhuma_rota_fica_sem_login():
    assert rotas_sem_login(app) == []


def test_rotas_publicas_sao_so_as_esperadas():
    assert ROTAS_PUBLICAS == {
        ("POST", "/login"), ("GET", "/"), ("GET", "/health"),
        # login com Microsoft: tudo antes de haver token
        ("GET", "/auth/sso/status"), ("GET", "/auth/microsoft"),
        ("GET", "/auth/microsoft/callback"), ("POST", "/auth/sso/exchange"),
    }


def _todas_as_rotas():
    for rota in app.routes:
        if not isinstance(rota, APIRoute):
            continue
        for metodo in rota.methods:
            if (metodo, rota.path) not in ROTAS_PUBLICAS:
                yield metodo, rota.path


@pytest.mark.parametrize("metodo,caminho", sorted(_todas_as_rotas()))
def test_rota_sem_token_responde_401(cliente, metodo, caminho):
    url = caminho
    for parametro in ("user_id", "patrimonio_id", "categoria_id", "setor_id", "anexo_id",
                      "baixa_id", "transferencia_id", "log_id", "inventario_id", "item_id", "id"):
        url = url.replace("{" + parametro + "}", "999999")
    resposta = cliente.request(metodo, url, json={})
    assert resposta.status_code == 401, f"{metodo} {caminho} respondeu {resposta.status_code} sem token"


@pytest.mark.parametrize("metodo,caminho", [
    ("POST", "/register"),
    ("PUT", "/users/2"),
    ("POST", "/categorias/"),
    ("PUT", "/categorias/1"),
    ("DELETE", "/categorias/1"),
    ("POST", "/setores/"),
    ("PUT", "/setores/1"),
    ("DELETE", "/setores/1"),
])
def test_colaborador_nao_administra(cliente, logar_como, metodo, caminho):
    logar_como("Usuário", user_id=1)
    corpo = {"username": "x", "password": "y", "nome": "x"}
    resposta = cliente.request(metodo, caminho, json=corpo)
    assert resposta.status_code == 403


@pytest.mark.parametrize("perfil", ["Gestor", "Gerente"])
def test_so_administrador_cria_ou_altera_outro_usuario(cliente, logar_como, perfil):
    logar_como(perfil, user_id=1)
    assert cliente.post("/register", json={"username": "x", "password": "y"}).status_code == 403
    assert cliente.put("/users/2", json={"role_name": "Administrador"}).status_code == 403


def test_usuario_nao_troca_o_proprio_perfil_nem_setor(cliente, logar_como):
    logar_como("Usuário", user_id=1)
    assert cliente.put("/users/1", json={"role_name": "Administrador"}).status_code == 403
    assert cliente.put("/users/1", json={"setor_id": 3}).status_code == 403
    assert cliente.put("/users/1", json={"username": "outro"}).status_code == 403
