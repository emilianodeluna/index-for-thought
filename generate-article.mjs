// generate-article.mjs
// Llama a la API de Claude (con búsqueda web activada) para investigar el día de mercado
// en oro, plata, Nasdaq, S&P 500, Tesla, Nvidia, Meta y Apple, y añade una nueva entrada
// del día a data/articles.json (bilingüe ES/EN, con termómetro de sentimiento y catalizadores).
//
// Requiere la variable de entorno ANTHROPIC_API_KEY (se inyecta como secret en GitHub Actions).

import fs from "node:fs/promises";
import path from "node:path";

const API_KEY = process.env.ANTHROPIC_API_KEY;
if (!API_KEY) {
  console.error("Falta la variable de entorno ANTHROPIC_API_KEY");
  process.exit(1);
}

const MODEL = "claude-sonnet-4-6";
const ROOT = path.resolve(new URL(".", import.meta.url).pathname, "..");
const DATA_PATH = path.join(ROOT, "data", "articles.json");
const MAX_DAYS_KEPT = 60; // cuántos días de historial conservar en el archivo

const ASSETS = [
  { key: "GOLD",   nameEs: "Oro",              nameEn: "Gold" },
  { key: "SILVER", nameEs: "Plata",            nameEn: "Silver" },
  { key: "IXIC",   nameEs: "Nasdaq Composite",  nameEn: "Nasdaq Composite" },
  { key: "SPX",    nameEs: "S&P 500",           nameEn: "S&P 500" },
  { key: "TSLA",   nameEs: "Tesla",             nameEn: "Tesla" },
  { key: "NVDA",   nameEs: "Nvidia",            nameEn: "Nvidia" },
  { key: "META",   nameEs: "Meta",              nameEn: "Meta" },
  { key: "AAPL",   nameEs: "Apple",             nameEn: "Apple" }
];

function marketDateISO() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
  return fmt.format(now); // YYYY-MM-DD
}

const SCHEMA_EXAMPLE = {
  date: "YYYY-MM-DD",
  headline: { es: "Titular en español", en: "Headline in English" },
  summary: { es: "Resumen 1-2 frases", en: "1-2 sentence summary" },
  tickers: ASSETS.map(a => ({ symbol: a.key, price: "0.00", change_pct: 0.0 })),
  sections: ASSETS.map(a => ({
    asset: { es: a.nameEs, en: a.nameEn },
    ticker: a.key,
    price: "precio con formato",
    change_pct: 0.0,
    sentiment: "alcista | neutral | bajista (lectura del TONO de las noticias de hoy, nunca una predicción de precio)",
    sentiment_score: "número entre -1 y 1",
    sentiment_reason: { es: "una frase, máx 25 palabras", en: "one sentence, max 25 words" },
    body: {
      es: "Dos párrafos separados por \\n\\n, en español, explicando QUÉ pasó y POR QUÉ (catalizadores, datos, resultados, flujos).",
      en: "Two paragraphs separated by \\n\\n, in English, explaining WHAT happened and WHY."
    },
    watch: [
      { date: "YYYY-MM-DD o 'próxima sesión'/'next session'", event: { es: "evento concreto", en: "concrete event" }, why: { es: "por qué importa", en: "why it matters" } }
    ],
    sources: [{ title: "Nombre de la fuente", url: "https://..." }]
  }))
};

const SYSTEM_PROMPT = `Eres el redactor jefe de "Index For Thought", un briefing financiero diario bilingüe (español e inglés) que cubre oro, plata, el Nasdaq Composite, el S&P 500, Tesla, Nvidia, Meta y Apple.

Tu trabajo: usar la herramienta de búsqueda web para investigar el cierre de mercado más reciente y los catalizadores del día de esos ocho activos, y escribir un artículo en AMBOS idiomas explicando QUÉ pasó y, sobre todo, POR QUÉ.

Reglas estrictas:
- Investiga cada uno de los ocho activos por separado con búsquedas específicas antes de escribir (precio/cierre, noticias del día, catalizadores próximos).
- Cada sección lleva 2-4 fuentes reales (título + URL exacta de los resultados de búsqueda), priorizando fuentes primarias/de referencia.
- Nunca inventes cifras: usa el dato más reciente disponible si no hay uno exacto para hoy.
- Nunca copies frases textuales largas; escribe siempre con tus propias palabras.
- TODO el contenido (headline, summary, sentiment_reason, body, watch) debe ir en español E inglés — dos traducciones fieles, no un resumen de una a partir de la otra.
- "sentiment"/"sentiment_score" son una lectura del TONO de las noticias de hoy, nunca una predicción de precio ni recomendación de inversión.
- "watch" solo lista eventos concretos, verificables y con fecha (resultados, reuniones de bancos centrales, vencimientos). Nada especulativo.
- Responde ÚNICAMENTE con un objeto JSON válido (sin markdown, sin texto antes o después) con este esquema exacto:

${JSON.stringify(SCHEMA_EXAMPLE, null, 2)}`;

async function callClaude(messages, tools) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: MODEL, max_tokens: 8000, system: SYSTEM_PROMPT, messages, tools }),
  });
  if (!res.ok) { const text = await res.text(); throw new Error(`Anthropic API error ${res.status}: ${text}`); }
  return res.json();
}

function extractText(data) {
  return (data.content || []).filter(b => b.type === "text").map(b => b.text).join("\n");
}
function extractJSON(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1) throw new Error("No se encontró JSON en la respuesta del modelo");
  return JSON.parse(text.slice(start, end + 1));
}

async function main() {
  const date = marketDateISO();
  console.log(`Generando artículo para ${date}...`);

  const messages = [{
    role: "user",
    content: `Investiga el mercado de hoy (${date}) para oro, plata, Nasdaq Composite, S&P 500, Tesla, Nvidia, Meta y Apple, y entrégame el artículo del día en el esquema indicado, en español e inglés. Usa la búsqueda web todas las veces que necesites (al menos una por activo).`
  }];
  const tools = [{ type: "web_search_20250305", name: "web_search" }];

  let data = await callClaude(messages, tools);
  let turns = 0;
  while (data.stop_reason === "tool_use" && turns < 12) {
    messages.push({ role: "assistant", content: data.content });
    data = await callClaude(messages, tools);
    turns += 1;
  }

  const article = extractJSON(extractText(data));
  article.date = date;

  // Cargar archivo existente y añadir/actualizar el día de hoy
  let articlesByDate = {};
  try {
    articlesByDate = JSON.parse(await fs.readFile(DATA_PATH, "utf-8"));
  } catch { articlesByDate = {}; }

  articlesByDate[date] = article;

  // Recortar a los últimos MAX_DAYS_KEPT días para que el archivo no crezca sin límite
  const sortedDates = Object.keys(articlesByDate).sort().reverse();
  const trimmed = {};
  sortedDates.slice(0, MAX_DAYS_KEPT).forEach(d => { trimmed[d] = articlesByDate[d]; });

  await fs.mkdir(path.dirname(DATA_PATH), { recursive: true });
  await fs.writeFile(DATA_PATH, JSON.stringify(trimmed, null, 2), "utf-8");

  console.log(`Artículo de ${date} guardado: "${article.headline.es}"`);
}

main().catch(err => { console.error(err); process.exit(1); });
