# EcoPilot — AI-Powered Restaurant Sustainability Platform

EcoPilot is a full-stack sustainability management platform built for small and medium-sized cafes and restaurants in India. It enables restaurant owners to record monthly resource consumption, monitor operational trends and partial carbon emissions, ask data-grounded questions via **Ask EcoPilot** (powered by Groq), and track implementation of sustainability recommendations.

---

## Project Overview

EcoPilot enforces a strict separation of responsibilities:

- **PostgreSQL + Prisma**: Stores users, restaurant profiles, monthly operational records, recommendations, chat history, and documented emission factors.
- **Next.js Backend (Source of Truth)**: Validates all inputs, performs deterministic carbon and resource-efficiency calculations, enforces restaurant-level data isolation, and validates all AI outputs against stored database records.
- **Groq LLM (`openai/gpt-oss-20b`)**: Interprets the restaurant's retrieved metrics using strict JSON Schema structured outputs, explains trends, identifies missing data, and proposes realistic recommendations without modifying database metrics directly.
- **React / Tailwind CSS Frontend**: Provides a clean dashboard-driven UI with a persistent sidebar across Dashboard, Intelligence, Actions, Data Management, and Settings.

---

## Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Recharts, Lucide Icons
- **Backend**: Next.js Route Handlers, Node.js, Zod validation, `bcryptjs` password hashing, `jose` signed HTTP-only session cookies
- **Database**: PostgreSQL with Prisma ORM and SQL migrations
- **AI Integration**: Groq SDK (`openai/gpt-oss-20b`) with strict `json_schema` structured outputs
- **Testing**: Vitest, React Testing Library, jsdom

---

## Installation

1. **Install Node.js dependencies:**

   ```bash
   npm install
   ```

2. **Configure environment variables:**

   Copy `.env.example` to `.env` and fill in your credentials:

   ```bash
   cp .env.example .env
   ```

   Required environment variables:

   | Variable | Description |
   |---|---|
   | `DATABASE_URL` | PostgreSQL connection string (e.g. `postgresql://postgres:postgres@localhost:5432/ecopilot?schema=public`) |
   | `GROQ_API_KEY` | Server-side Groq API key (`gsk_...`). Never expose this in client-side code. |
   | `GROQ_MODEL` | Optional override; defaults to `openai/gpt-oss-20b`. |
   | `AUTH_SECRET` | Cryptographic secret (minimum 32 characters in production) for signing HTTP-only session cookies. |

---

## Database Setup & Migrations

1. Ensure PostgreSQL is running and `DATABASE_URL` in `.env` points to your database (for example, `ecopilot`).

2. Apply database migrations and generate the Prisma client:

   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

3. Seed the documented Indian emission factors and the demonstration restaurant (**Bean There Cafe**):

   ```bash
   npm run db:seed
   ```

   The seed script creates:
   - Verified emission factors:
     - **Electricity (Scope 2)**: `0.727 kg CO2e/kWh` — Central Electricity Authority (CEA) CO2 Baseline Database for the Indian Power Sector, Version 20.0 (Dec 2024).
     - **LPG (Scope 1)**: `2.98 kg CO2e/kg` — IPCC 2006 Guidelines (Vol. 2: Energy: 63,100 kg CO2/TJ × NCV 47.3 TJ/Gg), aligned with India GHG Program.
   - Demonstration account:
     - **Email**: `owner@beantherecafe.in`
     - **Password**: `DemoPassword123!`
     - **Restaurant**: Bean There Cafe (Cafe, India) with 4 consecutive months of clearly labeled demonstration records (`2026-08` through `2026-11`).

---

## Groq API Configuration

1. Create an API key at [console.groq.com](https://console.groq.com/).
2. Set `GROQ_API_KEY` in `.env`.
3. Ask EcoPilot calls Groq exclusively from `POST /api/chat` on the server using `openai/gpt-oss-20b` with `response_format.type = "json_schema"` (`strict: true`).
4. Every AI response is validated on the server with Zod and verified against the authenticated restaurant's actual PostgreSQL records (record IDs, periods, metric names, numerical values, and duplicate recommendation suppression) before being persisted or returned.

---

## Running Locally

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You can either sign in with the **Bean There Cafe** demonstration credentials (fillable via the login page button) or create a new restaurant account at `/signup`.

---

## Running Tests

Run the automated test suite (calculations, validation, AI schema/record verification, API isolation & integrity, and frontend component tests):

```bash
npm test
```

---

## Production Build

Build and run the production bundle:

```bash
npm run build
npm run start
```

---

## Data Integrity & Scope Notes

- **Partial Carbon Footprint**: The carbon calculation covers **Scope 2 (Electricity)** and **Scope 1 (LPG)** only, and is explicitly labeled as a partial operational footprint.
- **Action Tracking Integrity**: Marking a sustainability recommendation as **Done** records implementation status and completion timestamp only. It **never** alters measured monthly consumption or carbon figures. Environmental outcomes remain `not_yet_measured` until new monthly records are entered.
