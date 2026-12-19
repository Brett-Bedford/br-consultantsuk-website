import {
  brandedEmailHtml,
  isValidEmail,
  json,
  mailtoValue,
  methodNotAllowed,
  multilineValue,
  readJson,
  rowsToText,
  sendResendEmail,
  textValue,
  trimString,
  ukTimestamp,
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
  const submittedAt = ukTimestamp();
  const replyNote = `You can reply directly to this email to respond to ${data.name}.`;

  if (data.formType === 'property') {
    const htmlRows = [
      ['Name', textValue(data.name)],
      ['Email', mailtoValue(data.email)],
      ['Phone', textValue(data.phone)],
      ['Property / location', textValue(data.area)],
      ['Room type', textValue(data.roomType)],
      ['Preferred start date', textValue(data.startDate || 'Not specified')],
      ['Tenancy duration', textValue(data.duration || 'Not specified')],
      ['Message', multilineValue(data.comments || 'None')],
      ['GDPR consent', textValue('Yes — agreed to data storage and processing')],
      [
        'Future contact consent',
        textValue(
          data.contactConsent
            ? 'Yes — agreed to be contacted about future availability'
            : 'No'
        ),
      ],
      ['Submitted', textValue(submittedAt)],
    ];
    const textRows = [
      ['Name', data.name],
      ['Email', data.email],
      ['Phone', data.phone],
      ['Property / location', data.area],
      ['Room type', data.roomType],
      ['Preferred start date', data.startDate || 'Not specified'],
      ['Tenancy duration', data.duration || 'Not specified'],
      ['Message', data.comments || 'None'],
      ['GDPR consent', 'Yes — agreed to data storage and processing'],
      [
        'Future contact consent',
        data.contactConsent
          ? 'Yes — agreed to be contacted about future availability'
          : 'No',
      ],
      ['Submitted', submittedAt],
    ];
    const headline = `Property enquiry from ${data.name}`;
    return {
      subject: `New Property Enquiry from ${data.name}`,
      html: brandedEmailHtml({
        title: headline,
        preheader: `${data.name} sent a property enquiry for ${data.area}.`,
        kicker: 'BRCONSULTANTSUK.COM · PROPERTY ENQUIRY',
        headline,
        subtitle: data.area,
        rows: htmlRows,
        notes: [replyNote],
      }),
      text: `${headline}\n\n${rowsToText(textRows)}\n\n${replyNote}`,
    };
  }

  const htmlRows = [
    ['Name', textValue(data.name)],
    ['Email', mailtoValue(data.email)],
    ['Company', textValue(data.company || 'Not provided')],
    ['Message', multilineValue(data.message)],
    ['Submitted', textValue(submittedAt)],
  ];
  const textRows = [
    ['Name', data.name],
    ['Email', data.email],
    ['Company', data.company || 'Not provided'],
    ['Message', data.message],
    ['Submitted', submittedAt],
  ];
  const headline = `New enquiry from ${data.name}`;
  return {
    subject: `New Contact Form Submission from ${data.name}`,
    html: brandedEmailHtml({
      title: headline,
      preheader: `${data.name} sent a new website enquiry.`,
      kicker: 'BRCONSULTANTSUK.COM · NEW ENQUIRY',
      headline,
      subtitle: data.company || data.email,
      rows: htmlRows,
      notes: [replyNote],
    }),
    text: `${headline}\n\n${rowsToText(textRows)}\n\n${replyNote}`,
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

  const isPropertyEnquiry =
    body.formType === 'property' || body.enquiryType === 'property';
  const formType = isPropertyEnquiry ? 'property' : 'contact';
  const data = formType === 'property' ? validateProperty(body) : validateContact(body);
  if (data.error) {
    return json({ success: false, error: data.error }, 400);
  }

  const to =
    formType === 'property'
      ? process.env.PROPERTY_TO_EMAIL || process.env.CONTACT_TO_EMAIL
      : process.env.CONTACT_TO_EMAIL;
  if (!to) {
    console.error(
      formType === 'property'
        ? 'PROPERTY_TO_EMAIL and CONTACT_TO_EMAIL are not configured'
        : 'CONTACT_TO_EMAIL is not configured'
    );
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
