# Diseño de fuentes externas

Ritual no consulta fuentes externas de eventos desde su servidor. Un proceso externo lee ticketeras y agendas de venues permitidas por `robots.txt`, a bajo ritmo y con un User-Agent identificado, y envía lo que encuentra por la RPC `ingest_discovered_events` (ADR 0010).

- Lo recibido queda como "por confirmar" en `discovered_events`, con la etiqueta y la URL de su fuente.
- Un moderador lo aprueba y recién entonces pasa a `events`.
- El buscador de Ritual lee sólo la base de datos (además de las APIs oficiales opcionales).
- La deduplicación la hace la base, no el cliente.
