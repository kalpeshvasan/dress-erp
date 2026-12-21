"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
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
        customer.email?.toLocaleLowerCase().includes(needle),
    );
  }, [customers, query]);
  const totalTransactions = customers.reduce(
    (total, customer) => total + customer.transactionHistory.length,
    0,
  );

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
  }

  async function saveCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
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
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save customer",
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <AppShell>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">ERP module</p>
          <h1 className="mt-1 text-3xl font-bold">
            Party / Customer Management
          </h1>
          <p className="mt-2 text-slate-500">
            Manage customer contact information and payment transaction history.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setForm(emptyForm());
              setShowForm(true);
            }}
            className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90"
          >
            Add Customer
          </button>
        )}
      </header>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      {showForm && (
        <section className="mb-7 rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-5">
            <h2 className="font-semibold">
              {editingId ? "Edit Customer" : "Add Customer"}
            </h2>
          </div>
          <form
            onSubmit={saveCustomer}
            className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4"
          >
            <label className="text-sm font-medium text-slate-700">
              Party / Customer Name
              <input
                required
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
                value={form.address}
                onChange={(event) =>
                  setForm({ ...form, address: event.target.value })
                }
                className={inputClass}
              />
            </label>
            <div className="flex items-center gap-3 sm:col-span-2 xl:col-span-4">
              <button
                disabled={saving}
                className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Save Changes"
                    : "Add Customer"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm());
                  setShowForm(false);
                }}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h2 className="font-semibold">Customers</h2>
            <p className="mt-1 text-sm text-slate-500">
              Select a customer to review their transaction history.
            </p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or contact"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Loading customers...
          </p>
        ) : filteredCustomers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Party / Customer</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3">Actions</th>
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
          <p className="p-8 text-center text-sm text-slate-500">
            {query
              ? "No customers match your search."
              : "No customers recorded yet."}
          </p>
        )}
      </section>
    </AppShell>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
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
  return (
    <>
      <tr className="hover:bg-slate-50">
        <td className="px-4 py-4 font-medium">{customer.name}</td>
        <td className="px-4 py-4">
          {customer.phone || "—"}
          {customer.email && (
            <p className="mt-1 text-xs text-slate-500">{customer.email}</p>
          )}
        </td>
        <td className="max-w-[240px] px-4 py-4">{customer.address || "—"}</td>
        <td className="px-4 py-4">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onToggle}
              className="font-medium text-brand hover:underline"
            >
              {expanded ? "Hide details" : "View history"}
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="font-medium text-slate-600 hover:underline"
            >
              Edit
            </button>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-slate-50">
          <td colSpan={4} className="p-5">
            <div>
              <h3 className="mb-3 font-semibold">Transaction History</h3>
              {customer.transactionHistory.length ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                  <table className="w-full min-w-[520px] text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2">Transaction ID</th>
                        <th className="px-3 py-2">Date</th>
                        <th className="px-3 py-2">Amount</th>
                        <th className="px-3 py-2">Method</th>
                        <th className="px-3 py-2">Reference</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customer.transactionHistory.map((payment) => (
                        <tr key={payment.id}>
                          <td className="px-3 py-2 font-mono">{payment.id}</td>
                          <td className="px-3 py-2">
                            {displayDate(payment.paymentDate)}
                          </td>
                          <td className="px-3 py-2">{money(payment.amount)}</td>
                          <td className="px-3 py-2">
                            {payment.paymentMethod.replaceAll("_", " ")}
                          </td>
                          <td className="px-3 py-2">
                            {payment.referenceNumber || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-slate-500">
                  No transactions recorded.
                </p>
              )}
            </div>
          </td>
        </tr>
      )}
    </>
  );
}
