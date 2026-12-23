"""Quem grava o quê: a API segue as mesmas regras de perfil das telas.

Cada rota é chamada com um registro que não existe. Quem não pode recebe 403
antes de a API procurar o registro; quem pode passa da checagem e recebe outra
resposta (404 ou 422). Assim o teste não precisa montar o dado de cada domínio.
"""

import pytest

ADMIN = {"Administrador"}
ADMIN_GERENTE = {"Administrador", "Gerente"}
ADMIN_GESTOR = {"Administrador", "Gestor"}
CUIDAM_DE_TODOS = {"Administrador", "Gerente", "Gestor"}
PERFIS = ("Administrador", "Gerente", "Gestor", "Usuário")

REGRAS = [
    ("POST", "/patrimonios/", ADMIN_GESTOR),
    ("PUT", "/patrimonios/999", CUIDAM_DE_TODOS),
    ("DELETE", "/patrimonios/999", ADMIN),
    # Aprovar, rejeitar e efetivar têm rota própria, com a regra de setor.
    ("PUT", "/transferencias/999", ADMIN),
    ("DELETE", "/transferencias/999", ADMIN),
    ("POST", "/baixas/", ADMIN_GERENTE),
    ("PUT", "/baixas/999", ADMIN),
    ("DELETE", "/baixas/999", ADMIN),
    ("POST", "/baixas/999/aprovar", ADMIN),
    ("POST", "/baixas/999/rejeitar", ADMIN),
    ("POST", "/inventarios/", ADMIN_GERENTE),
    ("PUT", "/inventarios/999", ADMIN_GERENTE),
    ("DELETE", "/inventarios/999", ADMIN),
    ("POST", "/inventarios/999/itens", ADMIN_GERENTE),
    ("POST", "/inventarios/999/itens/bulk", ADMIN_GERENTE),
    ("PUT", "/inventarios/999/itens/999", ADMIN_GERENTE),
    ("DELETE", "/inventarios/999/itens/999", ADMIN_GERENTE),
    ("POST", "/inventarios/999/finalizar", ADMIN_GERENTE),
    ("POST", "/inventarios/999/cancelar", ADMIN_GERENTE),
]


@pytest.mark.parametrize("perfil", PERFIS)
@pytest.mark.parametrize("metodo,caminho,podem", REGRAS, ids=[f"{m} {c}" for m, c, _ in REGRAS])
def test_perfil_que_grava(cliente, db, logar_como, metodo, caminho, podem, perfil):
    logar_como(perfil)
    # Rejeitar baixa confere o perfil dentro da função, depois do corpo: sem o
    # motivo, a resposta seria 422 para todos. As outras rotas o ignoram.
    resposta = cliente.request(metodo, caminho, json={"motivo_rejeicao": "x"})
    if perfil in podem:
        assert resposta.status_code in (400, 404, 422), resposta.text
    else:
        assert resposta.status_code == 403


@pytest.mark.parametrize("perfil", PERFIS)
@pytest.mark.parametrize("caminho", ["/patrimonios/", "/transferencias/", "/baixas/", "/inventarios/"])
def test_todos_continuam_lendo(cliente, db, logar_como, caminho, perfil):
    logar_como(perfil)
    assert cliente.get(caminho).status_code == 200


def test_usuario_comum_continua_pedindo_transferencia_do_proprio_bem(cliente, db, como):
    from app.models.patrimonio import Patrimonio
    from app.models.setor import Setor

    db.add_all([Setor(id=1, nome="A"), Setor(id=2, nome="B")])
    db.add(Patrimonio(id=1, nome="Bem", setor_id=1, responsavel_id=2, status="ativo"))
    db.commit()
    como(2)
    pedido = {"patrimonio_id": 1, "setor_destino_id": 2, "motivo": "mudança"}
    assert cliente.post("/transferencias/", json=pedido).status_code == 200
