"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/** Verifica silenciosamente a cada 3 min se há novidades e exibe barra discreta no topo sem travar a leitura. */
export default function AutoRefresh({ seconds = 180 }: { seconds?: number }) {
  const router = useRouter();
  const baseTs = useRef<number | null>(null);
  const [hasNew, setHasNew] = useState(false);

  useEffect(() => {
    const check = async () => {
      try {
        const r = await fetch("/api/public/pulse", { cache: "no-store" });
        if (!r.ok) return;
        const j = await r.json();
        if (baseTs.current == null) baseTs.current = j.ts;
        else if (j.ts > baseTs.current) setHasNew(true);
      } catch {}
    };
    check();
    const t = setInterval(check, seconds * 1000);
    return () => clearInterval(t);
  }, [seconds]);

  if (!hasNew) return null;
  return (
    <div className="bg-[#FF4500] text-center font-mono text-xs font-bold text-white">
      <button
        onClick={() => {
          setHasNew(false);
          baseTs.current = Date.now();
          router.refresh();
        }}
        className="w-full px-4 py-1.5 hover:underline"
      >
        Novas atualizações disponíveis · Atualizar agora
      </button>
    </div>
  );
}
