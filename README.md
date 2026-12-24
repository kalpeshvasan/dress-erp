# Dress Manufacturer ERP – Starter Project

A full-stack starter for a dress manufacturing business using:
- Frontend: Next.js App Router + TypeScript + Tailwind CSS
- Backend: NestJS + TypeScript
- Database: PostgreSQL
- ORM: Prisma
- Authentication foundation: JWT + bcrypt
- Validation: class-validator
- Charts: Recharts (frontend dependency)
- Image storage: Cloudinary integration point (configure credentials before use)

## Important scope note
This ZIP is a runnable foundation, not a finished production ERP. It includes the project structure, database schema, starter dashboard, API client, authentication endpoints, and example CRUD modules for dresses, customers, orders, payments, expenses, employees, designs, collections, and inventory. Add business-specific validation, tests, audit logging, and production security before using real business data.

## Requirements
- Node.js 20+
- PostgreSQL 15+
- npm

## 1. Database
Create a PostgreSQL database, for example `dress_erp`.

Copy `backend/.env.example` to `backend/.env` and set:
- `DATABASE_URL`
- `JWT_SECRET`

## 2. Backend
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run start:dev
```
Backend runs at `http://localhost:4000`.
Swagger docs: `http://localhost:4000/api/docs`.

On Vercel, uploads are written to its temporary `/tmp` directory so the API can run on the read-only filesystem. Those files are not durable; use external object storage for persistent dress images and expense receipts.

## 3. Frontend
In another terminal:
```bash
cd frontend
npm install
```
Copy `frontend/.env.example` to `frontend/.env.local`, then run:
```bash
npm run dev
```
Frontend runs at `http://localhost:3000`.

## Starter API routes
- `POST /auth/signup`
- `POST /auth/login`
- `GET /dresses`
- `POST /dresses`
- `GET /customers`
- `POST /customers`
- `PATCH /customers/:id`
- `GET /suppliers`
- `POST /suppliers`
- `PATCH /suppliers/:id`
- `GET /orders`
- `POST /orders`
- `GET /payments`
- `POST /payments`
- `GET /payments/overview`
- `POST /payments/payables`
- `POST /payments/payables/:id/payments`
- `GET /expenses`
- `POST /expenses`
- `POST /expenses/upload-receipt`
- `GET /employees`
- `POST /employees`
- `PATCH /employees/:id`
- `DELETE /employees/:id` (only when no salary or leave history is linked)
- `GET /employee-salaries`
- `POST /employee-salaries`
- `PATCH /employee-salaries/:id/status`
- `GET /employee-leaves`
- `POST /employee-leaves`
- `PATCH /employee-leaves/:id/status`
- `GET /designs`
- `POST /designs`
- `GET /collections`
- `POST /collections`
- `GET /inventory`
- `POST /inventory/stock`
- `POST /inventory/movements`

All routes except signup/login require `Authorization: Bearer <token>`.

The inventory page summarizes available, reserved, sold, and low-stock dresses.
Stock entries create purchase history records; stock movements track
reservations, sales, releases, returns, damage, and adjustments.
The payments page shows customer receivables from orders, supplier payables,
and a unified history of received and outgoing transactions.
The expenses page records categorized expenses and receipts, with monthly and
yearly expense charts.
Party/customer records include order balances and transaction histories.
Supplier records combine contact details with inventory purchase history and
payable balances. The Reports module provides monthly/yearly summaries with
Excel-compatible workbook and PDF exports.

## First account
Use `POST /auth/signup` to create the first owner account. The signup endpoint is intended for initial setup; disable public signup or restrict it to owner invitations before deployment.

## Important ERP accounting rules to implement before production
1. Do not treat cash received as sales revenue. Track invoices and payments separately.
2. Do not reduce inventory just because an order is created. Reserve stock on confirmation and deduct stock on dispatch, according to your workflow.
3. Keep raw-material inventory separate from finished-garment inventory when you track fabric manufacturing.
4. Use database transactions for order, payment, and stock updates.
5. Record stock movements rather than editing only a quantity field.
6. Add GST/tax rules, invoice numbering, returns, refunds, partial deliveries, and audit history according to the business requirements.

## Useful next steps
- Add role/permission guards for Owner, Manager, Accountant, Production Manager, Store Manager.
- Add order line items and transactional stock reservation/delivery.
- Add raw fabric, BOM (bill of materials), production batches, cutting/stitching/finishing stages.
- Add proper monthly/yearly P&L based on accrual accounting and cost of goods sold.
- Add Cloudinary signed uploads and PDF invoices.
- Add automated tests and database backup policy.
