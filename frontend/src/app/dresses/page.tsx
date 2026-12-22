"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Package, Plus, Search, Shirt, Sparkles, X } from "lucide-react";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import DressTable, { type Dress } from "@/components/dresses/DressTable";
import { api, apiRequest } from "@/lib/api";

interface DressListResponse {
  data: Dress[];
  total: number;
}

export default function Page() {
  const [rows, setRows] = useState<Dress[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");

    const timeout = setTimeout(() => {
      const query = search.trim();
      const endpoint = query
        ? `/dresses?search=${encodeURIComponent(query)}`
        : "/dresses";

      api<DressListResponse>(endpoint, { signal: controller.signal })
        .then((response) => {
          setRows(response.data);
          setTotal(response.total);
        })
        .catch((loadError) => {
          if (!controller.signal.aborted) {
            setError(
              loadError instanceof Error
                ? loadError.message
                : "Unable to load records",
            );
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 300);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [search]);

  async function handleDelete(id: string) {
    try {
      await apiRequest(`/dresses/${id}`, { method: "DELETE" });
      setRows((current) => current.filter((dress) => dress.id !== id));
      setTotal((current) => Math.max(0, current - 1));
      showToast("success", "Dress removed from catalogue.");
    } catch (cause) {
      showToast(
        "error",
        cause instanceof Error ? cause.message : "Unable to delete dress.",
      );
    }
  }

  const trimmedQuery = search.trim();

  return (
    <AppShell>
      {/* Floating Toast */}
      {toast && (
        <div
          role={toast.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`fixed top-5 right-5 z-50 flex items-center gap-3 rounded-xl border bg-white px-4 py-3 text-sm font-medium shadow-lg shadow-slate-900/10 ${
            toast.type === "success"
              ? "border-emerald-200 text-emerald-950"
              : "border-rose-200 text-rose-900"
          }`}
        >
          <span
            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
              toast.type === "success"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-rose-100 text-rose-700"
            }`}
          >
            {toast.type === "success" ? "✓" : "!"}
          </span>
          <span>{toast.text}</span>
        </div>
      )}

      <PageHeader
        eyebrow="Catalogue · Styles & Variants"
        title="Dresses"
        description="Manage dress codes, categories, sizes, colors, and pricing."
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
          <Shirt size={14} className="text-indigo-600" />
          {total.toLocaleString("en-IN")} {total === 1 ? "style" : "styles"}
        </div>
        <Link
          href="/dresses/new"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
        >
          <Plus size={16} />
          Add dress
        </Link>
      </PageHeader>

      {/* Compact Summary Strip */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Total Catalogue</span>
            <Package size={15} className="text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {total.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Loaded Rows</span>
            <Shirt size={15} className="text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {rows.length.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-500">
            <span>Filter Status</span>
            <Sparkles size={15} className="text-amber-600" />
          </div>
          <p className="mt-2 truncate text-sm font-semibold text-slate-900">
            {trimmedQuery ? `Search: "${trimmedQuery}"` : "All dresses"}
          </p>
        </div>
      </div>

      {/* Catalogue Table Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Dress Styles
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Search live by style name or dress code; click a row to inspect
              variants.
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
            <label htmlFor="dress-search" className="sr-only">
              Search dresses by name or dress code
            </label>
            <div className="relative min-w-[240px] flex-1 sm:w-72 sm:flex-none">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="dress-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by dress name or code..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear dress search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {loading && (
              <span
                role="status"
                className="inline-flex items-center gap-2 text-xs font-medium text-slate-500"
              >
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
                Searching…
              </span>
            )}
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="m-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <p className="font-semibold">Could not load dress catalogue</p>
            <p className="mt-0.5 text-amber-800">
              {error}. Please log in and verify that the backend API is running.
            </p>
          </div>
        ) : loading ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : rows.length ? (
          <DressTable dresses={rows} onDelete={handleDelete} />
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Shirt size={22} />
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">
              {trimmedQuery
                ? `No dresses found for "${trimmedQuery}"`
                : "No dresses yet"}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {trimmedQuery
                ? "Try clearing your search or searching by a different SKU or dress code."
                : "Add your first dress style to start managing sizes, colors, and pricing."}
            </p>
            <div className="mt-4 flex items-center gap-2.5">
              {trimmedQuery ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Clear search
                </button>
              ) : (
                <Link
                  href="/dresses/new"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  <Plus size={14} />
                  Add first dress
                </Link>
              )}
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
