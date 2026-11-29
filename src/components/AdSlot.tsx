"use client";
import { useEffect, useRef, useState } from "react";

export type AdMode = "off" | "affiliate" | "network";
export type AdConfig = { mode: AdMode; title?: string; image?: string; text?: string; link?: string; code?: string };

/** Monetização híbrida: Desativado (null), Banner Próprio/Afiliado (R$ 0) ou Rede de Anúncios (AdSense/Monetag/Adsterra). */
export default function AdSlot({ position = "sidebar", slot = "0000000000", className = "" }: { position?: "sidebar" | "in-article"; slot?: string; className?: string }) {
  const [cfg, setCfg] = useState<AdConfig | null>(null);
  const netRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/public/ads")
      .then((r) => r.json())
      .then((j) => alive && setCfg(j?.[position] ?? { mode: "off" }))
      .catch(() => alive && setCfg({ mode: "off" }));
    return () => { alive = false; };
  }, [position]);

  useEffect(() => {
    if (cfg?.mode !== "network" || !cfg.code) return;
    if (/^ca-pub-/i.test(cfg.code.trim())) {
      try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch {}
      return;
    }
    if (netRef.current) {
      if (netRef.current.dataset.loaded === cfg.code) return;
      netRef.current.dataset.loaded = cfg.code;
      netRef.current.innerHTML = cfg.code;
      for (const s of Array.from(netRef.current.querySelectorAll("script"))) {
        const el = document.createElement("script");
        for (const a of Array.from(s.attributes)) el.setAttribute(a.name, a.value);
        if (s.hasAttribute("async")) el.async = true;
        el.text = s.text;
        s.parentNode?.replaceChild(el, s);
      }
    }
  }, [cfg]);

  if (!cfg || cfg.mode === "off") return null;

  if (cfg.mode === "affiliate") {
    if (!cfg.title && !cfg.link) return null;
    const href = cfg.link || "#";
    return (
      <a
        href={href}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className={`group block rounded-sm border border-zinc-200 bg-white p-3.5 transition-colors hover:border-[#FF4500] ${className}`}
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-white">PATROCINADO</span>
          <span className="font-mono text-[10px] font-bold text-[#FF4500]">Oferta ↗</span>
        </div>
        {cfg.image && (
          <div className="mb-2.5 aspect-video w-full overflow-hidden rounded-sm bg-zinc-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={cfg.image} alt={cfg.title ?? "Oferta"} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
          </div>
        )}
        {cfg.title && <p className="font-display text-sm font-bold leading-snug text-zinc-900 group-hover:text-[#FF4500]">{cfg.title}</p>}
        {cfg.text && <p className="mt-1 text-xs leading-relaxed text-zinc-600">{cfg.text}</p>}
      </a>
    );
  }

  // Modo 3: Rede de Anúncios
  const code = (cfg.code ?? "").trim();
  if (/^ca-pub-/i.test(code)) {
    return (
      <div className={`overflow-hidden ${className}`}>
        <ins className="adsbygoogle block" data-ad-client={code} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
      </div>
    );
  }
  return (
    <div className={`mx-auto flex flex-col items-center ${className}`}>
      <span className="mb-1 font-mono text-[9px] uppercase tracking-widest text-zinc-400">Publicidade</span>
      <div ref={netRef} className="relative h-[250px] w-[300px] overflow-hidden rounded-sm border border-zinc-200 bg-[#F4F4F5]" />
    </div>
  );
}
