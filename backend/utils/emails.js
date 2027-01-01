/**
 * Every email of the website. The words are in locales/<language>/emails.json, and the language
 * is the one saved on the account. Someone who never chose one, or whose language has no texts
 * yet, gets English.
 */
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const { LANGUAGES } = require('../constants/languages');
const { websiteAddresses } = require('../config/website');

const TEXTS = Object.fromEntries(
  LANGUAGES.map((code) => [code, path.join(__dirname, '../locales', code, 'emails.json')])
    .filter(([, file]) => fs.existsSync(file))
    .map(([code, file]) => [code, JSON.parse(fs.readFileSync(file, 'utf8'))])
);

const canSendEmail = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS);

/** The address that links in emails begin with. */
const siteAddress = () => websiteAddresses()[0];

/** `kind` is a part of emails.json: a title, what to do, the button with the link, and notes. */
async function sendEmail(kind, { email, language }, link) {
  if (!canSendEmail()) {
    console.warn(`[email] Not configured, so "${kind}" was not sent`);
    return;
  }
  const code = TEXTS[language] ? language : 'en';
  const { subject, title, text, button, ends, ignore } = TEXTS[code][kind];

  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: false,
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });

  await transporter.sendMail({
    from: `"KaamSetu" <${process.env.EMAIL_USER}>`,
    to: email,
    subject,
    text: [title, text, link, ends, ignore].join('\n\n'),
    html: `
      <div lang="${code}" style="font-size:16px;line-height:1.6">
        <h2>${title}</h2>
        <p>${text}</p>
        <p><a href="${link}" style="
          display:inline-block;padding:14px 24px;
          background:#8a4b16;color:#fff;font-weight:bold;
          border-radius:12px;text-decoration:none;
        ">${button}</a></p>
        <p>${ends}</p>
        <p>${ignore}</p>
      </div>
    `
  });
}

module.exports = { canSendEmail, siteAddress, sendEmail };
