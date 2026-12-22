import crypto from 'node:crypto';
import fs from 'fs/promises';
import https from 'node:https';
import zlib from 'node:zlib';
import path from 'path';
import { fileURLToPath } from 'url';
import XLSX from 'xlsx';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const URL_MITECO_EXTREMADURA =
  'https://energia.serviciosmin.gob.es/ServiciosRestCarburantes/PreciosCarburantes/EstacionesTerrestres/FiltroCCAA/11';
const URL_GEOPORTAL_XLS =
  'https://geoportalgasolineras.es/resources/files/preciosEESS_es.xls';

const API_TIMEOUT_AUTO_MS = 15_000;
const API_INTENTOS_AUTO = 2;
const API_TIMEOUT_STRICT_MS = 45_000;
const API_INTENTOS_STRICT = 3;
const XLS_TIMEOUT_MS = 45_000;
const XLS_MAX_INTENTOS = 3;

const PRINCIPALES_MUNICIPIOS = [
  'Badajoz',
  'Cáceres',
  'Mérida',
  'Plasencia',
  'Don Benito',
  'Almendralejo',
  'Villanueva de la Serena',
  'Navalmoral de la Mata',
  'Zafra',
  'Montijo',
  'Trujillo',
  'Villafranca de los Barros',
  'Miajadas',
  'Coria',
  'Olivenza',
  'Jerez de los Caballeros'
];

const PARTICULAS_MINUSCULA = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y', 'en', 'a', 'al']);

function parsePrecio(valor) {
  if (valor === null || valor === undefined) return null;
  const limpio = String(valor).trim().replace(',', '.');
  if (!limpio) return null;
  const num = parseFloat(limpio);
  return Number.isFinite(num) && num > 0 ? Number(num.toFixed(3)) : null;
}

function parseCoord(valor) {
  if (valor === null || valor === undefined) return null;
  const limpio = String(valor).trim().replace(',', '.');
  if (!limpio) return null;
  const num = parseFloat(limpio);
  return Number.isFinite(num) ? Number(num.toFixed(5)) : null;
}

function calcularMedia(valores) {
  if (!valores.length) return null;
  const suma = valores.reduce((acc, v) => acc + v, 0);
  return Number((suma / valores.length).toFixed(3));
}

function normalizarTexto(str) {
  if (str === null || str === undefined) return '';
  return String(str).trim();
}

function normalizarClave(str) {
  return normalizarTexto(str)
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

function formatearMunicipioTitulo(texto) {
  const limpio = normalizarTexto(texto).toLowerCase();
  if (!limpio) return '';
  return limpio
    .split(/\s+/)
    .map((palabra, idx) => {
      if (palabra.startsWith('(') && palabra.endsWith(')') && palabra.length > 2) {
        const inner = palabra.slice(1, -1);
        return `(${inner.charAt(0).toUpperCase()}${inner.slice(1)})`;
      }
      if (idx > 0 && PARTICULAS_MINUSCULA.has(palabra)) {
        return palabra;
      }
      return palabra.charAt(0).toUpperCase() + palabra.slice(1);
    })
    .join(' ');
}

function formatearFechaLegible(fechaMiteco) {
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  try {
    const [parteFecha] = (fechaMiteco || '').split(' ');
    const [dia, mes, anio] = parteFecha.split('/').map(Number);
    if (dia && mes && anio) {
      return `${dia} de ${meses[mes - 1]} de ${anio}`;
    }
  } catch {
    // fallback
  }
  const hoy = new Date();
  return hoy.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Madrid'
  });
}

function resumirEstacion(e, campoPrecio) {
  if (!e) return null;
  return {
    ideess: e.ideess,
    rotulo: e.rotulo,
    direccion: e.direccion,
    municipio: e.municipio,
    localidad: e.localidad,
    provincia: e.provincia,
    codigoProvincia: e.codigoProvincia,
    cp: e.cp,
    horario: e.horario,
    tipoVenta: e.tipoVenta,
    precio: e[campoPrecio]
  };
}

