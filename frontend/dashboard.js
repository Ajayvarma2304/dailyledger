// ---------- Formatting ----------
const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inrWhole = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 0 });
const money = (value) => inr.format(Number(value)); // ₹1,450.00
const moneyShort = (value) => (Number.isInteger(Number(value)) ? inrWhole : inr).format(Number(value)); // ₹1,450

const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }); // 3 Dec
const monthOnly = new Intl.DateTimeFormat("en-IN", { month: "long" }); // December
const monthYear = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }); // December 2026
const shortMonth = new Intl.DateTimeFormat("en-IN", { month: "short" }); // Dec

const CATEGORY_COLORS = {
  Food: "var(--cat-food)",
  Travel: "var(--cat-travel)",
  Rent: "var(--cat-rent)",
  Shopping: "var(--cat-shopping)",
  Bills: "var(--cat-bills)",
  Health: "var(--cat-health)",
  Entertainment: "var(--cat-entertainment)",
  Other: "var(--cat-other)",
};
const colorFor = (category) => CATEGORY_COLORS[category] || "var(--cat-other)";

// Build page elements safely (text is always inserted as text, never as HTML)
function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...[].concat(children));
  return node;
}

function dot(category) {
  const node = el("span", { className: "dot" });
  node.style.setProperty("--c", colorFor(category));
  return node;
}

// ---------- Dates ----------
function todayISO() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset()); // local date, not UTC
  return now.toISOString().slice(0, 10); // "2026-12-03"
}

function parseISODate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function dueDateIn(year, month, day) {
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(day, lastDay)); // due day 31 in February -> Feb 28
}

function nextDueDate(dueDay) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let due = dueDateIn(today.getFullYear(), today.getMonth(), dueDay);
  if (due < today) due = dueDateIn(today.getFullYear(), today.getMonth() + 1, dueDay);
  return due;
}

function daysUntil(date) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date - today) / 86400000);
}

