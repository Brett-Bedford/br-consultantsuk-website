const RESEND_URL = 'https://api.resend.com/emails';

const BRAND = {
  gold: '#C5A572',
  goldLink: '#7A6238',
  header: '#0d0d0d',
  pageBg: '#f3efe6',
  card: '#ffffff',
  cardBorder: '#e4ddd0',
  cream: '#f6f1e7',
  rowBorder: '#eee6d8',
  text: '#2b2b2b',
  muted: '#5c564c',
  label: '#6a5d4c',
  subtitle: '#d8d0c4',
};

const AVATAR_URL = 'https://www.brconsultantsuk.com/email-avatar.jpg';
const FONT = "Arial, Helvetica, sans-serif";

export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export function methodNotAllowed() {
  return json({ success: false, error: 'Method not allowed' }, 405);
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function trimString(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function decodeHeader(value) {
  if (!value) return '';
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function ukTimestamp(date = new Date()) {
  return date.toLocaleString('en-GB', {
    timeZone: 'Europe/London',
    dateStyle: 'full',
    timeStyle: 'long',
  });
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function clientIp(request) {
  const forwarded =
    request.headers.get('x-vercel-forwarded-for') ||
    request.headers.get('x-forwarded-for') ||
    request.headers.get('x-real-ip') ||
    '';
  return forwarded.split(',')[0].trim();
}

export function safeHttpsUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return '';
    return url.toString();
  } catch {
    return '';
  }
}

export async function sendResendEmail({ to, subject, html, text, replyTo }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from || !to) {
    throw new Error('Email is not configured');
  }

  const payload = {
    from,
    to: Array.isArray(to) ? to : [to],
    subject,
    html,
    text,
  };
  if (replyTo) payload.reply_to = replyTo;

  const response = await fetch(RESEND_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error('Resend error', response.status, detail);
    throw new Error('Failed to send email');
  }

  return response.json();
}

export function rowsToText(rows) {
  return rows.map(([label, value]) => `${label}: ${value || '—'}`).join('\n');
}

export function textValue(value) {
  return escapeHtml(value || '—');
}

export function multilineValue(value) {
  return escapeHtml(value || '—').replace(/\r\n|\r|\n/g, '<br>');
}

export function mailtoValue(email) {
  const safe = escapeHtml(email || '');
  if (!safe) return '—';
  return `<a href="mailto:${safe}" style="color:${BRAND.goldLink};text-decoration:underline;">${safe}</a>`;
}

export function linkValue(url, label) {
  const safeUrl = safeHttpsUrl(url);
  const text = escapeHtml(label || url || '—');
  if (!safeUrl) return text;
  return `<a href="${escapeHtml(safeUrl)}" style="color:${BRAND.goldLink};text-decoration:underline;">${text}</a>`;
}

function detailRowsHtml(rows) {
  return rows
    .map(([label, html], index) => {
      const border = index === rows.length - 1 ? 'none' : `1px solid ${BRAND.rowBorder}`;
      return `<tr>
        <th scope="row" align="left" valign="top" style="width:132px;padding:12px 14px;background-color:${BRAND.cream};border-bottom:${border};font-family:${FONT};font-size:13px;line-height:1.45;font-weight:700;color:${BRAND.label};">${escapeHtml(label)}</th>
        <td valign="top" style="padding:12px 14px;background-color:${BRAND.card};border-bottom:${border};font-family:${FONT};font-size:14px;line-height:1.5;color:${BRAND.text};word-break:break-word;">${html || '—'}</td>
      </tr>`;
    })
    .join('');
}

export function brandedEmailHtml({
  title,
  preheader,
  kicker,
  headline,
  subtitle,
  rows,
  summary,
  notes = [],
}) {
  return `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="x-ua-compatible" content="ie=edge">
  <title>${escapeHtml(title)}</title>
</head>
<body lang="en" dir="ltr" style="margin:0;padding:0;background-color:${BRAND.pageBg};">
  <div lang="en" dir="ltr">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader || title)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${BRAND.pageBg};">
      <tr>
        <td align="center" style="padding:24px 12px;">
          <!--[if mso]>
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td>
          <![endif]-->
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:${BRAND.card};border:1px solid ${BRAND.cardBorder};border-radius:12px;overflow:hidden;">
            <tr>
              <td style="background-color:${BRAND.header};padding:22px 22px 20px 22px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td width="84" valign="middle" style="width:84px;padding:0 16px 0 0;">
                      <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                        <tr>
                          <td align="center" valign="middle" style="width:72px;height:72px;border:2px solid ${BRAND.gold};border-radius:50%;overflow:hidden;background-color:#1a1a1a;">
                            <img src="${AVATAR_URL}" width="72" height="72" alt="Brett Bedford, BR Consultants UK" style="display:block;width:72px;height:72px;border:0;border-radius:50%;">
                          </td>
                        </tr>
                      </table>
                    </td>
                    <td valign="middle" style="padding:0;">
                      <p style="margin:0 0 6px 0;font-family:${FONT};font-size:11px;line-height:1.4;letter-spacing:1.4px;text-transform:uppercase;color:${BRAND.gold};">${escapeHtml(kicker)}</p>
                      <h1 style="margin:0 0 6px 0;font-family:${FONT};font-size:24px;line-height:1.25;font-weight:700;color:#ffffff;">${escapeHtml(headline)}</h1>
                      ${subtitle ? `<p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.4;color:${BRAND.subtitle};">${escapeHtml(subtitle)}</p>` : ''}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="height:4px;line-height:4px;font-size:0;background-color:${BRAND.gold};">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:22px 22px 8px 22px;background-color:${BRAND.card};">
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${BRAND.rowBorder};border-radius:8px;overflow:hidden;">
                  ${detailRowsHtml(rows)}
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 22px 22px 22px;background-color:${BRAND.card};">
                ${summary ? `<p style="margin:0 0 12px 0;font-family:${FONT};font-size:13px;line-height:1.55;color:${BRAND.muted};">${escapeHtml(summary)}</p>` : ''}
                ${notes
                  .filter(Boolean)
                  .map(
                    (note) =>
                      `<p style="margin:0 0 12px 0;font-family:${FONT};font-size:13px;line-height:1.55;color:${BRAND.muted};">${escapeHtml(note)}</p>`
                  )
                  .join('')}
              </td>
            </tr>
          </table>
          <!--[if mso]>
          </td></tr></table>
          <![endif]-->
        </td>
      </tr>
    </table>
  </div>
</body>
</html>`;
}