function calcularEstadisticasGrupo(estaciones) {
  // Preferimos estaciones de venta al público ("P") para rankings de más baratas,
  // pero si en un municipio solo hay restringida ("R"), usamos todas como fallback.
  const publicas = estaciones.filter(e => e.tipoVenta === 'P');
  const baseG95 = publicas.some(e => e.gasolina95 !== null) ? publicas : estaciones;
  const baseGasA = publicas.some(e => e.gasoleoA !== null) ? publicas : estaciones;

  const conG95 = estaciones.filter(e => e.gasolina95 !== null);
  const conGasA = estaciones.filter(e => e.gasoleoA !== null);

  const conG95Rank = baseG95.filter(e => e.gasolina95 !== null).sort((a, b) => a.gasolina95 - b.gasolina95);
  const conGasARank = baseGasA.filter(e => e.gasoleoA !== null).sort((a, b) => a.gasoleoA - b.gasoleoA);

  const mediaGasolina95 = calcularMedia(conG95.map(e => e.gasolina95));
  const mediaGasoleoA = calcularMedia(conGasA.map(e => e.gasoleoA));

  const minG95Est = conG95Rank[0] || null;
  const maxG95Est = conG95Rank[conG95Rank.length - 1] || null;
  const minGasAEst = conGasARank[0] || null;
  const maxGasAEst = conGasARank[conGasARank.length - 1] || null;

  const diferencial =
    mediaGasoleoA !== null && mediaGasolina95 !== null
      ? Number((mediaGasoleoA - mediaGasolina95).toFixed(3))
      : null;

  return {
    totalEstaciones: estaciones.length,
    estacionesPublicas: publicas.length,
    estacionesGasolina95: conG95.length,
    estacionesGasoleoA: conGasA.length,
    mediaGasolina95,
    mediaGasoleoA,
    diferencialDieselGasolina: diferencial,
    minGasolina95: resumirEstacion(minG95Est, 'gasolina95'),
    maxGasolina95: resumirEstacion(maxG95Est, 'gasolina95'),
    minGasoleoA: resumirEstacion(minGasAEst, 'gasoleoA'),
    maxGasoleoA: resumirEstacion(maxGasAEst, 'gasoleoA'),
    topBaratasGasolina95: conG95Rank.slice(0, 6).map(e => resumirEstacion(e, 'gasolina95')),
    topBaratasGasoleoA: conGasARank.slice(0, 6).map(e => resumirEstacion(e, 'gasoleoA')),
    topCarasGasolina95: [...conG95Rank].reverse().slice(0, 3).map(e => resumirEstacion(e, 'gasolina95')),
    topCarasGasoleoA: [...conGasARank].reverse().slice(0, 3).map(e => resumirEstacion(e, 'gasoleoA')),
    costeDeposito50L: {
      gasolina95Media: mediaGasolina95 ? Number((mediaGasolina95 * 50).toFixed(2)) : null,
      gasoleoAMedia: mediaGasoleoA ? Number((mediaGasoleoA * 50).toFixed(2)) : null,
      gasolina95Min: minG95Est ? Number((minG95Est.gasolina95 * 50).toFixed(2)) : null,
      gasoleoAMin: minGasAEst ? Number((minGasAEst.gasoleoA * 50).toFixed(2)) : null,
      ahorroMaxGasolina95_50L:
        minG95Est && maxG95Est
          ? Number(((maxG95Est.gasolina95 - minG95Est.gasolina95) * 50).toFixed(2))
          : null,
      ahorroMaxGasoleoA_50L:
        minGasAEst && maxGasAEst
          ? Number(((maxGasAEst.gasoleoA - minGasAEst.gasoleoA) * 50).toFixed(2))
          : null,
      ahorroVsMediaGasolina95_50L:
        minG95Est && mediaGasolina95
          ? Number(((mediaGasolina95 - minG95Est.gasolina95) * 50).toFixed(2))
          : null,
      ahorroVsMediaGasoleoA_50L:
        minGasAEst && mediaGasoleoA
          ? Number(((mediaGasoleoA - minGasAEst.gasoleoA) * 50).toFixed(2))
          : null
    }
  };
}

function obtenerFechaHoyMadrid() {
  const ahora = new Date();
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Madrid',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).formatToParts(ahora);
  const dia = partes.find(p => p.type === 'day')?.value || '';
  const mes = partes.find(p => p.type === 'month')?.value || '';
  const anio = partes.find(p => p.type === 'year')?.value || '';
  return {
    ddmmyyyy: `${dia}/${mes}/${anio}`,
    iso: `${anio}-${mes}-${dia}`
  };
}

function extraerFechaDDMMYYYY(fechaMiteco) {
  if (!fechaMiteco || typeof fechaMiteco !== 'string') return null;
  const [parteFecha] = fechaMiteco.trim().split(' ');
  const segmentos = (parteFecha || '').split('/');
  if (segmentos.length !== 3) return null;
  const [d, m, y] = segmentos.map(s => s.trim());
  if (!d || !m || !y) return null;
  return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
}

function fechaDDMMYYYYaISO(ddmmyyyy) {
  if (!ddmmyyyy) return null;
  const [d, m, y] = ddmmyyyy.split('/');
  if (!d || !m || !y) return null;
  return `${y}-${m}-${d}`;
}

async function comprobarJsonDelDiaActual(filePath, fechaHoyDDMMYYYY) {
  try {
    const contenido = await fs.readFile(filePath, 'utf-8');
    const data = JSON.parse(contenido);
    const fechaSolo = extraerFechaDDMMYYYY(data?.fechaMiteco);
    return {
      existe: true,
      esHoy: fechaSolo === fechaHoyDDMMYYYY,
      fechaMiteco: data?.fechaMiteco || null,
      fechaSolo,
      contenido,
      data
    };
  } catch {
    return {
      existe: false,
      esHoy: false,
      fechaMiteco: null,
      fechaSolo: null,
      contenido: null,
      data: null
    };
  }
}

function construirCatalogoPrevio(dataPrevia) {
  const municipiosPorClave = new Map();
  const estacionesPorCoord = new Map();
  const estacionesPorDir = new Map();

  if (!dataPrevia || !Array.isArray(dataPrevia.todasLasPoblaciones)) {
    return { municipiosPorClave, estacionesPorCoord, estacionesPorDir };
  }

  for (const pob of dataPrevia.todasLasPoblaciones) {
    const claveMun = normalizarClave(pob.municipio);
    if (claveMun) {
      municipiosPorClave.set(claveMun, {
        municipio: pob.municipio,
        idMunicipio: normalizarTexto(pob.idMunicipio)
      });
    }
    for (const est of pob.estaciones || []) {
      const registro = {
        ideess: normalizarTexto(est.ideess),
        rotulo: normalizarTexto(est.rotulo),
        direccion: normalizarTexto(est.direccion),
        cp: normalizarTexto(est.cp),
        municipio: pob.municipio,
        idMunicipio: normalizarTexto(pob.idMunicipio)
      };
      if (Number.isFinite(est.lat) && Number.isFinite(est.lon)) {
        const claveCoord = `${registro.cp}|${est.lat.toFixed(4)}|${est.lon.toFixed(4)}`;
        if (!estacionesPorCoord.has(claveCoord)) {
          estacionesPorCoord.set(claveCoord, []);
        }
        estacionesPorCoord.get(claveCoord).push(registro);
      }
      const claveDir = `${registro.cp}|${normalizarClave(registro.direccion)}|${normalizarClave(registro.rotulo)}`;
      if (!estacionesPorDir.has(claveDir)) {
        estacionesPorDir.set(claveDir, registro);
      }
    }
  }

  return { municipiosPorClave, estacionesPorCoord, estacionesPorDir };
}

