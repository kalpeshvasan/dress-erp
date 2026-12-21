"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import { api, apiRequest } from "@/lib/api";

type OrderStatus =
  | "NEW"
  | "CONFIRMED"
  | "IN_PRODUCTION"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";

type Order = {
  id: string;
  orderNumber: string;
  orderDate: string;
  createdAt: string;
  deliveryDate?: string | null;
  dueDate?: string | null;
  deliveryAddress?: string | null;
  status: OrderStatus;
  totalAmount: number | string;
  notes?: string | null;
  referenceImages: string[];
  customer: { name: string; phone?: string | null; address?: string | null };
  items: {
    quantity: number;
    unitPrice: number | string;
    dress: { name: string; dressCode: string };
  }[];
  payments: { amount: number | string; mode: string }[];
};
type Dress = {
  id: string;
  dressCode: string;
  name: string;
  sellingPrice: number | string;
};
type EditLine = { dressCode: string; quantity: string; unitPrice: string };
type EditOrderForm = {
  name: string;
  phone: string;
  address: string;
  orderDate: string;
  deliveryDate: string;
  dueDate: string;
  deliveryAddress: string;
  status: OrderStatus;
  notes: string;
  items: EditLine[];
};
type UpdateOrderPayload = {
  customer: { name: string; phone: string; address: string };
  orderDate: string;
  deliveryDate?: string;
  dueDate?: string;
  deliveryAddress: string;
  status: OrderStatus;
  notes: string;
  items: { dressCode: string; quantity: number; unitPrice: number }[];
};

const statuses: OrderStatus[] = [
  "NEW",
  "CONFIRMED",
  "IN_PRODUCTION",
  "READY",
  "DELIVERED",
  "CANCELLED",
];
const labels: Record<OrderStatus, string> = {
  NEW: "Pending",
  CONFIRMED: "Confirmed",
  IN_PRODUCTION: "In production",
  READY: "Ready",
  DELIVERED: "Completed",
  CANCELLED: "Cancelled",
};
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const amount = (value: number | string) => Number(value) || 0;
const money = (value: number) => currency.format(value);

