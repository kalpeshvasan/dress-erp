'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
export default function LoginPage() {
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [error,setError]=useState(''); const router=useRouter();
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError('');
    try {
      const r=await fetch(`${API}/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password})});
      const data=await r.json(); if(!r.ok) throw new Error(data.message || 'Login failed');
      localStorage.setItem('dress_erp_token',data.accessToken); router.push('/dashboard');
    } catch(err) { setError(err instanceof Error?err.message:'Unable to login'); }
  }
  return <div className="min-h-screen grid place-items-center p-5"><form onSubmit={submit} className="w-full max-w-md bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
    <div className="text-2xl font-bold mb-2">Welcome back</div><p className="text-slate-500 mb-7">Sign in to Dress ERP</p>
    <label className="block text-sm font-medium mb-1">Email</label><input className="w-full border rounded-lg p-3 mb-4" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/>
    <label className="block text-sm font-medium mb-1">Password</label><input className="w-full border rounded-lg p-3 mb-4" type="password" required value={password} onChange={e=>setPassword(e.target.value)}/>
    {error&&<p className="text-red-600 text-sm mb-3">{error}</p>}<button className="w-full bg-brand text-white rounded-lg p-3 font-semibold">Login</button>
    <p className="text-xs text-slate-500 mt-4">Create the initial owner account using the signup API described in README.</p>
  </form></div>;
}
