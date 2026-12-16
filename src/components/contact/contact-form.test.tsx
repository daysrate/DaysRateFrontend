import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { describe, expect, it } from "vitest";

import { renderWithQuery } from "@/test/render";
import { API, server } from "@/test/server";
import { ContactForm } from "./contact-form";

const URL = `${API}/config/contact/submit`;

function respond(body: JsonBodyType, status: number) {
  let sent: unknown;
  server.use(
    http.post(URL, async ({ request }) => {
      sent = await request.json();
      return HttpResponse.json(body, { status });
    }),
  );
  return () => sent;
}

async function fillValid(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Your name"), "Ada Obi");
  await user.type(screen.getByLabelText("Email address"), "ada@example.com");
  await user.selectOptions(screen.getByLabelText("What is this about?"), "listing");
  await user.type(screen.getByLabelText("Message"), "How do I list my bureau de change?");
}

describe("ContactForm", () => {
  it("sends only the fields the backend needs and confirms receipt", async () => {
    const user = userEvent.setup();
    const sent = respond({ status: "received" }, 201);
    renderWithQuery(<ContactForm />);
    await fillValid(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByText("Message received")).toBeInTheDocument();
    expect(sent()).toEqual({
      name: "Ada Obi",
      email: "ada@example.com",
      msg_subject: "Listing my institution",
      message: "How do I list my bureau de change?",
      website: "",
    });
  });

  it("validates before sending", async () => {
    const user = userEvent.setup();
    renderWithQuery(<ContactForm />);
    await user.type(screen.getByLabelText("Email address"), "nope");
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByText("Enter your name")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByText("Tell us a little more (at least 10 characters)")).toBeInTheDocument();
  });

  it("shows backend field errors on the matching input", async () => {
    const user = userEvent.setup();
    respond({ email: ["Enter a valid email address."] }, 400);
    renderWithQuery(<ContactForm />);
    await fillValid(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toHaveAttribute("aria-invalid", "true");
  });

  it("explains the rate limit", async () => {
    const user = userEvent.setup();
    respond({ detail: "Request was throttled." }, 429);
    renderWithQuery(<ContactForm />);
    await fillValid(user);
    await user.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Please try again in an hour.");
  });
});
