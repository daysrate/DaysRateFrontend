"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { internal, PortalError } from "@/lib/portal/api";
import type { AdminCategory, Page } from "@/lib/internal/types";
import { Card, Notice, Pill, slugify } from "@/components/portal/parts";
import { rowsOf, useAct, useStaffRoles } from "./use-internal";

const field = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";
const KEY = ["academy-categories"];

function NewCategory({ reload }: { reload: () => Promise<unknown> }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const { act, error, busy } = useAct(reload);
  async function create(e: React.FormEvent) {
    e.preventDefault();
    const slug = slugify(name);
    if (!name.trim() || !slug) return setLocal("Give the category a name.");
    setLocal(null);
    if (await act("platform-admin/academy/categories", { name: name.trim(), slug, description: description.trim(), is_active: true })) {
      setName("");
      setDescription("");
    }
  }
  return (
    <Card title="Add a category" description="Categories group Academy articles. The address of the category is made from its name and doesn't change when you rename it later.">
      <form onSubmit={create} className="space-y-3">
        <label className="block text-sm font-medium text-navy">Name
          <input className={`${field} mt-1`} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        {name.trim() && <p className="text-xs text-cool-grey">Address: <code>{slugify(name)}</code></p>}
        <label className="block text-sm font-medium text-navy">Description (optional)
          <input className={`${field} mt-1`} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        {(local || error) && <Notice tone="bad">{local ?? error}</Notice>}
        <Button type="submit" disabled={busy}>Add category</Button>
      </form>
    </Card>
  );
}

function CategoryRow({ c, index, total, canEdit, ids, reload }: { c: AdminCategory; index: number; total: number; canEdit: boolean; ids: number[]; reload: () => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(c.name);
  const [description, setDescription] = useState(c.description);
  const [local, setLocal] = useState<string | null>(null);
  const patch = useAct(reload, "PATCH");
  const move = useAct(reload);
  const busy = patch.busy || move.busy;

  async function save() {
    if (!name.trim()) return setLocal("A category needs a name.");
    setLocal(null);
    if (await patch.act(`platform-admin/academy/categories/${c.id}`, { name: name.trim(), description: description.trim() })) setEditing(false);
  }
  const reorder = (by: -1 | 1) => {
    const next = [...ids];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    return move.act("platform-admin/academy/categories/reorder", { ids: next });
  };

  return (
    <li className="space-y-2 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium text-navy">{c.name}</span>
        <code className="text-xs text-cool-grey">{c.slug}</code>
        <Pill tone={c.is_active ? "good" : "warn"}>{c.is_active ? "Shown" : "Hidden"}</Pill>
      </div>
      {c.description && !editing && <p className="text-sm text-cool-grey">{c.description}</p>}
      {editing && (
        <div className="grid gap-2 sm:grid-cols-2">
          <input aria-label={`Name of ${c.name}`} className={field} value={name} onChange={(e) => setName(e.target.value)} />
          <input aria-label={`Description of ${c.name}`} className={field} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
      )}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          {editing ? (
            <>
              <Button size="sm" disabled={busy} onClick={save} aria-label={`Save ${c.name}`}>Save</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => { setEditing(false); setName(c.name); setDescription(c.description); setLocal(null); }}>Cancel</Button>
            </>
          ) : (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setEditing(true)} aria-label={`Edit ${c.name}`}>Edit</Button>
          )}
          <Button size="sm" variant="outline" disabled={busy} onClick={() => patch.act(`platform-admin/academy/categories/${c.id}`, { is_active: !c.is_active })} aria-label={`${c.is_active ? "Hide" : "Show"} ${c.name}`}>
            {c.is_active ? "Hide" : "Show"}
          </Button>
          <Button size="sm" variant="outline" disabled={busy || index === 0} onClick={() => reorder(-1)} aria-label={`Move ${c.name} up`}>Up</Button>
          <Button size="sm" variant="outline" disabled={busy || index === total - 1} onClick={() => reorder(1)} aria-label={`Move ${c.name} down`}>Down</Button>
        </div>
      )}
      {!c.is_active && <p className="text-xs text-cool-grey">Hidden: readers can&apos;t see this category or its articles, and it can&apos;t be chosen for new articles.</p>}
      {(local || patch.error || move.error) && <Notice tone="bad">{local ?? patch.error ?? move.error}</Notice>}
    </li>
  );
}

export function CategoryManager() {
  const qc = useQueryClient();
  const roles = useStaffRoles().data;
  const q = useQuery({ queryKey: KEY, queryFn: async () => rowsOf(await internal<Page<AdminCategory>>("GET", "platform-admin/academy/categories")) });
  const reload = () => qc.invalidateQueries({ queryKey: KEY });
  if (!roles) return null;
  if (q.error) return <Notice tone="bad">{q.error instanceof PortalError ? q.error.message : "Couldn't load categories."}</Notice>;
  if (q.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  const canEdit = roles.content_editor;
  const rows = [...q.data].sort((a, b) => a.display_order - b.display_order || a.id - b.id);
  const ids = rows.map((c) => c.id);
  return (
    <div className="space-y-6">
      {!canEdit && <Notice tone="warn">Only editors can add or change categories. You can see them here.</Notice>}
      {canEdit && <NewCategory reload={reload} />}
      <Card title="Categories" description="The order here is the order readers see.">
        {rows.length ? (
          <ul className="divide-y divide-border">{rows.map((c, i) => <CategoryRow key={c.id} c={c} index={i} total={rows.length} canEdit={canEdit} ids={ids} reload={reload} />)}</ul>
        ) : (
          <p className="text-sm text-cool-grey">No categories yet. An article needs one, so add the first above.</p>
        )}
      </Card>
    </div>
  );
}
