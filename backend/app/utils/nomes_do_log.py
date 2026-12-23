# app/utils/nomes_do_log.py
"""
Nomes que a tela mostra no lugar do que está gravado no log.

A busca é feita aqui, então a API precisa conhecê-los. A outra cópia é
`frontend/src/lib/logs.ts`: mudou uma, muda a outra.
"""
import unicodedata

ACOES = {
    "alteracao_de_email": "Alteração de e-mail",
    # Gravadas pelo front até dezembro de 2026.
    "criar_baixa": "Solicitação de Baixa",
    "aprovar_baixa": "Aprovação de Baixa",
    "rejeitar_baixa": "Rejeição de Baixa",
    "criar_transferencia": "Solicitação de Transferência",
    "excluir_transferencia": "Exclusão de Transferência",
}

ENTIDADES = {
    "anexos": "Anexo",
    "baixa": "Baixa",
    "baixas": "Baixa",
    "categorias": "Categoria",
    "inventarios": "Inventário",
    "itens_inventario": "Item de inventário",
    "patrimonios": "Patrimônio",
    "setores": "Setor",
    "transferencia": "Transferência",
    "transferencias": "Transferência",
    "users": "Usuário",
}


def _simples(texto: str) -> str:
    """Sem acento e em minúsculas."""
    decomposto = unicodedata.normalize("NFD", texto)
    return "".join(c for c in decomposto if not unicodedata.combining(c)).lower()


def codigos_com_nome(busca: str) -> tuple[list[str], list[str]]:
    """As ações e as entidades cujo nome na tela contém o texto."""
    alvo = _simples(busca)
    return tuple(
        [codigo for codigo, nome in nomes.items() if alvo in _simples(nome)]
        for nomes in (ACOES, ENTIDADES)
    )
