# Agents Guide

This repository is a small Node.js/Express auth demo that serves a static frontend from `public/` and exposes JSON APIs for signup, login, password reset, and a JWT-protected `/api/me` route.

## Quick Start

1. Install dependencies: `npm install`
2. Create or update `.env` (see Environment Variables)
3. Run the server: `npm run dev`

The app listens on `PORT` (default `3000`) and serves the UI from `public/`.

## Key Files

- `src/server.js`: App bootstrap and DB initialization
- `src/app.js`: Express app and middleware wiring
- `src/routes/`: Route definitions
- `src/controllers/`: Request handlers and validation
- `src/services/`: Business logic (auth, email, tokens)
- `src/db/`: MongoDB initialization
- `src/middleware/`: Auth middleware
- `src/utils/`: Helper utilities
- `public/`: Static frontend assets
- `.env`: Local configuration (do not commit secrets)

## Environment Variables

Required:
- `MONGODB_URI`: MongoDB connection string

Optional (with defaults):
- `PORT` (default `3000`)
- `BASE_URL` (default `http://localhost:$PORT`)
- `JWT_SECRET` (default `dev_secret_change_me`)
- `MONGODB_DB` (default `btg_demo`)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` (email OTP/reset)

If SMTP vars are not set, emails are not sent and OTPs will only exist in the DB.

## API Overview

- `POST /api/signup-request`: Create pending signup + OTP
- `POST /api/signup-verify`: Verify OTP and create user
- `POST /api/login-request`: Validate password + issue login OTP
- `POST /api/login-verify`: Verify OTP and return JWT
- `POST /api/forgot-password`: Create reset token (email if SMTP configured)
- `POST /api/reset-password`: Reset password using token
- `GET /api/me`: JWT-protected user info
- `GET /api/health`: Health check

## Data Model (MongoDB)

Collections:
- `users`
- `pending_signups`

Notable fields:
- `users`: `email`, `name`, `password_hash`, `login_otp_hash`, `login_otp_expires`, `reset_token`, `reset_token_expires`
- `pending_signups`: `email`, `name`, `password_hash`, `otp_hash`, `otp_expires`

Indexes:
- Unique index on `email` for both collections

## Development Notes

- Passwords are hashed with `bcryptjs`.
- OTPs expire after 10 minutes.
- Reset tokens expire after 30 minutes.
- JWTs expire after 7 days.
- Static files are served from `public/` and routed by the frontend.

## Safety

- Never commit `.env` values.
- Change `JWT_SECRET` and all credentials in production.
