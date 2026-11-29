# ALERTA MUNDO — Portal de Inteligência Jornalística & Impacto Econômico

Next.js (App Router) + TypeScript + Tailwind + Prisma (SQLite) + node-cron. **Zero chaves de API**: só RSS oficiais e APIs/dados abertos.

## Rodar
```bash
npm install
npm run setup      # cria o SQLite, agentes e o usuário admin
npm run cycle      # (opcional) 1º ciclo real dos agentes para popular o banco
npm run dev        # http://localhost:3000
```
O agendador (node-cron) inicia junto com o servidor (`src/instrumentation.ts`): ciclo editorial a cada 10 min, health-check a cada 5 min.

## Credenciais iniciais do `/admin` (troque no primeiro acesso)
- Usuário: `admin`
- Senha: `AlertaMundo@2026`

Também impressas no terminal na primeira inicialização. `/admin` está no `robots.txt` (Disallow), com `X-Robots-Tag: noindex`, sem links no site público. Login com bloqueio de 15 min após 5 falhas (por IP+usuário e por usuário). Defina `SESSION_SECRET` forte no `.env` em produção.

## Fontes (todas sem chave)
| Área | Fonte |
|---|---|
| Notícias | RSS: G1, Agência Brasil, CNN Brasil, BBC Brasil, InfoMoney, Canal Rural (Reuters não oferece RSS oficial aberto) |
| Câmbio | AwesomeAPI (fallback: BCB SGS 1) |
| Macro | BCB SGS 432 (Selic), Olinda PTAX |
| Clima | Open-Meteo (27 capitais, 1 request) + NOAA CPC ONI |
| Combustíveis | ANP – planilha `resumo_semanal_lpc` descoberta na página oficial; cache no banco; fallback estimado marcado como tal |
| Alimentos | IBGE/SIDRA tabela 7060 (IPCA: geral, alimentação e bebidas, alimentação no domicílio) |

## Agentes (9)
Diretor (orquestra) → coleta paralela (Repórter Internacional, Repórter Bolso, Analista Agro, Meteorologista, Auditor de Preços, Engenheiro de Plantão) → Checador de Fatos → Editor de Capa. Código em `src/lib/agents/`.

## Motor de síntese
Determinístico por padrão (`src/lib/editor.ts`: classificação semântica por palavras-chave ponderadas, continente, severidade e regras econômicas com dados ao vivo). Se existir `GEMINI_API_KEY` no ambiente, até 5 itens por ciclo são refinados por IA; sem chave, nada muda.

## Limitações conhecidas
- Títulos "próprios" são reescritos por regras (prefixo de editoria + normalização), não por LLM.
- Cotações de grãos/carnes em bolsa não têm API aberta sem chave: o portal usa IPCA (IBGE) e notícias do agro.
- Servidor local: para acesso público, faça deploy (ex.: VPS/Docker) e use HTTPS.
