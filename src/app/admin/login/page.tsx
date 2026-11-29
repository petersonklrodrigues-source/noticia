"use client";
import { useState } from "react";

export default function Login() {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr("");
    const r = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: u, password: p }) });
    const j = await r.json().catch(() => ({}));
    setBusy(false);
    if (r.ok) window.location.href = "/admin"; else setErr(j.error ?? "Falha no login");
  }

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-xl bg-white p-6 space-y-4 shadow-2xl">
        <h1 className="text-xl font-black">🔒 Sala de Comando</h1>
        <input autoFocus value={u} onChange={(e) => setU(e.target.value)} placeholder="Usuário" className="w-full rounded border px-3 py-2" autoComplete="username" />
        <input value={p} onChange={(e) => setP(e.target.value)} type="password" placeholder="Senha" className="w-full rounded border px-3 py-2" autoComplete="current-password" />
        {err && <p className="text-sm text-red-600">{err}</p>}
        <button disabled={busy} className="w-full rounded bg-red-600 py-2 font-bold text-white disabled:opacity-50">{busy ? "Entrando…" : "Entrar"}</button>
      </form>
    </div>
  );
}
