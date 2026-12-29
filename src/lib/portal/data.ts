export type Grant = {
  code: string;
  name: string;
  description: string;
  dataset: string;
  access_from: "licence" | "plan";
  api_access: boolean;
  export_access: boolean;
  history_days: number | null;
  pairs: string[];
  countries: string[];
  rate_types: string[];
  ends_on: string | null;
  requests: { used: number; limit: number | null };
  exports: { used: number; limit: number | null };
};

export type DataKey = { id: number; name: string; prefix: string; created_at: string; expires_at: string | null; revoked_at: string | null; last_used_at: string | null };
export type IssuedKey = DataKey & { key: string };
export type DataExportRow = { id: string; product: string; file_type: "csv" | "pdf"; params: Record<string, string>; status: string; rows: number | null; sha256: string; created_at: string; expires_at: string };
