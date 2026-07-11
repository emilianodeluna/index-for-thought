# Index For Thought

Sitio estático que publica cada día un briefing de oro, plata, Nasdaq, S&P 500, Tesla, Nvidia, Meta y Apple, en español e inglés, con fuentes citadas, termómetro de sentimiento, catalizadores a vigilar y voto de la comunidad. El artículo lo genera Claude usando búsqueda web en tiempo real, y GitHub Actions lo publica solo, automáticamente, cada día laborable.

## Cómo funciona

1. Cada día laborable a las 21:30 UTC, GitHub Actions ejecuta `scripts/generate-article.mjs`.
2. Ese script llama a la API de Claude con búsqueda web activada, investiga los ocho activos y escribe un artículo bilingüe en JSON.
3. El script añade el día a `data/articles.json` (conserva los últimos 60 días) y hace commit + push automáticamente.
4. GitHub Pages sirve `index.html`, que carga `data/articles.json` y renderiza el día más reciente, con navegación para ver días anteriores.

## Puesta en marcha (una sola vez, ~10 minutos)

### 1. Crea el repositorio y sube el proyecto
```bash
cd mercados-site
git init
git add .
git commit -m "Primer commit"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
git push -u origin main
```

### 2. Consigue una API key de Anthropic
En [console.anthropic.com](https://console.anthropic.com) → API Keys → Create Key. Un artículo diario con búsqueda web para 8 activos cuesta céntimos (~$0.05-0.15/día).

### 3. Añade la key como secret del repositorio
GitHub → Settings → Secrets and variables → Actions → New repository secret
- Nombre: `ANTHROPIC_API_KEY`
- Valor: tu API key

### 4. Activa GitHub Pages
GitHub → Settings → Pages → Source: "Deploy from a branch" → Branch `main` / `root` → Save.

### 5. Prueba la generación manualmente
Pestaña **Actions** → "Generar artículo diario" → **Run workflow**. Tarda 1-2 minutos. Revisa que aparezca un commit nuevo con el día de hoy en `data/articles.json`.

## Conectar tu dominio propio (indexforthought.com)

Ya incluí el archivo `CNAME` en la raíz del proyecto con `indexforthought.com` — eso le dice a GitHub Pages qué dominio usar. Te falta configurar la parte del registrador (donde compraste el dominio):

1. **Compra el dominio** en Namecheap, Porkbun, o el registrador que prefieras.
2. **En el panel de DNS de tu dominio**, añade estos registros (para un dominio raíz tipo `indexforthought.com`, sin `www`):

   | Tipo  | Host | Valor                  |
   |-------|------|-------------------------|
   | A     | @    | 185.199.108.153         |
   | A     | @    | 185.199.109.153         |
   | A     | @    | 185.199.110.153         |
   | A     | @    | 185.199.111.153         |

   (Estas son las 4 IPs oficiales de GitHub Pages — añade las 4.)

   Si además quieres que `www.indexforthought.com` funcione, añade también:

   | Tipo  | Host | Valor                          |
   |-------|------|--------------------------------|
   | CNAME | www  | TU_USUARIO.github.io           |

3. **Espera la propagación DNS** (de minutos a ~24h, normalmente rápido).
4. En GitHub → Settings → Pages, escribe `indexforthought.com` en el campo "Custom domain" y guarda. Cuando GitHub verifique el DNS, marca la casilla **"Enforce HTTPS"** (puede tardar unos minutos en aparecer disponible).

A partir de ahí, `indexforthought.com` sirve exactamente el mismo sitio que `TU_USUARIO.github.io/TU_REPO`.

## Nota honesta sobre el voto de la comunidad

Ahora mismo el voto ("¿sube o baja?") se guarda en la memoria del navegador de cada visitante — no es un voto compartido de verdad entre todas las personas que visiten el sitio, y no impide votar varias veces si borras el caché. Para que sea un voto real, agregado entre todos los visitantes y limitado a una vez al día por persona, hace falta una base de datos pequeña (Supabase o Firebase tienen capa gratuita más que suficiente para esto). Puedo montarlo cuando quieras — es un paso aparte, no bloquea publicar el sitio tal cual está.

## Estructura del proyecto
```
index.html                          página completa (estilos, lógica, portada, dashboard)
data/articles.json                  historial de artículos por fecha (lo actualiza el script diario)
scripts/generate-article.mjs        script que llama a Claude y añade el día de hoy
.github/workflows/daily-article.yml automatización diaria
CNAME                                dominio personalizado para GitHub Pages
```
