# LexCabinet.ma — Backend (FastAPI)

## Démarrage rapide

```bash
cd backend
pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- Docs Swagger : http://localhost:8000/docs
- Compte admin : `admin@lexcabinet.ma` / `Admin2026!`

## Endpoints principaux

- `POST /api/v1/auth/register` — Créer un utilisateur
- `POST /api/v1/auth/login` — Connexion (form-data)
- `GET  /api/v1/auth/me` — Utilisateur courant
- `POST /api/v1/clients/check-conflict?cin_or_ice=...` — Détection conflit
- `POST /api/v1/clients/` — Créer client
- `GET  /api/v1/clients/` — Liste clients
- `POST /api/v1/dossiers/` — Créer dossier (+ checklist auto)
- `GET  /api/v1/dossiers/` — Liste dossiers
- `GET  /api/v1/dossiers/{id}/pieces` — Checklist pièces
- `PATCH /api/v1/dossiers/{id}/pieces/{piece_id}/validate` — Valider une pièce
- `GET  /api/v1/dashboard/kpis` — KPIs dashboard

## Notes

- Base de données SQLite locale (`lexcabinet.db`) pour le MVP.
- Passer à PostgreSQL en production (changer `DATABASE_URL`).
- Module RAG / Intelligence à venir dans une phase ultérieure.
