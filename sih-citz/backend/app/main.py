from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .config import settings
from .database import Base, engine
from .routers import auth, public, patient, medecin, infirmier, admin, direction

app = FastAPI(title="SIH CITZ API", version="1.0.0",
              description="Système d'Information Hospitalier - Clinique Internationale Tarik Ibn Ziad")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in settings.CORS_ORIGINS.split(",")],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(bind=engine)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "SIH CITZ"}


app.include_router(auth.router)
app.include_router(public.router)
app.include_router(patient.router)
app.include_router(medecin.router)
app.include_router(infirmier.router)
app.include_router(admin.router)
app.include_router(direction.router)
