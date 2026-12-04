import Chart from "chart.js/auto";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface EstacionMun {
  ideess?: string;
  rotulo: string;
  direccion: string;
  localidad: string;
  cp: string;
  horario: string;
  tipoVenta: string;
  gasolina95: number | null;
  gasoleoA: number | null;
  lat?: number | null;
  lon?: number | null;
}

interface PoblacionItem {
  municipio: string;
  provincia: string;
  codigoProvincia: string;
  cp: string;
  numEstaciones: number;
  mediaGasolina95: number | null;
  mediaGasoleoA: number | null;
  minGasolina95: number | null;
  minGasoleoA: number | null;
  mejorEstacionGasolina95: { rotulo: string; direccion: string; precio: number } | null;
  mejorEstacionGasoleoA: { rotulo: string; direccion: string; precio: number } | null;
  estaciones: EstacionMun[];
}

interface RegExt {
  fecha: string;
  gasolina95_E5: number | null;
  gasoleoA: number | null;
}

interface RegProv {
  fecha: string;
  badajoz: { gasolina95_E5: number | null; gasoleoA: number | null };
  caceres: { gasolina95_E5: number | null; gasoleoA: number | null };
}

const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
const FUENTE_GRAFICO = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function fmtPrecio(val: number | null | undefined, dec = 3): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return `${val.toFixed(dec).replace(".", ",")} €/L`;
}

function fmtNum(val: number | null | undefined, dec = 3): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return val.toFixed(dec).replace(".", ",");
}

function fmtFechaEje(fecha: string): string {
  if (!fecha) return "";
  const [dd, mm, yyyy] = fecha.split("-");
  const m = MESES_CORTOS[Number(mm) - 1] || mm;
  return `${dd} ${m} ${yyyy ? yyyy.slice(2) : ""}`;
}

