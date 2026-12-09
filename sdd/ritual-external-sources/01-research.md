# Investigación de fuentes externas

Se evaluaron varias ticketeras y agendas de venues para el buscador de Ritual. Criterio:

- **Utilizable:** publica sus eventos en una respuesta HTTP simple y su `robots.txt` lo permite.
- **Descartada:** responde con desafío anti-bot, exige captcha o login, o necesita un browser headless (ADR 0004).

La fragilidad es real: cualquier rediseño de una fuente rompe su lector.
