"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
  UserRound,
  Truck,
  BarChart3,
  LogOut,
} from "lucide-react";
const links = [
  ["Dashboard", "/dashboard", LayoutDashboard],
  ["Dresses", "/dresses", Shirt],
  ["Orders", "/orders", ShoppingBag],
  ["Inventory", "/inventory", Package],
  ["Payments", "/payments", Wallet],
  ["Employees", "/employees", Users],
  // ["Collections", "/collections", Layers],
  ["Expenses", "/expenses", Receipt],
  ["Party / Customers", "/customers", UserRound],
  ["Suppliers", "/suppliers", Truck],
  ["Reports", "/reports", BarChart3],
] as const;
export default function Sidebar() {
  const path = usePathname();
  const router = useRouter();

  function logout() {
    localStorage.removeItem("dress_erp_token");
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="flex min-h-screen w-64 shrink-0 flex-col bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-white">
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
      <div className="mt-auto pt-8">
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </aside>
  );
}
