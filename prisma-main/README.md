# ReturnDesk

ReturnDesk is a full-stack internal operations platform for managing e-commerce return requests, built with Next.js App Router, TypeScript, PostgreSQL (Neon), Prisma ORM, Tailwind CSS, and Zod.

## Features

- **Operations Overview**: Database-backed counts by status (`OPEN`, `IN_REVIEW`, `APPROVED`, `REJECTED`, `COMPLETED`), total refund amount (across `APPROVED` + `COMPLETED` `REFUND` requests), reason distribution, and recent requests.
- **Return Requests List**: Server-side search (reference, order number, customer name/email), status & reason filters, sorting (`newest` / `oldest`), and pagination.
- **Create Return Request**: Server-generated RMA reference (`RD-YYYY-XXXXXXXXXX`) and duplicate live-return prevention enforced at both application and PostgreSQL partial-unique-index levels.
- **Lifecycle Management**: Strict server-enforced state machine (`OPEN → IN_REVIEW → APPROVED → COMPLETED` and `IN_REVIEW → REJECTED`) with atomic conditional updates.
- **Resolution & Refund Rules**: Approval requires `REFUND` (with `refundAmount > 0`), `REPLACEMENT`, or `STORE_CREDIT` (without refund amount).
- **Details Editing & Soft Deletion**: Customer/item details editable only while `OPEN` or `IN_REVIEW`; soft-deletion (`deletedAt`) allowed only while `OPEN` or `REJECTED`.
- **Append-Only Notes**: Internal notes timeline available at every lifecycle stage.

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19, TypeScript 5
- **Styling**: Tailwind CSS v4, Lucide React icons
- **Database**: PostgreSQL (Neon) + Prisma ORM (`@prisma/client`)
- **Validation**: Zod

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Set `DATABASE_URL` to your PostgreSQL connection string.
3. Run migrations and seed:
   ```bash
   npx prisma migrate deploy
   npx prisma db seed
   ```
4. Start development server:
   ```bash
   npm run dev
   ```

## API Endpoints

- `GET /api/health` — Service health check
- `GET /api/requests/summary` — Dashboard metrics and recent requests
- `GET /api/requests` — List, search, filter, sort, and paginate
- `POST /api/requests` — Create return request
- `GET /api/requests/[id]` — Fetch return details and ordered notes
- `PATCH /api/requests/[id]/details` — Update eligible details (`OPEN` / `IN_REVIEW`)
- `PATCH /api/requests/[id]` — Transition lifecycle status and resolution
- `DELETE /api/requests/[id]` — Soft-delete eligible request (`OPEN` / `REJECTED`)
- `POST /api/requests/[id]/notes` — Append internal note

## Known Scope / Limitations

- Authentication and role-based access control are outside the assignment scope; all endpoints assume internal operations usage.
