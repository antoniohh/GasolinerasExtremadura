# Changelog

Todas las versiones relevantes de **Gasolineras Extremadura**. El proyecto sigue [Versionado Semántico](https://semver.org/lang/es/).

## [1.5.5] — 2026-12-22

Rescate automático a mediodía ante publicaciones vacías puntuales del fichero horario del MITECO (`preciosEESS_es.xls`), comprobación en vivo de producción (`/datos/version.json`) en el workflow diario, telemetría enriquecida de errores XLS y actualización de datos locales del `22/12/2026`.

### Añadido y Mejorado

- **Segundo cron de rescate automático y validación contra producción ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))**:
  - Incorporación de una segunda ventana programada a mediodía (`12 10 * * *` → `10:12 UTC`, `11:12 CET` invierno / `12:12 CEST` verano) junto al cron principal de madrugada (`12 0 * * *`) para recuperarse de forma desatendida si el generador horario del MITECO publica temporalmente un `preciosEESS_es.xls` vacío de madrugada (incidencia observada el `22/12/2026` entre las `00:00` y las `07:00 CET`).
  - Mejora del paso `check_today` para comprobar, en eventos `schedule`, tanto `src/data/hoy_extremadura.json` como la fecha vigente publicada en producción (`https://gasolinerasextremadura.es/datos/version.json`, con timeout de 8 s y fallback seguro): si producción ya muestra el día actual, el cron de rescate se omite en ~2 s sin compilar ni redesplegar.
- **Telemetría ampliada en errores del Geoportal XLS ([`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs))**:
  - Registro detallado del tamaño recibido (`KB`/`MB`), `Last-Modified`, `filasTotales`, `filasDatos` (no vacías) y `fecha` cuando `preciosEESS_es.xls` llega sin hojas, vacío, sin cabeceras o sin estaciones activas de Extremadura, facilitando distinguir en un vistazo una incidencia del fichero del MITECO de un problema de red.
- **Datos diarios, documentación y Service Worker ([`src/data/hoy_extremadura.json`](src/data/hoy_extremadura.json), [`public/datos/hoy_extremadura.json`](public/datos/hoy_extremadura.json), [`public/sitemap.xml`](public/sitemap.xml), [`public/sw.js`](public/sw.js))**:
  - Actualización local de precios del `22/12/2026 22:03:58` (`442` estaciones en `184` municipios; Gasolina 95 E5 `1,439 €/L`, Gasóleo A `1,627 €/L`; Badajoz `1,432 / 1,609 €/L`, Cáceres `1,450 / 1,658 €/L`) y `<lastmod>` del sitemap a `2026-12-22`.
  - Actualización de `README.md`, `AGENTS.md`, `docs/plan-respaldo-fuentes-datos-miteco.md`, `docs/guia-api-miteco.md` y `docs/sesion-desarrollo.md`.
  - Caché del Service Worker elevada a `combustible-ex-v1.5.5`.

## [1.5.4] — 2026-12-13

Respaldo automático 100 % oficial del MITECO mediante el archivo horario del Geoportal de Gasolineras (`https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls`) cuando la API REST (`energia.serviciosmin.gob.es`) no responde desde fuera de España, manteniendo intactos todos los controles de frescura (`--skip-if-today`, `check_today` y `--fail-on-error`).

### Añadido y Mejorado

- **Cascada 100 % oficial del MITECO ([`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs))**:
  - **Fuente 1 (Principal):** API REST oficial del MITECO (`energia.serviciosmin.gob.es/.../FiltroCCAA/11`) con `node:https` nativo (`15 s × 2` intentos en modo `auto` para no demorar el CI cuando Azure está filtrado; ~225 ms desde España).
  - **Fuente 2 (Respaldo automático oficial):** si la API JSON falla, descarga automáticamente el Excel oficial horario del Geoportal de Gasolineras (`https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls`, IP `192.187.17.96` / Apache, `45 s × 3` intentos) y lo parsea en memoria mediante SheetJS (`xlsx@0.20.3` en `devDependencies`).
  - Detección dinámica de cabeceras y fecha oficial (`Fecha: DD/MM/YYYY HH:MM`), filtrado de `BADAJOZ` y `CÁCERES`, normalización de nombres de municipios y reconstrucción automática de `ideess` e `idMunicipio` cruzando contra el `src/data/hoy_extremadura.json` previo (paridad exacta verificada: `438` estaciones, `183` municipios y `0,000 €/L` de desviación).
  - Nueva guarda contra retroceso de fecha (rechaza sobrescribir el JSON vigente con datos de una fecha estrictamente anterior), campo de trazabilidad `fuenteDatos` y selector CLI `--source=auto|json|xls` (`MITECO_SOURCE`).
- **Workflow de despliegue ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))**:
  - Conserva intactos `check_today`, `--skip-if-today` y `--fail-on-error`, actualizando la etiqueta del paso de captura a `MITECO API → Geoportal XLS`.
  - Se mantiene deliberadamente `hoy_extremadura.json` en `12/12/2026` al publicar `v1.5.4` el `13/12/2026` para verificar automáticamente la descarga oficial en vivo durante el despliegue en GitHub Actions.
- **Documentación y Service Worker ([`docs/plan-respaldo-fuentes-datos-miteco.md`](docs/plan-respaldo-fuentes-datos-miteco.md), [`docs/guia-api-miteco.md`](docs/guia-api-miteco.md), [`public/sw.js`](public/sw.js))**:
  - Documentación completa del diagnóstico de red, la arquitectura oficial en cascada y la comparativa de paridad numérica.
  - Caché del Service Worker elevada a `combustible-ex-v1.5.4`.

## [1.5.3] — 2026-12-12