function normalizarBusqueda(str: string): string {
  return (str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

// ============================================================
// 1. MAPA INTERACTIVO DE EXTREMADURA Y PANEL UNIFICADO CAPITALES
// ============================================================
type FuelKey = "gasoleo" | "gasolina";
type CityKey = "badajoz" | "caceres";
type MapViewKey = "extremadura" | "badajoz" | "caceres";

interface EstacionMapa extends EstacionMun {
  municipio: string;
  provincia: string;
  codigoProvincia: string;
  lat: number;
  lon: number;
}

interface MapaController {
  setFuel: (fuel: FuelKey) => void;
  focusView: (view: MapViewKey) => void;
  focusStation: (ideess: string, lat: number, lon: number) => void;
}

function escaparHtml(str: string): string {
  return (str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inicializarMapaExtremadura(): MapaController | null {
  const mapEl = document.getElementById("mapa-extremadura");
  const dataScript = document.getElementById("poblaciones-json-data");
  if (!mapEl || !dataScript?.textContent) return null;

  let poblaciones: PoblacionItem[] = [];
  try {
    poblaciones = JSON.parse(dataScript.textContent);
  } catch {
    return null;
  }

  const estaciones: EstacionMapa[] = [];
  for (const pob of poblaciones) {
    for (const est of pob.estaciones || []) {
      if (
        typeof est.lat === "number" &&
        typeof est.lon === "number" &&
        est.lat >= 37.5 &&
        est.lat <= 41.0 &&
        est.lon >= -8.0 &&
        est.lon <= -4.0
      ) {
        estaciones.push({
          ...est,
          municipio: pob.municipio,
          provincia: pob.provincia,
          codigoProvincia: pob.codigoProvincia,
          lat: est.lat,
          lon: est.lon
        });
      }
    }
  }

  if (!estaciones.length) return null;

  const loadingEl = document.getElementById("mapa-loading");
  if (loadingEl) loadingEl.remove();

  const renderer = L.canvas({ padding: 0.5 });
  const map = L.map(mapEl, {
    center: [39.15, -6.15],
    zoom: 8,
    zoomSnap: 0.25,
    zoomDelta: 0.5,
    minZoom: 7,
    maxZoom: 17,
    scrollWheelZoom: true,
    wheelPxPerZoomLevel: 90,
    preferCanvas: true
  });

  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>'
  }).addTo(map);

  const boundsExtremadura = L.latLngBounds(
    estaciones.map((e) => [e.lat, e.lon] as [number, number])
  );
  const badajozCapCoords = estaciones
    .filter((e) => e.municipio === "Badajoz")
    .map((e) => [e.lat, e.lon] as [number, number]);
  const caceresCapCoords = estaciones
    .filter((e) => e.municipio === "Cáceres")
    .map((e) => [e.lat, e.lon] as [number, number]);

  const boundsBadajoz = badajozCapCoords.length
    ? L.latLngBounds(badajozCapCoords)
    : L.latLngBounds([[38.84, -7.03], [38.92, -6.92]]);
  const boundsCaceres = caceresCapCoords.length
    ? L.latLngBounds(caceresCapCoords)
    : L.latLngBounds([[39.44, -6.42], [39.50, -6.34]]);

  map.fitBounds(boundsExtremadura, { padding: [18, 18] });

  const layerGroup = L.layerGroup().addTo(map);
  const markersById = new Map<string, L.CircleMarker>();
  const badgeEstado = document.getElementById("mapa-estado-badge");
  const leyBarata = document.getElementById("mapa-leyenda-barata");
  const leyCara = document.getElementById("mapa-leyenda-cara");
  const viewButtons = document.querySelectorAll<HTMLButtonElement>("[data-map-view]");

  function buildPopupHtml(est: EstacionMapa, activeFuel: FuelKey): string {
    const g95Html =
      est.gasolina95 !== null
        ? `<strong style="color:${activeFuel === "gasolina" ? "#38bdf8" : "#e2e8f0"};font-size:14px;font-variant-numeric:tabular-nums">${fmtNum(est.gasolina95)} €/L</strong>`
        : `<span style="color:#64748b">—</span>`;
    const gasAHtml =
      est.gasoleoA !== null
        ? `<strong style="color:${activeFuel === "gasoleo" ? "#fbbf24" : "#e2e8f0"};font-size:14px;font-variant-numeric:tabular-nums">${fmtNum(est.gasoleoA)} €/L</strong>`
        : `<span style="color:#64748b">—</span>`;
    const ventaBadge =
      est.tipoVenta === "R"
        ? `<span style="font-size:10px;padding:1px 6px;border-radius:999px;background:#78350f;color:#fde68a;font-weight:700;margin-left:6px">Restringida</span>`
        : "";
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${est.lat},${est.lon}`;

    return `
      <div style="font-size:12px;line-height:1.45">
        <div style="font-weight:800;font-size:13px;color:#ffffff;margin-bottom:2px">
          ${escaparHtml(est.rotulo)}${ventaBadge}
        </div>
        <div style="color:#cbd5e1;font-size:11px;margin-bottom:8px">
          ${escaparHtml(est.municipio)} (${escaparHtml(est.provincia)}) · ${escaparHtml(est.direccion)}
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:8px">
          <div style="background:#1e293b;border:1px solid ${activeFuel === "gasoleo" ? "#f59e0b" : "#334155"};border-radius:8px;padding:6px 8px">
            <div style="font-size:10px;color:#fcd34d;font-weight:700;text-transform:uppercase">Gasóleo A</div>
            ${gasAHtml}
          </div>
          <div style="background:#1e293b;border:1px solid ${activeFuel === "gasolina" ? "#38bdf8" : "#334155"};border-radius:8px;padding:6px 8px">
            <div style="font-size:10px;color:#7dd3fc;font-weight:700;text-transform:uppercase">Gasolina 95</div>
            ${g95Html}
          </div>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid #1e293b;padding-top:6px;font-size:11px;color:#94a3b8">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:140px">${escaparHtml(est.horario || "Horario sin especificar")}</span>
          <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" style="color:#38bdf8;font-weight:700;text-decoration:none;flex-shrink:0">Cómo llegar →</a>
        </div>
      </div>
    `;
  }

  function renderMarkers(fuel: FuelKey) {
    layerGroup.clearLayers();
    markersById.clear();

    const conPrecio = estaciones.filter((e) =>
      fuel === "gasoleo" ? e.gasoleoA !== null : e.gasolina95 !== null
    );
    const preciosOrdenados = conPrecio
      .map((e) => (fuel === "gasoleo" ? (e.gasoleoA as number) : (e.gasolina95 as number)))
      .sort((a, b) => a - b);

    const p25 = preciosOrdenados[Math.floor(preciosOrdenados.length * 0.25)] ?? 0;
    const p75 = preciosOrdenados[Math.floor(preciosOrdenados.length * 0.75)] ?? 99;

    if (badgeEstado) {
      const labelComb = fuel === "gasoleo" ? "Gasóleo A (Diésel)" : "Gasolina 95 E5";
      badgeEstado.textContent = `${conPrecio.length} estaciones activas · ${labelComb}`;
    }
    if (leyBarata && p25 > 0) {
      leyBarata.textContent = `Baratas (≤ ${fmtNum(p25)} €)`;
    }
    if (leyCara && p75 < 99) {
      leyCara.textContent = `Caras (≥ ${fmtNum(p75)} €)`;
    }

    // Dibujar de más caras a más baratas para que las más económicas queden siempre visibles arriba
    const ordenadas = [...conPrecio].sort((a, b) => {
      const pa = fuel === "gasoleo" ? (a.gasoleoA as number) : (a.gasolina95 as number);
      const pb = fuel === "gasoleo" ? (b.gasoleoA as number) : (b.gasolina95 as number);
      return pb - pa;
    });

    for (const est of ordenadas) {
      const precio = fuel === "gasoleo" ? (est.gasoleoA as number) : (est.gasolina95 as number);
      let fillColor = "#f59e0b";
      let strokeColor = "#fde68a";
      let radius = 5;

      if (precio <= p25) {
        fillColor = "#10b981";
        strokeColor = "#a7f3d0";
        radius = 5.8;
      } else if (precio >= p75) {
        fillColor = "#f43f5e";
        strokeColor = "#fecdd3";
        radius = 4.6;
      }

      const marker = L.circleMarker([est.lat, est.lon], {
        renderer,
        radius,
        fillColor,
        color: strokeColor,
        weight: 1.4,
        opacity: 0.92,
        fillOpacity: 0.88
      });

      marker.bindPopup(() => buildPopupHtml(est, fuel), { maxWidth: 280 });
      marker.addTo(layerGroup);

      if (est.ideess) {
        markersById.set(est.ideess, marker);
      }
    }
  }

  function setViewButtonState(activeView: MapViewKey | null) {
    viewButtons.forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.mapView === activeView));
    });
  }

  function focusView(view: MapViewKey) {
    setViewButtonState(view);
    if (view === "extremadura") {
      map.flyToBounds(boundsExtremadura, { padding: [18, 18], duration: 0.6 });
    } else if (view === "badajoz") {
      map.flyToBounds(boundsBadajoz, { padding: [26, 26], maxZoom: 13, duration: 0.6 });
    } else {
      map.flyToBounds(boundsCaceres, { padding: [26, 26], maxZoom: 13, duration: 0.6 });
    }
  }

  function focusStation(ideess: string, lat: number, lon: number) {
    setViewButtonState(null);
    if (window.innerWidth < 1024) {
      mapEl?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    map.flyTo([lat, lon], 14, { duration: 0.65 });
    const marker = ideess ? markersById.get(ideess) : undefined;
    if (marker) {
      window.setTimeout(() => {
        marker.openPopup();
      }, 450);
    }
  }

  viewButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.mapView as MapViewKey | undefined;
      if (view) focusView(view);
    });
  });

  renderMarkers("gasoleo");

  // Ajustar tamaño si cambia el layout responsive
  window.addEventListener("resize", () => {
    map.invalidateSize();
  });

  return {
    setFuel: renderMarkers,
    focusView,
    focusStation
  };
}

function inicializarPanelCapitales(mapaCtrl: MapaController | null) {
  const panel = document.getElementById("panel-capitales");
  if (!panel) return;

  let activeCity: CityKey = "badajoz";
  let activeFuel: FuelKey = "gasoleo";

  const cityBtns = panel.querySelectorAll<HTMLButtonElement>("[data-capital-city]");
  const fuelBtns = panel.querySelectorAll<HTMLButtonElement>("[data-capital-fuel]");
  const summaries = panel.querySelectorAll<HTMLElement>("[data-capital-summary]");
  const panels = panel.querySelectorAll<HTMLElement>("[data-capital-panel]");
  const footers = panel.querySelectorAll<HTMLElement>("[data-capital-footer]");
  const fuelCards = panel.querySelectorAll<HTMLElement>("[data-fuel-card]");
  const titleEl = document.getElementById("capital-panel-title");
  const dotEl = document.getElementById("capital-panel-dot");
  const countEl = document.getElementById("capital-panel-count");

  const badajozCount = panel.dataset.badajozCount || "";
  const caceresCount = panel.dataset.caceresCount || "";

  function syncUI() {
    cityBtns.forEach((b) =>
      b.setAttribute("aria-selected", String(b.dataset.capitalCity === activeCity))
    );
    fuelBtns.forEach((b) =>
      b.setAttribute("aria-selected", String(b.dataset.capitalFuel === activeFuel))
    );

    if (titleEl) {
      titleEl.textContent =
        activeCity === "badajoz"
          ? "Badajoz Capital · Top 5 Hoy"
          : "Cáceres Capital · Top 5 Hoy";
    }
    if (dotEl) {
      dotEl.className = `w-2.5 h-2.5 rounded-full shrink-0 ${
        activeCity === "badajoz" ? "bg-sky-400" : "bg-amber-400"
      }`;
    }
    if (countEl) {
      countEl.textContent = `${activeCity === "badajoz" ? badajozCount : caceresCount} EESS`;
      countEl.className =
        activeCity === "badajoz"
          ? "px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-950 text-sky-200 border border-sky-700/60 num-tabular shrink-0"
          : "px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-950 text-amber-200 border border-amber-700/60 num-tabular shrink-0";
    }

    summaries.forEach((el) => {
      el.classList.toggle("hidden", el.dataset.capitalSummary !== activeCity);
    });
    footers.forEach((el) => {
      el.classList.toggle("hidden", el.dataset.capitalFooter !== activeCity);
    });

    const targetPanel = `${activeCity}-${activeFuel}`;
    panels.forEach((el) => {
      el.classList.toggle("hidden", el.dataset.capitalPanel !== targetPanel);
    });

    fuelCards.forEach((card) => {
      const cardFuel = card.dataset.fuelCard;
      const isSelected = cardFuel === activeFuel;
      card.classList.remove(
        "border-amber-500/60",
        "border-sky-500/60",
        "border-slate-800",
        "bg-slate-900",
        "bg-slate-900/70"
      );
      if (isSelected) {
        card.classList.add(
          cardFuel === "gasoleo" ? "border-amber-500/60" : "border-sky-500/60",
          "bg-slate-900"
        );
      } else {
        card.classList.add("border-slate-800", "bg-slate-900/70");
      }
    });
  }

  cityBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.capitalCity as CityKey | undefined;
      if (!next || next === activeCity) return;
      activeCity = next;
      syncUI();
    });
  });

  fuelBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const next = btn.dataset.capitalFuel as FuelKey | undefined;
      if (!next || next === activeFuel) return;
      activeFuel = next;
      syncUI();
      mapaCtrl?.setFuel(activeFuel);
    });
  });

  panel.querySelectorAll<HTMLButtonElement>("[data-map-focus-station]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ideess = btn.dataset.mapFocusStation || "";
      const lat = Number(btn.dataset.mapLat);
      const lon = Number(btn.dataset.mapLon);
      if (Number.isFinite(lat) && Number.isFinite(lon)) {
        mapaCtrl?.focusStation(ideess, lat, lon);
      }
    });
  });

  syncUI();
}

// ============================================================
// 2. EXPLORADOR INTERACTIVO DE LAS 179 POBLACIONES
// ============================================================
function inicializarExploradorPoblaciones() {
  const dataScript = document.getElementById("poblaciones-json-data");
  const tbody = document.getElementById("poblaciones-tbody");
  const contadorEl = document.getElementById("poblaciones-contador");
  const paginacionEl = document.getElementById("poblaciones-paginacion");
  const inputBusqueda = document.getElementById("poblaciones-search") as HTMLInputElement | null;
  const selectOrden = document.getElementById("poblaciones-sort") as HTMLSelectElement | null;
  const btnsProvincia = document.querySelectorAll<HTMLButtonElement>("[data-prov-filter]");
  const btnsLetra = document.querySelectorAll<HTMLButtonElement>("[data-letter-filter]");

  if (!dataScript || !tbody) return;

  let poblaciones: PoblacionItem[] = [];
  try {
    poblaciones = JSON.parse(dataScript.textContent || "[]");
  } catch (e) {
    console.error("Error parseando datos de poblaciones:", e);
    return;
  }

  let filtroTexto = "";
  let filtroProvincia = "todas";
  let filtroLetra = "todas";
  let ordenActual = "alfabetico";
  let paginaActual = 1;
  const POR_PAGINA = 15;
  let municipioAbierto: string | null = null;

  function obtenerFiltradas(): PoblacionItem[] {
    const q = normalizarBusqueda(filtroTexto);

    const filtradas = poblaciones.filter((item) => {
      if (filtroProvincia !== "todas" && item.codigoProvincia !== filtroProvincia) {
        return false;
      }
      if (filtroLetra !== "todas") {
        const inicial = normalizarBusqueda(item.municipio).charAt(0).toUpperCase();
        if (inicial !== filtroLetra) return false;
      }
      if (q) {
        const matchMun = normalizarBusqueda(item.municipio).includes(q);
        const matchCp = (item.cp || "").includes(q);
        const matchProv = normalizarBusqueda(item.provincia).includes(q);
        return matchMun || matchCp || matchProv;
      }
      return true;
    });

    filtradas.sort((a, b) => {
      if (ordenActual === "g95-asc") {
        return (a.minGasolina95 ?? 99) - (b.minGasolina95 ?? 99);
      }
      if (ordenActual === "diesel-asc") {
        return (a.minGasoleoA ?? 99) - (b.minGasoleoA ?? 99);
      }
      if (ordenActual === "estaciones-desc") {
        return b.numEstaciones - a.numEstaciones || a.municipio.localeCompare(b.municipio, "es");
      }
      return a.municipio.localeCompare(b.municipio, "es");
    });

    return filtradas;
  }

  function renderizarTabla() {
    if (!tbody) return;
    const lista = obtenerFiltradas();
    const totalPaginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
    if (paginaActual > totalPaginas) paginaActual = 1;

    const inicio = (paginaActual - 1) * POR_PAGINA;
    const paginaItems = lista.slice(inicio, inicio + POR_PAGINA);

    if (contadorEl) {
      contadorEl.textContent = `Mostrando ${paginaItems.length} de ${lista.length} municipios encontrados`;
    }

    if (!paginaItems.length) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="px-6 py-10 text-center text-slate-700 font-medium">
            No se encontraron localidades con ese criterio. Prueba a limpiar el filtro o buscar otro municipio.
          </td>
        </tr>
      `;
      if (paginacionEl) paginacionEl.innerHTML = "";
      return;
    }

    tbody.innerHTML = paginaItems
      .map((p) => {
        const isOpen = municipioAbierto === p.municipio;
        const badgeProv =
          p.codigoProvincia === "06"
            ? `<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-sky-100 text-sky-900">Badajoz</span>`
            : `<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-900">Cáceres</span>`;

        const mejorEstacionTexto = p.mejorEstacionGasoleoA
          ? `${p.mejorEstacionGasoleoA.rotulo} (${p.mejorEstacionGasoleoA.direccion})`
          : p.mejorEstacionGasolina95
          ? `${p.mejorEstacionGasolina95.rotulo} (${p.mejorEstacionGasolina95.direccion})`
          : "—";

        const detalleFilas = p.estaciones
          .map(
            (e) => `
            <tr class="border-t border-slate-200/80 text-xs">
              <td class="py-2.5 pr-3 font-bold text-slate-900">
                ${e.rotulo}
                ${
                  e.tipoVenta === "R"
                    ? `<span class="ml-1 px-1.5 py-0.5 text-[10px] rounded bg-slate-200 text-slate-800 font-semibold" title="Venta restringida a socios/cooperativistas">Coop.</span>`
                    : ""
                }
              </td>
              <td class="py-2.5 px-3 text-slate-700">${e.direccion} <span class="text-slate-600">(${e.cp})</span></td>
              <td class="py-2.5 px-3 text-slate-700">${e.horario || "—"}</td>
              <td class="py-2.5 px-3 text-right font-bold text-sky-800 num-tabular">${fmtPrecio(e.gasolina95)}</td>
              <td class="py-2.5 pl-3 text-right font-bold text-amber-900 num-tabular">${fmtPrecio(e.gasoleoA)}</td>
            </tr>
          `
          )
          .join("");

        return `
          <tr class="hover:bg-slate-100/80 transition-colors cursor-pointer group" data-mun-row="${p.municipio}">
            <td class="px-4 sm:px-6 py-3.5 font-bold text-slate-900">
              <div class="flex items-center gap-2">
                <span>${p.municipio}</span>
                <span class="text-xs font-normal text-slate-600">(${p.cp})</span>
              </div>
            </td>
            <td class="px-3 py-3.5">${badgeProv}</td>
            <td class="px-3 py-3.5 text-center font-semibold text-slate-700 num-tabular">${p.numEstaciones}</td>
            <td class="px-3 py-3.5 text-right">
              <span class="font-bold text-sky-800 num-tabular">${fmtPrecio(p.mediaGasolina95)}</span>
              ${
                p.minGasolina95 && p.numEstaciones > 1
                  ? `<span class="block text-[11px] text-slate-600 num-tabular">Mín: ${fmtNum(p.minGasolina95)} €</span>`
                  : ""
              }
            </td>
            <td class="px-3 py-3.5 text-right">
              <span class="font-bold text-amber-900 num-tabular">${fmtPrecio(p.mediaGasoleoA)}</span>
              ${
                p.minGasoleoA && p.numEstaciones > 1
                  ? `<span class="block text-[11px] text-slate-600 num-tabular">Mín: ${fmtNum(p.minGasoleoA)} €</span>`
                  : ""
              }
            </td>
            <td class="px-4 sm:px-6 py-3.5 text-right">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-800 group-hover:border-sky-600 group-hover:text-sky-800 transition-colors"
                aria-expanded="${isOpen}"
              >
                <span>${isOpen ? "Ocultar" : "Ver"} (${p.numEstaciones})</span>
              </button>
            </td>
          </tr>
          <tr class="${isOpen ? "" : "hidden"} bg-slate-100/90" data-mun-detail="${p.municipio}">
            <td colspan="6" class="px-4 sm:px-6 py-4">
              <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-bold text-slate-900">
                  Surtidores en ${p.municipio} (${p.provincia}) · Más económica hoy: ${mejorEstacionTexto}
                </span>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="text-[11px] font-bold uppercase text-slate-700 border-b border-slate-300">
                      <th class="pb-2 pr-3">Rótulo</th>
                      <th class="pb-2 px-3">Dirección</th>
                      <th class="pb-2 px-3">Horario</th>
                      <th class="pb-2 px-3 text-right">Gasolina 95</th>
                      <th class="pb-2 pl-3 text-right">Gasóleo A</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${detalleFilas}
                  </tbody>
                </table>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    // Eventos de fila para expandir/contraer estaciones del municipio
    tbody.querySelectorAll<HTMLTableRowElement>("[data-mun-row]").forEach((row) => {
      row.addEventListener("click", () => {
        const nombre = row.getAttribute("data-mun-row");
        if (!nombre) return;
        municipioAbierto = municipioAbierto === nombre ? null : nombre;
        renderizarTabla();
      });
    });

    // Renderizar paginación
    if (paginacionEl) {
      if (totalPaginas <= 1) {
        paginacionEl.innerHTML = "";
      } else {
        const botones: string[] = [];
        botones.push(`
          <button type="button" data-page="${Math.max(1, paginaActual - 1)}" ${paginaActual === 1 ? "disabled" : ""}
            class="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 disabled:opacity-40 hover:bg-slate-100">
            Anterior
          </button>
        `);

        for (let p = 1; p <= totalPaginas; p++) {
          if (p === 1 || p === totalPaginas || Math.abs(p - paginaActual) <= 1) {
            const activo = p === paginaActual;
            botones.push(`
              <button type="button" data-page="${p}"
                class="px-3 py-1.5 rounded-lg border text-xs font-bold num-tabular ${
                  activo
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-800 border-slate-300 hover:bg-slate-100"
                }">
                ${p}
              </button>
            `);
          } else if (Math.abs(p - paginaActual) === 2) {
            botones.push(`<span class="px-1 text-xs text-slate-600">…</span>`);
          }
        }

        botones.push(`
          <button type="button" data-page="${Math.min(totalPaginas, paginaActual + 1)}" ${
          paginaActual === totalPaginas ? "disabled" : ""
        }
            class="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 disabled:opacity-40 hover:bg-slate-100">
            Siguiente
          </button>
        `);

        paginacionEl.innerHTML = botones.join("");
        paginacionEl.querySelectorAll<HTMLButtonElement>("[data-page]").forEach((b) => {
          b.addEventListener("click", () => {
            const p = Number(b.getAttribute("data-page"));
            if (p && p !== paginaActual) {
              paginaActual = p;
              renderizarTabla();
            }
          });
        });
      }
    }
  }

  if (inputBusqueda) {
    inputBusqueda.addEventListener("input", () => {
      filtroTexto = inputBusqueda.value;
      paginaActual = 1;
      renderizarTabla();
    });
  }

  if (selectOrden) {
    selectOrden.addEventListener("change", () => {
      ordenActual = selectOrden.value;
      paginaActual = 1;
      renderizarTabla();
    });
  }

  btnsProvincia.forEach((btn) => {
    btn.addEventListener("click", () => {
      filtroProvincia = btn.getAttribute("data-prov-filter") || "todas";
      btnsProvincia.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      paginaActual = 1;
      renderizarTabla();
    });
  });

  btnsLetra.forEach((btn) => {
    btn.addEventListener("click", () => {
      filtroLetra = btn.getAttribute("data-letter-filter") || "todas";
      btnsLetra.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      paginaActual = 1;
      renderizarTabla();
    });
  });

  // Botones desde la tabla de "Principales Localidades" para saltar y desplegar ese municipio
  document.querySelectorAll<HTMLButtonElement>("[data-jump-municipio]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mun = btn.getAttribute("data-jump-municipio");
      if (!mun) return;
      filtroTexto = mun;
      filtroProvincia = "todas";
      filtroLetra = "todas";
      paginaActual = 1;
      municipioAbierto = mun;
      if (inputBusqueda) inputBusqueda.value = mun;
      btnsProvincia.forEach((b) =>
        b.setAttribute("aria-selected", String(b.getAttribute("data-prov-filter") === "todas"))
      );
      btnsLetra.forEach((b) =>
        b.setAttribute("aria-selected", String(b.getAttribute("data-letter-filter") === "todas"))
      );
      renderizarTabla();
      const seccion = document.getElementById("todas-las-poblaciones");
      seccion?.scrollIntoView({ behavior: "smooth" });
    });
  });

  renderizarTabla();
}

// ============================================================
// 3. GRÁFICOS HISTÓRICOS 2025-2026 (CHART.JS)
// ============================================================
async function inicializarGraficosHistoricos() {
  const canvasEvolucion = document.getElementById("chart-evolucion-diaria") as HTMLCanvasElement | null;
  const canvasMensual = document.getElementById("chart-medias-mensuales") as HTMLCanvasElement | null;

  if (!canvasEvolucion) return;

  try {
    const [resExt, resProv] = await Promise.all([
      fetch("/datos/historico_extremadura_2026.json", { cache: "no-cache" }),
      fetch("/datos/historico_provincias_extremadura_2026.json", { cache: "no-cache" })
    ]);

    if (!resExt.ok || !resProv.ok) return;

    const rawExt: RegExt[] = (await resExt.json()).filter(
      (d: RegExt) => d && d.fecha && typeof d.gasolina95_E5 === "number" && typeof d.gasoleoA === "number"
    );
    const rawProv: RegProv[] = (await resProv.json()).filter(
      (d: RegProv) => d && d.fecha && d.badajoz && d.caceres
    );

    const mapaProv = new Map<string, RegProv>();
    rawProv.forEach((p) => mapaProv.set(p.fecha, p));

    let rangoActual = "todo"; // todo | 2025 | 2026 | 90d
    let regionActual = "extremadura"; // extremadura | badajoz | caceres
    let chartEvolucion: Chart | null = null;

    function filtrarSeriePorRango<T extends { fecha: string }>(arr: T[]): T[] {
      if (rangoActual === "2025") return arr.filter((d) => d.fecha.endsWith("-2025"));
      if (rangoActual === "2026") return arr.filter((d) => d.fecha.endsWith("-2026"));
      if (rangoActual === "90d") return arr.slice(-90);
      return arr;
    }

    function renderizarEvolucion() {
      if (!canvasEvolucion) return;
      const filtrados = filtrarSeriePorRango(rawExt);
      const etiquetas = filtrados.map((d) => fmtFechaEje(d.fecha));

      const serieG95 = filtrados.map((d) => {
        if (regionActual === "extremadura") return d.gasolina95_E5;
        const p = mapaProv.get(d.fecha);
        return regionActual === "badajoz" ? p?.badajoz?.gasolina95_E5 ?? null : p?.caceres?.gasolina95_E5 ?? null;
      });

      const serieGasA = filtrados.map((d) => {
        if (regionActual === "extremadura") return d.gasoleoA;
        const p = mapaProv.get(d.fecha);
        return regionActual === "badajoz" ? p?.badajoz?.gasoleoA ?? null : p?.caceres?.gasoleoA ?? null;
      });

      if (chartEvolucion) chartEvolucion.destroy();

      chartEvolucion = new Chart(canvasEvolucion, {
        type: "line",
        data: {
          labels: etiquetas,
          datasets: [
            {
              label: "Gasóleo A (Diésel)",
              data: serieGasA,
              borderColor: "#b45309",
              backgroundColor: "rgba(180, 83, 9, 0.10)",
              borderWidth: 2.4,
              pointRadius: 0,
              pointHoverRadius: 4,
              tension: 0.25,
              fill: true
            },
            {
              label: "Gasolina 95 E5",
              data: serieG95,
              borderColor: "#0369a1",
              backgroundColor: "rgba(3, 105, 161, 0.10)",
              borderWidth: 2.4,
              pointRadius: 0,
              pointHoverRadius: 4,
              tension: 0.25,
              fill: true
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: {
              position: "top",
              align: "start",
              labels: {
                font: { family: FUENTE_GRAFICO, size: 12, weight: 600 },
                color: "#0f172a",
                boxWidth: 28,
                boxHeight: 10
              }
            },
            tooltip: {
              backgroundColor: "#0f172a",
              titleColor: "#f8fafc",
              bodyColor: "#e2e8f0",
              padding: 12,
              cornerRadius: 8,
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${fmtPrecio(ctx.parsed.y)}`
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: "#334155", font: { family: FUENTE_GRAFICO, size: 11 }, maxTicksLimit: 9 }
            },
            y: {
              grid: { color: "#e2e8f0" },
              ticks: {
                color: "#334155",
                font: { family: FUENTE_GRAFICO, size: 11 },
                callback: (v) => `${Number(v).toFixed(2).replace(".", ",")} €`
              }
            }
          }
        }
      });
    }

    // Controles de filtro del Gráfico 1
    document.querySelectorAll<HTMLButtonElement>("[data-chart-range]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rangoActual = btn.getAttribute("data-chart-range") || "todo";
        document
          .querySelectorAll<HTMLButtonElement>("[data-chart-range]")
          .forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        renderizarEvolucion();
      });
    });

    document.querySelectorAll<HTMLButtonElement>("[data-chart-region]").forEach((btn) => {
      btn.addEventListener("click", () => {
        regionActual = btn.getAttribute("data-chart-region") || "extremadura";
        document
          .querySelectorAll<HTMLButtonElement>("[data-chart-region]")
          .forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        renderizarEvolucion();
      });
    });

    renderizarEvolucion();

    // Gráfico: Barras de Medias Mensuales (2025 - 2026)
    if (canvasMensual) {
      const agrupado = new Map<string, { g: number[]; d: number[] }>();
      rawExt.forEach((r) => {
        const [, mm, yyyy] = r.fecha.split("-");
        const k = `${yyyy}-${mm}`;
        if (!agrupado.has(k)) agrupado.set(k, { g: [], d: [] });
        const item = agrupado.get(k)!;
        if (r.gasolina95_E5) item.g.push(r.gasolina95_E5);
        if (r.gasoleoA) item.d.push(r.gasoleoA);
      });

      const claves = Array.from(agrupado.keys()).sort();
      const labelsMes = claves.map((k) => {
        const [y, m] = k.split("-");
        return `${MESES_CORTOS[Number(m) - 1]} ${y.slice(2)}`;
      });
      const mediasG = claves.map((k) => {
        const arr = agrupado.get(k)!.g;
        return Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3));
      });
      const mediasD = claves.map((k) => {
        const arr = agrupado.get(k)!.d;
        return Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3));
      });

      new Chart(canvasMensual, {
        type: "bar",
        data: {
          labels: labelsMes,
          datasets: [
            {
              label: "Gasolina 95 E5 (Media mensual)",
              data: mediasG,
              backgroundColor: "#0369a1",
              borderRadius: 4,
              maxBarThickness: 16
            },
            {
              label: "Gasóleo A (Media mensual)",
              data: mediasD,
              backgroundColor: "#b45309",
              borderRadius: 4,
              maxBarThickness: 16
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: {
              position: "top",
              align: "start",
              labels: { font: { family: FUENTE_GRAFICO, size: 12, weight: 600 }, color: "#0f172a" }
            },
            tooltip: {
              backgroundColor: "#0f172a",
              callbacks: {
                label: (ctx) => ` ${ctx.dataset.label}: ${fmtPrecio(ctx.parsed.y)}`
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: { color: "#334155", font: { family: FUENTE_GRAFICO, size: 11 } }
            },
            y: {
              min: 1.3,
              grid: { color: "#e2e8f0" },
              ticks: {
                color: "#334155",
                font: { family: FUENTE_GRAFICO, size: 11 },
                callback: (v) => `${Number(v).toFixed(2).replace(".", ",")} €`
              }
            }
          }
        }
      });
    }
  } catch (err) {
    console.error("Error inicializando gráficos históricos:", err);
  }
}

