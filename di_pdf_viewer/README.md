# 🌐 Frontend - DI-PDF (Document Interface)

This is the frontend for the **Lumin 2025 PDF collaboration platform**, built with **Next.js (App Router) + React 19 + TypeScript**.

---

## ⚙️ Getting Started

### 1️⃣ Install Dependencies

Clone with submodules (or run `git submodule update --init` in an existing clone):

```bash
git clone --recurse-submodules <repo-url>
```

```bash
npm install
# or
yarn install
```

- **UI components** come only from [`@vulh/dsys`](https://github.com/kOpHAIvU/dsys) (Radix + Tailwind CSS v4 +
  Font Awesome): use its `Button`, `Input`, `Select`, `Heading`, `Text`, `Icon`, … instead of raw `<button>`, `<h1>`,
  `<FontAwesomeIcon>` and colors through its semantic tokens (`bg-primary`, `text-muted-foreground`, …).
  - It is a git submodule at `di_pdf_viewer/dsys` with its own `node_modules`, **not** an npm dependency (npm would
    hoist and prune the submodule's dev tree). `@vulh/dsys` is aliased to its build output `dsys/dist` in
    `next.config.ts` (Turbopack `resolveAlias` + webpack alias), `tsconfig.json` (`paths`) and `vitest.config.mts`;
    `src/index.css` imports `../dsys/dist/theme.css`.
  - `scripts/build-dsys.js` runs before `npm install`, `npm run dev` and `npm run build` and installs/builds the
    submodule when `dist/` is missing. After pulling new dsys commits, run `npm run dsys:build`.
- **Apryse WebViewer** runtime (`public/lib/webviewer`, ~160 MB) is **not committed**. `scripts/copy-webviewer.js`
  copies it from `node_modules/@pdftron/webviewer/public` on `npm install`, `npm run dev` and `npm run build`.

### 2️⃣ Start Development Server

```bash
npm run dev
```

Production: `npm run build && npm start`. Checks: `npm run lint`, `npm run typecheck`, `npm test` (Vitest).

### 🗂️ Project Layout

- `src/app/`: Next.js App Router routes. Route files stay thin: they render a view inside its layout.
  `src/app/providers.tsx` is the client shell (i18n loading, `AuthProvider`, dsys `Toaster`).
- `src/views/<Page>/`: page components (`'use client'`), with their own `components/` and `hooks/`.
  (Not `src/pages/`: Next.js would treat that folder as the Pages Router.)
- `src/layout/`, `src/components/`, `src/hooks/`, `src/services/`, `src/utils/`: as before.

| URL              | Route file                              | View              |
| :--------------- | :-------------------------------------- | :---------------- |
| `/`              | `src/app/(main)/page.tsx`               | `views/DashBoard` |
| `/file/[id]`     | `src/app/(main)/file/[id]/page.tsx`     | `views/PdfViewer` |
| `/auth/signin`   | `src/app/auth/(form)/signin/page.tsx`   | `views/SignIn`    |
| `/auth/signup`   | `src/app/auth/(form)/signup/page.tsx`   | `views/SignUp`    |
| `/auth/activate` | `src/app/auth/activate/page.tsx`        | `views/Active`    |

By default, the app will be available at:
👉 http://localhost:3000

### 📦 Environment Variables

This project uses environment variables stored in a .env file.

A template is provided:
📄 [`./.env.example`](./.env.example)
Then update the values accordingly.

### 🧾 Environment Variables Description

| Variable Name                                            | Description                                                                                                                            |
| :------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_FE_URI`                                     | Based on the port number you define (Default is usually http://localhost:3000)                                                         |
| `NEXT_PUBLIC_BE_URI`                                     | Based on the port number you define with /api after (Default is usually http://localhost:8081/api)                                     |
| `NEXT_PUBLIC_SOCKET_URI`                                 | Same as above but without `/api`                                                                                                         |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_GOOGLE_API_KEY` | Visit [Google Console](https://developers.google.com/identity/sign-in/web/sign-in) for instructions on getting the internal variables. |
| `NEXT_PUBLIC_LICENSE_KEY`                                | Visit [Apryse](https://docs.apryse.com/web/guides/get-started/react) and initialize LICENSE_KEY demo and insert it                     |
