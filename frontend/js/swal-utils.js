/**
 * Wrapper reutilizable sobre SweetAlert2 con la identidad visual de MM Entertainment.
 * Todos los mensajes se muestran como modales centrados en pantalla.
 */
window.SwalUtils = (() => {
    const BASE_THEME = {
        background: "#1a1423",
        color: "#f5f2eb",
        confirmButtonColor: "#eab949",
        cancelButtonColor: "#3a2e4d",
        buttonsStyling: true,
    };

    return {
        /**
         * Modal centrado al crear un show nuevo, con acceso directo a la cartelera.
         */
        exitoShowCreado({ titulo, teatro, ciudad, fecha, hora }) {
            return Swal.fire({
                ...BASE_THEME,
                icon: "success",
                iconColor: "#eab949",
                title: "¡Show creado!",
                html: `
                    <p style="margin-bottom:8px;font-size:0.95rem;">
                        <strong>${titulo}</strong> ya quedó publicado en la cartelera.
                    </p>
                    <p style="color:#a89fb5;font-size:0.85rem;">
                        ${teatro} (${ciudad}) · ${fecha} · ${hora} hs
                    </p>
                `,
                confirmButtonText: "Seguir cargando",
                showDenyButton: true,
                denyButtonText: "Ver cartelera ↗",
                denyButtonColor: "#8f2231",
            });
        },

        /**
         * Modal centrado al guardar cambios de un show existente.
         */
        exitoShowActualizado({ titulo, teatro, ciudad, fecha, hora }) {
            return Swal.fire({
                ...BASE_THEME,
                icon: "success",
                iconColor: "#eab949",
                title: "¡Obra actualizada!",
                html: `
                    <p style="margin-bottom:8px;font-size:0.95rem;">
                        Se guardaron los cambios de <strong>${titulo}</strong>.
                    </p>
                    <p style="color:#a89fb5;font-size:0.85rem;">
                        ${teatro} (${ciudad}) · ${fecha} · ${hora} hs
                    </p>
                `,
                confirmButtonText: "Aceptar",
                showDenyButton: true,
                denyButtonText: "Ver cartelera ↗",
                denyButtonColor: "#8f2231",
            });
        },

        /**
         * Modal centrado genérico de éxito.
         */
        exito(titulo, texto = "") {
            return Swal.fire({
                ...BASE_THEME,
                icon: "success",
                iconColor: "#eab949",
                title: titulo,
                text: texto,
                confirmButtonText: "Aceptar",
            });
        },

        /**
         * Modal centrado informativo.
         */
        info(titulo, texto = "") {
            return Swal.fire({
                ...BASE_THEME,
                icon: "info",
                iconColor: "#eab949",
                title: titulo,
                text: texto,
                confirmButtonText: "Aceptar",
            });
        },

        /**
         * Modal centrado de advertencia (solo aviso, sin cancelar).
         */
        advertencia(titulo, texto = "") {
            return Swal.fire({
                ...BASE_THEME,
                icon: "warning",
                iconColor: "#eab949",
                title: titulo,
                text: texto,
                confirmButtonText: "Entendido",
            });
        },

        /**
         * Modal centrado de error.
         */
        error(titulo, texto = "Ocurrió un error inesperado.") {
            return Swal.fire({
                ...BASE_THEME,
                icon: "error",
                iconColor: "#f87171",
                title: titulo,
                text: texto,
                confirmButtonText: "Entendido",
            });
        },

        /**
         * Modal centrado de advertencia con confirmación (Aceptar / Cancelar).
         * Devuelve true si el usuario confirma, false si cancela.
         */
        async confirmar({
            titulo = "¿Estás seguro?",
            texto = "",
            confirmarTexto = "Sí, confirmar",
            cancelarTexto = "Cancelar",
            peligroso = false,
        } = {}) {
            const res = await Swal.fire({
                ...BASE_THEME,
                icon: "warning",
                iconColor: "#eab949",
                title: titulo,
                text: texto,
                showCancelButton: true,
                confirmButtonText: confirmarTexto,
                cancelButtonText: cancelarTexto,
                confirmButtonColor: peligroso ? "#b91c1c" : "#eab949",
                reverseButtons: true,
            });
            return res.isConfirmed;
        },
    };
})();
