"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Package,
  Receipt,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { api } from "@/lib/api";

type Order = {
  id: string;
  orderNumber: string;
  customerId: string;
  customer?: { name: string };
  orderDate: string;
  deliveryDate?: string | null;
  status: string;
  totalAmount: number | string;
  items?: { quantity: number }[];
};

type Payment = {
  orderId?: string | null;
  amount: number | string;
  paidAt: string;
};

type Expense = {
  category: string;
  description?: string | null;
  amount: number | string;
  expenseDate: string;
};

type InventoryItem = {
  availableQuantity: number;
  reservedQuantity: number;
  minimumQuantity: number;
  dress: { name: string; dressCode: string };
};

type DressResponse = { data: { id: string }[]; total: number };

type InventoryResponse = {
  stock: {
    name: string;
    dressCode: string;
    inventory?: {
      availableQuantity: number;
      reservedQuantity: number;
      minimumQuantity: number;
    } | null;
  }[];
};

type DashboardData = {
  orders: Order[];
  dresses: number;
  payments: Payment[];
  expenses: Expense[];
  inventory: InventoryItem[];
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const amount = (value: number | string | null | undefined) =>
  Number(value ?? 0) || 0;

const money = (value: number) => currency.format(value);

const formatDate = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
};

const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const isCancelled = (status: string) => status === "CANCELLED";
const isCompleted = (status: string) => status === "DELIVERED";
const isProcessing = (status: string) =>
  status === "IN_PRODUCTION" || status === "READY";

const PIE_COLORS = [
  "#6366f1",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#0ea5e9",
  "#8b5cf6",
];

