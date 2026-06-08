const SMTP_HOST = process.env.SMTP_HOST || "";
const SMTP_PORT = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 0;
const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const NOTIFY_TO = process.env.NOTIFY_TO_EMAIL || "";

export const sendNotificationEmail = async (message) => {
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS || !NOTIFY_TO) {
    return;
  }

  try {
    const nodemailer = await import("nodemailer");
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });

    const subject = `New portfolio message from ${message.name}`;
    const body = `Name: ${message.name}\nEmail: ${message.email}\n\nMessage:\n${message.message}\n\nReceived: ${message.createdAt || new Date().toISOString()}`;

    await transporter.sendMail({ from: SMTP_USER, to: NOTIFY_TO, subject, text: body });
  } catch (_err) {
    // swallow errors — notifications are best-effort
  }
};
