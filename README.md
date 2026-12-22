# Gasolineras Extremadura

[![Versión](https://img.shields.io/badge/versi%C3%B3n-1.5.5-0284c7?style=for-the-badge)](CHANGELOG.md)
[![Astro](https://img.shields.io/badge/Astro-7.4.2-BC52EE?style=for-the-badge&logo=astro&logoColor=white)](https://astro.build)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Chart.js](https://img.shields.io/badge/Chart.js-4.5.1-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white)](https://www.chartjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Licencia MIT](https://img.shields.io/badge/Licencia-MIT-green?style=for-the-badge)](LICENSE)
[![Deploy](https://img.shields.io/badge/Deploy-GitHub_Pages-0f172a?style=for-the-badge&logo=github&logoColor=white)](https://gasolinerasextremadura.es/)

Aplicación web estática (SPA) de **Gasolineras EXTREMADURA** para la consulta diaria e histórica del **precio del combustible en Extremadura (Gasolina 95 E5 y Gasóleo A / Diésel)** en las provincias de Badajoz y Cáceres y sus 179 municipios con estación de servicio.

- **Sitio web en producción:** [https://gasolinerasextremadura.es](https://gasolinerasextremadura.es)
- **Repositorio:** [https://github.com/antoniohh/GasolinerasExtremadura](https://github.com/antoniohh/GasolinerasExtremadura)
- **Autor:** Antonio Horrillo ([antoniohorrillo.com](https://antoniohorrillo.com) · [info@antoniohorrillo.com](mailto:info@antoniohorrillo.com))

---

## 🎯 Características Principales

1. **Mapa Interactivo de Extremadura y Panel Unificado de Capitales (Badajoz / Cáceres):**
   - Captura diaria de las **~441 estaciones de servicio** de Extremadura (con coordenadas GPS `lat`/`lon`) desde la API oficial del MITECO (`FiltroCCAA/11`).
   - Compilación automática diaria con dos ventanas programadas mediante GitHub Actions (`.github/workflows/deploy.yml`): cron principal de madrugada (`12 0 * * *`) y cron de rescate a mediodía (`12 10 * * *`) que se omite en ~2 s si producción ya publicó los precios del día.
   - **Panel unificado de capitales** (izquierda en escritorio, debajo del mapa en móvil) con selectores segmentados de **Capital** (`Badajoz` por defecto | `Cáceres`) y **Combustible** (`Diésel` por defecto | `Gasolina 95`), KPIs de media/mínimo y Top 5 interactivo conectado al mapa.
   - **Mapa interactivo con Leaflet + OpenStreetMap** (derecha en escritorio, primero en móvil) que muestra todas las gasolineras coloreadas por percentiles reales del día, zoom con rueda del ratón, enfoque rápido (`Extremadura | Badajoz | Cáceres`) y popup con precios, horario y ruta en Google Maps.
2. **Precio Hoy en las 16 Principales Localidades (`#principales-localidades`):**
   - Sección dedicada sobre fondo claro con las medias, mínimos y surtidor más económico hoy en las 16 principales ciudades y cabeceras comarcales (Badajoz, Cáceres, Mérida, Plasencia, Don Benito, Almendralejo, Villanueva de la Serena, Navalmoral de la Mata, Zafra, Montijo, Trujillo, Villafranca de los Barros, Miajadas, Coria, Olivenza y Jerez de los Caballeros).
3. **Explorador Interactivo de los 179 Municipios:**
   - Buscador instantáneo por municipio o código postal, filtros por provincia e inicial alfabética, ordenación por precio más barato y desplegable con todas las gasolineras y horarios de cada localidad.
4. **Serie Histórica Consolidada (2025 y 2026):**
   - Más de 700 días de registros diarios consolidados (`01-01-2025` → `02-12-2026`, 701 jornadas) en `public/datos/historico_extremadura_2026.json` y `public/datos/historico_provincias_extremadura_2026.json`.
   - Gráfico interactivo con Chart.js de evolución diaria (filtros por periodo y ámbito provincial) y gráfico comparativo de medias mensuales.
5. **Calculadora Interactiva de Repostaje y Ahorro:**
   - Ajuste de litros, consumo y kilometraje anual para calcular el ahorro real repostando en las estaciones más económicas frente a la media.
6. **SEO Técnico, Textos Legales (LSSI-CE) y Privacidad (RGPD / AEPD):**
   - Marcado estructurado Schema.org (`WebSite`, `WebPage`, `Dataset`, `ItemList` y `FAQPage` dinámica con los precios del día).
   - Activos vectoriales y Open Graph (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `logo.svg`, `og-image.png`, `robots.txt`, `sitemap.xml`, `site.webmanifest` y `CNAME`).
   - Cumplimiento estricto de normativa legal y privacidad con **Google Consent Mode v2** (bloqueo analítico previo por defecto), banner y modal de configuración (`CookieBanner.astro`) y páginas de [Aviso Legal](/aviso-legal/) (`src/pages/aviso-legal.astro`), [Política de Privacidad](/privacidad/) (`src/pages/privacidad.astro`), [Política de Cookies](/cookies/) (`src/pages/cookies.astro`) y [Contacto y Soporte](/contacto/) (`src/pages/contacto.astro`) con Google Analytics 4 (`G-YSZC0MQCHF`).
7. **Ecosistema y Red de Proyectos Abiertos:**
   - Barra superior unificada (`NetworkBar.astro`) 100% responsiva con acceso inmediato y swipe táctil fluido entre proyectos del ecosistema: *Combustible Extremadura*, *Luz Extremadura*, *Embalses Extremadura* y *GlucoLuna*.
   - Módulo enlazado en pie de página con *anchor texts* semánticos optimizados para SEO y traspaso de autoridad inter-dominio (*link equity*).

---

## 🛠️ Comandos de Desarrollo y Scripts de Datos

```bash
# Instalar dependencias (requiere Node.js >= 22.23.4)
npm install

# Actualizar los precios del día actual desde la API de MITECO
npm run actualizar:hoy

# Omitir la descarga si hoy_extremadura.json ya corresponde al día actual (Europe/Madrid)
node scripts/actualizar_precios_hoy.mjs --skip-if-today

# Modo estricto en CI (aborta con código 1 si falla el MITECO, evitando publicar datos antiguos)
node scripts/actualizar_precios_hoy.mjs --skip-if-today --fail-on-error

# Probar conectividad, tiempos DNS/TCP/TLS/TTFB y parseo sin modificar archivos locales
node scripts/actualizar_precios_hoy.mjs --dry-run

# Probar una fuente oficial concreta del MITECO (auto | json | xls) sin escribir archivos
node scripts/actualizar_precios_hoy.mjs --source=xls --dry-run

# Iniciar servidor de desarrollo local
npm run dev

# Compilar para producción (actualiza precios de hoy + genera dist/)
npm run build

# Compilar rápidamente usando los JSON actuales en disco
npm run build:fast

# Previsualizar el sitio compilado localmente
npm run preview

# Actualizar manualmente los JSON históricos al cambiar de mes (incremental)
npm run historico:mes
# O indicando un rango de fechas específico:
node scripts/actualizar_historico_mes.mjs 2026-10-01 2026-10-31

# Regenerar series históricas completas manualmente si fuera necesario:
npm run historico:ext-completo
npm run historico:prov-completo
```

---

## 📁 Estructura del Proyecto

```text
GasolinerasExtremadura/
├── .github/
│   └── workflows/
│       ├── deploy.yml                             # Build diario a las 06:00 AM y despliegue en GitHub Pages
│       └── release.yml                            # Empaquetado ZIP y publicación de release en tags v*
├── docs/
│   ├── guia-api-miteco.md                         # Documentación técnica de la API REST del MITECO
│   ├── migracion-dominio-y-paginas-legales.md     # Registro de migración a gasolinerasextremadura.es y textos legales
│   ├── plan-migracion-dominio-y-paginas-legales.md
│   └── sesion-desarrollo.md                       # Registro técnico del desarrollo y arquitectura
├── public/
│   ├── assets/
│   │   ├── apple-touch-icon.png
│   │   ├── favicon.svg
│   │   ├── icon-192.png
│   │   ├── icon-512.png
│   │   ├── logo.svg
│   │   └── og-image.png
│   ├── datos/
│   │   ├── hoy_extremadura.json                   # Precios del día actual (422 EESS, 179 municipios)
│   │   ├── historico_extremadura_2026.json        # Histórico diario Extremadura 2025-2026
│   │   └── historico_provincias_extremadura_2026.json
│   ├── .nojekyll
│   ├── CNAME                                      # Dominio personalizado: gasolinerasextremadura.es
│   ├── favicon.ico
│   ├── robots.txt
│   ├── site.webmanifest
│   └── sitemap.xml
├── scripts/
│   ├── actualizar_precios_hoy.mjs                 # Captura diaria de las 422 EESS de Extremadura
│   ├── actualizar_historico_mes.mjs               # Actualización incremental mensual del histórico
│   ├── extractor_extremadura.mjs
│   ├── extractor_extremadura_2025.mjs
│   ├── extractor_caceres_badajoz.mjs
│   └── extractor_caceres_badajoz_2025.mjs
├── src/
│   ├── components/
│   │   ├── CookieBanner.astro                     # Aviso y configuración de cookies (Consent Mode v2)
│   │   ├── Footer.astro
│   │   ├── Header.astro
│   │   ├── InstallPrompt.astro
│   │   ├── Logo.astro
│   │   └── NetworkBar.astro
│   ├── data/
│   │   ├── hoy_extremadura.json
│   │   ├── historico_extremadura_2026.json
│   │   ├── historico_provincias_extremadura_2026.json
│   │   └── precios.ts                             # Procesamiento de datos, récords y FAQs dinámicas
│   ├── layouts/
│   │   └── BaseLayout.astro                       # SEO, Open Graph, Consent Mode v2 y JSON-LD Schema.org
│   ├── lib/
│   │   └── site.ts                                # Constantes canónicas y dominio
│   ├── pages/
│   │   ├── datos/
│   │   │   └── version.json.ts                    # Endpoint estático ligero con fechaMiteco para auto-refresco PWA
│   │   ├── aviso-legal.astro                      # Página de Aviso Legal y Condiciones (/aviso-legal/)
│   │   ├── contacto.astro                         # Página de Contacto y Soporte (/contacto/)
│   │   ├── cookies.astro                          # Página de Política de Cookies (/cookies/)
│   │   ├── index.astro                            # SPA principal
│   │   └── privacidad.astro                       # Página de Política de Privacidad RGPD (/privacidad/)
│   ├── scripts/
│   │   └── spa.ts                                 # Buscador de municipios, Chart.js y calculadora
│   └── styles/
│       ├── base.css
│       └── global.css
├── .gitignore
├── .nvmrc
├── AGENTS.md
├── CHANGELOG.md
├── LICENSE
├── README.md
├── astro.config.mjs
├── package.json
└── tsconfig.json
```

---

## 🌐 Despliegue en GitHub Pages (`gasolinerasextremadura.es`)

El repositorio está configurado para desplegarse automáticamente bajo el dominio propio `https://gasolinerasextremadura.es/`:

1. Sube los cambios a la rama `main`.
2. En GitHub, entra en **Settings → Pages** y en **Build and deployment** selecciona **GitHub Actions**.
3. Configura los registros DNS de `gasolinerasextremadura.es` (`A`/`AAAA` en la raíz `@` apuntando a las IPs de GitHub Pages y `CNAME` para `www` apuntando a `antoniohh.github.io`).
4. El workflow `.github/workflows/deploy.yml` se ejecuta automáticamente en cada `push` a `main`, mediante disparo manual (`workflow_dispatch`) y en dos ventanas diarias programadas (`schedule`, `Europe/Madrid`): cron principal de madrugada (`12 0 * * *`) y cron de rescate a mediodía (`12 10 * * *`). Antes de compilar, `check_today` comprueba si ya existen datos del día actual tanto en `src/data/hoy_extremadura.json` como —en eventos `schedule`— en producción (`https://gasolinerasextremadura.es/datos/version.json`): si la web ya muestra los precios de hoy, el cron se omite en ~2 s sin compilar ni desplegar; cuando toca actualizar, consulta en cascada la API REST oficial del MITECO (`FiltroCCAA/11`) y, si falla, activa automáticamente el respaldo oficial horario del Geoportal de Gasolineras (`preciosEESS_es.xls`). Tanto en `schedule` (con datos atrasados) como en `workflow_dispatch` se ejecuta en modo estricto (`--fail-on-error`) para no sobrescribir GitHub Pages con datos antiguos si fallaran ambas fuentes oficiales.

Si necesitas cambiar el dominio en el futuro, actualiza `src/lib/site.ts`, `astro.config.mjs`, `public/CNAME`, `public/robots.txt` y `public/sitemap.xml`.

---

## 📦 Control de Versiones

Versión actual: **1.5.5** · [Historial completo en CHANGELOG.md](CHANGELOG.md)

| Versión | Fecha | Cambios principales |
|---|---|---|
| **1.5.5** | 2026-12-22 | Segundo cron diario de rescate a mediodía (`12 10 * * *`) en `.github/workflows/deploy.yml` con verificación de producción (`/datos/version.json`) en `check_today` para recuperarse automáticamente ante ficheros XLS vacíos puntuales del MITECO sin duplicar despliegues, telemetría ampliada en errores del XLS (`tamaño`, `filasTotales`, `filasDatos`, `fecha`, `Last-Modified`), precios locales del `22/12/2026` (`442` EESS en `184` municipios) y SW `combustible-ex-v1.5.5` |
| **1.5.4** | 2026-12-13 | Respaldo automático 100 % oficial del MITECO en `scripts/actualizar_precios_hoy.mjs`: cascada `API REST FiltroCCAA/11 → Geoportal XLS (preciosEESS_es.xls)` con SheetJS (`xlsx@0.20.3`), paridad numérica exacta (`0,000 €/L`), selector `--source=auto\|json\|xls`, guarda contra retroceso de fecha, conservación íntegra de `--skip-if-today`/`check_today`/`--fail-on-error` y caché SW `combustible-ex-v1.5.4` |
| **1.5.3** | 2026-12-12 | Actualización local de precios del `12/12/2026` (`438` EESS en `183` municipios; Gasolina 95 E5 `1,459 €/L`, Gasóleo A `1,692 €/L`), renovación de `public/sitemap.xml` (`2026-12-12`) y caché SW `combustible-ex-v1.5.3` |
| **1.5.2** | 2026-12-12 | Sustitución de `fetch`/`undici` por `node:https` nativo en `scripts/actualizar_precios_hoy.mjs` para eliminar el corte oculto de 10 s en `connectTimeout` (timeout real de 45 s, 3 intentos progresivos, trazas DNS/TCP/TLS/TTFB y `--dry-run`), modo `--fail-on-error` también en `workflow_dispatch` y SW `combustible-ex-v1.5.2` |
| **1.5.1** | 2026-12-11 | Omisión automática del cron programado (`schedule`) en `.github/workflows/deploy.yml` cuando ya existe un `hoy_extremadura.json` del día actual (`Europe/Madrid`), soporte `--skip-if-today` y `--fail-on-error` con reintentos y diagnóstico de `error.cause` en `scripts/actualizar_precios_hoy.mjs`, actualización local de precios del `11/12/2026` (`439` EESS en `183` municipios) y SW `combustible-ex-v1.5.1` |
| **1.5.0** | 2026-12-04 | Mapa interactivo Leaflet de las ~441 gasolineras de Extremadura (con coordenadas MITECO, percentiles por combustible y zoom con rueda), panel unificado Badajoz/Cáceres Capital (Badajoz y Diésel por defecto), traslado de «Principales Localidades» a sección dedicada (`#principales-localidades`), retirada de `#comparativa-provincias` y banners regionales, mini chip de cobertura en el navbar y SW `combustible-ex-v1.5.0` |
| **1.4.3** | 2026-12-03 | Estrategia `network-first` + `{ cache: "no-cache" }` para HTML y `/datos/` en `public/sw.js` (`combustible-ex-v1.4.3`), endpoint ligero `/datos/version.json` y auto-recarga transparente en navegador y PWA Android al detectar nuevos datos del MITECO (`visibilitychange`, `pageshow` y `controllerchange`) |
| **1.4.2** | 2026-12-03 | Migración al nuevo dominio oficial de la API REST del MITECO (`energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes` con `Accept: application/json`), validación de `Content-Type` JSON, actualización de datos diarios (`03/12/2026`) e históricos hasta el `02-12-2026` (701 días) y caché SW `combustible-ex-v1.4.2` |
| **1.4.1** | 2026-11-17 | Homologación del Service Worker (`public/sw.js` con estrategia *network-first* para `/datos/` y caché `combustible-ex-v1.4.1`) y de `CookieBanner.astro` con la arquitectura de *Luz Extremadura* |
| **1.4.0** | 2026-11-16 | Migración al dominio propio `https://gasolinerasextremadura.es` y marca **Gasolineras EXTREMADURA** (`logo.svg` y `og-image.png`), creación del bloque legal y de contacto completo (`/aviso-legal/`, `/privacidad/`, `/cookies/`, `/contacto/` con correo `info@antoniohorrillo.com`), actualización de sitemap y Service Worker `v1.4.0` |
| **1.3.1** | 2026-11-13 | Renovación de recursos gráficos e identidad visual con Nano Banana (`icon-512.png`, `icon-192.png`, `apple-touch-icon.png`, `favicon.ico` y tarjeta Open Graph `1200×630`) y nuevo isotipo vectorial SVG con componente `<Logo />` en cabecera y pie |
| 1.3.0 | 2026-11-12 | Incorporación de la barra superior transversal `NetworkBar.astro` 100% responsiva y módulo SEO «Red de Proyectos» en el pie de página |
| 1.2.2 | 2026-11-09 | Desacoplamiento de fechas fijas y precios en `<title>` y `<meta description>`, prevención de desfase en SERPs de Google, tarjetas Open Graph perennes y automatización de `<lastmod>` en el sitemap |
| 1.2.1 | 2026-11-03 | Implementación de Google Consent Mode v2 delimitado por región (bloqueo estricto por defecto en el EEE) y actualización de la política de privacidad y cookies |
| 1.2.0 | 2026-11-03 | Simplificación y aligeramiento visual de portada con apertura compacta, soporte de instalación PWA en Chrome móvil y optimización de rendimiento |
| 1.1.0 | 2026-11-02 | Nuevas cajas de precios y Top 5 hoy para Badajoz Capital y Cáceres Capital en portada, e identidad visual completa (icono, favicon y tarjeta Open Graph `1200×630`) generada con Nano Banana |
| 1.0.1 | 2026-11-02 | Incorporación de `AGENTS.md`, consolidación del flujo de publicación en GitHub Releases y paquete de distribución `v1.0.1` |
| 1.0.0 | 2026-11-02 | Lanzamiento inicial en `combustible.antoniohorrillo.com`: precios diarios en 422 EESS, comparativa Badajoz vs Cáceres, buscador de 179 municipios, serie histórica 2025-2026 con 4 gráficos Chart.js, calculadora de ahorro, Consent Mode v2 y actualización diaria automatizada a las 06:00 AM |

El workflow `.github/workflows/release.yml` compila el sitio y adjunta automáticamente `combustible-extremadura-v1.5.5.zip` al publicar una etiqueta `v*` en GitHub. Además, los paquetes precompilados locales se encuentran disponibles en `release/`.

---

## 📄 Licencia y Autoría

Desarrollado por **[Antonio Horrillo](https://antoniohorrillo.com)** ([github.com/antoniohh](https://github.com/antoniohh)).

Este proyecto se distribuye bajo la Licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más detalles. Los datos de precios de carburantes proceden del catálogo de datos abiertos de la Sede Electrónica del MITECO (Orden ITC/2308/2007).
