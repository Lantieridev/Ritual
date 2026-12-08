<p align="center">
  <img src="docs/images/cover.png" alt="Ritual: a concert ticket reading La procesión va por dentro" width="100%">
</p>

<h1 align="center">Ritual</h1>

<p align="center">
  <strong>Live-music diary, itinerary, and expense tracker for concertgoers.</strong>
</p>

<p align="center">
  <a href="https://ritual-red-xi.vercel.app"><strong>🚀 Live Demo (ritual-red-xi.vercel.app)</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&labelColor=2b0e14&logo=next.js" alt="Next.js">
  <img src="https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&labelColor=2b0e14&logo=typescript" alt="TypeScript">
  <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3ECF8E?style=flat-square&labelColor=2b0e14&logo=supabase" alt="Supabase">
  <img src="https://img.shields.io/badge/License-MIT-green?style=flat-square&labelColor=2b0e14" alt="License">
  <img src="https://img.shields.io/github/actions/workflow/status/Lantieridev/Ritual/ci.yml?branch=main&style=flat-square&labelColor=2b0e14&label=CI" alt="CI">
</p>

Ritual is a full-stack web app for tracking concerts, festivals, and live-music expenses—built with Next.js 16 (App Router), TypeScript, and Supabase (PostgreSQL with Row-Level Security tested via pgTAP). It features an in-process GraphQL API powered by Pothos, GraphQL Yoga, and DataLoader, an offline-first expense outbox with IndexedDB, and PWA support. The repository also includes a custom MCP server for catalog moderation (`mcp/`) and Architecture Decision Records ([`docs/adr/README.md`](./docs/adr/README.md)).

<p align="center">
  <a href="#-características-features">Características Features</a> ·
  <a href="#-cómo-contribuir">Cómo Contribuir</a> ·
  <a href="#-stack-tecnológico">Stack Tecnológico</a> ·
  <a href="#-instalación-local">Instalación Local</a>
</p>

---

**Plataforma de gestión de itinerarios, giras y memoria para recitales. Open Source.**

> *"La procesión va por dentro... y en la app."*

Ritual es un proyecto de código abierto nacido para centralizar la experiencia de la música en vivo. No es solo una agenda, es la bitácora colectiva de nuestra vida musical.

**¿Por qué Open Source?**
Porque la música es cultura compartida. Queremos que RITUAL sea construido por la comunidad que lo usa: manijas, archivistas, desarrolladores y diseñadores que aman los recitales.

## ✨ Características (Features)

### 🗺️ La Procesión (Itinerario)
- **Buscador de Eventos**: Base de datos de recitales y festivales.
- **Agenda Personal**: Marcá los shows a los que vas a ir ("Voy").
- **Wishlist**: Seguí a tus artistas favoritos.

### 💰 La Ofrenda (Gastos)
- **Gestión de Gastos**: Registrá entradas, transporte y consumiciones.
- **División de Gastos**: (Próximamente) Repartí costos con amigos.

### 🏛️ El Santuario (Memoria)
- **Historial de Shows**: Registro automático de eventos pasados.
- **Portales**: Páginas ricas de Artistas, Festivales y Venues.

### 📱 Hoy (Inicio)
- **Nativo en el celular**: navegación abajo, al alcance del pulgar (Hoy · Buscar · Archivo · Vos), con la acción del momento fija encima.
- **Cambia según tu día**: el show de esta noche con tu entrada, la cuenta regresiva al próximo, "¿cómo estuvo?" la mañana después, un recuerdo de hace un año cuando no tenés nada agendado y un arranque guiado la primera vez.
- **Sin sesión, sin inventos**: te muestra lo que se viene en cartelera y no finge conocerte.

## 🎟️ Cuenta demo ("Entrar como demo")

Un clic para que cualquiera recorra la app con una cuenta real y datos inventados.

- **Datos:** salen de los mismos fixtures del modo demo sin sesión (`src/domains/demo/data.ts`), escritos por `seedDemoUser` (`src/domains/demo/seed.ts`). Es idempotente: borra y recrea sólo las filas de esa cuenta y las del catálogo marcadas `is_demo`.
- **Aislamiento:** la migración `20261209000000_demo_user.sql` agrega `is_demo` a artistas, sedes, eventos y festivales y los esconde (políticas restrictivas) a todos menos a la sesión demo.
- **Login:** el botón llama a un server action que lee `DEMO_USER_EMAIL` / `DEMO_USER_PASSWORD` del servidor; nada llega al cliente. Sin esas variables el botón no se muestra.
- **Reset nocturno:** el cron `/api/cron/reset-demo-user` (06:00 UTC, `CRON_SECRET`) vuelve a sembrar y restaura email y contraseña.
- **Límites:** la cuenta no puede cambiar su contraseña ni pedir un reset por mail; los límites de creación existentes aplican como a cualquier usuario.

