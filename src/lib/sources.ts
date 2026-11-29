export type Feed = { id: string; name: string; domain: string; url: string; beat: "intl" | "bolso" | "agro" | "tech" };

/** Feeds RSS/Atom públicos (sem chave). Reuters não mantém RSS oficial aberto: coberto via agregação dos demais. */
export const FEEDS: Feed[] = [
  { id: "rss-g1-mundo", name: "G1 · Mundo", domain: "g1.globo.com", url: "https://g1.globo.com/rss/g1/mundo/", beat: "intl" },
  { id: "rss-g1-economia", name: "G1 · Economia", domain: "g1.globo.com", url: "https://g1.globo.com/rss/g1/economia/", beat: "bolso" },
  { id: "rss-g1-politica", name: "G1 · Política", domain: "g1.globo.com", url: "https://g1.globo.com/rss/g1/politica/", beat: "bolso" },
  { id: "rss-ebc-internacional", name: "Agência Brasil · Internacional", domain: "agenciabrasil.ebc.com.br", url: "https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml", beat: "intl" },
  { id: "rss-ebc-economia", name: "Agência Brasil · Economia", domain: "agenciabrasil.ebc.com.br", url: "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml", beat: "bolso" },
  { id: "rss-cnn", name: "CNN Brasil", domain: "cnnbrasil.com.br", url: "https://www.cnnbrasil.com.br/feed/", beat: "intl" },
  { id: "rss-bbc-brasil", name: "BBC News Brasil", domain: "bbc.com", url: "https://feeds.bbci.co.uk/portuguese/rss.xml", beat: "intl" },
  { id: "rss-dw-brasil", name: "DW Brasil", domain: "dw.com", url: "https://rss.dw.com/xml/rss-br-all", beat: "intl" },
  { id: "rss-infomoney", name: "InfoMoney", domain: "infomoney.com.br", url: "https://www.infomoney.com.br/feed/", beat: "bolso" },
  { id: "rss-canalrural", name: "Canal Rural (Agro)", domain: "canalrural.com.br", url: "https://www.canalrural.com.br/feed/", beat: "agro" },
  { id: "rss-tecnoblog", name: "Tecnoblog", domain: "tecnoblog.net", url: "https://tecnoblog.net/feed/", beat: "tech" },
  { id: "rss-olhardigital", name: "Olhar Digital", domain: "olhardigital.com.br", url: "https://olhardigital.com.br/feed/", beat: "tech" },
  { id: "rss-canaltech", name: "Canaltech", domain: "canaltech.com.br", url: "https://canaltech.com.br/rss/", beat: "tech" },
  { id: "rss-g1-tech", name: "G1 · Tecnologia", domain: "g1.globo.com", url: "https://g1.globo.com/rss/g1/tecnologia/", beat: "tech" },
  { id: "rss-mittech", name: "MIT Tech Review Brasil", domain: "mittechreview.com.br", url: "https://mittechreview.com.br/feed/", beat: "tech" },
];

export const TRUSTED_DOMAINS = [
  "globo.com", "g1.globo.com", "ebc.com.br", "agenciabrasil.ebc.com.br", "cnnbrasil.com.br", "bbc.com", "bbc.co.uk", "dw.com", "infomoney.com.br", "canalrural.com.br",
  "tecnoblog.net", "olhardigital.com.br", "canaltech.com.br", "mittechreview.com.br", "inmet.gov.br",
  "reuters.com", "gov.br", "ibge.gov.br",
];

export type ApiSource = { id: string; grp: string; name: string; url: string; fallback?: string };

const brDate = (d: Date) => `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}-${d.getFullYear()}`;

export function apiSources(): ApiSource[] {
  const now = new Date();
  const wk = new Date(now.getTime() - 7 * 86400000);
  return [
    { id: "awesomeapi", grp: "AwesomeAPI", name: "AwesomeAPI · USD/EUR-BRL", url: "https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL", fallback: "BCB SGS 1" },
    { id: "bcb-sgs", grp: "BCB", name: "BCB SGS · Selic meta (432)", url: "https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json" },
    { id: "bcb-ptax", grp: "BCB", name: "BCB Olinda · PTAX", url: `https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@di,dataFinalCotacao=@df)?@di='${brDate(wk)}'&@df='${brDate(now)}'&$top=1&$orderby=dataHoraCotacao%20desc&$format=json`, fallback: "BCB SGS 1" },
    { id: "open-meteo", grp: "Open-Meteo", name: "Open-Meteo · Previsão", url: "https://api.open-meteo.com/v1/forecast?latitude=-23.55&longitude=-46.63&current=temperature_2m&timezone=America%2FSao_Paulo" },
    { id: "noaa-oni", grp: "NOAA", name: "NOAA CPC · ONI (El Niño/La Niña)", url: "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt" },
    { id: "anp", grp: "ANP", name: "ANP · Levantamento semanal de preços", url: "https://www.gov.br/anp/pt-br/assuntos/precos-e-defesa-da-concorrencia/precos/levantamento-de-precos-de-combustiveis-ultimas-semanas-pesquisadas", fallback: "Tabela local (cache/fallback)" },
    { id: "ibge-sidra", grp: "IBGE", name: "IBGE SIDRA · IPCA (tabela 7060)", url: "https://apisidra.ibge.gov.br/values/t/7060/n1/all/v/63/p/last/c315/7170" },
    { id: "b3-acoes", grp: "Bolsa", name: "B3 · Ibovespa & Ações (Yahoo/Brapi)", url: "https://query1.finance.yahoo.com/v8/finance/chart/%5EBVSP?interval=1d&range=2d" },
    { id: "aneel-bandeira", grp: "ANEEL", name: "ANEEL · Bandeira Tarifária", url: "https://dadosabertos.aneel.gov.br/api/3/action/datastore_search?resource_id=0591b8f6-fe54-437b-b72b-1aa2efd46e42&limit=1&sort=DatCompetencia%20desc" },
    { id: "ibge-desocupacao", grp: "IBGE", name: "IBGE SIDRA · Desocupação (PNAD)", url: "https://apisidra.ibge.gov.br/values/t/6381/n1/all/v/4099/p/last" },
    { id: "bcb-salario", grp: "BCB", name: "BCB SGS · Salário Mínimo (1619)", url: "https://api.bcb.gov.br/dados/serie/bcdata.sgs.1619/dados/ultimos/1?formato=json" },
    { id: "inmet-avisos", grp: "INMET", name: "INMET · Alertas Meteorológicos", url: "https://apiprevmet3.inmet.gov.br/avisos/rss" },
    ...FEEDS.map((f) => ({ id: f.id, grp: "RSS", name: f.name, url: f.url })),
  ];
}
