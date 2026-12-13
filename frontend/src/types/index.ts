export type User = {
  id: string;
  cabinet_id?: string;
  cabinet_name?: string;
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
  kyc_document_url?: string;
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

export type Payment = {
  id: string;
  receipt_number: string;
  dossier_id: string;
  client_id: string;
  payment_method: string;
  amount_mad: number;
  account_destination: string;
  cheque_number?: string;
  cheque_bank?: string;
  cheque_due_date?: string;
  cheque_status?: string;
  created_at: string;
};

export type CourtExpense = {
  id: string;
  dossier_id: string;
  description: string;
  amount_mad: number;
  expense_date: string;
  is_billed_to_client: boolean;
};

export type Hearing = {
  id: string;
  dossier_id: string;
  event_type: string;
  title: string;
  event_date: string;
  court_room?: string;
  is_critical: boolean;
  notes?: string;
};

export type KPIs = {
  dossiers_total: number;
  dossiers_actifs: number;
  dossiers_incomplets: number;
  clients_total: number;
  solde_caisse_especes: number;
};