Actualización local de los precios oficiales del `12/12/2026` tras confirmar en GitHub Actions (`144 s` en 3 intentos de 45 s) que la red del MITECO (`192.187.17.113`) descarta las conexiones procedentes de los runners de Azure, junto con la renovación del sitemap y del Service Worker.

### Actualizado

- **Datos diarios del `12/12/2026` ([`src/data/hoy_extremadura.json`](src/data/hoy_extremadura.json), [`public/datos/hoy_extremadura.json`](public/datos/hoy_extremadura.json) y [`public/sitemap.xml`](public/sitemap.xml))**:
  - Captura oficial desde el MITECO (`12/12/2026 2:25:17` en `269 ms`): **438 estaciones activas** en **183 municipios** (`280` en Badajoz y `158` en Cáceres).
  - Medias regionales: Gasolina 95 E5 **`1,459 €/L`** y Gasóleo A **`1,692 €/L`** (Badajoz: G95 `1,452 €/L` · Diésel `1,678 €/L`; Cáceres: G95 `1,472 €/L` · Diésel `1,717 €/L`).
  - Renovación de `<lastmod>` en `public/sitemap.xml` a `2026-12-12`.
- **Service Worker ([`public/sw.js`](public/sw.js))**:
  - Caché actualizada a `combustible-ex-v1.5.3`.

## [1.5.2] — 2026-12-12

Sustitución del cliente `fetch` (`undici`) por `node:https` nativo en la consulta diaria al MITECO para eliminar el límite interno oculto de 10 segundos en `connectTimeout`, ampliando el timeout real de conexión y descarga a **45 segundos** con 3 reintentos progresivos, telemetría de red por fases y modo estricto (`--fail-on-error`) también en ejecuciones manuales (`workflow_dispatch`).

### Corregido y Mejorado

- **Cliente HTTPS nativo con timeout real de 45 s ([`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs))**:
  - Reemplazo de `fetch` (que en Node.js/`undici` corta la conexión TCP/TLS a los 10 segundos aunque `AbortSignal.timeout` sea mayor) por `node:https` con timeout real de **45 000 ms** (`MITECO_TIMEOUT_MS`), resolución IPv4 explícita (`family: 4`), soporte de compresión (`gzip`, `deflate`, `br`) y redirecciones seguras.
  - Incremento a **3 intentos** (`MITECO_MAX_INTENTOS = 3`) con espera progresiva (`3 s`, `6 s`).
  - Telemetría detallada por fases en consola (`DNS`, `TCP`, `TLS`, `TTFB`, `Total` y tamaño en KB) y reporte de la fase exacta y milisegundos transcurridos en caso de error o timeout.
  - Nueva bandera opcional `--dry-run` (`DRY_RUN=true`) para verificar la descarga y el parseo sin sobrescribir `hoy_extremadura.json` ni `sitemap.xml`.
- **Modo estricto en ejecución manual ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))**:
  - El disparo manual (`workflow_dispatch`) ejecuta ahora `node scripts/actualizar_precios_hoy.mjs --fail-on-error` para detectar inmediatamente si la descarga desde GitHub Actions falla, en lugar de finalizar en verde con el JSON anterior.
  - `hoy_extremadura.json` se mantiene deliberadamente en los datos del `11/12/2026` al publicar `v1.5.2` para validar en vivo la captura directa desde GitHub Actions con el nuevo timeout de 45 s.
- **Service Worker ([`public/sw.js`](public/sw.js))**:
  - Caché actualizada a `combustible-ex-v1.5.2`.

## [1.5.1] — 2026-12-11

Blindaje del pipeline de actualización diaria en GitHub Actions para evitar sobrescrituras con datos desactualizados y omitir ejecuciones programadas redundantes cuando ya existe un `hoy_extremadura.json` del día actual (`Europe/Madrid`), junto con mejoras de diagnóstico de red en la consulta al MITECO y refresco local de los precios del `11/12/2026`.

### Corregido y Mejorado

- **Control de frescura en el workflow de despliegue ([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml))**:
  - Nuevo paso `check_today` tras el checkout que compara `fechaMiteco` de `src/data/hoy_extremadura.json` con la fecha actual en zona horaria `Europe/Madrid`.
  - Cuando se dispara el cron programado (`schedule`) y el repositorio ya contiene datos del día actual, el workflow omite la instalación de dependencias, la llamada al MITECO, la compilación y el despliegue en GitHub Pages (`should_deploy=false`), finalizando limpiamente sin sobrescribir la publicación vigente.
  - En `push` a `main`, el script se ejecuta con `--skip-if-today` para desplegar directamente los datos actualizados en local sin repetir llamadas innecesarias a la API.
  - En `schedule` cuando el JSON no corresponde al día actual, se invoca con `--skip-if-today --fail-on-error` para abortar el despliegue si la API del MITECO falla, evitando publicar datos antiguos en GitHub Pages.
- **Resiliencia y diagnóstico en la descarga diaria ([`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs))**:
  - Nuevas opciones `--skip-if-today` (o `SKIP_IF_TODAY=true`, sincronizando `public/datos/hoy_extremadura.json` si hiciera falta) y `--fail-on-error` (o `FAIL_ON_ERROR=true`).
  - Reintentos automáticos con pausa de 3 segundos y timeout de 20 segundos (`AbortSignal.timeout(20000)`), más registro detallado de `error.cause` (`code`, `errno`, `syscall`, `address`, `port`) para diagnosticar fallos de conectividad en CI.
- **Datos diarios y Service Worker ([`hoy_extremadura.json`](public/datos/hoy_extremadura.json), [`public/sitemap.xml`](public/sitemap.xml) y [`public/sw.js`](public/sw.js))**:
  - Actualización en local de los precios de Extremadura del `11/12/2026` (`439` estaciones en `183` municipios; media Gasolina 95 E5 `1,463 €/L` y Gasóleo A `1,703 €/L`) y renovación de `<lastmod>` del sitemap a `2026-12-11`.
  - Caché del Service Worker actualizada a `combustible-ex-v1.5.1`.

