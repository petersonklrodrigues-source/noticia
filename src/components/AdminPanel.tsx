"use client";
import { useCallback, useEffect, useState } from "react";

const dot: Record<string, string> = { green: "bg-green-500", yellow: "bg-amber-400", red: "bg-red-600" };
const st: Record<string, string> = { idle: "bg-slate-600", working: "bg-blue-600 animate-pulse", error: "bg-red-600" };
const ago = (d?: string | null) => { if (!d) return "nunca"; const s = Math.round((Date.now() - new Date(d).getTime()) / 1000); return s < 60 ? `${s}s atrás` : s < 3600 ? `${Math.round(s / 60)} min atrás` : `${Math.round(s / 3600)} h atrás`; };

export default function AdminPanel({ username, mustChange }: { username: string; mustChange: boolean }) {
  const [tab, setTab] = useState<"redacao" | "monetizacao">("redacao");
  const [data, setData] = useState<any>(null);
  const [busy, setBusy] = useState<string>("");
  const [toast, setToast] = useState("");
  const [pw, setPw] = useState({ current: "", next: "" });
  const [mc, setMc] = useState(mustChange);
  const [siteOnline, setSiteOnline] = useState<boolean>(false);
  const [ads, setAds] = useState<Record<string, any>>({
    sidebar: { mode: "off", title: "", image: "", text: "", link: "", code: "" },
    "in-article": { mode: "off", title: "", image: "", text: "", link: "", code: "" },
  });

  const load = useCallback(() => fetch("/api/admin/status").then((r) => (r.status === 401 ? (window.location.href = "/admin/login", null) : r.json())).then((j) => j && setData(j)), []);
  useEffect(() => {
    load();
    fetch("/api/admin/site").then((r) => r.ok && r.json()).then((j) => j && setSiteOnline(Boolean(j.online))).catch(() => {});
    fetch("/api/admin/monetize").then((r) => r.ok && r.json()).then((j) => j && setAds((prev) => ({ sidebar: { ...prev.sidebar, ...j.sidebar }, "in-article": { ...prev["in-article"], ...j["in-article"] } }))).catch(() => {});
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  async function toggleSite() {
    const next = !siteOnline;
    setBusy("site");
    const r = await fetch("/api/admin/site", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ online: next }) });
    setBusy("");
    if (r.ok) { setSiteOnline(next); setToast(next ? "Site LIGADO e no ar!" : "Site DESLIGADO (modo manutenção)."); }
  }

  async function saveAd(position: "sidebar" | "in-article") {
    setBusy(`ad-${position}`);
    const r = await fetch("/api/admin/monetize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ position, ...ads[position] }) });
    setBusy("");
    setToast(r.ok ? `Slot "${position}" salvo com sucesso.` : "Erro ao salvar monetização.");
  }

  async function run(agent: string, label: string) {
    setBusy(agent); setToast(`Executando: ${label}…`);
    const r = await fetch("/api/admin/run", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ agent }) });
    const j = await r.json().catch(() => ({}));
    setBusy(""); setToast(`${label}: ${j.message ?? j.error ?? "ok"}`); load();
  }
  async function changePw(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch("/api/admin/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(pw) });
    const j = await r.json();
    if (r.ok) { setMc(false); setToast("Senha alterada com sucesso."); setPw({ current: "", next: "" }); } else setToast(j.error);
  }
  async function logout() { await fetch("/api/admin/logout", { method: "POST" }); window.location.href = "/admin/login"; }

  const c = data?.counts ?? {};
  return (
    <div className="min-h-screen bg-slate-100">
      <div className="bg-slate-900 text-white">
        <div className="mx-auto max-w-7xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-lg font-black">🛰️ ALERTA MUNDO · Sala de Comando</h1>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button onClick={toggleSite} disabled={!!busy} className={`rounded px-3 py-1.5 font-bold ${siteOnline ? "bg-emerald-600 text-white" : "bg-zinc-700 text-amber-300"}`}>
              {siteOnline ? "● Site NO AR (Desligar)" : "○ Site FORA DO AR (Ligar)"}
            </button>
            <button onClick={() => setTab("redacao")} className={`rounded px-3 py-1.5 font-bold ${tab === "redacao" ? "bg-white text-slate-900" : "bg-slate-800 text-slate-300"}`}>Redação</button>
            <button onClick={() => setTab("monetizacao")} className={`rounded px-3 py-1.5 font-bold ${tab === "monetizacao" ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-300"}`}>Monetização</button>
            <span className="text-slate-400 ml-2">{username}</span>
            <button onClick={() => run("cycle", "Ciclo completo")} disabled={!!busy} className="rounded bg-red-600 px-3 py-1.5 font-bold disabled:opacity-50">▶ Rodar ciclo agora</button>
            <button onClick={logout} className="rounded bg-slate-700 px-3 py-1.5">Sair</button></div>
        </div>
      </div>
      <div className="mx-auto max-w-7xl p-4 space-y-6">
        {toast && <div className="rounded bg-blue-50 border border-blue-200 p-2 text-sm text-blue-900">{toast}</div>}
        {mc && (
          <form onSubmit={changePw} className="rounded-lg border-2 border-amber-400 bg-amber-50 p-4 space-y-2">
            <p className="font-bold text-amber-900">⚠️ Troque a senha padrão agora (mín. 10 caracteres, letras e números).</p>
            <div className="flex flex-wrap gap-2">
              <input type="password" placeholder="Senha atual" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className="rounded border px-3 py-1.5" />
              <input type="password" placeholder="Nova senha" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className="rounded border px-3 py-1.5" />
              <button className="rounded bg-amber-600 px-4 py-1.5 font-bold text-white">Trocar senha</button>
            </div>
          </form>
        )}

        {tab === "monetizacao" ? (
          <section className="grid gap-6 lg:grid-cols-2">
            {(["sidebar", "in-article"] as const).map((pos) => {
              const cur = ads[pos];
              const setCur = (patch: Record<string, any>) => setAds((prev) => ({ ...prev, [pos]: { ...prev[pos], ...patch } }));
              return (
                <div key={pos} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between border-b pb-2">
                    <h2 className="text-lg font-extrabold">{pos === "sidebar" ? "Slot Lateral (abaixo do Tempo)" : "Slot Interno (dentro da notícia)"}</h2>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono">{pos}</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {([["off", "Desativado"], ["affiliate", "Banner Próprio / Afiliado (R$ 0)"], ["network", "Rede de Anúncios (AdSense / Monetag)"]] as const).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setCur({ mode: m })}
                        className={`rounded border px-3 py-1.5 text-xs font-bold ${cur.mode === m ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700"}`}
                      >{label}</button>
                    ))}
                  </div>
                  {cur.mode === "affiliate" && (
                    <div className="space-y-2 text-sm">
                      <input value={cur.title ?? ""} onChange={(e) => setCur({ title: e.target.value })} placeholder="Título da oferta (ex: Cartão sem anuidade / Oferta Amazon)" className="w-full rounded border px-3 py-2" />
                      <input value={cur.image ?? ""} onChange={(e) => setCur({ image: e.target.value })} placeholder="URL da imagem (opcional)" className="w-full rounded border px-3 py-2" />
                      <input value={cur.text ?? ""} onChange={(e) => setCur({ text: e.target.value })} placeholder="Texto curto explicativo" className="w-full rounded border px-3 py-2" />
                      <input value={cur.link ?? ""} onChange={(e) => setCur({ link: e.target.value })} placeholder="Link de afiliado (Mercado Livre, Amazon, Shopee...)" className="w-full rounded border px-3 py-2" />
                    </div>
                  )}
                  {cur.mode === "network" && (
                    <textarea rows={4} value={cur.code ?? ""} onChange={(e) => setCur({ code: e.target.value })} placeholder="Cole aqui seu ca-pub-XXXXXXXXXXXXXXXX ou o snippet HTML/script (AdSense, Monetag, Adsterra)" className="w-full rounded border px-3 py-2 font-mono text-xs" />
                  )}
                  <button onClick={() => saveAd(pos)} disabled={!!busy} className="rounded bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
                    {busy === `ad-${pos}` ? "Salvando…" : "Salvar configuração"}
                  </button>
                </div>
              );
            })}
          </section>
        ) : (
        <>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
          {[["Publicadas", c.PUBLISHED, "text-green-700"], ["Barradas/descartadas", c.REJECTED, "text-red-700"], ["Na fila (RAW)", c.RAW, "text-slate-700"], ["Verificadas (aguardando editor)", c.VERIFIED, "text-blue-700"]].map(([l, v, cl]) => (
            <div key={l as string} className="rounded-lg bg-white p-3 shadow-sm"><p className={`text-3xl font-black ${cl}`}>{(v as number) ?? 0}</p><p className="text-xs text-slate-500">{l}</p></div>
          ))}
        </div>

        <section>
          <h2 className="mb-2 text-lg font-extrabold">Redação · 15 agentes autônomos</h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {data?.agents?.map((a: any) => {
              const s = a.state; const m = s?.metrics ? JSON.parse(s.metrics) : {};
              return (
                <div key={a.id} className="rounded-lg bg-white p-4 shadow-sm border border-slate-200">
                  <div className="flex items-start gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-full bg-slate-100 text-2xl">{a.icon}</div>
                    <div className="flex-1"><p className="font-bold leading-tight">{a.name}</p><p className="text-xs text-slate-500">{a.role}</p></div>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold text-white ${st[s?.status ?? "idle"]}`}>{s?.status === "working" ? "trabalhando" : s?.status === "error" ? "erro" : "ocioso"}</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-600">{a.desc}</p>
                  <p className="mt-2 text-xs"><b>Última execução:</b> {ago(s?.lastRunAt)} {s?.lastDurationMs != null && `(${s.lastDurationMs} ms)`}</p>
                  <p className="text-xs text-slate-700 break-words min-h-8">{s?.lastMessage ?? "—"}</p>
                  <p className="mt-1 text-[11px] text-slate-500">Execuções: {s?.runs ?? 0} · Erros: {s?.errors ?? 0} · Cron: {a.cron}</p>
                  {Object.keys(m).length > 0 && <p className="text-[11px] text-slate-500">{Object.entries(m).map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
                  <button onClick={() => run(a.id, a.role)} disabled={!!busy} className="mt-2 rounded border border-slate-300 px-2 py-1 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50">{busy === a.id ? "Rodando…" : "Executar agora"}</button>
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-extrabold">Monitor de APIs auto-instaladas</h2>
            <button onClick={() => run("health", "Testar todas")} disabled={!!busy} className="rounded bg-slate-900 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-50">{busy === "health" ? "Testando…" : "Testar Todas Agora"}</button></div>
          <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
            <table className="w-full text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-2 text-left">Status</th><th className="p-2 text-left">Grupo</th><th className="p-2 text-left">Fonte</th><th className="p-2 text-right">Latência</th><th className="p-2 text-left">HTTP / Erro</th><th className="p-2 text-left">Último OK</th></tr></thead>
              <tbody>{data?.health?.map((h: any) => (
                <tr key={h.id} className="border-t"><td className="p-2"><span className={`inline-block h-3 w-3 rounded-full ${dot[h.status]}`} /></td><td className="p-2 font-semibold">{h.grp}</td><td className="p-2">{h.name}</td><td className="p-2 text-right tabular-nums">{h.latencyMs} ms</td><td className="p-2 text-xs">{h.httpStatus || ""} {h.error ?? ""}</td><td className="p-2 text-xs">{ago(h.lastOk)}</td></tr>))}
                {!data?.health?.length && <tr><td colSpan={6} className="p-3 text-slate-500">Sem testes ainda.</td></tr>}</tbody></table>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg bg-white p-4 shadow-sm"><h2 className="mb-2 text-lg font-extrabold">Auditoria · aprovadas vs. barradas</h2>
            <ul className="max-h-96 overflow-y-auto divide-y text-sm">{data?.recent?.map((a: any) => (
              <li key={a.id} className="py-1.5"><span className={`mr-2 rounded px-1.5 py-0.5 text-[10px] font-bold text-white ${a.status === "PUBLISHED" ? "bg-green-600" : "bg-red-600"}`}>{a.status === "PUBLISHED" ? "APROVADA" : "BARRADA"}</span>
                <a href={a.link} target="_blank" rel="noopener noreferrer" className="hover:underline">{a.headline ?? a.title}</a><span className="block text-[11px] text-slate-500">{a.source}{a.section ? ` · ${a.section}` : ""}{a.reason ? ` · ${a.reason}` : ""}</span></li>))}</ul></div>
          <div className="rounded-lg bg-white p-4 shadow-sm"><h2 className="mb-2 text-lg font-extrabold">Auditor de preços · bloqueios</h2>
            <ul className="max-h-96 overflow-y-auto divide-y text-sm">{data?.audit?.map((a: any) => <li key={a.id} className="py-1.5"><span className="text-[11px] text-slate-500">{new Date(a.at).toLocaleString("pt-BR")} · {a.kind}</span><br />{a.detail}</li>)}
              {!data?.audit?.length && <li className="py-2 text-slate-500">Nenhum valor anômalo bloqueado até agora. ✅</li>}</ul></div>
        </section>
        {!mc && (
          <details className="rounded-lg bg-white p-4 shadow-sm"><summary className="cursor-pointer font-bold">Alterar senha</summary>
            <form onSubmit={changePw} className="mt-2 flex flex-wrap gap-2"><input type="password" placeholder="Senha atual" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} className="rounded border px-3 py-1.5" /><input type="password" placeholder="Nova senha" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} className="rounded border px-3 py-1.5" /><button className="rounded bg-slate-900 px-4 py-1.5 font-bold text-white">Salvar</button></form></details>
        )}
        </>
        )}
      </div>
    </div>
  );
}
