# app/api/categorias.py
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.utils.db import get_db
from app.core.security import get_current_user, exigir_perfil
from app.models.categoria import Categoria
from app.models.inventario import Inventario
from app.models.patrimonio import Patrimonio
from app.schemas.categoria import CategoriaCreate, CategoriaUpdate, CategoriaOut

router = APIRouter(prefix="/categorias", tags=["Categorias"], dependencies=[Depends(get_current_user)])

@router.post("/", response_model=CategoriaOut)
def create_categoria(categoria_in: CategoriaCreate, db: Session = Depends(get_db), _: object = Depends(exigir_perfil("Administrador", "Gerente"))):
    existente = db.query(Categoria).filter(Categoria.nome.ilike(categoria_in.nome)).first()
    if existente:
        raise HTTPException(status_code=400, detail="Categoria já cadastrada.")
    
    categoria = Categoria(**categoria_in.model_dump())
    db.add(categoria)
    db.commit()
    db.refresh(categoria)
    return categoria

@router.get("/", response_model=List[CategoriaOut])
def list_categorias(db: Session = Depends(get_db)):
    return db.query(Categoria).order_by(Categoria.nome).all()

@router.get("/{categoria_id}", response_model=CategoriaOut)
def get_categoria(categoria_id: int, db: Session = Depends(get_db)):
    categoria = db.query(Categoria).filter(Categoria.id == categoria_id).first()
    if not categoria:
        raise HTTPException(status_code=404, detail="Categoria não encontrada.")
    return categoria

@router.put("/{categoria_id}", response_model=CategoriaOut)
def update_categoria(categoria_id: int, categoria_in: CategoriaUpdate, db: Session = Depends(get_db), _: object = Depends(exigir_perfil("Administrador", "Gerente"))):
    categoria = db.query(Categoria).filter(Categoria.id == categoria_id).first()
    if not categoria:
        raise HTTPException(status_code=404, detail="Categoria não encontrada.")

    for field, value in categoria_in.model_dump(exclude_unset=True).items():
        setattr(categoria, field, value)

    db.commit()
    db.refresh(categoria)
    return categoria

@router.delete("/{categoria_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_categoria(categoria_id: int, db: Session = Depends(get_db), _: object = Depends(exigir_perfil("Administrador", "Gerente"))):
    categoria = db.query(Categoria).filter(Categoria.id == categoria_id).first()
    if not categoria:
        raise HTTPException(status_code=404, detail="Categoria não encontrada.")

    # Sem esta recusa, o banco apagaria a categoria de tudo o que aponta para ela.
    em_uso = (
        db.query(Patrimonio.id).filter(Patrimonio.categoria_id == categoria_id).first()
        or db.query(Inventario.id).filter(Inventario.filtro_categoria_id == categoria_id).first()
    )
    if em_uso:
        raise HTTPException(
            status_code=400,
            detail="Não é possível excluir: há bens ou inventários ligados a esta categoria.",
        )

    db.delete(categoria)
    db.commit()
    return None
