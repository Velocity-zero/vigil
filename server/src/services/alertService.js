import nodemailer from 'nodemailer';

/**
 * Sends a dead-letter queue alert email when configured, or logs a safe dry run otherwise.
 */
export async function sendDeadLetterAlert({ endpoint, event, reason }) {
  const alertUser = process.env.ALERT_EMAIL_USER?.trim();
  const alertPass = process.env.ALERT_EMAIL_PASS?.trim();
  const recipient = endpoint?.alertEmail?.trim();

  const hasValidCredentials =
    Boolean(alertUser) &&
    Boolean(alertPass) &&
    alertUser !== 'alerts@example.com' &&
    alertPass !== 'your-email-app-password';

  if (!hasValidCredentials || !recipient) {
    console.log(
      `[AlertService - Dry Run] DLQ Alert for ${recipient || 'unconfigured-recipient'} — Event ${event._id}: ${reason}`
    );
    return;
  }

  const consoleUrl = process.env.CLIENT_URL || 'http://localhost:5173';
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
  } catch (error) {
    console.error(`[AlertService] Failed to send email for Event ${event._id}: ${error.message}`);
  }
}
