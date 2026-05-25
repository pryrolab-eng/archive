# Ubumwe Archive Backend

NestJS API for authentication, users, departments, roles, permissions,
documents, audit events, settings, and storage.

## Environment

Copy and configure:

```powershell
cp .env.example .env
```

Important values:

- `PORT` - API port, default `3000`
- `DATABASE_URL` - PostgreSQL connection string
- `JWT_SECRET` - access token signing secret
- `JWT_EXPIRES_IN` - access token lifetime
- `CORS_ORIGIN` - allowed frontend origin
- `STORAGE_PROVIDER` - active provider for new uploads
- `STORAGE_BASE_PATH` - local storage root when using local storage
- provider secrets such as `S3_SECRET_ACCESS_KEY`, `GCS_SERVICE_ACCOUNT_KEY`,
  `DROPBOX_CLIENT_SECRET`, `DROPBOX_REFRESH_TOKEN`, and `DROPBOX_ACCESS_TOKEN`

Storage secrets are treated as protected settings: reads return masked values,
and masked placeholders are ignored on update so existing secrets are preserved.

## Development

```powershell
pnpm install
pnpm run prisma:generate
pnpm run prisma:migrate
pnpm run start:dev
```

## Prisma

```powershell
pnpm run prisma:generate
pnpm run prisma:migrate
```

If Prisma reports a missing `migration.sql`, restore the migration file or
delete only the broken migration directory after confirming it was never applied.

## Authorization Model

- Role permissions are inherited by users.
- Direct user permissions are additive grants.
- User permission responses distinguish `rolePermissions`, `directPermissions`,
  and `effectivePermissions`.
- System roles such as `ADMIN` and `USER` are protected from destructive edits.
- Departments scope users and documents.

## Document Storage

Documents are confidential by default and are not served as public static files.
Avatars may be served publicly from `/uploads/avatars`; document downloads must
go through controlled API routes with authentication or a valid one-time token.

Each document stores its upload-time `storageProvider`. Downloads, deletes, and
cleanup use that saved provider so older documents remain readable after the
active provider changes.

## Quality Checks

```powershell
pnpm run build
pnpm test
```

For focused checks, pass specific spec files to `pnpm test`.
