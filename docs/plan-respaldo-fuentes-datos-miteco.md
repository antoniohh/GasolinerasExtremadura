# Plan de Continuidad: Respaldo Oficial del MITECO (`API JSON → Geoportal XLS`)

- **Fecha:** 13 de diciembre de 2026
- **Proyecto:** Gasolineras Extremadura (`combustible-extremadura`)
- **Estado:** Implementado en `v1.5.4` (listo para verificación en GitHub Actions)
- **Versión:** `v1.5.4`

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
