# Law-Linker — Full-Stack Legal Services Platform (MVP)

Law-Linker is a responsive full-stack web application built with **HTML, CSS, JavaScript**, **Node.js + Express**, and **MongoDB Atlas (Mongoose)**.

> **Important Educational Notice**
> - All lawyer profiles, testimonials, and **Know Criminal** entries are **fictional demo records** stored in MongoDB for demonstration purposes.
> - **Know Criminal** is strictly a fictional educational demo — it is **not** a real criminal background verification service.
> - All consultation payments run in **DEMO mode only** — no real money is charged, and no card/bank details are collected.

---

## Project Structure

```text
Law-Linker/
├── index.html              # Home page (hero, quick search, featured demo lawyers, testimonials)
├── front.html              # Redirects old links cleanly to index.html
├── login.html              # Sign In & Create Account (bcrypt + JWT)
├── dashboard.html          # User profile, upcoming bookings, history, demo receipts, logout
├── hire.html               # Find a Lawyer (search, specialization/location filters, sort)
├── lawyer-detail.html      # Lawyer profile & appointment booking with live slot availability
├── add_lawyer.html         # Add demo lawyer profile (supports optional PDF/JPG/PNG upload)
├── payment.html            # Demo checkout & simulated receipt
├── know-criminal.html      # Fictional educational Know Criminal search demo
├── law.html                # Laws & Rights Hub (Rights, Crimes, IPC/BNS note, FAQ accordions)
├── contact.html            # Contact form saved to MongoDB + support team cards
├── assets/
│   ├── css/theme.css       # Shared responsive LegalTech design system
│   └── js/
│       ├── config.js       # Centralized API URL (http://localhost:5001/api)
│       ├── api.js          # Fetch wrapper, error handling, XSS escaping, UI helpers
│       ├── auth.js         # JWT token storage & route protection helpers
│       └── layout.js       # Shared responsive navbar & footer
└── backend/
    ├── server.js           # Express app entry point
    ├── seed.js             # Idempotent demo data seeder (never deletes existing data)
    ├── config/db.js        # MongoDB connection helper
    ├── models/             # User, Lawyer, Appointment, Payment, CriminalRecord, ContactMessage
    ├── controllers/        # Business logic for each module
    ├── routes/             # REST API route definitions
    ├── middleware/         # JWT auth, centralized errors, safe Multer uploads
    ├── utils/              # Validation, sanitization, JWT signing helpers
    ├── .env.example        # Placeholder environment variable template
    └── .env                # Local secrets (ignored by Git — never commit!)
```

*(Older stylesheets/scripts and unrelated folders in the directory were preserved untouched.)*

---

## Required Environment Variables

Create `backend/.env` from `backend/.env.example` and fill in your real values:

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `PORT` | Port the Express backend listens on | `5001` *(avoids macOS AirPlay on `5000`)* |
| `NODE_ENV` | Runtime mode | `development` |
| `MONGODB_URI` | Your MongoDB Atlas connection string | `mongodb+srv://<username>:<password>@<cluster-url>/law-linker?retryWrites=true&w=majority` |
| `JWT_SECRET` | Long random secret used to sign login tokens | *(generate a strong random string)* |
| `JWT_EXPIRES_IN` | Optional JWT lifetime | `7d` |
| `CORS_ORIGIN` | Comma-separated allowed frontend URLs | `http://localhost:5001,http://127.0.0.1:5001,http://localhost:5500,http://127.0.0.1:5500` |

Never commit `backend/.env` or share your real database credentials or JWT secret.

---

## Setup & Start Commands

### 1. Install backend dependencies & seed demo data
```bash
cd ~/Desktop/Law-Linker/backend
npm install
npm run seed
```
*(The seed script uses `upsert` / `$setOnInsert`, so it is safe to run multiple times and never deletes existing records or users.)*

### 2. Start the Backend Server (Terminal 1)
```bash
cd ~/Desktop/Law-Linker/backend
npm start
```
- Backend API: `http://localhost:5001`
- Health Check: `http://localhost:5001/api/health`
- Auto-restart during development: `npm run dev`

### 3. Start the Frontend Server (Terminal 2)
```bash
cd ~/Desktop/Law-Linker
python3 -m http.server 5500
```
- Open **`http://localhost:5500`** in your browser *(or use the VS Code Live Server extension on port `5500`)*.

---

## API Overview

| Group | Method | Endpoint | Auth Required | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| Health | `GET` | `/api/health` | No | Server & MongoDB status |
| Auth | `POST` | `/api/auth/register` | No | Register new account (bcrypt) |
| Auth | `POST` | `/api/auth/login` | No | Sign in and receive JWT |
| Auth | `GET` | `/api/auth/me` | Yes | Current authenticated user |
| Profile | `GET` | `/api/users/profile` | Yes | User profile & dashboard stats |
| Profile | `PUT` | `/api/users/profile` | Yes | Update name, phone, city, bio |
| Lawyers | `GET` | `/api/lawyers` | No | List/search/filter/sort lawyers |
| Lawyers | `GET` | `/api/lawyers/filters` | No | Available specializations & cities |
| Lawyers | `GET` | `/api/lawyers/:id` | No | Single lawyer details |
| Lawyers | `GET` | `/api/lawyers/:id/slots?date=YYYY-MM-DD` | No | Open vs booked time slots |
| Lawyers | `POST` | `/api/lawyers` | Yes | Submit demo lawyer (optional cert upload) |
| Appointments | `POST` | `/api/appointments` | Yes | Book consultation (prevents duplicate slots) |
| Appointments | `GET` | `/api/appointments/my` | Yes | Current user's bookings |
| Appointments | `GET` | `/api/appointments/:id` | Yes | Single booking (owner only) |
| Appointments | `PATCH` | `/api/appointments/:id/cancel` | Yes | Cancel booking (owner only) |
| Payments (Demo) | `POST` | `/api/payments/demo` | Yes | Record simulated DEMO payment |
| Payments (Demo) | `GET` | `/api/payments/my` | Yes | Current user's demo receipts |
| Payments (Demo) | `GET` | `/api/payments/appointment/:appointmentId` | Yes | Demo receipt for a booking |
| Know Criminal | `GET` | `/api/criminals/samples` | No | List fictional demo sample names |
| Know Criminal | `GET` | `/api/criminals/search?name=` | No | Search fictional demo records |
| Contact | `POST` | `/api/contact` | Optional | Save inquiry message in MongoDB |

---

## Future Production Upgrades
- Integrate a real licensed payment gateway (e.g., Razorpay/Stripe) in place of the `DEMO_SIMULATOR` payment handler.
- Add an Admin Dashboard to review and approve `pending_review` lawyer submissions.
- Add email notifications (e.g., booking confirmations and password reset links).
- Add automated rate limiting and strict production CORS origins before deployment.
