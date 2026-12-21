"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "@/components/AppShell";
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
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {children}
    </label>
  );
}

export default function Page() {
  const [rows, setRows] = useState<Expense[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

    return {
      year,
      monthlyRows,
      yearRows,
      months,
      categoryBreakdown,
      categoryTotals,
      selectedMonthTotal: monthlyRows.reduce(
        (sum, expense) => sum + amount(expense.amount),
        0,
      ),
      yearlyTotal: yearRows.reduce(
        (sum, expense) => sum + amount(expense.amount),
        0,
      ),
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
      await loadExpenses();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save expense",
      );
    } finally {
      setSaving(false);
    }
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

  return (
    <AppShell>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">ERP module</p>
          <h1 className="mt-1 text-3xl font-bold">Expenses</h1>
          <p className="mt-2 text-slate-500">
            Record business expenses and track monthly and yearly spending.
          </p>
        </div>
        <span className="text-sm text-slate-500">{rows.length} records</span>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          {error}
        </p>
      )}

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold">Expense Entry</h2>
          <p className="mt-1 text-sm text-slate-500">
            Record a bill or payment and attach its receipt.
          </p>
        </div>
        <form
          onSubmit={submitExpense}
          className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4"
        >
          <ExpenseFormInput label="Expense Title">
            <input
              required
              value={form.title}
              onChange={(event) =>
                setForm({ ...form, title: event.target.value })
              }
              className={inputClass}
            />
          </ExpenseFormInput>
          <ExpenseFormInput label="Expense Category">
            <select
              required
              value={form.category}
              onChange={(event) =>
                setForm({ ...form, category: event.target.value })
              }
              className={inputClass}
            >
              {categories.map((category) => (
                <option key={category} value={category}>{category}</option>
              ))}
              <option value="__CUSTOM__">Other / custom</option>
            </select>
          </ExpenseFormInput>
          {form.category === "__CUSTOM__" && (
            <ExpenseFormInput label="Custom Expense Category">
              <input
                required
                value={customCategory}
                onChange={(event) => setCustomCategory(event.target.value)}
                className={inputClass}
              />
            </ExpenseFormInput>
          )}
          <ExpenseFormInput label="Amount">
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
          <ExpenseFormInput label="Expense Date">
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
              value={form.paidTo}
              onChange={(event) =>
                setForm({ ...form, paidTo: event.target.value })
              }
              className={inputClass}
            />
          </ExpenseFormInput>
          <ExpenseFormInput label="Upload Bill / Receipt">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              onChange={(event) =>
                setReceipt(event.target.files?.[0] ?? null)
              }
              className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
            />
            {receipt && (
              <span className="mt-1 block truncate text-xs text-slate-500">
                {receipt.name}
              </span>
            )}
          </ExpenseFormInput>
          <ExpenseFormInput label="Description">
            <input
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              className={inputClass}
            />
          </ExpenseFormInput>
          <div className="sm:col-span-2 xl:col-span-4">
            <button
              disabled={saving}
              className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save expense"}
            </button>
          </div>
        </form>
      </section>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Expense Reports</h2>
          <p className="mt-1 text-sm text-slate-500">
            Monthly breakdown, comparison, category totals and yearly trend.
          </p>
        </div>
        <label className="text-sm font-medium text-slate-700">
          Report Month
          <input
            type="month"
            value={reportMonth}
            onChange={(event) =>
              setReportMonth(event.target.value || today().slice(0, 7))
            }
            className="ml-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
          />
        </label>
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">Selected Month Expenses</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {money(report.selectedMonthTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm text-slate-500">
            {report.year} Total Expenses
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {money(report.yearlyTotal)}
          </p>
        </div>
      </div>

      <div className="mb-8 grid gap-5 xl:grid-cols-2">
        <ChartPanel
          title="Monthly Expense Breakdown"
          subtitle={`Category share for ${new Date(`${reportMonth}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}`}
        >
          {report.categoryBreakdown.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={report.categoryBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={100}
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
                radius={[5, 5, 0, 0]}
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
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartPanel>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 px-5 py-4">
            <h3 className="font-semibold text-slate-900">
              Category-wise Expenses
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Totals for {report.year}
            </p>
          </div>
          {report.categoryTotals.length ? (
            <div className="max-h-[320px] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.categoryTotals.map((row) => (
                    <tr key={row.category}>
                      <td className="px-5 py-3">{row.category}</td>
                      <td className="px-5 py-3 text-right font-medium">
                        {money(row.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyChartText />
          )}
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold">Expense History</h2>
          <p className="mt-1 text-sm text-slate-500">
            Recorded expenses and attached bills or receipts.
          </p>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Loading expenses...
          </p>
        ) : rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Expense</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Paid To</th>
                  <th className="px-4 py-3">Payment Method</th>
                  <th className="px-4 py-3">Bill / Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((expense) => (
                  <tr key={expense.id}>
                    <td className="px-4 py-4">
                      <p className="font-medium">
                        {expense.title || expense.description || "Expense"}
                      </p>
                      {expense.description && expense.title && (
                        <p className="mt-1 text-xs text-slate-500">
                          {expense.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">{expense.category}</td>
                    <td className="px-4 py-4 font-medium">
                      {money(amount(expense.amount))}
                    </td>
                    <td className="px-4 py-4">
                      {new Date(expense.expenseDate).toLocaleDateString("en-IN")}
                    </td>
                    <td className="px-4 py-4">{expense.paidTo || "—"}</td>
                    <td className="px-4 py-4">
                      {expense.paymentMethod
                        ? expense.paymentMethod.replaceAll("_", " ")
                        : "—"}
                    </td>
                    <td className="px-4 py-4">
                      {expense.receiptUrl ? (
                        <a
                          href={expense.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-medium text-brand hover:underline"
                        >
                          View receipt
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-sm text-slate-500">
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
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="font-semibold text-slate-900">{title}</h3>
        <p className="mt-1 text-xs text-slate-500">{subtitle}</p>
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
