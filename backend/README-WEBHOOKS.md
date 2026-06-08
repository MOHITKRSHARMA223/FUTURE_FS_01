Webhook test instructions

Signed webhook example:

Set the shared secret (optional) then run the signed test:

Windows (PowerShell):
$env:INBOX_WEBHOOK_SECRET='your-secret'
node test_webhook_hmac.js

Or use npm script:

npm run test:webhook:hmac


Automated post+verify test:

This script posts an unsigned webhook then polls the filesystem fallback to verify the item was persisted. If your backend is running with an admin token and MongoDB available, set `ADMIN_TOKEN` to query the admin API instead of reading storage.

Windows (PowerShell):
node test_webhook_and_verify.js

Or use npm script:

npm run test:webhook:verify

Notes:
- The webhook endpoint expects JSON payloads and supports HMAC verification via header `x-inbox-signature: sha256=<hex>` computed over the raw request body using `INBOX_WEBHOOK_SECRET`.
- When MongoDB is not connected, the webhook will persist to `storage/email-messages/index.json`.
- Use the `INBOX_WEBHOOK_SECRET` env var to protect your webhook in production.