function Panel({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
          )}
        </div>
        {badge && (
          <span className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
            {badge}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

function DataTable({
  headers,
  rows,
  emptyText,
}: {
  headers: string[];
  rows: React.ReactNode[][];
  emptyText: string;
}) {
  return (
    <>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[480px] text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              {headers.map((header) => (
                <th key={header} scope="col" className="px-6 py-3">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length ? (
              rows.map((row, rowIndex) => (
                <tr
                  key={rowIndex}
                  className="text-slate-700 transition-colors hover:bg-slate-50/90"
                >
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="px-6 py-3.5">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={headers.length}
                  className="px-6 py-10 text-center text-sm text-slate-500"
                >
                  {emptyText}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 p-3 sm:hidden">
        {rows.length ? (
          rows.map((row, rowIndex) => (
            <dl
              key={rowIndex}
              className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
            >
              {headers.map((header, cellIndex) => (
                <div
                  key={header}
                  className="grid grid-cols-[minmax(5.5rem,0.8fr)_minmax(0,1.4fr)] gap-3 border-b border-slate-100 pb-2 last:border-b-0 last:pb-0"
                >
                  <dt className="text-xs font-medium text-slate-500">
                    {header}
                  </dt>
                  <dd className="min-w-0 break-words text-sm text-slate-700">
                    {row[cellIndex] ?? "—"}
                  </dd>
                </div>
              ))}
            </dl>
          ))
        ) : (
          <p className="rounded-xl border border-slate-100 px-4 py-8 text-center text-sm text-slate-500">
            {emptyText}
          </p>
        )}
      </div>
    </>
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    NEW: "bg-sky-50 text-sky-700 ring-sky-600/20",
    CONFIRMED: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
    IN_PRODUCTION: "bg-amber-50 text-amber-700 ring-amber-600/20",
    READY: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    DELIVERED: "bg-slate-100 text-slate-700 ring-slate-600/15",
    CANCELLED: "bg-rose-50 text-rose-700 ring-rose-600/20",
  };
  const label = status.replaceAll("_", " ").toLowerCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium capitalize ring-1 ring-inset ${
        styles[status] ?? "bg-slate-100 text-slate-600 ring-slate-600/15"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label}
    </span>
  );
}

function DonutWithLegend({
  items,
  formatValue = (v: number) => v.toLocaleString("en-IN"),
}: {
  items: { name: string; value: number; color: string }[];
  formatValue?: (value: number) => string;
}) {
  const total = items.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="flex h-72 flex-col items-center justify-between gap-4 p-4 sm:flex-row">
      <div className="relative h-52 w-full min-w-0 flex-1 sm:h-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={items}
              dataKey="value"
              nameKey="name"
              innerRadius={58}
              outerRadius={88}
              paddingAngle={3}
            >
              {items.map((entry) => (
                <Cell key={entry.name} fill={entry.color} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatValue(Number(value))}
              contentStyle={{
                borderRadius: "12px",
                borderColor: "#e2e8f0",
                fontSize: "12px",
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Total
          </span>
          <span className="text-lg font-bold text-slate-900">
            {total.toLocaleString("en-IN")}
          </span>
        </div>
      </div>

      <div className="w-full space-y-2.5 sm:w-44">
        {items.map((item) => (
          <div
            key={item.name}
            className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
          >
            <span className="flex items-center gap-2 font-medium text-slate-600">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {item.name}
            </span>
            <span className="font-semibold text-slate-900">
              {formatValue(item.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api<Order[]>("/orders"),
      api<DressResponse>("/dresses?limit=100"),
      api<Payment[]>("/payments"),
      api<Expense[]>("/expenses"),
      api<InventoryResponse>("/inventory"),
    ])
      .then(([orders, dresses, payments, expenses, inventoryResponse]) => {
        setData({
          orders,
          dresses: dresses.total,
          payments,
          expenses,
          inventory: inventoryResponse.stock.map((dress) => ({
            availableQuantity: dress.inventory?.availableQuantity ?? 0,
            reservedQuantity: dress.inventory?.reservedQuantity ?? 0,
            minimumQuantity: dress.inventory?.minimumQuantity ?? 0,
            dress: { name: dress.name, dressCode: dress.dressCode },
          })),
        });
      })
      .catch((cause) =>
        setError(
          cause instanceof Error ? cause.message : "Unable to load dashboard",
        ),
      );
  }, []);

  const report = useMemo(() => {
    if (!data) return null;

    const now = new Date();
    const currentMonth = monthKey(now);
    const nonCancelledOrders = data.orders.filter(
      (order) => !isCancelled(order.status),
    );
    const paymentsByOrder = new Map<string, number>();
    for (const payment of data.payments) {
      if (payment.orderId) {
        paymentsByOrder.set(
          payment.orderId,
          (paymentsByOrder.get(payment.orderId) ?? 0) + amount(payment.amount),
        );
      }
    }

    const pendingPayments = data.orders
      .map((order) => ({
        order,
        outstanding: Math.max(
          0,
          amount(order.totalAmount) - (paymentsByOrder.get(order.id) ?? 0),
        ),
      }))
      .filter(
        ({ order, outstanding }) =>
          !isCancelled(order.status) && outstanding > 0,
      )
      .sort((a, b) => b.outstanding - a.outstanding);

    const recentExpenses = [...data.expenses].sort(
      (a, b) =>
        new Date(b.expenseDate).getTime() - new Date(a.expenseDate).getTime(),
    );
    const monthlyPayments = data.payments.filter(
      (payment) => monthKey(new Date(payment.paidAt)) === currentMonth,
    );
    const monthlyExpenses = data.expenses.filter(
      (expense) => monthKey(new Date(expense.expenseDate)) === currentMonth,
    );
    const revenue = monthlyPayments.reduce(
      (total, payment) => total + amount(payment.amount),
      0,
    );
    const expensesTotal = monthlyExpenses.reduce(
      (total, expense) => total + amount(expense.amount),
      0,
    );

    const months = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      return {
        date,
        key: monthKey(date),
        label: date.toLocaleDateString("en-IN", { month: "short" }),
      };
    });
    const monthlySales = months.map(({ key, label }) => ({
      month: label,
      sales: data.orders
        .filter(
          (order) =>
            monthKey(new Date(order.orderDate)) === key &&
            !isCancelled(order.status),
        )
        .reduce((total, order) => total + amount(order.totalAmount), 0),
    }));
    const profitLoss = months.map(({ key, label }) => {
      const income = data.payments
        .filter((payment) => monthKey(new Date(payment.paidAt)) === key)
        .reduce((total, payment) => total + amount(payment.amount), 0);
      const cost = data.expenses
        .filter((expense) => monthKey(new Date(expense.expenseDate)) === key)
        .reduce((total, expense) => total + amount(expense.amount), 0);
      return {
        month: label,
        revenue: income,
        expenses: cost,
        profit: income - cost,
      };
    });
    const expenseByCategory = monthlyExpenses.reduce<Record<string, number>>(
      (totals, expense) => {
        totals[expense.category] =
          (totals[expense.category] ?? 0) + amount(expense.amount);
        return totals;
      },
      {},
    );
    const expenseChart = Object.entries(expenseByCategory).map(
      ([name, value]) => ({ name, value }),
    );
    const inventoryTotals = data.inventory.reduce(
      (totals, item) => {
        totals.available += item.availableQuantity;
        totals.reserved += item.reservedQuantity;
        return totals;
      },
      { available: 0, reserved: 0 },
    );
    const sold = data.orders
      .filter((order) => isCompleted(order.status))
      .reduce(
        (total, order) =>
          total +
          (order.items ?? []).reduce(
            (itemTotal, item) => itemTotal + item.quantity,
            0,
          ),
        0,
      );
    const lowStock = data.inventory
      .filter((item) => item.availableQuantity <= item.minimumQuantity)
      .sort(
        (a, b) =>
          a.availableQuantity -
          a.minimumQuantity -
          (b.availableQuantity - b.minimumQuantity),
      );
    const upcomingDeliveries = data.orders
      .filter(
        (order) =>
          order.deliveryDate &&
          new Date(order.deliveryDate) >= now &&
          !isCompleted(order.status) &&
          !isCancelled(order.status),
      )
      .sort(
        (a, b) =>
          new Date(a.deliveryDate!).getTime() -
          new Date(b.deliveryDate!).getTime(),
      )
      .slice(0, 6);

    return {
      totalOrders: data.orders.length,
      pendingOrders: nonCancelledOrders.filter(
        (order) => !isCompleted(order.status),
      ).length,
      completedOrders: data.orders.filter((order) => isCompleted(order.status))
        .length,
      totalStock: inventoryTotals.available + inventoryTotals.reserved,
      totalPayments: data.payments.reduce(
        (total, payment) => total + amount(payment.amount),
        0,
      ),
      pendingPaymentTotal: pendingPayments.reduce(
        (total, item) => total + item.outstanding,
        0,
      ),
      revenue,
      expensesTotal,
      profit: revenue - expensesTotal,
      monthlySales,
      profitLoss,
      expenseChart,
      orderStatus: [
        {
          name: "Pending",
          value: nonCancelledOrders.filter(
            (order) => order.status === "NEW" || order.status === "CONFIRMED",
          ).length,
          color: "#f59e0b",
        },
        {
          name: "Processing",
          value: nonCancelledOrders.filter((order) =>
            isProcessing(order.status),
          ).length,
          color: "#6366f1",
        },
        {
          name: "Completed",
          value: data.orders.filter((order) => isCompleted(order.status))
            .length,
          color: "#10b981",
        },
      ],
      stockOverview: [
        {
          name: "Available",
          value: inventoryTotals.available,
          color: "#10b981",
        },
        { name: "Reserved", value: inventoryTotals.reserved, color: "#f59e0b" },
        { name: "Sold", value: sold, color: "#6366f1" },
      ],
      recentOrders: [...data.orders]
        .sort(
          (a, b) =>
            new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime(),
        )
        .slice(0, 6),
      upcomingDeliveries,
      pendingPayments: pendingPayments.slice(0, 6),
      lowStock: lowStock.slice(0, 6),
      recentExpenses: recentExpenses.slice(0, 6),
      dressCount: data.dresses,
    };
  }, [data]);

  const cards = report
    ? [
        {
          label: "Total Orders",
          value: report.totalOrders.toLocaleString("en-IN"),
          icon: ShoppingBag,
          tone: "text-indigo-600 bg-indigo-50",
          bar: "bg-indigo-500",
        },
        {
          label: "Pending Orders",
          value: report.pendingOrders.toLocaleString("en-IN"),
          icon: Clock3,
          tone: "text-amber-600 bg-amber-50",
          bar: "bg-amber-500",
        },
        {
          label: "Completed Orders",
          value: report.completedOrders.toLocaleString("en-IN"),
          icon: CheckCircle2,
          tone: "text-emerald-600 bg-emerald-50",
          bar: "bg-emerald-500",
        },
        {
          label: "Dresses in Stock",
          value: report.totalStock.toLocaleString("en-IN"),
          icon: Package,
          tone: "text-sky-600 bg-sky-50",
          bar: "bg-sky-500",
        },
        {
          label: "Payments Received",
          value: money(report.totalPayments),
          icon: Wallet,
          tone: "text-violet-600 bg-violet-50",
          bar: "bg-violet-500",
        },
        {
          label: "Pending Payments",
          value: money(report.pendingPaymentTotal),
          icon: AlertTriangle,
          tone: "text-rose-600 bg-rose-50",
          bar: "bg-rose-500",
        },
        {
          label: "Monthly Revenue",
          value: money(report.revenue),
          icon: ArrowUpRight,
          tone: "text-emerald-600 bg-emerald-50",
          bar: "bg-emerald-500",
        },
        {
          label: "Monthly Expenses",
          value: money(report.expensesTotal),
          icon: Receipt,
          tone: "text-orange-600 bg-orange-50",
          bar: "bg-orange-500",
        },
        {
          label: "Monthly Profit",
          value: money(report.profit),
          icon: report.profit >= 0 ? ArrowUpRight : ArrowDownRight,
          tone:
            report.profit >= 0
              ? "text-emerald-600 bg-emerald-50"
              : "text-rose-600 bg-rose-50",
          bar: report.profit >= 0 ? "bg-emerald-500" : "bg-rose-500",
        },
      ]
    : [];

  return (
    <AppShell>
      <PageHeader
        eyebrow="Overview · Command Center"
        title="Dashboard"
        description="Your apparel manufacturing orders, stock, and cashflow at a glance."
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {new Date().toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
          })}
        </div>
      </PageHeader>

      {error ? (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Could not load dashboard data</p>
            <p className="mt-0.5 text-amber-800">
              {error}. Please log in and verify that the backend API is running.
            </p>
          </div>
        </div>
      ) : !report ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map(({ label, value, icon: Icon, tone, bar }) => (
              <div
                key={label}
                className="group relative overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 ${bar} opacity-80`}
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {label}
                  </span>
                  <span className={`rounded-xl p-2 ${tone}`}>
                    <Icon size={17} />
                  </span>
                </div>
                <p className="mt-4 truncate text-2xl font-bold tracking-tight text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>

          {/* Analytics Charts */}
          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            <Panel
              title="Monthly Sales"
              subtitle="Order value by order date · last 6 months"
              badge="Sales"
            >
              <div className="h-72 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.monthlySales}>
                    <CartesianGrid
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 12 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 12 }}
                      tickFormatter={(value: number) =>
                        `₹${Math.round(value / 1000)}k`
                      }
                    />
                    <Tooltip
                      formatter={(value) => money(Number(value))}
                      contentStyle={{
                        borderRadius: "12px",
                        borderColor: "#e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="sales"
                      name="Sales"
                      fill="#6366f1"
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>

            <Panel
              title="Monthly Expenses"
              subtitle="Expense breakdown by category · current month"
              badge="INR"
            >
              {report.expenseChart.length ? (
                <div className="flex h-72 flex-col items-center sm:flex-row">
                  <div className="h-52 min-w-0 flex-1 p-3 sm:h-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={report.expenseChart}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={54}
                          outerRadius={90}
                          paddingAngle={3}
                        >
                          {report.expenseChart.map((entry, index) => (
                            <Cell
                              key={entry.name}
                              fill={PIE_COLORS[index % PIE_COLORS.length]}
                              stroke="none"
                            />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value) => money(Number(value))}
                          contentStyle={{
                            borderRadius: "12px",
                            borderColor: "#e2e8f0",
                            fontSize: "12px",
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="max-h-60 w-full space-y-2 overflow-y-auto px-4 pb-4 text-xs sm:w-44 sm:pb-0 sm:pr-5">
                    {report.expenseChart.map((entry, index) => (
                      <div
                        key={entry.name}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2"
                      >
                        <span className="flex min-w-0 items-center gap-2 text-slate-600">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                PIE_COLORS[index % PIE_COLORS.length],
                            }}
                          />
                          <span className="truncate">{entry.name}</span>
                        </span>
                        <span className="shrink-0 font-semibold text-slate-900">
                          {money(entry.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex h-72 items-center justify-center text-sm text-slate-500">
                  No expenses recorded this month.
                </div>
              )}
            </Panel>

            <Panel title="Order Status" subtitle="Current order workload">
              <DonutWithLegend items={report.orderStatus} />
            </Panel>

            <Panel
              title="Stock Overview"
              subtitle="Available, reserved and delivered quantities"
            >
              <DonutWithLegend items={report.stockOverview} />
            </Panel>

            <div className="xl:col-span-2">
              <Panel
                title="Monthly Profit & Loss"
                subtitle="Cash received minus recorded expenses · last 6 months"
                badge="Cashflow"
              >
                <div className="h-72 p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={report.profitLoss}>
                      <CartesianGrid
                        stroke="#e2e8f0"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#64748b", fontSize: 12 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: "#64748b", fontSize: 12 }}
                        tickFormatter={(value: number) =>
                          `₹${Math.round(value / 1000)}k`
                        }
                      />
                      <Tooltip
                        formatter={(value) => money(Number(value))}
                        contentStyle={{
                          borderRadius: "12px",
                          borderColor: "#e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="revenue"
                        name="Revenue"
                        stroke="#10b981"
                        strokeWidth={2.25}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="expenses"
                        name="Expenses"
                        stroke="#f59e0b"
                        strokeWidth={2.25}
                        dot={false}
                      />
                      <Line
                        type="monotone"
                        dataKey="profit"
                        name="Profit"
                        stroke="#6366f1"
                        strokeWidth={2.75}
                        dot={{ r: 3.5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
            </div>
          </div>

          {/* Operational Tables */}
          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            <Panel
              title="Recent Orders"
              badge={`${report.recentOrders.length}`}
            >
              <DataTable
                headers={["Order", "Customer", "Date", "Status", "Total"]}
                rows={report.recentOrders.map((order) => [
                  <span
                    key="order"
                    className="font-mono text-xs font-semibold text-slate-900"
                  >
                    {order.orderNumber}
                  </span>,
                  order.customer?.name ?? "Customer",
                  formatDate(order.orderDate),
                  <StatusBadge key="status" status={order.status} />,
                  <span key="total" className="font-semibold text-slate-900">
                    {money(amount(order.totalAmount))}
                  </span>,
                ])}
                emptyText="No orders recorded yet."
              />
            </Panel>

            <Panel
              title="Upcoming Deliveries"
              badge={`${report.upcomingDeliveries.length}`}
            >
              <DataTable
                headers={["Order", "Customer", "Due date", "Status"]}
                rows={report.upcomingDeliveries.map((order) => [
                  <span
                    key="order"
                    className="font-mono text-xs font-semibold text-slate-900"
                  >
                    {order.orderNumber}
                  </span>,
                  order.customer?.name ?? "Customer",
                  formatDate(order.deliveryDate),
                  <StatusBadge key="status" status={order.status} />,
                ])}
                emptyText="No upcoming deliveries."
              />
            </Panel>

            <Panel
              title="Pending Payments"
              badge={money(report.pendingPaymentTotal)}
            >
              <DataTable
                headers={["Order", "Customer", "Order total", "Due"]}
                rows={report.pendingPayments.map(({ order, outstanding }) => [
                  <span
                    key="order"
                    className="font-mono text-xs font-semibold text-slate-900"
                  >
                    {order.orderNumber}
                  </span>,
                  order.customer?.name ?? "Customer",
                  money(amount(order.totalAmount)),
                  <span
                    key="due"
                    className="inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20"
                  >
                    {money(outstanding)}
                  </span>,
                ])}
                emptyText="No pending payments."
              />
            </Panel>

            <Panel
              title="Low Stock Dresses"
              badge={`${report.lowStock.length}`}
            >
              <DataTable
                headers={["Dress", "Code", "Available", "Minimum"]}
                rows={report.lowStock.map((item) => [
                  <span key="name" className="font-medium text-slate-900">
                    {item.dress.name}
                  </span>,
                  <span key="code" className="font-mono text-xs text-slate-500">
                    {item.dress.dressCode}
                  </span>,
                  <span
                    key="available"
                    className="inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20"
                  >
                    {item.availableQuantity}
                  </span>,
                  item.minimumQuantity,
                ])}
                emptyText="All dresses are above their minimum stock levels."
              />
            </Panel>

            <div className="xl:col-span-2">
              <Panel
                title="Recent Expenses"
                badge={`${report.recentExpenses.length}`}
              >
                <DataTable
                  headers={["Category", "Description", "Date", "Amount"]}
                  rows={report.recentExpenses.map((expense, index) => [
                    <span
                      key={`category-${index}`}
                      className="font-medium text-slate-900"
                    >
                      {expense.category}
                    </span>,
                    expense.description || "—",
                    formatDate(expense.expenseDate),
                    <span
                      key={`amount-${index}`}
                      className="font-semibold text-slate-900"
                    >
                      {money(amount(expense.amount))}
                    </span>,
                  ])}
                  emptyText="No expenses recorded yet."
                />
              </Panel>
            </div>
          </div>

          <p className="mt-5 text-xs text-slate-500">
            Monthly revenue and profit use payments received less recorded
            expenses. Dress catalogue:{" "}
            <span className="font-medium text-slate-700">
              {report.dressCount} styles
            </span>
            .
          </p>
        </>
      )}
    </AppShell>
  );
}
