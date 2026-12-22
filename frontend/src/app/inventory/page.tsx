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
  ArrowLeftRight,
  Boxes,
  CheckCircle2,
  Clock3,
  History,
  ImagePlus,
  PackagePlus,
  Pencil,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "@/components/AppShell";
import PageHeader from "@/components/PageHeader";
import { api, apiRequest } from "@/lib/api";

type StockRow = {
  id: string;
  dressCode: string;
  name: string;
  category?: string | null;
  size?: string | null;
  description?: string | null;
  manufacturingCost: number | string;
  sellingPrice: number | string;
  imageUrl?: string | null;
  imageUrls: string[];
  manufacturingDate?: string | null;
  stockAddedDate?: string | null;
  inventory?: {
    availableQuantity: number;
    reservedQuantity: number;
    minimumQuantity: number;
  } | null;
};

type Movement = {
  id: string;
  type: string;
  quantity: number;
  reference?: string | null;
  note?: string | null;
  supplierName?: string | null;
  unitCost?: number | string | null;
  createdAt: string;
  dress: { id: string; dressCode: string; name: string };
};

type InventoryResponse = {
  summary: {
    totalDressDesigns: number;
    totalAvailableDresses: number;
    reservedDresses: number;
    soldDresses: number;
    lowStockDresses: number;
  };
  stock: StockRow[];
  movements: Movement[];
};

type StockForm = {
  dressCode: string;
  name: string;
  category: string;
  size: string;
  quantity: string;
  unitCost: string;
  sellingPrice: string;
  supplierName: string;
  stockEntryDate: string;
  manufacturingDate: string;
  description: string;
};

type StockEditForm = {
  dressCode: string;
  name: string;
  category: string;
  size: string;
  availableQuantity: string;
  unitCost: string;
  sellingPrice: string;
  description: string;
};

type MovementForm = {
  dressId: string;
  type: "RESERVED" | "SALE" | "DAMAGE" | "RETURN" | "ADJUSTMENT" | "RELEASED";
  quantity: string;
  reference: string;
  note: string;
};

const initialStockForm = (): StockForm => ({
  dressCode: "",
  name: "",
  category: "",
  size: "",
  quantity: "1",
  unitCost: "",
  sellingPrice: "",
  supplierName: "",
  stockEntryDate: new Date().toISOString().slice(0, 10),
  manufacturingDate: "",
  description: "",
});

const initialMovementForm = (): MovementForm => ({
  dressId: "",
  type: "RESERVED",
  quantity: "1",
  reference: "",
  note: "",
});

const movementLabels: Record<string, string> = {
  OPENING: "Opening stock",
  PURCHASE: "New stock",
  PRODUCTION: "Production",
  SALE: "Sold",
  RESERVED: "Reserved for order",
  RELEASED: "Reservation released",
  RETURN: "Returned",
  DAMAGE: "Damaged",
  ADJUSTMENT: "Stock adjustment",
};

const movementStyles: Record<string, string> = {
  PURCHASE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  OPENING: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  PRODUCTION: "bg-sky-50 text-sky-700 ring-sky-600/20",
  SALE: "bg-violet-50 text-violet-700 ring-violet-600/20",
  RESERVED: "bg-amber-50 text-amber-700 ring-amber-600/20",
  RELEASED: "bg-slate-100 text-slate-700 ring-slate-600/15",
  RETURN: "bg-teal-50 text-teal-700 ring-teal-600/20",
  DAMAGE: "bg-rose-50 text-rose-700 ring-rose-600/20",
  ADJUSTMENT: "bg-orange-50 text-orange-700 ring-orange-600/20",
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const money = (value: number | string | null | undefined) =>
  currency.format(Number(value) || 0);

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

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  bar,
}: {
  label: string;
  value: number;
  icon: typeof Boxes;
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
      <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">
        {value.toLocaleString("en-IN")}
      </p>
    </div>
  );
}

