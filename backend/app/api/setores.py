# app/api/setores.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session
from typing import List
from app.utils.db import get_db
from app.core.security import get_current_user, exigir_perfil
from app.models.inventario import Inventario
from app.models.patrimonio import Patrimonio
from app.models.setor import Setor
from app.models.transferencia import Transferencia
from app.models.user import User
from app.schemas.setor import SetorCreate, SetorUpdate, SetorOut

router = APIRouter(prefix="/setores", tags=["Setores"], dependencies=[Depends(get_current_user)])

@router.post("/", response_model=SetorOut)
def create_setor(setor_in: SetorCreate, db: Session = Depends(get_db), _: object = Depends(exigir_perfil("Administrador", "Gerente"))):
    existente = db.query(Setor).filter(Setor.nome.ilike(setor_in.nome)).first()
    if existente:
        raise HTTPException(status_code=400, detail="Setor já cadastrado.")

    setor = Setor(**setor_in.model_dump())
    db.add(setor)
    db.commit()
    db.refresh(setor)
    return setor

@router.get("/", response_model=List[SetorOut])
def list_setores(db: Session = Depends(get_db)):
    return db.query(Setor).order_by(Setor.nome).all()

@router.get("/{setor_id}", response_model=SetorOut)
def get_setor(setor_id: int, db: Session = Depends(get_db)):
    setor = db.query(Setor).filter(Setor.id == setor_id).first()
    if not setor:
        raise HTTPException(status_code=404, detail="Setor não encontrado.")
    return setor

@router.put("/{setor_id}", response_model=SetorOut)
def update_setor(setor_id: int, setor_in: SetorUpdate, db: Session = Depends(get_db), _: object = Depends(exigir_perfil("Administrador", "Gerente"))):
    setor = db.query(Setor).filter(Setor.id == setor_id).first()
    if not setor:
        raise HTTPException(status_code=404, detail="Setor não encontrado.")

    for field, value in setor_in.model_dump(exclude_unset=True).items():
        setattr(setor, field, value)

    db.commit()
    db.refresh(setor)
    return setor

@router.delete("/{setor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_setor(setor_id: int, db: Session = Depends(get_db), _: object = Depends(exigir_perfil("Administrador", "Gerente"))):
    setor = db.query(Setor).filter(Setor.id == setor_id).first()
    if not setor:
        raise HTTPException(status_code=404, detail="Setor não encontrado.")

    # Sem esta recusa, o banco apagaria o setor de tudo o que aponta para ele.
    em_uso = (
        db.query(Patrimonio.id).filter(Patrimonio.setor_id == setor_id).first()
        or db.query(User.id).filter(User.setor_id == setor_id).first()
        or db.query(Transferencia.id)
        .filter(or_(Transferencia.setor_origem_id == setor_id, Transferencia.setor_destino_id == setor_id))
        .first()
        or db.query(Inventario.id).filter(Inventario.filtro_setor_id == setor_id).first()
    )
    if em_uso:
        raise HTTPException(
            status_code=400,
            detail="Não é possível excluir: há bens, pessoas, transferências ou inventários ligados a este setor.",
        )

    db.delete(setor)
    db.commit()
    return None
