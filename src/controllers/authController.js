import {
  HttpError,
  forgotPassword,
  loginRequest,
  loginVerify,
  resetPassword,
  signupRequest,
  signupVerify,
} from "../services/authService.js";

function handleError(res, err) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  console.error("auth controller error:", err);
  return res.status(500).json({ error: "Server error" });
}

export async function signupRequestHandler(req, res) {
  try {
    const { email, password, name } = req.body || {};
    if (!name || !email || !password) {
      return res
        .status(400)
        .json({ error: "Name, email, and password required" });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }
    const result = await signupRequest({ email, password, name });
    return res.json(result);
  } catch (err) {
    return handleError(res, err);
  }
}

export async function signupVerifyHandler(req, res) {
  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP required" });
    }
    const result = await signupVerify({ email, otp });
    return res.status(201).json(result);
  } catch (err) {
    return handleError(res, err);
  }
}

export async function loginRequestHandler(req, res) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: "Email and password required" });
    }
    const result = await loginRequest({ email, password });
    return res.json(result);
  } catch (err) {
    return handleError(res, err);
  }
}

export async function loginVerifyHandler(req, res) {
  try {
    const { email, otp } = req.body || {};
    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP required" });
    }
    const result = await loginVerify({ email, otp });
    return res.json(result);
  } catch (err) {
    return handleError(res, err);
  }
}

export async function forgotPasswordHandler(req, res) {
  try {
    const { email } = req.body || {};
    if (!email) {
      return res.status(400).json({ error: "Email is required" });
    }
    const result = await forgotPassword({ email });
    return res.json(result);
  } catch (err) {
    return handleError(res, err);
  }
}

export async function resetPasswordHandler(req, res) {
  try {
    const { email, token, password } = req.body || {};
    if (!email || !token || !password) {
      return res
        .status(400)
        .json({ error: "Email, token, and password required" });
    }
    if (password.length < 8) {
      return res
        .status(400)
        .json({ error: "Password must be at least 8 characters" });
    }
    const result = await resetPassword({ email, token, password });
    return res.json(result);
  } catch (err) {
    return handleError(res, err);
  }
}
