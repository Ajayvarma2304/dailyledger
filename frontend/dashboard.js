// Not logged in? Back to the login page.
if (!getToken()) {
  window.location.href = "index.html";
}

document.getElementById("logout").addEventListener("click", () => {
  clearToken();
  window.location.href = "index.html";
});

async function loadUser() {
  try {
    const me = await api("/auth/me");
    document.getElementById("user-email").textContent = me.email;
  } catch (err) {
    document.getElementById("user-email").textContent = err.message;
  }
}

loadUser();