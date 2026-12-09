# 0004 — No se usa browser headless para las fuentes externas de eventos

## Estado
Aceptada. La lectura de fuentes ya no ocurre dentro de Ritual: ver [ADR 0010](./0010-discovered-events-ingestion.md).

## Contexto
Algunas fuentes externas de eventos no se pueden leer con un pedido HTTP simple: responden con un desafío anti-bot, exigen captcha o login, o sólo muestran datos después de ejecutar JavaScript.

## Decisión
No se usa browser headless ni ninguna técnica de evasión. Esas fuentes quedan fuera de alcance.

Razones:
- **No funciona sin evasión.** Pasar un desafío anti-bot exige stealth, proxies o servicios de resolución, es decir, esquivar una medida de seguridad que el sitio puso a propósito. Arrastra riesgo de términos de uso y de bloqueo.
- **Costo desproporcionado.** Sumaría una dependencia pesada para muy pocas fuentes.
- **La cobertura sin él alcanza.**

## Consecuencias
- Sólo se leen ticketeras y agendas de venues permitidas por su `robots.txt`.
- Si aparece una vía legítima (API oficial, acuerdo o feed de partner), se reabre esta decisión.
