"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import AppShell from "@/components/AppShell";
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
    await apiRequest(`/dresses/${id}`, { method: "DELETE" });
    setRows((current) => current.filter((dress) => dress.id !== id));
    setTotal((current) => Math.max(0, current - 1));
  }

  return (
    <AppShell>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
        <div>
          <p className="text-sm text-slate-500">ERP module</p>
          <h1 className="text-3xl font-bold mt-1">Dresses</h1>
          <p className="text-slate-500 mt-2">
            Manage dress codes, categories, sizes, colors and prices.
          </p>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-slate-500">{total} records</span>
          <Link
            href="/dresses/new"
            className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          >
            Add dress
          </Link>
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <label htmlFor="dress-search" className="sr-only">
          Search dresses by name or dress code
        </label>
        <div className="relative min-w-[260px] flex-1 sm:max-w-md">
          <Search
            size={18}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            id="dress-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by dress name or code"
            className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-10 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear dress search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X size={18} />
            </button>
          )}
        </div>
        {loading && (
          <span role="status" className="text-sm text-slate-500">
            Searching...
          </span>
        )}
      </div>
      <div className="bg-white border rounded-2xl overflow-hidden">
        <div className="p-5 border-b font-semibold">Recent records</div>
        {error ? (
          <p className="p-5 text-amber-700 text-sm">
            Could not load data: {error}. Please log in and ensure the backend
            is running.
          </p>
        ) : loading ? (
          <div className="p-10 text-center text-slate-500">
            Loading dresses...
          </div>
        ) : rows.length ? (
          <DressTable dresses={rows} onDelete={handleDelete} />
        ) : (
          <div className="p-10 text-center text-slate-500">
            {search.trim()
              ? `No dresses found for "${search.trim()}".`
              : "No dresses yet. Add your first dress to get started."}
          </div>
        )}
      </div>
    </AppShell>
  );
}
