# Plan de Continuidad: Respaldo Oficial del MITECO (`API JSON → Geoportal XLS`)

- **Fecha:** 13 de diciembre de 2026 (ampliado el 22 de diciembre de 2026)
- **Proyecto:** Gasolineras Extremadura (`combustible-extremadura`)
- **Estado:** En producción desde `v1.5.4`; endurecido con rescate automático y telemetría XLS en `v1.5.5`
- **Versión:** `v1.5.5`

---

## 1. Diagnóstico Confirmado

Tras las pruebas de conectividad realizadas entre el 10 y el 12 de diciembre de 2026:

1. **Bloqueo TCP perimetral en `energia.serviciosmin.gob.es` (`192.187.17.113`, Microsoft-IIS/10.0):**
   - Desde IP residencial en España responde en **`225–269 ms`** (`HTTP 200`, `438` estaciones de Extremadura).
   - Desde GitHub Actions / Azure (`ubuntu-latest`, run `48911793969`) agota `144 s` (`45 s × 3`).
   - Desde STRATO Alemania (`AS6724`, prueba PHP cURL) también agota el `CONNECTTIMEOUT` (`15004 ms`, `cURL error 28`).
2. **Servidor oficial alternativo del propio MITECO abierto desde el exterior:**
   - **URL oficial:** `https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls`
   - **Servidor / IP:** `192.187.17.96` (**Apache**), distinto al servidor IIS de la API REST.
   - **Verificación desde STRATO Alemania:** **`HTTP 200` en `158 ms`** (`7,87 MB`, `Content-Type: application/vnd.ms-excel`, actualizado cada hora en punto).
3. **Alternativas descartadas en el debate:**
   - Refresco en cliente por CORS: descartado por impacto negativo en SEO estático.
   - Portales terceros/competidores (`LlenoBarato`, `Gasolina hoy` con `CC BY 4.0`): descartados al existir vía **100 % oficial del MITECO** sin dependencias ni atribuciones externas.
   - Cron local en PC de sobremesa / cuentas cloud nuevas: innecesarios si GitHub Actions accede directamente al Excel oficial del Geoportal.

---

## 2. Arquitectura Implementada (100 % Oficial MITECO)

En [`scripts/actualizar_precios_hoy.mjs`](../scripts/actualizar_precios_hoy.mjs) se mantiene intacto todo el sistema de seguridad (`--skip-if-today`, `check_today` en `.github/workflows/deploy.yml`, `--fail-on-error` y bloqueo de retroceso de fecha) y se añade una cascada automática entre las dos fuentes oficiales del Ministerio:

1. **Fuente 1 (Principal): API REST oficial del MITECO (`FiltroCCAA/11`)**
   - En modo `auto`, utiliza `node:https` nativo con `15 s × 2` intentos (en local entra en ~225 ms; en CI falla rápido en ~33 s si Azure sigue bloqueado).
2. **Fuente 2 (Respaldo automático 100 % oficial): Geoportal de Gasolineras (`preciosEESS_es.xls`)**
   - Si la API JSON falla, descarga en memoria `https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls` mediante `node:https` (`45 s × 3` intentos) y lo parsea con **SheetJS (`xlsx` `0.20.3`, `devDependency`)**.
   - Localiza dinámicamente la fila de cabeceras y la fecha oficial (`Fecha: DD/MM/YYYY HH:MM`), filtra `BADAJOZ` y `CÁCERES`, normaliza nombres de municipios y reconstruye `ideess` e `idMunicipio` cruzando contra el `src/data/hoy_extremadura.json` previo.
   - Impide sobrescribir un JSON vigente con datos de una fecha estrictamente anterior.
3. **Opciones CLI disponibles:**
   - `--source=auto|json|xls` (por defecto `auto`, también vía `MITECO_SOURCE`).
   - `--skip-if-today`, `--fail-on-error` y `--dry-run`.

---

## 3. Validación de Paridad Numérica (`12/12/2026`)

Comparativa directa ejecutada en local (`--source=json --dry-run` vs `--source=xls --dry-run`):

| Métrica | API JSON (`FiltroCCAA/11`) | Geoportal XLS (`preciosEESS_es.xls`) |
| --- | ---: | ---: |
| Estaciones activas en Extremadura | `438` | `438` |
| Municipios con estación | `183` (`16/16` principales) | `183` (`16/16` principales) |
| Estaciones Badajoz / Cáceres | `280` / `158` | `280` / `158` |
| Media Extremadura Gasolina 95 E5 | `1,458 €/L` | `1,458 €/L` |
| Media Extremadura Gasóleo A | `1,689 €/L` | `1,689 €/L` |
| Media Badajoz G95 / Gasóleo A | `1,451` / `1,676 €/L` | `1,451` / `1,676 €/L` |
| Media Cáceres G95 / Gasóleo A | `1,470` / `1,713 €/L` | `1,470` / `1,713 €/L` |

Paridad exacta (`0,000 €/L` de desviación) en todas las medias y conteos.

---

## 4. Endurecimiento ante Ficheros XLS Vacíos Puntuales (`v1.5.5` — 22/12/2026)

Tras operar en verde del 13 al 21 de diciembre de 2026 en GitHub Actions (`36–37 s` por ejecución), los días 21/12 (`23:12 UTC`) y 22/12 (`06:35 UTC`) se detectó un fallo atípico del generador horario del MITECO: `preciosEESS_es.xls` devolvió `HTTP 200` con la plantilla de 4 filas de cabecera intacta (`Fecha:`, `Descripción:`, `Siglas:` y nombres de columnas), pero **0 filas de estaciones**. Al recuperarse el proceso horario del MITECO más tarde ese mismo día, la misma ejecución de GitHub Actions (`run 50991724065`) finalizó en verde (`442` estaciones en `184` municipios).

Para cubrir automáticamente este escenario sin duplicar compilaciones ni despliegues, en **`v1.5.5`** se añaden:

1. **Telemetría diagnóstica en `parsearGeoportalXls` (`scripts/actualizar_precios_hoy.mjs`):** cuando el XLS llega vacío o sin estaciones de Extremadura, el error incluye `tamaño` (`KB`/`MB`), `Last-Modified`, `filasTotales`, `filasDatos` no vacías y `fecha` oficial.
2. **Doble ventana diaria en `.github/workflows/deploy.yml`:**
   - Cron principal de madrugada: `12 0 * * *` (`00:12 UTC`).
   - Cron de rescate a mediodía: `12 10 * * *` (`10:12 UTC`, `11:12 CET` invierno / `12:12 CEST` verano).
3. **Comprobación de producción en `check_today`:** en ejecuciones `schedule`, además de `src/data/hoy_extremadura.json`, se consulta `https://gasolinerasextremadura.es/datos/version.json` (timeout de 8 s y fallback seguro). Si producción ya está publicada con fecha de hoy, el cron de rescate se omite en ~2 s (`should_deploy=false`); si el cron de madrugada falló, el rescate actualiza automáticamente la web.
