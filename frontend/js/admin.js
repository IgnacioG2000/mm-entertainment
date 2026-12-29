(() => {
    const API_ORIGIN = (window.MM_CONFIG && window.MM_CONFIG.API_ORIGIN) || "http://127.0.0.1:8080";
    const API_BASE = `${API_ORIGIN}/api/admin`;
    const TOKEN_KEY = "mm_admin_token";

    const dom = {
        loginScreen: document.getElementById("login-screen"),
        cmsScreen: document.getElementById("cms-screen"),
        loginForm: document.getElementById("login-form"),
        adminPass: document.getElementById("admin-pass"),
        btnTogglePass: document.getElementById("btn-toggle-pass"),
        btnLoginSubmit: document.getElementById("btn-login-submit"),
        loginError: document.getElementById("login-error"),
        btnLogout: document.getElementById("btn-logout"),

        kpiTotal: document.getElementById("kpi-total"),
        kpiActivos: document.getElementById("kpi-activos"),
        kpiAgotados: document.getElementById("kpi-agotados"),
        kpiDestacado: document.getElementById("kpi-destacado"),

        showForm: document.getElementById("show-form"),
        btnGuardar: document.querySelector('#show-form button[type="submit"]'),
        formTitulo: document.getElementById("form-titulo"),
        btnCancelar: document.getElementById("btn-cancelar"),
        flyerFile: document.getElementById("flyer-file"),
        uploadStatus: document.getElementById("upload-status"),

        adminSearch: document.getElementById("admin-search"),
        tablaShows: document.getElementById("tabla-shows"),

        passModal: document.getElementById("pass-modal"),
        btnOpenPassModal: document.getElementById("btn-open-pass-modal"),
        btnClosePassModal: document.getElementById("btn-close-pass-modal"),
        changePassForm: document.getElementById("change-pass-form"),
        passChangeMsg: document.getElementById("pass-change-msg"),
    };

    const state = {
        shows: [],
    };

    // ------------------------------------------------------------------
    // Utilidades de red y UI
    // ------------------------------------------------------------------

    function getToken() {
        return sessionStorage.getItem(TOKEN_KEY) || "";
    }

    function escapeHtml(str) {
        return String(str ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function setLoading(button, isLoading, loadingText = "Procesando...") {
        if (!button) return;
        if (isLoading) {
            button.dataset.originalText = button.textContent;
            button.textContent = loadingText;
            button.disabled = true;
            button.style.opacity = "0.7";
        } else {
            button.textContent = button.dataset.originalText || button.textContent;
            button.disabled = false;
            button.style.opacity = "1";
        }
    }

    async function apiRequest(endpoint, { method = "GET", body = null, isFormData = false, skipAuthRedirect = false } = {}) {
        const headers = {};
        const token = getToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        if (body && !isFormData) {
            headers["Content-Type"] = "application/json";
        }

        let res;
        try {
            res = await fetch(`${API_BASE}${endpoint}`, {
                method,
                headers,
                body: body ? (isFormData ? body : JSON.stringify(body)) : null,
            });
        } catch {
            throw new Error("No se pudo conectar con el servidor Flask. Verificá que esté corriendo en el puerto 8080.");
        }

        const data = await res.json().catch(() => ({}));

        if (res.status === 401 && !skipAuthRedirect) {
            cerrarSesion({
                tipo: "advertencia",
                titulo: "Sesión vencida",
                texto: "Tu sesión expiró. Ingresá la clave nuevamente para continuar.",
            });
            const authErr = new Error(data.error || "Sesión expirada");
            authErr.authHandled = true;
            throw authErr;
        }

        if (!res.ok) {
            throw new Error(data.error || `Error del servidor (HTTP ${res.status})`);
        }

        return data;
    }

    // ------------------------------------------------------------------
    // Sesión y login
    // ------------------------------------------------------------------

    function mostrarCMS() {
        dom.loginScreen.classList.add("oculto");
        dom.cmsScreen.classList.remove("oculto");
        cargarShows();
    }

    function cerrarSesion(aviso = null) {
        sessionStorage.removeItem(TOKEN_KEY);
        dom.cmsScreen.classList.add("oculto");
        dom.loginScreen.classList.remove("oculto");
        dom.loginForm.reset();
        dom.adminPass.type = "password";
        dom.btnTogglePass.textContent = "Mostrar";
        dom.adminPass.focus();

        if (aviso) {
            if (aviso.tipo === "advertencia") {
                SwalUtils.advertencia(aviso.titulo, aviso.texto);
            } else {
                SwalUtils.info(aviso.titulo, aviso.texto);
            }
        }
    }

    async function confirmarCierreSesion() {
        const confirmado = await SwalUtils.confirmar({
            titulo: "¿Cerrar sesión de administrador?",
            texto: "Vas a salir del panel de MM Entertainment y tendrás que volver a ingresar la clave.",
            confirmarTexto: "Sí, cerrar sesión",
            cancelarTexto: "Seguir en el panel",
            peligroso: true,
        });
        if (!confirmado) return;

        cerrarSesion({
            tipo: "info",
            titulo: "Sesión cerrada",
            texto: "Saliste del panel de administración correctamente.",
        });
    }

    async function manejarLogin(e) {
        e.preventDefault();
        dom.loginError.textContent = "";
        setLoading(dom.btnLoginSubmit, true, "Verificando...");

        try {
            const data = await apiRequest("/login", {
                method: "POST",
                body: { password: dom.adminPass.value },
                skipAuthRedirect: true,
            });
            sessionStorage.setItem(TOKEN_KEY, data.token);
            mostrarCMS();
            SwalUtils.exito("¡Bienvenido!", "Ingresaste correctamente al panel de administración.");
        } catch (err) {
            dom.loginError.textContent = err.message;
            dom.adminPass.select();
        } finally {
            setLoading(dom.btnLoginSubmit, false);
        }
    }

    async function manejarCambioClave(e) {
        e.preventDefault();
        dom.passChangeMsg.textContent = "";

        const actual = document.getElementById("pass-actual").value;
        const nueva = document.getElementById("pass-nueva").value;
        const confirmacion = document.getElementById("pass-confirm").value;

        if (nueva !== confirmacion) {
            dom.passChangeMsg.textContent = "La nueva clave y la confirmación no coinciden.";
            return;
        }

        try {
            await apiRequest("/change-password", {
                method: "POST",
                body: { actual, nueva },
            });
            dom.changePassForm.reset();
            dom.passModal.classList.add("oculto");
            SwalUtils.exito("Clave actualizada", "Ya podés usar tu nueva contraseña en el próximo ingreso.");
        } catch (err) {
            if (!err.authHandled) {
                dom.passChangeMsg.textContent = err.message;
            }
        }
    }

    // ------------------------------------------------------------------
    // Gestión de shows (CRUD)
    // ------------------------------------------------------------------

    async function cargarShows() {
        try {
            state.shows = await apiRequest("/shows");
            actualizarKPIs(state.shows);
            renderizarTabla(filtrarTabla());
        } catch (err) {
            if (!err.authHandled) {
                SwalUtils.error("Error al cargar shows", err.message);
            }
        }
    }

    function actualizarKPIs(shows) {
        const activos = shows.filter((s) => s.activo).length;
        const agotados = shows.filter((s) => s.agotado).length;
        const dest = shows.find((s) => s.destacado);

        dom.kpiTotal.textContent = shows.length;
        dom.kpiActivos.textContent = activos;
        dom.kpiAgotados.textContent = agotados;
        dom.kpiDestacado.textContent = dest ? dest.titulo : "Ninguno";
    }

    function filtrarTabla() {
        const q = dom.adminSearch.value.trim().toLowerCase();
        if (!q) return state.shows;
        return state.shows.filter((s) =>
            `${s.titulo} ${s.ciudad} ${s.teatro} ${s.ticketera} ${s.fecha}`.toLowerCase().includes(q)
        );
    }

    function renderizarTabla(shows) {
        dom.tablaShows.innerHTML = "";

        if (!shows.length) {
            dom.tablaShows.innerHTML = '<tr><td colspan="6">No hay funciones cargadas.</td></tr>';
            return;
        }

        const fragment = document.createDocumentFragment();

        shows.forEach((s) => {
            const tr = document.createElement("tr");
            const estadoBadge = !s.activo
                ? '<span class="badge badge-off">Oculto</span>'
                : s.agotado
                ? '<span class="badge badge-sold">Agotado</span>'
                : '<span class="badge badge-ok">A la venta</span>';

            const marcaDest = s.destacado ? " ★" : "";

            tr.innerHTML = `
                <td>${escapeHtml(s.fecha)} · ${escapeHtml(s.hora)}</td>
                <td><strong>${escapeHtml(s.titulo)}${marcaDest}</strong></td>
                <td>${escapeHtml(s.teatro)} (${escapeHtml(s.ciudad)})</td>
                <td>${escapeHtml(s.ticketera)}</td>
                <td>${estadoBadge}</td>
                <td class="acciones-cell">
                    <button type="button" class="btn-outline btn-xs" data-action="editar" data-id="${s.id}">Editar</button>
                    <button type="button" class="btn-outline btn-xs" data-action="duplicar" data-id="${s.id}">Duplicar</button>
                    <button type="button" class="btn-outline btn-xs" data-action="agotar" data-id="${s.id}">${s.agotado ? "Habilitar" : "Agotar"}</button>
                    <button type="button" class="btn-outline btn-xs btn-danger" data-action="borrar" data-id="${s.id}">Borrar</button>
                </td>
            `;
            fragment.appendChild(tr);
        });

        dom.tablaShows.appendChild(fragment);
    }

    function leerFormulario() {
        return {
            titulo: document.getElementById("titulo").value.trim(),
            subtitulo: document.getElementById("subtitulo").value.trim(),
            categoria: document.getElementById("categoria").value,
            region: document.getElementById("region").value,
            ciudad: document.getElementById("ciudad").value.trim(),
            teatro: document.getElementById("teatro").value.trim(),
            fecha: document.getElementById("fecha").value,
            fecha_texto: document.getElementById("fecha_texto").value.trim(),
            hora: document.getElementById("hora").value,
            ticketera: document.getElementById("ticketera").value.trim(),
            link_compra: document.getElementById("link_compra").value.trim(),
            imagen_url: document.getElementById("imagen_url").value.trim(),
            destacado: document.getElementById("destacado").checked,
            agotado: document.getElementById("agotado").checked,
            activo: document.getElementById("activo").checked,
        };
    }

    function llenarFormulario(show, esDuplicado = false) {
        document.getElementById("show-id").value = esDuplicado ? "" : show.id;
        document.getElementById("titulo").value = show.titulo;
        document.getElementById("subtitulo").value = show.subtitulo || "";
        document.getElementById("categoria").value = show.categoria;
        document.getElementById("region").value = show.region;
        document.getElementById("ciudad").value = show.ciudad;
        document.getElementById("teatro").value = show.teatro;
        document.getElementById("fecha").value = show.fecha;
        document.getElementById("fecha_texto").value = show.fecha_texto || "";
        document.getElementById("hora").value = show.hora;
        document.getElementById("ticketera").value = show.ticketera;
        document.getElementById("link_compra").value = show.link_compra;
        document.getElementById("imagen_url").value = show.imagen_url || "";
        document.getElementById("destacado").checked = esDuplicado ? false : show.destacado;
        document.getElementById("agotado").checked = esDuplicado ? false : show.agotado;
        document.getElementById("activo").checked = show.activo;

        dom.formTitulo.textContent = esDuplicado
            ? `Duplicando "${show.titulo}" — cambiá ciudad/fecha y guardá`
            : `Editando función #${show.id}`;
        dom.btnCancelar.classList.remove("oculto");
        window.scrollTo({ top: 0, behavior: "smooth" });

        if (esDuplicado) {
            SwalUtils.info(
                "Datos duplicados",
                `Se copiaron los datos de "${show.titulo}" al formulario. Cambiá la ciudad o fecha y tocá "Guardar función".`
            );
        }
    }

    async function confirmarYEditarShow(show) {
        const confirmado = await SwalUtils.confirmar({
            titulo: "¿Querés editar esta obra?",
            texto: `Se cargarán los datos de "${show.titulo}" (${show.teatro} · ${show.fecha}) en el formulario para modificarlos.`,
            confirmarTexto: "Sí, editar obra",
            cancelarTexto: "Cancelar",
        });
        if (!confirmado) return;

        llenarFormulario(show, false);
    }

    function limpiarFormulario() {
        dom.showForm.reset();
        document.getElementById("show-id").value = "";
        document.getElementById("hora").value = "21:00";
        document.getElementById("activo").checked = true;
        dom.uploadStatus.textContent = "";
        dom.formTitulo.textContent = "Cargar nueva función";
        dom.btnCancelar.classList.add("oculto");
    }

    async function guardarShow(e) {
        e.preventDefault();
        const id = document.getElementById("show-id").value;
        const esEdicion = Boolean(id);
        const payload = leerFormulario();

        // Advertencia antes de sobrescribir una obra existente en MySQL
        if (esEdicion) {
            const confirmado = await SwalUtils.confirmar({
                titulo: "¿Guardar cambios en esta obra?",
                texto: `Se actualizarán los datos publicados de "${payload.titulo}" (${payload.teatro} · ${payload.fecha}).`,
                confirmarTexto: "Sí, guardar cambios",
                cancelarTexto: "Seguir editando",
            });
            if (!confirmado) return;
        }

        setLoading(dom.btnGuardar, true, esEdicion ? "Actualizando..." : "Guardando...");

        try {
            await apiRequest(esEdicion ? `/shows/${id}` : "/shows", {
                method: esEdicion ? "PUT" : "POST",
                body: payload,
            });

            limpiarFormulario();
            await cargarShows();

            const resumen = {
                titulo: escapeHtml(payload.titulo),
                teatro: escapeHtml(payload.teatro),
                ciudad: escapeHtml(payload.ciudad),
                fecha: escapeHtml(payload.fecha),
                hora: escapeHtml(payload.hora),
            };

            const modalRes = esEdicion
                ? await SwalUtils.exitoShowActualizado(resumen)
                : await SwalUtils.exitoShowCreado(resumen);

            if (modalRes.isDenied) {
                window.open("index.html", "_blank", "noopener,noreferrer");
            }
        } catch (err) {
            if (!err.authHandled) {
                SwalUtils.error("No se pudo guardar la función", err.message);
            }
        } finally {
            setLoading(dom.btnGuardar, false);
        }
    }

    async function toggleAgotado(show) {
        try {
            await apiRequest(`/shows/${show.id}/agotado`, { method: "PATCH" });
            await cargarShows();
            SwalUtils.exito(
                "Estado actualizado",
                show.agotado
                    ? `"${show.titulo}" volvió a quedar habilitado a la venta.`
                    : `"${show.titulo}" quedó marcado como AGOTADO.`
            );
        } catch (err) {
            if (!err.authHandled) {
                SwalUtils.error("Error al actualizar estado", err.message);
            }
        }
    }

    async function borrarShow(show) {
        const confirmado = await SwalUtils.confirmar({
            titulo: "¿Eliminar esta función?",
            texto: `${show.titulo} — ${show.teatro} (${show.fecha}). Esta acción no se puede deshacer.`,
            confirmarTexto: "Sí, eliminar",
            peligroso: true,
        });
        if (!confirmado) return;

        try {
            await apiRequest(`/shows/${show.id}`, { method: "DELETE" });
            await cargarShows();
            SwalUtils.exito("Función eliminada", `"${show.titulo}" se eliminó correctamente.`);
        } catch (err) {
            if (!err.authHandled) {
                SwalUtils.error("No se pudo eliminar", err.message);
            }
        }
    }

    async function subirFlyer() {
        const file = dom.flyerFile.files[0];
        if (!file) return;
        dom.uploadStatus.textContent = "Subiendo flyer...";

        const formData = new FormData();
        formData.append("file", file);

        try {
            const data = await apiRequest("/upload", {
                method: "POST",
                body: formData,
                isFormData: true,
            });
            document.getElementById("imagen_url").value = data.url;
            dom.uploadStatus.textContent = "Flyer subido correctamente.";
            SwalUtils.exito("Flyer subido", "La imagen se cargó correctamente y ya está lista para guardar.");
        } catch (err) {
            dom.uploadStatus.textContent = "";
            if (!err.authHandled) {
                SwalUtils.error("Error al subir el flyer", err.message);
            }
        }
    }

    function manejarAccionTabla(e) {
        const btn = e.target.closest("button[data-action]");
        if (!btn) return;

        const id = Number(btn.dataset.id);
        const show = state.shows.find((item) => item.id === id);
        if (!show) return;

        const action = btn.dataset.action;
        if (action === "editar") confirmarYEditarShow(show);
        else if (action === "duplicar") llenarFormulario(show, true);
        else if (action === "agotar") toggleAgotado(show);
        else if (action === "borrar") borrarShow(show);
    }

    // ------------------------------------------------------------------
    // Inicialización
    // ------------------------------------------------------------------

    document.addEventListener("DOMContentLoaded", async () => {
        if (getToken()) {
            try {
                await apiRequest("/verify", { skipAuthRedirect: true });
                mostrarCMS();
            } catch {
                cerrarSesion();
            }
        }

        dom.btnTogglePass.addEventListener("click", () => {
            const visible = dom.adminPass.type === "text";
            dom.adminPass.type = visible ? "password" : "text";
            dom.btnTogglePass.textContent = visible ? "Mostrar" : "Ocultar";
        });

        dom.loginForm.addEventListener("submit", manejarLogin);
        dom.btnLogout.addEventListener("click", confirmarCierreSesion);
        dom.btnCancelar.addEventListener("click", limpiarFormulario);
        dom.showForm.addEventListener("submit", guardarShow);
        dom.adminSearch.addEventListener("input", () => renderizarTabla(filtrarTabla()));
        dom.flyerFile.addEventListener("change", subirFlyer);
        dom.tablaShows.addEventListener("click", manejarAccionTabla);

        dom.btnOpenPassModal.addEventListener("click", () => {
            dom.changePassForm.reset();
            dom.passChangeMsg.textContent = "";
            dom.passModal.classList.remove("oculto");
        });

        dom.btnClosePassModal.addEventListener("click", () => {
            dom.passModal.classList.add("oculto");
        });

        dom.changePassForm.addEventListener("submit", manejarCambioClave);
    });
})();