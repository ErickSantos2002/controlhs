# app/api/auth.py

import logging
import math
import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import RedirectResponse
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session
from app.schemas.user import UserCreate, UserLogin, UserOut, UserUpdate, UserAdminOut, EmailDeUsuario, normalizar_email
from app.schemas.auth import TicketRequest, SsoStatus
from app.core import microsoft
from app.core.config import settings
from app.core.rate_limit import JanelaDeslizante
from app.services import sso_ticket_service
from app.utils.logs import registrar_log
from app.models.user import User
from app.models.role import Role
from app.models.setor import Setor  # 🆕 IMPORT
from app.utils.db import get_db
from app.core.security import hash_password, verify_password, create_access_token
from sqlalchemy import func
from app.core.security import get_current_user, exigir_perfil

router = APIRouter()
logger = logging.getLogger(__name__)

_falhas_por_usuario = JanelaDeslizante(
    settings.LOGIN_MAX_FALHAS_POR_USUARIO, settings.LOGIN_JANELA_SEGUNDOS
)
_falhas_por_ip = JanelaDeslizante(
    settings.LOGIN_MAX_FALHAS_POR_IP, settings.LOGIN_JANELA_SEGUNDOS
)


def _ip_do_cliente(request: Request) -> str:
    """O IP escrito pelo nosso proxy, contado do fim (ver PROXY_HOPS_CONFIAVEIS)."""
    hops = settings.PROXY_HOPS_CONFIAVEIS
    encaminhado = ",".join(request.headers.getlist("x-forwarded-for"))
    partes = [p.strip() for p in encaminhado.split(",") if p.strip()]
    if hops and partes:
        return partes[max(0, len(partes) - hops)]
    return request.client.host if request.client else "desconhecido"


def _chave_usuario(username: str) -> str:
    # O login não liga para maiúsculas; se a conta ligasse, bastaria trocá-las.
    return username.strip().lower()


def _barrar_excesso_de_tentativas(chave: str, ip: str) -> None:
    """429 para quem já errou demais, mesmo que agora a senha esteja certa."""
    espera = max(
        _falhas_por_usuario.segundos_ate_liberar(chave),
        _falhas_por_ip.segundos_ate_liberar(ip),
    )
    if not espera:
        return
    minutos = math.ceil(espera / 60)
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=(
            f"Muitas tentativas de login. Tente de novo em {minutos} minuto{'s' if minutos > 1 else ''}"
            + (" ou entre com a Microsoft." if settings.sso_ativo else ".")
        ),
        headers={"Retry-After": str(espera)},
    )


def _emitir_token(user: User) -> dict:
    """
    A resposta de login, igual para toda forma de entrar: senha e Microsoft.
    Uma cópia só: o que muda o token muda nas duas.
    """
    access_token = create_access_token(
        data={
            "sub": user.username,
            "user_id": user.id,
            "role": user.role.name,
            "setor_id": user.setor_id,
        }
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role.name,
        "username": user.username,
        "user_id": user.id,
        "setor_id": user.setor_id,
    }


def _garantir_email_livre(db: Session, email, ignorar_id=None) -> None:
    """400 se outro usuário já tem este e-mail (`email` já vem normalizado)."""
    if not email:
        return
    consulta = db.query(User).filter(User.email == email)
    if ignorar_id is not None:
        consulta = consulta.filter(User.id != ignorar_id)
    if consulta.first():
        raise HTTPException(status_code=400, detail="E-mail já cadastrado em outro usuário")


def _registrar_troca_de_email(db: Session, alvo_id: int, autor_id: int, de, para) -> None:
    """O e-mail decide quem entra pela Microsoft: toda mudança vai para o log."""
    registrar_log(
        db,
        acao="alteracao_de_email",
        entidade="users",
        entidade_id=alvo_id,
        usuario_id=autor_id,
        detalhes={"de": de, "para": para},
    )


