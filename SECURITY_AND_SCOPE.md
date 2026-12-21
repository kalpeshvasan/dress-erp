# Security and implementation notes

This is a learning/MVP starter. Before real use:
- Restrict signup; public signup currently permits creating an account with a selected role. Change it to owner-only invitation flow.
- Add role-based authorization guards and resource ownership checks.
- Store access tokens in secure, HttpOnly cookies rather than localStorage for a production browser app.
- Add rate limiting, password reset, email verification, CSRF protections where applicable, secure headers, and strong secrets.
- Validate DTO fields with precise validators and transform decimal/date inputs safely.
- Add pagination, search, filtering, sorting, and server-side error handling.
- Add transactional order/payment/stock workflows and idempotency protections.
- Add audit logs for financial and stock changes.
- Add tests and backup/restore procedures.
- Review tax, GST, invoice, privacy, and accounting requirements with a qualified professional.
