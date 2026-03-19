const profileEl = document.getElementById("profile");
const logoutBtn = document.getElementById("logout");

function setToken(token) {
  localStorage.setItem("auth_token", token);
}

function getToken() {
  return localStorage.getItem("auth_token");
}

function clearToken() {
  localStorage.removeItem("auth_token");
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

async function loadProfile() {
  try {
    const data = await request("/api/me");
    profileEl.textContent = `Hello ${data.user.name || data.user.email}`;
  } catch (err) {
    clearToken();
    window.location.assign("/");
  }
}

logoutBtn.addEventListener("click", () => {
  clearToken();
  window.location.assign("/");
});

loadProfile();
