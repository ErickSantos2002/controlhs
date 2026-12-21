# app/api/auth.py

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from app.schemas.user import UserCreate, UserLogin, UserOut, UserUpdate, UserAdminOut, EmailDeUsuario
from app.utils.logs import registrar_log
from app.models.user import User
from app.models.role import Role
from app.models.setor import Setor  # 🆕 IMPORT
from app.utils.db import get_db
from app.core.security import hash_password, verify_password, create_access_token
from sqlalchemy import func
from app.core.security import get_current_user, exigir_perfil

router = APIRouter()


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
def login(user_in: UserLogin, db: Session = Depends(get_db)):
    """
    Autentica um usuário e retorna um token JWT.
    
    🆕 Agora retorna também o setor_id no token.
    """
    user = (
        db.query(User)
        .filter(func.lower(User.username) == user_in.username.lower())
        .first()
    )

    if not user or not verify_password(user_in.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )

    # 🆕 Incluir setor_id no token
    access_token = create_access_token(
        data={
            "sub": user.username, 
            "user_id": user.id, 
            "role": user.role.name,
            "setor_id": user.setor_id  # 🆕 NOVO CAMPO
        }
    )

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "role": user.role.name,
        "username": user.username,
        "user_id": user.id,
        "setor_id": user.setor_id  # 🆕 NOVO CAMPO
    }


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