"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "@/components/AppShell";
import { api } from "@/lib/api";

type Order = {
  id: string;
  orderNumber: string;
  orderDate: string;
  deliveryDate?: string | null;
  status: string;
  totalAmount: number | string;
  customer: { name: string };
};

type Expense = {
  id: string;
  title?: string | null;
  category: string;
  amount: number | string;
  expenseDate: string;
  paidTo?: string | null;
  paymentMethod?: string | null;
  description?: string | null;
};

type PaymentTransaction = {
  transactionId: string;
  partyName: string;
  transactionType: "RECEIVED" | "GIVEN";
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber?: string | null;
  notes?: string | null;
};

type InventoryResponse = {
  summary: {
    totalAvailableDresses: number;
    reservedDresses: number;
  };
  stock: {
    dressCode: string;
    name: string;
    sellingPrice: number | string;
    manufacturingCost: number | string;
    inventory?: {
      availableQuantity: number;
      reservedQuantity: number;
    } | null;
  }[];
};

type Employee = {
  employeeCode: string;
  name: string;
  jobTitle?: string | null;
  monthlySalary?: number | string | null;
};

type ReportsData = {
  orders: Order[];
  expenses: Expense[];
  payments: PaymentTransaction[];
  inventory: InventoryResponse;
  employees: Employee[];
};

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

const number = (value: string | number | null | undefined) =>
  Number(value ?? 0) || 0;

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const pdfMoney = (value: number) =>
  `INR ${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const money = (value: number) => currency.format(value);
const paymentMethod = (value: string) => value.replaceAll("_", " ");

function monthKey(value: string) {
  return value.slice(0, 7);
}

function escapeXml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function excelCell(value: string | number) {
  return typeof value === "number" && Number.isFinite(value)
    ? `<Cell><Data ss:Type="Number">${value}</Data></Cell>`
    : `<Cell><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`;
}

function createExcelXml(
  sheets: {
    name: string;
    columns: string[];
    rows: Record<string, string | number>[];
  }[],
) {
  const worksheetXml = sheets
    .map(
      ({ name, columns, rows }) =>
        `<Worksheet ss:Name="${escapeXml(name)}"><Table><Row>${columns
          .map(excelCell)
          .join("")}</Row>${rows
          .map(
            (row) =>
              `<Row>${columns.map((column) => excelCell(row[column] ?? "")).join("")}</Row>`,
          )
          .join("")}</Table></Worksheet>`,
    )
    .join("");

  return `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">${worksheetXml}</Workbook>`;
}

function ReportCard({
  label,
  value,
  note,
  icon: Icon,
  tone,
  bar,
  valueTone = "text-slate-900",
}: {
  label: string;
  value: string;
  note?: string;
  icon: typeof Wallet;
  tone: string;
  bar: string;
  valueTone?: string;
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
      <p
        className={`mt-3 truncate text-2xl font-bold tracking-tight ${valueTone}`}
      >
        {value}
      </p>
      {note && <p className="mt-1 truncate text-xs text-slate-500">{note}</p>}
    </div>
  );
}

