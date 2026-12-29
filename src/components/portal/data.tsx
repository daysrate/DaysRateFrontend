"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Modal, MODAL_CANCEL, MODAL_DANGER } from "@/components/ui/modal";
import { portal, PortalError } from "@/lib/portal/api";
import type { DataExportRow, DataKey, Grant, IssuedKey } from "@/lib/portal/data";
import { Card, Notice, Pill } from "./parts";

const errMsg = (e: unknown) => (e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "never");
const field = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";
const used = (u: { used: number; limit: number | null }) => `${u.used} of ${u.limit ?? "no limit"} this month`;

export function Data({ id }: { id: number }) {
  const grants = useQuery({ queryKey: ["data-grants", id], queryFn: () => portal<Grant[]>("GET", `institutions/${id}/data-products`) });
  if (grants.error) return <Notice tone="bad">{grants.error.message}</Notice>;
  if (grants.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  const g = grants.data;
  if (!g.length) return <NoAccess />;
  return (
    <div className="space-y-6">
      <Products grants={g} />
      {g.some((x) => x.api_access) && <Keys id={id} />}
      {g.some((x) => x.export_access) && <Exports id={id} grants={g.filter((x) => x.export_access)} />}
    </div>
  );
}

function NoAccess() {
  return (
    <Card title="Data products" description="Licensed Days Rate market data for your own analysis.">
      <div className="space-y-3">
        <Notice tone="warn">Your institution does not have access to any data product. Nothing is licensed automatically, and a catalogue listing is not a licence.</Notice>
        <p className="text-sm text-cool-grey">
          Access comes from a plan that includes a product or from a written agreement. See what is offered on the{" "}
          <Link href="/data" className="text-brand-blue underline">data page</Link>, or{" "}
          <Link href="/business" className="text-brand-blue underline">make an enquiry</Link>. We will tell you what is actually possible.
        </p>
      </div>
    </Card>
  );
}

function Products({ grants }: { grants: Grant[] }) {
  return (
    <Card title="Your data products" description="What your institution may use, and what has been used this month.">
      <ul className="space-y-4">
        {grants.map((g) => (
          <li key={g.code} className="rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-navy">{g.name}</p>
              <Pill tone="info">{g.access_from === "plan" ? "Included in your plan" : "Under a licence agreement"}</Pill>
              {g.ends_on && <Pill tone="warn">Ends {day(g.ends_on)}</Pill>}
            </div>
            {g.description && <p className="mt-1 text-sm text-cool-grey">{g.description}</p>}
            <dl className="mt-3 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
              <dt className="text-cool-grey">API access</dt><dd>{g.api_access ? `Yes (${used(g.requests)})` : "Not included"}</dd>
              <dt className="text-cool-grey">Exports</dt><dd>{g.export_access ? `Yes (${used(g.exports)})` : "Not included"}</dd>
              <dt className="text-cool-grey">History</dt><dd>{g.history_days ? `Last ${g.history_days} days` : "No limit set"}</dd>
              <dt className="text-cool-grey">Currency pairs</dt><dd>{g.pairs.length ? g.pairs.join(", ") : "All"}</dd>
              <dt className="text-cool-grey">Countries</dt><dd>{g.countries.length ? g.countries.join(", ") : "All"}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-cool-grey">Data is for your own use under your agreement or plan. It describes providers on Days Rate, not the whole market, and is not financial advice.</p>
    </Card>
  );
}

function Keys({ id }: { id: number }) {
  const qc = useQueryClient();
  const keys = useQuery({ queryKey: ["data-keys", id], queryFn: () => portal<DataKey[]>("GET", `institutions/${id}/data-products/keys`) });
  const [name, setName] = useState("");
  const [issued, setIssued] = useState<IssuedKey | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [revoking, setRevoking] = useState<DataKey | null>(null);
  const [revokeBusy, setRevokeBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["data-keys", id] });
  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      setIssued(await portal<IssuedKey>("POST", `institutions/${id}/data-products/keys`, { name }));
      setName("");
      await refresh();
    } catch (err) {
      setError(errMsg(err));
    }
    setBusy(false);
  }
  async function revoke(k: DataKey) {
    setError(null);
    setRevokeBusy(true);
    try {
      await portal("POST", `institutions/${id}/data-products/keys/${k.id}/revoke`);
      await refresh();
    } catch (err) {
      setError(errMsg(err));
    }
    setRevokeBusy(false);
    setRevoking(null);
  }
  return (
    <Card title="API keys" description="A key lets your own systems read the products you are licensed for.">
      <div className="space-y-4">
        {issued && (
          <div role="status" className="space-y-2 rounded-lg border border-gold-deep/30 bg-pale-gold p-3 text-sm">
            <p className="font-medium text-navy">Copy your new key now. It is shown once and cannot be shown again.</p>
            <code className="block break-all rounded bg-white p-2">{issued.key}</code>
            <Button type="button" variant="outline" onClick={() => setIssued(null)}>I have stored it</Button>
          </div>
        )}
        {error && <Notice tone="bad">{error}</Notice>}
        {keys.data && keys.data.length === 0 && <p className="text-sm text-cool-grey">No keys yet.</p>}
        <ul className="divide-y divide-border">
          {keys.data?.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
              <div>
                <p className="font-medium text-navy">{k.name} <span className="font-normal text-cool-grey">({k.prefix}…)</span></p>
                <p className="text-xs text-cool-grey">Created {day(k.created_at)} · Last used {day(k.last_used_at)}{k.expires_at ? ` · Expires ${day(k.expires_at)}` : ""}</p>
              </div>
              {k.revoked_at ? <Pill tone="bad">Revoked {day(k.revoked_at)}</Pill> : <Button type="button" variant="outline" onClick={() => setRevoking(k)} aria-label={`Revoke ${k.name}`}>Revoke</Button>}
            </li>
          ))}
        </ul>
        <form onSubmit={create} className="flex flex-wrap items-end gap-3">
          <label className="text-sm">Name for the new key
            <input className={`${field} mt-1`} value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} />
          </label>
          <Button type="submit" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create key"}</Button>
        </form>
        <p className="text-xs text-cool-grey">Only owners can create or revoke keys. Keep keys out of shared code; revoke one at once if it may have leaked.</p>
      </div>
      <Modal
        open={!!revoking}
        onClose={() => setRevoking(null)}
        busy={revokeBusy}
        size="sm"
        icon={KeyRound}
        title={revoking ? `Revoke ${revoking.name}?` : ""}
        description="Anything using this key stops working straight away. This can't be undone."
        footer={
          <>
            <button type="button" className={MODAL_CANCEL} disabled={revokeBusy} onClick={() => setRevoking(null)}>
              Cancel
            </button>
            <button type="button" className={MODAL_DANGER} disabled={revokeBusy} onClick={() => revoking && revoke(revoking)}>
              {revokeBusy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Revoke key
            </button>
          </>
        }
      >
        {revoking && (
          <p className="text-sm text-ink">
            Key <span className="figures">{revoking.prefix}…</span>, last used {day(revoking.last_used_at)}. To keep your systems running, create a replacement key first.
          </p>
        )}
      </Modal>
    </Card>
  );
}