function formatearDetalleError(error) {
  if (!error) return 'Error desconocido';
  const detalles = [error.message || String(error)];
  const infoDirecta = [
    error.code && `code=${error.code}`,
    error.errno && `errno=${error.errno}`,
    error.syscall && `syscall=${error.syscall}`,
    error.address && `address=${error.address}`,
    error.port && `port=${error.port}`,
    error.phase && `fase=${error.phase}`,
    Number.isFinite(error.elapsedMs) && `tiempo=${error.elapsedMs}ms`
  ].filter(Boolean);
  if (infoDirecta.length) detalles.push(`(${infoDirecta.join(', ')})`);

  const cause = error.cause;
  if (cause && typeof cause === 'object') {
    const info = [
      cause.code && `code=${cause.code}`,
      cause.errno && `errno=${cause.errno}`,
      cause.syscall && `syscall=${cause.syscall}`,
      cause.address && `address=${cause.address}`,
      cause.port && `port=${cause.port}`,
      cause.message && `cause="${cause.message}"`
    ].filter(Boolean);
    if (info.length) detalles.push(`[cause: ${info.join(', ')}]`);
  }
  return detalles.join(' ');
}

function descargarHttpsBuffer(urlString, { timeoutMs = 45_000, accept = '*/*', etiqueta = 'MITECO', maxRedirects = 3 } = {}) {
  return new Promise((resolve, reject) => {
    const inicio = Date.now();
    const tiempos = {
      dnsMs: null,
      tcpMs: null,
      tlsMs: null,
      ttfbMs: null,
      totalMs: null
    };
    let fase = 'dns';
    let terminado = false;
    let req;

    const finalizarError = (err) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(temporizador);
      if (err && typeof err === 'object') {
        if (!err.phase) err.phase = fase;
        if (!Number.isFinite(err.elapsedMs)) err.elapsedMs = Date.now() - inicio;
      }
      reject(err);
    };

    const finalizarOk = (resultado) => {
      if (terminado) return;
      terminado = true;
      clearTimeout(temporizador);
      tiempos.totalMs = Date.now() - inicio;
      resolve({ ...resultado, tiempos });
    };

    const temporizador = setTimeout(() => {
      const err = new Error(`Timeout tras ${timeoutMs} ms esperando respuesta de ${etiqueta}`);
      err.code = 'ETIMEDOUT';
      err.phase = fase;
      err.elapsedMs = Date.now() - inicio;
      if (req) req.destroy(err);
      finalizarError(err);
    }, timeoutMs);

    const urlObj = new URL(urlString);
    req = https.get(
      {
        protocol: urlObj.protocol,
        hostname: urlObj.hostname,
        port: urlObj.port || 443,
        path: `${urlObj.pathname}${urlObj.search}`,
        family: 4,
        headers: {
          'User-Agent': 'GasolinerasExtremadura/1.0 (+https://gasolinerasextremadura.es)',
          Accept: accept,
          'Accept-Encoding': 'gzip, deflate, br',
          Connection: 'close'
        }
      },
      (res) => {
        tiempos.ttfbMs = Date.now() - inicio;
        fase = 'body';

        const statusCode = res.statusCode || 0;
        if ([301, 302, 303, 307, 308].includes(statusCode) && res.headers.location) {
          res.resume();
          if (maxRedirects <= 0) {
            finalizarError(new Error(`Demasiadas redirecciones al consultar ${etiqueta} (HTTP ${statusCode})`));
            return;
          }
          const siguienteUrl = new URL(res.headers.location, urlObj).toString();
          clearTimeout(temporizador);
          terminado = true;
          const restante = Math.max(1000, timeoutMs - (Date.now() - inicio));
          descargarHttpsBuffer(siguienteUrl, {
            timeoutMs: restante,
            accept,
            etiqueta,
            maxRedirects: maxRedirects - 1
          }).then(resolve, reject);
          return;
        }

        if (statusCode < 200 || statusCode >= 300) {
          res.resume();
          finalizarError(new Error(`HTTP ${statusCode} al consultar ${etiqueta}`));
          return;
        }

        const contentType = String(res.headers['content-type'] || '');
        const lastModified = String(res.headers['last-modified'] || '');
        const encoding = String(res.headers['content-encoding'] || '').toLowerCase();

        let stream = res;
        if (encoding === 'gzip') {
          stream = res.pipe(zlib.createGunzip());
        } else if (encoding === 'deflate') {
          stream = res.pipe(zlib.createInflate());
        } else if (encoding === 'br') {
          stream = res.pipe(zlib.createBrotliDecompress());
        }

        const chunks = [];
        let bytes = 0;

        stream.on('data', (chunk) => {
          chunks.push(chunk);
          bytes += chunk.length;
        });

        stream.on('error', (err) => {
          finalizarError(err);
        });

        stream.on('end', () => {
          finalizarOk({
            buffer: Buffer.concat(chunks),
            bytes,
            statusCode,
            contentType,
            lastModified
          });
        });
      }
    );

    req.on('socket', (socket) => {
      socket.on('lookup', () => {
        tiempos.dnsMs = Date.now() - inicio;
        fase = 'tcp';
      });
      socket.on('connect', () => {
        tiempos.tcpMs = Date.now() - inicio;
        fase = 'tls';
      });
      socket.on('secureConnect', () => {
        tiempos.tlsMs = Date.now() - inicio;
        fase = 'response';
      });
    });

    req.on('error', (err) => {
      finalizarError(err);
    });
  });
}