function localDate(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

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

function paymentTotal(order: Order) {
  return order.payments.reduce((total, payment) => total + amount(payment.amount), 0);
}

function orderGroup(status: OrderStatus) {
  if (status === "DELIVERED") return "completed";
  if (status === "CANCELLED") return "cancelled";
  return "pending";
}

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [dresses, setDresses] = useState<Dress[]>([]);
  const [error, setError] = useState("");
  const [view, setView] = useState<"all" | "pending" | "completed" | "cancelled">("all");
  const [partyFilter, setPartyFilter] = useState("");
  const [deliveryFilter, setDeliveryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState<string | null>(null);

  const loadOrders = useCallback(() => {
    setError("");
    return api<Order[]>("/orders")
      .then(setOrders)
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : "Unable to load orders"),
      );
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    api<{ data: Dress[] }>("/dresses?limit=100")
      .then((response) => setDresses(response.data))
      .catch((cause) =>
        setError(
          cause instanceof Error
            ? cause.message
            : "Unable to load dress catalogue",
        ),
      );
  }, []);

  const counts = useMemo(
    () => ({
      all: orders.length,
      pending: orders.filter((order) => orderGroup(order.status) === "pending").length,
      completed: orders.filter((order) => orderGroup(order.status) === "completed").length,
      cancelled: orders.filter((order) => orderGroup(order.status) === "cancelled").length,
    }),
    [orders],
  );

  const visibleOrders = useMemo(() => {
    const party = partyFilter.trim().toLowerCase();
    return orders.filter((order) => {
      if (view !== "all" && orderGroup(order.status) !== view) return false;
      if (party && !order.customer.name.toLowerCase().includes(party)) return false;
      if (deliveryFilter && localDate(order.deliveryDate) !== deliveryFilter) return false;
      if (statusFilter && order.status !== statusFilter) return false;
      return true;
    });
  }, [orders, view, partyFilter, deliveryFilter, statusFilter]);

  const updateStatus = async (orderId: string, status: OrderStatus) => {
    setSavingStatus(orderId);
    setError("");
    try {
      await apiRequest(`/orders/${orderId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadOrders();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update order");
    } finally {
      setSavingStatus(null);
    }
  };

  const saveOrder = async (orderId: string, payload: UpdateOrderPayload) => {
    setError("");
    try {
      await apiRequest(`/orders/${orderId}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      });
      await loadOrders();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to update order");
      return false;
    }
  };

  const deleteOrder = async (orderId: string) => {
    setError("");
    try {
      await apiRequest(`/orders/${orderId}`, { method: "DELETE" });
      setExpandedOrder(null);
      await loadOrders();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to delete order");
    }
  };

  const tabs = [
    ["all", "All orders"],
    ["pending", "Pending"],
    ["completed", "Completed"],
    ["cancelled", "Cancelled"],
  ] as const;

  return (
    <AppShell>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">ERP module</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Orders</h1>
          <p className="mt-2 text-slate-500">
            Manage customer orders, delivery schedules, and payment balances.
          </p>
        </div>
        <Link
          href="/orders/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:opacity-90"
        >
          <Plus size={18} />
          Create New Order
        </Link>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Could not complete request: {error}. Please check the backend and try again.
        </p>
      )}

      <div className="mb-5 flex flex-wrap gap-2 border-b border-slate-200">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`-mb-px border-b-2 px-4 py-3 text-sm font-medium ${
              view === key
                ? "border-brand text-brand"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {label}
            <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      <div className="mb-4 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-3">
        <label className="relative block">
          <span className="mb-1 block text-xs font-medium text-slate-500">Party name</span>
          <Search size={16} className="absolute left-3 top-9 text-slate-400" />
          <input
            value={partyFilter}
            onChange={(event) => setPartyFilter(event.target.value)}
            placeholder="Search customer or shop"
            className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-500">Delivery date</span>
          <input
            type="date"
            value={deliveryFilter}
            onChange={(event) => setDeliveryFilter(event.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-500">Order status</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            {statuses.map((status) => (
              <option key={status} value={status}>
                {labels[status]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">
            {tabs.find(([key]) => key === view)?.[1]}
          </h2>
          <span className="text-sm text-slate-500">{visibleOrders.length} orders</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1250px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                {[
                  "",
                  "Order ID",
                  "Party Name",
                  "Contact",
                  "Order Date",
                  "Delivery Date",
                  "Total Dresses",
                  "Total Cost",
                  "Advance",
                  "Remaining",
                  "Status",
                ].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleOrders.map((order) => {
                const advance = paymentTotal(order);
                const remaining = Math.max(0, amount(order.totalAmount) - advance);
                const totalDresses = order.items.reduce(
                  (total, item) => total + item.quantity,
                  0,
                );
                const expanded = expandedOrder === order.id;
                return (
                  <FragmentRow
                    key={order.id}
                    order={order}
                    expanded={expanded}
                    advance={advance}
                    remaining={remaining}
                    totalDresses={totalDresses}
                    dresses={dresses}
                    savingStatus={savingStatus === order.id}
                    onToggle={() => setExpandedOrder(expanded ? null : order.id)}
                    onStatusChange={(status) => void updateStatus(order.id, status)}
                    onSave={(payload) => saveOrder(order.id, payload)}
                    onDelete={() => void deleteOrder(order.id)}
                  />
                );
              })}
              {!visibleOrders.length && (
                <tr>
                  <td colSpan={11} className="px-5 py-12 text-center text-slate-500">
                    No orders match these filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}

function FragmentRow({
  order,
  expanded,
  advance,
  remaining,
  totalDresses,
  dresses,
  savingStatus,
  onToggle,
  onStatusChange,
  onSave,
  onDelete,
}: {
  order: Order;
  expanded: boolean;
  advance: number;
  remaining: number;
  totalDresses: number;
  dresses: Dress[];
  savingStatus: boolean;
  onToggle: () => void;
  onStatusChange: (status: OrderStatus) => void;
  onSave: (payload: UpdateOrderPayload) => Promise<boolean>;
  onDelete: () => void;
}) {
  const group = orderGroup(order.status);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<EditOrderForm>(() => ({
    name: order.customer.name,
    phone: order.customer.phone ?? "",
    address: order.customer.address ?? "",
    orderDate: localDate(order.orderDate),
    deliveryDate: localDate(order.deliveryDate),
    dueDate: localDate(order.dueDate ?? order.deliveryDate),
    deliveryAddress: order.deliveryAddress ?? "",
    status: order.status,
    notes: order.notes ?? "",
    items: order.items.map((item) => ({
      dressCode: item.dress.dressCode,
      quantity: String(item.quantity),
      unitPrice: String(item.unitPrice),
    })),
  }));
  const [editError, setEditError] = useState("");
  const [saving, setSaving] = useState(false);
  const editTotal = editForm.items.reduce(
    (total, item) => total + amount(item.quantity) * amount(item.unitPrice),
    0,
  );

  const updateEditField = <K extends keyof EditOrderForm>(
    key: K,
    value: EditOrderForm[K],
  ) => setEditForm((current) => ({ ...current, [key]: value }));

  const updateEditLine = (
    index: number,
    key: keyof EditLine,
    value: string,
  ) => {
    setEditForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        if (key === "dressCode") {
          const dress = dresses.find((entry) => entry.dressCode === value);
          return {
            ...item,
            dressCode: value,
            unitPrice: dress ? String(dress.sellingPrice) : "",
          };
        }
        return { ...item, [key]: value };
      }),
    }));
  };

  const submitEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setEditError("");
    if (!editForm.items.length || editForm.items.some(
      (item) => !item.dressCode || !Number.isInteger(Number(item.quantity)) || amount(item.quantity) < 1,
    )) {
      setEditError("Add at least one dress line with a valid quantity.");
      return;
    }
    if (editTotal < advance) {
      setEditError("The order total cannot be less than payments already received.");
      return;
    }

    setSaving(true);
    const saved = await onSave({
      customer: {
        name: editForm.name.trim(),
        phone: editForm.phone.trim(),
        address: editForm.address.trim(),
      },
      orderDate: new Date(`${editForm.orderDate}T00:00:00`).toISOString(),
      deliveryDate: editForm.deliveryDate
        ? new Date(`${editForm.deliveryDate}T00:00:00`).toISOString()
        : undefined,
      dueDate: editForm.dueDate
        ? new Date(`${editForm.dueDate}T00:00:00`).toISOString()
        : undefined,
      deliveryAddress: editForm.deliveryAddress.trim(),
      status: editForm.status,
      notes: editForm.notes.trim(),
      items: editForm.items.map((item) => ({
        dressCode: item.dressCode,
        quantity: Number(item.quantity),
        unitPrice: amount(item.unitPrice),
      })),
    });
    setSaving(false);
    if (saved) setEditing(false);
  };

  return (
    <>
      <tr className="text-slate-700 hover:bg-slate-50">
        <td className="px-4 py-3">
          <button
            type="button"
            onClick={onToggle}
            aria-label={`${expanded ? "Hide" : "Show"} details for ${order.orderNumber}`}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            {expanded ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
          </button>
        </td>
        <td className="px-4 py-3 font-semibold text-slate-900">{order.orderNumber}</td>
        <td className="px-4 py-3">{order.customer.name}</td>
        <td className="px-4 py-3">{order.customer.phone || "—"}</td>
        <td className="px-4 py-3">{displayDate(order.createdAt || order.orderDate)}</td>
        <td className="px-4 py-3">{displayDate(order.deliveryDate)}</td>
        <td className="px-4 py-3">{totalDresses}</td>
        <td className="px-4 py-3">{money(amount(order.totalAmount))}</td>
        <td className="px-4 py-3">{money(advance)}</td>
        <td className="px-4 py-3 font-medium text-rose-600">{money(remaining)}</td>
        <td className="px-4 py-3">
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
              group === "completed"
                ? "bg-emerald-50 text-emerald-700"
                : group === "cancelled"
                  ? "bg-rose-50 text-rose-700"
                  : "bg-amber-50 text-amber-700"
            }`}
          >
            {group === "pending"
              ? "Pending"
              : group === "completed"
                ? "Completed"
                : "Cancelled"}
          </span>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-slate-50">
          <td colSpan={11} className="px-6 py-5">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Manage {order.orderNumber}
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditError("");
                    setEditForm({
                      name: order.customer.name,
                      phone: order.customer.phone ?? "",
                      address: order.customer.address ?? "",
                      orderDate: localDate(order.orderDate),
                      deliveryDate: localDate(order.deliveryDate),
                      dueDate: localDate(order.dueDate ?? order.deliveryDate),
                      deliveryAddress: order.deliveryAddress ?? "",
                      status: order.status,
                      notes: order.notes ?? "",
                      items: order.items.map((item) => ({
                        dressCode: item.dress.dressCode,
                        quantity: String(item.quantity),
                        unitPrice: String(item.unitPrice),
                      })),
                    });
                    setEditing((current) => !current);
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {editing ? <X size={15} /> : <Pencil size={15} />}
                  {editing ? "Cancel edit" : "Edit order"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      window.confirm(
                        `Delete ${order.orderNumber}? This cannot be undone. Orders with payment records cannot be deleted; cancel them instead.`,
                      )
                    ) {
                      onDelete();
                    }
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 size={15} />
                  Delete order
                </button>
              </div>
            </div>

            {editing ? (
              <form onSubmit={submitEdit} className="space-y-5">
                {editError && (
                  <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-700">
                    {editError}
                  </p>
                )}
                <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3">
                  <label className="text-xs font-medium text-slate-600">
                    Party Name *
                    <input
                      required
                      value={editForm.name}
                      onChange={(event) => updateEditField("name", event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-600">
                    Contact
                    <input
                      value={editForm.phone}
                      onChange={(event) => updateEditField("phone", event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-600">
                    Location
                    <input
                      value={editForm.address}
                      onChange={(event) => updateEditField("address", event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-600">
                    Order Date
                    <input
                      required
                      type="date"
                      value={editForm.orderDate}
                      onChange={(event) => updateEditField("orderDate", event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-600">
                    Delivery Date
                    <input
                      type="date"
                      value={editForm.deliveryDate}
                      onChange={(event) => updateEditField("deliveryDate", event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-600">
                    Payment Due Date
                    <input
                      type="date"
                      value={editForm.dueDate}
                      onChange={(event) => updateEditField("dueDate", event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs font-medium text-slate-600">
                    Delivery Address
                    <input
                      value={editForm.deliveryAddress}
                      onChange={(event) => updateEditField("deliveryAddress", event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-sm font-semibold text-slate-900">Dress items</h4>
                    <button
                      type="button"
                      onClick={() =>
                        updateEditField("items", [
                          ...editForm.items,
                          { dressCode: "", quantity: "1", unitPrice: "" },
                        ])
                      }
                      className="text-sm font-medium text-indigo-700 hover:text-indigo-900"
                    >
                      + Add dress
                    </button>
                  </div>
                  <div className="space-y-3">
                    {editForm.items.map((item, index) => {
                      const currentDress = order.items.find(
                        (entry) => entry.dress.dressCode === item.dressCode,
                      )?.dress;
                      return (
                        <div
                          key={index}
                          className="grid gap-3 sm:grid-cols-[1.4fr_0.7fr_1fr_auto]"
                        >
                          <label className="text-xs font-medium text-slate-600">
                            Dress
                            <select
                              required
                              value={item.dressCode}
                              onChange={(event) =>
                                updateEditLine(index, "dressCode", event.target.value)
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            >
                              <option value="">Select dress</option>
                              {!dresses.some((dress) => dress.dressCode === item.dressCode) &&
                                item.dressCode && (
                                  <option value={item.dressCode}>
                                    {item.dressCode} — {currentDress?.name ?? ""}
                                  </option>
                                )}
                              {dresses.map((dress) => (
                                <option key={dress.id} value={dress.dressCode}>
                                  {dress.dressCode} — {dress.name}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="text-xs font-medium text-slate-600">
                            Quantity
                            <input
                              required
                              min="1"
                              step="1"
                              type="number"
                              value={item.quantity}
                              onChange={(event) =>
                                updateEditLine(index, "quantity", event.target.value)
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            />
                          </label>
                          <label className="text-xs font-medium text-slate-600">
                            Per dress cost
                            <input
                              required
                              min="0"
                              step="0.01"
                              type="number"
                              value={item.unitPrice}
                              onChange={(event) =>
                                updateEditLine(index, "unitPrice", event.target.value)
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                            />
                          </label>
                          <button
                            type="button"
                            disabled={editForm.items.length === 1}
                            onClick={() =>
                              updateEditField(
                                "items",
                                editForm.items.filter((_, itemIndex) => itemIndex !== index),
                              )
                            }
                            className="self-end rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 disabled:opacity-40"
                          >
                            Remove
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-4 text-sm font-semibold text-slate-900">
                    Updated order total: {money(editTotal)}
                  </p>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <label className="text-xs font-medium text-slate-600">
                    Order / production status
                    <select
                      value={editForm.status}
                      onChange={(event) => {
                        const selected = statuses.find(
                          (status) => status === event.target.value,
                        );
                        if (selected) updateEditField("status", selected);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
                    <p className="text-xs font-medium text-slate-500">Recorded payments</p>
                    <p className="mt-1 font-semibold text-slate-900">
                      {money(advance)} received · {money(Math.max(0, editTotal - advance))} remaining
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Payment history is preserved and cannot be changed here.
                    </p>
                  </div>
                </div>
                <label className="block text-xs font-medium text-slate-600">
                  Special instructions
                  <textarea
                    rows={3}
                    value={editForm.notes}
                    onChange={(event) => updateEditField("notes", event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  >
                    <Save size={15} />
                    {saving ? "Saving…" : "Save changes"}
                  </button>
                </div>
              </form>
            ) : (
            <div className="grid gap-5 lg:grid-cols-3">
              <div>
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Party & delivery</h3>
                <dl className="space-y-2 text-sm">
                  <Detail label="Party" value={order.customer.name} />
                  <Detail label="Contact" value={order.customer.phone || "—"} />
                  <Detail label="Location" value={order.customer.address || "—"} />
                  <Detail label="Delivery address" value={order.deliveryAddress || "—"} />
                  <Detail label="Delivery date" value={displayDate(order.deliveryDate)} />
                </dl>
              </div>
              <div>
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Dress-wise details</h3>
                <div className="space-y-2">
                  {order.items.map((item, index) => (
                    <div
                      key={`${item.dress.dressCode}-${index}`}
                      className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <span>
                        <span className="font-medium text-slate-900">{item.dress.dressCode}</span>
                        <span className="ml-2 text-slate-600">{item.dress.name}</span>
                      </span>
                      <span className="text-slate-600">
                        {item.quantity} × {money(amount(item.unitPrice))} ={" "}
                        {money(item.quantity * amount(item.unitPrice))}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Payments & status</h3>
                <dl className="mb-4 space-y-2 text-sm">
                  <Detail label="Total cost" value={money(amount(order.totalAmount))} />
                  <Detail label="Advance payment" value={money(advance)} />
                  <Detail label="Remaining payment" value={money(remaining)} />
                  <Detail
                    label="Payment status"
                    value={remaining === 0 ? "Paid" : advance > 0 ? "Partially paid" : "Unpaid"}
                  />
                  <Detail label="Production status" value={order.status.replaceAll("_", " ")} />
                  <Detail
                    label="Order status"
                    value={group === "pending" ? "Pending" : labels[order.status]}
                  />
                </dl>
                <label className="block text-xs font-medium text-slate-500">
                  Update production / order status
                  <select
                    value={order.status}
                    onChange={(event) => {
                      const selected = statuses.find(
                        (status) => status === event.target.value,
                      );
                      if (selected) onStatusChange(selected);
                    }}
                    disabled={savingStatus}
                    className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 disabled:opacity-60"
                  >
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            )}
            {(order.notes || order.referenceImages.length > 0) && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                {order.notes && (
                  <p className="whitespace-pre-wrap text-sm text-slate-700">
                    <span className="font-semibold">Special instructions: </span>
                    {order.notes}
                  </p>
                )}
                {!!order.referenceImages.length && (
                  <div className="mt-3 flex flex-wrap gap-3">
                    {order.referenceImages.map((url) => (
                      <a key={url} href={url} target="_blank" rel="noreferrer">
                        <img
                          src={url}
                          alt={`Reference for ${order.orderNumber}`}
                          className="h-20 w-20 rounded-lg border border-slate-200 object-cover"
                        />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-3">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right font-medium text-slate-800">{value}</dd>
    </div>
  );
}
