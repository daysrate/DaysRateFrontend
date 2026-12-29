import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";

import { Markdown, parseBlocks, outline } from "@/components/content/markdown";
import { recordProgress } from "@/lib/learning";
import { renderWithQuery } from "@/test/render";
import { API, server } from "@/test/server";
import { CourseProgress, LessonProgress, MyLearning, SaveButton } from "./learning";
import { QuizPanel } from "./quiz-panel";

beforeEach(() => window.localStorage.clear());

describe("Markdown", () => {
  it("groups paragraphs, headings and lists", () => {
    const blocks = parseBlocks("One\nline\n\n## Head\n- a\n- b\n\n1. x\n2. y");
    expect(blocks).toEqual([
      { kind: "p", text: "One line" },
      { kind: "h2", text: "Head" },
      { kind: "ul", items: ["a", "b"] },
      { kind: "ol", items: ["x", "y"] },
    ]);
  });

  it("renders https links only, and HTML as text", () => {
    render(<Markdown text={"**Bold** [safe](https://example.com) [bad](javascript:alert(1)) <img src=x>"} />);
    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByText("Bold").tagName).toBe("STRONG");
    expect(document.querySelector("img")).toBeNull();
  });
});

describe("learning in this browser", () => {
  it("saves, lists and unsaves", async () => {
    render(
      <>
        <SaveButton href="/education/a" title="Lesson A" />
        <MyLearning />
      </>,
    );
    expect(screen.queryByText("Your learning")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("link", { name: "Lesson A" })).toHaveAttribute("href", "/education/a");
    await userEvent.click(screen.getByRole("button", { name: "Saved" }));
    expect(screen.queryByText("Your learning")).toBeNull();
  });

  it("moves a course on as lessons are completed, never backwards", async () => {
    const lessons = [{ slug: "a", title: "A" }, { slug: "b", title: "B" }];
    render(
      <>
        <LessonProgress slug="a" title="A" />
        <CourseProgress lessons={lessons} />
      </>,
    );
    expect(screen.getByText("0 of 2 lessons completed")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Mark as complete" }));
    recordProgress("a", "A", 20);
    expect(screen.getByText("1 of 2 lessons completed")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Continue" })).toHaveAttribute("href", "/education/b");
  });

  it("survives unreadable storage", () => {
    window.localStorage.setItem("daysrate-learning", "{oops");
    render(<MyLearning />);
    expect(screen.queryByText("Your learning")).toBeNull();
  });
});

describe("QuizPanel", () => {
  const quiz = { id: 7, title: "Check yourself", question_count: 1, pass_percent: 70 };

  it("asks every question, then shows the backend's result", async () => {
    let sent: unknown;
    server.use(
      http.get(`${API}/academy/quizzes/7`, () =>
        HttpResponse.json({ id: 7, title: "", article: "a", pass_percent: 70, questions: [{ id: 1, text: "Which counts?", choose_many: false, options: [{ id: 11, text: "Payout" }, { id: 12, text: "Headline" }] }] }),
      ),
      http.post(`${API}/academy/quizzes/7/check`, async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ correct: 0, total: 1, percent: 0, passed: false, pass_percent: 70, detail: [{ question: 1, text: "Which counts?", correct: false, explanation: "Fees matter.", chosen: ["Headline"], answer: ["Payout"] }] });
      }),
    );
    renderWithQuery(<QuizPanel quiz={quiz} />);
    await userEvent.click(screen.getByRole("button", { name: "Start quiz" }));
    const submit = await screen.findByRole("button", { name: "Check answers" });
    expect(submit).toBeDisabled();
    await userEvent.click(screen.getByLabelText("Headline"));
    await userEvent.click(submit);
    expect(await screen.findByText(/Not passed yet: 0 of 1/)).toBeInTheDocument();
    expect(sent).toEqual({ answers: { 1: [12] } });
    expect(screen.getByText("Correct answer: Payout")).toBeInTheDocument();
  });

  it("keeps the answers when checking fails", async () => {
    server.use(
      http.get(`${API}/academy/quizzes/7`, () =>
        HttpResponse.json({ id: 7, title: "", article: "a", pass_percent: 70, questions: [{ id: 1, text: "Q", choose_many: true, options: [{ id: 11, text: "One" }] }] }),
      ),
      http.post(`${API}/academy/quizzes/7/check`, () => new HttpResponse(null, { status: 503 })),
    );
    renderWithQuery(<QuizPanel quiz={quiz} />);
    await userEvent.click(screen.getByRole("button", { name: "Start quiz" }));
    await userEvent.click(await screen.findByLabelText("One"));
    await userEvent.click(screen.getByRole("button", { name: "Check answers" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("couldn't be checked");
    expect(screen.getByLabelText("One")).toBeChecked();
  });
});

describe("outline", () => {
  it("lists ## headings with anchors that match the rendered headings", () => {
    const toc = outline("Intro\n\n## Three ways providers **charge**\n\n### Detail\n\n## A [worked](https://x.example) example");
    expect(toc).toEqual([
      { id: "h-three-ways-providers-charge", text: "Three ways providers charge" },
      { id: "h-a-worked-example", text: "A worked example" },
    ]);
    render(<Markdown text="## Three ways providers **charge**" />);
    expect(screen.getByRole("heading", { level: 2 })).toHaveAttribute("id", "h-three-ways-providers-charge");
  });
});
