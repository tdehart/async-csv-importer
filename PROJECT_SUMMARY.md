# Async CSV Importer - Project Summary

## Overview
A learning project demonstrating event-driven architecture using Next.js, Inngest, Prisma, Zod, and ts-results.

## Tech Stack
- **Next.js 16** (App Router + TypeScript)
- **Inngest** - Event-driven serverless function orchestration
- **Prisma** - ORM with MySQL database
- **Zod** - Schema validation
- **ts-results** - Type-safe error handling
- **shadcn/ui + Tailwind CSS 4** - Design system

## What We Built

### Database Schema
**Product Model** (`prisma/schema.prisma`)
- `id` (auto-increment)
- `name` (string)
- `price` (decimal with 2 decimals)
- `sku` (unique string)
- `createdAt` / `updatedAt` timestamps

### Backend Architecture

#### 1. Prisma Client Singleton (`lib/prisma.ts`)
- Singleton pattern to avoid multiple Prisma instances in development
- Imports from generated Prisma client

#### 2. Inngest Client (`lib/inngest/client.ts`)
- Initialized with app ID: "csv-importer"
- Used for sending and receiving events

#### 3. Inngest Functions (`lib/inngest/functions.ts`)

**Function 1: `process-csv`**
- Triggered by: `csv.uploaded` event
- Parses CSV into rows
- Implements **fan-out pattern**: sends one `product.import` event per row
- Allows parallel processing of multiple products

**Function 2: `import-product`**
- Triggered by: `product.import` event
- Validates row data with Zod schema
- Uses ts-results for error handling (`Ok()` / `Err()`)
- Saves valid products to database
- Returns success/error status

**Zod Validation Schema:**
```typescript
{
  name: string (min 1 char),
  price: string -> number (must be positive),
  sku: string (min 1 char)
}
```

#### 4. API Routes

**`/api/upload` (POST)** (`app/api/upload/route.ts`)
- Accepts CSV file via FormData
- Sends `csv.uploaded` event to Inngest
- Returns immediately (non-blocking!)
- User doesn't wait for processing

**`/api/products` (GET)** (`app/api/products/route.ts`)
- Fetches all products from database
- Ordered by creation date (newest first)

**`/api/inngest` (GET/POST/PUT)** (`app/api/inngest/route.ts`)
- Inngest webhook endpoint
- Registers functions with Inngest dev server
- Handles function execution requests

### Frontend Components

#### 1. Upload Form (`components/csv-importer/upload-form.tsx`)
- File input with CSV validation
- Upload button with loading states
- Status badges: Ready → Uploading → Processing → Complete/Error
- Displays upload messages

#### 2. Products Table (`components/csv-importer/products-table.tsx`)
- Displays all imported products
- Refresh button to reload data
- Shows: ID, Name, Price, SKU, Created At
- Empty state when no products exist

#### 3. Main Page (`app/page.tsx`)
- Combines UploadForm and ProductsTable
- Clean layout with header

## How It Works (Event Flow)

### The Fan-out Pattern in Action

1. **User uploads CSV** → UI sends file to `/api/upload`

2. **API returns immediately** → Sends `csv.uploaded` event to Inngest

3. **Inngest triggers `process-csv` function** → Parses CSV rows

4. **Fan-out: One event per row** → Creates 5 `product.import` events (for 5 rows)

5. **Parallel processing** → All 5 `import-product` functions run simultaneously

6. **Each function:**
   - Validates with Zod
   - Wraps result in ts-results (`Ok`/`Err`)
   - Saves to database if valid
   - Returns success/error status

7. **User refreshes table** → Sees all products

### Key Learning Points Demonstrated

#### Event-Driven Architecture
- Upload endpoint doesn't wait for processing
- Events decouple the upload from the processing
- System remains responsive under load

#### Fan-out Pattern
- One CSV → Multiple parallel imports
- Scales to thousands of rows
- Each row processed independently

#### Type-Safe Validation
- Zod validates at runtime
- TypeScript validates at compile time
- Catches errors like negative prices, missing SKUs

#### Error Handling with ts-results
- No exceptions thrown for validation errors
- Explicit `Ok`/`Err` types
- Compiler ensures error cases are handled

## Current Limitations

### Error Visibility
- Errors are logged but not surfaced to users
- Duplicate SKU errors happen silently
- No way to see which rows failed

### No Job Tracking
- Can't see import progress
- No history of past imports
- Can't retry failed rows

### No Retry Logic
- Failed imports are lost
- Transient errors (network, DB) aren't retried

## Running the Project

### Prerequisites
- MySQL running on localhost:3306
- Database: `csv_importer`

### Start Servers
```bash
# Terminal 1: Next.js
pnpm run dev

# Terminal 2: Inngest Dev Server
npx inngest-cli@latest dev
```

### Access Points
- **App**: http://localhost:3000
- **Inngest Dev UI**: http://localhost:8288

### Test with Sample CSV
Upload `sample-products.csv` - contains 5 products.

## File Structure
```
├── app/
│   ├── api/
│   │   ├── inngest/route.ts
│   │   ├── products/route.ts
│   │   └── upload/route.ts
│   └── page.tsx
├── components/
│   ├── csv-importer/
│   │   ├── upload-form.tsx
│   │   └── products-table.tsx
│   └── ui/ (shadcn components)
├── lib/
│   ├── inngest/
│   │   ├── client.ts
│   │   └── functions.ts
│   ├── prisma.ts
│   └── utils.ts
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── sample-products.csv
└── .env (DATABASE_URL)
```

## Next Steps
See `PLAN_TOAST_NOTIFICATIONS.md` for improving error visibility.
