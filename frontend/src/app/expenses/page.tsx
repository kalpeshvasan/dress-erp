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
  BarChart3,
  Calendar,
  ExternalLink,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { api, apiRequest } from "@/lib/api";

type PaymentMode = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";

type Expense = {
  id: string;
  title?: string | null;
  category: string;
  description?: string | null;
  amount: number | string;
  expenseDate: string;
  paymentMethod?: string | null;
  paidTo?: string | null;
  receiptUrl?: string | null;
};

type ExpenseForm = {
  title: string;
  category: string;
  amount: string;
  expenseDate: string;
  paymentMethod: PaymentMode;
  paidTo: string;
  description: string;
};

const categories = [
  "Employee Salary",
  "Dress Manufacturing",
  "Fabric Purchase",
  "Shop Rent",
  "Electricity",
  "Water",
  "Transportation",
  "Packaging",
  "Maintenance",
  "Marketing",
  "Miscellaneous",
];

const chartColors = [
  "#4f46e5",
  "#0d9488",
  "#f59e0b",
  "#e11d48",
  "#0284c7",
  "#7c3aed",
  "#65a30d",
  "#ea580c",
  "#0891b2",
  "#c026d3",
  "#64748b",
];

const localDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const today = () => localDate(new Date());

const moneyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const amount = (value: number | string) => Number(value) || 0;
const money = (value: number) => moneyFormat.format(value);

function ExpenseFormInput({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
      {label}
      {children}
    </label>
  );
}

