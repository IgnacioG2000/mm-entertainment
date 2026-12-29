-- ============================================================
-- MM Entertainment - Esquema MySQL 8+
-- ============================================================

CREATE DATABASE IF NOT EXISTS mm_entertainment
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE mm_entertainment;

CREATE TABLE IF NOT EXISTS shows (
    id INT AUTO_INCREMENT PRIMARY KEY,
    titulo VARCHAR(150) NOT NULL,
    subtitulo VARCHAR(255) DEFAULT '',
    categoria VARCHAR(60) NOT NULL DEFAULT 'Teatro',
    region ENUM('Buenos Aires', 'Interior') NOT NULL DEFAULT 'Interior',
    ciudad VARCHAR(120) NOT NULL,
    teatro VARCHAR(150) NOT NULL,
    fecha DATE NOT NULL,
    fecha_texto VARCHAR(40) DEFAULT '',
    hora TIME NOT NULL DEFAULT '21:00:00',
    ticketera VARCHAR(80) NOT NULL DEFAULT 'EntradaWeb',
    link_compra VARCHAR(500) NOT NULL,
    imagen_url VARCHAR(500) DEFAULT '',
    destacado TINYINT(1) NOT NULL DEFAULT 0,
    agotado TINYINT(1) NOT NULL DEFAULT 0,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_fecha_activo (fecha, activo),
    INDEX idx_categoria (categoria),
    INDEX idx_region (region)
) ENGINE=InnoDB;

-- Guarda la clave de administrador hasheada (inicializada automáticamente desde .env)
CREATE TABLE IF NOT EXISTS admin_config (
    clave VARCHAR(60) PRIMARY KEY,
    valor VARCHAR(255) NOT NULL,
    actualizado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Datos iniciales de ejemplo para probar la cartelera en local
INSERT INTO shows
    (titulo, subtitulo, categoria, region, ciudad, teatro, fecha, fecha_texto, hora, ticketera, link_compra, imagen_url, destacado, agotado, activo)
VALUES
(
    'Drácula II: Resurrección',
    'La nueva criatura de Pepe Cibrián Campoy llega al Teatro Ópera y sale de gira por el país.',
    'Teatro',
    'Buenos Aires',
    'Buenos Aires',
    'Teatro Ópera',
    '2027-02-26',
    '26/27',
    '21:00:00',
    'Ticketek',
    'https://www.ticketek.com.ar/',
    'https://placehold.co/600x600/2a0a10/f0c954?text=DRACULA+II',
    1, 0, 1
),
(
    'Paz Martínez',
    'Gira nacional 50 años de amor.',
    'Música',
    'Interior',
    'Comodoro Rivadavia, Chubut',
    'Teatro María Auxiliadora',
    '2027-03-02',
    '',
    '21:30:00',
    'CDM Ticket',
    'https://www.entradaweb.com.ar/',
    'https://placehold.co/600x600/3b1d2a/f4e4c1?text=PAZ+MARTINEZ',
    0, 0, 1
),
(
    'Drácula II: Resurrección',
    'Gira Nacional 2027',
    'Teatro',
    'Interior',
    'Junín, Buenos Aires',
    'Teatro San Carlos',
    '2027-03-04',
    '',
    '21:00:00',
    'Plateanet',
    'https://www.plateanet.com/',
    'https://placehold.co/600x600/2a0a10/f0c954?text=DRACULA+II',
    0, 0, 1
),
(
    'Drácula II: Resurrección',
    'Doble función en Rosario',
    'Teatro',
    'Interior',
    'Rosario, Santa Fe',
    'Teatro Broadway',
    '2027-03-05',
    '5/6',
    '21:00:00',
    'TuTicket',
    'https://www.tuticket.com.ar/',
    'https://placehold.co/600x600/2a0a10/f0c954?text=DRACULA+II',
    0, 0, 1
),
(
    'Drácula II: Resurrección',
    'Gira Nacional 2027',
    'Teatro',
    'Interior',
    'Paraná, Entre Ríos',
    'Centro Provincial de Convenciones',
    '2027-03-07',
    '',
    '20:30:00',
    'PlateaVIP',
    'https://www.plateavip.com.ar/',
    'https://placehold.co/600x600/2a0a10/f0c954?text=DRACULA+II',
    0, 1, 1
),
(
    'Gladiadoras K-Pop',
    'Show en vivo para toda la familia',
    'Música',
    'Buenos Aires',
    'Buenos Aires',
    'Teatro Astral',
    '2027-03-12',
    '',
    '18:00:00',
    'Plateanet',
    'https://www.plateanet.com/',
    'https://placehold.co/600x600/261242/ff66c4?text=GLADIADORAS+KPOP',
    0, 0, 1
),
(
    'Drácula II: Resurrección',
    'Gira Nacional 2027',
    'Teatro',
    'Interior',
    'Tucumán',
    'Teatro Mercedes Sosa',
    '2027-03-14',
    '14/15',
    '21:00:00',
    'Teatro Mercedes Sosa',
    'https://www.teatromercedessosa.com.ar/',
    'https://placehold.co/600x600/2a0a10/f0c954?text=DRACULA+II',
    0, 0, 1
),
(
    'Dos Locas de Remate',
    'Comedia de Ramón Paso - Versión argentina',
    'Teatro',
    'Interior',
    'Córdoba',
    'Quality Teatro',
    '2027-03-20',
    '',
    '21:30:00',
    'Ticketek',
    'https://www.ticketek.com.ar/',
    'https://placehold.co/600x600/b8861e/18141c?text=DOS+LOCAS',
    0, 0, 1
);
