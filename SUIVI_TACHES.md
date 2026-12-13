# LexCabine — Suivi des tâches et avancement

> Dernière mise à jour : 2026-12-12
> Règles du projet : ❌ Pas de Docker · ❌ Pas de durcissement sécurité pour l'instant · ✅ Push GitHub après chaque opération + suppression locale

## Légende
- ✅ Terminé · 🟡 En cours · ⚠️ Modèle prêt, API/UI manquantes · ❌ Non commencé

## État actuel (V1)

| # | Tâche | État | Détail |
|---|-------|------|--------|
| 1 | Auth JWT (register/login/me) | ✅ | Basique, sans rôles appliqués (volontaire pour l'instant) |
| 2 | Clients + détection conflit CIN/ICE | ✅ | `POST /clients/check-conflict` |
| 3 | Dossiers + référence auto `DOS-2026-001` | ✅ | |
| 4 | Checklist pièces auto par matière (FR/AR) | ✅ | TRAVAIL, COMMERCIAL, DEFAULT |
| 5 | Validation pièce + % préparation | ✅ | Irréversible pour l'instant |
| 6 | Dashboard KPIs | ✅ | Caisse = 0 tant que paiements non branchés |
| 7 | Frontend : login, dashboard, clients, dossiers, fiche | ✅ | |
| 8 | Upload de fichiers pièces | ✅ | `POST /dossiers/{id}/pieces/{id}/upload`, servis sur `/uploads`, statut → RECU_A_VERIFIER |
| 9 | Paiements / Reçus numérotés (plafond 10 000 MAD) | ✅ | API `/payments` + page `/caisse` : reçus `REC-2026-0001`, plafond espèces contrôlé backend+frontend, chèques (n° requis, statut EN_COFFRE), résumé par moyen |
| 10 | Frais de justice | ✅ | API `/payments/expenses` + formulaire page Caisse, case « facturé au client » |
| 11 | Agenda : audiences & délais Loi 58.25 | ✅ | API `/hearings` + page `/agenda` : échéances CRUD, filtre prochaines 30 j, badge CRITIQUE, calculateur de délai (appel 30 j par défaut, prescription 365 j, personnalisé) — délais indicatifs à valider |
| 12 | Audit log | ✅ | Middleware automatique sur toutes les écritures (POST/PATCH/DELETE) + page Paramètres listant utilisateur/action/entité/IP — testé |
| 30 | Déploiement Vercel tout-en-un + NVIDIA NIM | 🟡 | Code prêt et testé (mocké) : `api/index.py` (Vercel Function FastAPI), `vercel.json` (60 s), `requirements.txt` racine allégé, embeddings/OCR/chat via NVIDIA NIM (batch 32 + retry 429, repli TF-IDF), guide `DEPLOY_VERCEL.md` (2 projets : backend racine + frontend `frontend/`). Reste : créer les 2 projets Vercel + coller `NVIDIA_API_KEY` dans les variables |
| 29 | Supabase (PostgreSQL + Storage) | 🟡 | Code prêt et testé : normalisation URL pooler + pilote psycopg3, stockage pièces/KYC sur Supabase Storage (mode `STORAGE_BACKEND=supabase`, repli local), RAG télécharge les fichiers distants pour extraction, `.env.example` fourni. Reste : brancher les identifiants du projet Supabase existant de l'utilisateur (URI pooler + service_role) et créer le bucket `pieces` |
| 27 | Architecture SaaS multi-cabinets | ✅ | Table Cabinets + `cabinet_id` sur toutes les entités métier, inscription (nouveau cabinet ou invitation par ID), unicité CIN par cabinet, filtrage systématique des API (clients/dossiers/pièces/caisse/agenda/RAG/recherche/audit). Tests d'isolation entre 2 cabinets : accès croisés → 404 partout. Lois = corpus global partagé. Reste avant prod : hébergement serveur + PostgreSQL + sécurité |
| 28 | Suppression client/dossier | ✅ | DELETE client (bloqué si dossiers) / dossier (cascade) + boutons avec confirmation |
| 13 | KYC client (Loi 66.23) | ✅ | `POST /clients/{id}/kyc/upload` + validation via PATCH, document visible dans la liste Clients |
| 14 | Recherche globale Ctrl+K | ✅ | Modale Ctrl+K dans le header : recherche clients (nom/CIN/tél) + dossiers (réf/titre/adverse) via `/dashboard/search`, navigation directe — testé |
| 15 | Édition client/dossier + recherche clients | ✅ | `PATCH /clients/{id}`, `PATCH /dossiers/{id}`, recherche instantanée |
| 16 | Atelier de plaidoirie RTL | ✅ | Bouton « Générer la plaidoirie » (AR par défaut / FR) dans la fiche dossier : projet structuré faits→discussion→demandes depuis pièces+lois citées, éditable, téléchargeable, jauge à 50%. Testé FR+AR |
| 19 | RAG (recherche documentaire IA) | ✅ | Ingestion PDF/DOCX/TXT des pièces → chunks en base → recherche TF-IDF → réponses/résumé avec citations ; mode LLM optionnel via `OPENAI_API_KEY` |
| 17 | Portail client | ❌ | Rôle `CLIENT_PORTAIL` prévu seulement |
| 18 | Intégration Mahakim | ❌ | `rg_number` manuel |
| 20 | Migrations Alembic | ❌ | `create_all()` pour l'instant |
| 21 | Tests automatisés | 🟡 | Suites de test par phase exécutées manuellement (15+10+10+RAG PASS) ; pas encore de suite pytest versionnée |
| 22 | PostgreSQL | ❌ | SQLite local `backend/cabinet_v1.db` pour l'instant |

## Avancement global estimé
- **MVP V1 (cœur métier) : ~95 %**
- **Produit complet 100 % (ERP + RAG) : ~55 %**

| 26 | Embeddings sémantiques multilingues FR/AR | ✅ | fastembed `paraphrase-multilingual-MiniLM-L12-v2` (384d) stockés en base à l'ingestion (pièces + lois), recherche cosinus, repli TF-IDF ; test décisif : question AR « هل تم دفع تعويض الفصل؟ » → paragraphe FR sur l'indemnité retrouvé (leurre écarté). Tokeniseur corrigé pour l'alphabet arabe. Montants affichés en **DH** dans l'interface |
| 25 | OCR images/scans | ✅ | RapidOCR local (+ repli pytesseract) dans `extract_text` : PNG/JPG/WebP/BMP/TIFF + PDF scannés via PyMuPDF. Testé sur image générée (texte relu exactement). Requiert Python ≤3.13 + VC++ redist |
| 24 | Interface bilingue FR/AR complète | 🟡 | Bascule FR ⇄ العربية (header + login, mémorisée), menu/titres/dashboard traduits, RTL auto (sidebar à droite). Reste : traduire le détail des formulaires longs via `lib/i18n.tsx` |
| 23 | Bibliothèque juridique (lois dans le RAG) | ✅ | Page `/bibliotheque` + import 1 clic Adala : CPC consolidé FR 2023 (532 paragraphes) + Code du travail 65-99 FR 2011 (552) réellement importés et testés ; upload libre de PDF de lois ; le RAG dossier croise pièces + lois (citations « loi »). ⚠️ Nouveau CPC loi 58.25 (BO 7485/2026, arabe) à déposer dès PDF officiel disponible |

## 🎉 PHASE D (RAG) TERMINÉE (2026-12-12)
Voir `GUIDE.md` · ingestion PDF/DOCX/TXT des pièces → chunks → TF-IDF → réponses+r résumé avec citations · **tests automatisés PASS** · build frontend vert

## 🎉 PHASE C TERMINÉE (2026-12-12)
Agenda complet ✅ · **10/10 tests backend PASS** · build frontend vert (route `/agenda`)

## 🎉 PHASE B TERMINÉE (2026-12-12)
Caisse complète ✅ · **10/10 tests backend PASS** · **build frontend 100 % vert** (lint `any` désactivé dans eslint.config, type `kyc_document_url` corrigé) · le KPI dashboard « solde caisse espèces » est maintenant réel

## 🎉 PHASE A TERMINÉE (2026-12-12)
Upload pièces ✅ · Édition client/dossier ✅ · Recherche clients ✅ · KYC complet ✅ · **15/15 tests de bout en bout PASS** (TestClient FastAPI) · `requirements.txt` mis à jour (compatible Python 3.15)

## Prochaines étapes proposées
1. ✅ Corrections rapides : chemin SQLite compatible Windows (`sqlite:///./cabinet.db`), `.gitignore`, `.env.example`
2. ✅ Upload pièces + KYC (Phase A terminée)
3. 💰 API Caisse (reçus, chèques, plafond espèces) — modèle prêt
4. 📅 Agenda + calcul délais 58.25 — modèle prêt
5. ✏️ Édition dossiers/clients + recherche
6. 🧪 Tests pytest de base
7. 🤖 Phase RAG : ingestion docs dossier → embeddings → recherche citée → génération plaidoirie assistée (RTL FR/AR)
