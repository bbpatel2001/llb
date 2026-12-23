interface PasswordResetEmailInput {
  to: string;
  name: string;
  resetUrl: string;
}

interface VerificationEmailInput {
  to: string;
  name: string;
  verifyUrl: string;
}

type EmailProvider = 'brevo' | 'resend';

function parseSender(from: string): { email: string; name?: string } {
  const match = from.match(/^\s*([^<]+?)\s*<([^>]+)>\s*$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  const email = from.trim();
  const fromName = process.env.MAIL_FROM_NAME?.trim();
  return fromName ? { name: fromName, email } : { email };
}

function resolveEmailProvider(): EmailProvider {
  const configured = process.env.EMAIL_PROVIDER?.trim().toLowerCase();
  if (configured === 'brevo' || configured === 'resend') {
    return configured;
  }
  if (process.env.BREVO_API_KEY) {
    return 'brevo';
  }
  return 'resend';
}

interface EmailPayload {
  to: string;
  toName?: string;
  subject: string;
  text: string;
  html: string;
}

async function sendViaBrevo({ to, toName, subject, text, html }: EmailPayload): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!apiKey || !from) {
    throw new Error('Brevo email is not configured (missing BREVO_API_KEY or MAIL_FROM)');
  }

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: parseSender(from),
      to: [toName ? { email: to, name: toName } : { email: to }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });

  if (!response.ok) {
    throw new Error(`Brevo email provider returned ${response.status}`);
  }
}

async function sendViaResend({ to, subject, text, html }: EmailPayload): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!apiKey || !from) {
    throw new Error('Password reset email is not configured');
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject,
      text,
      html,
    }),
  });

  if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
}

export async function sendEmail(payload: EmailPayload): Promise<void> {
  const provider = resolveEmailProvider();
  if (provider === 'brevo') {
    await sendViaBrevo(payload);
    return;
  }
  await sendViaResend(payload);
}

export async function sendPasswordResetEmail({ to, name, resetUrl }: PasswordResetEmailInput): Promise<void> {
  await sendEmail({
    to,
    toName: name,
    subject: 'Reset your LLB Platform password',
    text: `Hello ${name},\n\nUse this link to reset your LLB Platform password. It expires in 30 minutes:\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `<p>Hello ${name},</p><p>Use the link below to reset your LLB Platform password. It expires in 30 minutes.</p><p><a href="${resetUrl}">Reset password</a></p><p>If you did not request this, you can ignore this email.</p>`,
  });
}

export async function sendVerificationEmail({ to, name, verifyUrl }: VerificationEmailInput): Promise<void> {
  await sendEmail({
    to,
    toName: name,
    subject: 'Verify your LLB Platform email address',
    text: `Hello ${name},\n\nThank you for registering on LLB Platform. Please verify your email address to activate your account. This link expires in 24 hours:\n${verifyUrl}\n\nIf you did not create this account, you can ignore this email.`,
    html: `<p>Hello ${name},</p><p>Thank you for registering on LLB Platform. Please click the link below to verify your email address and activate your account. This link expires in 24 hours.</p><p><a href="${verifyUrl}">Verify email address</a></p><p>If you did not create this account, you can ignore this email.</p>`,
  });
}
