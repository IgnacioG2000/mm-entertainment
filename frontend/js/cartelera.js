const API_ORIGIN = (window.MM_CONFIG && window.MM_CONFIG.API_ORIGIN) || "http://127.0.0.1:8080";
const API_URL = `${API_ORIGIN}/api/shows`;
const MESES = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const DIAS = ["DOM", "LUN", "MAR", "MIÉ", "JUE", "VIE", "SÁB"];

let todosLosShows = [];
let filtroActual = "all";
let filtroTitulo = "";

const gridEl = document.getElementById("tickets-grid");
const prodGridEl = document.getElementById("producciones-grid");
const buscadorEl = document.getElementById("buscador");
const activeFilterBar = document.getElementById("active-filter-bar");
const activeFilterText = document.getElementById("active-filter-text");

document.addEventListener("DOMContentLoaded", () => {
    cargarCartelera();

    document.getElementById("filter-pills").addEventListener("click", (e) => {
        const btn = e.target.closest(".pill");
        if (!btn) return;
        document.querySelectorAll(".pill").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        filtroActual = btn.dataset.filter;
        aplicarFiltros();
    });

    buscadorEl.addEventListener("input", aplicarFiltros);

    document.getElementById("btn-limpiar-filtro").addEventListener("click", () => {
        filtroTitulo = "";
        actualizarBarraFiltro();
        aplicarFiltros();
    });
});

async function cargarCartelera() {
    try {
        const res = await fetch(API_URL);
        if (!res.ok) throw new Error("Error de servidor");
        todosLosShows = await res.json();
        renderizarMarquesina(todosLosShows);
        renderizarProducciones(todosLosShows);
        aplicarFiltros();
    } catch (err) {
        console.error(err);
        gridEl.innerHTML = '<p class="estado-msg">No se pudo conectar con la cartelera. Verificá que el backend Flask esté corriendo.</p>';
    }
}

function parseFecha(fechaISO) {
    const [y, m, d] = fechaISO.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return {
        dow: DIAS[dt.getDay()],
        dia: String(d),
        mes: MESES[m - 1] || "",
    };
}

function renderizarMarquesina(shows) {
    if (!shows.length) return;
    const destacado = shows.find((s) => s.destacado) || shows[0];
    const f = parseFecha(destacado.fecha);

    document.getElementById("marquee-titulo").textContent = destacado.titulo;
    document.getElementById("marquee-desc").textContent =
        destacado.subtitulo || `${destacado.teatro}, ${destacado.ciudad}.`;
    const diaLabel = destacado.fecha_texto || f.dia;
    document.getElementById("marquee-meta").textContent =
        `${destacado.teatro} · ${diaLabel} de ${f.mes} · ${destacado.hora} hs`;

    const link = document.getElementById("marquee-link");
    link.href = destacado.link_compra;
    link.textContent = `Entradas en ${destacado.ticketera}`;

    document.getElementById("marquee-filtrar").onclick = () => {
        filtroTitulo = destacado.titulo;
        actualizarBarraFiltro();
        aplicarFiltros();
        document.getElementById("cartelera").scrollIntoView({ behavior: "smooth" });
    };
}

function renderizarProducciones(shows) {
    const mapa = new Map();
    shows.forEach((s) => {
        if (!mapa.has(s.titulo)) {
            mapa.set(s.titulo, { ...s, cantidad: 1 });
        } else {
            mapa.get(s.titulo).cantidad += 1;
        }
    });

    prodGridEl.innerHTML = "";
    [...mapa.values()].slice(0, 4).forEach((prod) => {
        const card = document.createElement("article");
        card.className = "prod-card";
        card.innerHTML = `
            <img class="prod-poster" src="${escapeAttr(prod.imagen_url || "https://placehold.co/600x600/221a2d/eab949?text=MM")}" alt="${escapeAttr(prod.titulo)}">
            <div class="prod-info">
                <span class="prod-tag">${escapeHtml(prod.categoria)}</span>
                <h3>${escapeHtml(prod.titulo)}</h3>
                <p class="prod-count">${prod.cantidad} ${prod.cantidad === 1 ? "función programada" : "funciones programadas"}</p>
            </div>
        `;
        card.addEventListener("click", () => {
            filtroTitulo = prod.titulo;
            actualizarBarraFiltro();
            aplicarFiltros();
            document.getElementById("cartelera").scrollIntoView({ behavior: "smooth" });
        });
        prodGridEl.appendChild(card);
    });
}

function actualizarBarraFiltro() {
    if (filtroTitulo) {
        activeFilterBar.classList.remove("oculto");
        activeFilterText.textContent = `Mostrando fechas de: ${filtroTitulo}`;
    } else {
        activeFilterBar.classList.add("oculto");
    }
}

function aplicarFiltros() {
    const q = buscadorEl.value.trim().toLowerCase();

    const filtrados = todosLosShows.filter((s) => {
        if (filtroTitulo && s.titulo !== filtroTitulo) return false;
        if (filtroActual.startsWith("cat:")) {
            if (s.categoria !== filtroActual.slice(4)) return false;
        } else if (filtroActual.startsWith("reg:")) {
            if (s.region !== filtroActual.slice(4)) return false;
        }
        if (q) {
            const texto = `${s.titulo} ${s.ciudad} ${s.teatro} ${s.ticketera}`.toLowerCase();
            if (!texto.includes(q)) return false;
        }
        return true;
    });

    renderizarTickets(filtrados);
}

function renderizarTickets(shows) {
    gridEl.innerHTML = "";
    if (!shows.length) {
        gridEl.innerHTML = '<p class="estado-msg">No hay funciones que coincidan con ese filtro.</p>';
        return;
    }

    shows.forEach((s) => {
        const f = parseFecha(s.fecha);
        const diaVisible = s.fecha_texto || f.dia;
        const botonHTML = s.agotado
            ? '<span class="btn-ticket-soldout">Agotado</span>'
            : `<a class="btn-ticket" href="${escapeAttr(s.link_compra)}" target="_blank" rel="noopener noreferrer">Entradas</a>`;

        const card = document.createElement("article");
        card.className = "ticket-card";
        card.innerHTML = `
            <div class="ticket-stub">
                <span class="stub-dow">${f.dow}</span>
                <span class="stub-day">${escapeHtml(diaVisible)}</span>
                <span class="stub-mon">${f.mes}</span>
            </div>
            <div class="ticket-body">
                <div>
                    <p class="ticket-cat">${escapeHtml(s.categoria)} · ${escapeHtml(s.region)} · ${escapeHtml(s.hora)} HS</p>
                    <h3 class="ticket-title">${escapeHtml(s.titulo)}</h3>
                    <p class="ticket-venue">${escapeHtml(s.teatro)} · ${escapeHtml(s.ciudad)}</p>
                </div>
                <div class="ticket-footer">
                    <span class="ticket-vendor">Venta: ${escapeHtml(s.ticketera)}</span>
                    ${botonHTML}
                </div>
            </div>
        `;
        gridEl.appendChild(card);
    });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
    return escapeHtml(str).replace(/'/g, "&#39;");
}
