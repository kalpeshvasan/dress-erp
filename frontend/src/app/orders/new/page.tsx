"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { api, apiRequest } from "@/lib/api";

type Dress = {
  id: string;
  dressCode: string;
  name: string;
  sellingPrice: number | string;
};
type DressResponse = { data: Dress[] };
type OrderStatus =
  | "NEW"
  | "CONFIRMED"
  | "IN_PRODUCTION"
  | "READY"
  | "DELIVERED"
  | "CANCELLED";
type PaymentMode = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE";
type OrderLine = { dressCode: string; quantity: string; unitPrice: string };

const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const inputClass =
  "mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100";
const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
const amount = (value: string | number) => Number(value) || 0;

function FormSection({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-50 text-sm font-semibold text-indigo-700">
          {number}
        </span>
        <h2 className="font-semibold text-slate-900">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}

export default function NewOrderPage() {
  const router = useRouter();
  const [dresses, setDresses] = useState<Dress[]>([]);
  const [dressLoadError, setDressLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploadingText, setUploadingText] = useState("");
  const [images, setImages] = useState<File[]>([]);
  const [customer, setCustomer] = useState({
    name: "",
    phone: "",
    address: "",
    orderDate: today(),
    deliveryDate: "",
    dueDate: "",
    deliveryAddress: "",
  });
  const [items, setItems] = useState<OrderLine[]>([
    { dressCode: "", quantity: "1", unitPrice: "" },
  ]);
  const [advancePayment, setAdvancePayment] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("CASH");
  const [status, setStatus] = useState<OrderStatus>("NEW");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    api<DressResponse>("/dresses?limit=100")
      .then((response) => setDresses(response.data))
      .catch((cause) =>
        setDressLoadError(
          cause instanceof Error ? cause.message : "Unable to load dress catalogue",
        ),
      );
  }, []);

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (total, item) => total + amount(item.quantity) * amount(item.unitPrice),
        0,
      ),
    [items],
  );
  const advance = amount(advancePayment);
  const remaining = Math.max(0, totalAmount - advance);
  const paymentStatus =
    remaining === 0 ? "Paid" : advance > 0 ? "Partially paid" : "Unpaid";

  const updateCustomer = (
    field: keyof typeof customer,
    value: string,
  ) => setCustomer((current) => ({ ...current, [field]: value }));

  const updateItem = (
    index: number,
    field: keyof OrderLine,
    value: string,
  ) => {
    setItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        if (field === "dressCode") {
          const selected = dresses.find((dress) => dress.dressCode === value);
          return {
            ...item,
            dressCode: value,
            unitPrice: selected ? String(selected.sellingPrice) : "",
          };
        }
        return { ...item, [field]: value };
      }),
    );
  };

  const selectImages = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(event.target.files ?? []);
    if (selected.length > 5) {
      setError("You can upload up to 5 reference images per order.");
      event.target.value = "";
      return;
    }
    if (selected.some((file) => file.size > 5 * 1024 * 1024)) {
      setError("Each image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    setError("");
    setImages(selected);
  };

  const uploadImages = async () => {
    const urls: string[] = [];
    for (let index = 0; index < images.length; index += 1) {
      setUploadingText(`Uploading reference image ${index + 1} of ${images.length}…`);
      const body = new FormData();
      body.append("image", images[index]);
      const result = await apiRequest<{ imageUrl: string }>("/dresses/upload-image", {
        method: "POST",
        body,
      });
      urls.push(result.imageUrl);
    }
    return urls;
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!dresses.length) {
      setError("Add at least one dress to the catalogue before creating an order.");
      return;
    }
    if (items.some((item) => !item.dressCode || amount(item.quantity) < 1)) {
      setError("Choose a dress and enter a quantity of at least one for each line.");
      return;
    }
    if (advance > totalAmount) {
      setError("Advance payment cannot be greater than the total order amount.");
      return;
    }

    setLoading(true);
    try {
      const referenceImages = await uploadImages();
      setUploadingText("");
      await apiRequest("/orders", {
        method: "POST",
        body: JSON.stringify({
          customer: {
            name: customer.name.trim(),
            phone: customer.phone.trim(),
            address: customer.address.trim(),
          },
          orderDate: new Date(`${customer.orderDate}T00:00:00`).toISOString(),
          deliveryDate: customer.deliveryDate
            ? new Date(`${customer.deliveryDate}T00:00:00`).toISOString()
            : undefined,
          dueDate: customer.dueDate
            ? new Date(`${customer.dueDate}T00:00:00`).toISOString()
            : customer.deliveryDate
              ? new Date(`${customer.deliveryDate}T00:00:00`).toISOString()
              : undefined,
          deliveryAddress: customer.deliveryAddress.trim(),
          status,
          items: items.map((item) => ({
            dressCode: item.dressCode,
            quantity: Number(item.quantity),
            unitPrice: amount(item.unitPrice),
          })),
          advancePayment: advance,
          paymentMode,
          notes: notes.trim(),
          referenceImages,
        }),
      });
      router.push("/orders");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to create order");
    } finally {
      setLoading(false);
      setUploadingText("");
    }
  };

  const statusOptions: [OrderStatus, string][] = [
    ["NEW", "Pending"],
    ["CONFIRMED", "Confirmed"],
    ["IN_PRODUCTION", "In production"],
    ["READY", "Ready"],
    ["DELIVERED", "Completed"],
    ["CANCELLED", "Cancelled"],
  ];

  return (
    <AppShell>
      <div className="mb-7">
        <Link
          href="/orders"
          className="text-sm font-medium text-slate-500 hover:text-slate-900"
        >
          ← Orders
        </Link>
        <h1 className="mt-3 text-3xl font-bold text-slate-900">Create New Order</h1>
        <p className="mt-2 text-slate-500">
          Enter party details, add one or more dresses, and record the advance.
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          {error}
        </p>
      )}
      {dressLoadError && (
        <p role="alert" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Unable to load the dress catalogue: {dressLoadError}
        </p>
      )}

      <form onSubmit={submit} className="space-y-5">
        <FormSection number="1" title="Party Information">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">
              Party Name *
              <input
                required
                value={customer.name}
                onChange={(event) => updateCustomer("name", event.target.value)}
                className={inputClass}
                placeholder="Customer or shop name"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Contact Number *
              <input
                required
                type="tel"
                value={customer.phone}
                onChange={(event) => updateCustomer("phone", event.target.value)}
                className={inputClass}
                placeholder="Mobile number"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Location
              <input
                value={customer.address}
                onChange={(event) => updateCustomer("address", event.target.value)}
                className={inputClass}
                placeholder="City, area, or shop address"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Order Date *
              <input
                required
                type="date"
                value={customer.orderDate}
                onChange={(event) => updateCustomer("orderDate", event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Expected Delivery Date
              <input
                type="date"
                min={customer.orderDate}
                value={customer.deliveryDate}
                onChange={(event) => updateCustomer("deliveryDate", event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Delivery Address
              <input
                value={customer.deliveryAddress}
                onChange={(event) => updateCustomer("deliveryAddress", event.target.value)}
                className={inputClass}
                placeholder="Where the order should be delivered"
              />
            </label>
          </div>
        </FormSection>

        <FormSection number="2" title="Dress Information">
          <div className="space-y-4">
            {items.map((item, index) => {
              const selected = dresses.find(
                (dress) => dress.dressCode === item.dressCode,
              );
              return (
                <div
                  key={index}
                  className="grid gap-3 rounded-xl border border-slate-200 p-4 md:grid-cols-[1.4fr_1fr_0.8fr_1fr_auto]"
                >
                  <label className="text-sm font-medium text-slate-700">
                    Dress Code *
                    <select
                      required
                      value={item.dressCode}
                      onChange={(event) =>
                        updateItem(index, "dressCode", event.target.value)
                      }
                      className={inputClass}
                    >
                      <option value="">Select a dress</option>
                      {dresses.map((dress) => (
                        <option key={dress.id} value={dress.dressCode}>
                          {dress.dressCode} — {dress.name}
                        </option>
                      ))}
                    </select>
                    {selected && (
                      <span className="mt-1 block text-xs font-normal text-slate-500">
                        {selected.name}
                      </span>
                    )}
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Dress Name
                    <input
                      readOnly
                      value={selected?.name ?? ""}
                      className={`${inputClass} bg-slate-50`}
                      placeholder="Select dress code"
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Dress Count *
                    <input
                      required
                      type="number"
                      min="1"
                      step="1"
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(index, "quantity", event.target.value)
                      }
                      className={inputClass}
                    />
                  </label>
                  <label className="text-sm font-medium text-slate-700">
                    Per Dress Cost *
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.unitPrice}
                      onChange={(event) =>
                        updateItem(index, "unitPrice", event.target.value)
                      }
                      className={inputClass}
                      placeholder="₹"
                    />
                  </label>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={items.length === 1}
                      onClick={() =>
                        setItems((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                      className="mb-0.5 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Remove
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 md:col-span-5">
                    Line total: {currency.format(amount(item.quantity) * amount(item.unitPrice))}
                  </p>
                </div>
              );
            })}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  setItems((current) => [
                    ...current,
                    { dressCode: "", quantity: "1", unitPrice: "" },
                  ])
                }
                className="rounded-lg border border-indigo-200 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
              >
                + Add Another Dress
              </button>
              <p className="text-lg font-semibold text-slate-900">
                Total Order Amount: {currency.format(totalAmount)}
              </p>
            </div>
          </div>
        </FormSection>

        <FormSection number="3" title="Payment & Order Information">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">
              Total Order Amount
              <input
                readOnly
                value={currency.format(totalAmount)}
                className={`${inputClass} bg-slate-50`}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Advance Payment
              <input
                type="number"
                min="0"
                max={totalAmount}
                step="0.01"
                value={advancePayment}
                onChange={(event) => setAdvancePayment(event.target.value)}
                className={inputClass}
                placeholder="0"
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Remaining Payment
              <input
                readOnly
                value={currency.format(remaining)}
                className={`${inputClass} bg-slate-50`}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Payment Method
              <select
                value={paymentMode}
                onChange={(event) =>
                  setPaymentMode(event.target.value as PaymentMode)
                }
                className={inputClass}
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Payment Status
              <input
                readOnly
                value={paymentStatus}
                className={`${inputClass} bg-slate-50`}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Payment Due Date
              <input
                type="date"
                value={customer.dueDate}
                onChange={(event) => updateCustomer("dueDate", event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-slate-700">
              Order Status
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as OrderStatus)}
                className={inputClass}
              >
                {statusOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-3">
              Special Instructions / Notes
              <textarea
                rows={3}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                className={inputClass}
                placeholder="Fabric, sizing, packaging, or other requirements"
              />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-3">
              Reference Dress Images
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={selectImages}
                className={inputClass}
              />
              <span className="mt-1 block text-xs font-normal text-slate-500">
                JPEG, PNG, or WebP; up to 5 images, maximum 5 MB each.
              </span>
              {!!images.length && (
                <span className="mt-1 block text-xs text-slate-600">
                  {images.map((image) => image.name).join(", ")}
                </span>
              )}
            </label>
          </div>
        </FormSection>

        {uploadingText && (
          <p role="status" className="text-sm text-slate-600">
            {uploadingText}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Link
            href="/orders"
            className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={loading || !!dressLoadError}
            className="rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Saving order…" : "Create Order"}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
