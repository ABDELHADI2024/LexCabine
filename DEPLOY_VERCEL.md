# Déploiement Vercel + Supabase + NVIDIA NIM — étape par étape

LexCabine est déployé en **2 projets Vercel** reliés au même dépôt GitHub, avec Supabase pour les données/fichiers :

```
Navigateur avocat ──► Frontend Vercel (Next.js)
                          └── appelle ──► Backend Vercel (FastAPI serverless)
                                              ├──► Supabase PostgreSQL (données)
                                              ├──► Supabase Storage (pièces)
                                              └──► NVIDIA NIM (embeddings, OCR, chat)
```

## Projet 1 — Backend (FastAPI en Vercel Function)

1. Vercel → **Add New → Project** → importer le dépôt `LexCabine`
2. **Root Directory = racine du dépôt** (ne pas choisir `frontend`)
3. Variables d'environnement (Settings → Environment Variables) :
   - `DATABASE_URL` = URI pooler Supabase (port 6543)
   - `SUPABASE_URL` = `https://gonfyjiswethabmdgbuy.supabase.co`
   - `SUPABASE_SERVICE_KEY` = clé `service_role`
   - `STORAGE_BACKEND=supabase`
   - `NVIDIA_API_KEY` = ta clé build.nvidia.com (gratuite)
   - `SECRET_KEY` = une longue chaîne aléatoire
4. Deploy. Vérifie : `https://<ton-backend>.vercel.app/health` → `{"status":"ok"}`

> Limites à connaître : fonction de 60 s max (`vercel.json`), pas de disque persistant
> (les uploads partent en Supabase Storage — déjà le cas), indexation des gros PDF
> par lots de 32 embeddings/requête avec retry automatique en cas de 429 NVIDIA.

## Projet 2 — Frontend (Next.js)

1. Vercel → **Add New → Project** → même dépôt
2. **Root Directory = `frontend`**
3. Variable d'environnement : `NEXT_PUBLIC_API_URL=https://<ton-backend>.vercel.app/api/v1`
4. Deploy.

## Après déploiement

- L'application est accessible partout (PC, tablette) via l'URL Vercel du frontend
- Les comptes cabinets existants dans Supabase continuent de fonctionner (même base)
- Chaque push sur `main` redéploie automatiquement les deux projets

## Dépannage rapide

| Symptôme | Cause probable |
|---|---|
| Page blanche / erreurs réseau dans le navigateur | `NEXT_PUBLIC_API_URL` manquante ou mauvaise adresse backend |
| 500 sur `/api/v1/...` | Variable backend manquante (commencer par `DATABASE_URL`) — voir les logs Function dans Vercel |
| RAG répond en mode « extractif » sans embeddings | `NVIDIA_API_KEY` absente ou modèle indisponible → repli TF-IDF automatique |
| OCR image vide | `NVIDIA_OCR_MODEL` indisponible sur ton compte NVIDIA → changer de modèle vision dans les variables |
