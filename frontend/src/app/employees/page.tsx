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
  CalendarOff,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { api, apiRequest } from "@/lib/api";

type EmployeeStatus = "ACTIVE" | "INACTIVE";
type RecordStatus = "PENDING" | "PAID";
type LeaveStatus = "PENDING" | "APPROVED" | "REJECTED";
type Section = "employees" | "salary" | "leaves";

type Employee = {
  id: string;
  name: string;
  phone?: string | null;
  address?: string | null;
  joiningDate?: string | null;
  jobTitle?: string | null;
  monthlySalary?: number | string | null;
  status: EmployeeStatus;
};

type Salary = {
  id: string;
  employeeId: string;
  employee: Employee;
  basicSalary: number | string;
  bonus: number | string;
  advanceSalary: number | string;
  deductions: number | string;
  netSalary: number | string;
  paymentDate: string;
  status: RecordStatus;
};

type Leave = {
  id: string;
  employeeId: string;
  employee: Employee;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason?: string | null;
  status: LeaveStatus;
};

type EmployeeForm = {
  name: string;
  phone: string;
  address: string;
  joiningDate: string;
  jobTitle: string;
  monthlySalary: string;
  status: EmployeeStatus;
};

type SalaryForm = {
  employeeId: string;
  basicSalary: string;
  bonus: string;
  advanceSalary: string;
  deductions: string;
  paymentDate: string;
  status: RecordStatus;
};

type LeaveForm = {
  employeeId: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  reason: string;
};

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const amount = (value: number | string | null | undefined) =>
  Number(value) || 0;

const moneyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const money = (value: number | string | null | undefined) =>
  moneyFormat.format(amount(value));

