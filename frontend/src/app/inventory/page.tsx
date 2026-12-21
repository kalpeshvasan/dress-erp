"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, apiRequest } from "@/lib/api";

type StockRow = {
  id: string;
  dressCode: string;
  name: string;
  category?: string | null;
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
  quantity: string;
  unitCost: string;
  sellingPrice: string;
  supplierName: string;
  stockEntryDate: string;
  manufacturingDate: string;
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
  accent,
}: {
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${accent}`}>{value}</p>
    </div>
  );
}

export default function Page() {
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingStock, setSavingStock] = useState(false);
  const [savingMovement, setSavingMovement] = useState(false);
  const [stockForm, setStockForm] = useState<StockForm>(initialStockForm);
  const [movementForm, setMovementForm] =
    useState<MovementForm>(initialMovementForm);
  const [images, setImages] = useState<File[]>([]);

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
      await loadInventory();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to add stock");
    } finally {
      setSavingStock(false);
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
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to record movement",
      );
    } finally {
      setSavingMovement(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
  const labelClass = "mb-1.5 block text-sm font-medium text-slate-700";

  return (
    <AppShell>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">ERP module</p>
          <h1 className="mt-1 text-3xl font-bold">Inventory</h1>
          <p className="mt-2 text-slate-500">
            Manage dress stock, reservations, sales and stock history.
          </p>
        </div>
        <span className="text-sm text-slate-500">
          {data?.stock.length ?? 0} dress designs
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

      <section
        aria-label="Inventory summary"
        className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-5"
      >
        <StatCard
          label="Total Dress Designs"
          value={data?.summary.totalDressDesigns ?? 0}
          accent="text-slate-900"
        />
        <StatCard
          label="Total Available Dresses"
          value={data?.summary.totalAvailableDresses ?? 0}
          accent="text-emerald-700"
        />
        <StatCard
          label="Reserved Dresses"
          value={data?.summary.reservedDresses ?? 0}
          accent="text-amber-700"
        />
        <StatCard
          label="Sold Dresses"
          value={data?.summary.soldDresses ?? 0}
          accent="text-blue-700"
        />
        <StatCard
          label="Low Stock Dresses"
          value={data?.summary.lowStockDresses ?? 0}
          accent="text-rose-700"
        />
      </section>

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold">New Stock</h2>
          <p className="mt-1 text-sm text-slate-500">
            Add stock to a new dress design or an existing dress code.
          </p>
        </div>
        <form onSubmit={addStock} className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
          <label>
            <span className={labelClass}>Dress Code</span>
            <input
              required
              value={stockForm.dressCode}
              onChange={(event) =>
                setStockForm({ ...stockForm, dressCode: event.target.value })
              }
              className={inputClass}
            />
          </label>
          <label>
            <span className={labelClass}>Dress Name</span>
            <input
              required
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
              value={stockForm.category}
              onChange={(event) =>
                setStockForm({ ...stockForm, category: event.target.value })
              }
              className={inputClass}
            />
          </label>
          <label>
            <span className={labelClass}>Quantity</span>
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
            <span className={labelClass}>Cost Per Dress</span>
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
              className={`${inputClass} bg-slate-50 text-slate-600`}
            />
          </label>
          <label>
            <span className={labelClass}>Supplier Name</span>
            <input
              required
              value={stockForm.supplierName}
              onChange={(event) =>
                setStockForm({ ...stockForm, supplierName: event.target.value })
              }
              className={inputClass}
            />
          </label>
          <label>
            <span className={labelClass}>Stock Entry Date</span>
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
          <label>
            <span className={labelClass}>Upload Dress Images</span>
            <input
              accept="image/jpeg,image/png,image/webp"
              multiple
              type="file"
              onChange={(event) =>
                setImages(Array.from(event.target.files ?? []))
              }
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
            />
            {images.length > 0 && (
              <span className="mt-1 block text-xs text-slate-500">
                {images.length} image{images.length === 1 ? "" : "s"} selected
              </span>
            )}
          </label>
          <label className="sm:col-span-2 xl:col-span-4">
            <span className={labelClass}>Description</span>
            <textarea
              rows={2}
              value={stockForm.description}
              onChange={(event) =>
                setStockForm({ ...stockForm, description: event.target.value })
              }
              className={inputClass}
            />
          </label>
          <div className="flex items-center justify-between gap-4 sm:col-span-2 xl:col-span-4">
            <p className="text-sm text-slate-500">
              Calculated total: <strong>{money(totalCost)}</strong>
            </p>
            <button
              disabled={savingStock}
              className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {savingStock ? "Saving..." : "Add stock"}
            </button>
          </div>
        </form>
      </section>

      <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold">Old Stock</h2>
          <p className="mt-1 text-sm text-slate-500">
            Current dress catalogue and available quantities.
          </p>
        </div>
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Loading inventory...
          </p>
        ) : !data?.stock.length ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No stock yet. Add a stock entry above to get started.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1150px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Dress</th>
                  <th className="px-4 py-3">Category / Description</th>
                  <th className="px-4 py-3">Available</th>
                  <th className="px-4 py-3">Purchase Cost</th>
                  <th className="px-4 py-3">Selling Price</th>
                  <th className="px-4 py-3">Manufacturing Date</th>
                  <th className="px-4 py-3">Stock Added</th>
                  <th className="px-4 py-3">Images</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.stock.map((dress) => {
                  const imageUrls = dress.imageUrls?.length
                    ? dress.imageUrls
                    : dress.imageUrl
                      ? [dress.imageUrl]
                      : [];
                  return (
                    <tr key={dress.id} className="align-top">
                      <td className="px-4 py-4">
                        <p className="font-semibold text-slate-900">
                          {dress.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {dress.dressCode}
                        </p>
                      </td>
                      <td className="max-w-[260px] px-4 py-4">
                        <p>{dress.category || "—"}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {dress.description || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-4 font-medium">
                        {dress.inventory?.availableQuantity ?? 0}
                      </td>
                      <td className="px-4 py-4">
                        {money(dress.manufacturingCost)}
                      </td>
                      <td className="px-4 py-4">{money(dress.sellingPrice)}</td>
                      <td className="px-4 py-4">
                        {displayDate(dress.manufacturingDate)}
                      </td>
                      <td className="px-4 py-4">
                        {displayDate(dress.stockAddedDate)}
                      </td>
                      <td className="px-4 py-4">
                        {imageUrls.length ? (
                          <div className="flex gap-2">
                            {imageUrls.map((url) => (
                              <a
                                key={url}
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`View image for ${dress.name}`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={url}
                                  alt={dress.name}
                                  className="h-10 w-10 rounded-lg object-cover"
                                />
                              </a>
                            ))}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold">Record Stock Movement</h2>
          <p className="mt-1 text-sm text-slate-500">
            Log reservations, sales, damage, returns and stock adjustments.
          </p>
        </div>
        <form
          onSubmit={recordMovement}
          className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-5"
        >
          <label>
            <span className={labelClass}>Dress</span>
            <select
              required
              value={movementForm.dressId}
              onChange={(event) =>
                setMovementForm({ ...movementForm, dressId: event.target.value })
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
                setMovementForm({ ...movementForm, quantity: event.target.value })
              }
              className={inputClass}
            />
          </label>
          <label>
            <span className={labelClass}>Reference / Order No.</span>
            <input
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
              className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {savingMovement ? "Recording..." : "Record movement"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-5">
          <h2 className="font-semibold">Stock History</h2>
          <p className="mt-1 text-sm text-slate-500">
            Chronological record of all stock additions and changes.
          </p>
        </div>
        {!data?.movements.length ? (
          <p className="p-8 text-center text-sm text-slate-500">
            No stock movements recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Movement</th>
                  <th className="px-4 py-3">Dress</th>
                  <th className="px-4 py-3">Quantity</th>
                  <th className="px-4 py-3">Supplier / Cost</th>
                  <th className="px-4 py-3">Reference / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.movements.map((movement) => (
                  <tr key={movement.id}>
                    <td className="whitespace-nowrap px-4 py-4">
                      {displayDate(movement.createdAt)}
                    </td>
                    <td className="px-4 py-4 font-medium">
                      {movementLabels[movement.type] ?? movement.type}
                    </td>
                    <td className="px-4 py-4">
                      <p>{movement.dress.name}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {movement.dress.dressCode}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      {movement.type === "ADJUSTMENT" && movement.quantity > 0
                        ? `+${movement.quantity}`
                        : movement.quantity}
                    </td>
                    <td className="px-4 py-4">
                      {movement.supplierName || "—"}
                      {movement.unitCost != null && (
                        <p className="mt-1 text-xs text-slate-500">
                          {money(movement.unitCost)} each
                        </p>
                      )}
                    </td>
                    <td className="max-w-[240px] px-4 py-4">
                      <p>{movement.reference || "—"}</p>
                      {movement.note && (
                        <p className="mt-1 text-xs text-slate-500">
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
