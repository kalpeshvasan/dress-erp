'use client';
import { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import { api } from '@/lib/api';
export default function EmployeeLeavesPage(){
 const [rows,setRows]=useState<any[]>([]); const [error,setError]=useState('');
 useEffect(()=>{api<any[]>('/employee-leaves').then(setRows).catch(e=>setError(e instanceof Error?e.message:'Unable to load leave records'));},[]);
 return <AppShell><h1 className="text-3xl font-bold mb-2">Employee leave records</h1><p className="text-slate-500 mb-7">Review employee leave requests and their approval status.</p><div className="bg-white border rounded-2xl p-5">{error?<p className="text-amber-700">{error}</p>:rows.length?<pre className="text-xs overflow-auto">{JSON.stringify(rows,null,2)}</pre>:<p className="text-slate-500">No leave records yet.</p>}</div></AppShell>;
}
