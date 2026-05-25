# Ubumwe Archive

Ubumwe Archive is a document management and archive system with secure uploads,
department scoping, role-based access control, audit logging, configurable
storage providers, and optional direct scanner intake through a local bridge.

## Project Structure

```text
ubumwe_archive/
  backend/         # NestJS API, Prisma, PostgreSQL, storage, auth, RBAC
  frontend/        # Next.js application
  scanner-bridge/  # Local scanner helper for scan-to-upload workstations
```

## Development Setup

### Backend

```powershell
cd backend
cp .env.example .env
pnpm install
pnpm run prisma:generate
pnpm run prisma:migrate
pnpm run start:dev
```

The backend runs on `http://localhost:3000` by default.

### Frontend

```powershell
cd frontend
cp .env.example .env.local
pnpm install
pnpm run dev -- --port 3001
```

The frontend runs on `http://localhost:3001`.

### Scanner Bridge

The scanner bridge is only needed on laptops or workstations that scan directly
into the system. Normal users who upload existing files do not need it.

```powershell
cd scanner-bridge
pnpm run package:windows
```

The Windows package is created at:

```text
scanner-bridge/release/ubumwe-scanner-bridge-windows.zip
```

The frontend also serves the package from:

```text
frontend/public/downloads/ubumwe-scanner-bridge-windows.zip
```

In production, the web app should keep using the local bridge URL:

```env
NEXT_PUBLIC_SCANNER_BRIDGE_URL=http://127.0.0.1:4157
```

This means each scanning laptop talks to its own local scanner bridge. The
central backend does not need scanner hardware attached.

## Core Capabilities

- JWT authentication and protected routes
- Department-scoped document access
- Role permissions plus additive direct user permissions
- Storage provider configuration and provider-specific file access
- Audit logging for sensitive actions
- Controlled document downloads
- Direct scanner intake through a local workstation bridge

## Quality Checks

```powershell
cd backend
pnpm run build

cd ../frontend
pnpm exec tsc --noEmit
```

Focused backend tests can be run with `pnpm test -- <spec files>` from the
`backend` directory.
