# LexCabine — Guide complet du projet

> ERP juridique pour cabinets d'avocats au Maroc, avec assistant RAG intégré.
> Dernière mise à jour : 2026-12-12

---

## 1. Le concept, en simple

**LexCabine est le bureau numérique de l'avocat.** Au lieu de classeurs, d'Excel et de papiers éparpillés, tout le cabinet vit dans un seul logiciel :

- les **clients** (avec vérification d'identité KYC et alerte de conflit d'intérêts),
- les **dossiers** (chaque affaire a sa checklist de pièces, générée automatiquement selon la matière : travail, commercial, civil…),
- la **caisse** (reçus numérotés, chèques suivis un à un, plafond espèces légal de 10 000 MAD),
- l'**agenda** (audiences, délais d'appel, échéances critiques),
- et un **assistant intelligent (RAG)** qui « lit » les pièces du dossier et répond aux questions de l'avocat **en citant ses propres documents**.

Le produit est pensé pour la réalité marocaine : identifiants **CIN/ICE**, montants en **MAD**, **WhatsApp** des clients, numéros **RG des tribunaux (Mahakim)**, chèques et compte **CARPA**, textes rédigés en **français et en arabe (RTL)**, et les obligations des **lois 66.23** (profession), **58.25** (procédure civile) et **09-08** (données personnelles).

### Le parcours d'une affaire, concrètement

1. L'avocat crée le **client** → le système vérifie immédiatement qu'il n'y a pas de **conflit d'intérêts** (le même CIN/ICE chez un client ou une partie adverse).
2. Il ouvre le **dossier** → la checklist de pièces se génère toute seule selon la matière (ex. droit du travail : contrat, bulletins de paie, relevé CNSS, lettre de licenciement, mandat écrit Loi 66.23…).
3. Il **téléverse les pièces** au fur et à mesure → la jauge « préparation du dossier » monte en temps réel à chaque validation.
4. Les **paiements** sont enregistrés avec un reçu numéroté ; les espèces sont bloquées au-delà de 10 000 MAD.
5. Les **audiences et délais** sont planifiés dans l'agenda, avec alerte sur les échéances critiques.
6. Il clique sur **« Indexer les documents »** puis pose ses questions à l'assistant RAG (voir §3).

---

## 2. Installation et démarrage

> Prérequis : **Python 3.12+** (commande `py` sous Windows) et **Node.js 20+**.
> ⚠️ Pas de Docker dans ce projet : tout tourne en local, simplement.

### Backend (FastAPI, port 8000)

```bash
cd backend
py -m venv .venv
.venv\Scripts\activate        # Windows  (source .venv/bin/activate sous Linux/macOS)
pip install -r requirements.txt
python seed.py                # crée la base SQLite + le compte admin
uvicorn app.main:app --reload --port 8000
```

- Documentation API interactive : http://localhost:8000/docs
- Compte admin par défaut : `admin@lexcabinet.ma` / `Admin2026!`

### Frontend (Next.js, port 3000)

```bash
cd frontend
npm install
npm run dev
```

Ouvrir http://localhost:3000 et se connecter avec le compte admin.

### Points de vigilance installation

- **Python 3.15** : les dépendances sont volontairement en versions minimales (`>=`) pour rester compatibles — ne pas ré-épingler d'anciennes versions.
- La base SQLite est créée automatiquement au premier lancement (`backend/cabinet_v1.db`).
- Les fichiers téléversés sont stockés dans `backend/uploads/` (jamais versionnés sur GitHub).

---

## 3. Le RAG, expliqué simplement

### C'est quoi ?

**RAG = Retrieval-Augmented Generation** (« génération augmentée par récupération »). En une phrase :

> **L'avocat pose une question → le système cherche dans SES dossiers → l'IA répond en citant SES documents.**

