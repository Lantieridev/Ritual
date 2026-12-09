# Supabase CLI — ver cambios de la DB en tiempo real

Este proyecto usa el CLI de Supabase para dejar la estructura de la base en el repo (migraciones) y poder hacer **pull** cuando cambies algo en el dashboard.

## Primera vez: vincular el proyecto

1. **Project ref**  
   En [app.supabase.com](https://app.supabase.com) → tu proyecto → la URL es algo como  
   `https://app.supabase.com/project/abcdefghijk`  
   El **project ref** es la parte final: `abcdefghijk`.

2. **Login** (si hace falta):
   ```bash
   npx supabase login
   ```

3. **Vincular** (reemplazá `TU_PROJECT_REF` por tu ref):
   ```bash
   npx supabase link --project-ref TU_PROJECT_REF
   ```
   Te va a pedir la contraseña de la base (la que ves en Settings → Database).

## Traer la estructura actual desde Supabase

Cada vez que cambies tablas/columnas/RLS en el dashboard, ejecutá:

```bash
npm run supabase:db-pull
```

Eso genera una nueva migración en `supabase/migrations/` con el diff. Esos archivos son la “fuente de verdad” en el repo y los podemos usar para ver la estructura en tiempo real.

## Opcional: generar tipos TypeScript

Para tener tipos alineados con la DB:

```bash
npm run supabase:gen-types
```

Eso escribe `src/core/types/database.types.ts`. Después podés usarlo en el código o para cruzar con `src/core/types/index.ts`.

## Access rules

- **Editing events** (data, lineup, ticket link): moderators and admins can edit any event; the creator can edit their own only while it is `unverified`. `can_edit_event(id)` is the single check.
- **Two-step verification**: a user with a verified factor needs an `aal2` session to read or write private tables and to write anything else (`mfa_satisfied()`). A new client-writable table needs its own restrictive "Require second factor" policy; `tests/rls_hardening.test.sql` fails without it.
