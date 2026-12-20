"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { checkQuiz, getQuiz } from "@/lib/api/endpoints";
import type { AcademyArticleDetail, QuizResult } from "@/lib/api/types";

export function QuizPanel({ quiz }: { quiz: NonNullable<AcademyArticleDetail["quiz"]> }) {
  const [open, setOpen] = useState(false);
  return (
    <section aria-labelledby="quiz-title" className="max-w-3xl rounded-xl border border-border bg-white p-5 sm:p-6">
      <h2 id="quiz-title" className="text-xl font-semibold text-navy">
        {quiz.title}
      </h2>
      <p className="mt-1 text-sm text-cool-grey">
        {quiz.question_count} {quiz.question_count === 1 ? "question" : "questions"}. You need {quiz.pass_percent}% to pass.
      </p>
      {open ? (
        <QuizForm id={quiz.id} />
      ) : (
        <Button type="button" size="lg" className="mt-4" onClick={() => setOpen(true)}>
          Start quiz
        </Button>
      )}
    </section>
  );
}

function QuizForm({ id }: { id: number }) {
  const { data, isError, refetch } = useQuery({ queryKey: ["quiz", id], queryFn: () => getQuiz(id), staleTime: Infinity });
  const [answers, setAnswers] = useState<Record<number, number[]>>({});
  const check = useMutation({ mutationFn: () => checkQuiz(id, answers) });

  if (isError) {
    return (
      <div role="alert" className="mt-4 space-y-3 text-sm">
        <p>The quiz couldn&apos;t be loaded.</p>
        <Button type="button" variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!data) return <p className="mt-4 text-sm text-cool-grey">Loading…</p>;
  if (check.data) {
    return (
      <Result
        result={check.data}
        onRetry={() => {
          setAnswers({});
          check.reset();
        }}
      />
    );
  }

  const unanswered = data.questions.filter((q) => !answers[q.id]?.length).length;
  return (
    <form
      className="mt-5 space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        check.mutate();
      }}
    >
      {data.questions.map((q, i) => (
        <fieldset key={q.id} className="space-y-2">
          <legend className="font-medium text-navy">
            {i + 1}. {q.text}
            {q.choose_many && <span className="font-normal text-cool-grey"> Choose all that apply.</span>}
          </legend>
          {q.options.map((o) => {
            const chosen = answers[q.id] ?? [];
            return (
              <label key={o.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2 has-checked:border-brand-blue has-checked:bg-pale-blue">
                <input
                  type={q.choose_many ? "checkbox" : "radio"}
                  name={`q${q.id}`}
                  checked={chosen.includes(o.id)}
                  onChange={(e) => {
                    const on = e.target.checked;
                    setAnswers((all) => {
                      const others = (all[q.id] ?? []).filter((x) => x !== o.id);
                      return { ...all, [q.id]: !q.choose_many ? [o.id] : on ? [...others, o.id] : others };
                    });
                  }}
                  className="size-4 accent-brand-blue"
                />
                {o.text}
              </label>
            );
          })}
        </fieldset>
      ))}
      {check.isError && (
        <p role="alert" className="text-sm text-destructive">
          Your answers couldn&apos;t be checked. They&apos;re still here, so try again.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={unanswered > 0 || check.isPending}>
          {check.isPending ? "Checking…" : "Check answers"}
        </Button>
        {unanswered > 0 && <p className="text-sm text-cool-grey">{unanswered} left to answer</p>}
      </div>
    </form>
  );
}

function Result({ result, onRetry }: { result: QuizResult; onRetry: () => void }) {
  return (
    <div className="mt-5 space-y-5">
      <p role="status" className="text-lg font-semibold text-navy">
        {result.passed ? "Passed" : "Not passed yet"}: {result.correct} of {result.total} correct ({result.percent}%)
      </p>
      <ol className="space-y-4">
        {result.detail.map((d) => (
          <li key={d.question} className="flex gap-3">
            {d.correct ? (
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-brand-blue" aria-label="Correct" />
            ) : (
              <XCircle className="mt-0.5 size-5 shrink-0 text-destructive" aria-label="Incorrect" />
            )}
            <div className="space-y-1 text-sm">
              <p className="font-medium text-navy">{d.text}</p>
              {!d.correct && <p>Your answer: {d.chosen.join(", ") || "none"}</p>}
              <p>Correct answer: {d.answer.join(", ")}</p>
              {d.explanation && <p className="text-cool-grey">{d.explanation}</p>}
            </div>
          </li>
        ))}
      </ol>
      <Button type="button" variant="outline" size="lg" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
