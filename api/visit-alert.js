import {
  brandedEmailHtml,
  clientIp,
  decodeHeader,
  json,
  linkValue,
  methodNotAllowed,
  readJson,
  rowsToText,
  safeHttpsUrl,
  sendResendEmail,
  textValue,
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

function pageLabel(page) {
  try {
    const url = new URL(page);
    const path = `${url.pathname}${url.search}` || '/';
    return path === '/' ? url.hostname : path;
  } catch {
    return page;
  }
}

function cameFromLabel(referrer) {
  if (!referrer || referrer === 'Direct / none') {
    return 'Direct (typed, bookmark or app link)';
  }
  return referrer;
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
  const ip = clientIp(request) || 'Unknown';
  const cameFrom = cameFromLabel(referrer);
  const pageName = pageLabel(page);
  const pageUrl = safeHttpsUrl(page);

  const to = process.env.ALERT_TO_EMAIL;
  if (!to) {
    console.error('ALERT_TO_EMAIL is not configured');
    return json({ success: false, error: 'Unable to send alert.' }, 500);
  }

  const who = company || 'Untagged link';
  const htmlRows = [
    ['Page', textValue(pageName)],
    ['Came from', textValue(cameFrom)],
    ['Company / tag', textValue(who)],
    ['View', textValue(view || 'Unknown')],
    ['Link tag', textValue(slug || 'none')],
    ['Location', textValue(location)],
    ['Time', textValue(accessedAt)],
    ['IP address', textValue(ip)],
    ['Device', textValue(userAgent)],
    ['Link', pageUrl ? linkValue(pageUrl, pageUrl) : textValue(page)],
  ];
  const textRows = [
    ['Page', pageName],
    ['Came from', cameFrom],
    ['Company / tag', who],
    ['View', view || 'Unknown'],
    ['Link tag', slug || 'none'],
    ['Location', location],
    ['Time', accessedAt],
    ['IP address', ip],
    ['Device', userAgent],
    ['Link', pageUrl || page],
  ];

  const summary = `Visit to brconsultantsuk.com from ${location}. Page: ${pageName}. Came from: ${cameFrom}.`;
  const locationNote =
    "Location is approximate, based on the visitor's internet connection. A company network or VPN may show its provider's location instead.";

  try {
    await sendResendEmail({
      to,
      subject: `Visit alert: ${who} opened the i-AVT-N partner briefing`,
      html: brandedEmailHtml({
        title: 'Someone has just entered your site',
        preheader: summary,
        kicker: 'BRCONSULTANTSUK.COM · VISIT ALERT',
        headline: 'Someone has just entered your site',
        subtitle: location,
        rows: htmlRows,
        summary,
        notes: [locationNote],
      }),
      text: `Someone has just entered your site\n${location}\n\n${who} opened the i-AVT-N partner briefing.\n\n${rowsToText(textRows)}\n\n${summary}\n\n${locationNote}`,
    });
    return json({ success: true });
  } catch (error) {
    console.error('Visit alert failed', error);
    return json({ success: false, error: 'Unable to send alert.' }, 500);
  }
}
