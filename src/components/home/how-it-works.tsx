const STEPS = [
  { title: "Enter what you're sending", body: "Amount, currencies and how the money should arrive: bank, wallet or cash." },
  {
    title: "We work out the payout",
    body: "Each provider's rate, fixed fee and percentage fee, applied to your exact amount. Out-of-date rates are left out, not shown as current.",
  },
  {
    title: "You finish with the provider",
    body: "Payment and identity checks happen on the provider's own platform or at their branch. Days Rate never touches your money.",
  },
];

export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="container-page pb-10">
      <h2 id="how-heading" className="text-2xl font-semibold tracking-tight text-navy">
        Why the best rate isn&apos;t always the best deal
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cool-grey">
        A provider with a higher headline rate can still pay out less once its fees are taken. That&apos;s why we rank by what arrives.
      </p>
      <ol className="mt-8 grid gap-8 md:grid-cols-3">
        {STEPS.map(({ title, body }, i) => (
          <li key={title} className="border-t-2 border-navy pt-4">
            <span className="figures text-xs font-semibold text-brand-blue">0{i + 1}</span>
            <h3 className="mt-1.5 font-semibold text-navy">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-cool-grey">{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