async function consultarConReintentos(etiqueta, maxIntentos, tarea) {
  let ultimoError;
  for (let intento = 1; intento <= maxIntentos; intento++) {
    try {
      return await tarea(intento, maxIntentos);
    } catch (error) {
      ultimoError = error;
      if (intento < maxIntentos) {
        const esperaSeg = intento * 3;
        console.warn(
          `⚠ [${etiqueta}] Intento ${intento}/${maxIntentos} fallido: ${formatearDetalleError(error)}. Reintentando en ${esperaSeg} s...`
        );
        await new Promise((resolve) => setTimeout(resolve, esperaSeg * 1000));
      }
    }
  }
  throw ultimoError;
}

async function obtenerDesdeApiJsonMiteco(timeoutMs, maxIntentos) {
  return consultarConReintentos('MITECO API JSON', maxIntentos, async (intento, total) => {
    const { buffer, bytes, contentType, tiempos } = await descargarHttpsBuffer(URL_MITECO_EXTREMADURA, {
      timeoutMs,
      accept: 'application/json',
      etiqueta: 'MITECO API JSON'
    });

    if (!contentType.toLowerCase().includes('json')) {
      throw new Error(
        `Respuesta inesperada de MITECO API (Content-Type: ${contentType || 'desconocido'}; se requiere application/json)`
      );
    }

    const texto = buffer.toString('utf-8').replace(/^\uFEFF/, '');
    let raw;
    try {
      raw = JSON.parse(texto);
    } catch (parseErr) {
      throw new Error(`Error al parsear JSON de MITECO: ${parseErr.message}`);
    }

    const listaRaw = raw.ListaEESSPrecio || [];
    if (!listaRaw.length) {
      throw new Error('La respuesta de MITECO no contiene estaciones en ListaEESSPrecio');
    }

    console.log(
      `✓ Respuesta MITECO API JSON OK en intento ${intento}/${total} ` +
        `(${(bytes / 1024).toFixed(1)} KB · DNS=${tiempos.dnsMs ?? '-'}ms · TCP=${tiempos.tcpMs ?? '-'}ms · ` +
        `TLS=${tiempos.tlsMs ?? '-'}ms · TTFB=${tiempos.ttfbMs ?? '-'}ms · Total=${tiempos.totalMs}ms)`
    );

    const estaciones = listaRaw
      .map(item => {
        const codigoProvincia = normalizarTexto(item['IDProvincia']);
        const provincia =
          codigoProvincia === '06' ? 'Badajoz' : codigoProvincia === '10' ? 'Cáceres' : normalizarTexto(item['Provincia']);
        return {
          ideess: normalizarTexto(item['IDEESS']),
          rotulo: normalizarTexto(item['Rótulo']) || 'SIN RÓTULO',
          direccion: normalizarTexto(item['Dirección']),
          localidad: normalizarTexto(item['Localidad']),
          municipio: normalizarTexto(item['Municipio']),
          idMunicipio: normalizarTexto(item['IDMunicipio']),
          provincia,
          codigoProvincia,
          cp: normalizarTexto(item['C.P.']),
          horario: normalizarTexto(item['Horario']),
          tipoVenta: normalizarTexto(item['Tipo Venta']) || 'P',
          gasolina95: parsePrecio(item['Precio Gasolina 95 E5']),
          gasoleoA: parsePrecio(item['Precio Gasoleo A']),
          gasoleoPremium: parsePrecio(item['Precio Gasoleo Premium']),
          gasolina98: parsePrecio(item['Precio Gasolina 98 E5']),
          gasoleoB: parsePrecio(item['Precio Gasoleo B']),
          adblue: parsePrecio(item['Precio Adblue']),
          lat: parseCoord(item['Latitud']),
          lon: parseCoord(item['Longitud (WGS84)'])
        };
      })
      .filter(e => e.gasolina95 !== null || e.gasoleoA !== null);

    return {
      fechaMiteco: normalizarTexto(raw.Fecha),
      fuenteDatos: 'MITECO API REST (FiltroCCAA/11)',
      estaciones
    };
  });
}

function resolverIdeessDesdeCatalogo(catalogoPrevio, { cp, lat, lon, direccion, rotulo }) {
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    const claveCoord = `${cp}|${lat.toFixed(4)}|${lon.toFixed(4)}`;
    const candidatos = catalogoPrevio.estacionesPorCoord.get(claveCoord);
    if (candidatos && candidatos.length === 1) {
      return candidatos[0].ideess;
    }
    if (candidatos && candidatos.length > 1) {
      const rotNorm = normalizarClave(rotulo);
      const dirNorm = normalizarClave(direccion);
      const exacto =
        candidatos.find(c => normalizarClave(c.rotulo) === rotNorm && normalizarClave(c.direccion) === dirNorm) ||
        candidatos.find(c => normalizarClave(c.rotulo) === rotNorm) ||
        candidatos.find(c => normalizarClave(c.direccion) === dirNorm) ||
        candidatos[0];
      if (exacto?.ideess) return exacto.ideess;
    }
  }

  const claveDir = `${cp}|${normalizarClave(direccion)}|${normalizarClave(rotulo)}`;
  const porDir = catalogoPrevio.estacionesPorDir.get(claveDir);
  if (porDir?.ideess) return porDir.ideess;

  const huella = `${cp}|${lat ?? ''}|${lon ?? ''}|${normalizarClave(direccion)}|${normalizarClave(rotulo)}`;
  const hash = crypto.createHash('sha1').update(huella).digest('hex').slice(0, 8);
  return `xls-${hash}`;
}

function formatearTamanoBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return 'desconocido';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function parsearGeoportalXls(buffer, catalogoPrevio, meta = {}) {
  const tamanoStr = formatearTamanoBytes(meta.bytes ?? buffer?.length);
  const metaBase = [
    `tamaño=${tamanoStr}`,
    meta.lastModified && `Last-Modified="${meta.lastModified}"`
  ]
    .filter(Boolean)
    .join(', ');

  const wb = XLSX.read(buffer, { type: 'buffer', raw: false });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error(`El archivo preciosEESS_es.xls no contiene ninguna hoja (${metaBase})`);
  }
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {
    header: 1,
    raw: false,
    defval: ''
  });

  if (!rows.length) {
    throw new Error(`El archivo preciosEESS_es.xls está vacío (${metaBase})`);
  }

  // Buscar la fila de cabeceras ("Provincia" + "Municipio")
  const headerIdx = rows.findIndex(row => {
    if (!Array.isArray(row) || row.length < 10) return false;
    const c0 = normalizarClave(row[0]);
    const c1 = normalizarClave(row[1]);
    return c0 === 'PROVINCIA' && c1 === 'MUNICIPIO';
  });

  if (headerIdx === -1) {
    throw new Error(
      `No se encontró la fila de cabeceras esperada en preciosEESS_es.xls (${metaBase}, filasTotales=${rows.length})`
    );
  }

  // Extraer fecha oficial de las filas previas a la cabecera ("Fecha:", "12/12/2026 23:00")
  let fechaMiteco = '';
  for (let i = 0; i < headerIdx; i++) {
    const row = rows[i] || [];
    if (normalizarClave(row[0]).startsWith('FECHA')) {
      fechaMiteco = normalizarTexto(row[1]);
      break;
    }
  }
  if (!extraerFechaDDMMYYYY(fechaMiteco)) {
    throw new Error(`No se pudo extraer una fecha oficial válida de preciosEESS_es.xls ("${fechaMiteco}")`);
  }

  // Mapear columnas dinámicamente por nombre normalizado
  const headers = rows[headerIdx].map(col => normalizarClave(col));
  const idxCol = (...nombres) => {
    for (const nombre of nombres) {
      const i = headers.indexOf(normalizarClave(nombre));
      if (i !== -1) return i;
    }
    return -1;
  };

  const col = {
    provincia: idxCol('Provincia'),
    municipio: idxCol('Municipio'),
    localidad: idxCol('Localidad'),
    cp: idxCol('Código postal', 'Codigo postal'),
    direccion: idxCol('Dirección', 'Direccion'),
    lon: idxCol('Longitud'),
    lat: idxCol('Latitud'),
    g95: idxCol('Precio gasolina 95 E5'),
    g98: idxCol('Precio gasolina 98 E5'),
    gasA: idxCol('Precio gasóleo A', 'Precio gasoleo A'),
    gasPrem: idxCol('Precio gasóleo Premium', 'Precio gasoleo Premium'),
    gasB: idxCol('Precio gasóleo B', 'Precio gasoleo B'),
    adblue: idxCol('Precio AdBlue', 'Precio Adblue'),
    rotulo: idxCol('Rótulo', 'Rotulo'),
    tipoVenta: idxCol('Tipo venta'),
    horario: idxCol('Horario')
  };

  const faltantes = ['provincia', 'municipio', 'cp', 'direccion', 'g95', 'gasA', 'rotulo'].filter(k => col[k] === -1);
  if (faltantes.length) {
    throw new Error(`Faltan columnas obligatorias en preciosEESS_es.xls: ${faltantes.join(', ')}`);
  }

  const estaciones = [];
  let filasDatosNoVacias = 0;
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || !row.length) continue;
    if (row.some(cell => normalizarTexto(cell) !== '')) {
      filasDatosNoVacias++;
    }

    const provClave = normalizarClave(row[col.provincia]);
    if (provClave !== 'BADAJOZ' && provClave !== 'CACERES') continue;

    const codigoProvincia = provClave === 'BADAJOZ' ? '06' : '10';
    const provincia = codigoProvincia === '06' ? 'Badajoz' : 'Cáceres';

    const gasolina95 = parsePrecio(row[col.g95]);
    const gasoleoA = parsePrecio(row[col.gasA]);
    if (gasolina95 === null && gasoleoA === null) continue;

    const munRaw = normalizarTexto(row[col.municipio]);
    const munPrevio = catalogoPrevio.municipiosPorClave.get(normalizarClave(munRaw));
    const municipio = munPrevio ? munPrevio.municipio : formatearMunicipioTitulo(munRaw);
    const idMunicipio = munPrevio ? munPrevio.idMunicipio : '';

    const cp = normalizarTexto(row[col.cp]);
    const direccion = normalizarTexto(row[col.direccion]);
    const localidad = col.localidad !== -1 ? normalizarTexto(row[col.localidad]) : '';
    const rotulo = normalizarTexto(row[col.rotulo]) || 'SIN RÓTULO';
    const horario = col.horario !== -1 ? normalizarTexto(row[col.horario]) : '';
    const tipoVenta = (col.tipoVenta !== -1 ? normalizarTexto(row[col.tipoVenta]) : '') || 'P';
    const lat = col.lat !== -1 ? parseCoord(row[col.lat]) : null;
    const lon = col.lon !== -1 ? parseCoord(row[col.lon]) : null;

    const ideess = resolverIdeessDesdeCatalogo(catalogoPrevio, { cp, lat, lon, direccion, rotulo });

    estaciones.push({
      ideess,
      rotulo,
      direccion,
      localidad,
      municipio,
      idMunicipio,
      provincia,
      codigoProvincia,
      cp,
      horario,
      tipoVenta,
      gasolina95,
      gasoleoA,
      gasoleoPremium: col.gasPrem !== -1 ? parsePrecio(row[col.gasPrem]) : null,
      gasolina98: col.g98 !== -1 ? parsePrecio(row[col.g98]) : null,
      gasoleoB: col.gasB !== -1 ? parsePrecio(row[col.gasB]) : null,
      adblue: col.adblue !== -1 ? parsePrecio(row[col.adblue]) : null,
      lat,
      lon
    });
  }

  if (!estaciones.length) {
    const detalle = [
      metaBase,
      `filasTotales=${rows.length}`,
      `filasDatos=${filasDatosNoVacias}`,
      `fecha="${fechaMiteco}"`
    ]
      .filter(Boolean)
      .join(', ');
    throw new Error(`No se encontraron estaciones activas de Extremadura en preciosEESS_es.xls (${detalle})`);
  }

  return {
    fechaMiteco,
    fuenteDatos: 'MITECO Geoportal XLS (preciosEESS_es.xls)',
    estaciones
  };
}

