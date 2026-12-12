"use client";
import { createContext, useContext, useEffect, useState } from "react";

export type Lang = "fr" | "ar";

const dict = {
  fr: {
    "nav.dashboard": "Tableau de bord",
    "nav.clients": "Clients & KYC",
    "nav.dossiers": "Dossiers",
    "nav.agenda": "Agenda",
    "nav.caisse": "Caisse",
    "nav.bibliotheque": "Bibliothèque & lois",
    "nav.settings": "Paramètres",
    "nav.coming_soon": "bientôt",
    "brand.tagline": "LegalTech Maroc",
    "brand.footer": "Conforme Loi 66.23 • 58.25 • 09-08",
    "header.search": "Recherche globale",
    "header.logout": "Déconnexion",
    "header.user": "Utilisateur",
    "common.loading": "Chargement Cabinet V1...",
    "common.save": "Enregistrer",
    "common.cancel": "Annuler",
    "common.edit": "Modifier",
    "common.actions": "Actions",
    "common.reference": "Référence",
    "common.title": "Titre",
    "common.status": "Statut",
    "common.view_all": "Voir tout",
    "dashboard.title": "Tableau de bord",
    "dashboard.subtitle": "Vue d'ensemble du cabinet",
    "dashboard.active": "Dossiers actifs",
    "dashboard.incomplete": "Dossiers incomplets",
    "dashboard.clients": "Clients",
    "dashboard.cash": "Caisse (espèces)",
    "dashboard.latest": "Derniers dossiers",
    "dashboard.pieces": "Pièces",
    "dashboard.empty": "Aucun dossier pour le moment",
    "login.subtitle": "ERP Juridique • Maroc",
    "login.email": "Email",
    "login.password": "Mot de passe",
    "login.button": "Se connecter",
    "login.connecting": "Connexion...",
    "login.demo": "Compte démo",
    "clients.title": "Clients & KYC",
    "clients.subtitle": "Gestion des clients et détection de conflits",
    "clients.search_ph": "Rechercher (nom, CIN/ICE, WhatsApp)...",
    "clients.new": "+ Nouveau client",
    "dossiers.title": "Dossiers",
    "dossiers.subtitle": "Gestion des affaires & checklist pièces",
    "dossiers.new": "+ Nouveau dossier",
    "caisse.title": "Caisse",
    "caisse.subtitle": "Reçus numérotés, chèques & frais de justice",
    "agenda.title": "Agenda & délais",
    "agenda.subtitle": "Audiences, délais d'appel et prescriptions",
    "biblio.title": "Bibliothèque juridique",
    "biblio.subtitle": "Textes officiels indexés pour le RAG",
    "rag.title": "Assistant RAG — interroger ce dossier",
    "rag.index": "Indexer les documents",
    "rag.ask": "Poser la question",
  },
  ar: {
    "nav.dashboard": "لوحة التحكم",
    "nav.clients": "الزبناء والتحقق KYC",
    "nav.dossiers": "الملفات",
    "nav.agenda": "الأجندة",
    "nav.caisse": "الصندوق",
    "nav.bibliotheque": "المكتبة والقوانين",
    "nav.settings": "الإعدادات",
    "nav.coming_soon": "قريباً",
    "brand.tagline": "التقنية القانونية المغرب",
    "brand.footer": "مطابق للقوانين 66.23 • 58.25 • 09-08",
    "header.search": "البحث الشامل",
    "header.logout": "تسجيل الخروج",
    "header.user": "مستخدم",
    "common.loading": "جاري تحميل Cabinet V1...",
    "common.save": "حفظ",
    "common.cancel": "إلغاء",
    "common.edit": "تعديل",
    "common.actions": "إجراءات",
    "common.reference": "المرجع",
    "common.title": "العنوان",
    "common.status": "الحالة",
    "common.view_all": "عرض الكل",
    "dashboard.title": "لوحة التحكم",
    "dashboard.subtitle": "نظرة شاملة على المكتب",
    "dashboard.active": "ملفات نشطة",
    "dashboard.incomplete": "ملفات غير مكتملة",
    "dashboard.clients": "الزبناء",
    "dashboard.cash": "الصندوق (نقداً)",
    "dashboard.latest": "آخر الملفات",
    "dashboard.pieces": "الوثائق",
    "dashboard.empty": "لا توجد ملفات حالياً",
    "login.subtitle": "منصة تدبير مكاتب المحاماة • المغرب",
    "login.email": "البريد الإلكتروني",
    "login.password": "كلمة المرور",
    "login.button": "تسجيل الدخول",
    "login.connecting": "جاري الاتصال...",
    "login.demo": "حساب تجريبي",
    "clients.title": "الزبناء والتحقق KYC",
    "clients.subtitle": "تدبير الزبناء واكتشاف تعارض المصالح",
    "clients.search_ph": "ابحث (الاسم، رقم التعريف/الضريبة، واتساب)...",
    "clients.new": "+ زبون جديد",
    "dossiers.title": "الملفات",
    "dossiers.subtitle": "تدبير القضايا وقوائم الوثائق",
    "dossiers.new": "+ ملف جديد",
    "caisse.title": "الصندوق",
    "caisse.subtitle": "وصلات مرقمة وشيكات ومصاريف قضائية",
    "agenda.title": "الأجندة والآجال",
    "agenda.subtitle": "الجلسات وآجال الاستئناف والتقادم",
    "biblio.title": "المكتبة القانونية",
    "biblio.subtitle": "نصوص رسمية مفهرسة لنظام RAG",
    "rag.title": "مساعد RAG — استجوب هذا الملف",
    "rag.index": "فهرسة الوثائق",
    "rag.ask": "اطرح السؤال",
  },
} as const;

type Key = keyof (typeof dict)["fr"];

const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: (k: Key) => string }>({
  lang: "fr",
  setLang: () => {},
  t: (k) => k,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("fr");

  useEffect(() => {
    const saved = localStorage.getItem("cabinet_lang");
    if (saved === "ar" || saved === "fr") setLangState(saved);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    localStorage.setItem("cabinet_lang", lang);
  }, [lang]);

  const setLang = (l: Lang) => setLangState(l);
  const t = (k: Key) => dict[lang][k] ?? dict.fr[k] ?? k;

  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx);
}