## [1.5.0] — 2026-12-04

Rediseño de la portada con **mapa interactivo de todas las gasolineras de Extremadura** (Leaflet + OpenStreetMap en tema oscuro), **panel unificado de Badajoz y Cáceres Capital** con selectores de capital y combustible (por defecto **Badajoz** y **Diésel**), promoción de **Principales Localidades** a sección propia y simplificación editorial del Hero y del navbar.

### Añadido y Mejorado

- **Mapa Interactivo de Gasolineras de Extremadura ([`src/pages/index.astro`](src/pages/index.astro), [`src/scripts/spa.ts`](src/scripts/spa.ts), [`src/styles/base.css`](src/styles/base.css), [`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs) y [`src/data/precios.ts`](src/data/precios.ts))**:
  - Incorporación de `ideess`, `lat` y `lon` en cada estación dentro de `hoy_extremadura.json` (`441/441` estaciones con coordenadas reales del MITECO).
  - Nuevo mapa interactivo con **Leaflet** (`L.canvas`, zoom con rueda del ratón y cartografía OpenStreetMap en tema oscuro sin API key) situado a la derecha en escritorio y en primera posición en móvil (`order-1 lg:order-2`).
  - Marcadores coloreados por percentiles reales del día (**baratas** ≤ P25 en verde, **media** en ámbar, **caras** ≥ P75 en rojo) sincronizados con el selector de combustible, botones de enfoque rápido (`Extremadura | Badajoz | Cáceres`) y popup interactivo con ambos precios, horario y enlace directo a Google Maps.
- **Panel Unificado de Capitales Badajoz / Cáceres ([`src/pages/index.astro`](src/pages/index.astro) y [`src/scripts/spa.ts`](src/scripts/spa.ts))**:
  - Fusión de las dos cajas de capitales en un único panel con selectores segmentados de **Capital** (`Badajoz` por defecto | `Cáceres`) y **Combustible** (`Diésel` por defecto | `Gasolina 95`), tarjetas KPI de media/mínimo, Top 5 interactivo que vuela a la estación seleccionada en el mapa, coste medio de 50L y acceso directo a todas las estaciones de la capital.
  - Altura armonizada de ambas cajas (`min-h-[420px] sm:min-h-[500px] lg:min-h-[560px]` en el lienzo del mapa, ~660 px totales en escritorio).
- **Reestructuración de Secciones y Cabecera Compacta ([`src/pages/index.astro`](src/pages/index.astro), [`src/components/Header.astro`](src/components/Header.astro), [`src/components/Footer.astro`](src/components/Footer.astro) y [`public/sw.js`](public/sw.js))**:
  - Retirada de la sección `#comparativa-provincias` y de los dos banners regionales superiores del Hero; traslado de **«Precio Hoy en las Principales Localidades de Extremadura»** a la Sección 2 (`#principales-localidades`) sobre fondo claro con contraste AA/AAA.
  - Simplificación del Hero manteniendo el titular `H1` en dos líneas y una entradilla compacta con fecha y registro MITECO; incorporación del mini chip dinámico `441 gasolineras · 184 municipios` en el navbar y sincronización de enlaces en cabecera y pie.
  - Caché del Service Worker actualizada a `combustible-ex-v1.5.0`.

## [1.4.3] — 2026-12-03

Resolución integral de la caché obsoleta en navegador y en la PWA instalada en Android: el HTML y los datos diarios se sirven ahora siempre con estrategia **`network-first` + revalidación `ETag` (`cache: "no-cache"`)**, incorporando además un endpoint ligero `/datos/version.json` y auto-recarga transparente al reabrir la aplicación cuando existe una publicación más reciente del MITECO.

### Corregido y Mejorado

- **Service Worker con `network-first` para HTML y `/datos/` ([`public/sw.js`](public/sw.js))**:
  - Elevación de `CACHE_NAME` a `combustible-ex-v1.4.3` y retirada de `/` de `STATIC_ASSETS` para evitar servir un HTML congelado de días anteriores en la primera visita.
  - Estrategia **`network-first` con `{ cache: "no-cache" }`** tanto para navegaciones HTML (`mode === "navigate"` / `text/html`) como para `/datos/`, revalidando siempre el `ETag` de GitHub Pages y conservando la caché exclusivamente como respaldo offline.
  - Gestión segura de redirecciones en navegación (`Response.redirect`) y exclusión de peticiones de origen externo.
  - Tratamiento **solo red (`network-only`)** para `/datos/version.json` para garantizar la detección inmediata de nuevos despliegues.
- **Auto-actualización transparente para navegador y PWA en Android ([`src/pages/datos/version.json.ts`](src/pages/datos/version.json.ts), [`src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro) y [`src/scripts/spa.ts`](src/scripts/spa.ts))**:
  - Nuevo endpoint estático [`/datos/version.json`](src/pages/datos/version.json.ts) (~80 bytes) generado en compilación con la misma `fechaMiteco` incrustada en el HTML.
  - Registro del Service Worker con `{ updateViaCache: "none" }`, comprobación automática de frescura al cargar, al volver a primer plano (`visibilitychange`) y al restaurar desde `bfcache` (`pageshow`), y recarga automática protegida contra bucles mediante `sessionStorage` cuando cambia `fechaMiteco` o el controlador del SW (`controllerchange`).
  - Revalidación `{ cache: "no-cache" }` añadida también en la carga cliente de los JSON históricos en [`src/scripts/spa.ts`](src/scripts/spa.ts).

## [1.4.2] — 2026-12-03

Migración integral al nuevo dominio oficial de la API REST de Precios de Carburantes del MITECO (`https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes`) tras el cierre del antiguo host `sedeaplicaciones.minetur.gob.es` (`HTTP 503`), actualización completa de los datos diarios y de las series históricas 2025–2026 hasta el `02-12-2026` (**701 días**), y renovación de la caché del Service Worker (`combustible-ex-v1.4.2`).

### Corregido y Actualizado

- **Migración de la API Oficial del MITECO ([`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs), [`scripts/actualizar_historico_mes.mjs`](scripts/actualizar_historico_mes.mjs), [`scripts/extractor_extremadura.mjs`](scripts/extractor_extremadura.mjs), [`scripts/extractor_extremadura_2025.mjs`](scripts/extractor_extremadura_2025.mjs), [`scripts/extractor_caceres_badajoz.mjs`](scripts/extractor_caceres_badajoz.mjs), [`scripts/extractor_caceres_badajoz_2025.mjs`](scripts/extractor_caceres_badajoz_2025.mjs), [`src/data/precios.ts`](src/data/precios.ts) y [`src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro))**:
  - Sustitución de la ruta base obsoleta `https://sedeaplicaciones.minetur.gob.es/ServiciosRESTCarburantes/PreciosCarburantes` por la nueva ruta oficial `https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes` en todos los scripts de extracción, catálogo `API_MITECO` y atributo `sameAs` del grafo JSON-LD `Dataset`.
  - Validación explícita del `Content-Type` JSON en [`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs) junto a la cabecera obligatoria `Accept: application/json` (la nueva API devuelve XML por defecto si no se negocia JSON).
- **Actualización de Datos Diarios e Históricos 2025–2026 ([`hoy_extremadura.json`](public/datos/hoy_extremadura.json), [`historico_extremadura_2026.json`](public/datos/historico_extremadura_2026.json), [`historico_provincias_extremadura_2026.json`](public/datos/historico_provincias_extremadura_2026.json) y [`public/sitemap.xml`](public/sitemap.xml))**:
  - Refresco de los precios diarios de Extremadura (`03/12/2026`: **441 estaciones** en **184 municipios**) y actualización del `<lastmod>` del sitemap a `2026-12-03`.
  - Incorporación incremental de 63 días adicionales (`01-10-2026` → `02-12-2026`) a las series históricas autonómica y provincial (Badajoz y Cáceres), alcanzando **701 días consolidados** sin lagunas (`01-01-2025` → `02-12-2026`).
- **Service Worker y Documentación ([`public/sw.js`](public/sw.js), [`docs/guia-api-miteco.md`](docs/guia-api-miteco.md), [`docs/sesion-desarrollo.md`](docs/sesion-desarrollo.md), [`AGENTS.md`](AGENTS.md) y [`README.md`](README.md))**:
  - Incremento de `CACHE_NAME` a `combustible-ex-v1.4.2` para forzar la renovación inmediata en clientes PWA con los datos actualizados.
  - Actualización de la guía técnica de la API MITECO (incluyendo `/help` y el requisito de `Accept: application/json`), `AGENTS.md` y documentación del repositorio.

## [1.4.1] — 2026-11-17

Unificación de la arquitectura del Service Worker (`public/sw.js`) y del gestor de consentimiento (`src/components/CookieBanner.astro`) con la implementación de **Luz Extremadura**, incorporando estrategia *network-first* para `/datos/` y purga inmediata de cachés heredadas.

### Mejorado y Corregido

- **Service Worker PWA Homologado con *Luz Extremadura* ([`public/sw.js`](public/sw.js))**:
  - Incorporación de estrategia **`network-first`** explícita con respaldo offline para los archivos de datos en `/datos/` (`hoy_extremadura.json` e históricos).
  - Encadenamiento estricto de `.then(() => self.skipWaiting())` en `install` y `.then(() => self.clients.claim())` en `activate` dentro de `event.waitUntil(...)`, garantizando la invalidación inmediata de cachés anteriores bajo `CACHE_NAME = "combustible-ex-v1.4.1"`.
  - Alineación de la lista de recursos precargados (`STATIC_ASSETS`) incluyendo `/assets/logo.svg`, `/assets/favicon.svg`, `/assets/icon-192.png`, `/assets/icon-512.png`, `/assets/apple-touch-icon.png` y `/favicon.ico`.
- **Unificación de `CookieBanner.astro` ([`src/components/CookieBanner.astro`](src/components/CookieBanner.astro))**:
  - Homologación del flujo de `applyConsent()`, selectores de apertura del modal y posicionamiento del interruptor accesible con la implementación de *Luz Extremadura*.

## [1.4.0] — 2026-11-16

Migración al dominio propio oficial **`https://gasolinerasextremadura.es`**, actualización de identidad de marca a **Gasolineras EXTREMADURA** ([`public/assets/logo.svg`](public/assets/logo.svg) y [`public/assets/og-image.png`](public/assets/og-image.png)) e incorporación del bloque legal, de privacidad y de contacto completo (**LSSI-CE**, **RGPD**, **LOPDGDD**, **Guía de Cookies de la AEPD** y señales de confianza **Google E-E-A-T**).

### Añadido y Mejorado

- **Migración al Dominio Oficial `https://gasolinerasextremadura.es` y Marca `Gasolineras EXTREMADURA` ([`public/CNAME`](public/CNAME), [`astro.config.mjs`](astro.config.mjs), [`src/lib/site.ts`](src/lib/site.ts), [`src/components/Header.astro`](src/components/Header.astro), [`src/components/Footer.astro`](src/components/Footer.astro), [`src/components/NetworkBar.astro`](src/components/NetworkBar.astro), [`public/assets/logo.svg`](public/assets/logo.svg), [`public/assets/og-image.png`](public/assets/og-image.png), [`public/robots.txt`](public/robots.txt), [`public/sitemap.xml`](public/sitemap.xml) y [`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs))**:
  - Actualización canónica del sitio a `https://gasolinerasextremadura.es` (`gasolinerasextremadura.es`) y denominación **Gasolineras Extremadura** (`Gasolineras EXTREMADURA`), sincronizando URLs canónicas, metadatos Open Graph, Twitter Cards, `site.webmanifest` y el grafo estructurado Schema.org (`WebSite`, `WebPage`, `Dataset`, `ItemList`, `FAQPage`, `BreadcrumbList`).
  - Renovación del logotipo horizontal `public/assets/logo.svg` y de la tarjeta social Open Graph `public/assets/og-image.png` (`1200×630` px) con el nuevo título **Gasolineras Extremadura** y el dominio `gasolinerasextremadura.es`, manteniendo intactos los favicons e iconos PWA.
  - Generación automatizada del `sitemap.xml` con las 5 rutas públicas bajo `https://gasolinerasextremadura.es/` y cabecera `User-Agent` hacia el MITECO actualizada.
  - Sincronización del enlace del proyecto hermano *Luz Extremadura* a `https://luzextremadura.es/` en `NetworkBar.astro` y `Footer.astro`.
  - Caché del Service Worker (`public/sw.js`) elevada a `combustible-ex-v1.4.0` con precarga de las páginas legales y de contacto.
- **Nuevas Páginas Legales y de Contacto ([`src/pages/aviso-legal.astro`](src/pages/aviso-legal.astro), [`src/pages/privacidad.astro`](src/pages/privacidad.astro), [`src/pages/cookies.astro`](src/pages/cookies.astro) y [`src/pages/contacto.astro`](src/pages/contacto.astro))**:
  - **Aviso Legal (`/aviso-legal/`):** Identificación completa del titular conforme al art. 10 LSSI-CE (`info@antoniohorrillo.com`, `antoniohorrillo.com`), condiciones de uso, origen público de los datos (MITECO · Orden ITC/2308/2007 · `FiltroCCAA/11`), carácter orientativo de los precios y calculadora, e independencia institucional y comercial.
  - **Política de Privacidad (`/privacidad/`):** Cumplimiento del RGPD y LOPDGDD bajo el principio de privacidad desde el diseño, detalle de encargados del tratamiento, conservación y ejercicio de derechos con acceso directo al configurador de consentimiento.
  - **Política de Cookies (`/cookies/`):** Tabla técnica detallada de almacenamiento local (`localStorage` / `sessionStorage`) y cookies opcionales de GA4 (`_ga`, `_ga_YSZC0MQCHF`), explicación de **Google Consent Mode v2** y botón interactivo de gestión.
  - **Contacto y Soporte (`/contacto/`):** Atención directa (`info@antoniohorrillo.com` y `antoniohorrillo.com`), canal de soporte técnico en GitHub Issues y orientación al consumidor con enlaces al Geoportal de Gasolineras (MITECO), INCOEX y CNMC.
  - **Navegación transversal ([`src/components/Footer.astro`](src/components/Footer.astro) y [`src/components/CookieBanner.astro`](src/components/CookieBanner.astro)):** Enlaces en el pie de página, en el banner de cookies y barra de navegación rápida entre las 4 páginas.

## [1.3.1] — 2026-11-13

Versión de renovación integral de los recursos gráficos y de identidad visual del portal (isotipo vectorial de alta precisión, componente `<Logo />`, iconos de aplicación PWA/iOS/favicon y tarjeta social Open Graph `1200×630` generados con **Nano Banana**), unificando el lenguaje visual de observatorio de datos con *Embalses de Extremadura* y *Luz Extremadura*.

### Añadido y Mejorado

- **Nuevo Componente Vectorial `<Logo />` e Isotipo SVG de Alta Precisión ([`src/components/Logo.astro`](src/components/Logo.astro), [`public/favicon.svg`](public/favicon.svg), [`public/assets/favicon.svg`](public/assets/favicon.svg), [`public/assets/logo.svg`](public/assets/logo.svg))**:
  - Rediseño del isotipo vectorial sobre contenedor *squircle* oscuro (`#0f172a` → `#040814`) con borde luminoso cian-ámbar, anillo exterior de telemetría graduado, gota volumétrica dorada de carburante con reflejo especular de cristal, silueta de boquilla dispensadora y curva de cotización cian con nodos de datos.
  - Creación del componente reutilizable `Logo.astro` con identificadores únicos de gradiente por instancia e integración directa en [`src/components/Header.astro`](src/components/Header.astro) y [`src/components/Footer.astro`](src/components/Footer.astro).
- **Nuevas Creatividades de Marca con Nano Banana ([`public/assets/icon-512.png`](public/assets/icon-512.png), [`public/assets/icon-192.png`](public/assets/icon-192.png), [`public/assets/apple-touch-icon.png`](public/assets/apple-touch-icon.png), [`public/favicon.ico`](public/favicon.ico), [`public/assets/og-image.png`](public/assets/og-image.png))**:
  - Nuevo icono principal de aplicación con *squircle* transparente (`512×512`, `192×192`, `180×180` y `favicon.ico` multirresolución `16/32/48` px).
  - Nueva tarjeta social Open Graph (`1200×630` px) con estética de observatorio de datos, badge `DATOS OFICIALES MITECO · EXTREMADURA`, tarjeta 3D *glassmorphic* con el mapa provincial de Extremadura, estaciones de servicio iluminadas en los principales corredores viarios, curvas de evolución de Gasolina 95 y Diésel y píldora `422 Gasolineras · 179 Municipios`.

## [1.3.0] — 2026-11-12

Versión de interconexión del ecosistema digital que incorpora la barra de navegación transversal 100% responsiva (`NetworkBar.astro`) y un módulo SEO de red en el pie de página (`Footer.astro`), enlazando los proyectos de datos abiertos y utilidades de Antonio Horrillo (*Combustible*, *Luz*, *Embalses* y *GlucoLuna*).

### Añadido y Mejorado

- **Barra de Navegación de Red Responsive ([`src/components/NetworkBar.astro`](src/components/NetworkBar.astro), [`src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro))**:
  - Mini topbar de 36px de alto sobre el encabezado con diseño oscuro `bg-slate-950` y borde inferior sutil.
  - Indicador de proyecto actual con píldora activa (`bg-sky-400/15 text-sky-300 border-sky-400/30`) y badge «Actual» en resoluciones de escritorio.
  - Comportamiento móvil optimizado: fila única con scroll horizontal táctil y sin barra de desplazamiento (`scrollbar-width: none`), títulos compactos y diana táctil ergonómica.
  - Enlace corporativo a `https://antoniohorrillo.com/` con indicador visual dinámico.
  - Exclusión de impresión (`print:hidden`).
- **Módulo de Enlazado de Red en Pie de Página ([`src/components/Footer.astro`](src/components/Footer.astro))**:
  - Reestructuración del grid a 4 columnas responsivas (`grid-cols-1 md:grid-cols-2 lg:grid-cols-4`).
  - Incorporación de la columna «Red de Proyectos» con enlaces limpios `dofollow` y textos de ancla orientados a SEO hacia *Luz Extremadura*, *Embalses de Extremadura*, *GlucoLuna* y el portafolio personal.

## [1.2.2] — 2026-11-09

Versión de optimización SEO y metadatos sociales que desacopla fechas fijas y precios volátiles de los títulos y descripciones HTML, erradica el riesgo de desactualización en snippets de Google SERP, sanea las tarjetas Open Graph y dinamiza el `<lastmod>` del sitemap.

### Corregido y Optimizado

- **Desacoplamiento de Fechas Fijas y Precios en Metadatos SEO ([`src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro))**:
  - Sustitución de la interpolación de fechas cerradas `(${HOY_EXTREMADURA.fechaLegible})` y precios diarios en céntimos por un título atemporal de alta relevancia: `Precio del Combustible en Extremadura Hoy | Gasolina 95 y Diésel (Badajoz y Cáceres)`.
  - Redacción de una meta-descripción orientada a intención de búsqueda y maximización de CTR sin riesgo de quedar obsoleta entre ciclos de rastreo de Googlebot.
  - La fecha en curso (`{fechaLegible}`) y el registro MITECO (`{fechaMiteco}`) se mantienen plenamente destacados en el Hero para los visitantes del portal.
- **Sincronización Limpia de Open Graph y Twitter Cards ([`src/layouts/BaseLayout.astro`](src/layouts/BaseLayout.astro))**:
  - Las etiquetas `og:title`, `twitter:title`, `og:description` y `twitter:description` quedan protegidas frente a información caducada al heredar los nuevos valores consolidados.
- **Automatización de `<lastmod>` en Sitemap ([`scripts/actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs), [`public/sitemap.xml`](public/sitemap.xml))**:
  - Inclusión de actualización programada de la etiqueta `<lastmod>` con la fecha del día en curso en cada ejecución de la tarea matinal de las 06:00h, ofreciendo una señal activa de frescura a los rastreadores de motores de búsqueda.

## [1.2.1] — 2026-11-03

Implementación completa de Google Consent Mode v2 delimitado por región y actualización de la política de privacidad y cookies.

### Añadido y Mejorado

- **Google Consent Mode v2 por Región ([`BaseLayout.astro`](src/layouts/BaseLayout.astro))**:
  - Declaración del estado predeterminado `denied` delimitado específicamente a los 30 países del Espacio Económico Europeo (EEE), Reino Unido y Suiza (`region: ['AT', 'BE', ... 'GB', 'CH']`).
  - Habilitación por defecto para tráfico internacional fuera del EEE conforme a las directrices de Google Analytics 4, evitando la penalización de tasa de consentimiento del 0 %.
  - Sincronización inmediata de la decisión previa (`consent update`) en el `<head>` antes de `gtag('config')` para una transición limpia y sin advertencias en Google Tag Assistant.
- **Transmisión Completa de Señales de Consentimiento ([`CookieBanner.astro`](src/components/CookieBanner.astro))**:
  - Actualización del manejador `applyConsent` para enviar el cuarteto completo de señales (`analytics_storage`, `ad_storage`, `ad_user_data` y `ad_personalization`).
  - Texto del banner ajustado para mayor precisión: aclara que solo se guardan cookies y registran métricas con permiso, sin publicidad personalizada ni compartición con terceros.
- **Sección Técnica en Política de Cookies ([`cookies.astro`](src/pages/cookies.astro))**:
  - Incorporada nueva sección detallando la operativa técnica de Consent Mode v2, la navegación sin cookies ante el rechazo y la garantía de ausencia de perfilado comercial.

## [1.2.0] — 2026-11-03

Versión de optimización y simplificación visual de la interfaz: aligera drásticamente la carga de contenidos en portada, transforma la apertura en banners compactos de alta legibilidad, sintetiza el bloque comparativo Badajoz vs. Cáceres y elimina tablas, textos teóricos y gráficos redundantes para priorizar la rapidez y claridad de consulta.

### Añadido

- **Instalación PWA en Chrome Móvil** ([`InstallPrompt.astro`](src/components/InstallPrompt.astro), [`sw.js`](public/sw.js), [`site.webmanifest`](public/site.webmanifest)):
  - Detección del evento nativo `beforeinstallprompt` en Chrome para Android/móvil para invitar al usuario a instalar la app en su pantalla de inicio.
  - Implementación de Service Worker (`public/sw.js`) con soporte offline para cumplir los estándares de instalabilidad PWA de Google.
  - Actualización de `site.webmanifest` con iconos maskable y arranque autónomo (`display: standalone`).

### Cambiado

- **Barra inferior del pie de página simplificada** ([`Footer.astro`](src/components/Footer.astro)):
  - Sustituida por `© 2026 Combustible Extremadura · Creado por Antonio Horrillo` con enlace a `https://antoniohorrillo.com` y distintivo en vivo `Actualización diaria a las 06:00 h` a la derecha.
- **Banners compactos de cotización diaria en apertura** ([`index.astro`](src/pages/index.astro)):
  - Sustitución de las tarjetas verticales de apertura por dos **banners estilizados y compactos** (`Gasolina 95 E5` y `Gasóleo A`), con precio medio en formato destacado, número de estaciones, mínimo regional con municipio y coste medio de 50L.
- **Simplificación del bloque comparativo Badajoz vs. Cáceres** ([`index.astro`](src/pages/index.astro)):
  - Reemplazo de las tres columnas densas por una franja superior de **Veredicto Territorial** (diferencia directa en céntimos y ahorro por depósito) y dos columnas limpias (Badajoz a la izquierda, Cáceres a la derecha) con medias y mínimos provinciales de cada carburante.
  - Eliminación de métricas secundarias y textos de horquilla para evitar la sobrecarga cognitiva.

### Eliminado

- **Sección API Oficial MITECO y Captura de Datos**: retirada la sección completa `#api-miteco`, sus enlaces en la cabecera y el pie de página, y las constantes auxiliares (`API_MITECO`, cURL y comandos de script).
- **Textos teóricos de la Guía Práctica**: eliminados los 6 artículos de contexto logístico (Exolum, peaje en autovías, efecto lunes, frontera con Portugal, cooperativas agrarias y neumáticos) para mantener la sección centrada exclusivamente en la calculadora interactiva de repostaje y ahorro anual.
- **Gráficos y bloques históricos redundantes**: eliminados los gráficos secundarios de *Serie Provincial Cáceres vs. Badajoz* y *Anomalía del Diésel*, el bloque textual de conclusiones 2025–2026 y la tabla consolidada mes a mes, apoyándose directamente en el gráfico principal de evolución y en el gráfico de medias mensuales.
- **Preguntas frecuentes depuradas**: eliminadas 3 preguntas redundantes de `FAQS_SEO` en [`precios.ts`](src/data/precios.ts).
- **Código JS cliente sin uso** ([`spa.ts`](src/scripts/spa.ts)): eliminados los listeners y funciones de renderizado de los componentes retirados (`inicializarTablaHistorica`, conmutadores huérfanos).

## [1.1.0] — 2026-11-02

Nueva versión que incorpora paneles destacados con el Top 5 diario de las dos capitales de provincia (**Badajoz Capital** y **Cáceres Capital**) en la portada principal y renueva por completo la identidad visual, iconos y tarjeta Open Graph generados con Nano Banana.

### Añadido

- **Paneles de Precios y Top 5 Hoy en Badajoz Capital y Cáceres Capital en el bloque principal** ([`index.astro`](src/pages/index.astro), [`spa.ts`](src/scripts/spa.ts)):
  - Dos nuevas cajas interactivas situadas justo debajo de las tres tarjetas principales de Extremadura y encima de la tabla de las 16 principales localidades.
  - Resumen directo del precio medio y mínimo del día de **Gasolina 95** y **Gasóleo A (Diésel)** en la ciudad de **Badajoz** (41 EESS) y en la ciudad de **Cáceres** (15 EESS), junto con el coste medio de un depósito de 50 litros y botón directo al detalle completo de todas sus estaciones.
  - Listado interactivo en formato **Top 5** con pestañas independientes (`Diésel` / `Gasolina 95`) para consultar de un vistazo las 5 gasolineras más baratas hoy en cada capital provincial.
- **Nuevas creatividades de marca, favicon y Open Graph generadas con Nano Banana (`public/assets/`):**
  - Nueva tarjeta social Open Graph ([`og-image.png`](public/assets/og-image.png), `1200×630` px) con diseño oscuro tipo observatorio de datos, tarjeta 3D con el mapa provincial de Extremadura (Badajoz y Cáceres), curvas luminosas de tendencia y distintivo oficial MITECO.
  - Nuevo isotipo y familia completa de iconos de alta resolución ([`icon-512.png`](public/assets/icon-512.png), [`icon-192.png`](public/assets/icon-192.png), [`apple-touch-icon.png`](public/assets/apple-touch-icon.png), [`favicon.ico`](public/favicon.ico), [`favicon.svg`](public/assets/favicon.svg) y [`logo.svg`](public/assets/logo.svg)) combinando gota energética ámbar, boquilla de surtidor y flecha cian de evolución de precios.
  - Integración del icono de alta definición `icon-192.png` en [`Header.astro`](src/components/Header.astro), [`Footer.astro`](src/components/Footer.astro) y [`site.webmanifest`](public/site.webmanifest).

## [1.0.1] — 2026-11-02

Release de mantenimiento y consolidación de despliegue para el dominio personalizado `https://combustible.antoniohorrillo.com/`.

### Añadido

- **Directrices operativas del proyecto ([`AGENTS.md`](AGENTS.md)):** definición de las normas de arquitectura, estándares de accesibilidad WCAG AA/AAA, privacidad RGPD y flujo de preparación de releases sin creación automática de etiquetas Git locales.
- **Paquete de distribución `v1.0.1`:** compilación estática actualizada lista para su publicación en GitHub Releases (`combustible-extremadura-v1.0.1.zip` y checksum SHA256).

### Cambiado

- Sincronización de versión a `1.0.1` en `package.json`, `package-lock.json`, `README.md` y documentación técnica en `docs/`.

## [1.0.0] — 2026-11-02

Primera release oficial de producción de **Combustible Extremadura** (`https://combustible.antoniohorrillo.com/`), portal estático para la consulta diaria e histórica del precio de la **Gasolina 95 E5** y el **Gasóleo A (Diésel)** en Badajoz, Cáceres y los 179 municipios con estación de servicio de Extremadura.

### Añadido

- **Panel en vivo de precios del día y principales localidades** ([`index.astro`](src/pages/index.astro), [`precios.ts`](src/data/precios.ts)):
  - Medias autonómicas diarias de Gasolina 95 E5 y Gasóleo A calculadas sobre las **422 estaciones de servicio** activas en Extremadura (API oficial MITECO `FiltroCCAA/11`).
  - Coste real de llenado de un depósito de 50 litros, diferencial diario entre diésel y gasolina, y estaciones con el precio mínimo y máximo del día en la región.
  - Tabla comparativa de las **16 principales localidades de Extremadura** (Badajoz, Cáceres, Mérida, Plasencia, Don Benito, Almendralejo, Villanueva de la Serena, Navalmoral de la Mata, Zafra, Montijo, Trujillo, Villafranca de los Barros, Miajadas, Coria, Olivenza y Jerez de los Caballeros) con estación más económica de cada municipio.
- **Comparativa provincial en tiempo real: Badajoz vs. Cáceres** ([`index.astro`](src/pages/index.astro)):
  - Medias provinciales del día (273 estaciones en Badajoz y 149 en Cáceres), ahorro directo en depósito de 50 litros y porcentaje de surtidores por debajo de la media regional.
  - Top 5 de gasolineras más baratas hoy en la provincia de Badajoz y en la provincia de Cáceres para ambos carburantes.
- **Explorador interactivo de los 179 municipios con gasolinera** ([`index.astro`](src/pages/index.astro), [`spa.ts`](src/scripts/spa.ts)):
  - Buscador en tiempo real por nombre de localidad o código postal.
  - Filtros combinables por provincia (Todas / Badajoz / Cáceres), índice alfabético de la A a la Z y ordenación dinámica (alfabética, Gasolina 95 más barata, Diésel más barato o mayor número de estaciones).
  - Desplegable detallado en cada municipio con todas sus estaciones de servicio, rótulo, dirección, código postal, horario y precios individuales.
- **Serie histórica completa 2025–2026 y visualización con Chart.js 4.5** ([`spa.ts`](src/scripts/spa.ts), `public/datos/`):
  - Consolidación de más de **630 jornadas diarias** (desde el 1 de enero de 2025) en `historico_extremadura_2026.json` y `historico_provincias_extremadura_2026.json`.
  - **4 gráficos interactivos**:
    1. Evolución diaria con selectores por periodo (`Todo 2025-2026`, `Año 2026`, `Año 2025`, `Últimos 90 días`) y ámbito territorial (`Extremadura`, `Badajoz`, `Cáceres`).
    2. Comparativa histórica provincial Badajoz vs. Cáceres.
    3. Evolución de la brecha o prima del Gasóleo A frente a la Gasolina 95 E5.
    4. Histograma de medias mensuales consolidadas.
  - Tarjetas de récords históricos (mínimos y máximos absolutos de la serie) y tabla resumen mensual.
- **Guía práctica de ahorro y calculadora interactiva de repostaje** ([`index.astro`](src/pages/index.astro), [`spa.ts`](src/scripts/spa.ts)):
  - Calculadora interactiva según litros del depósito, repostajes mensuales y tipo de carburante, comparando la gasolinera más barata, la media regional y la más cara.
  - Análisis técnico sobre calidad de combustibles y logística de **Exolum** (plantas de Mérida y Badajoz), recargos en autovías **A-5** y **A-66**, comparativa fiscal con la **frontera de Portugal** (Elvas, Campo Maior, Marvão, Termas de Monfortinho) y el papel de las **cooperativas agrarias** en Extremadura.
- **Automatización de datos y scripts de extracción MITECO** (`scripts/`):
  - [`actualizar_precios_hoy.mjs`](scripts/actualizar_precios_hoy.mjs): descarga diaria de las 422 EESS de Extremadura y generación de `hoy_extremadura.json`.
  - [`actualizar_historico_mes.mjs`](scripts/actualizar_historico_mes.mjs): actualización incremental por rango de fechas o mes vencido sobre los JSON históricos.
  - Extractores históricos completos para 2025 y 2026 (`extractor_extremadura*.mjs` y `extractor_caceres_badajoz*.mjs`).
- **Privacidad, RGPD y Google Consent Mode v2** ([`BaseLayout.astro`](src/layouts/BaseLayout.astro), [`CookieBanner.astro`](src/components/CookieBanner.astro), [`cookies.astro`](src/pages/cookies.astro)):
  - Integración de Google Analytics 4 (`G-YSZC0MQCHF`) con bloqueo analítico por defecto (`analytics_storage: 'denied'`) e IP anonimizada.
  - Banner flotante accesible y modal de configuración de preferencias con persistencia en `localStorage` (`combustible_extremadura_cookie_consent`).
  - Página dedicada de **Política de Cookies y Privacidad** (`/cookies/`).
- **SEO técnico, activos de marca y despliegue continuo**:
  - Dominio personalizado configurado en `public/CNAME` (`combustible.antoniohorrillo.com`) y `public/.nojekyll`.
  - Marcado estructurado JSON-LD Schema.org (`WebSite`, `WebPage`, `Dataset`, `ItemList` y `FAQPage` dinámica).
  - Activos vectoriales y Open Graph (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `logo.svg`, `og-image.png`, `robots.txt`, `sitemap.xml` y `site.webmanifest`).
  - Workflows de GitHub Actions: actualización y despliegue diario a las 06:00 AM (`.github/workflows/deploy.yml`) y empaquetado automático de releases (`.github/workflows/release.yml`).
