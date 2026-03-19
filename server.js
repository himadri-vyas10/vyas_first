import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { MongoClient, ObjectId } from "mongodb";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import nodemailer from "nodemailer";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const BASE_URL = process.env.BASE_URL || `http://localhost:${PORT}`;
const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";
const MONGODB_URI = process.env.MONGODB_URI || "";
const MONGODB_DB = process.env.MONGODB_DB || "btg_demo";
const USERS_COLLECTION = "users";
const PENDING_SIGNUPS_COLLECTION = "pending_signups";
const SMTP_HOST = process.env.SMTP_HOST || "";
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const SMTP_FROM = process.env.SMTP_FROM || "no-reply@example.com";

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

let usersCollection;
let pendingSignupsCollection;
let mailer;

async function initDb() {
  if (!MONGODB_URI) {
    throw new Error("MONGODB_URI is required");
  }
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(MONGODB_DB);
  usersCollection = db.collection(USERS_COLLECTION);
  await usersCollection.createIndex({ email: 1 }, { unique: true });
  pendingSignupsCollection = db.collection(PENDING_SIGNUPS_COLLECTION);
  await pendingSignupsCollection.createIndex({ email: 1 }, { unique: true });

  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    mailer = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
}

function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

async function sendOtpEmail(to, otp, context) {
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

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name || "" },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) {
    return res.status(401).json({ error: "Missing token" });
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    return next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

app.post("/api/signup-request", async (req, res) => {
  try {
    const { email, password, name } = req.body || {};
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const normalizedEmail = email.toLowerCase();
    const existing = await usersCollection.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ error: "Email already in use" });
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
    return res.json({ ok: true });
  } catch (err) {
    console.error("signup-request error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/signup-verify", async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP required" });
    }

    const normalizedEmail = email.toLowerCase();
    const pending = await pendingSignupsCollection.findOne({
      email: normalizedEmail,
      otp_expires: { $gt: new Date() },
    });
    if (!pending) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    const ok = await bcrypt.compare(otp, pending.otp_hash);
    if (!ok) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    const result = await usersCollection.insertOne({
      email: normalizedEmail,
      name: pending.name,
      password_hash: pending.password_hash,
      created_at: new Date(),
    });

    await pendingSignupsCollection.deleteOne({ _id: pending._id });

    const user = { id: result.insertedId.toString(), email: normalizedEmail, name: pending.name };
    return res.status(201).json({ user });
  } catch (err) {
    console.error("signup-verify error:", err);
    if (err && err.code === 11000) {
      return res.status(409).json({ error: "Email already in use" });
    }
    return res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/login-request", async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }

    const normalizedEmail = email.toLowerCase();
    const userRow = await usersCollection.findOne({ email: normalizedEmail });

    if (!userRow) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const ok = await bcrypt.compare(password, userRow.password_hash);
    if (!ok) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const otp = generateOtp();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 1000 * 60 * 10);

    await usersCollection.updateOne(
      { _id: userRow._id },
      { $set: { login_otp_hash: otpHash, login_otp_expires: expiresAt } }
    );

    await sendOtpEmail(normalizedEmail, otp, "login");
    return res.json({ ok: true });
  } catch (err) {
    console.error("login-request error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/login-verify", async (req, res) => {
  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP required" });
    }

    const normalizedEmail = email.toLowerCase();
    const userRow = await usersCollection.findOne({
      email: normalizedEmail,
      login_otp_expires: { $gt: new Date() },
    });
    if (!userRow || !userRow.login_otp_hash) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
    }

    const ok = await bcrypt.compare(otp, userRow.login_otp_hash);
    if (!ok) {
      return res.status(400).json({ error: "Invalid or expired OTP" });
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
    return res.json({ user, token });
  } catch (err) {
    console.error("login-verify error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/forgot-password", async (req, res) => {
  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    const normalizedEmail = email.toLowerCase();
    const userRow = await usersCollection.findOne({ email: normalizedEmail });
    if (!userRow) {
      return res.json({ ok: true });
    }

    const token = crypto.randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 1000 * 60 * 30);
    await usersCollection.updateOne(
      { _id: userRow._id },
      { $set: { reset_token: token, reset_token_expires: expiresAt } }
    );

    if (mailer) {
      const resetUrl = `${BASE_URL}/reset.html?token=${token}&email=${encodeURIComponent(
        normalizedEmail
      )}`;
      await mailer.sendMail({
        from: SMTP_FROM,
        to: normalizedEmail,
        subject: "Reset your password",
        text: `Reset your password: ${resetUrl}`,
        html: `<p>Reset your password:</p><p><a href=\"${resetUrl}\">${resetUrl}</a></p>`,
      });
    }

    return res.json({ ok: true });
  } catch (err) {
    console.error("forgot-password error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/reset-password", async (req, res) => {
  try {
    const { email, token, password } = req.body || {};
    if (!email || !token || !password) {
      return res.status(400).json({ error: "Email, token, and password required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters" });
    }

    const normalizedEmail = email.toLowerCase();
    const userRow = await usersCollection.findOne({
      email: normalizedEmail,
      reset_token: token,
      reset_token_expires: { $gt: new Date() },
    });
    if (!userRow) {
      return res.status(400).json({ error: "Invalid or expired token" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    await usersCollection.updateOne(
      { _id: userRow._id },
      {
        $set: { password_hash: passwordHash },
        $unset: { reset_token: "", reset_token_expires: "" },
      }
    );

    return res.json({ ok: true });
  } catch (err) {
    console.error("reset-password error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/me", authMiddleware, async (req, res) => {
  return res.json({ user: req.user });
});

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to init DB", err);
    process.exit(1);
  });
