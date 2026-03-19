const statusEl = document.getElementById("status");
const form = document.getElementById("resetForm");

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.color = isError ? "#c20015" : "#c64052";
}

function getQueryParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    email: params.get("email") || "",
    token: params.get("token") || "",
  };
}

async function request(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

const { email, token } = getQueryParams();
if (email) form.elements.email.value = email;
if (token) form.elements.token.value = token;

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  setStatus("Updating password...");
  const body = Object.fromEntries(new FormData(form).entries());
  try {
    await request("/api/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    });
    setStatus("Password updated. You can now log in.");
    form.reset();
  } catch (err) {
    setStatus(err.message, true);
  }
});
