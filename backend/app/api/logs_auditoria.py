# app/api/logs_auditoria.py
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import or_, and_, func
from typing import List, Optional
from datetime import datetime
from app.utils.db import get_db
from app.models.log_auditoria import LogAuditoria
from app.models.user import User
from app.schemas.log_auditoria import LogAuditoriaOut, LogAuditoriaListResponse
from app.core.security import exigir_perfil
from app.utils.nomes_do_log import ACOES, ENTIDADES, SEM_USUARIO, combina

# Só leitura, e só do administrador: o log guarda dado de pessoa (troca de
# e-mail). Quem grava é a própria API, com `registrar_log`; uma rota de escrita
# deixaria qualquer um registrar o que quisesse em nome de outro.
router = APIRouter(
    prefix="/logs",
    tags=["Logs de Auditoria"],
    dependencies=[Depends(exigir_perfil("Administrador"))],
)

@router.get("/", response_model=LogAuditoriaListResponse)
def list_logs(
    skip: int = Query(0, ge=0, description="Número de registros a pular (offset)"),
    limit: int = Query(50, ge=1, le=100, description="Número de registros por página (max 100)"),
    entidade: Optional[str] = Query(None, description="Filtrar por entidade (ex: patrimonios, users)"),
    acao: Optional[str] = Query(None, description="Filtrar por ação (ex: Criação, Atualização)"),
    usuario: Optional[str] = Query(None, description="Filtrar por nome de usuário"),
    data_inicio: Optional[str] = Query(None, description="Data inicial (formato: YYYY-MM-DD)"),
    data_fim: Optional[str] = Query(None, description="Data final (formato: YYYY-MM-DD)"),
    busca: Optional[str] = Query(None, description="Busca geral (ação, entidade ou usuário)"),
    db: Session = Depends(get_db),
):
    """
    Lista logs de auditoria com paginação e filtros avançados.

    - **skip**: Registros a pular (para paginação)
    - **limit**: Registros por página (máx 100)
    - **entidade**: Filtrar por tipo de entidade
    - **acao**: Filtrar por ação realizada
    - **usuario**: Filtrar por nome do usuário
    - **data_inicio/data_fim**: Filtrar por período
    - **busca**: Busca geral em ação, entidade e usuário
    """
    # Query base com join para carregar usuário
    query = db.query(LogAuditoria).options(joinedload(LogAuditoria.usuario_rel))

    # Aplicar filtros
    if entidade:
        query = query.filter(LogAuditoria.entidade.ilike(f"%{entidade}%"))

    if acao:
        query = query.filter(LogAuditoria.acao.ilike(f"%{acao}%"))

    if usuario:
        query = query.join(User, LogAuditoria.usuario_id == User.id).filter(
            User.username.ilike(f"%{usuario}%")
        )

    if data_inicio:
        try:
            data_inicio_dt = datetime.strptime(data_inicio, "%Y-%m-%d")
            query = query.filter(LogAuditoria.criado_em >= data_inicio_dt)
        except ValueError:
            raise HTTPException(status_code=400, detail="Formato de data_inicio inválido. Use YYYY-MM-DD")

    if data_fim:
        try:
            data_fim_dt = datetime.strptime(data_fim, "%Y-%m-%d")
            # Adicionar 1 dia para incluir todo o dia final
            from datetime import timedelta
            data_fim_dt = data_fim_dt + timedelta(days=1)
            query = query.filter(LogAuditoria.criado_em < data_fim_dt)
        except ValueError:
            raise HTTPException(status_code=400, detail="Formato de data_fim inválido. Use YYYY-MM-DD")

    busca = (busca or "").strip()
    if busca:
        # No que está gravado, no nome que a tela mostra e em quem fez. A
        # comparação é aqui, e não no banco, porque lá o acento conta; são
        # poucas ações, entidades e pessoas diferentes.
        condicoes = [
            coluna.in_([
                valor
                for (valor,) in db.query(coluna).distinct()
                if combina(busca, valor, nomes.get(valor, ""))
            ])
            for coluna, nomes in (
                (LogAuditoria.acao, ACOES),
                (LogAuditoria.entidade, ENTIDADES),
            )
        ]
        condicoes.append(LogAuditoria.usuario_id.in_([
            id_ for id_, nome in db.query(User.id, User.username) if combina(busca, nome)
        ]))
        if combina(busca, SEM_USUARIO):
            condicoes.append(LogAuditoria.usuario_id.is_(None))
        query = query.filter(or_(*condicoes))

    # Contar total antes de paginar
    total = query.count()

    # Aplicar paginação e ordenação
    logs = query.order_by(LogAuditoria.criado_em.desc(), LogAuditoria.id.desc()).offset(skip).limit(limit).all()

    return LogAuditoriaListResponse(
        total=total,
        pagina=(skip // limit) + 1,
        limite=limit,
        logs=logs
    )

@router.get("/{log_id}", response_model=LogAuditoriaOut)
def get_log(log_id: int, db: Session = Depends(get_db)):
    """Busca um log de auditoria específico."""
    log = db.query(LogAuditoria).filter(LogAuditoria.id == log_id).first()
    if not log:
        raise HTTPException(status_code=404, detail="Log não encontrado.")
    return log
