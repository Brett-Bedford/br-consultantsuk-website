import {
  decodeHeader,
  json,
  methodNotAllowed,
  readJson,
  rowsToHtml,
  rowsToText,
  sendResendEmail,
  trimString,
  ukTimestamp,
} from '../server/email.js';

const ALLOWED_HOSTS = new Set(['brconsultantsuk.com', 'www.brconsultantsuk.com']);

const BOT_UA =
  /bot|crawl|spider|slurp|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|preview|headless|phantom|puppeteer|playwright|selenium|webdriver|google-inspectiontool|bingpreview|applebot|yandex|baidu|duckduckbot|embedly|pinterest|redditbot|skypeuripreview|vkshare|w3c_validator|lighthouse|pingdom|uptimerobot|statuscake|ahrefs|semrush|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|anthropic|ccbot|ia_archiver|archive\.org_bot/i;

function hostFromUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return '';
    return url.hostname.toLowerCase();
  } catch {
    return '';
  }
}

function originAllowed(request) {
  const originHost = hostFromUrl(request.headers.get('origin'));
  if (originHost) return ALLOWED_HOSTS.has(originHost);

  const refererHost = hostFromUrl(request.headers.get('referer'));
  return ALLOWED_HOSTS.has(refererHost);
}

function isAutomatedClient(userAgent) {
  if (!userAgent) return true;
  return BOT_UA.test(userAgent);
}

export function GET() {
  return methodNotAllowed();
}

export async function POST(request) {
  if (!originAllowed(request)) {
    return json({ success: false, error: 'Forbidden' }, 403);
  }

  const userAgent = request.headers.get('user-agent') || '';
  if (isAutomatedClient(userAgent)) {
    return json({ success: true, skipped: true });
  }

  const body = (await readJson(request)) || {};
  const page = trimString(body.page, 2000) || 'Unknown page';
  const referrer = trimString(body.referrer, 2000) || 'Direct / none';
  const company = trimString(body.company, 200);
  const view = trimString(body.view, 80);
  const slug = trimString(body.slug, 120);

  const city = decodeHeader(request.headers.get('x-vercel-ip-city'));
  const country = request.headers.get('x-vercel-ip-country') || '';
  const region = request.headers.get('x-vercel-ip-country-region') || '';
  const location = [city, region, country].filter(Boolean).join(', ') || 'Unknown location';
  const accessedAt = ukTimestamp();

  const to = process.env.ALERT_TO_EMAIL;
  if (!to) {
    console.error('ALERT_TO_EMAIL is not configured');
    return json({ success: false, error: 'Unable to send alert.' }, 500);
  }

  const who = company || 'Untagged link';
  const rows = [
    ['Page', page],
    ['Referrer', referrer],
    ['Company / tag', who],
    ['View', view || 'Unknown'],
    ['Link tag', slug || 'none'],
    ['Location', location],
    ['Accessed at (UK)', accessedAt],
    ['User agent', userAgent],
  ];

  try {
    await sendResendEmail({
      to,
      subject: `Visit alert: ${who} opened the i-AVT-N partner briefing`,
      html: `<h2>Partner briefing visit</h2><p>${who} opened the i-AVT-N partner briefing.</p><table>${rowsToHtml(rows)}</table>`,
      text: `Partner briefing visit\n\n${who} opened the i-AVT-N partner briefing.\n\n${rowsToText(rows)}`,
    });
    return json({ success: true });
  } catch (error) {
    console.error('Visit alert failed', error);
    return json({ success: false, error: 'Unable to send alert.' }, 500);
  }
}
