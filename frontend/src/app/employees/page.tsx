"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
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
const amount = (value: number | string | null | undefined) => Number(value) || 0;
const moneyFormat = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const money = (value: number | string | null | undefined) =>
  moneyFormat.format(amount(value));
const dateLabel = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-IN") : "—";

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
    <label className="block text-sm font-medium text-slate-700">
      {label}
      {children}
    </label>
  );
}

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [salaries, setSalaries] = useState<Salary[]>([]);
  const [leaves, setLeaves] = useState<Leave[]>([]);
  const [section, setSection] = useState<Section>("employees");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEmployeeForm, setShowEmployeeForm] = useState(false);
  const [employeeForm, setEmployeeForm] = useState<EmployeeForm>(
    emptyEmployeeForm,
  );
  const [salaryForm, setSalaryForm] = useState<SalaryForm>(emptySalaryForm);
  const [leaveForm, setLeaveForm] = useState<LeaveForm>(emptyLeaveForm);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  const salaryTotal = useMemo(
    () =>
      salaries.reduce(
        (total, salary) =>
          salary.status === "PAID" ? total + amount(salary.netSalary) : total,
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
          jobTitle: employeeForm.jobTitle.trim() || (editing ? null : undefined),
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save employee");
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record salary");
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
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to record leave");
    } finally {
      setSaving(false);
    }
  }

  async function updateSalaryStatus(id: string, status: RecordStatus) {
    await updateStatus(`/employee-salaries/${id}/status`, { status });
  }

  async function updateLeaveStatus(id: string, status: LeaveStatus) {
    await updateStatus(`/employee-leaves/${id}/status`, { status });
  }

  async function updateStatus(
    endpoint: string,
    body: Record<string, string>,
  ) {
    setError("");
    try {
      await apiRequest(endpoint, { method: "PATCH", body: JSON.stringify(body) });
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update status");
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

  const tabs: { id: Section; label: string }[] = [
    { id: "employees", label: "Employee List" },
    { id: "salary", label: "Monthly Salary" },
    { id: "leaves", label: "Leave Management" },
  ];

  return (
    <AppShell>
      <header className="mb-7">
        <p className="text-sm text-slate-500">ERP module</p>
        <h1 className="mt-1 text-3xl font-bold">Employees</h1>
        <p className="mt-2 text-slate-500">
          Manage employee details, monthly salary payments, and leave approvals.
        </p>
      </header>

      {error && (
        <p className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </p>
      )}

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Employee sections">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold ${
              section === tab.id
                ? "bg-brand text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {section === "employees" && (
        <div className="space-y-6">
          {showEmployeeForm && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 font-semibold">
              {editingId ? "Edit Employee" : "Add Employee"}
            </h2>
            <form onSubmit={submitEmployee} className="grid gap-4 md:grid-cols-2">
              <Field label="Employee Name">
                <input
                  required
                  className={inputClass}
                  value={employeeForm.name}
                  onChange={(event) =>
                    setEmployeeForm({ ...employeeForm, name: event.target.value })
                  }
                />
              </Field>
              <Field label="Contact Number">
                <input
                  type="tel"
                  className={inputClass}
                  value={employeeForm.phone}
                  onChange={(event) =>
                    setEmployeeForm({ ...employeeForm, phone: event.target.value })
                  }
                />
              </Field>
              <Field label="Address">
                <input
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
              <div className="flex items-end">
                <button
                  disabled={saving}
                  className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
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
                  className="ml-3 text-sm text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
            </section>
          )}

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
              <div>
                <h2 className="font-semibold">Employee List</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {employees.length} employee{employees.length === 1 ? "" : "s"}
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
                  className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
                >
                  Add Employee
                </button>
              )}
            </div>
            {loading ? (
              <p className="p-6 text-sm text-slate-500">Loading employees...</p>
            ) : employees.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Employee Name</th>
                      <th className="px-4 py-3">Contact Number</th>
                      <th className="px-4 py-3">Address</th>
                      <th className="px-4 py-3">Joining Date</th>
                      <th className="px-4 py-3">Designation</th>
                      <th className="px-4 py-3">Monthly Salary</th>
                      <th className="px-4 py-3">Employee Status</th>
                      <th className="px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {employees.map((employee) => (
                      <tr key={employee.id}>
                        <td className="px-4 py-3 font-medium">{employee.name}</td>
                        <td className="px-4 py-3">{employee.phone || "—"}</td>
                        <td className="max-w-[240px] px-4 py-3">
                          {employee.address || "—"}
                        </td>
                        <td className="px-4 py-3">
                          {dateLabel(employee.joiningDate)}
                        </td>
                        <td className="px-4 py-3">{employee.jobTitle || "—"}</td>
                        <td className="px-4 py-3">
                          {money(employee.monthlySalary)}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={employee.status} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => editEmployee(employee)}
                              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === employee.id}
                              onClick={() => void deleteEmployee(employee)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-300 disabled:cursor-not-allowed disabled:opacity-50"
                            >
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
              <p className="p-8 text-center text-sm text-slate-500">
                No employees yet. Add an employee using the form above.
              </p>
            )}
          </section>
        </div>
      )}

      {section === "salary" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-semibold">Record Monthly Salary</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Paid salaries to date: {money(salaryTotal)}
                </p>
              </div>
            </div>
            <form onSubmit={submitSalary} className="grid gap-4 md:grid-cols-3">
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
              <div className="flex items-end justify-between gap-3">
                <p className="text-sm font-semibold text-slate-700">
                  Net Salary: {money(salaryNet)}
                </p>
                <button
                  disabled={saving || !employees.length}
                  className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Salary"}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-5 font-semibold">
              Salary Payment History
            </div>
            {salaries.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Employee Name</th>
                      <th className="px-4 py-3">Basic Salary</th>
                      <th className="px-4 py-3">Bonus</th>
                      <th className="px-4 py-3">Advance Salary</th>
                      <th className="px-4 py-3">Deductions</th>
                      <th className="px-4 py-3">Net Salary</th>
                      <th className="px-4 py-3">Payment Date</th>
                      <th className="px-4 py-3">Payment Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {salaries.map((salary) => (
                      <tr key={salary.id}>
                        <td className="px-4 py-3 font-medium">
                          {salary.employee.name}
                        </td>
                        <td className="px-4 py-3">{money(salary.basicSalary)}</td>
                        <td className="px-4 py-3">{money(salary.bonus)}</td>
                        <td className="px-4 py-3">
                          {money(salary.advanceSalary)}
                        </td>
                        <td className="px-4 py-3">{money(salary.deductions)}</td>
                        <td className="px-4 py-3 font-semibold">
                          {money(salary.netSalary)}
                        </td>
                        <td className="px-4 py-3">
                          {dateLabel(salary.paymentDate)}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Payment status for ${salary.employee.name}`}
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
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
              <p className="p-8 text-center text-sm text-slate-500">
                No salary payments recorded.
              </p>
            )}
          </section>
        </div>
      )}

      {section === "leaves" && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-4 font-semibold">Record Employee Leave</h2>
            <form onSubmit={submitLeave} className="grid gap-4 md:grid-cols-3">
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
                    setLeaveForm({ ...leaveForm, leaveType: event.target.value })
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
                    setLeaveForm({ ...leaveForm, startDate: event.target.value })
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
                  className={inputClass}
                  value={leaveForm.reason}
                  onChange={(event) =>
                    setLeaveForm({ ...leaveForm, reason: event.target.value })
                  }
                />
              </Field>
              <div className="flex items-end justify-between gap-3">
                <p className="text-sm font-semibold text-slate-700">
                  Total Leave Days: {leaveDays}
                </p>
                <button
                  disabled={saving || !employees.length || !leaveDays}
                  className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Leave"}
                </button>
              </div>
            </form>
          </section>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 p-5 font-semibold">
              Leave Requests
            </div>
            {leaves.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Employee Name</th>
                      <th className="px-4 py-3">Leave Type</th>
                      <th className="px-4 py-3">Leave Start Date</th>
                      <th className="px-4 py-3">Leave End Date</th>
                      <th className="px-4 py-3">Total Leave Days</th>
                      <th className="px-4 py-3">Reason</th>
                      <th className="px-4 py-3">Approval Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leaves.map((leave) => (
                      <tr key={leave.id}>
                        <td className="px-4 py-3 font-medium">
                          {leave.employee.name}
                        </td>
                        <td className="px-4 py-3">{leave.leaveType}</td>
                        <td className="px-4 py-3">{dateLabel(leave.startDate)}</td>
                        <td className="px-4 py-3">{dateLabel(leave.endDate)}</td>
                        <td className="px-4 py-3">{leave.totalDays}</td>
                        <td className="max-w-[220px] px-4 py-3">
                          {leave.reason || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <select
                            aria-label={`Approval status for ${leave.employee.name}`}
                            className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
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
              <p className="p-8 text-center text-sm text-slate-500">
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
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        status === "ACTIVE"
          ? "bg-emerald-50 text-emerald-700"
          : "bg-slate-100 text-slate-600"
      }`}
    >
      {status === "ACTIVE" ? "Active" : "Inactive"}
    </span>
  );
}
