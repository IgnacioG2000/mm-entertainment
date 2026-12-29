import hashlib
import hmac
import os
import time
from datetime import date, timedelta
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
# Para encriptar contraseñas con salt
from werkzeug.security import check_password_hash, generate_password_hash
from werkzeug.utils import secure_filename

from db import get_db_connection

load_dotenv()

app = Flask(__name__)

raw_origins = os.getenv("CORS_ORIGINS", "*").strip()
cors_origins = "*" if raw_origins == "*" else [o.strip() for o in raw_origins.split(",") if o.strip()]
CORS(app, resources={r"/api/*": {"origins": cors_origins}})

DEFAULT_ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "mm_admin_2026")
SECRET_KEY = os.getenv("SECRET_KEY", "mm_secret_dev_key_cambiar")
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "webp"}

# Control simple contra fuerza bruta en login (en memoria por IP)
MAX_INTENTOS_LOGIN = 3
BLOQUEO_SEGUNDOS = 120
_intentos_login = {}

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024  # 5 MB máximo por flyer


# ------------------------------------------------------------------
# Gestión segura de contraseña admin (hasheada en MySQL) y tokens
# ------------------------------------------------------------------

def asegurar_clave_admin():
    """Garantiza que exista la tabla admin_config y un hash inicial de contraseña."""
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS admin_config (
                clave VARCHAR(60) PRIMARY KEY,
                valor VARCHAR(255) NOT NULL,
                actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
            ) ENGINE=InnoDB
            """
        )
        cursor.execute("SELECT valor FROM admin_config WHERE clave = 'admin_password_hash'")
        row = cursor.fetchone()
        if not row:
            pwd_hash = generate_password_hash(DEFAULT_ADMIN_PASSWORD)
            cursor.execute(
                "INSERT INTO admin_config (clave, valor) VALUES ('admin_password_hash', %s)",
                (pwd_hash,),
            )
            conn.commit()
            return pwd_hash
        return row["valor"]
    finally:
        cursor.close()
        conn.close()


def actualizar_clave_admin(nueva_clave):
    pwd_hash = generate_password_hash(nueva_clave)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            INSERT INTO admin_config (clave, valor)
            VALUES ('admin_password_hash', %s)
            ON DUPLICATE KEY UPDATE valor = VALUES(valor)
            """,
            (pwd_hash,),
        )
        conn.commit()
    finally:
        cursor.close()
        conn.close()