async function obtenerDesdeGeoportalXls(catalogoPrevio) {
  return consultarConReintentos('MITECO Geoportal XLS', XLS_MAX_INTENTOS, async (intento, total) => {
    const { buffer, bytes, contentType, lastModified, tiempos } = await descargarHttpsBuffer(URL_GEOPORTAL_XLS, {
      timeoutMs: XLS_TIMEOUT_MS,
      accept: 'application/vnd.ms-excel, application/octet-stream, */*',
      etiqueta: 'MITECO Geoportal XLS'
    });

    const ctLower = contentType.toLowerCase();
    if (ctLower.includes('text/html')) {
      throw new Error(`Respuesta HTML inesperada en preciosEESS_es.xls (Content-Type: ${contentType})`);
    }

    const inicioParse = Date.now();
    const parsed = parsearGeoportalXls(buffer, catalogoPrevio, { bytes, lastModified, contentType });
    const parseMs = Date.now() - inicioParse;

    console.log(
      `✓ Respuesta MITECO Geoportal XLS OK en intento ${intento}/${total} ` +
        `(${(bytes / (1024 * 1024)).toFixed(2)} MB · DNS=${tiempos.dnsMs ?? '-'}ms · TCP=${tiempos.tcpMs ?? '-'}ms · ` +
        `TLS=${tiempos.tlsMs ?? '-'}ms · TTFB=${tiempos.ttfbMs ?? '-'}ms · Total=${tiempos.totalMs}ms · Parse=${parseMs}ms` +
        `${lastModified ? ` · Last-Modified=${lastModified}` : ''})`
    );

    return parsed;
  });
}

function parsearOpcionesCli(argv) {
  let source = (process.env.MITECO_SOURCE || 'auto').toLowerCase();
  const flags = new Set();

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--source=')) {
      source = arg.slice('--source='.length).toLowerCase();
    } else if (arg === '--source' && argv[i + 1]) {
      source = argv[i + 1].toLowerCase();
      i++;
    } else {
      flags.add(arg);
    }
  }

  if (!['auto', 'json', 'xls'].includes(source)) {
    throw new Error(`Valor inválido para --source: "${source}". Usa auto, json o xls.`);
  }

  return {
    source,
    skipIfToday: flags.has('--skip-if-today') || process.env.SKIP_IF_TODAY === 'true',
    failOnError: flags.has('--fail-on-error') || process.env.FAIL_ON_ERROR === 'true',
    dryRun: flags.has('--dry-run') || process.env.DRY_RUN === 'true'
  };
}

async function obtenerDatosOficialesMiteco(source, catalogoPrevio) {
  if (source === 'json') {
    return obtenerDesdeApiJsonMiteco(API_TIMEOUT_STRICT_MS, API_INTENTOS_STRICT);
  }

  if (source === 'xls') {
    return obtenerDesdeGeoportalXls(catalogoPrevio);
  }

  // Modo auto: 1) API REST oficial MITECO -> 2) Respaldo oficial Geoportal XLS
  try {
    return await obtenerDesdeApiJsonMiteco(API_TIMEOUT_AUTO_MS, API_INTENTOS_AUTO);
  } catch (errApi) {
    console.warn(`⚠ API JSON oficial no disponible: ${formatearDetalleError(errApi)}`);
    console.log('→ Activando respaldo oficial del MITECO (Geoportal preciosEESS_es.xls)...');
    try {
      return await obtenerDesdeGeoportalXls(catalogoPrevio);
    } catch (errXls) {
      throw new Error(
        `Fallaron ambas fuentes oficiales del MITECO | API JSON: ${formatearDetalleError(errApi)} | Geoportal XLS: ${formatearDetalleError(errXls)}`
      );
    }
  }
}