export default function Page() {
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingStock, setSavingStock] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [savingMovement, setSavingMovement] = useState(false);
  const [stockForm, setStockForm] = useState<StockForm>(initialStockForm);
  const [showStockForm, setShowStockForm] = useState(false);
  const [editingStock, setEditingStock] = useState<{
    id: string;
    form: StockEditForm;
  } | null>(null);
  const [movementForm, setMovementForm] =
    useState<MovementForm>(initialMovementForm);
  const [images, setImages] = useState<File[]>([]);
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

  const loadInventory = useCallback(async () => {
    setError("");
    try {
      const response = await api<InventoryResponse>("/inventory");
      setData(response);
      setMovementForm((current) => ({
        ...current,
        dressId: current.dressId || response.stock[0]?.id || "",
      }));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to load inventory",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInventory();
  }, [loadInventory]);

  const totalCost = useMemo(
    () => (Number(stockForm.quantity) || 0) * (Number(stockForm.unitCost) || 0),
    [stockForm.quantity, stockForm.unitCost],
  );

  async function addStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingStock(true);
    setError("");
    try {
      const imageUrls: string[] = [];
      for (const image of images) {
        const formData = new FormData();
        formData.append("image", image);
        const uploaded = await apiRequest<{ imageUrl: string }>(
          "/dresses/upload-image",
          { method: "POST", body: formData },
        );
        imageUrls.push(uploaded.imageUrl);
      }

      await apiRequest("/inventory/stock", {
        method: "POST",
        body: JSON.stringify({
          ...stockForm,
          size: stockForm.size || undefined,
          quantity: Number(stockForm.quantity),
          unitCost: Number(stockForm.unitCost),
          sellingPrice: stockForm.sellingPrice
            ? Number(stockForm.sellingPrice)
            : undefined,
          category: stockForm.category || undefined,
          description: stockForm.description || undefined,
          manufacturingDate: stockForm.manufacturingDate || undefined,
          imageUrls,
        }),
      });
      setStockForm(initialStockForm());
      setImages([]);
      setShowStockForm(false);
      await loadInventory();
      showToast("Stock entry added to inventory.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to add stock");
    } finally {
      setSavingStock(false);
    }
  }

  function startEditingStock(dress: StockRow) {
    setEditingStock({
      id: dress.id,
      form: {
        dressCode: dress.dressCode,
        name: dress.name,
        category: dress.category ?? "",
        size: dress.size ?? "",
        availableQuantity: String(dress.inventory?.availableQuantity ?? 0),
        unitCost: String(dress.manufacturingCost),
        sellingPrice: String(dress.sellingPrice),
        description: dress.description ?? "",
      },
    });
    setError("");
  }

  async function saveStockEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingStock) return;
    setSavingEdit(true);
    setError("");
    try {
      await apiRequest(`/inventory/${editingStock.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          ...editingStock.form,
          size: editingStock.form.size || null,
          category: editingStock.form.category || null,
          description: editingStock.form.description || null,
          availableQuantity: Number(editingStock.form.availableQuantity),
          unitCost: Number(editingStock.form.unitCost),
          sellingPrice: Number(editingStock.form.sellingPrice),
        }),
      });
      setEditingStock(null);
      await loadInventory();
      showToast("Inventory item updated.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to update inventory",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteStock(dress: StockRow) {
    if (
      !window.confirm(
        `Archive ${dress.dressCode} (${dress.name}) from active inventory? Historical order and stock records will be retained.`,
      )
    ) {
      return;
    }

    setDeletingId(dress.id);
    setError("");
    try {
      await apiRequest(`/inventory/${dress.id}`, { method: "DELETE" });
      if (editingStock?.id === dress.id) setEditingStock(null);
      await loadInventory();
      showToast("Inventory item archived.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to archive inventory",
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function recordMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingMovement(true);
    setError("");
    try {
      await apiRequest("/inventory/movements", {
        method: "POST",
        body: JSON.stringify({
          ...movementForm,
          quantity: Number(movementForm.quantity),
          reference: movementForm.reference || undefined,
          note: movementForm.note || undefined,
        }),
      });
      setMovementForm((current) => ({
        ...initialMovementForm(),
        dressId: current.dressId,
      }));
      await loadInventory();
      showToast("Stock movement recorded.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to record movement",
      );
    } finally {
      setSavingMovement(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10";
  const labelClass =
    "mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500";

  return (
    <AppShell>
      {/* Toast */}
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
        eyebrow="Warehouse · Stock & Movements"
        title="Inventory"
        description="Manage dress stock, order reservations, sales, and chronological history."
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm">
          <Boxes size={14} className="text-indigo-600" />
          {data?.stock.length ?? 0} dress designs
        </div>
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

      {/* KPI Strip */}
      <section
        aria-label="Inventory summary"
        className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        <StatCard
          label="Dress Designs"
          value={data?.summary.totalDressDesigns ?? 0}
          icon={Boxes}
          tone="text-slate-700 bg-slate-100"
          bar="bg-slate-700"
        />
        <StatCard
          label="Available Stock"
          value={data?.summary.totalAvailableDresses ?? 0}
          icon={CheckCircle2}
          tone="text-emerald-700 bg-emerald-50"
          bar="bg-emerald-500"
        />
        <StatCard
          label="Reserved"
          value={data?.summary.reservedDresses ?? 0}
          icon={Clock3}
          tone="text-amber-700 bg-amber-50"
          bar="bg-amber-500"
        />
        <StatCard
          label="Sold"
          value={data?.summary.soldDresses ?? 0}
          icon={ShoppingBag}
          tone="text-indigo-700 bg-indigo-50"
          bar="bg-indigo-500"
        />
        <StatCard
          label="Low Stock"
          value={data?.summary.lowStockDresses ?? 0}
          icon={AlertTriangle}
          tone="text-rose-700 bg-rose-50"
          bar="bg-rose-500"
        />
      </section>

      <div className="mb-5 flex justify-end">
        <button
          type="button"
          onClick={() => setShowStockForm((visible) => !visible)}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          {showStockForm ? <X size={16} /> : <Plus size={16} />}
          {showStockForm ? "Close stock form" : "Add stock"}
        </button>
      </div>

      {/* New Stock Form */}
      {showStockForm && (
      <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-6 py-4 text-white">
          <span className="rounded-xl bg-white/10 p-2">
            <PackagePlus size={18} />
          </span>
          <div>
            <h2 className="text-base font-semibold">New Stock Entry</h2>
            <p className="text-xs text-slate-300">
              Add stock to a new dress design or replenish an existing dress
              code.
            </p>
          </div>
        </div>

        <form
          onSubmit={addStock}
          className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4"
        >
          <label>
            <span className={labelClass}>Dress Code *</span>
            <input
              required
              placeholder="e.g. DRS-201"
              value={stockForm.dressCode}
              onChange={(event) =>
                setStockForm({ ...stockForm, dressCode: event.target.value })
              }
              className={`${inputClass} font-mono`}
            />
          </label>

          <label>
            <span className={labelClass}>Dress Name *</span>
            <input
              required
              placeholder="e.g. Velvet Sharara Set"
              value={stockForm.name}
              onChange={(event) =>
                setStockForm({ ...stockForm, name: event.target.value })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Dress Category</span>
            <input
              placeholder="e.g. Sharara, Kurti"
              value={stockForm.category}
              onChange={(event) =>
                setStockForm({ ...stockForm, category: event.target.value })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Size</span>
            <select
              value={stockForm.size}
              onChange={(event) =>
                setStockForm({ ...stockForm, size: event.target.value })
              }
              className={inputClass}
            >
              <option value="">Select size</option>
              <option value="S">S</option>
              <option value="M">M</option>
              <option value="L">L</option>
              <option value="XL">XL</option>
              <option value="XXL">XXL</option>
              <option value="Free Size">Free Size</option>
            </select>
          </label>

          <label>
            <span className={labelClass}>Quantity *</span>
            <input
              required
              min="1"
              step="1"
              type="number"
              value={stockForm.quantity}
              onChange={(event) =>
                setStockForm({ ...stockForm, quantity: event.target.value })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Cost Per Dress *</span>
            <input
              required
              min="0"
              step="0.01"
              type="number"
              value={stockForm.unitCost}
              onChange={(event) =>
                setStockForm({ ...stockForm, unitCost: event.target.value })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Selling Price (optional)</span>
            <input
              min="0"
              step="0.01"
              type="number"
              value={stockForm.sellingPrice}
              onChange={(event) =>
                setStockForm({
                  ...stockForm,
                  sellingPrice: event.target.value,
                })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Total Cost</span>
            <input
              readOnly
              value={money(totalCost)}
              className={`${inputClass} bg-slate-100/80 font-semibold text-slate-700`}
            />
          </label>

          <label>
            <span className={labelClass}>Supplier Name *</span>
            <input
              required
              placeholder="e.g. Surat Mill"
              value={stockForm.supplierName}
              onChange={(event) =>
                setStockForm({ ...stockForm, supplierName: event.target.value })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Stock Entry Date *</span>
            <input
              required
              type="date"
              value={stockForm.stockEntryDate}
              onChange={(event) =>
                setStockForm({
                  ...stockForm,
                  stockEntryDate: event.target.value,
                })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Manufacturing Date</span>
            <input
              type="date"
              value={stockForm.manufacturingDate}
              onChange={(event) =>
                setStockForm({
                  ...stockForm,
                  manufacturingDate: event.target.value,
                })
              }
              className={inputClass}
            />
          </label>

          <div className="sm:col-span-2">
            <span className={labelClass}>Upload Dress Images</span>
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-2.5 text-sm text-slate-600 transition hover:border-slate-400 hover:bg-slate-50">
              <span className="flex items-center gap-2">
                <ImagePlus size={16} className="text-slate-500" />
                {images.length > 0
                  ? `${images.length} image${images.length === 1 ? "" : "s"} selected`
                  : "Choose JPEG, PNG, or WebP files"}
              </span>
              <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 shadow-2xs ring-1 ring-slate-200">
                Browse
              </span>
              <input
                accept="image/jpeg,image/png,image/webp"
                multiple
                type="file"
                onChange={(event) =>
                  setImages(Array.from(event.target.files ?? []))
                }
                className="sr-only"
              />
            </label>
          </div>

          <label className="sm:col-span-2 xl:col-span-4">
            <span className={labelClass}>Description</span>
            <textarea
              rows={2}
              placeholder="Fabric notes, embroidery details, or batch remarks..."
              value={stockForm.description}
              onChange={(event) =>
                setStockForm({ ...stockForm, description: event.target.value })
              }
              className={inputClass}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 sm:col-span-2 xl:col-span-4">
            <p className="text-sm text-slate-600">
              Calculated total:{" "}
              <strong className="text-slate-900">{money(totalCost)}</strong>
            </p>
            <button
              type="button"
              onClick={() => {
                setShowStockForm(false);
                setStockForm(initialStockForm());
                setImages([]);
              }}
              disabled={savingStock}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              disabled={savingStock}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingStock && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              )}
              {savingStock ? "Saving..." : "Add stock"}
            </button>
          </div>
        </form>
      </section>
      )}

      {/* Current Stock Table */}
      <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Current Stock Catalogue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Available stock by size, with item details and actions.
            </p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {data?.stock.length ?? 0} styles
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
        ) : !data?.stock.length ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No stock yet. Add a stock entry above to get started.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Dress Code / Name</th>
                  <th className="px-4 py-3.5">No. of Items</th>
                  <th className="px-4 py-3.5">Available M</th>
                  <th className="px-4 py-3.5">Available XL</th>
                  <th className="px-4 py-3.5">Available XXL</th>
                  <th className="px-4 py-3.5">Purchase Cost</th>
                  <th className="px-4 py-3.5">Selling Price</th>
                  <th className="px-6 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.stock.map((dress) => {
                  const available = dress.inventory?.availableQuantity ?? 0;
                  const minimum = dress.inventory?.minimumQuantity ?? 0;
                  const isLow = available <= minimum;
                  const size = dress.size?.trim().toUpperCase();
                  const totalItems =
                    available + (dress.inventory?.reservedQuantity ?? 0);

                  return (
                    <tr
                      key={dress.id}
                      className="align-middle transition-colors hover:bg-slate-50/90"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">
                          {dress.name}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          {dress.dressCode}
                        </p>
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-900">
                        {totalItems}
                      </td>
                      {(["M", "XL", "XXL"] as const).map((availableSize) => (
                        <td key={availableSize} className="px-4 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                              isLow && size === availableSize
                                ? "bg-amber-50 text-amber-700 ring-amber-600/20"
                                : "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                            }`}
                          >
                            {size === availableSize ? available : 0}
                          </span>
                        </td>
                      ))}
                      <td className="px-4 py-4 text-slate-700">
                        {money(dress.manufacturingCost)}
                      </td>
                      <td className="px-4 py-4 font-semibold text-slate-900">
                        {money(dress.sellingPrice)}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditingStock(dress)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            <Pencil size={13} />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteStock(dress)}
                            disabled={deletingId === dress.id}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                          >
                            <Trash2 size={13} />
                            {deletingId === dress.id ? "Archiving..." : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editingStock && (
        <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Edit Inventory Item
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Quantity changes are recorded as stock adjustments.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setEditingStock(null)}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Close edit form"
            >
              <X size={18} />
            </button>
          </div>
          <form
            onSubmit={saveStockEdit}
            className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            {(
              [
                ["dressCode", "Dress Code", true],
                ["name", "Dress Name", true],
                ["category", "Category", false],
              ] as const
            ).map(([field, label, required]) => (
              <label key={field}>
                <span className={labelClass}>{label}</span>
                <input
                  required={required}
                  value={editingStock.form[field]}
                  onChange={(event) =>
                    setEditingStock({
                      ...editingStock,
                      form: {
                        ...editingStock.form,
                        [field]: event.target.value,
                      },
                    })
                  }
                  className={inputClass}
                />
              </label>
            ))}
            <label>
              <span className={labelClass}>Size</span>
              <select
                value={editingStock.form.size}
                onChange={(event) =>
                  setEditingStock({
                    ...editingStock,
                    form: { ...editingStock.form, size: event.target.value },
                  })
                }
                className={inputClass}
              >
                <option value="">Select size</option>
                <option value="S">S</option>
                <option value="M">M</option>
                <option value="L">L</option>
                <option value="XL">XL</option>
                <option value="XXL">XXL</option>
                <option value="Free Size">Free Size</option>
              </select>
            </label>
            <label>
              <span className={labelClass}>Available Quantity</span>
              <input
                required
                min="0"
                step="1"
                type="number"
                value={editingStock.form.availableQuantity}
                onChange={(event) =>
                  setEditingStock({
                    ...editingStock,
                    form: {
                      ...editingStock.form,
                      availableQuantity: event.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </label>
            <label>
              <span className={labelClass}>Purchase Cost</span>
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={editingStock.form.unitCost}
                onChange={(event) =>
                  setEditingStock({
                    ...editingStock,
                    form: { ...editingStock.form, unitCost: event.target.value },
                  })
                }
                className={inputClass}
              />
            </label>
            <label>
              <span className={labelClass}>Selling Price</span>
              <input
                required
                min="0"
                step="0.01"
                type="number"
                value={editingStock.form.sellingPrice}
                onChange={(event) =>
                  setEditingStock({
                    ...editingStock,
                    form: {
                      ...editingStock.form,
                      sellingPrice: event.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </label>
            <label className="sm:col-span-2 xl:col-span-4">
              <span className={labelClass}>Description</span>
              <textarea
                rows={2}
                value={editingStock.form.description}
                onChange={(event) =>
                  setEditingStock({
                    ...editingStock,
                    form: {
                      ...editingStock.form,
                      description: event.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </label>
            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4 sm:col-span-2 xl:col-span-4">
              <button
                type="button"
                onClick={() => setEditingStock(null)}
                disabled={savingEdit}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                disabled={savingEdit}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {savingEdit ? "Saving..." : "Save changes"}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Record Stock Movement */}
      <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 px-6 py-4">
          <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
            <ArrowLeftRight size={17} />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Record Stock Movement
            </h2>
            <p className="text-xs text-slate-500">
              Log reservations, sales, damage, returns, and stock adjustments.
            </p>
          </div>
        </div>

        <form
          onSubmit={recordMovement}
          className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-5"
        >
          <label>
            <span className={labelClass}>Dress</span>
            <select
              required
              value={movementForm.dressId}
              onChange={(event) =>
                setMovementForm({
                  ...movementForm,
                  dressId: event.target.value,
                })
              }
              className={inputClass}
            >
              <option value="">Select dress</option>
              {data?.stock.map((dress) => (
                <option key={dress.id} value={dress.id}>
                  {dress.dressCode} — {dress.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            <span className={labelClass}>Movement</span>
            <select
              value={movementForm.type}
              onChange={(event) =>
                setMovementForm({
                  ...movementForm,
                  type: event.target.value as MovementForm["type"],
                })
              }
              className={inputClass}
            >
              <option value="RESERVED">Reserve for order</option>
              <option value="RELEASED">Release reservation</option>
              <option value="SALE">Sold</option>
              <option value="DAMAGE">Damaged</option>
              <option value="RETURN">Returned</option>
              <option value="ADJUSTMENT">Stock adjustment</option>
            </select>
          </label>

          <label>
            <span className={labelClass}>
              Quantity{movementForm.type === "ADJUSTMENT" ? " (+/-)" : ""}
            </span>
            <input
              required
              type="number"
              step="1"
              min={movementForm.type === "ADJUSTMENT" ? undefined : "1"}
              value={movementForm.quantity}
              onChange={(event) =>
                setMovementForm({
                  ...movementForm,
                  quantity: event.target.value,
                })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Reference / Order No.</span>
            <input
              placeholder="e.g. ORD-102"
              value={movementForm.reference}
              onChange={(event) =>
                setMovementForm({
                  ...movementForm,
                  reference: event.target.value,
                })
              }
              className={inputClass}
            />
          </label>

          <label>
            <span className={labelClass}>Note</span>
            <input
              placeholder="Optional remark"
              value={movementForm.note}
              onChange={(event) =>
                setMovementForm({ ...movementForm, note: event.target.value })
              }
              className={inputClass}
            />
          </label>

          <div className="sm:col-span-2 xl:col-span-5">
            <button
              disabled={savingMovement || !data?.stock.length}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingMovement && (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
              )}
              {savingMovement ? "Recording..." : "Record movement"}
            </button>
          </div>
        </form>
      </section>

      {/* Stock History */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <History size={17} />
            </span>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Stock History
              </h2>
              <p className="text-xs text-slate-500">
                Chronological record of all stock additions and adjustments.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            {data?.movements.length ?? 0} entries
          </span>
        </div>

        {!data?.movements.length ? (
          <p className="p-10 text-center text-sm text-slate-500">
            No stock movements recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Date</th>
                  <th className="px-4 py-3.5">Movement</th>
                  <th className="px-4 py-3.5">Dress</th>
                  <th className="px-4 py-3.5">Quantity</th>
                  <th className="px-4 py-3.5">Supplier / Cost</th>
                  <th className="px-6 py-3.5">Reference / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.movements.map((movement) => (
                  <tr
                    key={movement.id}
                    className="transition-colors hover:bg-slate-50/90"
                  >
                    <td className="whitespace-nowrap px-6 py-4 text-slate-600">
                      {displayDate(movement.createdAt)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                          movementStyles[movement.type] ??
                          "bg-slate-100 text-slate-700 ring-slate-600/15"
                        }`}
                      >
                        {movementLabels[movement.type] ?? movement.type}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-slate-900">
                        {movement.dress.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">
                        {movement.dress.dressCode}
                      </p>
                    </td>
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {movement.type === "ADJUSTMENT" && movement.quantity > 0
                        ? `+${movement.quantity}`
                        : movement.quantity}
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      {movement.supplierName || "—"}
                      {movement.unitCost != null && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {money(movement.unitCost)} each
                        </p>
                      )}
                    </td>
                    <td className="max-w-[240px] px-6 py-4">
                      <p className="font-medium text-slate-800">
                        {movement.reference || "—"}
                      </p>
                      {movement.note && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {movement.note}
                        </p>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </AppShell>
  );
}
