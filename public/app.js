const statusEl = document.getElementById("status");
const tabs = document.querySelectorAll(".tab");
const panels = document.querySelectorAll(".tab-panel");

const signupForm = document.getElementById("signupForm");
const signupOtpForm = document.getElementById("signupOtpForm");
const loginForm = document.getElementById("loginForm");
const loginOtpForm = document.getElementById("loginOtpForm");

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.color = isError ? "#c20015" : "#c64052";
}

function setToken(token) {
  localStorage.setItem("auth_token", token);
}

function getToken() {
  return localStorage.getItem("auth_token");
}

async function request(path, options = {}) {
  const headers = options.headers || {};
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, {
    ...options,
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

function showSignupOtp(email) {
  signupForm.classList.add("hidden");
  signupOtpForm.classList.remove("hidden");
  signupOtpForm.elements.email.value = email;
}

function resetSignup() {
  signupForm.classList.remove("hidden");
  signupOtpForm.classList.add("hidden");
  signupOtpForm.reset();
}

function showLoginOtp(email) {
  loginForm.classList.add("hidden");
  loginOtpForm.classList.remove("hidden");
  loginOtpForm.elements.email.value = email;
}

function resetLogin() {
  loginForm.classList.remove("hidden");
  loginOtpForm.classList.add("hidden");
  loginOtpForm.reset();
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("active"));
    panels.forEach((p) => p.classList.add("hidden"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.remove("hidden");
    setStatus("");
    resetSignup();
    resetLogin();
  });
});

signupForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setStatus("Sending OTP...");
  const form = e.currentTarget;
  const body = Object.fromEntries(new FormData(form).entries());
  try {
    await request("/api/signup-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setStatus("OTP sent. Enter the code to finish signup.");
    showSignupOtp(body.email);
  } catch (err) {
    setStatus(err.message, true);
  }
});

signupOtpForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setStatus("Verifying OTP...");
  const form = e.currentTarget;
  const body = Object.fromEntries(new FormData(form).entries());
  try {
    await request("/api/signup-verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setStatus("Signup complete. Please log in.");
    signupForm.reset();
    resetSignup();
    const loginTab = document.querySelector('.tab[data-tab="login"]');
    loginTab.click();
  } catch (err) {
    setStatus(err.message, true);
  }
});

loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setStatus("Sending OTP...");
  const form = e.currentTarget;
  const body = Object.fromEntries(new FormData(form).entries());
  try {
    await request("/api/login-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setStatus("OTP sent. Enter the code to log in.");
    showLoginOtp(body.email);
  } catch (err) {
    setStatus(err.message, true);
  }
});

loginOtpForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  setStatus("Verifying OTP...");
  const form = e.currentTarget;
  const body = Object.fromEntries(new FormData(form).entries());
  try {
    const data = await request("/api/login-verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setToken(data.token);
    setStatus("Logged in.");
    loginForm.reset();
    resetLogin();
    window.location.assign("/home.html");
  } catch (err) {
    setStatus(err.message, true);
  }
});