@router.post("/register", response_model=UserAdminOut)
def register(
    user_in: UserCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(exigir_perfil("Administrador")),
):
    """
    Registra um novo usuário no sistema. Só administrador.
    
    🆕 Agora aceita setor_id para vincular o usuário a um setor.
    """
    # Verifica se username já existe
    user = db.query(User).filter(User.username == user_in.username).first()
    if user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )

    # Busca a role pelo nome, ou usa 'Usuário' como padrão
    role_name = user_in.role_name or "Usuário"
    role = db.query(Role).filter(Role.name == role_name).first()
    if not role:
        raise HTTPException(status_code=400, detail=f"Role '{role_name}' not found.")
    
    # 🆕 Valida setor_id se fornecido
    if user_in.setor_id:
        setor = db.query(Setor).filter(Setor.id == user_in.setor_id).first()
        if not setor:
            raise HTTPException(status_code=400, detail=f"Setor {user_in.setor_id} não encontrado.")
    
    _garantir_email_livre(db, user_in.email)

    new_user = User(
        username=user_in.username.lower(),
        email=user_in.email,
        password_hash=hash_password(user_in.password),
        role_id=role.id,
        setor_id=user_in.setor_id  # 🆕 NOVO CAMPO
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    if new_user.email:
        _registrar_troca_de_email(db, new_user.id, admin.id, None, new_user.email)
    return new_user


@router.post("/login")
def login(user_in: UserLogin, request: Request, db: Session = Depends(get_db)):
    """
    Autentica um usuário e retorna um token JWT.
    
    🆕 Agora retorna também o setor_id no token.

    Erros demais, por usuário ou por IP, dão 429 por um tempo. Entrar pela
    Microsoft não passa por aqui e continua funcionando.
    """
    chave, ip = _chave_usuario(user_in.username), _ip_do_cliente(request)
    _barrar_excesso_de_tentativas(chave, ip)

    user = (
        db.query(User)
        .filter(func.lower(User.username) == user_in.username.lower())
        .first()
    )

    if not user or not verify_password(user_in.password, user.password_hash):
        _falhas_por_usuario.registrar(chave)
        _falhas_por_ip.registrar(ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )

    # Só a conta do usuário: se zerasse a do IP, quem tem um login poderia
    # testar as senhas dos outros sem limite.
    _falhas_por_usuario.limpar(chave)
    return _emitir_token(user)


@router.get("/users/", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Lista todos os usuários cadastrados no sistema.
    Requer autenticação.
    
    🆕 Agora retorna também o setor de cada usuário.
    """
    users = db.query(User).all()
    return users


# Antes de /users/{user_id}: na ordem inversa, "emails" seria lido como id.
@router.get("/users/emails", response_model=list[EmailDeUsuario])
def listar_emails(
    db: Session = Depends(get_db),
    _: User = Depends(exigir_perfil("Administrador")),
):
    """E-mails cadastrados. Só administrador: a listagem geral não mostra e-mail."""
    linhas = db.query(User.id, User.email).filter(User.email.isnot(None)).order_by(User.id).all()
    return [EmailDeUsuario(user_id=i, email=e) for i, e in linhas]


@router.get("/users/{user_id}", response_model=UserOut)
def get_user_by_id(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Obtém informações de um usuário específico.
    
    🆕 Agora retorna também o setor do usuário.
    """
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"Usuário {user_id} não encontrado")
    return user


@router.put("/users/{user_id}", response_model=UserAdminOut)
def update_user(
    user_id: int,
    user_in: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Atualiza informações de um usuário.

    Administrador altera qualquer usuário. Os demais só trocam a própria senha:
    nome, perfil e setor ficam com o administrador.
    
    🆕 Agora permite atualizar o setor_id do usuário.
    """
    eh_admin = current_user.role is not None and current_user.role.name == "Administrador"
    if not eh_admin:
        so_a_propria_senha = (
            user_id == current_user.id
            and user_in.username is None
            and user_in.role_name is None
            and user_in.setor_id is None
            and "email" not in user_in.model_fields_set
        )
        if not so_a_propria_senha:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Seu perfil não tem permissão para esta ação.",
            )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Atualiza username
    if user_in.username:
        user.username = user_in.username.lower()
    
    # Atualiza password
    if user_in.password:
        user.password_hash = hash_password(user_in.password)
    
    # Atualiza role
    if user_in.role_name:
        role = db.query(Role).filter(Role.name == user_in.role_name).first()
        if not role:
            raise HTTPException(status_code=400, detail=f"Role '{user_in.role_name}' not found.")
        user.role_id = role.id
    
    # 🆕 Atualiza setor
    if user_in.setor_id is not None:
        if user_in.setor_id == 0:
            # Permite remover o setor setando como None
            user.setor_id = None
        else:
            setor = db.query(Setor).filter(Setor.id == user_in.setor_id).first()
            if not setor:
                raise HTTPException(status_code=400, detail=f"Setor {user_in.setor_id} não encontrado.")
            user.setor_id = user_in.setor_id

    # E-mail: omitido não mexe; null ou vazio apaga.
    email_anterior = user.email
    if "email" in user_in.model_fields_set and user_in.email != email_anterior:
        _garantir_email_livre(db, user_in.email, ignorar_id=user.id)
        user.email = user_in.email

    db.commit()
    db.refresh(user)
    if user_in.password:
        # Quem ganhou senha nova entra já, sem esperar o bloqueio passar.
        _falhas_por_usuario.limpar(_chave_usuario(user.username))
    if user.email != email_anterior:
        _registrar_troca_de_email(db, user.id, current_user.id, email_anterior, user.email)
    return user


@router.get("/me", response_model=UserOut)
def read_me(current_user: User = Depends(get_current_user)):
    """
    Retorna informações do usuário logado.
    
    🆕 Agora retorna também o setor do usuário.
    """
    return current_user


# ---------------------------------------------------------- login com Microsoft
#
# Copiado do ChamadosHS (card #2985). Quem não tem usuário com o e-mail da
# conta Microsoft não entra: não há cadastro automático. O e-mail é gravado
# pelo administrador (PUT /users/{id}).

COOKIE_STATE = "sso_state"
CAMINHO_COOKIE = "/auth/microsoft"  # cobre /auth/microsoft/callback
TICKET_INVALIDO = "Link de acesso inválido ou expirado."


def _para_o_front(caminho: str) -> RedirectResponse:
    if not settings.FRONTEND_URL:
        # Sem FRONTEND_URL não há para onde mandar a pessoa.
        raise HTTPException(status_code=404, detail="Login com Microsoft não configurado.")
    return RedirectResponse(settings.FRONTEND_URL.rstrip("/") + caminho, status_code=302)


def _erro_sso(codigo: str) -> RedirectResponse:
    return _para_o_front(f"/login?erro_sso={codigo}")


@router.get("/auth/sso/status", response_model=SsoStatus)
def sso_status():
    """Se o login com Microsoft está configurado. Público: a tela de login pergunta."""
    return SsoStatus(ativo=settings.sso_ativo)


@router.get("/auth/microsoft")
def iniciar_login_microsoft():
    """O botão "Entrar com Microsoft" navega para cá; daqui, para a Microsoft."""
    if not settings.sso_ativo:
        return _erro_sso("sso_desligado")
    state = secrets.token_urlsafe(32)
    resposta = RedirectResponse(microsoft.url_de_autorizacao(state), status_code=302)
    # O state no cookie impede login CSRF: sem ele, alguém com conta mandaria
    # um link que faz outra pessoa entrar na conta DELE.
    resposta.set_cookie(
        COOKIE_STATE, state, max_age=600, path=CAMINHO_COOKIE,
        secure=True, httponly=True, samesite="lax",
    )
    return resposta


def _resultado_do_callback(
    request: Request,
    code: Optional[str],
    state: Optional[str],
    error: Optional[str],
    db: Session,
) -> RedirectResponse:
    if not settings.sso_ativo:
        return _erro_sso("sso_desligado")

    guardado = request.cookies.get(COOKIE_STATE) or ""
    # compare_digest sobre bytes: sobre str ele levanta TypeError com acento,
    # e o state vem da query string.
    if not state or not guardado or not secrets.compare_digest(state.encode(), guardado.encode()):
        return _erro_sso("state_invalido")

    if error == "access_denied":
        return _erro_sso("cancelado")
    if error:
        logger.warning("login com Microsoft: a Microsoft devolveu error=%r", error)
        return _erro_sso("falha_microsoft")
    if not code:
        return _erro_sso("falha_microsoft")

    try:
        email_cru = microsoft.email_do_usuario(microsoft.trocar_code_por_token(code))
    except microsoft.ErroMicrosoft as erro:
        logger.warning("login com Microsoft falhou: %s", erro)
        return _erro_sso("falha_microsoft")

    try:
        email = normalizar_email(email_cru)
    except ValueError:
        email = None
    user = db.query(User).filter(User.email == email).first() if email else None
    if user is None:
        logger.warning("login com Microsoft sem usuário no ControlHS: %r", email_cru)
        return _erro_sso("usuario_nao_encontrado")

    try:
        ticket = sso_ticket_service.emitir(db, user.id)
    except SQLAlchemyError as erro:
        # Ex.: API no ar antes da migration. Volta ao login em vez de 500.
        db.rollback()
        logger.error("login com Microsoft: falha ao gravar o ticket (%s)", type(erro).__name__)
        return _erro_sso("falha_microsoft")
    logger.info("login com Microsoft: ticket emitido para o usuário id=%s", user.id)
    return _para_o_front(f"/auth/callback?ticket={ticket}")


@router.get("/auth/microsoft/callback")
def callback_microsoft(
    request: Request,
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
    db: Session = Depends(get_db),
):
    """A Microsoft devolve a pessoa para cá. Sempre termina em redirect para o front."""
    resposta = _resultado_do_callback(request, code, state, error, db)
    resposta.delete_cookie(COOKIE_STATE, path=CAMINHO_COOKIE, secure=True, httponly=True, samesite="lax")
    return resposta


@router.post("/auth/sso/exchange")
def trocar_ticket(dados: TicketRequest, db: Session = Depends(get_db)):
    """
    O front troca o ticket de uso único pelo token de sessão.

    O ticket guarda só o id: o token nasce aqui, do usuário relido do banco.
    """
    try:
        user_id = sso_ticket_service.resgatar(db, dados.ticket)
    except SQLAlchemyError as erro:
        db.rollback()
        logger.error("login com Microsoft: falha ao resgatar o ticket (%s)", type(erro).__name__)
        user_id = None
    user = db.get(User, user_id) if user_id is not None else None
    if user is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=TICKET_INVALIDO)
    return _emitir_token(user)
