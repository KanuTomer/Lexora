const { appUrl } = require("../config/env");

const RESEND_URL = "https://api.resend.com/emails";

function isEmailEnabled() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

// Sends through Resend's HTTP API. Without RESEND_API_KEY and EMAIL_FROM nothing is
// sent: outside production the message is logged instead, so local setups still work.
async function sendEmail({ to, subject, text, html }) {
  if (!isEmailEnabled()) {
    if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
      console.log(`[email disabled] To: ${to}\nSubject: ${subject}\n\n${text}`);
    }
    return { sent: false };
  }

  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text, html }),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Resend rejected the email (${response.status}): ${detail.slice(0, 300)}`);
  }

  return { sent: true };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

// A plain, single-button message; good enough for transactional mail.
function actionEmail({ greeting, intro, action, path, outro }) {
  const link = `${appUrl}${path}`;
  const text = `${greeting}\n\n${intro}\n\n${action}: ${link}\n\n${outro}\n\nLexora`;
  const html = `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:480px;margin:0 auto;color:#1f2937">
  <p>${escapeHtml(greeting)}</p>
  <p>${escapeHtml(intro)}</p>
  <p><a href="${escapeHtml(link)}" style="display:inline-block;background:#5b21b6;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none">${escapeHtml(action)}</a></p>
  <p style="color:#6b7280;font-size:14px">${escapeHtml(outro)}</p>
  <p style="color:#6b7280;font-size:14px">Lexora</p>
</div>`;
  return { text, html };
}

module.exports = { actionEmail, isEmailEnabled, sendEmail };