function Exports({ id, grants }: { id: number; grants: Grant[] }) {
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["data-exports", id], queryFn: () => portal<DataExportRow[]>("GET", `institutions/${id}/data-products/exports`) });
  const [product, setProduct] = useState(grants[0]?.code ?? "");
  const [fileType, setFileType] = useState<"csv" | "pdf">("csv");
  const [pair, setPair] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const needsPair = (grants.find((g) => g.code === product)?.dataset ?? "") !== "MARKET_TRENDS";
  async function request(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await portal("POST", `institutions/${id}/data-products/exports`, { product, file_type: fileType, ...(needsPair && pair.trim() ? { pair: pair.trim().toUpperCase() } : {}) });
      await qc.invalidateQueries({ queryKey: ["data-exports", id] });
    } catch (err) {
      setError(errMsg(err));
    }
    setBusy(false);
  }
  return (
    <Card title="Exports" description="A file of figures for a product you are licensed for. Each export counts against your monthly allowance.">
      <div className="space-y-4">
        <form onSubmit={request} className="grid gap-3 sm:grid-cols-4 sm:items-end">
          <label className="text-sm">Product
            <select className={`${field} mt-1`} value={product} onChange={(e) => setProduct(e.target.value)}>
              {grants.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
            </select>
          </label>
          <label className="text-sm">Currency pair{needsPair ? "" : " (optional)"}
            <input className={`${field} mt-1`} placeholder="USD/NGN" required={needsPair} value={pair} onChange={(e) => setPair(e.target.value)} />
          </label>
          <label className="text-sm">File type
            <select className={`${field} mt-1`} value={fileType} onChange={(e) => setFileType(e.target.value as "csv" | "pdf")}>
              <option value="csv">CSV</option>
              <option value="pdf">PDF</option>
            </select>
          </label>
          <Button type="submit" disabled={busy || !product}>{busy ? "Requesting…" : "Request export"}</Button>
        </form>
        {error && <Notice tone="bad">{error}</Notice>}
        {list.error && <Notice tone="bad">{list.error.message}</Notice>}
        {list.data && list.data.length === 0 && <p className="text-sm text-cool-grey">No exports yet.</p>}
        <ul className="divide-y divide-border">
          {list.data?.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
              <div>
                <p className="font-medium text-navy">{x.product} · {x.file_type.toUpperCase()} <Pill tone={x.status === "READY" ? "good" : x.status === "FAILED" ? "bad" : "neutral"}>{x.status.toLowerCase()}</Pill></p>
                <p className="text-xs text-cool-grey">Requested {day(x.created_at)}{x.rows !== null ? ` · ${x.rows} rows` : ""} · Available until {day(x.expires_at)}</p>
              </div>
              {x.status === "READY" && new Date(x.expires_at) > new Date() && (
                <a className="text-brand-blue underline" href={`/api/portal/institutions/${id}/data-products/exports/${x.id}/download`}>Download</a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}
