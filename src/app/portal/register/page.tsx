import { InstitutionForm } from "@/components/portal/institution-form";

export default function RegisterInstitutionPage() {
  return (
    <div className="mx-auto w-full max-w-5xl py-8 sm:py-10 page-x">
      <h1 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">Register an institution</h1>
      <p className="mt-2 mb-6 max-w-2xl text-cool-grey">
        Tell us about your business. You can save now and finish your licences and documents next. Nothing is listed until Days Rate compliance verifies it.
      </p>
      <InstitutionForm />
    </div>
  );
}
