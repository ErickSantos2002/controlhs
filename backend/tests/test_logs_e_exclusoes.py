"""O log é do administrador e só a API grava nele; setor e categoria em uso não se excluem."""

import re
from datetime import datetime
from pathlib import Path

import pytest

from app.models.categoria import Categoria
from app.models.inventario import Inventario
from app.models.log_auditoria import LogAuditoria
from app.models.patrimonio import Patrimonio
from app.models.setor import Setor
from app.models.transferencia import Transferencia
from app.models.user import User
from app.utils.nomes_do_log import ACOES, ENTIDADES

NAO_ADMIN = ("Gerente", "Gestor", "Usuário")


@pytest.mark.parametrize("caminho", ["/logs/", "/logs/1"])
@pytest.mark.parametrize("perfil", NAO_ADMIN)
def test_log_so_para_administrador(cliente, db, logar_como, perfil, caminho):
    logar_como(perfil)
    assert cliente.get(caminho).status_code == 403


def test_administrador_le_o_log(cliente, db, logar_como):
    logar_como("Administrador")
    assert cliente.get("/logs/").status_code == 200
    assert cliente.get("/logs/1").status_code == 404


def test_ninguem_grava_no_log_por_fora(cliente, db, logar_como):
    logar_como("Administrador")
    falso = {"acao": "x", "entidade": "users", "usuario_id": 2}
    assert cliente.post("/logs/", json=falso).status_code == 405
    assert db.query(LogAuditoria).count() == 0


def test_registros_do_mesmo_instante_saem_pelo_mais_novo(cliente, db, logar_como):
    quando = datetime(2026, 12, 1, 12, 0)
    db.add_all([LogAuditoria(id=i, acao="a", entidade="e", criado_em=quando) for i in (1, 2, 3)])
    db.commit()
    logar_como("Administrador")
    paginas = [cliente.get(f"/logs/?limit=1&skip={i}").json()["logs"][0]["id"] for i in range(3)]
    assert paginas == [3, 2, 1]


@pytest.mark.parametrize("busca, esperados", [
    ("e-mail", [1]),
    ("Alteração", [1]),
    ("alteracao de", [1]),
    ("alteracao_de_email", [1]),
    ("Usuário", [1]),
    ("USUARIO", [1]),
    ("Patrimônio", [2, 3]),
    ("item de inventário", [4]),
    ("Efetivação", [2]),
    ("gestor", [3]),
    ("  ", [1, 2, 3, 4, 5]),
    ("criar baixa", []),
    ("Solicitação de baixa", [5]),
    ("nada disso", []),
    # A ação já gravada em português também se acha sem acento.
    ("efetivacao de transferencia", [2]),
    ("transferência", [2]),
    ("SOLICITACAO", [5]),
    # Quem fez: a pessoa, ou "Sistema" quando não há.
    ("sistema", [1, 2, 4, 5]),
    ("GESTOR77", [3]),
    # Não são curingas: valem pelo que são.
    ("%", []),
    ("_", [1, 4, 5]),
])
def test_busca_pelo_nome_que_a_tela_mostra(cliente, db, logar_como, busca, esperados):
    autor = User(id=77, username="gestor77", password_hash="x", role_id=1)
    db.add(autor)
    db.add_all([
        LogAuditoria(id=1, acao="alteracao_de_email", entidade="users"),
        LogAuditoria(id=2, acao="Efetivação de Transferência", entidade="patrimonios"),
        LogAuditoria(id=3, acao="Outra", entidade="patrimonios", usuario_id=77),
        LogAuditoria(id=4, acao="Outra", entidade="itens_inventario"),
        LogAuditoria(id=5, acao="criar_baixa", entidade="baixa"),
    ])
    db.commit()
    logar_como("Administrador")
    resposta = cliente.get("/logs/", params={"busca": busca, "limit": 2}).json()
    assert resposta["total"] == len(esperados)
    achados = []
    for pula in range(0, 6, 2):
        achados += cliente.get("/logs/", params={"busca": busca, "limit": 2, "skip": pula}).json()["logs"]
    assert sorted(l["id"] for l in achados) == esperados


