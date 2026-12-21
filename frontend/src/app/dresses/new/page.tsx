import Link from "next/link";
import AppShell from "@/components/AppShell";
import DressForm from "@/components/dresses/DressForm";

export default function NewDressPage() {
  return (
    <AppShell>
      <div className="mb-7">
        <Link
          href="/dresses"
          className="text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          ← Dresses
        </Link>
        <h1 className="mt-3 text-3xl font-bold">Add dress</h1>
        <p className="mt-2 text-slate-500">
          Enter the dress details and pricing information.
        </p>
      </div>
      <div className="rounded-2xl border bg-white p-5 sm:p-7">
        <DressForm />
      </div>
    </AppShell>
  );
}