Sans RAG, une IA classique répond de mémoire et peut inventer. Avec le RAG, elle ne répond **qu'à partir des pièces du dossier**, et chaque affirmation est accompagnée de sa **citation** (pièce + page). Zéro hallucination tolérée en droit : c'est exactement pour ça que le RAG est adapté au métier.

### Comment il est alimenté ? (automatique)

```
L'avocat téléverse une pièce (PDF, Word .docx, texte .txt)
        ↓
1. Extraction du texte (pypdf pour les PDF, lecture directe pour DOCX/TXT)
        ↓
2. Découpage en paragraphes d'environ 800 caractères (avec leur n° de page)
        ↓
3. Stockage en base (table document_chunks, liée au dossier et à la pièce)
        ↓
✅ Le document devient interrogeable — c'est l'étape « Indexer les documents »
```

Deux sources alimentent le système :

| Source | Contenu | Alimentée par |
|---|---|---|
| Pièces des dossiers | Contrats, jugements, lettres, factures téléversés | L'avocat, automatiquement à l'upload + clic « Indexer » |
| Bibliothèque de textes (phase suivante) | Codes (CPC, travail…), jurisprudence | L'administrateur, une fois |

### Comment il répond ?

1. L'avocat pose sa question dans la fiche dossier (*« Quelle est la date du licenciement ? L'indemnité a-t-elle été versée ? »*).
2. Le système compare la question aux paragraphes indexés (**similarité TF-IDF** : les mots importants de la question retrouvent les paragraphes qui les contiennent, pondérés par leur rareté).
3. Les passages les plus pertinents sont présentés **avec leurs citations** (titre de la pièce + page).
4. **Mode par défaut (local, gratuit)** : réponse extractive = les passages pertinents cités tels quels.
5. **Mode LLM optionnel** : si la variable d'environnement `OPENAI_API_KEY` est définie, les passages sont envoyés à un modèle de langage qui rédige une réponse propre, toujours **uniquement à partir des extraits**, avec citations. Sans clé, rien ne part sur Internet : tout reste sur le serveur du cabinet.

### Ce que l'avocat peut lui demander

- « Quelle est la date du licenciement ? » → réponse + citation de la lettre
- « L'indemnité a-t-elle été payée ? » → « Aucune trace dans les documents » ou le passage qui le prouve
- Bouton **« Résumer le dossier »** → synthèse des pièces + faits du dossier en un texte

### Limites actuelles (assumées)

