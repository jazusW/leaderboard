/**
 * Лидерборд игроков — основной скрипт
 * CRUD + Auth + Фильтры + Сортировка
 */

let currentUser = null;
let currentNickname = "";
let allScores = [];
let authMode = "login";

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
const authNickname = document.getElementById("authNickname");
const nicknameGroup = document.getElementById("nicknameGroup");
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
auth.onAuthStateChanged(async (user) => {
  currentUser = user;
  currentNickname = "";

  if (user) {
    try {
      const profile = await db.collection("users").doc(user.uid).get();
      currentNickname = profile.exists && profile.data().nickname
        ? profile.data().nickname
        : (user.email ? user.email.split("@")[0] : "Игрок");
    } catch (err) {
      console.error("Не удалось загрузить профиль:", err);
      currentNickname = user.email ? user.email.split("@")[0] : "Игрок";
    }
  }

  updateUI();
});

function updateUI() {
  const authOnly = document.querySelectorAll(".auth-only");
  const adminOnly = document.querySelectorAll(".admin-only");

  if (currentUser) {
    loginBtn.hidden = true;
    loginBtn.style.setProperty("display", "none", "important");
    registerBtn.hidden = true;
    registerBtn.style.setProperty("display", "none", "important");
    userMenu.hidden = false;
    userMenu.style.setProperty("display", "flex", "important");
    userNameEl.textContent = currentNickname || "Игрок";
    authOnly.forEach((el) => (el.hidden = false));

    const isAdmin = currentUser.email === ADMIN_EMAIL;
    adminOnly.forEach((el) => (el.hidden = !isAdmin));
  } else {
    loginBtn.hidden = false;
    loginBtn.style.removeProperty("display");
    registerBtn.hidden = false;
    registerBtn.style.removeProperty("display");
    userMenu.hidden = true;
    userMenu.style.setProperty("display", "none", "important");
    authOnly.forEach((el) => (el.hidden = true));
    adminOnly.forEach((el) => (el.hidden = true));
  }
}

// ---------- Modal ----------
function openModal(mode) {
  authMode = mode;
  authError.hidden = true;
  authForm.reset();
  const showNickname = mode === "register";
  nicknameGroup.hidden = !showNickname;
  nicknameGroup.style.setProperty("display", showNickname ? "flex" : "none", "important");
  authNickname.required = showNickname;
  if (!showNickname) authNickname.value = "";
  authEmail.placeholder = mode === "login"
    ? "Введите email или никнейм"
    : "Введите email";
  authEmail.autocomplete = mode === "login" ? "username" : "email";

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

  const identifier = authEmail.value.trim();
  const password = authPassword.value;
  const nickname = authNickname.value.trim();

  try {
    if (authMode === "login") {
      let email = identifier;

      // If the identifier is not an email, resolve the nickname to its email.
      if (!identifier.includes("@")) {
        const nicknameKey = normalizeNickname(identifier);
        const nicknameDoc = await db.collection("usernames").doc(nicknameKey).get();

        if (!nicknameDoc.exists) {
          throw { message: "Никнейм не найден. Проверьте написание или войдите по email." };
        }

        const nicknameData = nicknameDoc.data() || {};
        email = nicknameData.email || nicknameData.userEmail || nicknameData.authEmail || "";

        if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          throw { message: "Для этого никнейма не найдена корректная привязка email. Войдите по email или восстановите профиль никнейма в Firestore." };
        }
      }

      await auth.signInWithEmailAndPassword(email, password);
    } else {
      if (!isValidNickname(nickname)) {
        throw { message: "Никнейм: 3–24 символа. Разрешены буквы, цифры и _." };
      }
      if (!identifier.includes("@")) {
        throw { message: "При регистрации укажите действующий email." };
      }

      const nicknameKey = normalizeNickname(nickname);
      const nicknameRef = db.collection("usernames").doc(nicknameKey);
      const existingNickname = await nicknameRef.get();

      if (existingNickname.exists) {
        throw { message: "Этот никнейм уже занят. Выберите другой." };
      }

      const credential = await auth.createUserWithEmailAndPassword(identifier, password);
      try {
        await db.runTransaction(async (transaction) => {
          const freshNickname = await transaction.get(nicknameRef);
          if (freshNickname.exists) {
            throw new Error("Этот никнейм уже занят. Выберите другой.");
          }

          transaction.set(nicknameRef, {
            uid: credential.user.uid,
            email: credential.user.email,
          });
          transaction.set(db.collection("users").doc(credential.user.uid), {
            uid: credential.user.uid,
            email: credential.user.email,
            nickname,
            nicknameKey,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
        });
      } catch (profileError) {
        // Avoid leaving an account that has no reserved nickname.
        await credential.user.delete().catch(() => {});
        throw profileError;
      }

      // Refresh the visible profile immediately after the nickname reservation commits.
      currentUser = credential.user;
      currentNickname = nickname;
      updateUI();
    }

    closeModal();
  } catch (err) {
    console.error("Ошибка входа/регистрации:", err);
    if (err.code === "permission-denied" || /insufficient permissions/i.test(err.message || "")) {
      authError.textContent = "Firestore запретил чтение никнейма. Опубликуйте правила для коллекции usernames (см. firestore.rules).";
    } else {
      authError.textContent = err.message || translateError(err.code);
    }
    authError.hidden = false;
  }
});

