import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { server } from "@/test/server";
import { ActivityReview } from "./activity-review";

const SITE = "http://localhost:3000";
const entry = (over = {}) => ({ id: 1, created_at: "2026-12-21T10:00:00Z", actor_email: "root@example.com", actor_role: "SUPERUSER", category: "ADMIN", action: "user.banned", target_type: "customerinfo", target_id: "9", institution: null, changes: { reason: "fraud", password: "[REDACTED]" }, ...over });

describe("ActivityReview", () => {
  it("shows the summary and entries", async () => {
    server.use(
      http.get(`${SITE}/api/internal/audit`, ({ request }) => {
        const q = new URL(request.url).searchParams;
        if (q.get("view") === "summary") return HttpResponse.json({ days: 7, total: 12, staff_actions: 5, by_category: {}, watch: { "auth.mfa_failed": 2 } });
        return HttpResponse.json({ count: 1, next: null, previous: null, results: [entry()] });
      }),
    );
    render(<ActivityReview />);
    expect(await screen.findByText("user.banned")).toBeInTheDocument();
    expect(screen.getByText("root@example.com")).toBeInTheDocument();
    expect(screen.getByText(/\[REDACTED\]/)).toBeInTheDocument();
    expect(await screen.findByText("Failed two-step codes")).toBeInTheDocument();
  });

  it("applies filters to the request", async () => {
    const seen: string[] = [];
    server.use(
      http.get(`${SITE}/api/internal/audit`, ({ request }) => {
        const q = new URL(request.url).searchParams;
        if (q.get("view") === "summary") return HttpResponse.json({ days: 7, total: 0, staff_actions: 0, by_category: {}, watch: {} });
        seen.push(q.toString());
        return HttpResponse.json({ count: 0, next: null, previous: null, results: [] });
      }),
    );
    const user = userEvent.setup();
    render(<ActivityReview />);
    await screen.findByText("Nothing matches those filters.");
    await user.selectOptions(screen.getByLabelText("Category"), "AUTH");
    await user.type(screen.getByLabelText("Who (email or id)"), "ada");
    await user.click(screen.getByRole("button", { name: "Apply filters" }));
    await waitFor(() => expect(seen.at(-1)).toContain("category=AUTH"));
    expect(seen.at(-1)).toContain("actor=ada");
  });

  it("explains a refusal", async () => {
    server.use(http.get(`${SITE}/api/internal/audit`, () => HttpResponse.json({ detail: "no" }, { status: 403 })));
    render(<ActivityReview />);
    expect(await screen.findByText("You don't have access to the activity log.")).toBeInTheDocument();
  });
});
