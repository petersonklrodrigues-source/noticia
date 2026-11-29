import fs from "node:fs";
fs.mkdirSync("public/themes", { recursive: true });
const themes = [
  ["desmatamento", "#064e3b", "#166534", "Amazônia & Meio Ambiente", "🌲"],
  ["queimadas", "#7c2d12", "#dc2626", "Alerta de Queimadas", "🔥"],
  ["soja-agro", "#365314", "#ca8a04", "Safra, Soja & Grãos", "🌾"],
  ["carne-gado", "#7f1d1d", "#c2410c", "Pecuária & Carnes", "🥩"],
  ["petroleo-gasolina", "#1e293b", "#d97706", "Petróleo & Combustíveis", "⛽"],
  ["bolsa-acoes", "#0A1128", "#1d4ed8", "Bolsa, B3 & Mercados", "📈"],
  ["dolar-cambio", "#065f46", "#059669", "Dólar, Câmbio & Juros", "💵"],
  ["guerra-misseis", "#450a0a", "#D90429", "Conflitos & Geopolítica", "⚔️"],
  ["clima-chuva", "#083344", "#0891b2", "Clima, Chuvas & El Niño", "🌦️"],
  ["economia-geral", "#0A1128", "#F59E0B", "Economia & Seu Bolso", "💰"],
  ["tech-ia", "#1E1B4B", "#7C3AED", "Tecnologia, IA & Segurança", "🤖"],
];
for (const [id, c1, c2, label, emoji] of themes) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="800" height="450" fill="url(#g)"/><circle cx="680" cy="90" r="180" fill="white" fill-opacity="0.06"/><circle cx="120" cy="380" r="140" fill="white" fill-opacity="0.05"/><text x="400" y="215" text-anchor="middle" font-size="96">${emoji}</text><text x="400" y="305" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="28" font-weight="800" fill="white" fill-opacity="0.92">${label}</text><text x="400" y="345" text-anchor="middle" font-family="system-ui,Segoe UI,sans-serif" font-size="16" font-weight="600" fill="white" fill-opacity="0.65">ALERTA MUNDO · ILUSTRAÇÃO TEMÁTICA</text></svg>`;
  fs.writeFileSync(`public/themes/${id}.svg`, svg);
}
console.log("SVGs criados:", themes.length);