def generar_token():
    expira = int(time.time()) + 12 * 3600
    payload = f"admin:{expira}"
    firma = hmac.new(
        SECRET_KEY.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"{payload}:{firma}"


def verificar_token(token):
    if not token:
        return False
    partes = token.split(":")
    if len(partes) != 3:
        return False
    usuario, expira_str, firma_recibida = partes
    if usuario != "admin":
        return False
    try:
        if int(expira_str) < int(time.time()):
            return False
    except ValueError:
        return False

    payload = f"{usuario}:{expira_str}"
    firma_esperada = hmac.new(
        SECRET_KEY.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(firma_recibida, firma_esperada)


def requiere_admin(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth = request.headers.get("Authorization", "")
        token = auth.replace("Bearer ", "").strip() if auth.startswith("Bearer ") else ""
        if not verificar_token(token):
            return jsonify({"error": "Sesión vencida o no autorizada. Ingresá la clave nuevamente."}), 401
        return fn(*args, **kwargs)
    return wrapper


def archivo_permitido(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS


def serializar_show(row):
    fecha = row["fecha"]
    fecha_str = fecha.strftime("%Y-%m-%d") if isinstance(fecha, date) else str(fecha)

    hora = row["hora"]
    if isinstance(hora, timedelta):
        total_seg = int(hora.total_seconds())
        hs = total_seg // 3600
        mins = (total_seg % 3600) // 60
        hora_str = f"{hs:02d}:{mins:02d}"
    else:
        hora_str = str(hora)[:5]

    return {
        "id": row["id"],
        "titulo": row["titulo"],
        "subtitulo": row.get("subtitulo") or "",
        "categoria": row["categoria"],
        "region": row["region"],
        "ciudad": row["ciudad"],
        "teatro": row["teatro"],
        "fecha": fecha_str,
        "fecha_texto": row.get("fecha_texto") or "",
        "hora": hora_str,
        "ticketera": row["ticketera"],
        "link_compra": row["link_compra"],
        "imagen_url": row.get("imagen_url") or "",
        "destacado": bool(row["destacado"]),
        "agotado": bool(row["agotado"]),
        "activo": bool(row["activo"]),
    }


# ------------------------------------------------------------------
# Rutas públicas
# ------------------------------------------------------------------

@app.route("/api/health", methods=["GET"])
def health_check():
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("SELECT 1")
        cursor.fetchone()
        return jsonify({"status": "ok", "db": "connected"}), 200
    except Exception as e:
        return jsonify({"status": "error", "detalle": str(e)}), 500
    finally:
        if cursor:
            cursor.close()
        if conn:
            conn.close()


@app.route("/uploads/<path:filename>", methods=["GET"])
def servir_upload(filename):
    return send_from_directory(UPLOAD_FOLDER, filename)


@app.route("/api/shows", methods=["GET"])
def listar_shows_publicos():
    categoria = request.args.get("categoria", "").strip()
    region = request.args.get("region", "").strip()
    q = request.args.get("q", "").strip()
    incluir_pasados = request.args.get("incluir_pasados", "0") == "1"

    condiciones = ["activo = 1"]
    params = []

    if not incluir_pasados:
        condiciones.append("fecha >= CURDATE()")
    if categoria:
        condiciones.append("categoria = %s")
        params.append(categoria)
    if region:
        condiciones.append("region = %s")
        params.append(region)
    if q:
        like = f"%{q}%"
        condiciones.append("(titulo LIKE %s OR ciudad LIKE %s OR teatro LIKE %s OR ticketera LIKE %s)")
        params.extend([like, like, like, like])

    where_sql = " AND ".join(condiciones)
    query = f"""
        SELECT id, titulo, subtitulo, categoria, region, ciudad, teatro,
               fecha, fecha_texto, hora, ticketera, link_compra, imagen_url,
               destacado, agotado, activo
        FROM shows
        WHERE {where_sql}
        ORDER BY fecha ASC, hora ASC
    """

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(query, params)
        rows = cursor.fetchall()
        return jsonify([serializar_show(r) for r in rows]), 200
    finally:
        cursor.close()
        conn.close()


# ------------------------------------------------------------------
# Autenticación y Mini CMS (Protegido con clave)
# ------------------------------------------------------------------

@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    ip = request.remote_addr or "local"
    ahora = time.time()
    estado = _intentos_login.get(ip, {"fallos": 0, "bloqueado_hasta": 0})

    if estado["bloqueado_hasta"] > ahora:
        restantes = int(estado["bloqueado_hasta"] - ahora) + 1
        return jsonify({
            "error": f"Demasiados intentos fallidos. Probá de nuevo en {restantes} segundos."
        }), 429

    data = request.get_json(silent=True) or {}
    password = str(data.get("password", ""))
    pwd_hash = asegurar_clave_admin()

    if check_password_hash(pwd_hash, password):
        _intentos_login.pop(ip, None)
        return jsonify({"token": generar_token()}), 200

    estado["fallos"] += 1
    if estado["fallos"] >= MAX_INTENTOS_LOGIN:
        estado["bloqueado_hasta"] = ahora + BLOQUEO_SEGUNDOS
        estado["fallos"] = 0
        _intentos_login[ip] = estado
        return jsonify({
            "error": f"Clave incorrecta. Acceso bloqueado por {BLOQUEO_SEGUNDOS} segundos."
        }), 429

    _intentos_login[ip] = estado
    quedan = MAX_INTENTOS_LOGIN - estado["fallos"]
    return jsonify({
        "error": f"Clave incorrecta. Te quedan {quedan} intentos."
    }), 401


@app.route("/api/admin/verify", methods=["GET"])
@requiere_admin
def verificar_sesion():
    return jsonify({"ok": True}), 200


@app.route("/api/admin/change-password", methods=["POST"])
@requiere_admin
def cambiar_clave():
    data = request.get_json(silent=True) or {}
    actual = str(data.get("actual", ""))
    nueva = str(data.get("nueva", "")).strip()

    if len(nueva) < 6:
        return jsonify({"error": "La nueva clave debe tener al menos 6 caracteres."}), 400

    pwd_hash = asegurar_clave_admin()
    if not check_password_hash(pwd_hash, actual):
        return jsonify({"error": "La clave actual no coincide."}), 400

    actualizar_clave_admin(nueva)
    return jsonify({"mensaje": "Clave actualizada correctamente."}), 200


@app.route("/api/admin/shows", methods=["GET"])
@requiere_admin
def listar_shows_admin():
    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)
    try:
        cursor.execute(
            """
            SELECT id, titulo, subtitulo, categoria, region, ciudad, teatro,
                   fecha, fecha_texto, hora, ticketera, link_compra, imagen_url,
                   destacado, agotado, activo
            FROM shows
            ORDER BY fecha ASC, hora ASC
            """
        )
        rows = cursor.fetchall()
        return jsonify([serializar_show(r) for r in rows]), 200
    finally:
        cursor.close()
        conn.close()


@app.route("/api/admin/shows", methods=["POST"])
@requiere_admin
def crear_show():
    data = request.get_json(silent=True) or {}
    obligatorios = ["titulo", "ciudad", "teatro", "fecha", "hora", "link_compra"]
    for campo in obligatorios:
        if not str(data.get(campo, "")).strip():
            return jsonify({"error": f"El campo '{campo}' es obligatorio."}), 400

    destacado = 1 if data.get("destacado") else 0
    region = data.get("region", "Interior")
    if region not in ("Buenos Aires", "Interior"):
        region = "Interior"

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        if destacado == 1:
            cursor.execute("UPDATE shows SET destacado = 0")

        cursor.execute(
            """
            INSERT INTO shows
                (titulo, subtitulo, categoria, region, ciudad, teatro, fecha, fecha_texto,
                 hora, ticketera, link_compra, imagen_url, destacado, agotado, activo)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                data["titulo"].strip(),
                str(data.get("subtitulo", "")).strip(),
                str(data.get("categoria", "Teatro")).strip() or "Teatro",
                region,
                data["ciudad"].strip(),
                data["teatro"].strip(),
                data["fecha"],
                str(data.get("fecha_texto", "")).strip(),
                data["hora"],
                str(data.get("ticketera", "EntradaWeb")).strip() or "EntradaWeb",
                data["link_compra"].strip(),
                str(data.get("imagen_url", "")).strip(),
                destacado,
                1 if data.get("agotado") else 0,
                1 if data.get("activo", True) else 0,
            ),
        )
        conn.commit()
        return jsonify({"id": cursor.lastrowid, "mensaje": "Show creado correctamente"}), 201
    finally:
        cursor.close()
        conn.close()


@app.route("/api/admin/shows/<int:show_id>", methods=["PUT"])
@requiere_admin
def editar_show(show_id):
    data = request.get_json(silent=True) or {}
    obligatorios = ["titulo", "ciudad", "teatro", "fecha", "hora", "link_compra"]
    for campo in obligatorios:
        if not str(data.get(campo, "")).strip():
            return jsonify({"error": f"El campo '{campo}' es obligatorio."}), 400

    destacado = 1 if data.get("destacado") else 0
    region = data.get("region", "Interior")
    if region not in ("Buenos Aires", "Interior"):
        region = "Interior"

    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        if destacado == 1:
            cursor.execute("UPDATE shows SET destacado = 0 WHERE id != %s", (show_id,))

        cursor.execute(
            """
            UPDATE shows
            SET titulo = %s,
                subtitulo = %s,
                categoria = %s,
                region = %s,
                ciudad = %s,
                teatro = %s,
                fecha = %s,
                fecha_texto = %s,
                hora = %s,
                ticketera = %s,
                link_compra = %s,
                imagen_url = %s,
                destacado = %s,
                agotado = %s,
                activo = %s
            WHERE id = %s
            """,
            (
                data["titulo"].strip(),
                str(data.get("subtitulo", "")).strip(),
                str(data.get("categoria", "Teatro")).strip() or "Teatro",
                region,
                data["ciudad"].strip(),
                data["teatro"].strip(),
                data["fecha"],
                str(data.get("fecha_texto", "")).strip(),
                data["hora"],
                str(data.get("ticketera", "EntradaWeb")).strip() or "EntradaWeb",
                data["link_compra"].strip(),
                str(data.get("imagen_url", "")).strip(),
                destacado,
                1 if data.get("agotado") else 0,
                1 if data.get("activo", True) else 0,
                show_id,
            ),
        )
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Show no encontrado"}), 404
        return jsonify({"mensaje": "Show actualizado"}), 200
    finally:
        cursor.close()
        conn.close()


@app.route("/api/admin/shows/<int:show_id>/agotado", methods=["PATCH"])
@requiere_admin
def toggle_agotado(show_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "UPDATE shows SET agotado = IF(agotado = 1, 0, 1) WHERE id = %s",
            (show_id,),
        )
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Show no encontrado"}), 404
        return jsonify({"mensaje": "Estado actualizado"}), 200
    finally:
        cursor.close()
        conn.close()


@app.route("/api/admin/shows/<int:show_id>", methods=["DELETE"])
@requiere_admin
def eliminar_show(show_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute("DELETE FROM shows WHERE id = %s", (show_id,))
        conn.commit()
        if cursor.rowcount == 0:
            return jsonify({"error": "Show no encontrado"}), 404
        return jsonify({"mensaje": "Show eliminado"}), 200
    finally:
        cursor.close()
        conn.close()


@app.route("/api/admin/upload", methods=["POST"])
@requiere_admin
def subir_flyer():
    if "file" not in request.files:
        return jsonify({"error": "No se recibió ningún archivo"}), 400
    archivo = request.files["file"]
    if not archivo.filename or not archivo_permitido(archivo.filename):
        return jsonify({"error": "Formato no permitido. Usá PNG, JPG o WEBP."}), 400

    nombre_seguro = secure_filename(archivo.filename)
    nombre_final = f"{int(time.time())}_{nombre_seguro}"
    ruta = os.path.join(UPLOAD_FOLDER, nombre_final)
    archivo.save(ruta)

    url_publica = f"{request.host_url.rstrip('/')}/uploads/{nombre_final}"
    return jsonify({"url": url_publica, "filename": nombre_final}), 201


if __name__ == "__main__":
    host = os.getenv("FLASK_HOST", "127.0.0.1")
    port = int(os.getenv("FLASK_PORT", "8080"))
    debug = os.getenv("FLASK_DEBUG", "true").lower() == "true"
    app.run(host=host, port=port, debug=debug)
