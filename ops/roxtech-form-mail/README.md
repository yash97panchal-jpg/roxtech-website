# Existing form mail worker (production source backup)

Captured 2026-12-18 from the separately deployed Cloudflare Worker `roxtech-form-mail`. The website database queues each accepted quotation, consultation and career application through the SQL triggers in `schema.sql`. The scheduled Worker processes the queue once a minute and delivers to the business mailbox. The personal email binding is restricted to the owner's test submissions. The current source and schema are stored here for recovery, not automatically deployed with the website.

- The website's primary Worker retains its existing API and database schema.
- The notification Worker has D1 binding `DB` pointing at the same database as website binding `BOOKINGS`, and restricted email bindings `EMAIL` and `PERSONAL_EMAIL`.
- The template config requires the target D1 name and ID to be filled in. It is deliberately not a deployable production config. Do not run a second scheduled sender, recreate the production triggers, or deploy this backup without explicit approval.
- This snapshot contains source and schema only, not production records, stored résumés, OAuth secrets, credentials, or mail queue contents.
- Live test delivery was verified in Zoho Mail for a manual email, quotation, consultation and career application on 2026-12-18.
