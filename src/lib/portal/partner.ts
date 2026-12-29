export type StageKey =
  | "APPLICATION_SUBMITTED" | "UNDER_REVIEW" | "VERIFICATION_PENDING" | "APPROVED" | "AGREEMENT_PENDING"
  | "INTEGRATION_PENDING" | "INTEGRATION_TESTING" | "INTEGRATION_VERIFIED" | "LIVE" | "SUSPENDED";

export type Check = { key: string; label: string; met: boolean; detail: string; applicable?: boolean };
export type HistoryItem = { from: string; to: string; reason: string; at: string };
export type Partnership = { id: number; partnership_type: string; agreement_reference: string; starts_on: string; ends_on: string | null; status: string; terms: Record<string, unknown> | null };
export type PartnerIntegration = {
  id: number; name: string; method: string; method_label: string; status: string; destination_host: string;
  secret_configured: boolean; needs_secret: boolean; webhook_url: string;
  readiness: { ready: boolean; reason: string; needs: string[] }; approved_at: string | null; in_use: boolean;
};
export type SourceHealth = {
  id: number; name: string; type: string; method: string; status: string; reliability: string;
  last_success_at: string | null; last_failure_at: string | null; last_failure_reason: string; consecutive_failures: number;
  latest_rate_at: string | null; staleness_threshold_seconds: number; fresh: boolean | null;
  quotations_30d: Record<string, number>;
  recent_runs: { started_at: string; status: string; created: number; rejected: number; error: string }[];
};
export type Message = { id: number; from_staff: boolean; body: string; at: string; author: string };

export type PartnerNotApplied = { applied: false; institution: { id: number; name: string; status: string }; interests: { key: string; label: string }[] };
export type PartnerApplied = {
  applied: true; institution: { id: number; name: string; status: string };
  stage: StageKey; stage_label: string; resume_stage: string; status_note: string; interest: string; stage_changed_at: string;
  stages: { key: StageKey; label: string }[]; history: HistoryItem[]; checks: Check[]; live_conditions_unmet: string[];
  partnerships: Partnership[]; integrations: PartnerIntegration[]; health: SourceHealth[];
};
export type PartnerState = PartnerNotApplied | PartnerApplied;

export type Performance = {
  period: { from: string; to: string };
  referrals: { total: number; online: number; branch: number; followed: number; by_channel: Record<string, number> };
  conversions: { total: number; matched: number; live_matched: number; by_status: Record<string, number>; by_source: Record<string, number>; conversion_rate_percent: string | null };
  daily: { date: string; clicks: number; conversions: number }[];
};

/** The linear path. SUSPENDED sits beside it, not on it. */
export const PATH: StageKey[] = ["APPLICATION_SUBMITTED", "UNDER_REVIEW", "VERIFICATION_PENDING", "APPROVED", "AGREEMENT_PENDING", "INTEGRATION_PENDING", "INTEGRATION_TESTING", "INTEGRATION_VERIFIED", "LIVE"];

export const STAGE_HELP: Record<StageKey, string> = {
  APPLICATION_SUBMITTED: "We have your application. Nothing is approved yet.",
  UNDER_REVIEW: "Days Rate is reviewing your application.",
  VERIFICATION_PENDING: "Your institution must be verified (see the Verification tab) before approval.",
  APPROVED: "Approved in principle. No agreement is signed and nothing is live.",
  AGREEMENT_PENDING: "Waiting for a signed agreement to be recorded.",
  INTEGRATION_PENDING: "The agreement is in force. The way rates and referrals reach Days Rate is being set up.",
  INTEGRATION_TESTING: "The connection is being tested. Results are recorded by Days Rate staff.",
  INTEGRATION_VERIFIED: "A test passed. Going live is a separate, final check.",
  LIVE: "Live: all the conditions below hold.",
  SUSPENDED: "Paused by Days Rate. The reason is shown below.",
};
