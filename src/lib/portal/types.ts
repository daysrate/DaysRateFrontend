export const INSTITUTION_TYPES = {
  BANK: "Bank",
  BUREAU_DE_CHANGE: "Bureau de change",
  REMITTANCE_PROVIDER: "Remittance provider",
  FINTECH: "Fintech",
  MONEY_TRANSFER_OPERATOR: "Money transfer operator",
  OTHER: "Other",
} as const;

export type InstitutionStatus =
  | "DRAFT" | "PENDING_SUBMISSION" | "PENDING_REVIEW" | "UNDER_REVIEW" | "ADDITIONAL_INFORMATION_REQUIRED"
  | "VERIFIED" | "REJECTED" | "SUSPENDED" | "EXPIRED";

export const STATUS_INFO: Record<InstitutionStatus, { label: string; tone: "neutral" | "info" | "good" | "warn" | "bad"; help: string }> = {
  DRAFT: { label: "Draft", tone: "neutral", help: "Finish your profile, add your licence details and documents, then submit for verification. You are not listed or comparable yet." },
  PENDING_SUBMISSION: { label: "Not yet submitted", tone: "neutral", help: "Add the remaining details, then submit for verification." },
  PENDING_REVIEW: { label: "Submitted for review", tone: "info", help: "Our compliance team will review your submission. You can still add documents while you wait." },
  UNDER_REVIEW: { label: "Under review", tone: "info", help: "Compliance is reviewing your submission." },
  ADDITIONAL_INFORMATION_REQUIRED: { label: "More information needed", tone: "warn", help: "Compliance needs more from you. Read their message on the Verification tab, update your details, and submit again." },
  VERIFIED: { label: "Verified", tone: "good", help: "You are verified. Verified branches can publish rates that appear in comparisons." },
  REJECTED: { label: "Not approved", tone: "bad", help: "Your application wasn't approved. Read the message on the Verification tab. You may correct it and submit again." },
  SUSPENDED: { label: "Suspended", tone: "bad", help: "Your institution is suspended. Rates are not published and your profile can't be edited. Contact Days Rate compliance." },
  EXPIRED: { label: "Verification expired", tone: "warn", help: "Your verification has expired. Update your credentials and submit again." },
};

export type Institution = {
  id: number;
  public_id: string;
  legal_name: string;
  trading_name: string;
  slug: string;
  institution_type: keyof typeof INSTITUTION_TYPES;
  country: number;
  regulator: string;
  licence_number: string;
  status: InstitutionStatus;
  website_url: string;
  description: string;
  supported_currencies: string[];
  registration_number: string;
  year_established: number | null;
  business_email: string;
  business_phone: string;
  registered_address: string;
  verified_at: string | null;
};

export type VerificationStatus = {
  institution_status: InstitutionStatus;
  status: "SUBMITTED" | "IN_REVIEW" | "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | null;
  message_to_institution: string;
  submitted_at: string | null;
  decided_at: string | null;
};

export const DOCUMENT_TYPES = {
  LICENCE: "Licence",
  CERTIFICATE_OF_INCORPORATION: "Certificate of incorporation",
  PROOF_OF_ADDRESS: "Proof of address",
  DIRECTOR_ID: "Director ID",
  AML_POLICY: "AML policy",
  OTHER: "Other",
} as const;

export type InstitutionDocument = {
  id: number;
  document_type: keyof typeof DOCUMENT_TYPES;
  original_filename: string;
  size_bytes: number;
  status: "PENDING_REVIEW" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "EXPIRED" | "RESUBMISSION_REQUIRED";
  expires_on: string | null;
  created_at: string;
};

export const CREDENTIAL_TYPES = {
  CENTRAL_BANK_AUTHORISATION: "Central bank authorisation",
  MSB_REGISTRATION: "MSB registration",
  LEI: "Legal Entity Identifier",
  NATIONAL_REGULATOR_LICENCE: "National regulator licence",
  OTHER: "Other",
} as const;

export type Credential = {
  id: number;
  credential_type: keyof typeof CREDENTIAL_TYPES;
  issuing_authority: string;
  issuing_country: number;
  licence_number: string;
  licence_category: string;
  issue_date: string | null;
  expiry_date: string | null;
  status: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED" | "EXPIRED";
};

export const BRANCH_SERVICES = {
  BANK_TRANSFER: "Bank transfer",
  CASH_PICKUP: "Cash pickup",
  MOBILE_WALLET: "Mobile wallet",
  PHYSICAL_COUNTER: "Physical counter exchange",
  OTHER: "Other",
} as const;

export type Branch = {
  id: number;
  name: string;
  code: string;
  address_line1: string;
  city: string;
  state_region: string;
  country: number;
  phone: string;
  email: string;
  is_active: boolean;
  status: "PENDING" | "UNDER_REVIEW" | "VERIFIED" | "REJECTED" | "SUSPENDED" | "INACTIVE";
  available_services: string[];
};

export type OwnQuotation = {
  id: number;
  pair: string;
  source_name: string;
  branch: number | null;
  buy_rate: string | null;
  sell_rate: string | null;
  fixed_fee: string;
  variable_fee_bps: number;
  delivery_method: string;
  quote_type: string;
  rate_timestamp: string;
  status: string;
  rejection_reason: string;
  /** When this rate stops counting: its source's freshness limit after rate_timestamp. */
  stale_at?: string;
  branch_name?: string | null;
  mid_rate?: string | null;
};
