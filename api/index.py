"""Point d'entrée Vercel Functions (Python) pour le backend FastAPI LexCabine.
Vercel exécute ce fichier comme fonction serverless ; tout /api/v1/* est réécrit ici
(voir vercel.json). Le code métier reste dans backend/app/ (source unique, partagée
avec le lancement local uvicorn)."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from app.main import app  # noqa: E402,F401

# Vercel attend une variable ASGI nommée `app`
