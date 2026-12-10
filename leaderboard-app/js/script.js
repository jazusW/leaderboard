/**
 * Лидерборд игроков — основной скрипт
 * CRUD + Auth + Фильтры + Сортировка
 */

// ---------- State ----------
let currentUser = null;
let allScores = [];
let authMode = "login"; // login | register

// ---------- DOM ----------
const loginBtn = document.getElementById("loginBtn");
const registerBtn = document.getElementById("registerBtn");
const logoutBtn = document.getElementById("logoutBtn");
const userMenu = document.getElementById("userMenu");
const userNameEl = document.getElementById("userName");
const authModal = document.getElementById("authModal");
const modalTitle = document.getElementById("modalTitle");
const authForm = document.getElementById("authForm");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authError = document.getElementById("authError");
const authSubmit = document.getElementById("authSubmit");
const switchMode = document.getElementById("switchMode");
const switchText = document.getElementById("switchText");
const modalClose = document.getElementById("modalClose");
const scoreForm = document.getElementById("scoreForm");
const searchInput = document.getElementById("searchInput");
const gameFilter = document.getElementById("gameFilter");
const sortSelect = document.getElementById("sortSelect");
const leaderboardBody = document.getElementById("leaderboardBody");
const emptyState = document.getElementById("emptyState");
const burger = document.getElementById("burger");
const nav = document.getElementById("nav");

// ---------- Auth State ----------
auth.onAuthStateChanged((user) => {
  currentUser = user;
  updateUI();
});

function updateUI() {
  const authOnly = document.querySelectorAll(".auth-only");
  const adminOnly = document.querySelectorAll(".admin-only");

  if (currentUser) {
    loginBtn.hidden = true;
    registerBtn.hidden = true;
    userMenu.hidden = false;
    userNameEl.textContent = currentUser.email.split("@")[0];
    authOnly.forEach((el) => (el.hidden = false));

    const isAdmin = currentUser.email === ADMIN_EMAIL;
    adminOnly.forEach((el) => (el.hidden = !isAdmin));
  } else {
    loginBtn.hidden = false;
    registerBtn.hidden = false;
    userMenu.hidden = true;
    authOnly.forEach((el) => (el.hidden = true));
    adminOnly.forEach((el) => (el.hidden = true));
  }
}

// ---------- Modal ----------
function openModal(mode) {
  authMode = mode;
  authError.hidden = true;
  authForm.reset();
  if (mode === "login") {
    modalTitle.textContent = "Вход";
    authSubmit.textContent = "Войти";
    switchText.textContent = "Нет аккаунта?";
    switchMode.textContent = "Зарегистрироваться";
  } else {
    modalTitle.textContent = "Регистрация";
    authSubmit.textContent = "Создать аккаунт";
    switchText.textContent = "Уже есть аккаунт?";
    switchMode.textContent = "Войти";
  }
  authModal.hidden = false;
}

function closeModal() {
  authModal.hidden = true;
}

loginBtn.addEventListener("click", () => openModal("login"));
registerBtn.addEventListener("click", () => openModal("register"));
modalClose.addEventListener("click", closeModal);
document.querySelector(".modal__overlay").addEventListener("click", closeModal);

switchMode.addEventListener("click", () => {
  openModal(authMode === "login" ? "register" : "login");
});

// ---------- Auth Submit ----------
authForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  authError.hidden = true;
  const email = authEmail.value.trim();
  const password = authPassword.value;

  try {
    if (authMode === "login") {
      await auth.signInWithEmailAndPassword(email, password);
    } else {
      await auth.createUserWithEmailAndPassword(email, password);
    }
    closeModal();
  } catch (err) {
    authError.textContent = translateError(err.code);
    authError.hidden = false;
  }
});

logoutBtn.addEventListener("click", () => auth.signOut());

function translateError(code) {
  const map = {
    "auth/email-already-in-use": "Email уже используется",
    "auth/invalid-email": "Некорректный email",
    "auth/weak-password": "Пароль слишком слабый (мин. 6 символов)",
    "auth/user-not-found": "Пользователь не найден",
    "auth/wrong-password": "Неверный пароль",
    "auth/invalid-credential": "Неверный email или пароль",
  };
  return map[code] || "Ошибка: " + code;
}

// ---------- Load Scores (Read) ----------
async function loadScores() {
  try {
    const snapshot = await db.collection("scores").orderBy("score", "desc").get();
    allScores = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    renderTable();
  } catch (err) {
    console.error("Ошибка загрузки:", err);
    // Если нет индекса — fallback без orderBy
    try {
      const snapshot = await db.collection("scores").get();
      allScores = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      renderTable();
    } catch (e2) {
      console.error(e2);
    }
  }
}

// ---------- Render + Sort + Filter ----------
function renderTable() {
  let data = [...allScores];

  // Search
  const q = searchInput.value.trim().toLowerCase();
  if (q) {
    data = data.filter((s) => s.playerName.toLowerCase().includes(q));
  }

  // Game filter
  const game = gameFilter.value;
  if (game) {
    data = data.filter((s) => s.game === game);
  }

  // Sort
  const sort = sortSelect.value;
  data.sort((a, b) => {
    switch (sort) {
      case "score-desc":
        return b.score - a.score;
      case "score-asc":
        return a.score - b.score;
      case "date-desc":
        return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      case "name-asc":
        return a.playerName.localeCompare(b.playerName, "ru");
      default:
        return b.score - a.score;
    }
  });

  leaderboardBody.innerHTML = "";
  if (data.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  data.forEach((item, index) => {
    const rank = index + 1;
    const rankClass = rank <= 3 ? `rank rank--${rank}` : "rank";
    const dateStr = item.createdAt
      ? new Date(item.createdAt.seconds * 1000).toLocaleDateString("ru-RU")
      : "—";

    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td class="${rankClass}">${rank}</td>
      <td>${escapeHtml(item.playerName)}</td>
      <td>${escapeHtml(item.game)}</td>
      <td class="score-value">${item.score.toLocaleString("ru-RU")}</td>
      <td>${dateStr}</td>
    `;
    leaderboardBody.appendChild(tr);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

searchInput.addEventListener("input", renderTable);
gameFilter.addEventListener("change", renderTable);
sortSelect.addEventListener("change", renderTable);

// ---------- Add Score (Create) ----------
scoreForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const playerName = document.getElementById("playerName").value.trim();
  const game = document.getElementById("gameTitle").value;
  const score = Number(document.getElementById("scoreValue").value);

  if (!playerName || !game || !score) return;

  try {
    await db.collection("scores").add({
      playerName,
      game,
      score,
      userId: currentUser.uid,
      userEmail: currentUser.email,
      createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    });
    scoreForm.reset();
    await loadScores();
    alert("Рекорд успешно добавлен!");
  } catch (err) {
    console.error(err);
    alert("Ошибка при добавлении: " + err.message);
  }
});

// ---------- Burger menu ----------
burger.addEventListener("click", () => {
  nav.classList.toggle("open");
});

// ---------- Init ----------
loadScores();
