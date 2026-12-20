import { formatReadableDate, ReminderStage } from '../utils/expiry';

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getStageMeta(stage: ReminderStage, productName: string) {
  switch (stage) {
    case '7_days':
      return {
        subject: `FreshGuard: ${productName} expires in 7 days`,
        accent: '#2E8B57',
        bgTint: '#EAF7EE',
        badgeText: '7 Days Remaining',
        heading: 'Friendly Expiry Check-In',
        action: 'Plan meals around this product over the coming week so it stays fresh on your plate.',
      };
    case '3_days':
      return {
        subject: `FreshGuard: ${productName} expires in 3 days`,
        accent: '#B7791F',
        bgTint: '#FFF8E1',
        badgeText: '3 Days Remaining',
        heading: 'Expiring Soon Reminder',
        action: 'Please prioritize using this item over the next three days to avoid unnecessary food waste.',
      };
    case '1_day':
      return {
        subject: `FreshGuard: ${productName} expires tomorrow`,
        accent: '#C05621',
        bgTint: '#FFF0E6',
        badgeText: 'Expires Tomorrow',
        heading: 'Urgent Expiry Notice',
        action: 'Use or safely freeze this product before tomorrow ends.',
      };
    case 'expiry_day':
      return {
        subject: `FreshGuard: ${productName} expires today`,
        accent: '#C53030',
        bgTint: '#FEECEB',
        badgeText: 'Expires Today',
        heading: 'Final Expiry-Day Alert',
        action: 'Inspect freshness today and consume immediately if still good.',
      };
    case 'expired':
    default:
      return {
        subject: `FreshGuard: ${productName} has expired`,
        accent: '#9B2C2C',
        bgTint: '#FCE8E8',
        badgeText: 'Expired',
        heading: 'Expired Product Notice',
        action: 'Please check and remove this item from your active inventory and compost if appropriate.',
      };
  }
}

export function buildExpiryReminderEmail(params: {
  customerName: string;
  productName: string;
  category: string;
  expiryDate: string;
  daysRemaining: number;
  quantity: number;
  unit: string;
  stage: ReminderStage;
  dashboardUrl: string;
}) {
  const meta = getStageMeta(params.stage, params.productName);
  const safeName = escapeHtml(params.customerName);
  const safeProduct = escapeHtml(params.productName);
  const safeCategory = escapeHtml(params.category);
  const safeQty = escapeHtml(`${params.quantity} ${params.unit}`);
  const safeExpiry = escapeHtml(formatReadableDate(params.expiryDate));
  const safeRemaining =
    params.daysRemaining < 0
      ? `Expired ${Math.abs(params.daysRemaining)} day(s) ago`
      : params.daysRemaining === 0
      ? 'Today'
      : `${params.daysRemaining} day(s)`;
  const safeUrl = /^https?:\/\//i.test(params.dashboardUrl) ? escapeHtml(params.dashboardUrl) : '#';

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#FFFDF5;font-family:'DM Sans',Arial,sans-serif;color:#123524;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FFFDF5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;border:1px solid #DDE7DF;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#123524 0%,#2E8B57 100%);padding:28px 32px;color:#FFFDF5;">
              <div style="font-size:20px;font-weight:700;letter-spacing:-0.02em;">FreshGuard</div>
              <div style="font-size:13px;color:#D6F2DE;margin-top:4px;">Smart Food Expiry Reminder System</div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <div style="display:inline-block;background:${meta.bgTint};color:${meta.accent};font-size:12px;font-weight:700;padding:6px 12px;border-radius:6px;margin-bottom:16px;">
                ${escapeHtml(meta.badgeText)}
              </div>
              <h1 style="margin:0 0 12px 0;font-size:24px;color:#123524;">${escapeHtml(meta.heading)}</h1>
              <p style="margin:0 0 20px 0;font-size:15px;line-height:1.6;color:#2D4A3A;">
                Hello ${safeName},<br /><br />
                This is a reminder from FreshGuard that one of your food items needs your attention.
              </p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7FAF7;border:1px solid #E2ECE4;border-radius:12px;margin-bottom:24px;">
                <tr><td style="padding:18px 20px;">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="6" style="font-size:14px;color:#123524;">
                    <tr><td style="color:#5B7566;width:40%;">Product Name</td><td style="font-weight:600;">${safeProduct}</td></tr>
                    <tr><td style="color:#5B7566;">Category</td><td>${safeCategory}</td></tr>
                    <tr><td style="color:#5B7566;">Expiry Date</td><td style="font-weight:600;">${safeExpiry}</td></tr>
                    <tr><td style="color:#5B7566;">Remaining Time</td><td style="font-weight:600;color:${meta.accent};">${escapeHtml(safeRemaining)}</td></tr>
                    <tr><td style="color:#5B7566;">Quantity</td><td>${safeQty}</td></tr>
                  </table>
                </td></tr>
              </table>
              <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#2D4A3A;">
                <strong>Recommended Action:</strong> ${escapeHtml(meta.action)}
              </p>
              <a href="${safeUrl}" style="display:inline-block;background:#2E8B57;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                View My Food Inventory
              </a>
            </td>
          </tr>
          <tr>
            <td style="background:#F4F8F4;padding:20px 32px;border-top:1px solid #E2ECE4;font-size:12px;color:#5B7566;text-align:center;">
              Save Food, Save Money, Save Our Planet!
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject: meta.subject, html };
}

