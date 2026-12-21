"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, apiRequest } from "@/lib/api";

type PaymentMode = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
type Tab = "receive" | "give" | "history";

type Receivable = {
  id: string;
  partyName: string;
  orderId: string;
  totalAmount: number;
  receivedAmount: number;
  pendingAmount: number;
  dueDate?: string | null;
  paymentStatus: string;
};

type Payable = {
  id: string;
  supplierName: string;
  description: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate: string;
  paymentStatus: string;
};

type PaymentHistory = {
  transactionId: string;
  partyName: string;
  transactionType: "RECEIVED" | "GIVEN";
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber?: string | null;
  notes?: string | null;
};

type PaymentOverview = {
  toReceive: Receivable[];
  toGive: Payable[];
  history: PaymentHistory[];
};

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const moneyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const money = (value: number) => moneyFormat.format(value);

function displayDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ");
}

const modeLabel: Record<string, string> = {
  CASH: "Cash",
  UPI: "UPI",
  BANK_TRANSFER: "Bank Transfer",
  CHEQUE: "Cheque",
};

function StatusBadge({ status }: { status: string }) {
  const color =
    status === "PAID"
      ? "bg-emerald-50 text-emerald-700"
      : status === "OVERDUE"
        ? "bg-rose-50 text-rose-700"
        : status === "PARTIALLY_PAID"
          ? "bg-amber-50 text-amber-700"
          : "bg-slate-100 text-slate-700";
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${color}`}>
      {statusLabel(status)}
    </span>
  );
}

export default function Page() {
  const [activeTab, setActiveTab] = useState<Tab>("receive");
  const [data, setData] = useState<PaymentOverview>({
    toReceive: [],
    toGive: [],
    history: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState("");
  const [selectedPayableId, setSelectedPayableId] = useState("");
  const [receivedForm, setReceivedForm] = useState({
    amount: "",
    paidAt: today(),
    mode: "CASH" as PaymentMode,
    reference: "",
    note: "",
  });
  const [payableForm, setPayableForm] = useState({
    supplierName: "",
    description: "",
    totalAmount: "",
    dueDate: today(),
  });
  const [givenForm, setGivenForm] = useState({
    amount: "",
    paidAt: today(),
    mode: "CASH" as PaymentMode,
    reference: "",
    note: "",
  });

  const loadPayments = useCallback(async () => {
    setError("");
    try {
      const overview = await api<PaymentOverview>("/payments/overview");
      setData(overview);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load payment records",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  async function recordReceivedPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest("/payments", {
        method: "POST",
        body: JSON.stringify({
          orderId: selectedOrderId,
          amount: Number(receivedForm.amount),
          mode: receivedForm.mode,
          paidAt: new Date(`${receivedForm.paidAt}T00:00:00`).toISOString(),
          reference: receivedForm.reference || undefined,
          note: receivedForm.note || undefined,
        }),
      });
      setSelectedOrderId("");
      setReceivedForm({
        amount: "",
        paidAt: today(),
        mode: "CASH",
        reference: "",
        note: "",
      });
      await loadPayments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record payment");
    } finally {
      setSaving(false);
    }
  }

  async function createPayable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest("/payments/payables", {
        method: "POST",
        body: JSON.stringify({
          ...payableForm,
          supplierName: payableForm.supplierName.trim(),
          description: payableForm.description.trim(),
          totalAmount: Number(payableForm.totalAmount),
          dueDate: new Date(`${payableForm.dueDate}T00:00:00`).toISOString(),
        }),
      });
      setPayableForm({
        supplierName: "",
        description: "",
        totalAmount: "",
        dueDate: today(),
      });
      await loadPayments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create payable");
    } finally {
      setSaving(false);
    }
  }

  async function recordPayablePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest(`/payments/payables/${selectedPayableId}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(givenForm.amount),
          mode: givenForm.mode,
          paidAt: new Date(`${givenForm.paidAt}T00:00:00`).toISOString(),
          reference: givenForm.reference || undefined,
          note: givenForm.note || undefined,
        }),
      });
      setSelectedPayableId("");
      setGivenForm({
        amount: "",
        paidAt: today(),
        mode: "CASH",
        reference: "",
        note: "",
      });
      await loadPayments();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record payment");
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
  const labelClass = "block text-sm font-medium text-slate-700";
  const buttonClass =
    "rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <AppShell>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">ERP module</p>
          <h1 className="mt-1 text-3xl font-bold">Payments</h1>
          <p className="mt-2 text-slate-500">
            Track money to receive, supplier payments and every transaction.
          </p>
        </div>
        <span className="text-sm text-slate-500">
          {data.history.length} transactions
        </span>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200">
        {(
          [
            ["receive", "Payments to Receive"],
            ["give", "Payments to Give"],
            ["history", "Payment History"],
          ] as const
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`border-b-2 px-4 py-3 text-sm font-semibold ${
              activeTab === tab
                ? "border-brand text-brand"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading payments...
        </div>
      ) : activeTab === "receive" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="font-semibold">Payments to Receive</h2>
            <p className="mt-1 text-sm text-slate-500">
              Customer balances are calculated from each order and its payment history.
            </p>
          </div>
          {data.toReceive.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Party Name</th>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Total Amount</th>
                    <th className="px-4 py-3">Received</th>
                    <th className="px-4 py-3">Pending</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Payment Status</th>
                    <th className="px-4 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.toReceive.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-4 font-medium">{row.partyName}</td>
                      <td className="px-4 py-4">{row.orderId}</td>
                      <td className="px-4 py-4">{money(row.totalAmount)}</td>
                      <td className="px-4 py-4">{money(row.receivedAmount)}</td>
                      <td className="px-4 py-4 font-semibold">
                        {money(row.pendingAmount)}
                      </td>
                      <td className="px-4 py-4">{displayDate(row.dueDate)}</td>
                      <td className="px-4 py-4">
                        <StatusBadge status={row.paymentStatus} />
                      </td>
                      <td className="px-4 py-4">
                        {row.pendingAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedOrderId(row.id);
                              setReceivedForm((current) => ({
                                ...current,
                                amount: String(row.pendingAmount),
                              }));
                            }}
                            className="text-sm font-semibold text-brand hover:underline"
                          >
                            Record payment
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-8 text-center text-sm text-slate-500">
              No customer orders to collect.
            </p>
          )}

          {selectedOrderId && (
            <form
              onSubmit={recordReceivedPayment}
              className="grid gap-4 border-t border-slate-200 bg-slate-50 p-5 sm:grid-cols-2 xl:grid-cols-3"
            >
              <h3 className="font-semibold sm:col-span-2 xl:col-span-3">
                Record customer payment
              </h3>
              <label className={labelClass}>
                Order
                <select
                  required
                  value={selectedOrderId}
                  onChange={(event) => setSelectedOrderId(event.target.value)}
                  className={inputClass}
                >
                  {data.toReceive
                    .filter((row) => row.pendingAmount > 0)
                    .map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.orderId} · {row.partyName} · Pending{" "}
                        {money(row.pendingAmount)}
                      </option>
                    ))}
                </select>
              </label>
              <label className={labelClass}>
                Amount
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={receivedForm.amount}
                  onChange={(event) =>
                    setReceivedForm({ ...receivedForm, amount: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Payment Date
                <input
                  required
                  type="date"
                  value={receivedForm.paidAt}
                  onChange={(event) =>
                    setReceivedForm({ ...receivedForm, paidAt: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Payment Method
                <PaymentModeSelect
                  value={receivedForm.mode}
                  onChange={(mode) => setReceivedForm({ ...receivedForm, mode })}
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Reference Number
                <input
                  value={receivedForm.reference}
                  onChange={(event) =>
                    setReceivedForm({
                      ...receivedForm,
                      reference: event.target.value,
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Notes
                <input
                  value={receivedForm.note}
                  onChange={(event) =>
                    setReceivedForm({ ...receivedForm, note: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <div className="flex items-center gap-3 sm:col-span-2 xl:col-span-3">
                <button disabled={saving} className={buttonClass}>
                  {saving ? "Saving..." : "Save payment"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId("")}
                  className="text-sm font-medium text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      ) : activeTab === "give" ? (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 p-5">
              <h2 className="font-semibold">Add Payment to Give</h2>
              <p className="mt-1 text-sm text-slate-500">
                Create a supplier or manufacturer payable to track its balance.
              </p>
            </div>
            <form
              onSubmit={createPayable}
              className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4"
            >
              <label className={labelClass}>
                Supplier Name
                <input
                  required
                  value={payableForm.supplierName}
                  onChange={(event) =>
                    setPayableForm({
                      ...payableForm,
                      supplierName: event.target.value,
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Description
                <input
                  required
                  value={payableForm.description}
                  onChange={(event) =>
                    setPayableForm({
                      ...payableForm,
                      description: event.target.value,
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Total Amount
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={payableForm.totalAmount}
                  onChange={(event) =>
                    setPayableForm({
                      ...payableForm,
                      totalAmount: event.target.value,
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Due Date
                <input
                  required
                  type="date"
                  value={payableForm.dueDate}
                  onChange={(event) =>
                    setPayableForm({ ...payableForm, dueDate: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <div className="sm:col-span-2 xl:col-span-4">
                <button disabled={saving} className={buttonClass}>
                  {saving ? "Saving..." : "Add payable"}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-200 p-5">
              <h2 className="font-semibold">Payments to Give</h2>
            </div>
            {data.toGive.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Supplier Name</th>
                      <th className="px-4 py-3">Description</th>
                      <th className="px-4 py-3">Total Amount</th>
                      <th className="px-4 py-3">Paid</th>
                      <th className="px-4 py-3">Remaining</th>
                      <th className="px-4 py-3">Due Date</th>
                      <th className="px-4 py-3">Payment Status</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.toGive.map((row) => (
                      <tr key={row.id}>
                        <td className="px-4 py-4 font-medium">{row.supplierName}</td>
                        <td className="px-4 py-4">{row.description}</td>
                        <td className="px-4 py-4">{money(row.totalAmount)}</td>
                        <td className="px-4 py-4">{money(row.paidAmount)}</td>
                        <td className="px-4 py-4 font-semibold">
                          {money(row.remainingAmount)}
                        </td>
                        <td className="px-4 py-4">{displayDate(row.dueDate)}</td>
                        <td className="px-4 py-4">
                          <StatusBadge status={row.paymentStatus} />
                        </td>
                        <td className="px-4 py-4">
                          {row.remainingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedPayableId(row.id);
                                setGivenForm((current) => ({
                                  ...current,
                                  amount: String(row.remainingAmount),
                                }));
                              }}
                              className="text-sm font-semibold text-brand hover:underline"
                            >
                              Record payment
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-8 text-center text-sm text-slate-500">
                No supplier payments due.
              </p>
            )}

            {selectedPayableId && (
              <form
                onSubmit={recordPayablePayment}
                className="grid gap-4 border-t border-slate-200 bg-slate-50 p-5 sm:grid-cols-2 xl:grid-cols-3"
              >
                <h3 className="font-semibold sm:col-span-2 xl:col-span-3">
                  Record supplier payment
                </h3>
                <label className={labelClass}>
                  Amount
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={givenForm.amount}
                    onChange={(event) =>
                      setGivenForm({ ...givenForm, amount: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Payment Date
                  <input
                    required
                    type="date"
                    value={givenForm.paidAt}
                    onChange={(event) =>
                      setGivenForm({ ...givenForm, paidAt: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Payment Method
                  <PaymentModeSelect
                    value={givenForm.mode}
                    onChange={(mode) => setGivenForm({ ...givenForm, mode })}
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Reference Number
                  <input
                    value={givenForm.reference}
                    onChange={(event) =>
                      setGivenForm({ ...givenForm, reference: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Notes
                  <input
                    value={givenForm.note}
                    onChange={(event) =>
                      setGivenForm({ ...givenForm, note: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <div className="flex items-center gap-3 sm:col-span-2 xl:col-span-3">
                  <button disabled={saving} className={buttonClass}>
                    {saving ? "Saving..." : "Save payment"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPayableId("")}
                    className="text-sm font-medium text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 p-5">
            <h2 className="font-semibold">Payment History</h2>
            <p className="mt-1 text-sm text-slate-500">
              Complete record of received and outgoing payment transactions.
            </p>
          </div>
          {data.history.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Transaction ID</th>
                    <th className="px-4 py-3">Party Name</th>
                    <th className="px-4 py-3">Transaction Type</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Payment Date</th>
                    <th className="px-4 py-3">Payment Method</th>
                    <th className="px-4 py-3">Reference Number</th>
                    <th className="px-4 py-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.history.map((row) => (
                    <tr key={row.transactionId}>
                      <td className="max-w-[190px] truncate px-4 py-4 font-mono text-xs">
                        {row.transactionId}
                      </td>
                      <td className="px-4 py-4 font-medium">{row.partyName}</td>
                      <td className="px-4 py-4">
                        {row.transactionType === "RECEIVED" ? "Received" : "Given"}
                      </td>
                      <td className="px-4 py-4">{money(row.amount)}</td>
                      <td className="px-4 py-4">{displayDate(row.paymentDate)}</td>
                      <td className="px-4 py-4">
                        {modeLabel[row.paymentMethod] ?? row.paymentMethod}
                      </td>
                      <td className="px-4 py-4">{row.referenceNumber || "—"}</td>
                      <td className="max-w-[220px] px-4 py-4">
                        {row.notes || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-8 text-center text-sm text-slate-500">
              No payment transactions recorded yet.
            </p>
          )}
        </section>
      )}
    </AppShell>
  );
}

function PaymentModeSelect({
  value,
  onChange,
  className,
}: {
  value: PaymentMode;
  onChange: (mode: PaymentMode) => void;
  className: string;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value as PaymentMode)}
      className={className}
    >
      <option value="CASH">Cash</option>
      <option value="UPI">UPI</option>
      <option value="BANK_TRANSFER">Bank Transfer</option>
      <option value="CHEQUE">Cheque</option>
    </select>
  );
}
