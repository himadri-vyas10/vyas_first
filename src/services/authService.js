import bcrypt from "bcryptjs";
import crypto from "crypto";
import { BASE_URL } from "../config/env.js";
import { getPendingSignupsCollection, getUsersCollection } from "../db/mongo.js";
import { generateOtp } from "../utils/otp.js";
import { sendOtpEmail, sendResetEmail } from "./emailService.js";
import { signToken } from "./tokenService.js";

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function signupRequest({ email, password, name }) {
  const normalizedEmail = email.toLowerCase();
  const usersCollection = getUsersCollection();
  const pendingSignupsCollection = getPendingSignupsCollection();

  const existing = await usersCollection.findOne({ email: normalizedEmail });
  if (existing) {
    throw new HttpError(409, "Email already in use");
  }

  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const passwordHash = await bcrypt.hash(password, 10);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 10);

  await pendingSignupsCollection.updateOne(
    { email: normalizedEmail },
    {
      $set: {
        email: normalizedEmail,
        name,
        password_hash: passwordHash,
        otp_hash: otpHash,
        otp_expires: expiresAt,
        created_at: new Date(),
      },
    },
    { upsert: true }
  );

  await sendOtpEmail(normalizedEmail, otp, "signup");
  return { ok: true };
}

export async function signupVerify({ email, otp }) {
  const normalizedEmail = email.toLowerCase();
  const usersCollection = getUsersCollection();
  const pendingSignupsCollection = getPendingSignupsCollection();

  const pending = await pendingSignupsCollection.findOne({
    email: normalizedEmail,
    otp_expires: { $gt: new Date() },
  });
  if (!pending) {
    throw new HttpError(400, "Invalid or expired OTP");
  }

  const ok = await bcrypt.compare(otp, pending.otp_hash);
  if (!ok) {
    throw new HttpError(400, "Invalid or expired OTP");
  }

  let result;
  try {
    result = await usersCollection.insertOne({
      email: normalizedEmail,
      name: pending.name,
      password_hash: pending.password_hash,
      created_at: new Date(),
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw new HttpError(409, "Email already in use");
    }
    throw err;
  }

  await pendingSignupsCollection.deleteOne({ _id: pending._id });

  return {
    user: {
      id: result.insertedId.toString(),
      email: normalizedEmail,
      name: pending.name,
    },
  };
}

export async function loginRequest({ email, password }) {
  const normalizedEmail = email.toLowerCase();
  const usersCollection = getUsersCollection();

  const userRow = await usersCollection.findOne({ email: normalizedEmail });
  if (!userRow) {
    throw new HttpError(401, "Invalid credentials");
  }

  const ok = await bcrypt.compare(password, userRow.password_hash);
  if (!ok) {
    throw new HttpError(401, "Invalid credentials");
  }

  const otp = generateOtp();
  const otpHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + 1000 * 60 * 10);

  await usersCollection.updateOne(
    { _id: userRow._id },
    { $set: { login_otp_hash: otpHash, login_otp_expires: expiresAt } }
  );

  await sendOtpEmail(normalizedEmail, otp, "login");
  return { ok: true };
}

export async function loginVerify({ email, otp }) {
  const normalizedEmail = email.toLowerCase();
  const usersCollection = getUsersCollection();

  const userRow = await usersCollection.findOne({
    email: normalizedEmail,
    login_otp_expires: { $gt: new Date() },
  });
  if (!userRow || !userRow.login_otp_hash) {
    throw new HttpError(400, "Invalid or expired OTP");
  }

  const ok = await bcrypt.compare(otp, userRow.login_otp_hash);
  if (!ok) {
    throw new HttpError(400, "Invalid or expired OTP");
  }

  await usersCollection.updateOne(
    { _id: userRow._id },
    { $unset: { login_otp_hash: "", login_otp_expires: "" } }
  );

  const user = {
    id: userRow._id.toString(),
    email: userRow.email,
    name: userRow.name || "",
  };
  const token = signToken(user);
  return { user, token };
}

export async function forgotPassword({ email }) {
  const normalizedEmail = email.toLowerCase();
  const usersCollection = getUsersCollection();

  const userRow = await usersCollection.findOne({ email: normalizedEmail });
  if (!userRow) {
    return { ok: true };
  }

  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 30);
  await usersCollection.updateOne(
    { _id: userRow._id },
    { $set: { reset_token: token, reset_token_expires: expiresAt } }
  );

  const resetUrl = `${BASE_URL}/reset.html?token=${token}&email=${encodeURIComponent(
    normalizedEmail
  )}`;
  await sendResetEmail(normalizedEmail, resetUrl);

  return { ok: true };
}

export async function resetPassword({ email, token, password }) {
  const normalizedEmail = email.toLowerCase();
  const usersCollection = getUsersCollection();

  const userRow = await usersCollection.findOne({
    email: normalizedEmail,
    reset_token: token,
    reset_token_expires: { $gt: new Date() },
  });
  if (!userRow) {
    throw new HttpError(400, "Invalid or expired token");
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await usersCollection.updateOne(
    { _id: userRow._id },
    {
      $set: { password_hash: passwordHash },
      $unset: { reset_token: "", reset_token_expires: "" },
    }
  );

  return { ok: true };
}
