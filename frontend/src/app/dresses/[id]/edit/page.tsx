"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AppShell from "@/components/AppShell";
import DressForm from "@/components/dresses/DressForm";
import { api } from "@/lib/api";
import type { Dress } from "@/components/dresses/DressTable";

export default function EditDressPage() {
  const params = useParams<{ id: string }>();
  const [dress, setDress] = useState<Dress | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Dress>(`/dresses/${params.id}`)
      .then(setDress)
      .catch((loadError) =>
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load dress",
        ),
      );
  }, [params.id]);

  return (
    <AppShell>
      <div className="mb-7">
        <Link
          href="/dresses"
          className="text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          ← Dresses
        </Link>
        <h1 className="mt-3 text-3xl font-bold">Edit dress</h1>
        <p className="mt-2 text-slate-500">
          Update the dress details and pricing information.
        </p>
      </div>
      <div className="rounded-2xl border bg-white p-5 sm:p-7">
        {error ? (
          <p role="alert" className="text-sm text-red-700">
            Could not load dress: {error}
          </p>
        ) : dress ? (
          <DressForm initialData={dress} dressId={dress.id} />
        ) : (
          <p className="text-sm text-slate-500">Loading dress...</p>
        )}
      </div>
    </AppShell>
  );
}
