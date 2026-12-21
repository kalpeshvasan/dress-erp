"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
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
};

const emptyForm = (): SupplierForm => ({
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

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const loadSuppliers = useCallback(async () => {
    setError("");
    try {
      setSuppliers(await api<Supplier[]>("/suppliers"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load suppliers");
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
        supplier.email?.toLocaleLowerCase().includes(needle),
    );
  }, [suppliers, query]);
  const totalPurchases = suppliers.reduce(
    (sum, supplier) => sum + supplier.totalPurchases,
    0,
  );
  const totalPending = suppliers.reduce(
    (sum, supplier) => sum + supplier.pendingPayments,
    0,
  );

  function prepareEdit(supplier: Supplier) {
    setEditingId(supplier.id);
    setForm({
      name: supplier.name,
      phone: supplier.phone ?? "",
      email: supplier.email ?? "",
      address: supplier.address ?? "",
    });
    setError("");
  }

  async function saveSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest(
        editingId ? `/suppliers/${editingId}` : "/suppliers",
        {
          method: editingId ? "PATCH" : "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            phone: form.phone.trim() || undefined,
            email: form.email.trim() || undefined,
            address: form.address.trim() || undefined,
          }),
        },
      );
      setForm(emptyForm());
      setEditingId(null);
      await loadSuppliers();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save supplier");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <AppShell>
      <header className="mb-7">
        <p className="text-sm text-slate-500">ERP module</p>
        <h1 className="mt-1 text-3xl font-bold">Supplier Management</h1>
        <p className="mt-2 text-slate-500">
          Manage suppliers, fabric purchases, vendor history and pending payments.
        </p>
      </header>

      {error && (
        <p role="alert" className="mb-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <SummaryCard label="Suppliers & Vendors" value={String(suppliers.length)} />
        <SummaryCard label="Recorded Purchase History" value={money(totalPurchases)} />
        <SummaryCard label="Pending Payments" value={money(totalPending)} />
      </div>

      <section className="mb-7 rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-semibold">
            {editingId ? "Edit Supplier" : "Add Supplier / Vendor"}
          </h2>
        </div>
        <form
          onSubmit={saveSupplier}
          className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4"
        >
          <label className="text-sm font-medium text-slate-700">
            Supplier / Manufacturer Name
            <input
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className={inputClass}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Contact Number
            <input
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              className={inputClass}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Email
            <input
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              className={inputClass}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Address
            <input
              value={form.address}
              onChange={(event) => setForm({ ...form, address: event.target.value })}
              className={inputClass}
            />
          </label>
          <div className="flex items-center gap-3 sm:col-span-2 xl:col-span-4">
            <button
              disabled={saving}
              className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Saving..." : editingId ? "Save Changes" : "Add Supplier"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(emptyForm());
                }}
                className="text-sm text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 p-5">
          <div>
            <h2 className="font-semibold">Suppliers, Fabric Suppliers & Vendors</h2>
            <p className="mt-1 text-sm text-slate-500">
              Purchase history is matched from inventory stock entries; balances come from supplier payables.
            </p>
          </div>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search supplier or contact"
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Loading suppliers...
          </p>
        ) : filteredSuppliers.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Supplier / Vendor</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3">Purchase History</th>
                  <th className="px-4 py-3">Pending Payments</th>
                  <th className="px-4 py-3">Actions</th>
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
                        setExpandedKey((current) => current === key ? null : key)
                      }
                      onEdit={() => prepareEdit(supplier)}
                    />
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-sm text-slate-500">
            {query ? "No suppliers match your search." : "No suppliers recorded yet."}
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

function SupplierRows({
  supplier,
  expanded,
  onToggle,
  onEdit,
}: {
  supplier: Supplier;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
}) {
  return (
    <>
      <tr className="hover:bg-slate-50">
        <td className="px-4 py-4 font-medium">
          {supplier.name}
          {!supplier.id && (
            <p className="mt-1 text-xs font-normal text-amber-700">
              Historical supplier — add contact details
            </p>
          )}
        </td>
        <td className="px-4 py-4">
          {supplier.phone || "—"}
          {supplier.email && (
            <p className="mt-1 text-xs text-slate-500">{supplier.email}</p>
          )}
        </td>
        <td className="max-w-[220px] px-4 py-4">{supplier.address || "—"}</td>
        <td className="px-4 py-4">
          {supplier.purchaseHistory.length} entries
          <p className="mt-1 text-xs text-slate-500">
            {money(supplier.totalPurchases)}
          </p>
        </td>
        <td className="px-4 py-4 font-semibold text-rose-700">
          {money(supplier.pendingPayments)}
        </td>
        <td className="px-4 py-4">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onToggle}
              className="font-medium text-brand hover:underline"
            >
              {expanded ? "Hide history" : "View history"}
            </button>
            <button
              type="button"
              onClick={onEdit}
              className="font-medium text-slate-600 hover:underline"
            >
              {supplier.id ? "Edit" : "Add details"}
            </button>
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-slate-50">
          <td colSpan={6} className="p-5">
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="mb-3 font-semibold">Purchase History</h3>
                {supplier.purchaseHistory.length ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[530px] text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Dress / Stock</th>
                          <th className="px-3 py-2">Quantity</th>
                          <th className="px-3 py-2">Unit Cost</th>
                          <th className="px-3 py-2">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {supplier.purchaseHistory.map((purchase) => (
                          <tr key={purchase.id}>
                            <td className="px-3 py-2">{displayDate(purchase.date)}</td>
                            <td className="px-3 py-2">
                              {purchase.dressName}
                              <span className="block text-slate-500">
                                {purchase.dressCode}
                              </span>
                            </td>
                            <td className="px-3 py-2">{purchase.quantity}</td>
                            <td className="px-3 py-2">
                              {purchase.unitCost === null ? "—" : money(purchase.unitCost)}
                            </td>
                            <td className="px-3 py-2">
                              {purchase.totalCost === null ? "—" : money(purchase.totalCost)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    No inventory purchases recorded for this supplier.
                  </p>
                )}
              </div>
              <div>
                <h3 className="mb-3 font-semibold">Pending Payments</h3>
                {supplier.payableHistory.length ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full min-w-[440px] text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-3 py-2">Description</th>
                          <th className="px-3 py-2">Total</th>
                          <th className="px-3 py-2">Paid</th>
                          <th className="px-3 py-2">Remaining</th>
                          <th className="px-3 py-2">Due Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {supplier.payableHistory.map((payable) => (
                          <tr key={payable.id}>
                            <td className="px-3 py-2">{payable.description}</td>
                            <td className="px-3 py-2">{money(payable.totalAmount)}</td>
                            <td className="px-3 py-2">{money(payable.paidAmount)}</td>
                            <td className="px-3 py-2">{money(payable.remainingAmount)}</td>
                            <td className="px-3 py-2">{displayDate(payable.dueDate)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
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
