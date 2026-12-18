# RoxTech production website

Cloudflare Worker `lingering-mountain-bef0` serves [roxtech.online](https://roxtech.online/) from `public/` and handles consultation bookings and admin access in `worker.js`. Cloudflare Workers Builds deploys the `main` branch with `npm run deploy`.

## Admin Google sign-in

Use a Google OAuth web application client with this exact authorized redirect URI.

```text
https://roxtech.online/api/auth/google/callback
```

Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `SESSION_SECRET` (at least 32 characters of cryptographically random data), and `ADMIN_EMAIL` in the production Worker's **Variables and Secrets**. The admin email must be a Gmail address or a Google Workspace address Google can verify. For an OAuth app in Testing, include this account in Google's test users.

Apply `booking-schema.sql` followed by `admin-schema.sql` to a new environment's `BOOKINGS` database before deploying. For an existing bookings database, apply `admin-schema.sql` before deploying. Both files can be reapplied safely.

Run `npm ci`, `npm test` (Node.js 22.15 or later), and `npm run deploy -- --dry-run` to validate changes. The admin sign-in page is at [roxtech.online/admin](https://roxtech.online/admin).

## Admin passkey

The approved Google account can enroll a device at [roxtech.online/admin/passkey/setup](https://roxtech.online/admin/passkey/setup). The device must verify its user. The Worker stores only the public credential and a setup reference that expires in 30 minutes.

Verify the owner requested the exact reference through a trusted channel. In the production `BOOKINGS` database, approve the matching pending reference and owner email using bound parameters.

```sql
UPDATE admin_passkeys SET approved_at = unixepoch()
WHERE approval_reference = ? AND email = ?
  AND approved_at IS NULL AND revoked_at IS NULL AND pending_until > unixepoch()
RETURNING approval_reference;
```

The first approval turns on passkey checks for the owner. The owner then verifies the passkey at [roxtech.online/admin/passkey](https://roxtech.online/admin/passkey). Successful passkey verification creates a new, 30-minute admin session and invalidates the Google-only session. Use the same approval process to enroll a backup or replace a lost passkey. Set `revoked_at` on a lost key to disable it and its sessions while retaining enforcement.

## Inquiries and releases

Apply `inquiry-schema.sql` once to the `BOOKINGS` database before deploying the inquiry endpoints. Homepage and contact inquiries use `POST /api/contact`. The authenticated Inquiries tab shows the newest 100 requests. New inquiries, consultation bookings, and career applications send a business notification to hello@roxtech.online using the existing notify.roxtech.online sending subdomain. Delivery failure does not discard a stored request; review the admin dashboard and Worker logs. No visitor email address is used as an outbound destination.

Run `npm test` before merging. For a local copy with isolated D1 data, run the following commands from the repository root.

```sh
npx wrangler d1 execute BOOKINGS --local --file booking-schema.sql
npx wrangler d1 execute BOOKINGS --local --file admin-schema.sql
npx wrangler d1 execute BOOKINGS --local --file inquiry-schema.sql
npx wrangler dev --local
```

Use `/api/health` for HTTP uptime checks. Workers Logs captures explicit application errors. Automatic per-request logging is disabled.

In **Workers & Pages → lingering-mountain-bef0 → Deployments**, select a known-good deployment to roll back code. Match the Worker version to the database schema. D1 Time Travel is a separate recovery mechanism. Record the current D1 bookmark before a restore and verify the expected timestamp, because restoring changes the production database. Keep OAuth credentials separate from Git in Cloudflare secrets and the owner's password manager.

### Careers applications

Apply `careers-schema.sql` to the `BOOKINGS` database before deployment. Applicants submit a résumé (PDF, DOC or DOCX, up to 1 MB) and their contact details. To access the latest 100 applications and download attachments, sign in to `/admin` and open **Talent Applications**. Submissions are stored in D1.

## Maintenance release

Run `npm ci`, `npm test`, `npm run check`, and `npm run build:check` before merging. The optional Windows backup command is manual; Cloudflare deploy does not invoke PowerShell.

The existing separate notification Worker and queue schema are archived in [ops/roxtech-form-mail](ops/roxtech-form-mail/README.md). They are not part of the primary website deployment. Keep the working email integration; do not configure a second sender. For fresh isolated environments, apply the website schemas before the mail queue schema and configure the separate notification Worker only when ready to test delivery.

The proposed cancelled-slot database migration is deferred until it can be tested against a copy of the production database. No booking schema migration is required for this maintenance release.
