export default function OfflineScreen() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0A0A0A] px-6 text-center text-white">
      <p className="font-display text-3xl font-bold tracking-tight">
        <span className="text-[#FF4500]">ALERTA</span> MUNDO
      </p>
      <div className="mt-6 max-w-md border border-zinc-800 bg-zinc-950 p-6">
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#FF4500]">Modo Manutenção</p>
        <h1 className="font-display mt-2 text-xl font-bold">Portal temporariamente fora do ar</h1>
        <p className="mt-2 text-sm text-zinc-400">
          O site foi desligado pelo administrador e voltará em breve.
        </p>
      </div>
    </main>
  );
}