const dateLabel = (value?: string | null) => {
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

const emptyEmployeeForm = (): EmployeeForm => ({
  name: "",
  phone: "",
  address: "",
  joiningDate: "",
  jobTitle: "",
  monthlySalary: "",
  status: "ACTIVE",
});

const emptySalaryForm = (employee?: Employee): SalaryForm => ({
  employeeId: employee?.id ?? "",
  basicSalary: employee?.monthlySalary ? String(employee.monthlySalary) : "",
  bonus: "0",
  advanceSalary: "0",
  deductions: "0",
  paymentDate: today(),
  status: "PENDING",
});

const emptyLeaveForm = (employee?: Employee): LeaveForm => ({
  employeeId: employee?.id ?? "",
  leaveType: "Casual Leave",
  startDate: today(),
  endDate: today(),
  reason: "",
});

function Field({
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

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm font-normal text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10";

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
  icon: typeof Users;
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

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [section, setSection] = useState<Section>("employees");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [employeeForm, setEmployeeForm] =
    useState<EmployeeForm>(emptyEmployeeForm);
  const [salaryForm, setSalaryForm] = useState<SalaryForm>(emptySalaryForm);
  const [leaveForm, setLeaveForm] = useState<LeaveForm>(emptyLeaveForm);
  const [error, setError] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  const loadData = useCallback(async () => {
    setError("");
    try {
      const [employeeRows, salaryRows, leaveRows] = await Promise.all([
        api<Employee[]>("/employees"),
        api<Salary[]>("/employee-salaries"),
        api<Leave[]>("/employee-leaves"),
      ]);
      setEmployees(employeeRows);
      setSalaries(salaryRows);
      setLeaves(leaveRows);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load employee data",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const requestedSection = new URLSearchParams(window.location.search).get(
      "tab",
    );
    if (
      requestedSection === "salary" ||
      requestedSection === "leaves" ||
      requestedSection === "employees"
    ) {
      setSection(requestedSection);
    }
    void loadData();
  }, [loadData]);

  const activeCount = useMemo(
    () => employees.filter((e) => e.status === "ACTIVE").length,
    [employees],
  );
  const pendingLeavesCount = useMemo(
    () => leaves.filter((l) => l.status === "PENDING").length,
    [leaves],
  );
  const salaryTotal = useMemo(
    () =>
      salaries.reduce(
        (total, salary) =>
          salary.status === "PAID" ? total + amount(salary.netSalary) : total,
        0,
      ),
    [salaries],
  );
  const salaryPendingTotal = useMemo(
    () =>
      salaries.reduce(
        (total, salary) =>
          salary.status === "PENDING"
            ? total + amount(salary.netSalary)
            : total,
        0,
      ),
    [salaries],
  );
  const salaryNet = useMemo(
    () =>
      amount(salaryForm.basicSalary) +
      amount(salaryForm.bonus) -
      amount(salaryForm.advanceSalary) -
      amount(salaryForm.deductions),
    [salaryForm],
  );
  const leaveDays = useMemo(() => {
    if (!leaveForm.startDate || !leaveForm.endDate) return 0;
    const start = new Date(`${leaveForm.startDate}T00:00:00`);
    const end = new Date(`${leaveForm.endDate}T00:00:00`);
    if (end < start) return 0;
    return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
  }, [leaveForm.startDate, leaveForm.endDate]);

  async function submitEmployee(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const editing = Boolean(editingId);
    try {
      await apiRequest(editingId ? `/employees/${editingId}` : "/employees", {
        method: editingId ? "PATCH" : "POST",
        body: JSON.stringify({
          name: employeeForm.name.trim(),
          phone: employeeForm.phone.trim() || (editing ? null : undefined),
          address: employeeForm.address.trim() || (editing ? null : undefined),
          joiningDate: employeeForm.joiningDate || (editing ? null : undefined),
          jobTitle:
            employeeForm.jobTitle.trim() || (editing ? null : undefined),
          monthlySalary: employeeForm.monthlySalary
            ? Number(employeeForm.monthlySalary)
            : editing
              ? null
              : undefined,
          status: employeeForm.status,
        }),
      });
      setEmployeeForm(emptyEmployeeForm());
      setEditingId(null);
      setShowEmployeeForm(false);
      await loadData();
      showToast(editing ? "Employee details updated." : "Employee added.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to save employee",
      );
    } finally {
      setSaving(false);
    }
  }

  function editEmployee(employee: Employee) {
    setEditingId(employee.id);
    setShowEmployeeForm(true);
    setEmployeeForm({
      name: employee.name,
      phone: employee.phone ?? "",
      address: employee.address ?? "",
      joiningDate: employee.joiningDate
        ? new Date(employee.joiningDate).toISOString().slice(0, 10)
        : "",
      jobTitle: employee.jobTitle ?? "",
      monthlySalary:
        employee.monthlySalary === null || employee.monthlySalary === undefined
          ? ""
          : String(employee.monthlySalary),
      status: employee.status,
    });
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function deleteEmployee(employee: Employee) {
    const confirmed = window.confirm(
      `Delete ${employee.name}? Employees with salary or leave history cannot be deleted; set them inactive instead.`,
    );
    if (!confirmed) return;

    setDeletingId(employee.id);
    setError("");
    try {
      await apiRequest(`/employees/${employee.id}`, { method: "DELETE" });
      if (editingId === employee.id) {
        setEditingId(null);
        setEmployeeForm(emptyEmployeeForm());
        setShowEmployeeForm(false);
      }
      await loadData();
      showToast(`${employee.name} removed.`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to delete employee",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function submitSalary(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest("/employee-salaries", {
        method: "POST",
        body: JSON.stringify({
          ...salaryForm,
          basicSalary: Number(salaryForm.basicSalary),
          bonus: Number(salaryForm.bonus),
          advanceSalary: Number(salaryForm.advanceSalary),
          deductions: Number(salaryForm.deductions),
        }),
      });
      setSalaryForm(emptySalaryForm(employees[0]));
      await loadData();
      showToast("Monthly salary recorded.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to record salary",
      );
    } finally {
      setSaving(false);
    }
  }

  async function submitLeave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await apiRequest("/employee-leaves", {
        method: "POST",
        body: JSON.stringify({
          ...leaveForm,
          reason: leaveForm.reason || undefined,
        }),
      });
      setLeaveForm(emptyLeaveForm(employees[0]));
      await loadData();
      showToast("Leave request recorded.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to record leave",
      );
    } finally {
      setSaving(false);
    }
  }

  async function updateSalaryStatus(id: string, status: RecordStatus) {
    await updateStatus(`/employee-salaries/${id}/status`, { status });
    showToast(`Salary marked as ${status.toLowerCase()}.`);
  }

  async function updateLeaveStatus(id: string, status: LeaveStatus) {
    await updateStatus(`/employee-leaves/${id}/status`, { status });
    showToast(`Leave ${status.toLowerCase()}.`);
  }

  async function updateStatus(endpoint: string, body: Record<string, string>) {
    setError("");
    try {
      await apiRequest(endpoint, {
        method: "PATCH",
        body: JSON.stringify(body),
      });
      await loadData();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update status",
      );
    }
  }

  function chooseSalaryEmployee(employeeId: string) {
    const employee = employees.find((item) => item.id === employeeId);
    setSalaryForm((current) => ({
      ...current,
      employeeId,
      basicSalary: employee?.monthlySalary
        ? String(employee.monthlySalary)
        : current.basicSalary,
    }));
  }

  function chooseLeaveEmployee(employeeId: string) {
    setLeaveForm((current) => ({ ...current, employeeId }));
  }

  const tabs: { id: Section; label: string; count: number }[] = [
    { id: "employees", label: "Employee List", count: employees.length },
    { id: "salary", label: "Monthly Salary", count: salaries.length },
    { id: "leaves", label: "Leave Management", count: leaves.length },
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
        eyebrow="People · Roster, Payroll & Leaves"
        title="Employees"
        description="Manage employee details, monthly salary payments, and leave approvals."
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
          <Users size={14} className="text-indigo-600" />
          {employees.length} employee{employees.length === 1 ? "" : "s"}
        </div>
      </PageHeader>

      {/* KPI Strip */}
      <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Active Staff"
          value={String(activeCount)}
          hint={`${employees.length} total on roster`}
          icon={Users}
          tone="text-indigo-700 bg-indigo-50"
          bar="bg-indigo-500"
        />
        <KpiCard
          label="Salaries Paid"
          value={money(salaryTotal)}
          hint={`${salaries.filter((s) => s.status === "PAID").length} settled entries`}
          icon={CheckCircle2}
          tone="text-emerald-700 bg-emerald-50"
          bar="bg-emerald-500"
        />
        <KpiCard
          label="Pending Payroll"
          value={money(salaryPendingTotal)}
          hint={`${salaries.filter((s) => s.status === "PENDING").length} awaiting payout`}
          icon={Wallet}
          tone="text-amber-700 bg-amber-50"
          bar="bg-amber-500"
        />
        <KpiCard
          label="Pending Leaves"
          value={String(pendingLeavesCount)}
          hint={`${leaves.length} total requests`}
          icon={CalendarOff}
          tone="text-rose-700 bg-rose-50"
          bar="bg-rose-500"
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
      <nav
        className="mb-6 flex flex-wrap gap-2 rounded-2xl border border-slate-200/90 bg-white p-1.5 shadow-sm"
        aria-label="Employee sections"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              section === tab.id
                ? "bg-slate-900 text-white shadow-2xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {tab.label}
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                section === tab.id
                  ? "bg-white/15 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </nav>

      {section === "employees" && (
        <div className="space-y-6">
          {showEmployeeForm && (
            <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
              <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
                <span className="rounded-xl bg-white/10 p-2">
                  <UserPlus size={17} />
                </span>
                <div>
                  <h2 className="text-base font-semibold">
                    {editingId ? "Edit Employee" : "Add Employee"}
                  </h2>
                  <p className="text-xs text-slate-300">
                    {editingId
                      ? "Update contact details, designation, salary, or status."
                      : "Create a new team member record."}
                  </p>
                </div>
              </div>
              <form
                onSubmit={submitEmployee}
                className="grid gap-4 p-6 md:grid-cols-2"
              >
                <Field label="Employee Name *">
                  <input
                    required
                    placeholder="e.g. Priya Sharma"
                    className={inputClass}
                    value={employeeForm.name}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        name: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Contact Number">
                  <input
                    type="tel"
                    placeholder="e.g. 9876543210"
                    className={inputClass}
                    value={employeeForm.phone}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        phone: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Address">
                  <input
                    placeholder="Street, city, PIN"
                    className={inputClass}
                    value={employeeForm.address}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        address: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Joining Date">
                  <input
                    type="date"
                    className={inputClass}
                    value={employeeForm.joiningDate}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        joiningDate: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Designation">
                  <input
                    placeholder="e.g. Master Cutter"
                    className={inputClass}
                    value={employeeForm.jobTitle}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        jobTitle: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Monthly Salary">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputClass}
                    value={employeeForm.monthlySalary}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        monthlySalary: event.target.value,
                      })
                    }
                  />
                </Field>
                <Field label="Employee Status">
                  <select
                    className={inputClass}
                    value={employeeForm.status}
                    onChange={(event) =>
                      setEmployeeForm({
                        ...employeeForm,
                        status: event.target.value as EmployeeStatus,
                      })
                    }
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </Field>
                <div className="flex items-end gap-3">
                  <button
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    {saving && (
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    )}
                    {saving
                      ? "Saving..."
                      : editingId
                        ? "Save Changes"
                        : "Add Employee"}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => {
                      setEditingId(null);
                      setEmployeeForm(emptyEmployeeForm());
                      setShowEmployeeForm(false);
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Employee List
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {employees.length} employee
                  {employees.length === 1 ? "" : "s"} on record
                </p>
              </div>
              {!showEmployeeForm && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setEmployeeForm(emptyEmployeeForm());
                    setError("");
                    setShowEmployeeForm(true);
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
                >
                  <Plus size={16} />
                  Add Employee
                </button>
              )}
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
            ) : employees.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3.5">Employee Name</th>
                      <th className="px-4 py-3.5">Contact</th>
                      <th className="px-4 py-3.5">Address</th>
                      <th className="px-4 py-3.5">Joining Date</th>
                      <th className="px-4 py-3.5">Designation</th>
                      <th className="px-4 py-3.5">Monthly Salary</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-6 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {employees.map((employee) => (
                      <tr
                        key={employee.id}
                        className="transition-colors hover:bg-slate-50/90"
                      >
                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                          {employee.name}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {employee.phone || "—"}
                        </td>
                        <td className="max-w-[240px] px-4 py-3.5 text-slate-600">
                          {employee.address || "—"}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {dateLabel(employee.joiningDate)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          {employee.jobTitle || "—"}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-900">
                          {money(employee.monthlySalary)}
                        </td>
                        <td className="px-4 py-3.5">
                          <StatusBadge status={employee.status} />
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => editEmployee(employee)}
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                            >
                              <Pencil size={12} />
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === employee.id}
                              onClick={() => void deleteEmployee(employee)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Trash2 size={12} />
                              {deletingId === employee.id
                                ? "Deleting..."
                                : "Delete"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-10 text-center text-sm text-slate-500">
                No employees yet. Add an employee using the button above.
              </p>
            )}
          </section>
        </div>
      )}

      {section === "salary" && (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
              <div>
                <h2 className="text-base font-semibold">
                  Record Monthly Salary
                </h2>
                <p className="text-xs text-slate-300">
                  Paid salaries to date: {money(salaryTotal)}
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
                Net: {money(salaryNet)}
              </span>
            </div>
            <form
              onSubmit={submitSalary}
              className="grid gap-4 p-6 md:grid-cols-3"
            >
              <Field label="Employee Name">
                <select
                  required
                  className={inputClass}
                  value={salaryForm.employeeId}
                  onChange={(event) => chooseSalaryEmployee(event.target.value)}
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name}
                    </option>
                  ))}
                </select>
              </Field>
              <MoneyInput
                label="Basic Salary"
                value={salaryForm.basicSalary}
                onChange={(basicSalary) =>
                  setSalaryForm({ ...salaryForm, basicSalary })
                }
              />
              <MoneyInput
                label="Bonus"
                value={salaryForm.bonus}
                onChange={(bonus) => setSalaryForm({ ...salaryForm, bonus })}
              />
              <MoneyInput
                label="Advance Salary"
                value={salaryForm.advanceSalary}
                onChange={(advanceSalary) =>
                  setSalaryForm({ ...salaryForm, advanceSalary })
                }
              />
              <MoneyInput
                label="Deductions"
                value={salaryForm.deductions}
                onChange={(deductions) =>
                  setSalaryForm({ ...salaryForm, deductions })
                }
              />
              <Field label="Payment Date">
                <input
                  required
                  type="date"
                  className={inputClass}
                  value={salaryForm.paymentDate}
                  onChange={(event) =>
                    setSalaryForm({
                      ...salaryForm,
                      paymentDate: event.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Payment Status">
                <select
                  className={inputClass}
                  value={salaryForm.status}
                  onChange={(event) =>
                    setSalaryForm({
                      ...salaryForm,
                      status: event.target.value as RecordStatus,
                    })
                  }
                >
                  <option value="PENDING">Pending</option>
                  <option value="PAID">Paid</option>
                </select>
              </Field>
              <div className="flex items-end justify-between gap-3 md:col-span-2">
                <p className="text-sm font-semibold text-slate-900">
                  Net Salary: {money(salaryNet)}
                </p>
                <button
                  disabled={saving || !employees.length}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  )}
                  {saving ? "Saving..." : "Save Salary"}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4 text-base font-semibold text-slate-900">
              Salary Payment History
            </div>
            {salaries.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3.5">Employee</th>
                      <th className="px-4 py-3.5">Basic</th>
                      <th className="px-4 py-3.5">Bonus</th>
                      <th className="px-4 py-3.5">Advance</th>
                      <th className="px-4 py-3.5">Deductions</th>
                      <th className="px-4 py-3.5">Net Salary</th>
                      <th className="px-4 py-3.5">Payment Date</th>
                      <th className="px-6 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {salaries.map((salary) => (
                      <tr
                        key={salary.id}
                        className="transition-colors hover:bg-slate-50/90"
                      >
                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                          {salary.employee.name}
                        </td>
                        <td className="px-4 py-3.5 text-slate-700">
                          {money(salary.basicSalary)}
                        </td>
                        <td className="px-4 py-3.5 text-emerald-700">
                          {money(salary.bonus)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {money(salary.advanceSalary)}
                        </td>
                        <td className="px-4 py-3.5 text-rose-700">
                          {money(salary.deductions)}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          {money(salary.netSalary)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {dateLabel(salary.paymentDate)}
                        </td>
                        <td className="px-6 py-3.5">
                          <select
                            aria-label={`Payment status for ${salary.employee.name}`}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition focus:border-slate-900 focus:outline-none"
                            value={salary.status}
                            onChange={(event) =>
                              void updateSalaryStatus(
                                salary.id,
                                event.target.value as RecordStatus,
                              )
                            }
                          >
                            <option value="PENDING">Pending</option>
                            <option value="PAID">Paid</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-10 text-center text-sm text-slate-500">
                No salary payments recorded.
              </p>
            )}
          </section>
        </div>
      )}

      {section === "leaves" && (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
              <div>
                <h2 className="text-base font-semibold">
                  Record Employee Leave
                </h2>
                <p className="text-xs text-slate-300">
                  Log casual, sick, or unpaid leaves for approval.
                </p>
              </div>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
                {leaveDays} day{leaveDays === 1 ? "" : "s"}
              </span>
            </div>
            <form
              onSubmit={submitLeave}
              className="grid gap-4 p-6 md:grid-cols-3"
            >
              <Field label="Employee Name">
                <select
                  required
                  className={inputClass}
                  value={leaveForm.employeeId}
                  onChange={(event) => chooseLeaveEmployee(event.target.value)}
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Leave Type">
                <select
                  className={inputClass}
                  value={leaveForm.leaveType}
                  onChange={(event) =>
                    setLeaveForm({
                      ...leaveForm,
                      leaveType: event.target.value,
                    })
                  }
                >
                  <option>Casual Leave</option>
                  <option>Sick Leave</option>
                  <option>Unpaid Leave</option>
                  <option>Other</option>
                </select>
              </Field>
              <Field label="Leave Start Date">
                <input
                  required
                  type="date"
                  className={inputClass}
                  value={leaveForm.startDate}
                  onChange={(event) =>
                    setLeaveForm({
                      ...leaveForm,
                      startDate: event.target.value,
                    })
                  }
                />
              </Field>
              <Field label="Leave End Date">
                <input
                  required
                  type="date"
                  min={leaveForm.startDate}
                  className={inputClass}
                  value={leaveForm.endDate}
                  onChange={(event) =>
                    setLeaveForm({ ...leaveForm, endDate: event.target.value })
                  }
                />
              </Field>
              <Field label="Reason">
                <input
                  placeholder="Optional reason"
                  className={inputClass}
                  value={leaveForm.reason}
                  onChange={(event) =>
                    setLeaveForm({ ...leaveForm, reason: event.target.value })
                  }
                />
              </Field>
              <div className="flex items-end justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900">
                  Total Leave Days: {leaveDays}
                </p>
                <button
                  disabled={saving || !employees.length || !leaveDays}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-60"
                >
                  {saving && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  )}
                  {saving ? "Saving..." : "Save Leave"}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4 text-base font-semibold text-slate-900">
              Leave Requests
            </div>
            {leaves.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-6 py-3.5">Employee</th>
                      <th className="px-4 py-3.5">Leave Type</th>
                      <th className="px-4 py-3.5">Start Date</th>
                      <th className="px-4 py-3.5">End Date</th>
                      <th className="px-4 py-3.5">Days</th>
                      <th className="px-4 py-3.5">Reason</th>
                      <th className="px-6 py-3.5">Approval Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaves.map((leave) => (
                      <tr
                        key={leave.id}
                        className="transition-colors hover:bg-slate-50/90"
                      >
                        <td className="px-6 py-3.5 font-semibold text-slate-900">
                          {leave.employee.name}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {leave.leaveType}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {dateLabel(leave.startDate)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {dateLabel(leave.endDate)}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          {leave.totalDays}
                        </td>
                        <td className="max-w-[220px] px-4 py-3.5 text-slate-600">
                          {leave.reason || "—"}
                        </td>
                        <td className="px-6 py-3.5">
                          <select
                            aria-label={`Approval status for ${leave.employee.name}`}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition focus:border-slate-900 focus:outline-none"
                            value={leave.status}
                            onChange={(event) =>
                              void updateLeaveStatus(
                                leave.id,
                                event.target.value as LeaveStatus,
                              )
                            }
                          >
                            <option value="PENDING">Pending</option>
                            <option value="APPROVED">Approved</option>
                            <option value="REJECTED">Rejected</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-10 text-center text-sm text-slate-500">
                No leave requests recorded.
              </p>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}

function MoneyInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <input
        required
        type="number"
        min="0"
        step="0.01"
        className={inputClass}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  );
}

function StatusBadge({ status }: { status: EmployeeStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${
        status === "ACTIVE"
          ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
          : "bg-slate-100 text-slate-600 ring-slate-600/15"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-75" />
      {status === "ACTIVE" ? "Active" : "Inactive"}
    </span>
  );
}
