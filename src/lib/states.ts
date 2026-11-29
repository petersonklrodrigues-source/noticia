export type UF = { uf: string; name: string; city: string; lat: number; lon: number };

export const STATES: UF[] = [
  { uf: "AC", name: "Acre", city: "Rio Branco", lat: -9.97, lon: -67.81 },
  { uf: "AL", name: "Alagoas", city: "Maceió", lat: -9.67, lon: -35.74 },
  { uf: "AP", name: "Amapá", city: "Macapá", lat: 0.03, lon: -51.07 },
  { uf: "AM", name: "Amazonas", city: "Manaus", lat: -3.12, lon: -60.02 },
  { uf: "BA", name: "Bahia", city: "Salvador", lat: -12.97, lon: -38.51 },
  { uf: "CE", name: "Ceará", city: "Fortaleza", lat: -3.73, lon: -38.52 },
  { uf: "DF", name: "Distrito Federal", city: "Brasília", lat: -15.79, lon: -47.88 },
  { uf: "ES", name: "Espírito Santo", city: "Vitória", lat: -20.32, lon: -40.34 },
  { uf: "GO", name: "Goiás", city: "Goiânia", lat: -16.68, lon: -49.25 },
  { uf: "MA", name: "Maranhão", city: "São Luís", lat: -2.53, lon: -44.3 },
  { uf: "MT", name: "Mato Grosso", city: "Cuiabá", lat: -15.6, lon: -56.1 },
  { uf: "MS", name: "Mato Grosso do Sul", city: "Campo Grande", lat: -20.47, lon: -54.62 },
  { uf: "MG", name: "Minas Gerais", city: "Belo Horizonte", lat: -19.92, lon: -43.94 },
  { uf: "PA", name: "Pará", city: "Belém", lat: -1.46, lon: -48.5 },
  { uf: "PB", name: "Paraíba", city: "João Pessoa", lat: -7.12, lon: -34.86 },
  { uf: "PR", name: "Paraná", city: "Curitiba", lat: -25.43, lon: -49.27 },
  { uf: "PE", name: "Pernambuco", city: "Recife", lat: -8.05, lon: -34.88 },
  { uf: "PI", name: "Piauí", city: "Teresina", lat: -5.09, lon: -42.8 },
  { uf: "RJ", name: "Rio de Janeiro", city: "Rio de Janeiro", lat: -22.91, lon: -43.17 },
  { uf: "RN", name: "Rio Grande do Norte", city: "Natal", lat: -5.79, lon: -35.21 },
  { uf: "RS", name: "Rio Grande do Sul", city: "Porto Alegre", lat: -30.03, lon: -51.23 },
  { uf: "RO", name: "Rondônia", city: "Porto Velho", lat: -8.76, lon: -63.9 },
  { uf: "RR", name: "Roraima", city: "Boa Vista", lat: 2.82, lon: -60.67 },
  { uf: "SC", name: "Santa Catarina", city: "Florianópolis", lat: -27.59, lon: -48.55 },
  { uf: "SP", name: "São Paulo", city: "São Paulo", lat: -23.55, lon: -46.63 },
  { uf: "SE", name: "Sergipe", city: "Aracaju", lat: -10.91, lon: -37.07 },
  { uf: "TO", name: "Tocantins", city: "Palmas", lat: -10.18, lon: -48.33 },
];

export const UF_CODES = STATES.map((s) => s.uf);

export function stateName(uf: string) {
  return STATES.find((s) => s.uf === uf)?.name ?? uf;
}

export function weatherLabel(code: number): string {
  if (code === 0) return "Céu limpo";
  if (code <= 2) return "Parcialmente nublado";
  if (code === 3) return "Nublado";
  if (code === 45 || code === 48) return "Neblina";
  if (code >= 51 && code <= 57) return "Garoa";
  if (code >= 61 && code <= 67) return "Chuva";
  if (code >= 71 && code <= 77) return "Neve";
  if (code >= 80 && code <= 82) return "Pancadas de chuva";
  if (code >= 95) return "Tempestade";
  return "Variável";
}