function KpiCard({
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
  const [rows, setRows] = useState<Expense[]>([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [receipt, setReceipt] = useState<File | null>(null);
  const [reportMonth, setReportMonth] = useState(today().slice(0, 7));
  const [customCategory, setCustomCategory] = useState("");
  const [form, setForm] = useState<ExpenseForm>({
    title: "",
    category: categories[0],
    amount: "",
    expenseDate: today(),
    paymentMethod: "CASH",
    paidTo: "",
    description: "",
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

  const loadExpenses = useCallback(async () => {
    setError("");
    try {
      setRows(await api<Expense[]>("/expenses"));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load expenses",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const report = useMemo(() => {
    const year = Number(reportMonth.slice(0, 4));
    const monthlyRows = rows.filter((expense) =>
      expense.expenseDate.startsWith(reportMonth),
    );
    const yearRows = rows.filter((expense) =>
      expense.expenseDate.startsWith(`${year}-`),
    );
    const months = Array.from({ length: 12 }, (_, index) => {
      const monthDate = new Date(year, index, 1);
      const monthNumber = String(index + 1).padStart(2, "0");
      const key = `${year}-${monthNumber}`;
      const total = rows
        .filter((expense) => expense.expenseDate.startsWith(key))
        .reduce((sum, expense) => sum + amount(expense.amount), 0);
      return {
        key,
        month: monthDate.toLocaleDateString("en-IN", { month: "short" }),
        total,
      };
    });

    const monthlyCategories = monthlyRows.reduce<Record<string, number>>(
      (totals, expense) => {
        totals[expense.category] =
          (totals[expense.category] ?? 0) + amount(expense.amount);
        return totals;
      },
      {},
    );
    const yearCategories = yearRows.reduce<Record<string, number>>(
      (totals, expense) => {
        totals[expense.category] =
          (totals[expense.category] ?? 0) + amount(expense.amount);
        return totals;
      },
      {},
    );
    const categoryBreakdown = Object.entries(monthlyCategories)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    const categoryTotals = Object.entries(yearCategories)
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    const selectedMonthTotal = monthlyRows.reduce(
      (sum, expense) => sum + amount(expense.amount),
      0,
    );
    const yearlyTotal = yearRows.reduce(
      (sum, expense) => sum + amount(expense.amount),
      0,
    );

    return {
      year,
      monthlyRows,
      yearRows,
      months,
      categoryBreakdown,
      categoryTotals,
      selectedMonthTotal,
      yearlyTotal,
      topCategory: categoryTotals[0]?.category ?? "—",
    };
  }, [rows, reportMonth]);

  async function submitExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const category =
      form.category === "__CUSTOM__" ? customCategory.trim() : form.category;
    if (!category) {
      setError("Enter an expense category.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      let receiptUrl: string | undefined;
      if (receipt) {
        const body = new FormData();
        body.append("receipt", receipt);
        const uploaded = await apiRequest<{ receiptUrl: string }>(
          "/expenses/upload-receipt",
          { method: "POST", body },
        );
        receiptUrl = uploaded.receiptUrl;
      }

      await apiRequest("/expenses", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          title: form.title.trim(),
          category,
          amount: Number(form.amount),
          expenseDate: new Date(`${form.expenseDate}T00:00:00`).toISOString(),
          paidTo: form.paidTo.trim() || undefined,
          description: form.description.trim() || undefined,
          receiptUrl,
        }),
      });
      setForm({
        title: "",
        category: categories[0],
        amount: "",
        expenseDate: today(),
        paymentMethod: "CASH",
        paidTo: "",
        description: "",
      });
      setCustomCategory("");
      setReceipt(null);
      setShowExpenseForm(false);
      await loadExpenses();
      showToast("Expense recorded.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save expense",
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-normal text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10";

  const selectedMonthLabel = new Date(
    `${reportMonth}-01T00:00:00`,
  ).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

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
        eyebrow="Finance · Outflows & Analytics"
        title="Expenses"
        description="Record business expenses, attach receipts, and track monthly and yearly spending."
      >
        <span className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
          {rows.length} records
        </span>
        <button
          type="button"
          aria-expanded={showExpenseForm}
          onClick={() => setShowExpenseForm((current) => !current)}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99]"
        >
          {showExpenseForm ? <X size={16} /> : <Plus size={16} />}
          {showExpenseForm ? "Close form" : "Add expenses"}
        </button>
      </PageHeader>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showExpenseForm && (
        <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
            <span className="rounded-xl bg-white/10 p-2">
              <Receipt size={17} />
            </span>
            <div>
              <h2 className="text-base font-semibold">Expense Entry</h2>
              <p className="text-xs text-slate-300">
                Record a bill or payment and attach its receipt.
              </p>
            </div>
          </div>

          <form
            onSubmit={submitExpense}
            className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            <ExpenseFormInput label="Expense Title *">
              <input
                required
                placeholder="e.g. Monthly Shop Rent"
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
                className={inputClass}
              />
            </ExpenseFormInput>

            <ExpenseFormInput label="Expense Category *">
              <select
                required
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
                className={inputClass}
              >
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
                <option value="__CUSTOM__">Other / custom</option>
              </select>
            </ExpenseFormInput>

            {form.category === "__CUSTOM__" && (
              <ExpenseFormInput label="Custom Expense Category *">
                <input
                  required
                  placeholder="Enter category"
                  value={customCategory}
                  onChange={(event) => setCustomCategory(event.target.value)}
                  className={inputClass}
                />
              </ExpenseFormInput>
            )}

            <ExpenseFormInput label="Amount *">
              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={(event) =>
                  setForm({ ...form, amount: event.target.value })
                }
                className={inputClass}
              />
            </ExpenseFormInput>

            <ExpenseFormInput label="Expense Date *">
              <input
                required
                type="date"
                value={form.expenseDate}
                onChange={(event) =>
                  setForm({ ...form, expenseDate: event.target.value })
                }
                className={inputClass}
              />
            </ExpenseFormInput>

            <ExpenseFormInput label="Payment Method">
              <select
                value={form.paymentMethod}
                onChange={(event) =>
                  setForm({
                    ...form,
                    paymentMethod: event.target.value as PaymentMode,
                  })
                }
                className={inputClass}
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </ExpenseFormInput>

            <ExpenseFormInput label="Paid To">
              <input
                placeholder="Vendor or payee name"
                value={form.paidTo}
                onChange={(event) =>
                  setForm({ ...form, paidTo: event.target.value })
                }
                className={inputClass}
              />
            </ExpenseFormInput>

            <ExpenseFormInput label="Upload Bill / Receipt">
              <label className="mt-1.5 flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-xs font-normal text-slate-600 transition hover:border-slate-400 hover:bg-slate-50">
                <span className="truncate">
                  {receipt ? receipt.name : "JPEG, PNG, WebP, PDF"}
                </span>
                <span className="shrink-0 rounded-lg bg-white px-2.5 py-1 font-semibold text-slate-800 shadow-2xs ring-1 ring-slate-200">
                  Browse
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={(event) =>
                    setReceipt(event.target.files?.[0] ?? null)
                  }
                  className="sr-only"
                />
              </label>
            </ExpenseFormInput>

            <ExpenseFormInput label="Description">
              <input
                placeholder="Optional note"
                value={form.description}
                onChange={(event) =>
                  setForm({ ...form, description: event.target.value })
                }
                className={inputClass}
              />
            </ExpenseFormInput>

            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4 sm:col-span-2 xl:col-span-4">
              <button
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {saving && (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                )}
                {saving ? "Saving..." : "Save expense"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowExpenseForm(false)}
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Report Header & Month Picker */}
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Expense Reports
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Monthly breakdown, comparison, category totals, and yearly trend.
          </p>
        </div>
        <label className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-600 shadow-sm">
          <Calendar size={14} className="text-indigo-600" />
          Report Month
          <input
            type="month"
            value={reportMonth}
            onChange={(event) =>
              setReportMonth(event.target.value || today().slice(0, 7))
            }
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </label>
      </div>

      {/* KPI Strip */}
      <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Selected Month"
          value={money(report.selectedMonthTotal)}
          hint={selectedMonthLabel}
          icon={Wallet}
          tone="text-indigo-700 bg-indigo-50"
          bar="bg-indigo-500"
        />
        <KpiCard
          label={`${report.year} Total`}
          value={money(report.yearlyTotal)}
          hint={`${report.yearRows.length} entries this year`}
          icon={TrendingUp}
          tone="text-teal-700 bg-teal-50"
          bar="bg-teal-500"
        />
        <KpiCard
          label="Monthly Entries"
          value={String(report.monthlyRows.length)}
          hint={`${report.categoryBreakdown.length} active categories`}
          icon={BarChart3}
          tone="text-amber-700 bg-amber-50"
          bar="bg-amber-500"
        />
        <KpiCard
          label="Top Category"
          value={report.topCategory}
          hint={`Highest spend in ${report.year}`}
          icon={Receipt}
          tone="text-rose-700 bg-rose-50"
          bar="bg-rose-500"
        />
      </section>

      {/* Charts Grid */}
      <div className="mb-8 grid gap-5 xl:grid-cols-2">
        <ChartPanel
          title="Monthly Expense Breakdown"
          subtitle={`Category share for ${selectedMonthLabel}`}
        >
          {report.categoryBreakdown.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={report.categoryBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={98}
                  paddingAngle={3}
                >
                  {report.categoryBreakdown.map((entry, index) => (
                    <Cell
                      key={entry.name}
                      fill={chartColors[index % chartColors.length]}
                    />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => money(Number(value))} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyChartText />
          )}
        </ChartPanel>

        <ChartPanel
          title="Monthly Expense Comparison"
          subtitle={`Month-by-month totals for ${report.year}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={report.months}>
              <CartesianGrid stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" axisLine={false} tickLine={false} />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) =>
                  `${Math.round(value / 1000)}k`
                }
              />
              <Tooltip formatter={(value) => money(Number(value))} />
              <Bar
                dataKey="total"
                name="Expenses"
                fill="#4f46e5"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </ChartPanel>

        <ChartPanel
          title="Yearly Expense Trend"
          subtitle={`Monthly trend for ${report.year}`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={report.months}>
              <CartesianGrid stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="month" axisLine={false} tickLine={false} />
              <YAxis
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) =>
                  `${Math.round(value / 1000)}k`
                }
              />
              <Tooltip formatter={(value) => money(Number(value))} />
              <Line
                type="monotone"
                dataKey="total"
                name="Expenses"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 3.5, fill: "#0d9488" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartPanel>

        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Category-wise Expenses
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Totals for {report.year}
              </p>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {report.categoryTotals.length}
            </span>
          </div>
          {report.categoryTotals.length ? (
            <div className="max-h-[296px] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-50/95 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-3">Category</th>
                    <th className="px-6 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.categoryTotals.map((row) => (
                    <tr
                      key={row.category}
                      className="transition-colors hover:bg-slate-50/90"
                    >
                      <td className="px-6 py-3 font-medium text-slate-800">
                        {row.category}
                      </td>
                      <td className="px-6 py-3 text-right font-semibold text-slate-900">
                        {money(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-[296px]">
              <EmptyChartText />
            </div>
          )}
        </section>
      </div>

      {/* Expense History Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Expense History
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Recorded expenses and attached bills or receipts.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {rows.length} entries
          </span>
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
        ) : rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Expense</th>
                  <th className="px-4 py-3.5">Category</th>
                  <th className="px-4 py-3.5">Amount</th>
                  <th className="px-4 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Paid To</th>
                  <th className="px-4 py-3.5">Method</th>
                  <th className="px-6 py-3.5 text-right">Bill / Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((expense) => (
                  <tr
                    key={expense.id}
                    className="transition-colors hover:bg-slate-50/90"
                  >
                    <td className="px-6 py-4">
                      <p className="font-semibold text-slate-900">
                        {expense.title || expense.description || "Expense"}
                      </p>
                      {expense.description && expense.title && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {expense.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {expense.category}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {money(amount(expense.amount))}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {new Date(expense.expenseDate).toLocaleDateString(
                        "en-IN",
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        },
                      )}
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      {expense.paidTo || "—"}
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700">
                        {expense.paymentMethod
                          ? expense.paymentMethod.replaceAll("_", " ")
                          : "—"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {expense.receiptUrl ? (
                        <a
                          href={expense.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                        >
                          View receipt
                          <ExternalLink size={12} />
                        </a>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-10 text-center text-sm text-slate-500">
            No expenses recorded yet.
          </p>
        )}
      </section>
    </AppShell>
  );
}

function ChartPanel({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-6 py-4">
        <h3 className="text-base font-semibold text-slate-900">{title}</h3>
        <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
      </div>
      <div className="h-72 p-4">{children}</div>
    </section>
  );
}

function EmptyChartText() {
  return (
    <div className="flex h-full items-center justify-center text-sm text-slate-500">
      No expenses to display for this period.
    </div>
  );
}
