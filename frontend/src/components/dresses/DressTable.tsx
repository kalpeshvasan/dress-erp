"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";

export interface Dress {
  id: string;
  dressCode: string;
  name: string;
  imageUrl?: string | null;
  category?: string | null;
  designNumber?: string | null;
  fabricType?: string | null;
  color?: string | null;
  size?: string | null;
  manufacturingCost: number | string;
  sellingPrice: number | string;
  active: boolean;
}

interface DressTableProps {
  dresses: Dress[];
  onDelete: (id: string) => Promise<void>;
}

function formatPrice(value: number | string) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }).format(amount)
    : "—";
}

export default function DressTable({ dresses, onDelete }: DressTableProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");

  async function handleDelete(dress: Dress) {
    if (!window.confirm(`Delete "${dress.name}"? This cannot be undone.`)) {
      return;
    }

    setDeletingId(dress.id);
    setDeleteError("");
    try {
      await onDelete(dress.id);
    } catch (error) {
      setDeleteError(
        error instanceof Error ? error.message : "Unable to delete dress",
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="overflow-x-auto">
      {deleteError && (
        <p role="alert" className="border-b bg-red-50 px-5 py-3 text-sm text-red-700">
          Could not delete dress: {deleteError}
        </p>
      )}
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-5 py-3 font-semibold">Image</th>
            <th className="px-5 py-3 font-semibold">Dress</th>
            <th className="px-5 py-3 font-semibold">Category</th>
            <th className="px-5 py-3 font-semibold">Fabric</th>
            <th className="px-5 py-3 font-semibold">Color / Size</th>
            <th className="px-5 py-3 font-semibold">Cost</th>
            <th className="px-5 py-3 font-semibold">Selling price</th>
            <th className="px-5 py-3 font-semibold">Status</th>
            <th className="px-5 py-3 font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {dresses.map((dress) => (
            <tr key={dress.id} className="text-slate-700">
              <td className="px-5 py-4">
                {dress.imageUrl ? (
                  <img
                    src={dress.imageUrl}
                    alt={`${dress.name} dress`}
                    className="h-14 w-14 rounded-lg border border-slate-200 object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-slate-100 text-xs text-slate-400">
                    No image
                  </div>
                )}
              </td>
              <td className="px-5 py-4">
                <p className="font-semibold text-slate-900">{dress.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {dress.dressCode}
                  {dress.designNumber ? ` · ${dress.designNumber}` : ""}
                </p>
              </td>
              <td className="px-5 py-4">{dress.category || "—"}</td>
              <td className="px-5 py-4">{dress.fabricType || "—"}</td>
              <td className="px-5 py-4">
                {[dress.color, dress.size].filter(Boolean).join(" / ") || "—"}
              </td>
              <td className="px-5 py-4">
                {formatPrice(dress.manufacturingCost)}
              </td>
              <td className="px-5 py-4">{formatPrice(dress.sellingPrice)}</td>
              <td className="px-5 py-4">
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    dress.active
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {dress.active ? "Active" : "Inactive"}
                </span>
              </td>
              <td className="px-5 py-4">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dresses/${dress.id}/edit`}
                    aria-label={`Edit ${dress.name}`}
                    title="Edit dress"
                    className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil size={15} />
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(dress)}
                    disabled={deletingId === dress.id}
                    aria-label={`Delete ${dress.name}`}
                    title="Delete dress"
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Trash2 size={15} />
                    {deletingId === dress.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
