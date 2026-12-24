"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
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
  const [mobileOpen, setMobileOpen] = useState(false);

  function logout() {
    setMobileOpen(false);
    localStorage.removeItem("dress_erp_token");
    router.replace("/login");
    router.refresh();
  }

  return (
    <>
      <div className="sticky top-0 z-30 flex h-16 items-center justify-between bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-950 px-5 text-white md:hidden">
        <div className="text-lg font-bold tracking-wide">✦ DRESS ERP</div>
        <button
          type="button"
          aria-label="Open navigation menu"
          aria-controls="app-navigation"
          aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-2 text-white hover:bg-white/10"
        >
          <Menu size={22} />
        </button>
      </div>

      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/60 md:hidden"
        />
      )}

      <aside
        id="app-navigation"
        className={`fixed inset-y-0 left-0 z-50 flex h-screen w-64 shrink-0 flex-col overflow-y-auto bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 p-5 text-white transition-transform duration-300 md:static md:min-h-screen md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-9 flex items-center justify-between text-xl font-bold tracking-wide">
          <span>✦ DRESS ERP</span>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white md:hidden"
          >
            <X size={20} />
          </button>
        </div>
        <nav id="app-navigation-links" className="space-y-2">
          {links.map(([label, href, Icon]) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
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
    </>
  );
}
