import nodemailer from "nodemailer";
import { SMTP_FROM, SMTP_HOST, SMTP_PASS, SMTP_PORT, SMTP_USER } from "../config/env.js";

const mailer =
  SMTP_HOST && SMTP_USER && SMTP_PASS
    ? nodemailer.createTransport({
        host: SMTP_HOST,
        port: SMTP_PORT,
        secure: SMTP_PORT === 465,
        auth: { user: SMTP_USER, pass: SMTP_PASS },
      })
    : null;

export async function sendOtpEmail(to, otp, context) {
  if (!mailer) return;
  const subject =
    context === "signup" ? "Your signup code" : "Your login code";
  const text = `Your one-time code is: ${otp}`;
  await mailer.sendMail({
    from: SMTP_FROM,
    to,
    subject,
    text,
    html: `<p>Your one-time code is:</p><p><strong>${otp}</strong></p>`,
  });
}

export async function sendResetEmail(to, resetUrl) {
  if (!mailer) return;
  await mailer.sendMail({
    from: SMTP_FROM,
    to,
    subject: "Reset your password",
    text: `Reset your password: ${resetUrl}`,
    html: `<p>Reset your password:</p><p><a href=\"${resetUrl}\">${resetUrl}</a></p>`,
  });
}
