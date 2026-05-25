# Ubumwe Archive Frontend

Next.js frontend for the Ubumwe Archive document management system.

## Features

- **Authentication & User Profiles**: Secure login/registration flows, settings panel with Avatar upload, and password management.
- **Role-Based Access Control**: Advanced 3-layer granular permission system.
- **Document Management**: Dashboard, document uploads, scanner intake, categories, review, and controlled downloads.
- **Analytics Dashboard**: Interactive charts displaying stats such as Active Users, Document Growth, and Storage Health using Recharts.
- **Global Search**: Keyboard-accessible (`Cmd/Ctrl + K`) global search modal to sift through documents, categories, and users.
- **Modern UI/UX**: Dark mode friendly, highly responsive layouts with precise `4px` rounded UI aesthetics, skeleton loaders, custom toast notifications, and interactive breadcrumbs.

## Architecture

- **Framework**: [Next.js 14](https://nextjs.org/) with App Router
- **Styling**: [Tailwind CSS v3](https://tailwindcss.com/)
- **Components**: Radix UI primitives & custom UI components (shadcn pattern)
- **Data Fetching**: `@tanstack/react-query`
- **Icons**: `lucide-react`
- **Date Handling**: `date-fns`

## Environment Setup

Copy the example environment configuration:

```bash
cp .env.example .env.local
```

Required environment variables:
- `NEXT_PUBLIC_API_URL` (default `http://localhost:3000`) - The URL of your backend NestJS API.
- `NEXT_PUBLIC_SCANNER_BRIDGE_URL` (default `http://127.0.0.1:4157`) - Local scanner bridge URL used by scanning workstations.

Production should usually keep `NEXT_PUBLIC_SCANNER_BRIDGE_URL` pointed at
`http://127.0.0.1:4157`. That address is resolved by each user's browser on
their own laptop, where the scanner bridge runs.

## Development

Install dependencies using `pnpm`:

```bash
pnpm install
```

Start the development server on port `3001` (to prevent conflicts with the backend):

```bash
pnpm run dev -- --port 3001
```

## Build & Quality Checks

Run the Next.js linter:
```bash
pnpm run lint
```

Create a production build:
```bash
pnpm run build
pnpm start
```

## Scanner Bridge Download

When the upload page cannot detect the local bridge, it shows an install link
for:

```text
/downloads/ubumwe-scanner-bridge-windows.zip
```

Rebuild that package from the repository root with:

```powershell
cd scanner-bridge
pnpm run package:windows
```
