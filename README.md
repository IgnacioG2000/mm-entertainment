# MM Entertainment

Sistema web de cartelera a medida para **MM Entertainment**.  
Incluye frontend público teatral (marquesina dinámica, cartelera tipo tickets físicos y producciones en gira), panel administrador protegido por contraseña con alertas centradas (`SwalUtils`) y backend REST en Python + Flask conectado a MySQL.

---

## Estructura del proyecto

```text
mm-entertainment-v1-teatral-v3/
├── .gitignore
├── README.md
├── database/
│   └── schema.sql            # Tablas shows y admin_config + datos de prueba
├── backend/
│   ├── .env.example          # Copiar a .env y completar credenciales
│   ├── requirements.txt      # Dependencias Python (incluye gunicorn)
│   ├── db.py                 # Pool de conexiones MySQL
│   ├── app.py                # API REST Flask + Auth + Upload de flyers
│   └── uploads/              # Flyers subidos en entorno local
└── frontend/
    ├── index.html            # Cartelera pública
    ├── admin.html            # Mini CMS protegido con clave
    ├── img/
    │   ├── favicon.png       # Ícono de pestaña del navegador
    │   └── logo-mm.png       # Logo oficial transparente
    ├── css/
    │   ├── styles.css
    │   └── admin.css
    └── js/
        ├── config.js         # URL única de la API (local o producción)
        ├── cartelera.js
        ├── swal-utils.js     # Wrapper de SweetAlert2 (modales centrados)
        └── admin.js
```

---

## Cómo levantarlo en entorno local

### 1. Base de datos (MySQL)

1. **Iniciá el servicio de MySQL** según tu sistema operativo:
   - **Windows:** Encendé **Apache** y **MySQL** desde XAMPP, Laragon o MySQL Server.
   - **macOS:** Iniciá MySQL desde XAMPP / MAMP, o por terminal con Homebrew:
     ```bash
     brew services start mysql
     ```
   - **Linux (Ubuntu/Debian):** Iniciá el servicio de MySQL/MariaDB o XAMPP:
     ```bash
     sudo systemctl start mysql
     ```
2. **Importá el esquema y datos de prueba (`database/schema.sql`):**
   - **Opción visual:** Abrí phpMyAdmin (`http://localhost/phpmyadmin`) → pestaña **Importar** → seleccioná `database/schema.sql` (o ejecutalo en MySQL Workbench).
   - **Opción terminal (macOS / Linux):**
     ```bash
     mysql -u root -p < database/schema.sql
     ```
     *(Si tu usuario `root` no tiene contraseña, quitá la opción `-p`.)*

---

### 2. Backend (Python + Flask)

1. **Creá el archivo `.env`** copiando la plantilla y completando `DB_USER`, `DB_PASSWORD`, `ADMIN_PASSWORD` y `SECRET_KEY`:
   - **Windows:** Duplicá `backend/.env.example` y renombralo a `.env`.
   - **macOS / Linux:**
     ```bash
     cp backend/.env.example backend/.env
     ```
2. **Creá el entorno virtual, instalá dependencias y levantá Flask** desde la terminal integrada de VS Code:

   #### Windows (PowerShell)
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python app.py
   ```
   > **Nota Windows:** Si PowerShell bloquea `Activate.ps1`, ejecutá una sola vez `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` y volvé a activar el entorno.

   #### macOS y Linux (bash / zsh)
   ```bash
   cd backend
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   python app.py
   ```
   > **Nota Linux (Ubuntu/Debian):** Si `python3 -m venv venv` indica que falta el paquete, instalalo con `sudo apt update && sudo apt install python3-venv`.

3. **Verificá la conexión** abriendo en el navegador `http://127.0.0.1:8080/api/health`. Debe responder:
   ```json
   {"db": "connected", "status": "ok"}
   ```

---

### 3. Frontend

1. Abrí `frontend/index.html` con la extensión **Live Server** en VS Code (clic derecho → *Open with Live Server*).
   - *Alternativa rápida en macOS / Linux sin Live Server:* abrí otra terminal y ejecutá:
     ```bash
     cd frontend
     python3 -m http.server 5500
     ```
     Luego entrá a `http://127.0.0.1:5500/index.html`.
2. Para administrar la cartelera, entrá a `frontend/admin.html` e ingresá la contraseña definida en `ADMIN_PASSWORD` (por defecto `mm_admin_2026`). Desde el botón **Cambiar clave** adentro del CMS se puede actualizar en cualquier momento.

---

## Nota para pasar a producción

- En `frontend/js/config.js` actualizá `API_ORIGIN` con la URL pública del backend.
- En `backend/.env` restringí `CORS_ORIGINS` al dominio real del frontend (ej. `https://mmentertainment.com.ar`) y configurá `FLASK_DEBUG=false`.
- Para subir flyers en servidores con disco efímero (Railway / Render), conectá `/api/admin/upload` con Cloudinary o S3.
- Para correr el backend en servidor Linux/Railway/Render:
  ```bash
  gunicorn -w 2 -b 0.0.0.0:8080 app:app
  ```