@pytest.fixture
def cadastros(db):
    db.add_all([Setor(id=1, nome="Oficina"), Setor(id=2, nome="Vazio"),
                Categoria(id=1, nome="Móveis"), Categoria(id=2, nome="Vazia")])
    db.commit()
    return db


def _bem(**campos):
    return Patrimonio(id=1, nome="Mesa", status="baixado", **campos)


def test_setor_com_bem_nao_se_exclui(cliente, cadastros, logar_como):
    cadastros.add(_bem(setor_id=1))
    cadastros.commit()
    logar_como("Administrador")
    resposta = cliente.delete("/setores/1")
    assert resposta.status_code == 400
    assert resposta.json()["detail"] == (
        "Não é possível excluir: há bens, pessoas, transferências ou inventários ligados a este setor."
    )
    cadastros.expire_all()
    assert cadastros.get(Patrimonio, 1).setor_id == 1


def test_setor_com_pessoa_nao_se_exclui(cliente, cadastros, logar_como):
    cadastros.get(User, 2).setor_id = 1
    cadastros.commit()
    logar_como("Gerente")
    assert cliente.delete("/setores/1").status_code == 400
    cadastros.expire_all()
    assert cadastros.get(User, 2).setor_id == 1


@pytest.mark.parametrize("ponta", ["setor_origem_id", "setor_destino_id"])
def test_setor_com_transferencia_nao_se_exclui(cliente, cadastros, logar_como, ponta):
    cadastros.add(_bem(setor_id=2))
    cadastros.add(Transferencia(id=1, patrimonio_id=1, **{ponta: 1}))
    cadastros.commit()
    logar_como("Administrador")
    assert cliente.delete("/setores/1").status_code == 400
    cadastros.expire_all()
    assert getattr(cadastros.get(Transferencia, 1), ponta) == 1


def test_categoria_com_bem_nao_se_exclui(cliente, cadastros, logar_como):
    cadastros.add(_bem(categoria_id=1))
    cadastros.commit()
    logar_como("Administrador")
    resposta = cliente.delete("/categorias/1")
    assert resposta.status_code == 400
    assert resposta.json()["detail"] == "Não é possível excluir: há bens ou inventários ligados a esta categoria."
    cadastros.expire_all()
    assert cadastros.get(Patrimonio, 1).categoria_id == 1


@pytest.mark.parametrize("caminho, filtro", [
    ("/setores/1", "filtro_setor_id"),
    ("/categorias/1", "filtro_categoria_id"),
])
def test_escopo_de_inventario_nao_se_exclui(cliente, cadastros, logar_como, caminho, filtro):
    cadastros.add(Inventario(id=1, titulo="Conferência", status="concluido", **{filtro: 1}))
    cadastros.commit()
    logar_como("Administrador")
    assert cliente.delete(caminho).status_code == 400
    cadastros.expire_all()
    assert getattr(cadastros.get(Inventario, 1), filtro) == 1


@pytest.mark.parametrize("caminho", ["/setores/2", "/categorias/2"])
def test_sem_uso_se_exclui(cliente, cadastros, logar_como, caminho):
    logar_como("Gerente")
    assert cliente.delete(caminho).status_code == 204


def test_busca_junto_com_o_filtro_de_usuario(cliente, db, logar_como):
    db.add(User(id=77, username="gestor77", password_hash="x", role_id=1))
    db.add_all([
        LogAuditoria(id=1, acao="Criação", entidade="setores", usuario_id=77),
        LogAuditoria(id=2, acao="Criação", entidade="setores"),
    ])
    db.commit()
    logar_como("Administrador")
    resposta = cliente.get("/logs/", params={"busca": "criacao", "usuario": "gestor"})
    assert [l["id"] for l in resposta.json()["logs"]] == [1]


def test_nomes_do_log_iguais_aos_da_tela():
    tela = (Path(__file__).parents[2] / "frontend/src/lib/logs.ts").read_text(encoding="utf-8")
    pares = dict(re.findall(r"\['(\w+)', '([^']+)'\]", tela))
    assert pares == {**ACOES, **ENTIDADES}
