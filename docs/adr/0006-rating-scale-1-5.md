# 0006 — El puntaje de un show se queda en la escala 1–5

## Estado
Aceptada

## Contexto
El diseño mobile del estado "la mañana después" dibujaba botones del 1 al 10 (issue #79), pero la app ya guarda y valida otra escala: `validateRating` rechaza todo entero fuera de 1–5, `StarRating` dibuja cinco estrellas y `attendance.rating` persiste esa escala. `MorningAfterScore` ya ofrece cinco botones.

## Decisión
- **La escala es 1–5** en base de datos, validación y UI.
- El diseño mobile se adapta al componente implementado (cinco botones en una fila), no al revés.

Alternativa descartada:
- **Migrar a 1–10:** pide reescalar los `attendance.rating` existentes con una migración y cambiar `validateRating`, `StarRating` y todas las vistas que muestran puntaje. El costo no se justifica por una maqueta.

## Consecuencias
- Consistencia inmediata en toda la app; menor granularidad de puntaje.
- Los tests existentes (`MorningAfterScore.test.tsx`, `validation.test.ts`) fijan la escala 1–5.
- Si algún día se quisiera 1–10, requiere un ADR nuevo que reemplace a éste, con su migración de datos.
