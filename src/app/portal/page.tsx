import { InstitutionList } from "@/components/portal/institution-list";

export default function PortalHome() {
  return (
    <div className="mx-auto w-full max-w-5xl py-8 sm:py-10 page-x">
      <h1 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">Institution portal</h1>
      <p className="mt-2 mb-6 max-w-2xl text-cool-grey">Manage your institution&apos;s profile, verification, branches and rates.</p>
      <InstitutionList />
    </div>
  );
}
