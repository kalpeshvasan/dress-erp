"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Shirt,
  ShoppingBag,
  Package,
  Wallet,
  Users,
  Palette,
  Layers,
  Receipt,
} from "lucide-react";
const links = [
  ["Dashboard", "/dashboard", LayoutDashboard],
  ["Dresses", "/dresses", Shirt],
  ["Orders", "/orders", ShoppingBag],
  ["Inventory", "/inventory", Package],
  ["Payments", "/payments", Wallet],
  ["Employees", "/employees", Users],
  ["Collections", "/collections", Layers],
  ["Expenses", "/expenses", Receipt],
] as const;
export default function Sidebar() {
  const path = usePathname();
  return (
    <aside className="w-64 shrink-0 bg-[#172033] text-white min-h-screen p-5">
      <div className="text-xl font-bold tracking-wide mb-9">✦ DRESS ERP</div>
      <nav className="space-y-2">
        {links.map(([label, href, Icon]) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm ${path === href ? "bg-brand text-white" : "text-slate-300 hover:bg-white/10"}`}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-10 text-xs text-slate-400">
        Manufacturing workspace
      </div>
    </aside>
  );
}
