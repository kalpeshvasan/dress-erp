"use client";

import { useEffect, useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import { api } from "@/lib/api";

const collectionOptions = [
  "New Collection",
  "Old Collection",
  "Latest Trend",
];

interface CollectionDress {
  id: string;
  dressCode: string;
  name: string;
  imageUrl?: string | null;
  category?: string | null;
  sellingPrice: number | string;
}

interface Collection {
  id: string;
  name: string;
  dresses: Array<{ dress: CollectionDress }>;
}

function formatPrice(value: number | string) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }).format(amount)
    : "—";
}

export default function CollectionsPage() {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [selectedCollection, setSelectedCollection] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Collection[]>("/collections")
      .then(setCollections)
      .catch((loadError) =>
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load collections",
        ),
      )
      .finally(() => setLoading(false));
  }, []);

  const matchingCollections = useMemo(
    () =>
      collections.filter(
        (collection) =>
          collection.name.trim().toLowerCase() ===
          selectedCollection.toLowerCase(),
      ),
    [collections, selectedCollection],
  );

  const dresses = useMemo(
    () =>
      Array.from(
        new Map(
          matchingCollections
            .flatMap((collection) => collection.dresses)
            .map(({ dress }) => [dress.id, dress]),
        ).values(),
      ),
    [matchingCollections],
  );

  return (
    <AppShell>
      <div className="mb-7">
        <p className="text-sm text-slate-500">ERP module</p>
        <h1 className="mt-1 text-3xl font-bold">Collections</h1>
        <p className="mt-2 text-slate-500">
          Browse dresses by collection.
        </p>
      </div>

      <div className="mb-6 max-w-sm">
        <label
          htmlFor="collection-select"
          className="mb-2 block text-sm font-medium text-slate-700"
        >
          Choose a collection
        </label>
        <select
          id="collection-select"
          value={selectedCollection}
          onChange={(event) => setSelectedCollection(event.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        >
          <option value="">Select a collection</option>
          {collectionOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800"
        >
          Could not load collections: {error}. Please log in and ensure the
          backend is running.
        </div>
      ) : loading ? (
        <p role="status" className="py-10 text-center text-slate-500">
          Loading collections...
        </p>
      ) : !selectedCollection ? (
        <p className="rounded-xl border bg-white p-10 text-center text-slate-500">
          Select a collection to view its dresses.
        </p>
      ) : dresses.length ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {dresses.map((dress) => (
            <article
              key={dress.id}
              className="overflow-hidden rounded-2xl border bg-white"
            >
              {dress.imageUrl ? (
                <img
                  src={dress.imageUrl}
                  alt={`${dress.name} dress`}
                  className="h-56 w-full object-cover"
                />
              ) : (
                <div className="flex h-56 items-center justify-center bg-slate-100 text-sm text-slate-400">
                  No image
                </div>
              )}
              <div className="p-4">
                <h2 className="font-semibold text-slate-900">{dress.name}</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {dress.dressCode}
                  {dress.category ? ` · ${dress.category}` : ""}
                </p>
                <p className="mt-3 text-sm font-semibold text-slate-900">
                  Selling price: {formatPrice(dress.sellingPrice)}
                </p>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border bg-white p-10 text-center text-slate-500">
          {matchingCollections.length
            ? `No dresses are linked to ${selectedCollection} yet.`
            : `No collection named "${selectedCollection}" was found.`}
        </p>
      )}
    </AppShell>
  );
}
