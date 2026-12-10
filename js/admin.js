/**
 * Админ-панель: полный CRUD + проверка роли
 */

let currentUser = null;

const userNameEl = document.getElementById("userName");
const logoutBtn = document.getElementById("logoutBtn");
const adminNotice = document.getElementById("adminNotice");
const adminContent = document.getElementById("adminContent");
const adminTableBody = document.getElementById("adminTableBody");
const totalScoresEl = document.getElementById("totalScores");
const totalPlayersEl = document.getElementById("totalPlayers");
const editModal = document.getElementById("editModal");
const editForm = document.getElementById("editForm");
const editClose = document.getElementById("editClose");

auth.onAuthStateChanged(async (user) => {
  currentUser = user;
  if (!user) {
    window.location.href = "index.html";
    return;
  }
  const profile = await db.collection("users").doc(user.uid).get().catch(() => null);
  userNameEl.textContent = profile && profile.exists && profile.data().nickname
    ? profile.data().nickname
    : user.email;
  if (user.email !== ADMIN_EMAIL) {
    adminNotice.textContent = "У вас нет прав администратора. Перенаправление...";
    setTimeout(() => (window.location.href = "index.html"), 2000);
    return;
  }
  adminNotice.hidden = true;
  adminContent.hidden = false;
  loadAdminData();
});

logoutBtn.addEventListener("click", () => {
  auth.signOut().then(() => (window.location.href = "index.html"));
});

async function loadAdminData() {
  try {
    const snapshot = await db.collection("scores").orderBy("score", "desc").get();
    const scores = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

    totalScoresEl.textContent = scores.length;
    const unique = new Set(scores.map((s) => s.playerName.toLowerCase()));
    totalPlayersEl.textContent = unique.size;

    adminTableBody.innerHTML = "";
    scores.forEach((item, index) => {
      const dateStr = item.createdAt
        ? new Date(item.createdAt.seconds * 1000).toLocaleDateString("ru-RU")
        : "—";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${index + 1}</td>
        <td>${escapeHtml(item.playerName)}</td>
        <td>${escapeHtml(item.game)}</td>
        <td class="score-value">${item.score.toLocaleString("ru-RU")}</td>
        <td>${dateStr}</td>
        <td class="actions">
          <button class="btn btn--outline btn--sm" data-edit="${item.id}">Изменить</button>
          <button class="btn btn--danger btn--sm" data-delete="${item.id}">Удалить</button>
        </td>
      `;
      adminTableBody.appendChild(tr);
    });

    // Edit handlers
    adminTableBody.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.addEventListener("click", () => openEdit(btn.dataset.edit, scores));
    });
    // Delete handlers
    adminTableBody.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteScore(btn.dataset.delete));
    });
  } catch (err) {
    console.error(err);
    alert("Ошибка загрузки данных");
  }
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function openEdit(id, scores) {
  const item = scores.find((s) => s.id === id);
  if (!item) return;
  document.getElementById("editId").value = id;
  document.getElementById("editName").value = item.playerName;
  document.getElementById("editGame").value = item.game;
  document.getElementById("editScore").value = item.score;
  editModal.hidden = false;
}

editClose.addEventListener("click", () => (editModal.hidden = true));
document.querySelector("#editModal .modal__overlay").addEventListener("click", () => {
  editModal.hidden = true;
});

editForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("editId").value;
  const playerName = document.getElementById("editName").value.trim();
  const game = document.getElementById("editGame").value.trim();
  const score = Number(document.getElementById("editScore").value);

  try {
    await db.collection("scores").doc(id).update({ playerName, game, score });
    editModal.hidden = true;
    loadAdminData();
  } catch (err) {
    alert("Ошибка обновления: " + err.message);
  }
});

async function deleteScore(id) {
  if (!confirm("Удалить этот рекорд?")) return;
  try {
    await db.collection("scores").doc(id).delete();
    loadAdminData();
  } catch (err) {
    alert("Ошибка удаления: " + err.message);
  }
}
