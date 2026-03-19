const statusEl = document.getElementById("status");

function setStatus(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.color = isError ? "#c20015" : "#c64052";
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

document.getElementById("forgotForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  setStatus("Sending reset link...");
  const form = e.currentTarget;
  const body = Object.fromEntries(new FormData(form).entries());
  try {
    await request("/api/forgot-password", {
      method: "POST",
      body: JSON.stringify(body),
    });
    setStatus("If that email exists, a reset link has been sent.");
    form.reset();
  } catch (err) {
    setStatus(err.message, true);
  }
});
