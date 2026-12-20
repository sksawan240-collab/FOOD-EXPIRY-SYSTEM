# FreshGuard – Smart Food Expiry Reminder System

FreshGuard is a full-stack web application designed to help households monitor food expiry dates, reduce food waste, and receive automated email reminders before products expire.

## Core Features

- **Public Landing & Live Catalog**: Responsive home page displaying food products published dynamically by the administrator alongside live sustainability statistics computed from database records.
- **Secure Role-Based Authentication**: JWT access tokens held in memory, HttpOnly refresh cookies (`SameSite=None; Secure; Partitioned`), bcrypt password hashing, email OTP registration verification, password reset via OTP, and a locked one-time administrator setup screen.
- **Admin Dashboard**: Overview metrics, full catalog CRUD (with image upload & category taxonomy), customer management (account activation & per-customer inventory/notification inspection), categorized expiry buckets, Recharts analytics with formula-safe CSV export & printable PDF report, email delivery logs, and scheduler settings.
- **Customer Dashboard**: Explore admin catalog, add products to a strictly isolated personal inventory, manage personal items, interactive Expiry Calendar, expiring-soon/expired views, in-app notifications & delivery history, food waste reduction statistics, profile photo upload, and reminder preference toggles.
- **Automated Daily Email Reminders**: Node-Cron scheduler running in `Asia/Kolkata` timezone checks active customer inventories at 7 days, 3 days, 1 day, on expiry day, and after expiry with duplicate prevention and Nodemailer HTML templates.

## Environment Variables

Configure these values in your `.env` or hosting Secrets panel (see `.env.example`):

- `APP_URL`: Public URL of the deployed application
- `MONGODB_URI`: MongoDB Atlas connection string (`mongodb+srv://...`). When unset in local preview, FreshGuard automatically persists data to `.data/freshguard.sqlite` via Node's built-in SQLite engine so real records survive restarts with zero mock data.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: SMTP credentials (e.g., Gmail App Password) for live Nodemailer email delivery.
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`: Optional bootstrap admin credentials. If unset, visit `/admin-setup` once to securely claim the initial administrator account (locks automatically once claimed).
- `ALLOWED_ORIGINS`: Optional comma-separated list of extra allowed CORS origins.

## Local Development

```bash
npm install
npm run dev
```

The Express API server and Vite frontend run together on `http://localhost:3000`.

## Running Unit Tests

```bash
npx --yes tsx --test server/utils/expiry.test.ts
```

## Production Build

```bash
npm run build
npm run start
```
