# Migrations and deploys

Vercel deploys `main` automatically, but Supabase migrations are applied by hand. The rules below keep code from reaching production before the schema it needs.

## Rules

1. **Expand, then contract.** A migration must be additive and compatible with the code currently in production (new nullable columns, new tables, new indexes). Destructive changes (drop, rename, `NOT NULL` on existing data) go in a later migration, after the code stops using the old shape.
2. **Migration first, code second.** Apply the migration to production before merging the PR that uses it.
3. **Never apply from CI.** CI only reads.

## Drift check

`.github/workflows/migration-drift.yml` runs on every push to `main`, weekly, and on demand. It runs `scripts/check-migration-drift.mjs`, which compares `supabase/migrations/` with `supabase_migrations.schema_migrations` in production through one read-only `SELECT` (Supabase Management API). It fails if a migration in the repo is not applied in production.

It needs two repository secrets, added by the repo owner:

- `SUPABASE_ACCESS_TOKEN`: a personal access token from the Supabase dashboard.
- `SUPABASE_PROJECT_REF`: the project reference of the production project.

Without them the job prints how to enable it and passes (skipped).
