'use client';
import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
export default function Page() {
  const [rows,setRows]=useState<any[]>([]);
  const [error,setError]=useState('');
  useEffect(()=>{ api<any[]>('/inventory').then(setRows).catch(e=>setError(e instanceof Error?e.message:'Unable to load records')); },[]);
  return <AppShell><div className="flex flex-wrap items-end justify-between gap-3 mb-7"><div><p className="text-sm text-slate-500">ERP module</p><h1 className="text-3xl font-bold mt-1">Inventory</h1><p className="text-slate-500 mt-2">Monitor available, reserved and minimum stock quantities.</p></div><span className="text-sm text-slate-500">{rows.length} records</span></div>
    <div className="bg-white border rounded-2xl overflow-hidden"><div className="p-5 border-b font-semibold">Recent records</div>
    {error ? <p className="p-5 text-amber-700 text-sm">Could not load data: {error}. Please log in and ensure the backend is running.</p> : rows.length ? <div className="overflow-x-auto"><pre className="p-5 text-xs text-slate-700">{JSON.stringify(rows,null,2)}</pre></div> : <div className="p-10 text-center text-slate-500">No records yet. Create forms and filters are the next implementation step.</div>}</div>
  </AppShell>;
}
