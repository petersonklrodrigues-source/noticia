export type SectionKey = "BOLSO" | "GUERRA" | "ECONOMIA" | "TECNOLOGIA" | "ALIMENTOS" | "COMBUSTIVEL" | "CLIMA";

export const SECTIONS: { key: SectionKey; tab: string; title: string; short: string; color: string; subs: string[] }[] = [
  { key: "BOLSO", tab: "Seu Bolso", title: "Seu Bolso: Pix, Contas, Impostos & Direitos", short: "Seu Bolso", color: "#059669", subs: ["Todos", "Pix & Bancos", "Impostos & Direitos", "MEI & Trabalho", "Conta de Luz & Gás"] },
  { key: "GUERRA", tab: "Guerras", title: "Guerras & Continentes", short: "Guerras", color: "#D90429", subs: ["Todos", "Oriente Médio", "Europa", "Ásia", "Américas", "África", "Outros"] },
  { key: "ECONOMIA", tab: "Economia & Bolsa", title: "Economia, Bolsa & Taxações", short: "Economia", color: "#1D4ED8", subs: ["Todos", "Dólar & Câmbio", "Juros & Inflação", "Taxações & Comércio", "Impostos & Leis", "Mercado & Emprego"] },
  { key: "TECNOLOGIA", tab: "Tecnologia & IA", title: "Tecnologia, IA & Segurança Digital", short: "Tech & IA", color: "#7C3AED", subs: ["Todos", "Inteligência Artificial", "Big Techs & Mercado", "Segurança & Golpes Digitais", "Trabalho & Negócios"] },
  { key: "ALIMENTOS", tab: "Alimentos & Cesta", title: "Alimentos, Carnes & Cesta Básica", short: "Alimentos", color: "#C2410C", subs: ["Todos", "Carnes", "Grãos", "Cesta Básica", "Inflação"] },
  { key: "COMBUSTIVEL", tab: "Combustíveis & Gás", title: "Combustíveis & Gás", short: "Combustíveis", color: "#F59E0B", subs: ["Todos", "Gasolina", "Diesel", "Etanol", "Gás de Cozinha", "Petróleo"] },
  { key: "CLIMA", tab: "Clima & El Niño", title: "Clima & El Niño", short: "Clima", color: "#0891B2", subs: ["Todos", "El Niño / La Niña", "Chuvas", "Calor & Seca", "Frio"] },
];

export const sectionOf = (k?: string | null) => SECTIONS.find((s) => s.key === k);
