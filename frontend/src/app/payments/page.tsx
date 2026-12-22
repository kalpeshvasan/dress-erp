"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  History,
  Plus,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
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
      ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
      : status === "OVERDUE"
        ? "bg-rose-50 text-rose-700 ring-rose-600/20"
        : status === "PARTIALLY_PAID"
          ? "bg-amber-50 text-amber-700 ring-amber-600/20"
          : "bg-slate-100 text-slate-700 ring-slate-600/15";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${color}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {statusLabel(status)}
    </span>
  );
}

function SummaryCard({
  label,
  value,
  hint,
  icon: Icon,
  tone,
  bar,
}: {
  label: string;
  value: string;
  hint: string;
  icon: typeof Wallet;
  tone: string;
  bar: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300">
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 ${bar} opacity-80`}
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </span>
        <span className={`rounded-xl p-2 ${tone}`}>
          <Icon size={16} />
        </span>
      </div>
      <p className="mt-3 truncate text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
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
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  const loadPayments = useCallback(async () => {
    setError("");
    try {
      const overview = await api<PaymentOverview>("/payments/overview");
      setData(overview);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to load payment records",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const totals = useMemo(() => {
    const receivablePending = data.toReceive.reduce(
      (sum, row) => sum + row.pendingAmount,
      0,
    );
    const payablePending = data.toGive.reduce(
      (sum, row) => sum + row.remainingAmount,
      0,
    );
    const receivedHistory = data.history
      .filter((row) => row.transactionType === "RECEIVED")
      .reduce((sum, row) => sum + row.amount, 0);
    const givenHistory = data.history
      .filter((row) => row.transactionType === "GIVEN")
      .reduce((sum, row) => sum + row.amount, 0);

    return {
      receivablePending,
      payablePending,
      receivedHistory,
      givenHistory,
    };
  }, [data]);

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
      showToast("Customer payment recorded.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to record payment",
      );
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
      showToast("Supplier payable added.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to create payable",
      );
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
      showToast("Supplier payment recorded.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to record payment",
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-normal text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10";
  const labelClass =
    "block text-xs font-semibold uppercase tracking-wider text-slate-500";
  const buttonClass =
    "inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60";

  const tabMeta = [
    {
      key: "receive" as const,
      label: "Payments to Receive",
      count: data.toReceive.length,
    },
    {
      key: "give" as const,
      label: "Payments to Give",
      count: data.toGive.length,
    },
    {
      key: "history" as const,
      label: "Payment History",
      count: data.history.length,
    },
  ];

  return (
    <AppShell>
      {/* Floating Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-medium text-emerald-950 shadow-lg shadow-slate-900/10"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
            ✓
          </span>
          <span>{toast}</span>
        </div>
      )}

      <PageHeader
        eyebrow="Finance · Receivables & Payables"
        title="Payments"
        description="Track money to receive, supplier payables, and every settled transaction."
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
          <Wallet size={14} className="text-indigo-600" />
          {data.history.length.toLocaleString("en-IN")} transactions
        </div>
      </PageHeader>

      {/* KPI Strip */}
      <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="To Receive"
          value={money(totals.receivablePending)}
          hint={`${data.toReceive.length} order balances`}
          icon={ArrowDownLeft}
          tone="text-emerald-700 bg-emerald-50"
          bar="bg-emerald-500"
        />
        <SummaryCard
          label="To Give"
          value={money(totals.payablePending)}
          hint={`${data.toGive.length} supplier payables`}
          icon={ArrowUpRight}
          tone="text-rose-700 bg-rose-50"
          bar="bg-rose-500"
        />
        <SummaryCard
          label="Total Received"
          value={money(totals.receivedHistory)}
          hint="Settled customer inflows"
          icon={CheckCircle2}
          tone="text-indigo-700 bg-indigo-50"
          bar="bg-indigo-500"
        />
        <SummaryCard
          label="Total Given"
          value={money(totals.givenHistory)}
          hint="Settled vendor outflows"
          icon={History}
          tone="text-amber-700 bg-amber-50"
          bar="bg-amber-500"
        />
      </section>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-sm">
        {tabMeta.map(({ key, label, count }) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === key
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {label}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                activeTab === key
                  ? "bg-white/15 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {count}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6">
          {[0, 1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-14 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      ) : activeTab === "receive" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Payments to Receive
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Customer balances are calculated from each order and its payment
              history.
            </p>
          </div>

          {data.toReceive.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Party Name</th>
                    <th className="px-4 py-3.5">Order ID</th>
                    <th className="px-4 py-3.5">Total Amount</th>
                    <th className="px-4 py-3.5">Received</th>
                    <th className="px-4 py-3.5">Pending</th>
                    <th className="px-4 py-3.5">Due Date</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.toReceive.map((row) => (
                    <tr
                      key={row.id}
                      className="transition-colors hover:bg-slate-50/90"
                    >
                      <td className="px-6 py-4 font-semibold text-slate-900">
                        {row.partyName}
                      </td>
                      <td className="px-4 py-4 font-mono text-xs text-slate-600">
                        {row.orderId}
                      </td>
                      <td className="px-4 py-4 text-slate-700">
                        {money(row.totalAmount)}
                      </td>
                      <td className="px-4 py-4 font-medium text-emerald-700">
                        {money(row.receivedAmount)}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            row.pendingAmount > 0
                              ? "bg-rose-50 text-rose-700 ring-rose-600/20"
                              : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                          }`}
                        >
                          {money(row.pendingAmount)}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {displayDate(row.dueDate)}
                      </td>
                      <td className="px-4 py-4">
                        <StatusBadge status={row.paymentStatus} />
                      </td>
                      <td className="px-6 py-4 text-right">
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
                            className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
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
            <p className="p-10 text-center text-sm text-slate-500">
              No customer orders to collect.
            </p>
          )}

          {selectedOrderId && (
            <form
              onSubmit={recordReceivedPayment}
              className="grid gap-4 border-t border-slate-200 bg-slate-50/90 p-6 sm:grid-cols-2 xl:grid-cols-3"
            >
              <div className="flex items-center justify-between sm:col-span-2 xl:col-span-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Record customer payment
                </h3>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId("")}
                  className="text-xs font-medium text-slate-500 hover:text-slate-900"
                >
                  Close
                </button>
              </div>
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
                    setReceivedForm({
                      ...receivedForm,
                      amount: event.target.value,
                    })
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
                    setReceivedForm({
                      ...receivedForm,
                      paidAt: event.target.value,
                    })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Payment Method
                <PaymentModeSelect
                  value={receivedForm.mode}
                  onChange={(mode) =>
                    setReceivedForm({ ...receivedForm, mode })
                  }
                  className={inputClass}
                />
              </label>
              <label className={labelClass}>
                Reference Number
                <input
                  placeholder="UTR / Cheque / Receipt #"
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
                  placeholder="Optional remark"
                  value={receivedForm.note}
                  onChange={(event) =>
                    setReceivedForm({
                      ...receivedForm,
                      note: event.target.value,
                    })
                  }
                  className={inputClass}
                />
              </label>
              <div className="flex items-center gap-3 pt-1 sm:col-span-2 xl:col-span-3">
                <button disabled={saving} className={buttonClass}>
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  )}
                  {saving ? "Saving..." : "Save payment"}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderId("")}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </section>
      ) : activeTab === "give" ? (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
              <span className="rounded-xl bg-white/10 p-2">
                <Plus size={17} />
              </span>
              <div>
                <h2 className="text-base font-semibold">Add Payment to Give</h2>
                <p className="text-xs text-slate-300">
                  Create a supplier or manufacturer payable to track its
                  balance.
                </p>
              </div>
            </div>
            <form
              onSubmit={createPayable}
              className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4"
            >
              <label className={labelClass}>
                Supplier Name *
                <input
                  required
                  placeholder="e.g. Surat Silk Mills"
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
                Description *
                <input
                  required
                  placeholder="Fabric challan / dyeing bill"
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
                Total Amount *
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
                Due Date *
                <input
                  required
                  type="date"
                  value={payableForm.dueDate}
                  onChange={(event) =>
                    setPayableForm({
                      ...payableForm,
                      dueDate: event.target.value,
                    })
                  }
                  className={inputClass}
                />
              </label>
              <div className="sm:col-span-2 xl:col-span-4">
                <button disabled={saving} className={buttonClass}>
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  )}
                  {saving ? "Saving..." : "Add payable"}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Payments to Give
              </h2>
            </div>
            {data.toGive.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3.5">Supplier Name</th>
                      <th className="px-4 py-3.5">Description</th>
                      <th className="px-4 py-3.5">Total Amount</th>
                      <th className="px-4 py-3.5">Paid</th>
                      <th className="px-4 py-3.5">Remaining</th>
                      <th className="px-4 py-3.5">Due Date</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.toGive.map((row) => (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-slate-50/90"
                      >
                        <td className="px-6 py-4 font-semibold text-slate-900">
                          {row.supplierName}
                        </td>
                        <td className="px-4 py-4 text-slate-700">
                          {row.description}
                        </td>
                        <td className="px-4 py-4 text-slate-700">
                          {money(row.totalAmount)}
                        </td>
                        <td className="px-4 py-4 font-medium text-emerald-700">
                          {money(row.paidAmount)}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                              row.remainingAmount > 0
                                ? "bg-rose-50 text-rose-700 ring-rose-600/20"
                                : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                            }`}
                          >
                            {money(row.remainingAmount)}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {displayDate(row.dueDate)}
                        </td>
                        <td className="px-4 py-4">
                          <StatusBadge status={row.paymentStatus} />
                        </td>
                        <td className="px-6 py-4 text-right">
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
                              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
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
              <p className="p-10 text-center text-sm text-slate-500">
                No supplier payments due.
              </p>
            )}

            {selectedPayableId && (
              <form
                onSubmit={recordPayablePayment}
                className="grid gap-4 border-t border-slate-200 bg-slate-50/90 p-6 sm:grid-cols-2 xl:grid-cols-3"
              >
                <div className="flex items-center justify-between sm:col-span-2 xl:col-span-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Record supplier payment
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedPayableId("")}
                    className="text-xs font-medium text-slate-500 hover:text-slate-900"
                  >
                    Close
                  </button>
                </div>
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
                    placeholder="UTR / Cheque / Receipt #"
                    value={givenForm.reference}
                    onChange={(event) =>
                      setGivenForm({
                        ...givenForm,
                        reference: event.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </label>
                <label className={labelClass}>
                  Notes
                  <input
                    placeholder="Optional remark"
                    value={givenForm.note}
                    onChange={(event) =>
                      setGivenForm({ ...givenForm, note: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <div className="flex items-center gap-3 pt-1 sm:col-span-2 xl:col-span-3">
                  <button disabled={saving} className={buttonClass}>
                    {saving && (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    )}
                    {saving ? "Saving..." : "Save payment"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPayableId("")}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="text-base font-semibold text-slate-900">
              Payment History
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Complete record of received and outgoing payment transactions.
            </p>
          </div>
          {data.history.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[950px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3.5">Transaction ID</th>
                    <th className="px-4 py-3.5">Party Name</th>
                    <th className="px-4 py-3.5">Type</th>
                    <th className="px-4 py-3.5">Amount</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-4 py-3.5">Reference</th>
                    <th className="px-6 py-3.5">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.history.map((row) => (
                    <tr
                      key={row.transactionId}
                      className="transition-colors hover:bg-slate-50/90"
                    >
                      <td className="max-w-[190px] truncate px-6 py-4 font-mono text-xs text-slate-600">
                        {row.transactionId}
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-900">
                        {row.partyName}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                            row.transactionType === "RECEIVED"
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                              : "bg-rose-50 text-rose-700 ring-rose-600/20"
                          }`}
                        >
                          {row.transactionType === "RECEIVED"
                            ? "Received"
                            : "Given"}
                        </span>
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-900">
                        {money(row.amount)}
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {displayDate(row.paymentDate)}
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {modeLabel[row.paymentMethod] ?? row.paymentMethod}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-slate-600">
                        {row.referenceNumber || "—"}
                      </td>
                      <td className="max-w-[220px] px-6 py-4 text-slate-600">
                        {row.notes || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="p-10 text-center text-sm text-slate-500">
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