export function buildWelcomeEmail(params: { fullName: string; dashboardUrl: string }) {
  const safeName = escapeHtml(params.fullName);
  const safeUrl = /^https?:\/\//i.test(params.dashboardUrl) ? escapeHtml(params.dashboardUrl) : '#';
  const subject = 'Welcome to FreshGuard – Start Tracking Your Food Freshness';
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#FFFDF5;font-family:'DM Sans',Arial,sans-serif;color:#123524;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid #DDE7DF;border-radius:16px;overflow:hidden;">
        <tr><td style="background:linear-gradient(135deg,#123524 0%,#2E8B57 100%);padding:28px 32px;color:#FFFDF5;">
          <div style="font-size:22px;font-weight:700;">FreshGuard</div>
        </td></tr>
        <tr><td style="padding:32px;">
          <h1 style="margin:0 0 12px;font-size:24px;">Welcome, ${safeName}!</h1>
          <p style="font-size:15px;line-height:1.6;color:#2D4A3A;">
            Your FreshGuard account is verified and ready. Add items from the catalog or log your own groceries to receive automatic expiry reminders at 7 days, 3 days, 1 day, and on expiry day.
          </p>
          <a href="${safeUrl}" style="display:inline-block;margin-top:16px;background:#2E8B57;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
            Open My Dashboard
          </a>
        </td></tr>
        <tr><td style="background:#F4F8F4;padding:18px 32px;font-size:12px;color:#5B7566;text-align:center;">
          Save Food, Save Money, Save Our Planet!
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, html };
}

export function buildOtpEmail(params: { fullName: string; otp: string; purpose: 'register' | 'reset_password' }) {
  const safeName = escapeHtml(params.fullName);
  const safeOtp = escapeHtml(params.otp);
  const isReset = params.purpose === 'reset_password';
  const subject = isReset
    ? 'FreshGuard Password Reset Verification Code'
    : 'FreshGuard Email Verification Code';
  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /></head>
<body style="margin:0;padding:0;background:#FFFDF5;font-family:'DM Sans',Arial,sans-serif;color:#123524;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="540" cellspacing="0" cellpadding="0" style="max-width:540px;width:100%;background:#FFFFFF;border:1px solid #DDE7DF;border-radius:16px;overflow:hidden;">
        <tr><td style="background:#123524;padding:24px 32px;color:#FFFDF5;font-size:20px;font-weight:700;">FreshGuard</td></tr>
        <tr><td style="padding:32px;">
          <p style="margin:0 0 12px;font-size:15px;">Hello ${safeName},</p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#2D4A3A;">
            Use the 6-digit verification code below to ${isReset ? 'reset your password' : 'verify your email address'}. This code expires in 10 minutes.
          </p>
          <div style="font-family:monospace;font-size:32px;font-weight:700;letter-spacing:0.25em;text-align:center;background:#F4F8F4;border:1px solid #D4E4D7;padding:18px;border-radius:10px;color:#123524;">
            ${safeOtp}
          </div>
          <p style="margin:20px 0 0;font-size:12px;color:#5B7566;">If you did not request this code, you can safely ignore this email.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
  return { subject, html };
}
