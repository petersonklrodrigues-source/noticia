export type FetchResult = { ok: boolean; status: number; ms: number; text: string; error?: string };

export async function fetchText(url: string, timeoutMs = 15000, headers: Record<string, string> = {}): Promise<FetchResult> {
  const t0 = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      cache: "no-store",
      headers: {
        "User-Agent": "AlertaMundoBot/1.0 (+leitor RSS/dados abertos; contato: redacao@alertamundo.local)",
        Accept: "application/json, application/rss+xml, application/xml, text/xml, text/plain, */*",
        ...headers,
      },
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, ms: Date.now() - t0, text, error: res.ok ? undefined : `HTTP ${res.status}` };
  } catch (e: any) {
    return { ok: false, status: 0, ms: Date.now() - t0, text: "", error: e?.name === "AbortError" ? "timeout" : String(e?.message ?? e) };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchJson<T = any>(url: string, timeoutMs = 15000): Promise<{ data?: T; ms: number; error?: string }> {
  const r = await fetchText(url, timeoutMs);
  if (!r.ok) return { ms: r.ms, error: r.error };
  try {
    return { data: JSON.parse(r.text) as T, ms: r.ms };
  } catch {
    return { ms: r.ms, error: "JSON inválido" };
  }
}
