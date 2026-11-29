type A = { id: number; headline: string | null; title: string; summary: string | null; impact: string | null; source: string; link: string; publishedAt: Date; continent: string | null };

const when = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default function NewsCard({ a, accent, big = false }: { a: A; accent: string; big?: boolean }) {
  return (
    <article className="bg-white rounded-lg border border-slate-200 p-4 flex flex-col gap-2 shadow-sm hover:shadow-md transition">
      <div className="flex items-center gap-2 text-[11px] text-slate-500">
        {a.continent && a.continent !== "Global" && <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold uppercase">{a.continent}</span>}
        <time dateTime={a.publishedAt.toISOString()}>{when(a.publishedAt)}</time>
      </div>
      <h3 className={`font-serif font-bold leading-snug ${big ? "text-2xl" : "text-base"}`}>
        <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">{a.headline ?? a.title}</a>
      </h3>
      {a.summary && <p className="text-sm text-slate-600">{a.summary}</p>}
      {a.impact && (
        <div className="mt-1 rounded-md border-l-4 px-3 py-2 text-sm" style={{ borderColor: accent, background: accent + "14" }}>
          <p className="text-[11px] font-extrabold uppercase tracking-wide" style={{ color: accent }}>💰 O que muda no seu bolso</p>
          <p className="text-slate-800">{a.impact}</p>
        </div>
      )}
      <p className="mt-auto text-[11px] text-slate-500">Fonte original: <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold underline">{a.source}</a></p>
    </article>
  );
}