- Les **images/scans** sont lus par **OCR local** (RapidOCR/ONNX, repli pytesseract) : PNG/JPG/WebP/BMP/TIFF, et PDF scannés sans texte via rendu PyMuPDF + OCR. ⚠️ Nécessite **Python ≤ 3.13** (roues onnxruntime absentes pour 3.15+) et le runtime Microsoft VC++ ; la qualité sur l'arabe manuscrit/photo floue reste variable — toujours vérifier les citations.
- La recherche est **sémantique par embeddings multilingues** via **NVIDIA NIM** (`/v1/embeddings`, modèles `nvidia/nemotron-3.5-embed-1b` / repli `llama-3.2-nv-embedqa-1b-v2`, gratuits, par lots de 32 avec retry 429) : une question **en arabe** retrouve le passage pertinent **en français** et inversement. Vecteurs toujours stockés en JSON en base (pas de migration pgvector pour l'instant). Sans clé NVIDIA → repli TF-IDF automatique. L'OCR des scans passe aussi par NVIDIA (modèle vision configurable via `NVIDIA_OCR_MODEL`), avec repli local optionnel (`requirements-ai.txt`).
- La **rédaction de plaidoirie** complète (FR/AR RTL) est la prochaine étape : elle utilisera les mêmes passages cités.

---

## 4. Les modules du produit

| Module | Contenu | État |
|---|---|---|
| Authentification | Login JWT, rôles prévus (associé, avocat, secrétaire, comptable, client) | ✅ |
| Clients & KYC | Création, recherche, édition, détection de conflit CIN/ICE, upload du document KYC + validation | ✅ |
| Dossiers | Référence auto `DOS-2026-001`, checklist par matière FR/AR, validation des pièces, % préparation, édition | ✅ |
| Pièces | Téléversement PDF/Word/texte, stockage local, consultation | ✅ |
| Caisse | Reçus numérotés `REC-2026-0001`, plafond espèces 10 000 MAD, chèques suivis, destination CARPA, frais de justice, historique + résumé | ✅ |
| Agenda | Audiences/délais CRUD, prochaines échéances 30 j, badge critique, calculateur de délai (appel 30 j par défaut) | ✅ |
| RAG | Indexation des pièces, questions/réponses avec citations, résumé de dossier, mode LLM optionnel | ✅ |
| Atelier de plaidoirie | Dans la fiche dossier (panneau RAG) : choix **العربية (défaut, langue du tribunal) / Français** → génération d'un projet structuré (faits → discussion avec articles cités → demandes) à partir des pièces + lois indexées, **modifiable** dans l'interface, téléchargeable en `.txt`, jauge « rédaction plaidoirie » portée à 50 %. Mode LLM optionnel si `OPENAI_API_KEY` |
| Interface bilingue FR/AR | Bascule **FR ⇄ العربية** dans l'en-tête et sur l'écran de connexion (choix mémorisé) : menu, titres de pages, dashboard et libellés principaux traduits, **direction RTL automatique** en arabe (menu à droite). Indispensable : au tribunal marocain, l'avocat plaide en arabe. Les textes longs (formulaires détaillés, messages) restent progressivement traduisibles via le dictionnaire central `frontend/src/lib/i18n.tsx` | ✅ |
| Bibliothèque juridique | Page `/bibliotheque` : import en 1 clic des textes officiels Adala (ministère de la Justice), upload de PDF de lois, chat « Interroger les textes », et croisement dossier + lois dans la fiche dossier (citations marquées « loi ») | ✅ |
| Dashboard | KPIs : dossiers actifs/incomplets, clients, solde espèces réel | ✅ |
| Audit log | Middleware automatique (chaque POST/PATCH/DELETE est journalisé : utilisateur, action, entité, IP) + page Paramètres | ✅ |
| Recherche globale | Ctrl+K : recherche clients + dossiers (référence, titre, CIN/ICE, partie adverse) | ✅ |
| Suppressions | Client (bloqué s'il a des dossiers) et dossier (cascade complète) avec confirmation | ✅ |
| Portail client | Rôle prévu, pas d'interface | ❌ |
| Mahakim | N° RG manuel uniquement | ❌ |

## 4bis. Architecture cible : SaaS multi-cabinets

Le produit est conçu pour être **hébergé en SaaS** (pas installé chez chaque avocat) :

- **Une seule plateforme** pour tous les cabinets ; chaque avocat se connecte avec son compte depuis un navigateur (PC ou **tablette**), tout le monde utilise la même application.
- **Isolation par cabinet (multi-tenancy)** : clients, dossiers, pièces, paiements, agenda, lois indexées et embeddings restent **privés par cabinet** — le modèle d'IA est commun (installé une fois sur le serveur), mais les données de chaque cabinet ne sont jamais mélangées ni visibles par un autre.
- L'IA (embeddings, OCR, génération) tourne **côté serveur** : la tablette de l'avocat n'a besoin que d'un navigateur.
- État actuel : **multi-tenancy implémentée et testée** — table `cabinets`, `cabinet_id` sur utilisateurs/clients/dossiers/paiements/frais/audiences/chunks/audit, inscription = nouveau cabinet (ou jonction via `cabinet_id` pour un collaborateur), unicité CIN **par cabinet**, toutes les API filtrées par cabinet (accès croisé → 404, vérifié par tests d'isolation entre 2 cabinets). La bibliothèque de lois reste un corpus **global partagé** (textes publics). ⚠️ Les anciennes bases SQLite locales doivent être recréées (ou migrées via Alembic) pour les nouvelles colonnes.

### Connecter LexCabine à un projet Supabase existant

Le code est prêt pour Supabase (PostgreSQL + Storage), avec repli local automatique :

1. Dans ton dashboard Supabase : **Connect** (bouton en haut) → onglet **Connection pooling** → copier l'URI (format `postgresql://postgres.<REF>:<MOT_DE_PASSE>@<region>.pooler.supabase.com:6543/postgres`).
2. Dans **Settings → API**, récupérer l'**URL du projet** (`https://<REF>.supabase.co`) et la clé **service_role** (secrète — serveur uniquement, jamais dans le frontend).
3. Dans le dashboard : **Storage** → créer un bucket nommé `pieces` (public pour les URLs directes, ou privé + URLs signées en phase suivante).
4. Remplir `backend/.env` à partir de `backend/.env.example` :
   `DATABASE_URL=<URI pooler>`, `STORAGE_BACKEND=supabase`, `SUPABASE_URL=...`, `SUPABASE_SERVICE_KEY=...`
5. Lancer le backend : les tables sont créées au démarrage (`create_all`), puis `python seed.py` pour le compte admin du premier cabinet.
6. Les pièces téléversées partent alors dans Supabase Storage (URLs publiques stockées en base) ; le RAG les re-télécharge temporairement pour l'extraction/OCR. Sans ces variables, tout continue en local (SQLite + disque).

## 5. Architecture technique

```
LexCabine/
├── backend/                 # FastAPI + SQLAlchemy + SQLite (+ PostgreSQL possible)
│   ├── app/
│   │   ├── api/             # auth, clients, dossiers, dashboard, payments, hearings, rag
│   │   ├── core/            # configuration, sécurité JWT/bcrypt
│   │   ├── db/              # session SQLite
│   │   ├── models/          # User, Client, Dossier, DossierPiece, PaymentReceipt,
│   │   │                    # CourtExpense, HearingDeadline, AuditLog, DocumentChunk
│   │   └── schemas/         # DTO Pydantic (validation des entrées)
│   ├── seed.py              # compte admin initial
│   └── requirements.txt
├── frontend/                # Next.js 15 + React 19 + TypeScript + Tailwind
│   └── src/
│       ├── app/             # login, dashboard, clients, dossiers (+fiche), caisse, agenda
│       ├── components/      # layout (sidebar, header, garde d'auth)
│       ├── lib/api.ts       # client API (JWT, uploads)
│       └── types/           # types TypeScript miroirs du backend
├── SUIVI_TACHES.md          # avancement et état de chaque tâche
└── GUIDE.md                 # ce document
```

Choix fondateurs : **pas de Docker** (installation simple en local), **sécurité reportée** volontairement pour la phase MVP (à traiter avant tout usage client réel), base **SQLite** pour démarrer puis PostgreSQL en production.

## 6. Feuille de route restante

1. **OCR** des pièces scannées/images (le RAG lira alors tout, y compris les photos)
2. **Embeddings sémantiques** pour une recherche par le sens, pas seulement par les mots
3. **Atelier de plaidoirie** FR/AR RTL généré à partir des pièces citées (jauge « rédaction » déjà dans l'interface)
4. **Bibliothèque de textes** ✅ faite (CPC consolidé FR 2023 + Code du travail 65-99 FR 2011 importés depuis Adala) — reste à déposer le **nouveau CPC loi 58.25** (BO 7485 du 23/02/2026, texte arabe officiel) et à ajouter d'autres textes (obligations, commerce, jurisprudence) via la page Bibliothèque
5. **Audit log** branché (qui a fait quoi, quand)
6. **Recherche globale** (Ctrl+K) fonctionnelle, suppression client/dossier
7. **Portail client** + notifications (email/WhatsApp)
8. **Durcissement sécurité** avant mise en production réelle

---

*LexCabine — l'ERP du cabinet d'avocat marocain, du client à la plaidoirie.*
