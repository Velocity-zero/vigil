import nodemailer from 'nodemailer';

const RESEND_API_URL = 'https://api.resend.com/emails';
const DEFAULT_RESEND_FROM = 'Vigil Alerts <onboarding@resend.dev>';
const ALERT_HTTP_TIMEOUT_MS = 5000;

/**
 * Picks the best clickable console URL from a comma-separated CLIENT_URL string,
 * preferring an HTTPS production origin when present.
 */
export function resolveConsoleUrl(clientUrlEnv = process.env.CLIENT_URL) {
  const origins = String(clientUrlEnv || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const httpsOrigin = origins.find((origin) => origin.startsWith('https://'));
  return httpsOrigin || origins[0] || 'http://localhost:5173';
}

async function sendViaResendApi({ apiKey, fromEmail, recipient, subject, textBody, htmlBody }) {
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), ALERT_HTTP_TIMEOUT_MS);

  try {
    const response = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [recipient],
        subject,
        text: textBody,
        html: htmlBody,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = (await response.text()).slice(0, 300);
      throw new Error(`Resend API HTTP ${response.status}: ${errorText}`);
    }
  } finally {
    clearTimeout(timeoutHandle);
  }
}

/**
 * Sends a dead-letter queue alert email using Resend HTTPS API (port 443) when
 * RESEND_API_KEY is configured, falling back to Nodemailer Gmail SMTP locally,
 * or logging a safe dry run when neither transport is configured.
 */
export async function sendDeadLetterAlert({ endpoint, event, reason }) {
  const recipient = endpoint?.alertEmail?.trim();
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const resendFromEmail = process.env.RESEND_FROM_EMAIL?.trim() || DEFAULT_RESEND_FROM;
  const alertUser = process.env.ALERT_EMAIL_USER?.trim();
  const alertPass = process.env.ALERT_EMAIL_PASS?.trim();

  const hasValidResendKey = Boolean(resendApiKey) && resendApiKey !== 're_your_resend_api_key';
  const hasValidSmtpCredentials =
    Boolean(alertUser) &&
    Boolean(alertPass) &&
    alertUser !== 'alerts@example.com' &&
    alertPass !== 'your-email-app-password';

  if (!recipient || (!hasValidResendKey && !hasValidSmtpCredentials)) {
    console.log(
      `[AlertService - Dry Run] DLQ Alert for ${recipient || 'unconfigured-recipient'} — Event ${event._id}: ${reason}`
    );
    return { transport: 'dry-run', sent: false };
  }

  const consoleUrl = resolveConsoleUrl(process.env.CLIENT_URL);
  const subject = `[Vigil DLQ] Delivery failed for ${endpoint.name}`;
  const textBody = [
    `Webhook event moved to Dead-Letter Queue.`,
    ``,
    `Endpoint: ${endpoint.name} (${endpoint.slug})`,
    `Target URL: ${endpoint.targetUrl}`,
    `Event ID: ${event._id}`,
    `Reason: ${reason}`,
    `Attempts: ${event.attemptCount}`,
    ``,
    `Inspect and replay in Vigil: ${consoleUrl}`,
  ].join('\n');

  const htmlBody = `
    <div style="font-family: sans-serif; color: #111; line-height: 1.5;">
      <h2 style="margin-bottom: 8px;">Vigil — Dead-Letter Queue Alert</h2>
      <p>A webhook event failed permanently and requires manual review.</p>
      <ul>
        <li><strong>Endpoint:</strong> ${endpoint.name} (${endpoint.slug})</li>
        <li><strong>Target URL:</strong> ${endpoint.targetUrl}</li>
        <li><strong>Event ID:</strong> ${event._id}</li>
        <li><strong>Reason:</strong> ${reason}</li>
        <li><strong>Attempts:</strong> ${event.attemptCount}</li>
      </ul>
      <p><a href="${consoleUrl}">Open Vigil Console to Inspect &amp; Replay</a></p>
    </div>
  `;

  if (hasValidResendKey) {
    try {
      await sendViaResendApi({
        apiKey: resendApiKey,
        fromEmail: resendFromEmail,
        recipient,
        subject,
        textBody,
        htmlBody,
      });
      console.log(`[AlertService - Resend] DLQ email sent for Event ${event._id} to ${recipient}`);
      return { transport: 'resend', sent: true };
    } catch (error) {
      console.error(
        `[AlertService - Resend] Failed to send email for Event ${event._id}: ${error.message}`
      );
      return { transport: 'resend', sent: false };
    }
  }

  try {
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: alertUser,
        pass: alertPass,
      },
    });

    await transporter.sendMail({
      from: alertUser,
      to: recipient,
      subject,
      text: textBody,
      html: htmlBody,
    });
    console.log(`[AlertService - SMTP] DLQ email sent for Event ${event._id} to ${recipient}`);
    return { transport: 'smtp', sent: true };
  } catch (error) {
    console.error(`[AlertService] Failed to send email for Event ${event._id}: ${error.message}`);
    return { transport: 'smtp', sent: false };
  }
}
