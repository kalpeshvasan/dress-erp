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

type CustomerTransaction = {
  id: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber?: string | null;
  notes?: string | null;
};

type Customer = {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  transactionHistory: CustomerTransaction[];
};

type CustomerForm = {
  name: string;
  phone: string;
  email: string;
  address: string;
};

const emptyForm = (): CustomerForm => ({
  name: "",
  phone: "",
  email: "",
  address: "",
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
    .join("") || "C";

const sumTransactions = (items: CustomerTransaction[]) =>
  items.reduce((acc, item) => acc + item.amount, 0);

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<CustomerForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  const loadCustomers = useCallback(async () => {
    setError("");
    try {
      setCustomers(await api<Customer[]>("/customers"));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load customers",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const filteredCustomers = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return customers.filter(
      (customer) =>
        !needle ||
        customer.name.toLocaleLowerCase().includes(needle) ||
        customer.phone?.toLocaleLowerCase().includes(needle) ||
        customer.email?.toLocaleLowerCase().includes(needle) ||
        customer.address?.toLocaleLowerCase().includes(needle),
    );
  }, [customers, query]);

  const stats = useMemo(() => {
    const totalTransactions = customers.reduce(
      (total, customer) => total + customer.transactionHistory.length,
      0,
    );
    const totalCollected = customers.reduce(
      (total, customer) => total + sumTransactions(customer.transactionHistory),
      0,
    );
    const activeAccounts = customers.filter(
      (customer) => customer.transactionHistory.length > 0,
    ).length;

    return {
      totalCustomers: customers.length,
      activeAccounts,
      totalTransactions,
      totalCollected,
    };
  }, [customers]);

  function openCreateForm() {
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
    setError("");
  }

  function editCustomer(customer: Customer) {
    setEditingId(customer.id);
    setShowForm(true);
    setForm({
      name: customer.name,
      phone: customer.phone ?? "",
      email: customer.email ?? "",
      address: customer.address ?? "",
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

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const wasEditing = Boolean(editingId);
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      address: form.address.trim() || undefined,
    };
    try {
      await apiRequest(editingId ? `/customers/${editingId}` : "/customers", {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      setForm(emptyForm());
      setEditingId(null);
      setShowForm(false);
      await loadCustomers();
      showToast(
        wasEditing
          ? "Customer details updated."
          : "New customer added to directory.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save customer",
      );
    } finally {
      setSaving(false);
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
            ERP Module · Parties &amp; Ledger
          </div>
          <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900">
            Party / Customer Management
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Manage boutique buyers, wholesale parties, contact details, and
            payment history.
          </p>
        </div>

        {!showForm && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
          >
            <span className="text-base leading-none">+</span>
            Add Customer
          </button>
        )}
      </header>

      {/* Summary KPIs */}
      <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Total Parties"
          value={String(stats.totalCustomers)}
          hint={`${stats.activeAccounts} with recorded payments`}
          accent="indigo"
        />
        <SummaryCard
          label="Total Collected"
          value={money(stats.totalCollected)}
          hint="Cumulative settled amount"
          accent="emerald"
        />
        <SummaryCard
          label="Transactions"
          value={String(stats.totalTransactions)}
          hint="Across all customer ledgers"
          accent="slate"
        />
        <SummaryCard
          label="Matching Results"
          value={String(filteredCustomers.length)}
          hint={query ? `Filtered by "${query}"` : "Showing full directory"}
          accent="amber"
        />
      </section>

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

      {/* Create / Edit Drawer-Style Card */}
      {showForm && (
        <section className="mb-7 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-lg shadow-slate-200/50">
          <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
            <div>
              <h2 className="text-base font-semibold">
                {editingId ? "Edit Customer Profile" : "Add New Customer"}
              </h2>
              <p className="text-xs text-slate-300">
                {editingId
                  ? "Update contact or billing address information."
                  : "Create a party record to track invoices and payments."}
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
            onSubmit={saveCustomer}
            className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            <label className="text-sm font-medium text-slate-700">
              Party / Customer Name <span className="text-rose-500">*</span>
              <input
                required
                placeholder="e.g. Meera Couture"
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
                placeholder="+91 98201 11223"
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
                placeholder="accounts@party.com"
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
                placeholder="Market, city, state"
                value={form.address}
                onChange={(event) =>
                  setForm({ ...form, address: event.target.value })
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
                    : "Save Customer"}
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
              Customer Directory
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              Expand any row to inspect payment settlements and reference IDs.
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
              placeholder="Search name, phone, email, city..."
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
        ) : filteredCustomers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Party / Customer</th>
                  <th className="px-4 py-3.5">Contact</th>
                  <th className="px-4 py-3.5">Address</th>
                  <th className="px-4 py-3.5">Ledger</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.map((customer) => (
                  <CustomerRows
                    key={customer.id}
                    customer={customer}
                    expanded={expandedId === customer.id}
                    onToggle={() =>
                      setExpandedId((current) =>
                        current === customer.id ? null : customer.id,
                      )
                    }
                    onEdit={() => editCustomer(customer)}
                  />
                ))}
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
                ? "No matching customers found"
                : "No customers recorded yet"}
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              {query
                ? "Try clearing your search filter or searching by phone or email."
                : "Add your first party or boutique buyer to start tracking orders and payments."}
            </p>
            {!query && !showForm && (
              <button
                type="button"
                onClick={openCreateForm}
                className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                + Add First Customer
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
  accent: "indigo" | "emerald" | "slate" | "amber";
}) {
  const accents = {
    indigo: "bg-indigo-50 text-indigo-700 border-indigo-100",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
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

function CustomerRows({
  customer,
  expanded,
  onToggle,
  onEdit,
}: {
  customer: Customer;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  const totalPaid = sumTransactions(customer.transactionHistory);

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
              {getInitials(customer.name)}
            </div>
            <div>
              <div className="font-semibold text-slate-900">
                {customer.name}
              </div>
              <div className="text-xs text-slate-400">
                {customer.transactionHistory.length}{" "}
                {customer.transactionHistory.length === 1
                  ? "payment"
                  : "payments"}
              </div>
            </div>
          </div>
        </td>

        <td className="px-4 py-4">
          <div className="font-medium text-slate-800">
            {customer.phone || "—"}
          </div>
          {customer.email && (
            <div className="mt-0.5 text-xs text-slate-500">
              {customer.email}
            </div>
          )}
        </td>

        <td className="max-w-[240px] px-4 py-4 text-slate-600">
          <span className="line-clamp-2">{customer.address || "—"}</span>
        </td>

        <td className="px-4 py-4">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${
              totalPaid > 0
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                : "bg-slate-100 text-slate-500"
            }`}
          >
            {money(totalPaid)}
          </span>
        </td>

        <td className="px-6 py-4 text-right">
          <div className="inline-flex items-center gap-2">
            <button
              type="button"
              onClick={onToggle}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              {expanded ? "Hide history" : "History"}
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50"
            >
              Edit
            </button>
          </div>
        </td>
      </tr>

      {expanded && (
        <tr className="bg-slate-50/80">
          <td colSpan={5} className="px-6 py-5">
            <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Transaction History — {customer.name}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Recorded settlements and reference numbers
                  </p>
                </div>
                <div className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white">
                  Total: {money(totalPaid)}
                </div>
              </div>

              {customer.transactionHistory.length ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                  <table className="w-full min-w-[560px] text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Transaction ID</th>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Amount</th>
                        <th className="px-4 py-2.5">Method</th>
                        <th className="px-4 py-2.5">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customer.transactionHistory.map((payment) => (
                        <tr key={payment.id} className="hover:bg-slate-50/60">
                          <td className="px-4 py-3 font-mono text-slate-600">
                            {payment.id}
                          </td>
                          <td className="px-4 py-3 text-slate-700">
                            {displayDate(payment.paymentDate)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-emerald-700">
                            {money(payment.amount)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              {payment.paymentMethod.replaceAll("_", " ")}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {payment.referenceNumber || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-sm text-slate-500">
                  No transactions recorded for this customer yet.
                </p>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