function dueLabel(days) {
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due in ${days} days`;
}

function ordinal(n) {
  const suffixes = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (suffixes[(v - 20) % 10] || suffixes[v] || suffixes[0]);
}

// ---------- Messages (success messages fade after 3 s) ----------
const messageTimers = {};
function showMessage(id, text, type = "error") {
  const node = document.getElementById(id);
  node.textContent = text;
  node.className = `message ${type}`;
  clearTimeout(messageTimers[id]);
  if (type === "success") {
    messageTimers[id] = setTimeout(() => { node.textContent = ""; }, 3000);
  }
}

// ---------- Page elements ----------
const monthInput = document.getElementById("month");
const expenseForm = document.getElementById("expense-form");
const billForm = document.getElementById("bill-form");

// ---------- Drawing ----------
function renderSummary(summary) {
  const [y, m] = summary.month.split("-").map(Number);
  const monthDate = new Date(y, m - 1, 1);
  const isCurrentMonth = summary.month === todayISO().slice(0, 7);
  document.getElementById("hero-label").textContent = isCurrentMonth
    ? `Spent so far in ${monthOnly.format(monthDate)}`
    : `Spent in ${monthYear.format(monthDate)}`;

  document.getElementById("total").textContent = moneyShort(summary.total);

  const ribbon = document.getElementById("ribbon");
  const legend = document.getElementById("legend");
  ribbon.replaceChildren();
  legend.replaceChildren();
  document.getElementById("hero-empty").hidden = summary.by_category.length > 0;

  const total = Number(summary.total);
  const segments = [];

  for (const c of summary.by_category) {
    const segment = el("span", { title: `${c.category}: ${money(c.total)}` });
    segment.style.background = colorFor(c.category);
    ribbon.append(segment);
    segments.push([segment, Number(c.total)]);

    const percent = total ? Math.round((Number(c.total) / total) * 100) : 0;
    legend.append(
      el("li", {}, [
        dot(c.category),
        c.category,
        el("span", { className: "amount", textContent: moneyShort(c.total) }),
        el("span", { className: "pct", textContent: `${percent}%` }),
      ])
    );
  }

  // Let the browser draw the segments at zero width first, then grow them in
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      for (const [segment, value] of segments) segment.style.flexGrow = value;
    })
  );
}

function renderExpenses(expenses) {
  const list = document.getElementById("expense-list");
  list.replaceChildren();
  document.getElementById("expense-empty").hidden = expenses.length > 0;
  document.getElementById("expense-count").textContent = expenses.length
    ? `${expenses.length} ${expenses.length === 1 ? "expense" : "expenses"}`
    : "";

  for (const e of expenses) {
    const date = dayMonth.format(parseISODate(e.spent_on));
    const deleteBtn = el("button", { className: "btn-text", type: "button", textContent: "Delete" });
    deleteBtn.setAttribute("aria-label", `Delete ${e.note || e.category} expense`);
    deleteBtn.addEventListener("click", () => deleteExpense(e.id));

    list.append(
      el("li", { className: "expense-item" }, [
        dot(e.category),
        el("div", {}, [
          el("div", { className: "expense-title", textContent: e.note || e.category }),
          el("div", { className: "expense-sub", textContent: e.note ? `${e.category}, ${date}` : date }),
        ]),
        el("span", { className: "expense-amount", textContent: money(e.amount) }),
        deleteBtn,
      ])
    );
  }
}

function renderBills(bills) {
  const list = document.getElementById("bill-list");
  list.replaceChildren();
  document.getElementById("bill-empty").hidden = bills.length > 0;

  const sorted = bills
    .map((b) => {
      const due = nextDueDate(b.due_day);
      return { ...b, due, days: daysUntil(due) };
    })
    .sort((a, b) => a.days - b.days); // soonest first

  for (const b of sorted) {
    const deleteBtn = el("button", { className: "btn-text", type: "button", textContent: "Delete" });
    deleteBtn.setAttribute("aria-label", `Delete ${b.name} bill`);
    deleteBtn.addEventListener("click", () => deleteBill(b.id));

    list.append(
      el("li", { className: b.days <= 3 ? "bill-item urgent" : "bill-item" }, [
        el("div", { className: "date-tile" }, [
          el("span", { className: "day", textContent: b.due.getDate() }),
          el("span", { className: "mon", textContent: shortMonth.format(b.due) }),
        ]),
        el("div", {}, [
          el("div", { className: "bill-name", textContent: b.name }),
          el("div", { className: "bill-meta", textContent: `${money(b.amount)} on the ${ordinal(b.due_day)} of every month` }),
        ]),
        el("div", { className: "bill-right" }, [
          el("span", { className: "due", textContent: dueLabel(b.days) }),
          deleteBtn,
        ]),
      ])
    );
  }
}

// ---------- Talking to the API ----------
async function loadUser() {
  const me = await api("/auth/me");
  document.getElementById("user-email").textContent = me.email;
}

async function loadMonth() {
  const month = monthInput.value;
  if (!month) return;
  const [summary, expenses] = await Promise.all([
    api(`/expenses/summary?month=${month}`),
    api(`/expenses?month=${month}`),
  ]);
  renderSummary(summary);
  renderExpenses(expenses);
}

async function loadBills() {
  renderBills(await api("/bills"));
}

async function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;
  try {
    await api(`/expenses/${id}`, { method: "DELETE" });
    await loadMonth();
  } catch (err) {
    alert(err.message);
  }
}

async function deleteBill(id) {
  if (!confirm("Delete this bill?")) return;
  try {
    await api(`/bills/${id}`, { method: "DELETE" });
    await loadBills();
  } catch (err) {
    alert(err.message);
  }
}

// ---------- Buttons and forms ----------
document.getElementById("logout").addEventListener("click", () => {
  clearToken();
  window.location.href = "index.html";
});

monthInput.addEventListener("change", () => {
  showMessage("expense-message", "");
  loadMonth().catch((err) => alert(err.message));
});

expenseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const amountInput = document.getElementById("exp-amount");
  const body = {
    amount: amountInput.value,
    category: document.querySelector('input[name="category"]:checked').value,
    note: document.getElementById("exp-note").value.trim() || null,
    spent_on: document.getElementById("exp-date").value,
  };
  try {
    const saved = await api("/expenses", { method: "POST", body });
    amountInput.value = "";
    document.getElementById("exp-note").value = "";
    monthInput.value = saved.spent_on.slice(0, 7); // show the month the expense belongs to
    await loadMonth();
    showMessage("expense-message", "Expense added", "success");
    amountInput.focus(); // ready for the next one
  } catch (err) {
    showMessage("expense-message", err.message);
  }
});

billForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const body = {
    name: document.getElementById("bill-name").value.trim(),
    amount: document.getElementById("bill-amount").value,
    due_day: Number(document.getElementById("bill-day").value),
    is_recurring: true,
  };
  try {
    await api("/bills", { method: "POST", body });
    billForm.reset();
    billForm.closest("details").open = false;
    await loadBills();
    showMessage("bill-message", "Bill added", "success");
  } catch (err) {
    showMessage("bill-message", err.message);
  }
});

// ---------- Start ----------
if (!getToken()) {
  window.location.href = "index.html";
} else {
  monthInput.value = todayISO().slice(0, 7);
  document.getElementById("exp-date").value = todayISO();
  Promise.all([loadUser(), loadMonth(), loadBills()]).catch((err) => alert(err.message));
}