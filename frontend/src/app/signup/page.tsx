"use client";

import { useState } from "react";
import Link from "next/link";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export default function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    setLoading(true);
    try {
      const r = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role: "OWNER" }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || "Signup failed");
      setStatus({
        type: "success",
        text: "Owner account created. You can now sign in.",
      });
      setName("");
      setEmail("");
      setPassword("");
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "Signup failed",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50 text-slate-900">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between p-12 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-rose-500/15 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-white/10 border border-white/15 grid place-items-center font-semibold tracking-tight">
            DE
          </div>
          <span className="text-lg font-semibold tracking-tight">
            Dress ERP
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <p className="text-xs uppercase tracking-[0.2em] text-indigo-300 font-medium">
            Workspace Initialization
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Set up your house of fashion in minutes.
          </h1>
          <p className="text-slate-300 text-sm leading-relaxed">
            Provision the primary owner account to configure roles, suppliers,
            size matrices, and multi-location billing.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-6 text-xs text-slate-400">
          <span>Owner Role Access</span>
          <span>•</span>
          <span>Audit-Ready Logs</span>
          <span>•</span>
          <span>Scalable Catalog</span>
        </div>
      </div>

      {/* Right Signup Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8">
            <div className="h-9 w-9 rounded-lg bg-slate-900 text-white grid place-items-center text-sm font-semibold">
              DE
            </div>
            <span className="font-semibold text-slate-900">Dress ERP</span>
          </div>

          <div className="bg-white p-8 sm:p-9 rounded-2xl shadow-xl shadow-slate-200/60 border border-slate-200/80">
            <div className="mb-7">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Create owner account
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Initial business administrator setup for Dress ERP.
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Full name
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Ananya Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Work email
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="owner@yourbrand.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/50 px-3.5 py-2.5 pr-16 text-sm text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-800 transition"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">
                  Use 8+ characters with a mix of letters and numbers.
                </p>
              </div>

              {status && (
                <div
                  role={status.type === "error" ? "alert" : "status"}
                  className={`rounded-xl border px-3.5 py-2.5 text-sm ${
                    status.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  <div>{status.text}</div>
                  {status.type === "success" && (
                    <Link
                      href="/login"
                      className="inline-block mt-1.5 font-semibold underline underline-offset-2"
                    >
                      Go to login →
                    </Link>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-1 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] disabled:opacity-60 disabled:pointer-events-none text-white py-3 text-sm font-semibold shadow-sm transition flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Creating account...
                  </>
                ) : (
                  "Create account"
                )}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Already have an account?</span>
              <Link
                href="/login"
                className="font-semibold text-slate-900 hover:underline underline-offset-2"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