function normalizeNickname(value) {
  return value.trim().toLocaleLowerCase("ru-RU");
}

function isValidNickname(value) {
  return /^[\p{L}\p{N}_]{3,24}$/u.test(value);
}

logoutBtn.addEventListener("click", () => auth.signOut());

function translateError(code) {
  const map = {
    "auth/email-already-in-use": "Email уже используется",
    "auth/invalid-email": "Некорректный email",
    "auth/weak-password": "Пароль слишком слабый (мин. 6 символов)",
    "auth/user-not-found": "Пользователь не найден",
    "auth/wrong-password": "Неверный пароль",
    "auth/invalid-credential": "Неверный email/никнейм или пароль",
  };
  return map[code] || "Ошибка: " + (code || "неизвестная ошибка");
}

// ---------- Load Scores (Read) ----------
async function loadScores() {
  try {
    const snapshot = await db.collection("scores").orderBy("score", "desc").get();
    allScores = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    renderTable();
  } catch (err) {
    console.error("Ошибка загрузки:", err);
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

  const q = searchInput.value.trim().toLowerCase();
  if (q) {
    data = data.filter((s) => (s.playerName || "").toLowerCase().includes(q));
  }

  const game = gameFilter.value;
  if (game) data = data.filter((s) => s.game === game);

  const sort = sortSelect.value;
  data.sort((a, b) => {
    switch (sort) {
      case "score-desc": return b.score - a.score;
      case "score-asc": return a.score - b.score;
      case "date-desc": return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
      case "name-asc": return (a.playerName || "").localeCompare(b.playerName || "", "ru");
      default: return b.score - a.score;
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
      <td>${escapeHtml(item.playerName || "Игрок")}</td>
      <td>${escapeHtml(item.game || "")}</td>
      <td class="score-value">${Number(item.score || 0).toLocaleString("ru-RU")}</td>
      <td>${dateStr}</td>
    `;
    leaderboardBody.appendChild(tr);
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = String(str ?? "");
  return div.innerHTML;
}

searchInput.addEventListener("input", renderTable);
gameFilter.addEventListener("change", renderTable);
sortSelect.addEventListener("change", renderTable);

// ---------- Add Score (Create) ----------
scoreForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;

  const game = document.getElementById("gameTitle").value;
  const score = Number(document.getElementById("scoreValue").value);
  if (!game || !Number.isFinite(score) || score < 1) return;

  try {
    const nickname = (currentNickname || "").trim();
    if (!nickname) {
      throw new Error("Не удалось определить никнейм аккаунта. Выйдите и войдите снова.");
    }

    await db.collection("scores").add({
      playerName: nickname,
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
burger.addEventListener("click", () => nav.classList.toggle("open"));

// ---------- Init ----------
loadScores();
