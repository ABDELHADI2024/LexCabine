export type User = {
  id: string;
  full_name: string;
  email: string;
  role: string;
  hourly_rate_mad: number;
  is_active: boolean;
};

export type Client = {
  id: string;
  client_type: string;
  full_name: string;
  cin_or_ice: string;
  phone_whatsapp: string;
  email?: string;
  address?: string;
  kyc_verified: boolean;
  created_at: string;
};

export type Dossier = {
  id: string;
  reference: string;
  title: string;
  client_id: string;
  branch: string;
  sub_category: string;
  client_position: string;
  adverse_name: string;
  jurisdiction?: string;
  rg_number?: string;
  incident_date: string;
  claim_amount_mad: number;
  facts_summary: string;
  status: string;
  pieces_completion_pct: number;
  pleading_completion_pct: number;
  agreed_fees_mad: number;
  created_at: string;
};

export type DossierPiece = {
  id: string;
  piece_order: number;
  title_fr: string;
  title_ar: string;
  is_mandatory: boolean;
  status: string;
  file_url?: string;
};

export type KPIs = {
  dossiers_total: number;
  dossiers_actifs: number;
  dossiers_incomplets: number;
  clients_total: number;
  solde_caisse_especes: number;
};
