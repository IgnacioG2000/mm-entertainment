# MM Entertainment

Sistema web de cartelera a medida para **MM Entertainment**.
Incluye frontend público teatral (marquesina dinámica, cartelera tipo tickets físicos y producciones en gira), panel administrador protegido por contraseña y backend REST en Python + Flask conectado a MySQL.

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
    ├── css/
    │   ├── styles.css
    │   └── admin.css
    └── js/
        ├── config.js         # URL única de la API (local o producción)
        ├── cartelera.js
        └── admin.js
```

## Cómo levantarlo en VS Code (Windows)

### 1. Base de datos (MySQL)
1. Iniciá tu servidor MySQL local (MySQL Server, XAMPP o Laragon).
2. Ejecutá `database/schema.sql` desde MySQL Workbench o phpMyAdmin.

### 2. Backend (Python + Flask)
1. Copiá `backend/.env.example` a `backend/.env` y completá `DB_USER`, `DB_PASSWORD`, `ADMIN_PASSWORD` y `SECRET_KEY`.
2. Abrí la terminal integrada de VS Code y ejecutá:
   ```powershell
   cd backend
   python -m venv venv
   .\venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python app.py
   ```
3. Comprobá la conexión abriendo `http://127.0.0.1:8080/api/health` (debe responder `{"db": "connected", "status": "ok"}`).

### 3. Frontend
1. Abrí `frontend/index.html` con **Live Server** en VS Code.
2. Para administrar la cartelera, entrá a `frontend/admin.html` e ingresá la contraseña definida en `ADMIN_PASSWORD` (por defecto `mm_admin_2026`). Desde el botón **Cambiar clave** adentro del CMS se puede actualizar en cualquier momento.
