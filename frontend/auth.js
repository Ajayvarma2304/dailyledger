// Already logged in? Skip straight to the dashboard.
if (getToken()) {
  window.location.href = "dashboard.html";
}

let mode = "login"; // "login" or "register"

const form = document.getElementById("auth-form");
const submitBtn = document.getElementById("submit-btn");
const message = document.getElementById("message");
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");

function showMessage(text, type = "error") {
  message.textContent = text;
  message.className = `message ${type}`;
}

function setMode(newMode) {
  mode = newMode;
  tabLogin.classList.toggle("active", mode === "login");
  tabRegister.classList.toggle("active", mode === "register");
  submitBtn.textContent = mode === "login" ? "Log in" : "Create account";
  showMessage("");
}

tabLogin.addEventListener("click", () => setMode("login"));
tabRegister.addEventListener("click", () => setMode("register"));

async function login(email, password) {
  clearToken();
  // OAuth2 login expects form data with "username" + "password"
  const body = new URLSearchParams({ username: email, password });
  const data = await api("/auth/login", { method: "POST", body });
  setToken(data.access_token);
  window.location.href = "dashboard.html";
}

form.addEventListener("submit", async (event) => {
  event.preventDefault(); // stop the browser from reloading the page
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  submitBtn.disabled = true;
  showMessage("");
  try {
    if (mode === "register") {
      await api("/auth/register", { method: "POST", body: { email, password } });
    }
    await login(email, password); // after sign-up, log in automatically
  } catch (err) {
    showMessage(err.message);
  } finally {
    submitBtn.disabled = false;
  }
});