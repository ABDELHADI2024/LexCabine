# Cabinet V1

**ERP Juridique / LegalTech pour cabinets d’avocats au Maroc**  
Version 1.0 — Backend + Frontend opérationnels

Conformité : **Loi 66.23** • **Loi 58.25 (CPC)** • **Loi 09-08 (CNDP)**

---

## Stack

| Couche     | Technologie                          |
|------------|--------------------------------------|
| Frontend   | Next.js 15 + TypeScript + Tailwind   |
| Backend    | FastAPI + SQLAlchemy + JWT           |
| Base       | SQLite (MVP) → PostgreSQL en prod    |

---

## Démarrage rapide

### 1. Backend

```bash
cd backend
pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- API Docs : http://localhost:8000/docs  
- Compte admin : `admin@lexcabinet.ma` / `Admin2026!`

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

- Application : http://localhost:3000  
- Login avec le même compte admin

---

## Fonctionnalités V1

### Backend
- Auth JWT (register / login / me)
- Clients + **détection automatique de conflit d’intérêts** (CIN/ICE)
- Dossiers + checklist de pièces automatique par matière
- Validation de pièces → % de préparation en temps réel
- Dashboard KPIs
- Modèles prêts : Paiements, Reçus, Audiences, Audit

### Frontend
- Login sécurisé
- Tableau de bord (KPIs + derniers dossiers)
- Gestion Clients (création + vérif conflit)
- Gestion Dossiers (création + checklist)
- Fiche dossier détaillée avec validation des pièces
- Layout pro (sidebar + header)

### Reporté (V2+)
- Atelier de plaidoirie RTL + RAG
- Caisse / Reçus numérotés (plafond 10 000 MAD)
- Agenda & calcul délais Loi 58.25
- Portail client
- Intégration Mahakim (lien manuel pour l’instant)

---

## Structure

```
Cabinet_V1/
├── backend/          # FastAPI
│   ├── app/
│   │   ├── api/
│   │   ├── core/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── db/
│   ├── seed.py
│   └── requirements.txt
├── frontend/         # Next.js 15
│   └── src/
│       ├── app/      # pages
│       ├── components/
│       ├── lib/
│       └── types/
└── README.md
```

---

**Cabinet V1** — Novembre 2026
