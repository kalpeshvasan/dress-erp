"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ImagePlus,
  IndianRupee,
  Layers,
  Shirt,
  Trash2,
} from "lucide-react";
import { apiRequest } from "@/lib/api";

interface DressFormProps {
  initialData?: Partial<DressFormValues>;
  dressId?: string;
}

interface DressFormValues {
  name: string | null;
  dressCode: string | null;
  category: string | null;
  designNumber: string | null;
  fabricType: string | null;
  color: string | null;
  size: string | null;
  manufacturingCost: string | number | null;
  sellingPrice: string | number | null;
  imageUrl: string | null;
}

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function DressForm({ initialData, dressId }: DressFormProps) {
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: initialData?.name || "",
    dressCode: initialData?.dressCode || "",
    category: initialData?.category || "",
    designNumber: initialData?.designNumber || "",
    fabricType: initialData?.fabricType || "",
    color: initialData?.color || "",
    size: initialData?.size || "",
    manufacturingCost: initialData?.manufacturingCost ?? "",
    sellingPrice: initialData?.sellingPrice ?? "",
    imageUrl: initialData?.imageUrl || "",
  });

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const image = event.target.files?.[0];
    if (!image) return;

    setImageUploading(true);
    setError("");

    try {
      const upload = new FormData();
      upload.append("image", image);
      const result = await apiRequest<{ imageUrl: string }>(
        "/dresses/upload-image",
        { method: "POST", body: upload },
      );
      setForm((current) => ({ ...current, imageUrl: result.imageUrl }));
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Unable to upload image",
      );
      event.target.value = "";
    } finally {
      setImageUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (imageUploading) return;
    setLoading(true);
    setError("");

    try {
      const payload = {
        ...form,
        manufacturingCost: Number(form.manufacturingCost),
        sellingPrice: Number(form.sellingPrice),
        category: form.category || undefined,
        designNumber: form.designNumber || undefined,
        fabricType: form.fabricType || undefined,
        color: form.color || undefined,
        size: form.size || undefined,
        imageUrl: form.imageUrl || undefined,
      };

      if (dressId) {
        await apiRequest(`/dresses/${dressId}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/dresses", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      router.push("/dresses");
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unable to save dress");
    } finally {
      setLoading(false);
    }
  };

  const pricing = useMemo(() => {
    const cost = Number(form.manufacturingCost);
    const price = Number(form.sellingPrice);
    const hasCost = form.manufacturingCost !== "" && !Number.isNaN(cost);
    const hasPrice = form.sellingPrice !== "" && !Number.isNaN(price);
    const margin = hasCost && hasPrice ? price - cost : null;
    const marginPct =
      margin !== null && price > 0 ? ((margin / price) * 100).toFixed(1) : null;
    return { cost, price, margin, marginPct };
  }, [form.manufacturingCost, form.sellingPrice]);

  const inputStyle =
    "mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10";

  const submitLabel = imageUploading
    ? "Uploading image..."
    : loading
      ? "Saving..."
      : dressId
        ? "Update Dress"
        : "Save Dress";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-6 py-4 shadow-sm">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            {dressId ? "Editing Catalogue Entry" : "New Catalogue Entry"}
          </p>
          <h2 className="text-base font-semibold text-slate-900">
            {form.name.trim() ||
              (dressId ? "Update Dress" : "Create Dress Style")}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/dresses")}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || imageUploading}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {(loading || imageUploading) && (
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            )}
            {submitLabel}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Form Sections */}
        <div className="space-y-6 lg:col-span-2">
          {/* Identity & Specs */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
              <span className="rounded-xl bg-indigo-50 p-2 text-indigo-600">
                <Shirt size={17} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Style Identity &amp; Specifications
                </h3>
                <p className="text-xs text-slate-500">
                  Core identifiers, silhouette category, and fabric details.
                </p>
              </div>
            </div>

            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">
                Dress Name <span className="text-rose-500">*</span>
                <input
                  className={inputStyle}
                  name="name"
                  placeholder="e.g. Banarasi Silk Anarkali"
                  value={form.name}
                  onChange={handleChange}
                  required
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Dress Code <span className="text-rose-500">*</span>
                <input
                  className={`${inputStyle} font-mono`}
                  name="dressCode"
                  placeholder="e.g. DRS-104"
                  value={form.dressCode}
                  onChange={handleChange}
                  required
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Category <span className="text-rose-500">*</span>
                <select
                  className={inputStyle}
                  name="category"
                  value={form.category}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select category</option>
                  <option value="Suit">Suit</option>
                  <option value="Kurti">Kurti</option>
                  <option value="Anarkali">Anarkali</option>
                  <option value="Lehenga">Lehenga</option>
                  <option value="Other">Other</option>
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Fabric <span className="text-rose-500">*</span>
                <select
                  className={inputStyle}
                  name="fabricType"
                  value={form.fabricType}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select fabric</option>
                  <option value="Cotton">Cotton</option>
                  <option value="Silk">Silk</option>
                  <option value="Georgette">Georgette</option>
                  <option value="Rayon">Rayon</option>
                  <option value="Chiffon">Chiffon</option>
                </select>
              </label>

              <label className="text-sm font-medium text-slate-700">
                Color <span className="text-rose-500">*</span>
                <input
                  className={inputStyle}
                  name="color"
                  placeholder="e.g. Crimson Rose"
                  value={form.color}
                  onChange={handleChange}
                  required
                />
              </label>

              <label className="text-sm font-medium text-slate-700">
                Size <span className="text-rose-500">*</span>
                <select
                  className={inputStyle}
                  name="size"
                  value={form.size}
                  onChange={handleChange}
                  required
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

              <label className="text-sm font-medium text-slate-700 sm:col-span-2">
                Design Number
                <input
                  className={`${inputStyle} font-mono`}
                  name="designNumber"
                  placeholder="Optional master pattern or embroidery code"
                  value={form.designNumber}
                  onChange={handleChange}
                />
              </label>
            </div>
          </section>

          {/* Pricing & Margin */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
              <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
                <IndianRupee size={17} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Costing &amp; Pricing
                </h3>
                <p className="text-xs text-slate-500">
                  Manufacturing cost and selling price in INR.
                </p>
              </div>
            </div>

            <div className="p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium text-slate-700">
                  Manufacturing Cost <span className="text-rose-500">*</span>
                  <input
                    className={inputStyle}
                    type="number"
                    name="manufacturingCost"
                    min="0"
                    placeholder="0"
                    value={form.manufacturingCost}
                    onChange={handleChange}
                    required
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Selling Price <span className="text-rose-500">*</span>
                  <input
                    className={inputStyle}
                    type="number"
                    name="sellingPrice"
                    min="0"
                    placeholder="0"
                    value={form.sellingPrice}
                    onChange={handleChange}
                    required
                  />
                </label>
              </div>

              {pricing.margin !== null && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-4 py-3 text-xs">
                  <span className="flex items-center gap-2 font-medium text-slate-600">
                    <Layers size={14} className="text-slate-400" />
                    Estimated Unit Margin
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 font-semibold ${
                      pricing.margin >= 0
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                        : "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-600/20"
                    }`}
                  >
                    {inr.format(pricing.margin)}
                    {pricing.marginPct !== null
                      ? ` (${pricing.marginPct}%)`
                      : ""}
                  </span>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Media Preview Card */}
        <aside className="space-y-6">
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
            <div className="flex items-center gap-2.5 border-b border-slate-100 px-6 py-4">
              <span className="rounded-xl bg-slate-100 p-2 text-slate-700">
                <ImagePlus size={17} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Dress Image
                </h3>
                <p className="text-xs text-slate-500">
                  JPEG, PNG, or WebP · max 5 MB
                </p>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                {form.imageUrl ? (
                  <img
                    src={form.imageUrl}
                    alt="Dress preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="px-4 text-center">
                    <ImagePlus className="mx-auto h-8 w-8 text-slate-400" />
                    <p className="mt-2 text-xs font-medium text-slate-600">
                      No image uploaded yet
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      Preview will appear here
                    </p>
                  </div>
                )}

                {imageUploading && (
                  <div
                    role="status"
                    className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/85 backdrop-blur-xs"
                  >
                    <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
                    <span className="text-xs font-semibold text-slate-700">
                      Uploading image...
                    </span>
                  </div>
                )}
              </div>

              <label
                htmlFor="dress-image"
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                <ImagePlus size={15} />
                {form.imageUrl ? "Replace image" : "Choose image"}
                <input
                  id="dress-image"
                  className="sr-only"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageUpload}
                  disabled={imageUploading || loading}
                />
              </label>

              {form.imageUrl && (
                <button
                  type="button"
                  disabled={imageUploading || loading}
                  onClick={() => setForm((prev) => ({ ...prev, imageUrl: "" }))}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <Trash2 size={14} />
                  Remove image
                </button>
              )}
            </div>
          </section>
        </aside>
      </div>

      {/* Bottom Actions */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={() => router.push("/dresses")}
          className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading || imageUploading}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {(loading || imageUploading) && (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
          )}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
