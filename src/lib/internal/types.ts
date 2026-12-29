export type StaffRoles = {
  platform_admin: boolean;
  compliance: boolean;
  finance: boolean;
  content_author: boolean;
  content_editor: boolean;
  market_analyst: boolean;
  any: boolean;
};

export type Page<T> = { count: number; next: string | null; previous: string | null; results: T[] } | T[];

export type VerificationRow = {
  id: number;
  institution: number;
  institution_name: string;
  institution_status: string;
  status: string;
  submitted_at: string | null;
  decided_at: string | null;
  decision_notes: string;
  message_to_institution: string;
};

export type CaseDocument = {
  id: number;
  institution: number;
  document_type: string;
  original_filename: string;
  size_bytes: number;
  status: string;
  expires_on: string | null;
  created_at: string;
  reviews: { decision: string; comment: string; reviewer: string; at: string }[];
};

export type CaseCredential = {
  id: number;
  credential_type: string;
  issuing_authority: string;
  licence_number: string;
  licence_category: string;
  issue_date: string | null;
  expiry_date: string | null;
  status: string;
};

export type AdminBranch = {
  id: number;
  institution: number;
  institution_name: string;
  institution_status: string;
  name: string;
  code: string;
  address_line1: string;
  city: string;
  state_region: string;
  country_name: string;
  phone: string;
  email: string;
  status: string;
  is_active: boolean;
  services: string[];
  can_decide: boolean;
  created_at: string;
};

export type AdminCategory = { id: number; slug: string; name: string; description: string; display_order: number; is_active: boolean };

export type VerificationCase = {
  verification: VerificationRow;
  institution: { id: number; legal_name: string; trading_name: string; institution_type: string; regulator: string; licence_number: string; status: string; registration_number: string; registered_address: string; business_email: string; business_phone: string; website_url: string; description: string };
  documents: CaseDocument[];
  credentials: CaseCredential[];
  branches: AdminBranch[];
  trail: { action: string; at: string; actor: string; changes: Record<string, unknown> }[];
  independent: boolean;
};

export type AdminInvoice = {
  id: number;
  number: string;
  status: "OPEN" | "PAID" | "VOID";
  description: string;
  currency: string;
  amount: string;
  issued_at: string;
  due_at: string;
  paid_at: string | null;
  payment_reference: string;
  paid_via: string;
  void_reason: string;
  institution: number;
  institution_name: string;
};

export type PaymentEvent = {
  id: number;
  provider: string;
  event_id: string;
  kind: string;
  invoice_number: string | null;
  outcome: "APPLIED" | "IGNORED" | "REJECTED" | "REVIEW";
  detail: string;
  received_at: string;
};

export type EditorialItem = {
  id: number;
  slug?: string;
  title: string;
  summary?: string;
  body?: string;
  byline?: string;
  category?: string;
  kind?: string;
  status: "DRAFT" | "IN_REVIEW" | "APPROVED" | "SCHEDULED" | "PUBLISHED" | "ARCHIVED";
  published_at: string | null;
  review_note: string;
  updated_at?: string;
  period_start?: string;
  period_end?: string;
};

export type Revision = { number: number; status: string; note: string; created_at: string };

export type MarketDashboard = {
  totals: { quotes_used: number; quotes_excluded: number; exclusions: Record<string, number>; sources: number; providers: number; latest_rate_at: string | null };
  pairs: { pair: string; summary: Record<string, unknown> }[];
  coverage: { country: string; country_name: string; providers: number; quotes: number }[];
  open_alerts: { total: number; by_kind: Record<string, number> };
};

export type QualityAlert = { id: number; kind: string; source_name: string; pair: string | null; date: string | null; detail: Record<string, unknown> | string; status: "OPEN" | "RESOLVED"; resolution: string; created_at: string };

export type DataRights = { id: number; source: number; source_name: string; public_display: boolean; aggregated_resale: boolean; raw_resale: boolean; evidence: string; effective_from: string; effective_until: string | null; revoked_at: string | null };
