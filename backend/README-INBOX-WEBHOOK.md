Inbound Email Webhook
=====================

Endpoint: POST `/api/inbox/webhook`

Security:
- Set environment variable `INBOX_WEBHOOK_SECRET` to a strong secret.
- Include the secret in requests as header `x-inbox-secret: <secret>` or as query `?secret=<secret>`.

Expected JSON payload (example):

```
{
  "fromName": "Jane Doe",
  "fromEmail": "jane@example.com",
  "subject": "Project inquiry",
  "body": "Hi — I'd like to talk about a collaboration...",
  "receivedAt": "2026-05-31T12:00:00Z",
  "phone": "+1-555-555-5555",
  "company": "ACME Inc.",
  "starred": false,
  "important": false,
  "category": "Business Inquiries"
}
```

Behavior:
- If MongoDB is connected, the webhook will create a `ContactMessage` document (with `category` and email fields).
- Otherwise it will persist into `backend/storage/email-messages/index.json`.

Notes:
- You can configure your email provider (SendGrid, Mailgun, Postmark) to POST to this endpoint.
- For production, use HTTPS and set a robust `INBOX_WEBHOOK_SECRET`.
