// Returns the approximate location Vercel detects for the caller.
// Used by the unlisted i-AVT-N partner briefing (/i-avt-partners/) for visit alerts.
export default function handler(req, res) {
  const h = req.headers;
  const dec = (v) => { try { return v ? decodeURIComponent(v) : ''; } catch (e) { return v || ''; } };
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    city: dec(h['x-vercel-ip-city']),
    region: h['x-vercel-ip-country-region'] || '',
    country: h['x-vercel-ip-country'] || '',
    ip: (h['x-forwarded-for'] || '').split(',')[0].trim()
  });
}
