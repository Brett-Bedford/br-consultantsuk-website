import {
  isValidEmail,
  json,
  methodNotAllowed,
  readJson,
  rowsToHtml,
  rowsToText,
  sendResendEmail,
  trimString,
} from '../server/email.js';

function honeypotFilled(body) {
  return Boolean(trimString(body?.website, 200));
}

function validateContact(body) {
  const name = trimString(body.name, 200);
  const email = trimString(body.email, 254);
  const company = trimString(body.company, 200);
  const message = trimString(body.message, 5000);

  if (!name || !email || !message) {
    return { error: 'Name, email and message are required.' };
  }
  if (!isValidEmail(email)) {
    return { error: 'Please enter a valid email address.' };
  }

  return {
    formType: 'contact',
    name,
    email,
    company,
    message,
  };
}

function validateProperty(body) {
  const name = trimString(body.name, 200);
  const email = trimString(body.email, 254);
  const phone = trimString(body.phone, 50);
  const area = trimString(body.area, 200);
  const roomType = trimString(body.roomType, 100);
  const startDate = trimString(body.startDate, 40);
  const duration = trimString(body.duration, 80);
  const comments = trimString(body.comments, 5000);
  const gdprConsent = body.gdprConsent === true;
  const contactConsent = body.contactConsent === true;

  if (!name || !email || !phone || !area || !roomType) {
    return { error: 'Name, email, phone, location and room type are required.' };
  }
  if (!isValidEmail(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (!gdprConsent) {
    return { error: 'Please confirm you agree to our data handling policy before submitting.' };
  }

  return {
    formType: 'property',
    name,
    email,
    phone,
    area,
    roomType,
    startDate,
    duration,
    comments,
    gdprConsent,
    contactConsent,
  };
}

function buildEmail(data) {
  if (data.formType === 'property') {
    const rows = [
      ['Name', data.name],
      ['Email', data.email],
      ['Phone', data.phone],
      ['Desired location', data.area],
      ['Room type', data.roomType],
      ['Preferred start date', data.startDate || 'Not specified'],
      ['Tenancy duration', data.duration || 'Not specified'],
      ['Additional comments', data.comments || 'None'],
      ['GDPR consent', 'Yes — agreed to data storage and processing'],
      [
        'Future contact consent',
        data.contactConsent
          ? 'Yes — agreed to be contacted about future availability'
          : 'No',
      ],
    ];
    return {
      subject: `New Property Enquiry from ${data.name}`,
      html: `<h2>New property enquiry</h2><table>${rowsToHtml(rows)}</table>`,
      text: `New property enquiry\n\n${rowsToText(rows)}`,
    };
  }

  const rows = [
    ['Name', data.name],
    ['Email', data.email],
    ['Company', data.company || 'Not provided'],
    ['Message', data.message],
  ];
  return {
    subject: `New Contact Form Submission from ${data.name}`,
    html: `<h2>New contact form submission</h2><table>${rowsToHtml(rows)}</table>`,
    text: `New contact form submission\n\n${rowsToText(rows)}`,
  };
}

export function GET() {
  return methodNotAllowed();
}

export async function POST(request) {
  const body = await readJson(request);
  if (!body || typeof body !== 'object') {
    return json({ success: false, error: 'Invalid request body.' }, 400);
  }

  if (honeypotFilled(body)) {
    return json({ success: true });
  }

  const formType = body.formType === 'property' ? 'property' : 'contact';
  const data = formType === 'property' ? validateProperty(body) : validateContact(body);
  if (data.error) {
    return json({ success: false, error: data.error }, 400);
  }

  const to = process.env.CONTACT_TO_EMAIL;
  if (!to) {
    console.error('CONTACT_TO_EMAIL is not configured');
    return json({ success: false, error: 'Unable to send message.' }, 500);
  }

  try {
    const email = buildEmail(data);
    await sendResendEmail({
      to,
      subject: email.subject,
      html: email.html,
      text: email.text,
      replyTo: data.email,
    });
    return json({ success: true });
  } catch (error) {
    console.error('Contact email failed', error);
    return json({ success: false, error: 'Unable to send message.' }, 500);
  }
}
