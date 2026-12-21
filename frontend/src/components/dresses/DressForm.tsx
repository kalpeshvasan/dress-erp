"use client";

import { useState, type ChangeEvent } from "react";
import { apiRequest } from "@/lib/api";
import { useRouter } from "next/navigation";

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

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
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
    } catch (err: any) {
      setError(err.message || "Unable to save dress");
    } finally {
      setLoading(false);
    }
  };

  const inputStyle = "w-full border rounded-lg px-3 py-2 mt-1";
  const submitLabel = imageUploading
    ? "Uploading image..."
    : loading
      ? "Saving..."
    : dressId
      ? "Update Dress"
      : "Upload Dress";

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && <p className="text-red-600">{error}</p>}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || imageUploading}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitLabel}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label>Dress Name *</label>
          <input
            className={inputStyle}
            name="name"
            value={form.name}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>Dress Code *</label>
          <input
            className={inputStyle}
            name="dressCode"
            value={form.dressCode}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>Category *</label>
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
        </div>

        <div>
          <label>Fabric *</label>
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
        </div>

        <div>
          <label>Color *</label>
          <input
            className={inputStyle}
            name="color"
            value={form.color}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>Size *</label>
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
        </div>

        <div>
          <label>Manufacturing Cost *</label>
          <input
            className={inputStyle}
            type="number"
            name="manufacturingCost"
            min="0"
            value={form.manufacturingCost}
            onChange={handleChange}
            required
          />
        </div>

        <div>
          <label>Selling Price *</label>
          <input
            className={inputStyle}
            type="number"
            name="sellingPrice"
            min="0"
            value={form.sellingPrice}
            onChange={handleChange}
            required
          />
        </div>

      </div>

      <div>
        <label>Design Number</label>
        <input
          className={inputStyle}
          name="designNumber"
          value={form.designNumber}
          onChange={handleChange}
        />
      </div>

      <div>
        <label htmlFor="dress-image">Dress image</label>
        <input
          id="dress-image"
          className={inputStyle}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageUpload}
          disabled={imageUploading || loading}
        />
        <p className="mt-1 text-xs text-slate-500">
          JPEG, PNG, or WebP; maximum file size 5 MB.
        </p>
        {imageUploading && (
          <p role="status" className="mt-2 text-sm text-slate-600">
            Uploading image...
          </p>
        )}
        {form.imageUrl && (
          <img
            src={form.imageUrl}
            alt="Dress preview"
            className="mt-3 h-40 w-40 rounded-lg border object-cover"
          />
        )}
      </div>
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={loading || imageUploading}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitLabel}
        </button>

        <button
          type="button"
          onClick={() => router.push("/dresses")}
          className="border px-6 py-2 rounded-lg"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
