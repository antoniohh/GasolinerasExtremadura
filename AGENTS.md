# Directrices para Agentes (AGENTS.md) — Gasolineras Extremadura

Este documento define las reglas operativas, de arquitectura y de publicación de versiones que cualquier agente de IA debe cumplir estrictamente al trabajar en este repositorio.

---

## 1. Regla Crítica sobre Git Tags y Releases

> **PROHIBIDO CREAR ETIQUETAS GIT (`git tag`) LOCALMENTE.**
> - **NUNCA** ejecutes `git tag` ni `git push --tags`.
> - El usuario gestiona la creación de etiquetas y la publicación de releases manualmente desde su cliente de GitHub o la interfaz web de GitHub.
> - Cuando el usuario pida preparar una nueva release (ej. `v1.0.1`), debes:
>   1. Actualizar la versión en `package.json` y `package-lock.json`.
>   2. Documentar la versión en `CHANGELOG.md`, `README.md` y `docs/`.
>   3. Compilar el proyecto (`npm run check` y `npm run build:fast`).
>   4. Generar en la carpeta `release/` (ignorada por Git):
>      - `release/combustible-extremadura-vX.Y.Z.zip` (con el contenido de `dist/`)
>      - `release/combustible-extremadura-vX.Y.Z.zip.sha256`
>      - `release/RELEASE_NOTES_vX.Y.Z.md`
>   5. Hacer únicamente `git add` y `git commit` en la rama `main` (sin crear ningún tag).

---

## 2. Identidad y Configuración del Proyecto

- **Nombre:** Gasolineras Extremadura (`combustible-extremadura`)
- **Dominio de producción:** `https://gasolinerasextremadura.es` (configurado en `public/CNAME`, `astro.config.mjs` y `src/lib/site.ts`)
- **Repositorio:** `https://github.com/antoniohh/GasolinerasExtremadura`
- **Autor:** Antonio Horrillo (`https://antoniohorrillo.com`)
- **Stack:** Astro 7 (`output: "static"`, `trailingSlash: "always"`), Tailwind CSS v4 (`@tailwindcss/vite`), Chart.js 4.5, Leaflet 1.9, `@lucide/astro` y TypeScript estricto sobre Node.js `>= 22.23.4` (`.nvmrc`).

---

## 3. Arquitectura de Datos y Actualización Diaria

- Los datos diarios provienen de la API REST oficial del MITECO bajo el dominio vigente **`https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes`** (`FiltroCCAA/11` para Extremadura; documentación oficial en `/help`).
- **Cabecera JSON obligatoria:** Todas las llamadas HTTP a la API del MITECO deben incluir explícitamente `Accept: application/json`, ya que el servicio devuelve XML por defecto cuando no se negocia JSON.
- `scripts/actualizar_precios_hoy.mjs` (`npm run actualizar:hoy`) descarga las estaciones de servicio activas de Extremadura (~442 EESS con sus coordenadas `lat`/`lon` e `ideess` para el mapa interactivo) en cascada **100 % oficial del MITECO** mediante `node:https` nativo (evitando el `connectTimeout` interno de 10 s de `fetch`/`undici`): primero intenta la API REST (`FiltroCCAA/11`, `15 s × 2` intentos en modo `auto`, validando `Content-Type` JSON) y, si falla, activa automáticamente el respaldo oficial horario del Geoportal de Gasolineras (`https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls`, `45 s × 3` intentos, parseado en memoria con SheetJS `xlsx@0.20.3`, cruzando `ideess`/`idMunicipio` contra el JSON previo e incluyendo telemetría de tamaño, filas totales/datos, fecha y `Last-Modified` si llega vacío). Calcula las medias de Extremadura, Badajoz, Cáceres, las 16 localidades principales y los municipios con surtidor (~184 municipios), impide retroceder a una fecha anterior y guarda el resultado tanto en `src/data/hoy_extremadura.json` como en `public/datos/hoy_extremadura.json` (soporta `--skip-if-today`, `--fail-on-error`, `--dry-run` y `--source=auto|json|xls`).
- `scripts/actualizar_historico_mes.mjs` (`npm run historico:mes`) actualiza incrementalmente las series históricas 2025–2026 (`historico_extremadura_2026.json` y `historico_provincias_extremadura_2026.json`).
- El workflow `.github/workflows/deploy.yml` se ejecuta automáticamente en dos ventanas diarias (`schedule`: cron principal de madrugada `12 0 * * *` y cron de rescate a mediodía `12 10 * * *`), en cada `push` a `main` y mediante `workflow_dispatch`. Antes de compilar, `check_today` comprueba si ya existen datos del día actual (`Europe/Madrid`) tanto en `src/data/hoy_extremadura.json` como —en eventos `schedule`— en producción (`https://gasolinerasextremadura.es/datos/version.json`): si ya está actualizado, el cron se omite en ~2 s sin compilar ni desplegar; si falta el día actual, tanto `schedule` como `workflow_dispatch` usan `--fail-on-error` para no sobrescribir GitHub Pages con datos atrasados ante fallos del MITECO.
- **Frescura de datos y PWA (`public/sw.js`, `src/pages/datos/version.json.ts` y `src/layouts/BaseLayout.astro`):**
  - El Service Worker debe servir siempre **navegación HTML y `/datos/` con estrategia `network-first` + `{ cache: "no-cache" }`** (nunca `cache-first` para `/`, ya que los precios diarios están incrustados en el HTML estático), reservando la caché únicamente como respaldo offline y dejando `/datos/version.json` como *network-only*.
  - El cliente registra `/sw.js` con `{ updateViaCache: "none" }` y comprueba `/datos/version.json` al cargar, al volver a primer plano (`visibilitychange`) y en `pageshow` (`bfcache`) para recargar automáticamente una sola vez (protegido por `sessionStorage`) cuando exista una `fechaMiteco` más reciente.

---

## 4. Estándares de Interfaz, Accesibilidad y Privacidad

- **Contraste y legibilidad:** Cumplir siempre ratios WCAG AA/AAA, especialmente en cabeceras oscuras (`bg-slate-900` / `bg-slate-950`) y tablas numéricas (`font-variant-numeric: tabular-nums`).
- **Privacidad y Textos Legales (LSSI-CE / RGPD / AEPD):** Mantener Google Consent Mode v2 con `analytics_storage: 'denied'` por defecto en `src/layouts/BaseLayout.astro`, gestión mediante `src/components/CookieBanner.astro` y páginas legales y de contacto completas en `src/pages/aviso-legal.astro`, `src/pages/privacidad.astro`, `src/pages/cookies.astro` y `src/pages/contacto.astro`.

---

## 5. Ecosistema de Red y Enlazado Inter-Dominio

- **Componente `NetworkBar.astro`:** Barra superior unificada de 36px que enlaza los proyectos del ecosistema (*Combustible*, *Luz*, *Embalses*, *GlucoLuna* y `antoniohorrillo.com`). Debe mantenerse 100% responsiva (scroll horizontal táctil en viewport móvil sin alterar la altura del viewport ni provocar desbordamientos horizontales).
- **Enlazado en `Footer.astro`:** Columna dedicada a la Red de Proyectos con enlaces semánticos y textos de ancla descriptivos (*anchor text* SEO) para la transmisión limpia de autoridad de dominio (*link equity*).