// ============================================================
// 4. CALCULADORA INTERACTIVA DE REPOSTAJE Y AHORRO ANUAL
// ============================================================
function inicializarCalculadoraAhorro() {
  const form = document.getElementById("calculadora-repostaje");
  if (!form) return;

  const inputLitros = document.getElementById("calc-litros") as HTMLInputElement | null;
  const inputKmAnual = document.getElementById("calc-km") as HTMLInputElement | null;
  const inputConsumo = document.getElementById("calc-consumo") as HTMLInputElement | null;
  const selectComb = document.getElementById("calc-combustible") as HTMLSelectElement | null;

  const outCosteMedio = document.getElementById("calc-out-medio");
  const outCosteMin = document.getElementById("calc-out-min");
  const outAhorroDep = document.getElementById("calc-out-ahorro-dep");
  const outAhorroAnual = document.getElementById("calc-out-ahorro-anual");

  const mediaG95 = Number(form.getAttribute("data-media-g95") || 1.738);
  const minG95 = Number(form.getAttribute("data-min-g95") || 1.519);
  const mediaGasA = Number(form.getAttribute("data-media-gasa") || 1.928);
  const minGasA = Number(form.getAttribute("data-min-gasa") || 1.47);

  function recalcular() {
    const litros = Math.max(10, Math.min(120, Number(inputLitros?.value || 50)));
    const kmAnual = Math.max(1000, Math.min(150000, Number(inputKmAnual?.value || 15000)));
    const consumo = Math.max(2, Math.min(25, Number(inputConsumo?.value || 6.2)));
    const tipo = selectComb?.value || "gasoleo";

    const precioMedio = tipo === "gasoleo" ? mediaGasA : mediaG95;
    const precioMin = tipo === "gasoleo" ? minGasA : minG95;

    const costeMedio = litros * precioMedio;
    const costeMin = litros * precioMin;
    const ahorroDeposito = Math.max(0, costeMedio - costeMin);

    const litrosAnuales = (kmAnual / 100) * consumo;
    const ahorroAnual = Math.max(0, litrosAnuales * (precioMedio - precioMin));

    if (outCosteMedio) outCosteMedio.textContent = `${fmtNum(costeMedio, 2)} €`;
    if (outCosteMin) outCosteMin.textContent = `${fmtNum(costeMin, 2)} €`;
    if (outAhorroDep) outAhorroDep.textContent = `${fmtNum(ahorroDeposito, 2)} €`;
    if (outAhorroAnual) outAhorroAnual.textContent = `${fmtNum(ahorroAnual, 0)} €/año`;
  }

  [inputLitros, inputKmAnual, inputConsumo, selectComb].forEach((el) => {
    el?.addEventListener("input", recalcular);
    el?.addEventListener("change", recalcular);
  });

  recalcular();
}

document.addEventListener("DOMContentLoaded", () => {
  const mapaCtrl = inicializarMapaExtremadura();
  inicializarPanelCapitales(mapaCtrl);
  inicializarExploradorPoblaciones();
  inicializarGraficosHistoricos();
  inicializarCalculadoraAhorro();
});
