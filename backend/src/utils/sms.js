const SMS_PROVIDER = (process.env.SMS_PROVIDER || 'console').toLowerCase();

async function sendViaSparrow(phone, otp) {
  const token = process.env.SPARROW_SMS_TOKEN;
  const from = process.env.SPARROW_SMS_FROM || 'InfoAlert';
  if (!token) throw new Error('SPARROW_SMS_TOKEN is not configured.');

  const text = `Your HussHunxa verification code is ${otp}. Valid for 2 minutes.`;
  const url = new URL('https://api.sparrowsms.com/v2/sms/');
  url.searchParams.set('token', token);
  url.searchParams.set('from', from);
  url.searchParams.set('to', phone.replace(/^\+/, ''));
  url.searchParams.set('text', text);

  const res = await fetch(url.toString(), { method: 'POST' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || (data.response_code && data.response_code !== 200)) {
    throw new Error(data.response || data.message || `Sparrow SMS failed (${res.status})`);
  }
}

async function sendViaTwilio(phone, otp) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !authToken || !from) {
    throw new Error('Twilio credentials are not configured.');
  }

  const body = new URLSearchParams({
    To: phone.startsWith('+') ? phone : `+${phone}`,
    From: from,
    Body: `Your HussHunxa verification code is ${otp}. Valid for 2 minutes.`,
  });

  const auth = Buffer.from(`${sid}:${authToken}`).toString('base64');
  const res = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body,
    }
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Twilio SMS failed (${res.status})`);
  }
}

async function sendOtpSms(phone, otp) {
  if (SMS_PROVIDER === 'sparrow') {
    return sendViaSparrow(phone, otp);
  }
  if (SMS_PROVIDER === 'twilio') {
    return sendViaTwilio(phone, otp);
  }

  // Dev/local fallback: no external SMS gateway configured
  if (process.env.NODE_ENV === 'production') {
    throw new Error('SMS_PROVIDER is not configured for production.');
  }
  console.log(`[DEV OTP] ${phone} -> ${otp} (valid 2 minutes)`);
}

module.exports = { sendOtpSms };