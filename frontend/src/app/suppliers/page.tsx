"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import AppShell from "@/components/AppShell";
import { api, apiRequest } from "@/lib/api";

type Purchase = {
  id: string;
  date: string;
  dressCode: string;
  dressName: string;
  quantity: number;
  unitCost: number | null;
  totalCost: number | null;
};

type Payable = {
  id: string;
  description: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate: string;
};

type Supplier = {
  id: string | null;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  gstNo?: string | null;
  bankAccountHolder?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankIfscCode?: string | null;
  bankBranch?: string | null;
  purchaseHistory: Purchase[];
  payableHistory: Payable[];
  totalPurchases: number;
  pendingPayments: number;
};

type SupplierForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
  gstNo: string;
  bankAccountHolder: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfscCode: string;
  bankBranch: string;
};

const emptyForm = (): SupplierForm => ({
  name: "",
  phone: "",
  email: "",
  address: "",
  gstNo: "",
  bankAccountHolder: "",
  bankName: "",
  bankAccountNumber: "",
  bankIfscCode: "",
  bankBranch: "",
});

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const money = (value: number) => currency.format(value);

const displayDate = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

const getInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("") || "S";

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const loadSuppliers = useCallback(async () => {
    setError("");
    try {
      setSuppliers(await api<Supplier[]>("/suppliers"));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load suppliers",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  const filteredSuppliers = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return suppliers.filter(
      (supplier) =>
        !needle ||
        supplier.name.toLocaleLowerCase().includes(needle) ||
        supplier.phone?.toLocaleLowerCase().includes(needle) ||
        supplier.email?.toLocaleLowerCase().includes(needle) ||
        supplier.address?.toLocaleLowerCase().includes(needle) ||
        supplier.gstNo?.toLocaleLowerCase().includes(needle) ||
        supplier.bankAccountHolder?.toLocaleLowerCase().includes(needle) ||
        supplier.bankName?.toLocaleLowerCase().includes(needle) ||
        supplier.bankAccountNumber?.toLocaleLowerCase().includes(needle) ||
        supplier.bankIfscCode?.toLocaleLowerCase().includes(needle) ||
        supplier.bankBranch?.toLocaleLowerCase().includes(needle),
    );
  }, [suppliers, query]);

  const stats = useMemo(() => {
    const totalPurchases = suppliers.reduce(
      (sum, supplier) => sum + supplier.totalPurchases,
      0,
    );
    const totalPending = suppliers.reduce(
      (sum, supplier) => sum + supplier.pendingPayments,
      0,
    );
    const historicalCount = suppliers.filter((s) => !s.id).length;

    return {
      totalSuppliers: suppliers.length,
      totalPurchases,
      totalPending,
      historicalCount,
    };
  }, [suppliers]);

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
    setError("");
  }

  function prepareEdit(supplier: Supplier) {
    setEditingId(supplier.id);
    setShowForm(true);
    setForm({
      name: supplier.name,
      phone: supplier.phone ?? "",
      email: supplier.email ?? "",
      address: supplier.address ?? "",
      gstNo: supplier.gstNo ?? "",
      bankAccountHolder: supplier.bankAccountHolder ?? "",
      bankName: supplier.bankName ?? "",
      bankAccountNumber: supplier.bankAccountNumber ?? "",
      bankIfscCode: supplier.bankIfscCode ?? "",
      bankBranch: supplier.bankBranch ?? "",
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelForm() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(false);
    setError("");
  }

  async function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const wasEditing = Boolean(editingId);
    try {
      await apiRequest(editingId ? `/suppliers/${editingId}` : "/suppliers", {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          address: form.address.trim() || undefined,
          gstNo: form.gstNo.trim(),
          bankAccountHolder: form.bankAccountHolder.trim(),
          bankName: form.bankName.trim(),
          bankAccountNumber: form.bankAccountNumber.trim(),
          bankIfscCode: form.bankIfscCode.trim(),
          bankBranch: form.bankBranch.trim(),
        }),
      });
      setForm(emptyForm());
      setEditingId(null);
      setShowForm(false);
      await loadSuppliers();
      showToast(
        wasEditing
          ? "Supplier details updated."
          : "New supplier added to directory.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save supplier",
      );
    } finally {
      setSaving(false);
    }
  }

  async function deleteSupplier(supplier: Supplier) {
    if (!supplier.id) return;

    const confirmed = window.confirm(
      `Delete ${supplier.name}'s supplier profile? Purchase and payment history will be retained and may still appear as a historical supplier.`,
    );
    if (!confirmed) return;

    setDeletingId(supplier.id);
    setError("");
    try {
      await apiRequest(`/suppliers/${supplier.id}`, { method: "DELETE" });
      if (editingId === supplier.id) {
        setEditingId(null);
        setForm(emptyForm());
        setShowForm(false);
      }
      if (expandedKey === supplier.id) setExpandedKey(null);
      await loadSuppliers();
      showToast(
        `${supplier.name} profile deleted. Purchase and payment history was retained.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to delete supplier",
      );
    } finally {
      setDeletingId(null);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10";

  return (
    <AppShell>
      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-emerald-950 shadow-lg shadow-slate-900/10"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
            ✓
          </span>
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/70 px-3 py-1 text-xs font-medium text-indigo-700">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            ERP Module · Procurement &amp; Payables
          </div>
          <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900">
            Supplier Management
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Manage fabric mills, vendors, purchase history, and pending
            payables.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
          >
            <span className="text-base leading-none">+</span>
            Add Supplier
          </button>
        )}
      </header>

      {/* Summary KPIs */}
      {/* <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Suppliers & Vendors"
          value={String(stats.totalSuppliers)}
          hint={
            stats.historicalCount
              ? `${stats.historicalCount} historical records need details`
              : "All vendors onboarded"
          }
          accent="indigo"
        />
        <SummaryCard
          label="Recorded Purchases"
          value={money(stats.totalPurchases)}
          hint="Matched from inventory stock"
          accent="emerald"
        />
        <SummaryCard
          label="Pending Payments"
          value={money(stats.totalPending)}
          hint="Outstanding supplier dues"
          accent="rose"
        />
        <SummaryCard
          label="Matching Results"
          value={String(filteredSuppliers.length)}
          hint={query ? `Filtered by "${query}"` : "Showing full directory"}
          accent="slate"
        />
      </section> */}

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="mb-6 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <span className="font-bold">!</span>
          <span>{error}</span>
        </div>
      )}

      {/* Create / Edit Card */}
      {showForm && (
        <section className="mb-7 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-lg shadow-slate-200/50">
          <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
            <div>
              <h2 className="text-base font-semibold">
                {editingId ? "Edit Supplier Profile" : "Add Supplier / Vendor"}
              </h2>
              <p className="text-xs text-slate-300">
                {editingId
                  ? "Update vendor contact details or mill address."
                  : "Register a fabric mill, manufacturer, or trims vendor."}
              </p>
            </div>
            <button
              type="button"
              onClick={cancelForm}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              Close
            </button>
          </div>

          <form
            onSubmit={saveSupplier}
            className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            <label className="text-sm font-medium text-slate-700">
              Supplier / Manufacturer Name{" "}
              <span className="text-rose-500">*</span>
              <input
                required
                placeholder="e.g. Surat Silk Mills"
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Contact Number
              <input
                placeholder="+91 98250 44110"
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Email
              <input
                type="email"
                placeholder="billing@supplier.com"
                value={form.email}
                onChange={(event) =>
                  setForm({ ...form, email: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Address
              <input
                placeholder="GIDC, city, state"
                value={form.address}
                onChange={(event) =>
                  setForm({ ...form, address: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              GST Number
              <input
                placeholder="e.g. 24ABCDE1234F1Z5"
                value={form.gstNo}
                onChange={(event) =>
                  setForm({ ...form, gstNo: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Account Holder Name
              <input
                value={form.bankAccountHolder}
                onChange={(event) =>
                  setForm({ ...form, bankAccountHolder: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Bank Name
              <input
                value={form.bankName}
                onChange={(event) =>
                  setForm({ ...form, bankName: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Account Number
              <input
                inputMode="numeric"
                value={form.bankAccountNumber}
                onChange={(event) =>
                  setForm({ ...form, bankAccountNumber: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              IFSC Code
              <input
                value={form.bankIfscCode}
                onChange={(event) =>
                  setForm({ ...form, bankIfscCode: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <label className="text-sm font-medium text-slate-700">
              Branch
              <input
                value={form.bankBranch}
                onChange={(event) =>
                  setForm({ ...form, bankBranch: event.target.value })
                }
                className={inputClass}
              />
            </label>

            <div className="flex flex-wrap items-center gap-3 pt-2 sm:col-span-2 xl:col-span-4">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
              >
                {saving && (
                  <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                )}
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Save Supplier"}
              </button>
              <button
                type="button"
                onClick={cancelForm}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Directory Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-6 py-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Suppliers, Fabric Mills &amp; Vendors
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Purchases match inventory stock entries; balances reflect supplier
              payables.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              viewBox="0 0 20 20"
              fill="currentColor"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                clipRule="evenodd"
              />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search supplier, phone, email..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2, 3].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-slate-100"
              />
            ))}
          </div>
        ) : filteredSuppliers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Supplier / Vendor</th>
                  <th className="px-4 py-3.5">Contact</th>
                  <th className="px-4 py-3.5">Address</th>
                  <th className="px-4 py-3.5">Purchase History</th>
                  <th className="px-4 py-3.5">Pending Dues</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSuppliers.map((supplier) => {
                  const key = supplier.id ?? `unregistered-${supplier.name}`;
                  return (
                    <SupplierRows
                      key={key}
                      supplier={supplier}
                      expanded={expandedKey === key}
                      onToggle={() =>
                        setExpandedKey((current) =>
                          current === key ? null : key,
                        )
                      }
                      onEdit={() => prepareEdit(supplier)}
                      onDelete={() => void deleteSupplier(supplier)}
                      deleting={Boolean(
                        supplier.id && deletingId === supplier.id,
                      )}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-lg font-semibold text-slate-500">
              {query ? "?" : "0"}
            </div>
            <p className="mt-3 text-sm font-medium text-slate-900">
              {query
                ? "No matching suppliers found"
                : "No suppliers recorded yet"}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {query
                ? "Try clearing your search filter or searching by contact info."
                : "Add your first fabric supplier or vendor to track stock and dues."}
            </p>
            {!query && !showForm && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                + Add First Supplier
              </button>
            )}
          </div>
        )}
      </section>
    </AppShell>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent: "indigo" | "emerald" | "rose" | "slate";
}) {
  const accents = {
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-100",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    rose: "bg-rose-50 text-rose-700 border-rose-100",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
  };

  return (
    <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:border-slate-300">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
          {label}
        </p>
        <span
          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${accents[accent]}`}
        >
          Live
        </span>
      </div>
      <p className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function SupplierRows({
  supplier,
  expanded,
  onToggle,
  onEdit,
  onDelete,
  deleting,
}: {
  supplier: Supplier;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
  deleting: boolean;
}) {
  const supplierDetails = [
    ["GST Number", supplier.gstNo],
    ["Account Holder", supplier.bankAccountHolder],
    ["Bank Name", supplier.bankName],
    ["Account Number", supplier.bankAccountNumber],
    ["IFSC Code", supplier.bankIfscCode],
    ["Branch", supplier.bankBranch],
  ];

  return (
    <>
      <tr
        className={`transition-colors ${
          expanded ? "bg-indigo-50/30" : "hover:bg-slate-50/90"
        }`}
      >
        <td className="px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-semibold text-white">
              {getInitials(supplier.name)}
            </div>
            <div>
              <div className="font-semibold text-slate-900">
                {supplier.name}
              </div>
              {!supplier.id ? (
                <span className="mt-1 inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-600/20">
                  Historical — add contact
                </span>
              ) : (
                <div className="text-xs text-slate-400">
                  {supplier.payableHistory.length}{" "}
                  {supplier.payableHistory.length === 1
                    ? "payable"
                    : "payables"}
                </div>
              )}
            </div>
          </div>
        </td>

        <td className="px-4 py-4">
          <div className="font-medium text-slate-800">
            {supplier.phone || "—"}
          </div>
          {supplier.email && (
            <div className="mt-0.5 text-xs text-slate-500">
              {supplier.email}
            </div>
          )}
        </td>

        <td className="max-w-[220px] px-4 py-4 text-slate-600">
          <span className="line-clamp-2">{supplier.address || "—"}</span>
        </td>

        <td className="px-4 py-4">
          <div className="font-semibold text-slate-900">
            {money(supplier.totalPurchases)}
          </div>
          <div className="text-xs text-slate-500">
            {supplier.purchaseHistory.length}{" "}
            {supplier.purchaseHistory.length === 1 ? "entry" : "entries"}
          </div>
        </td>

        <td className="px-4 py-4">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
              supplier.pendingPayments > 0
                ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20"
                : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
            }`}
          >
            {money(supplier.pendingPayments)}
          </span>
        </td>

        <td className="px-6 py-4 text-right">
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              aria-expanded={expanded}
              onClick={onToggle}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              {expanded ? "Collapse details" : "Expand details"}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={onEdit}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
            >
              {supplier.id ? "Edit" : "Add details"}
            </button>
            {supplier.id && (
              <button
                type="button"
                disabled={deleting}
                onClick={onDelete}
                className="rounded-lg px-3 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            )}
          </div>
        </td>
      </tr>

      {expanded && (
        <tr className="bg-slate-50/80">
          <td colSpan={6} className="px-6 py-5">
            <div className="grid gap-5 lg:grid-cols-2">
              <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm lg:col-span-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  GST &amp; Bank Details
                </h3>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {supplierDetails.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-medium text-slate-500">
                        {label}
                      </dt>
                      <dd className="mt-1 break-words text-sm text-slate-900">
                        {value || "—"}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>

              {/* Purchase History */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Purchase History
                    </h3>
                    <p className="text-xs text-slate-500">
                      Stock entries linked to {supplier.name}
                    </p>
                  </div>
                  <span className="rounded-xl bg-slate-900 px-3 py-1 text-xs font-semibold text-white">
                    {money(supplier.totalPurchases)}
                  </span>
                </div>

                {supplier.purchaseHistory.length ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-3.5 py-2.5">Date</th>
                          <th className="px-3.5 py-2.5">Dress / Stock</th>
                          <th className="px-3.5 py-2.5">Qty</th>
                          <th className="px-3.5 py-2.5">Unit Cost</th>
                          <th className="px-3.5 py-2.5">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {supplier.purchaseHistory.map((purchase) => (
                          <tr
                            key={purchase.id}
                            className="hover:bg-slate-50/60"
                          >
                            <td className="px-3.5 py-2.5 text-slate-600">
                              {displayDate(purchase.date)}
                            </td>
                            <td className="px-3.5 py-2.5">
                              <div className="font-medium text-slate-900">
                                {purchase.dressName}
                              </div>
                              <div className="font-mono text-[11px] text-slate-400">
                                {purchase.dressCode}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 font-medium text-slate-700">
                              {purchase.quantity}
                            </td>
                            <td className="px-3.5 py-2.5 text-slate-600">
                              {purchase.unitCost === null
                                ? "—"
                                : money(purchase.unitCost)}
                            </td>
                            <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                              {purchase.totalCost === null
                                ? "—"
                                : money(purchase.totalCost)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                    No inventory purchases recorded for this supplier.
                  </p>
                )}
              </div>

              {/* Pending Payments */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Payables &amp; Dues
                    </h3>
                    <p className="text-xs text-slate-500">
                      Settlements and due dates
                    </p>
                  </div>
                  <span className="rounded-xl bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20">
                    Due: {money(supplier.pendingPayments)}
                  </span>
                </div>

                {supplier.payableHistory.length ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                    <table className="w-full min-w-[460px] text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-3.5 py-2.5">Description</th>
                          <th className="px-3.5 py-2.5">Total</th>
                          <th className="px-3.5 py-2.5">Paid</th>
                          <th className="px-3.5 py-2.5">Remaining</th>
                          <th className="px-3.5 py-2.5">Due Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {supplier.payableHistory.map((payable) => (
                          <tr key={payable.id} className="hover:bg-slate-50/60">
                            <td className="px-3.5 py-2.5 font-medium text-slate-800">
                              {payable.description}
                            </td>
                            <td className="px-3.5 py-2.5 text-slate-700">
                              {money(payable.totalAmount)}
                            </td>
                            <td className="px-3.5 py-2.5 text-emerald-700">
                              {money(payable.paidAmount)}
                            </td>
                            <td className="px-3.5 py-2.5 font-semibold text-rose-700">
                              {money(payable.remainingAmount)}
                            </td>
                            <td className="px-3.5 py-2.5 text-slate-600">
                              {displayDate(payable.dueDate)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                    No supplier payables recorded.
                  </p>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