## 🤝 Cómo Contribuir

¡Toda ayuda es bienvenida! Ya sea reportando bugs, proponiendo ideas o tirando código.

1.  Revisá los [Issues abiertos](https://github.com/Lantieridev/Ritual/issues) para ver qué falta hacer. Los marcados como "good first issue" o "help wanted" son ideales para empezar.
2.  Leé nuestra [Guía de Contribución](./CONTRIBUTING.md) para conocer los estándares de código.
3.  Hacé un Fork y mandá tu Pull Request.

## 🛠 Stack Tecnológico

- **Frontend**: [Next.js 16](https://nextjs.org/) (App Router) + TypeScript.
- **Estilos**: [Tailwind CSS 4](https://tailwindcss.com/) + CSS Variables.
- **Backend**: [Supabase](https://supabase.com/) (PostgreSQL, Auth, Storage).
- **APIs Externas**: Last.fm, Spotify, Setlist.fm, Ticketmaster.

## 🎟 Talón 3D

El talón (`public/tickets/ticket-hierro.html` y `ticket-papel.html`, embebidos por `TicketEmbed`) arma sus texturas PBR en el navegador. El ruido procedural que no depende del texto impreso (óxido, desgaste, escurrido, pliegues) está **horneado** en `public/tickets/textures/*.png` (media resolución, suavizado al cargar); la página sólo calcula lo que sí depende del texto. Si cambiás una fórmula de ruido, cambiala en el HTML y en el script y regenerá las imágenes:

```bash
node scripts/bake-ticket-textures.mjs
```

## 🚀 Instalación Local

Queremos que sea fácil levantar el proyecto.

1.  **Clonar el repositorio:**
    ```bash
    git clone https://github.com/Lantieridev/ritual.git
    cd ritual
    ```

2.  **Instalar dependencias:**
    ```bash
    npm install
    # o
    bun install
    ```

3.  **Configurar variables de entorno:**
    Creá un `.env.local` en la raíz con estas variables (pedilas en Discord o usá tu propio proyecto Supabase gratuito):
    ```bash
    NEXT_PUBLIC_SUPABASE_URL=
    NEXT_PUBLIC_SUPABASE_ANON_KEY=
    NEXT_PUBLIC_APP_URL=http://localhost:3000

    # Opcionales — las features que los usan degradan sin romperse si falta la key
    LASTFM_API_KEY=
    SETLISTFM_API_KEY=
    SPOTIFY_CLIENT_ID=
    SPOTIFY_CLIENT_SECRET=
    TICKETMASTER_API_KEY=
    ```

4.  **Correr el entorno de desarrollo:**
    ```bash
    npm run dev
    ```
    Abrir [http://localhost:3000](http://localhost:3000).

## 🧭 Arquitectura

```mermaid
flowchart TB
    Browser["Browser\n(Client Components)"]

    subgraph NextApp["Next.js App Router"]
        Middleware["proxy.ts\n(auth guard + cookie refresh)"]
        Routes["app/\n(rutas y páginas)"]
        Domains["src/domains/\nartists · events · expenses\nfestivals · venues · auth · stats · taste"]
        Core["src/core/\nUI base · auth · tipos · lib"]
    end

    Supabase[("Supabase\nPostgreSQL + Auth + Storage")]
    External["APIs externas\nLast.fm · Spotify\nSetlist.fm · Ticketmaster"]

    Browser -->|request| Middleware
    Middleware -->|user autenticado?| Routes
    Routes --> Domains
    Domains --> Core
    Core -->|server.ts / client.ts| Supabase
    Domains -.->|opcional, degrada sin key| External
```

Decisiones de arquitectura documentadas en [`docs/adr/`](./docs/adr/README.md) — por qué `core/` vs `domains/`, por qué el cliente de Supabase está partido en tres, y por qué las API keys externas son opcionales.

## 📂 Estructura del Proyecto

- `app/`: Rutas y páginas (Next.js App Router).
- `src/core/`: Componentes base (UI), librerías (Supabase, API clients) y tipos globales.
- `src/domains/`: Lógica de negocio dividida por dominio (Artists, Events, Auth, Venues).
- `supabase/`: Migraciones, configuración de base de datos y tests pgTAP (`supabase/tests/`).
- `docs/`: Documentación del proyecto (incluye [`adr/`](./docs/adr/README.md), decisiones de arquitectura).

## 📜 Licencia

Distribuido bajo la licencia MIT. Ver `LICENSE` para más información.

---
*Construido con ❤️ por [Lantieridev](https://github.com/Lantieridev) y la comunidad.*
## Wrapped: music

The ambient bed of the `/wrapped` stories is generated in the browser with the Web Audio API (a slow, filtered minor-ninth pad). There is no audio file in the repository, so there is nothing to license; the code is covered by the project license. Sound is off by default and only starts when the visitor taps the music button (browsers block autoplay with sound).