async function main() {
  const { source, skipIfToday, failOnError, dryRun } = parsearOpcionesCli(process.argv.slice(2));

  const outSrcPath = path.join(ROOT_DIR, 'src', 'data', 'hoy_extremadura.json');
  const outPublicPath = path.join(ROOT_DIR, 'public', 'datos', 'hoy_extremadura.json');
  const hoyMadrid = obtenerFechaHoyMadrid();

  const estadoActual = await comprobarJsonDelDiaActual(outSrcPath, hoyMadrid.ddmmyyyy);

  if (skipIfToday && estadoActual.esHoy) {
    console.log(`✓ Ya existe hoy_extremadura.json con datos del día actual (${estadoActual.fechaMiteco}). Se omite la consulta al MITECO.`);
    try {
      const estadoPublic = await comprobarJsonDelDiaActual(outPublicPath, hoyMadrid.ddmmyyyy);
      if (!estadoPublic.esHoy && estadoActual.contenido) {
        await fs.mkdir(path.dirname(outPublicPath), { recursive: true });
        await fs.writeFile(outPublicPath, estadoActual.contenido, 'utf-8');
        console.log('✓ Sincronizado public/datos/hoy_extremadura.json con src/data/hoy_extremadura.json.');
      }
    } catch (errSync) {
      console.warn('⚠ No se pudo verificar public/datos/hoy_extremadura.json:', errSync.message);
    }
    return;
  }

  const catalogoPrevio = construirCatalogoPrevio(estadoActual.data);
  console.log(`=== Descargando precios del día en Extremadura (MITECO · modo=${source}) ===`);

  try {
    const { fechaMiteco, fuenteDatos, estaciones } = await obtenerDatosOficialesMiteco(source, catalogoPrevio);

    // Evitar sobrescribir un JSON más reciente con uno de fecha estrictamente anterior
    const fechaNuevaSolo = extraerFechaDDMMYYYY(fechaMiteco);
    const isoNuevo = fechaDDMMYYYYaISO(fechaNuevaSolo);
    const isoAnterior = fechaDDMMYYYYaISO(estadoActual.fechaSolo);
    if (isoNuevo && isoAnterior && isoNuevo < isoAnterior) {
      throw new Error(
        `Los datos descargados (${fechaMiteco}) son anteriores al JSON vigente (${estadoActual.fechaMiteco}). Se descartan para no retroceder fecha.`
      );
    }

    const statsExtremadura = calcularEstadisticasGrupo(estaciones);
    const estBadajoz = estaciones.filter(e => e.codigoProvincia === '06');
    const estCaceres = estaciones.filter(e => e.codigoProvincia === '10');

    const statsBadajoz = calcularEstadisticasGrupo(estBadajoz);
    const statsCaceres = calcularEstadisticasGrupo(estCaceres);

    // Agrupar por municipio
    const mapaMunicipios = new Map();
    for (const est of estaciones) {
      const clave = est.municipio;
      if (!mapaMunicipios.has(clave)) {
        mapaMunicipios.set(clave, []);
      }
      mapaMunicipios.get(clave).push(est);
    }

    const todasLasPoblaciones = [];
    for (const [municipio, listaEst] of mapaMunicipios.entries()) {
      const statsMun = calcularEstadisticasGrupo(listaEst);
      const primera = listaEst[0];
      const difRegionalG95 =
        statsMun.mediaGasolina95 !== null && statsExtremadura.mediaGasolina95 !== null
          ? Number((statsMun.mediaGasolina95 - statsExtremadura.mediaGasolina95).toFixed(3))
          : null;
      const difRegionalGasA =
        statsMun.mediaGasoleoA !== null && statsExtremadura.mediaGasoleoA !== null
          ? Number((statsMun.mediaGasoleoA - statsExtremadura.mediaGasoleoA).toFixed(3))
          : null;

      todasLasPoblaciones.push({
        municipio,
        idMunicipio: primera.idMunicipio,
        provincia: primera.provincia,
        codigoProvincia: primera.codigoProvincia,
        cp: primera.cp,
        numEstaciones: listaEst.length,
        estacionesPublicas: statsMun.estacionesPublicas,
        mediaGasolina95: statsMun.mediaGasolina95,
        mediaGasoleoA: statsMun.mediaGasoleoA,
        minGasolina95: statsMun.minGasolina95?.precio ?? null,
        maxGasolina95: statsMun.maxGasolina95?.precio ?? null,
        minGasoleoA: statsMun.minGasoleoA?.precio ?? null,
        maxGasoleoA: statsMun.maxGasoleoA?.precio ?? null,
        mejorEstacionGasolina95: statsMun.minGasolina95
          ? {
              rotulo: statsMun.minGasolina95.rotulo,
              direccion: statsMun.minGasolina95.direccion,
              precio: statsMun.minGasolina95.precio,
              horario: statsMun.minGasolina95.horario,
              tipoVenta: statsMun.minGasolina95.tipoVenta
            }
          : null,
        mejorEstacionGasoleoA: statsMun.minGasoleoA
          ? {
              rotulo: statsMun.minGasoleoA.rotulo,
              direccion: statsMun.minGasoleoA.direccion,
              precio: statsMun.minGasoleoA.precio,
              horario: statsMun.minGasoleoA.horario,
              tipoVenta: statsMun.minGasoleoA.tipoVenta
            }
          : null,
        diferenciaMediaRegionalG95: difRegionalG95,
        diferenciaMediaRegionalGasA: difRegionalGasA,
        estaciones: listaEst
          .sort((a, b) => (a.gasoleoA ?? 99) - (b.gasoleoA ?? 99))
          .map(e => ({
            ideess: e.ideess,
            rotulo: e.rotulo,
            direccion: e.direccion,
            localidad: e.localidad,
            cp: e.cp,
            horario: e.horario,
            tipoVenta: e.tipoVenta,
            gasolina95: e.gasolina95,
            gasoleoA: e.gasoleoA,
            gasoleoPremium: e.gasoleoPremium,
            gasolina98: e.gasolina98,
            lat: e.lat,
            lon: e.lon
          }))
      });
    }

    todasLasPoblaciones.sort((a, b) => a.municipio.localeCompare(b.municipio, 'es'));

    const principalesLocalidades = PRINCIPALES_MUNICIPIOS.map(nombre =>
      todasLasPoblaciones.find(p => p.municipio.toLowerCase() === nombre.toLowerCase())
    ).filter(Boolean);

    // Calcular cuántas estaciones están por debajo de la media autonómica en cada provincia
    const badajozBajoMediaG95 = estBadajoz.filter(
      e => e.gasolina95 !== null && e.gasolina95 < statsExtremadura.mediaGasolina95
    ).length;
    const badajozBajoMediaGasA = estBadajoz.filter(
      e => e.gasoleoA !== null && e.gasoleoA < statsExtremadura.mediaGasoleoA
    ).length;
    const caceresBajoMediaG95 = estCaceres.filter(
      e => e.gasolina95 !== null && e.gasolina95 < statsExtremadura.mediaGasolina95
    ).length;
    const caceresBajoMediaGasA = estCaceres.filter(
      e => e.gasoleoA !== null && e.gasoleoA < statsExtremadura.mediaGasoleoA
    ).length;

    const difProvG95 = Number((statsCaceres.mediaGasolina95 - statsBadajoz.mediaGasolina95).toFixed(3));
    const difProvGasA = Number((statsCaceres.mediaGasoleoA - statsBadajoz.mediaGasoleoA).toFixed(3));

    const ahoraMadrid = new Date().toLocaleString('es-ES', {
      timeZone: 'Europe/Madrid',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const resultado = {
      fechaMiteco,
      fechaLegible: formatearFechaLegible(fechaMiteco),
      fuenteDatos,
      actualizadoEn: ahoraMadrid,
      fechaISO: new Date().toISOString(),
      totalMunicipiosConEstacion: todasLasPoblaciones.length,
      extremadura: statsExtremadura,
      provincias: {
        badajoz: {
          nombre: 'Badajoz',
          codigo: '06',
          totalMunicipios: todasLasPoblaciones.filter(p => p.codigoProvincia === '06').length,
          bajoMediaRegionalG95: badajozBajoMediaG95,
          bajoMediaRegionalGasA: badajozBajoMediaGasA,
          ...statsBadajoz
        },
        caceres: {
          nombre: 'Cáceres',
          codigo: '10',
          totalMunicipios: todasLasPoblaciones.filter(p => p.codigoProvincia === '10').length,
          bajoMediaRegionalG95: caceresBajoMediaG95,
          bajoMediaRegionalGasA: caceresBajoMediaGasA,
          ...statsCaceres
        }
      },
      comparativaHoy: {
        diferenciaGasolina95Litro: difProvG95,
        diferenciaGasoleoALitro: difProvGasA,
        diferenciaGasolina95Centimos: Number((difProvG95 * 100).toFixed(1)),
        diferenciaGasoleoACentimos: Number((difProvGasA * 100).toFixed(1)),
        ahorroDeposito50LGasolina95: Number((Math.abs(difProvG95) * 50).toFixed(2)),
        ahorroDeposito50LGasoleoA: Number((Math.abs(difProvGasA) * 50).toFixed(2)),
        provinciaMasBarataGasolina95: difProvG95 >= 0 ? 'Badajoz' : 'Cáceres',
        provinciaMasBarataGasoleoA: difProvGasA >= 0 ? 'Badajoz' : 'Cáceres'
      },
      principalesLocalidades,
      todasLasPoblaciones
    };

    if (dryRun) {
      console.log(`✓ Modo --dry-run activo: no se modifican los JSON ni sitemap.xml (${fechaMiteco} · ${fuenteDatos}).`);
      console.log(`  - Estaciones procesadas: ${estaciones.length} en ${todasLasPoblaciones.length} municipios (${principalesLocalidades.length}/16 principales)`);
      console.log(`  - Media Extremadura Gasolina 95 E5: ${statsExtremadura.mediaGasolina95} €/L | Gasóleo A: ${statsExtremadura.mediaGasoleoA} €/L`);
      console.log(`  - Media Badajoz: G95 ${statsBadajoz.mediaGasolina95} €/L | Diésel ${statsBadajoz.mediaGasoleoA} €/L (${estBadajoz.length} est.)`);
      console.log(`  - Media Cáceres: G95 ${statsCaceres.mediaGasolina95} €/L | Diésel ${statsCaceres.mediaGasoleoA} €/L (${estCaceres.length} est.)`);
      return;
    }

    await fs.mkdir(path.dirname(outSrcPath), { recursive: true });
    await fs.mkdir(path.dirname(outPublicPath), { recursive: true });
    const jsonString = JSON.stringify(resultado, null, 2);
    await fs.writeFile(outSrcPath, jsonString, 'utf-8');
    await fs.writeFile(outPublicPath, jsonString, 'utf-8');

    // Actualizar sitemap.xml con lastmod para avisar a motores de búsqueda del refresco diario
    const sitemapPath = path.join(ROOT_DIR, 'public', 'sitemap.xml');
    try {
      const fechaHoyISO = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Madrid',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date());

      const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://gasolinerasextremadura.es/</loc>
    <lastmod>${fechaHoyISO}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>https://gasolinerasextremadura.es/aviso-legal/</loc>
    <lastmod>2026-11-16</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>https://gasolinerasextremadura.es/privacidad/</loc>
    <lastmod>2026-11-16</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>https://gasolinerasextremadura.es/cookies/</loc>
    <lastmod>2026-11-16</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.3</priority>
  </url>
  <url>
    <loc>https://gasolinerasextremadura.es/contacto/</loc>
    <lastmod>2026-11-16</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.4</priority>
  </url>
</urlset>
`;
      await fs.writeFile(sitemapPath, sitemapXml, 'utf-8');
      console.log(`✓ Sitemap actualizado con lastmod: ${fechaHoyISO}`);
    } catch (errSitemap) {
      console.warn('⚠ No se pudo actualizar el sitemap:', errSitemap.message);
    }

    console.log(`✓ Datos del día actualizados correctamente (${fechaMiteco} · ${fuenteDatos})`);
    console.log(`  - Estaciones procesadas: ${estaciones.length} en ${todasLasPoblaciones.length} municipios (${principalesLocalidades.length}/16 principales)`);
    console.log(`  - Media Extremadura Gasolina 95 E5: ${statsExtremadura.mediaGasolina95} €/L | Gasóleo A: ${statsExtremadura.mediaGasoleoA} €/L`);
    console.log(`  - Media Badajoz: G95 ${statsBadajoz.mediaGasolina95} €/L | Diésel ${statsBadajoz.mediaGasoleoA} €/L (${estBadajoz.length} est.)`);
    console.log(`  - Media Cáceres: G95 ${statsCaceres.mediaGasolina95} €/L | Diésel ${statsCaceres.mediaGasoleoA} €/L (${estCaceres.length} est.)`);
  } catch (error) {
    console.error('⚠ Error al consultar MITECO en tiempo real:', formatearDetalleError(error));
    if (failOnError) {
      console.error('✗ Modo estricto activo (--fail-on-error): se aborta para no publicar datos desactualizados.');
      process.exit(1);
    }
    try {
      await fs.access(outSrcPath);
      console.log('→ Se mantiene el último archivo hoy_extremadura.json disponible para no interrumpir el build.');
    } catch {
      process.exit(1);
    }
  }
}

main();