export default function ReportsPage() {
  const [data, setData] = useState<ReportsData | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(today());
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<"pdf" | "excel" | null>(null);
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

  const loadReports = useCallback(async () => {
    setError("");
    try {
      const [orders, expenses, paymentOverview, inventory, employees] =
        await Promise.all([
          api<Order[]>("/orders"),
          api<Expense[]>("/expenses"),
          api<{ history: PaymentTransaction[] }>("/payments/overview"),
          api<InventoryResponse>("/inventory"),
          api<Employee[]>("/employees"),
        ]);
      setData({
        orders,
        expenses,
        payments: paymentOverview.history,
        inventory,
        employees,
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load reports",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const report = useMemo(() => {
    if (!data) return null;
    const year = Number(selectedMonth.slice(0, 4));
    const deliveredOrders = data.orders.filter(
      (order) => order.status === "DELIVERED",
    );
    const months = Array.from({ length: 12 }, (_, index) => {
      const date = new Date(year, index, 1);
      const key = `${year}-${String(index + 1).padStart(2, "0")}`;
      const sales = deliveredOrders
        .filter((order) =>
          monthKey(order.deliveryDate || order.orderDate).startsWith(key),
        )
        .reduce((sum, order) => sum + number(order.totalAmount), 0);
      const expenses = data.expenses
        .filter((expense) => monthKey(expense.expenseDate).startsWith(key))
        .reduce((sum, expense) => sum + number(expense.amount), 0);
      return {
        key,
        month: date.toLocaleDateString("en-IN", { month: "short" }),
        sales,
        expenses,
        profitLoss: sales - expenses,
      };
    });

    const selected = months.find((month) => month.key === selectedMonth);
    const paymentsInMonth = data.payments.filter(
      (payment) => monthKey(payment.paymentDate) === selectedMonth,
    );
    const paymentsInYear = data.payments.filter((payment) =>
      monthKey(payment.paymentDate).startsWith(`${year}-`),
    );
    const salesRows = deliveredOrders.filter(
      (order) =>
        monthKey(order.deliveryDate || order.orderDate) === selectedMonth,
    );
    const expenseRows = data.expenses.filter(
      (expense) => monthKey(expense.expenseDate) === selectedMonth,
    );
    const availableStock = data.inventory.summary.totalAvailableDresses;
    const reservedStock = data.inventory.summary.reservedDresses;
    const availableStockValue = data.inventory.stock.reduce(
      (sum, dress) =>
        sum +
        (dress.inventory?.availableQuantity ?? 0) *
          number(dress.manufacturingCost),
      0,
    );
    const monthlySalary = data.employees.reduce(
      (sum, employee) => sum + number(employee.monthlySalary),
      0,
    );

    return {
      year,
      months,
      selectedMonth: selected,
      salesRows,
      expenseRows,
      sales: selected?.sales ?? 0,
      expenses: selected?.expenses ?? 0,
      profitLoss: selected?.profitLoss ?? 0,
      paymentsReceived: paymentsInMonth
        .filter((payment) => payment.transactionType === "RECEIVED")
        .reduce((sum, payment) => sum + number(payment.amount), 0),
      paymentsGiven: paymentsInMonth
        .filter((payment) => payment.transactionType === "GIVEN")
        .reduce((sum, payment) => sum + number(payment.amount), 0),
      paymentsInMonth,
      paymentsInYear,
      yearSales: months.reduce((sum, month) => sum + month.sales, 0),
      yearExpenses: months.reduce((sum, month) => sum + month.expenses, 0),
      yearPaymentsReceived: paymentsInYear
        .filter((payment) => payment.transactionType === "RECEIVED")
        .reduce((sum, payment) => sum + number(payment.amount), 0),
      yearPaymentsGiven: paymentsInYear
        .filter((payment) => payment.transactionType === "GIVEN")
        .reduce((sum, payment) => sum + number(payment.amount), 0),
      availableStock,
      reservedStock,
      availableStockValue,
      monthlySalary,
      annualSalary: monthlySalary * 12,
    };
  }, [data, selectedMonth]);

  async function exportExcel() {
    if (!data || !report) return;
    setExporting("excel");
    setError("");
    try {
      const summary = [
        { Metric: "Report month", Value: selectedMonth },
        { Metric: "Sales (delivered orders)", Value: report.sales },
        { Metric: "Expenses", Value: report.expenses },
        { Metric: "Profit / Loss", Value: report.profitLoss },
        { Metric: "Payments received", Value: report.paymentsReceived },
        { Metric: "Payments given", Value: report.paymentsGiven },
        { Metric: "Available dresses", Value: report.availableStock },
        { Metric: "Reserved dresses", Value: report.reservedStock },
        { Metric: "Available stock value", Value: report.availableStockValue },
        { Metric: "Employees", Value: data.employees.length },
        { Metric: "Monthly salary total", Value: report.monthlySalary },
        { Metric: "Annualized salary total", Value: report.annualSalary },
        { Metric: "Yearly sales", Value: report.yearSales },
        { Metric: "Yearly expenses", Value: report.yearExpenses },
        {
          Metric: "Yearly profit / loss",
          Value: report.yearSales - report.yearExpenses,
        },
        {
          Metric: "Yearly payments received",
          Value: report.yearPaymentsReceived,
        },
        { Metric: "Yearly payments given", Value: report.yearPaymentsGiven },
      ];
      const sheets: {
        name: string;
        columns: string[];
        rows: Record<string, string | number>[];
      }[] = [
        {
          name: "Monthly Summary",
          columns: ["Metric", "Value"],
          rows: summary,
        },
        {
          name: "Monthly Trend",
          columns: ["Month", "Sales", "Expenses", "Profit / Loss"],
          rows: report.months.map((month) => ({
            Month: month.key,
            Sales: month.sales,
            Expenses: month.expenses,
            "Profit / Loss": month.profitLoss,
          })),
        },
        {
          name: "Sales",
          columns: ["Order ID", "Customer", "Date", "Status", "Amount"],
          rows: report.salesRows.map((order) => ({
            "Order ID": order.orderNumber,
            Customer: order.customer.name,
            Date: order.deliveryDate || order.orderDate,
            Status: order.status,
            Amount: number(order.totalAmount),
          })),
        },
        {
          name: "Expenses",
          columns: [
            "Date",
            "Title",
            "Category",
            "Amount",
            "Paid To",
            "Payment Method",
          ],
          rows: report.expenseRows.map((expense) => ({
            Date: expense.expenseDate,
            Title: expense.title || expense.description || "Expense",
            Category: expense.category,
            Amount: number(expense.amount),
            "Paid To": expense.paidTo || "",
            "Payment Method": expense.paymentMethod || "",
          })),
        },
        {
          name: "Stock",
          columns: [
            "Dress Code",
            "Dress Name",
            "Available",
            "Reserved",
            "Purchase Cost",
            "Selling Price",
          ],
          rows: data.inventory.stock.map((dress) => ({
            "Dress Code": dress.dressCode,
            "Dress Name": dress.name,
            Available: dress.inventory?.availableQuantity ?? 0,
            Reserved: dress.inventory?.reservedQuantity ?? 0,
            "Purchase Cost": number(dress.manufacturingCost),
            "Selling Price": number(dress.sellingPrice),
          })),
        },
        {
          name: "Employee Salaries",
          columns: [
            "Employee Code",
            "Name",
            "Job Title",
            "Monthly Salary",
            "Annual Salary",
          ],
          rows: data.employees.map((employee) => ({
            "Employee Code": employee.employeeCode,
            Name: employee.name,
            "Job Title": employee.jobTitle || "",
            "Monthly Salary": number(employee.monthlySalary),
            "Annual Salary": number(employee.monthlySalary) * 12,
          })),
        },
        {
          name: "Payments",
          columns: [
            "Transaction ID",
            "Party Name",
            "Type",
            "Amount",
            "Date",
            "Method",
            "Reference",
            "Notes",
          ],
          rows: report.paymentsInMonth.map((payment) => ({
            "Transaction ID": payment.transactionId,
            "Party Name": payment.partyName,
            Type: payment.transactionType,
            Amount: number(payment.amount),
            Date: payment.paymentDate,
            Method: payment.paymentMethod,
            Reference: payment.referenceNumber || "",
            Notes: payment.notes || "",
          })),
        },
        {
          name: "Yearly Payments",
          columns: [
            "Transaction ID",
            "Party Name",
            "Type",
            "Amount",
            "Date",
            "Method",
            "Reference",
            "Notes",
          ],
          rows: report.paymentsInYear.map((payment) => ({
            "Transaction ID": payment.transactionId,
            "Party Name": payment.partyName,
            Type: payment.transactionType,
            Amount: number(payment.amount),
            Date: payment.paymentDate,
            Method: payment.paymentMethod,
            Reference: payment.referenceNumber || "",
            Notes: payment.notes || "",
          })),
        },
      ];
      const blob = new Blob([createExcelXml(sheets)], {
        type: "application/vnd.ms-excel;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const download = document.createElement("a");
      download.href = url;
      download.download = `dress-erp-report-${selectedMonth}.xml`;
      download.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      showToast(`Exported Excel report for ${selectedMonth}.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Unable to export Excel report",
      );
    } finally {
      setExporting(null);
    }
  }

  async function exportPdf() {
    if (!data || !report) return;
    setExporting("pdf");
    setError("");
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({ orientation: "landscape" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      let y = 16;

      const addHeading = (title: string) => {
        if (y > 180) {
          pdf.addPage();
          y = 16;
        }
        pdf.setFontSize(13);
        pdf.setFont("helvetica", "bold");
        pdf.text(title, 14, y);
        y += 8;
        pdf.setFontSize(9);
        pdf.setFont("helvetica", "normal");
      };
      const addRows = (rows: string[]) => {
        for (const row of rows) {
          const wrapped = pdf.splitTextToSize(row, pageWidth - 28);
          for (const line of wrapped) {
            if (y > 190) {
              pdf.addPage();
              y = 16;
            }
            pdf.text(line, 14, y);
            y += 5;
          }
        }
        y += 5;
      };

      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.text("Dress ERP - Monthly & Yearly Report", 14, y);
      y += 8;
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text(`Reporting month: ${selectedMonth}`, 14, y);
      y += 10;

      addHeading("Summary");
      addRows([
        `Sales (delivered orders): ${pdfMoney(report.sales)}`,
        `Expenses: ${pdfMoney(report.expenses)}`,
        `Profit / Loss (sales less expenses): ${pdfMoney(report.profitLoss)}`,
        `Payments received: ${pdfMoney(report.paymentsReceived)}`,
        `Payments given: ${pdfMoney(report.paymentsGiven)}`,
        `Available dresses: ${report.availableStock} · Reserved: ${report.reservedStock}`,
        `Available stock value: ${pdfMoney(report.availableStockValue)}`,
        `Employees: ${data.employees.length} · Monthly salary: ${pdfMoney(report.monthlySalary)} · Annualized: ${pdfMoney(report.annualSalary)}`,
        `Yearly sales: ${pdfMoney(report.yearSales)} · Yearly expenses: ${pdfMoney(report.yearExpenses)} · Yearly P/L: ${pdfMoney(report.yearSales - report.yearExpenses)}`,
        `Yearly payments received: ${pdfMoney(report.yearPaymentsReceived)} · Given: ${pdfMoney(report.yearPaymentsGiven)}`,
      ]);

      addHeading(`Monthly Trend — ${report.year}`);
      addRows(
        report.months.map(
          (month) =>
            `${month.key}: Sales ${pdfMoney(month.sales)} · Expenses ${pdfMoney(month.expenses)} · P/L ${pdfMoney(month.profitLoss)}`,
        ),
      );

      addHeading("Sales — Delivered Orders");
      addRows(
        report.salesRows.length
          ? report.salesRows.map(
              (order) =>
                `${order.orderNumber} · ${order.customer.name} · ${order.deliveryDate || order.orderDate} · ${pdfMoney(number(order.totalAmount))}`,
            )
          : ["No delivered orders for this month."],
      );

      addHeading("Expense Details");
      addRows(
        report.expenseRows.length
          ? report.expenseRows.map(
              (expense) =>
                `${expense.expenseDate} · ${expense.title || expense.category} · ${expense.category} · ${pdfMoney(number(expense.amount))} · Paid to: ${expense.paidTo || "-"}`,
            )
          : ["No expenses for this month."],
      );

      addHeading("Employee Salaries");
      addRows(
        data.employees.map(
          (employee) =>
            `${employee.employeeCode} · ${employee.name} · ${employee.jobTitle || "-"} · Monthly: ${pdfMoney(number(employee.monthlySalary))} · Annual: ${pdfMoney(number(employee.monthlySalary) * 12)}`,
        ),
      );

      addHeading("Payment Transactions — Selected Year");
      addRows(
        report.paymentsInYear.map(
          (payment) =>
            `${payment.transactionId} · ${payment.partyName} · ${payment.transactionType} · ${pdfMoney(number(payment.amount))} · ${paymentMethod(payment.paymentMethod)} · ${payment.referenceNumber || "-"}`,
        ),
      );

      addHeading("Stock");
      addRows(
        data.inventory.stock.map(
          (dress) =>
            `${dress.dressCode} · ${dress.name} · Available: ${dress.inventory?.availableQuantity ?? 0} · Reserved: ${dress.inventory?.reservedQuantity ?? 0} · Cost: ${pdfMoney(number(dress.manufacturingCost))}`,
        ),
      );

      pdf.save(`dress-erp-report-${selectedMonth}.pdf`);
      showToast(`Exported PDF report for ${selectedMonth}.`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to export PDF report",
      );
    } finally {
      setExporting(null);
    }
  }

  const inputClass =
    "rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-slate-900 transition focus:bg-white focus:border-slate-900 focus:outline-none";

  const yearlyProfitLoss = report ? report.yearSales - report.yearExpenses : 0;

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

      {/* Header */}
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Analytics · Statements &amp; Exports
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">
            Reports
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Monthly and yearly sales, expense, profit/loss, stock, salary, and
            payment reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold uppercase tracking-wider text-slate-600 shadow-sm">
            <Calendar size={14} className="text-indigo-600" />
            Month
            <input
              type="month"
              value={selectedMonth}
              onChange={(event) =>
                setSelectedMonth(event.target.value || today())
              }
              className={inputClass}
            />
          </label>
          <button
            type="button"
            disabled={!report || exporting !== null}
            onClick={() => void exportPdf()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            {exporting === "pdf" ? (
              <Download size={15} className="animate-bounce" />
            ) : (
              <FileText size={15} className="text-rose-600" />
            )}
            {exporting === "pdf" ? "Preparing PDF..." : "Export PDF"}
          </button>
          <button
            type="button"
            disabled={!report || exporting !== null}
            onClick={() => void exportExcel()}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:opacity-50"
          >
            {exporting === "excel" ? (
              <Download size={15} className="animate-bounce" />
            ) : (
              <FileSpreadsheet size={15} />
            )}
            {exporting === "excel" ? "Preparing Excel..." : "Export Excel"}
          </button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-6 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            {[0, 1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : data && report ? (
        <>
          {/* Monthly KPIs */}
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <ReportCard
              label="Monthly Sales"
              value={money(report.sales)}
              note="Delivered orders"
              icon={TrendingUp}
              tone="text-indigo-700 bg-indigo-50"
              bar="bg-indigo-500"
            />
            <ReportCard
              label="Monthly Expenses"
              value={money(report.expenses)}
              note="Recorded outflows"
              icon={Wallet}
              tone="text-amber-700 bg-amber-50"
              bar="bg-amber-500"
            />
            <ReportCard
              label="Profit / Loss"
              value={money(report.profitLoss)}
              note="Sales less expenses"
              icon={report.profitLoss >= 0 ? TrendingUp : TrendingDown}
              tone={
                report.profitLoss >= 0
                  ? "text-emerald-700 bg-emerald-50"
                  : "text-rose-700 bg-rose-50"
              }
              bar={report.profitLoss >= 0 ? "bg-emerald-500" : "bg-rose-500"}
              valueTone={
                report.profitLoss >= 0 ? "text-emerald-700" : "text-rose-700"
              }
            />
            <ReportCard
              label="Available / Reserved"
              value={`${report.availableStock} / ${report.reservedStock}`}
              note={`Value ${money(report.availableStockValue)}`}
              icon={Boxes}
              tone="text-sky-700 bg-sky-50"
              bar="bg-sky-500"
            />
            <ReportCard
              label="Monthly Payroll"
              value={money(report.monthlySalary)}
              note={`Annualized ${money(report.annualSalary)}`}
              icon={Users}
              tone="text-violet-700 bg-violet-50"
              bar="bg-violet-500"
            />
          </div>

          {/* Yearly KPIs */}
          <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <ReportCard
              label={`${report.year} Sales`}
              value={money(report.yearSales)}
              note="Full-year delivered orders"
              icon={TrendingUp}
              tone="text-indigo-700 bg-indigo-50"
              bar="bg-indigo-500"
            />
            <ReportCard
              label={`${report.year} Expenses`}
              value={money(report.yearExpenses)}
              note="Full-year recorded spend"
              icon={Wallet}
              tone="text-amber-700 bg-amber-50"
              bar="bg-amber-500"
            />
            <ReportCard
              label={`${report.year} Profit / Loss`}
              value={money(yearlyProfitLoss)}
              note="Annual net margin"
              icon={yearlyProfitLoss >= 0 ? TrendingUp : TrendingDown}
              tone={
                yearlyProfitLoss >= 0
                  ? "text-emerald-700 bg-emerald-50"
                  : "text-rose-700 bg-rose-50"
              }
              bar={yearlyProfitLoss >= 0 ? "bg-emerald-500" : "bg-rose-500"}
              valueTone={
                yearlyProfitLoss >= 0 ? "text-emerald-700" : "text-rose-700"
              }
            />
            <ReportCard
              label={`${report.year} Cash In / Out`}
              value={`${money(report.yearPaymentsReceived)} / ${money(report.yearPaymentsGiven)}`}
              note="Settled ledger transactions"
              icon={Wallet}
              tone="text-teal-700 bg-teal-50"
              bar="bg-teal-500"
            />
          </div>

          {/* Charts */}
          <div className="mb-7 grid gap-5 xl:grid-cols-2">
            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Monthly Sales &amp; Expenses
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Delivered order sales compared with expenses in {report.year}
                </p>
              </div>
              <div className="h-80 p-4">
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
                    <Legend />
                    <Bar
                      dataKey="sales"
                      name="Sales"
                      fill="#4f46e5"
                      radius={[5, 5, 0, 0]}
                    />
                    <Bar
                      dataKey="expenses"
                      name="Expenses"
                      fill="#f59e0b"
                      radius={[5, 5, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Yearly Profit / Loss Trend
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Monthly delivered-order sales less recorded expenses
                </p>
              </div>
              <div className="h-80 p-4">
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
                    <Legend />
                    <Line
                      type="monotone"
                      dataKey="profitLoss"
                      name="Profit / Loss"
                      stroke="#0d9488"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: "#0d9488" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Tables */}
          <div className="mb-6 grid gap-5 xl:grid-cols-2">
            <ReportTable
              title="Monthly Sales Report"
              headers={["Order ID", "Customer", "Date", "Amount"]}
              rows={report.salesRows.map((order) => [
                order.orderNumber,
                order.customer.name,
                (order.deliveryDate || order.orderDate).slice(0, 10),
                money(number(order.totalAmount)),
              ])}
              emptyText="No delivered sales in this month."
            />
            <ReportTable
              title="Monthly Expense Report"
              headers={["Expense", "Category", "Paid To", "Amount"]}
              rows={report.expenseRows.map((expense) => [
                expense.title || expense.description || "Expense",
                expense.category,
                expense.paidTo || "—",
                money(number(expense.amount)),
              ])}
              emptyText="No expenses recorded in this month."
            />
          </div>

          <div className="mb-6 grid gap-5 xl:grid-cols-2">
            <ReportTable
              title="Payment Report"
              headers={["Type", "Party", "Method", "Amount"]}
              rows={report.paymentsInMonth.map((payment) => [
                payment.transactionType === "RECEIVED" ? "Received" : "Given",
                payment.partyName,
                paymentMethod(payment.paymentMethod),
                money(number(payment.amount)),
              ])}
              emptyText="No payments recorded in this month."
            />
            <ReportTable
              title="Employee Salary Report"
              headers={["Employee", "Name", "Role", "Monthly Salary"]}
              rows={data.employees.map((employee) => [
                employee.employeeCode,
                employee.name,
                employee.jobTitle || "—",
                money(number(employee.monthlySalary)),
              ])}
              emptyText="No employee salary records."
            />
          </div>

          <ReportTable
            title="Stock Report"
            headers={[
              "Dress Code",
              "Dress",
              "Available",
              "Reserved",
              "Cost / Dress",
            ]}
            rows={data.inventory.stock.map((dress) => [
              dress.dressCode,
              dress.name,
              String(dress.inventory?.availableQuantity ?? 0),
              String(dress.inventory?.reservedQuantity ?? 0),
              money(number(dress.manufacturingCost)),
            ])}
            emptyText="No stock records."
          />

          <p className="mt-4 text-xs text-slate-500">
            Profit/loss uses delivered-order sales by delivery date (order date
            when no delivery date is set) minus expenses by expense date. Salary
            totals are based on current monthly salary records.
          </p>
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No report data available.
        </div>
      )}
    </AppShell>
  );
}

function ReportTable({
  title,
  headers,
  rows,
  emptyText,
}: {
  title: string;
  headers: string[];
  rows: string[][];
  emptyText: string;
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
          {rows.length}
        </span>
      </div>
      {rows.length ? (
        <div className="max-h-80 overflow-auto">
          <table className="w-full min-w-[500px] text-left text-sm">
            <thead className="sticky top-0 bg-slate-50/95 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                {headers.map((header) => (
                  <th key={header} className="px-6 py-3">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, index) => (
                <tr
                  key={`${title}-${index}`}
                  className="transition-colors hover:bg-slate-50/90"
                >
                  {row.map((cell, cellIndex) => (
                    <td
                      key={cellIndex}
                      className={`px-6 py-3 ${
                        cellIndex === 0
                          ? "font-mono text-xs font-semibold text-slate-900"
                          : cellIndex === row.length - 1
                            ? "font-semibold text-slate-900"
                            : "text-slate-600"
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-8 text-center text-sm text-slate-500">{emptyText}</p>
      )}
    </section>
  );
}
