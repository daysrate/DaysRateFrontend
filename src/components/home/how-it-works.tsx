import { ArrowRightLeft, ClipboardList, ExternalLink, ListOrdered } from "lucide-react";

const STEPS = [
  { icon: ClipboardList, title: "Enter your requirements", body: "Amount, currencies and how the money should arrive." },
  { icon: ListOrdered, title: "Compare providers", body: "Ranked by what actually arrives, after fees — not the headline rate." },
  { icon: ArrowRightLeft, title: "Choose a quotation", body: "See every fee, limit and how fresh each rate is before deciding." },
  {
    icon: ExternalLink,
    title: "Continue with the provider",
    body: "You finish on the provider's own platform or at their branch. They handle payment and identity checks — Days Rate never touches your money.",
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
      <h2 id="how-heading" className="text-2xl font-semibold text-navy sm:text-3xl">
        How Days Rate works
      </h2>
      <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-lg bg-pale-blue text-brand-blue">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <span className="text-sm font-medium text-cool-grey">Step {i + 1}</span>
            </div>
            <h3 className="mt-4 font-semibold text-navy">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-cool-grey">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
