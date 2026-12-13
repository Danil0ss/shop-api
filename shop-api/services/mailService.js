const nodemailer = require('nodemailer');
const { HttpError } = require('../lib/http');

let transport;

function mailTransport() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const user = process.env.SMTP_USER;
  const password = host === 'smtp.gmail.com'
    ? process.env.SMTP_PASS?.replace(/\s/g, '')
    : process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;
  if (!from || (host === 'smtp.gmail.com' || user || password) && !(user && password)) {
    throw new HttpError(503, 'Отправка кодов по почте пока не настроена.');
  }

  const port = Number(process.env.SMTP_PORT || 465);
  transport ||= nodemailer.createTransport({
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    requireTLS: host === 'smtp.gmail.com' && port !== 465,
    auth: user ? { user, pass: password } : undefined,
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 7000
  }, { from });

  return transport;
}

async function sendCodeWithEmailJS(email, code) {
  const {
    EMAILJS_SERVICE_ID: serviceId,
    EMAILJS_TEMPLATE_ID: templateId,
    EMAILJS_PUBLIC_KEY: publicKey,
    EMAILJS_PRIVATE_KEY: privateKey
  } = process.env;
  if (!serviceId || !templateId || !publicKey || !privateKey) {
    throw new HttpError(503, 'Отправка кодов по почте пока не настроена.');
  }

  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: serviceId,
        template_id: templateId,
        user_id: publicKey,
        accessToken: privateKey,
        template_params: { to_email: email, code }
      }),
      signal: AbortSignal.timeout(8000)
    });
    await response.body?.cancel();
    if (!response.ok) throw new Error('HTTP ' + response.status);
  } catch (error) {
    console.error('Ошибка EmailJS при отправке кода:', error.message);
    throw new HttpError(503, 'Не удалось отправить код. Попробуйте позже.');
  }
}

async function sendEmailCode({ email, id, purpose }, code) {
  if (process.env.MAIL_TRANSPORT === 'emailjs') {
    return sendCodeWithEmailJS(email, code);
  }

  const mailer = mailTransport();
  try {
    await mailer.sendMail({
      to: email,
      subject: purpose === 'register' ? 'Подтверждение регистрации в VOLT' : 'Код входа в VOLT',
      headers: { 'X-VOLT-Challenge': id },
      text: 'Код: ' + code + '\n\nОн действует 10 минут. Если вы не запрашивали код, проигнорируйте это письмо.'
    });
  } catch (error) {
    console.error('Ошибка SMTP при отправке кода:', error.code || error.name);
    throw new HttpError(503, 'Не удалось отправить код. Попробуйте позже.');
  }
}

module.exports = { sendEmailCode };
