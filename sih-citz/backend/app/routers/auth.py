from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from .. import models, schemas
from ..database import get_db
from ..auth import hash_password, verify_password, create_access_token
from ..deps import get_current_user

router = APIRouter(prefix="/api/auth", tags=["auth"])


@router.post("/login", response_model=schemas.Token)
def login(data: schemas.LoginIn, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == data.email).first()
    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    if not user.actif:
        raise HTTPException(status_code=403, detail="Compte désactivé")
    user.derniere_connexion = datetime.utcnow()
    db.commit()
    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return schemas.Token(access_token=token, role=user.role.value, user_id=user.id, nom=user.nom, prenom=user.prenom)


@router.post("/register", response_model=schemas.Token)
def register(data: schemas.RegisterPatient, db: Session = Depends(get_db)):
    if db.query(models.User).filter(models.User.email == data.email).first():
        raise HTTPException(status_code=400, detail="Email déjà utilisé")
    user = models.User(
        email=data.email,
        password_hash=hash_password(data.password),
        nom=data.nom, prenom=data.prenom,
        telephone=data.telephone,
        role=models.RoleEnum.patient,
    )
    db.add(user); db.flush()
    patient = models.Patient(
        user_id=user.id,
        date_naissance=data.date_naissance,
        sexe=data.sexe,
        ville=data.ville,
    )
    db.add(patient); db.commit(); db.refresh(user)
    token = create_access_token({"sub": str(user.id), "role": user.role.value})
    return schemas.Token(access_token=token, role=user.role.value, user_id=user.id, nom=user.nom, prenom=user.prenom)


@router.get("/me", response_model=schemas.UserOut)
def me(user: models.User = Depends(get_current_user)):
    return user
