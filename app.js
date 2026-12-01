
const API_BASE_URL = "https://perfumeria-api-5qfn.onrender.com/api/v1/demo";

const itemForm = document.getElementById("item-form");
const titleInput = document.getElementById("title-input");
const descriptionInput = document.getElementById("description-input");
const searchInput = document.getElementById("search-input");
const filterButtons = document.querySelectorAll("[data-filter]");

const pendingList = document.getElementById("pending-list");
const doneList = document.getElementById("done-list");
const colPending = document.getElementById("col-pending");
const colDone = document.getElementById("col-done");
const countPending = document.getElementById("count-pending");
const countDone = document.getElementById("count-done");
const emptyMessage = document.getElementById("empty-message");
const statusEl = document.getElementById("status");

const editModal = document.getElementById("edit-modal");
const editForm = document.getElementById("edit-form");
const editIdInput = document.getElementById("edit-id");
const editTitleInput = document.getElementById("edit-title");
const editDescriptionInput = document.getElementById("edit-description");

let allItems = [];
let activeFilter = "all";
let noticeTimeout = null;

function setNotice(text, type = "info", autoClear = false) {
  clearTimeout(noticeTimeout);
  statusEl.textContent = text;
  statusEl.className = `status status--${type}`;
  statusEl.hidden = false;
  if (autoClear) {
    noticeTimeout = setTimeout(() => {
      statusEl.hidden = true;
    }, 3000);
  }
}

function clearNotice() {
  statusEl.hidden = true;
}

async function callApi(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });

  if (!res.ok) {
    let msg = `Error ${res.status}`;
    try {
      const payload = await res.json();
      msg = payload.message || msg;
    } catch (_) {
      /* sin cuerpo JSON */
    }
    throw new Error(msg);
  }

  if (res.status === 204) return null;
  const raw = await res.text();
  return raw ? JSON.parse(raw) : null;
}

function sanitizeText(str) {
  const helper = document.createElement("div");
  helper.textContent = str ?? "";
  return helper.innerHTML;
}

function buildRow(item) {
  const li = document.createElement("li");
  li.className = `card-row${item.isDone ? " card-row--done" : ""}`;
  li.dataset.id = item._id;

  li.innerHTML = `
    <input type="checkbox" class="card-row__check" ${item.isDone ? "checked" : ""} />
    <div class="card-row__content">
      <div class="card-row__title">${sanitizeText(item.title)}</div>
      ${item.description ? `<p class="card-row__desc">${sanitizeText(item.description)}</p>` : ""}
    </div>
    <div class="card-row__actions">
      <button type="button" class="action-btn" data-action="edit" title="Editar">✎</button>
      <button type="button" class="action-btn action-btn--del" data-action="delete" title="Eliminar">✕</button>
    </div>
  `;
  return li;
}

function drawBoard() {
  const term = searchInput.value.trim().toLowerCase();

  const matching = allItems.filter((item) => {
    const matchesText =
      !term ||
      (item.title || "").toLowerCase().includes(term) ||
      (item.description || "").toLowerCase().includes(term);
    return matchesText;
  });

  const pending = matching.filter((item) => !item.isDone);
  const done = matching.filter((item) => item.isDone);

  const totalPending = allItems.filter((item) => !item.isDone).length;
  const totalDone = allItems.filter((item) => item.isDone).length;
  countPending.textContent = totalPending;
  countDone.textContent = totalDone;

  pendingList.innerHTML = "";
  doneList.innerHTML = "";

  pending.forEach((item) => pendingList.appendChild(buildRow(item)));
  done.forEach((item) => doneList.appendChild(buildRow(item)));

  colPending.hidden = activeFilter === "done";
  colDone.hidden = activeFilter === "pending";

  const visibleCount =
    activeFilter === "pending"
      ? pending.length
      : activeFilter === "done"
      ? done.length
      : pending.length + done.length;

  emptyMessage.hidden = visibleCount !== 0;
}

async function fetchItems(keepBanner = false) {
  if (!API_BASE_URL || API_BASE_URL.startsWith("PEGA_AQUI")) {
    setNotice("Falta configurar API_BASE_URL en app.js con el enlace de tu amiga.", "error");
    return;
  }

  try {
    if (!keepBanner) clearNotice();
    const data = await callApi(API_BASE_URL);
    allItems = Array.isArray(data) ? data : data?.data || [];
    drawBoard();
  } catch (err) {
    setNotice(`No se pudo cargar la información: ${err.message}`, "error");
  }
}

itemForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  if (!title) return;

  const btn = itemForm.querySelector("button[type=submit]");
  btn.disabled = true;

  try {
    await callApi(API_BASE_URL, {
      method: "POST",
      body: JSON.stringify({ title, description }),
    });
    titleInput.value = "";
    descriptionInput.value = "";
    titleInput.focus();
    setNotice("Guardado correctamente.", "ok", true);
    await fetchItems(true);
  } catch (err) {
    setNotice(`No se pudo guardar: ${err.message}`, "error");
  } finally {
    btn.disabled = false;
  }
});

async function onListClick(e) {
  const row = e.target.closest(".card-row");
  if (!row) return;
  const id = row.dataset.id;

  const check = e.target.closest(".card-row__check");
  if (check) {
    try {
      await callApi(`${API_BASE_URL}/${id}`, {
        method: "PUT",
        body: JSON.stringify({ isDone: check.checked }),
      });
      await fetchItems();
    } catch (err) {
      check.checked = !check.checked;
      setNotice(`No se pudo actualizar el estado: ${err.message}`, "error");
    }
    return;
  }

  const actionBtn = e.target.closest("[data-action]");
  if (!actionBtn) return;

  if (actionBtn.dataset.action === "delete") {
    if (!confirm("¿Eliminar este elemento?")) return;
    try {
      await callApi(`${API_BASE_URL}/${id}`, { method: "DELETE" });
      setNotice("Elemento eliminado.", "ok", true);
      await fetchItems(true);
    } catch (err) {
      setNotice(`No se pudo eliminar: ${err.message}`, "error");
    }
  }

  if (actionBtn.dataset.action === "edit") {
    const currentTitle = row.querySelector(".card-row__title").textContent;
    const currentDescEl = row.querySelector(".card-row__desc");
    openModal(id, currentTitle, currentDescEl ? currentDescEl.textContent : "");
  }
}

pendingList.addEventListener("click", onListClick);
doneList.addEventListener("click", onListClick);

function openModal(id, title, description) {
  editIdInput.value = id;
  editTitleInput.value = title;
  editDescriptionInput.value = description;
  editModal.hidden = false;
  editTitleInput.focus();
}

function closeModal() {
  editModal.hidden = true;
  editForm.reset();
}

editModal.querySelectorAll("[data-close-modal]").forEach((el) => {
  el.addEventListener("click", closeModal);
});

editForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = editIdInput.value;
  const title = editTitleInput.value.trim();
  const description = editDescriptionInput.value.trim();
  if (!title) return;

  try {
    await callApi(`${API_BASE_URL}/${id}`, {
      method: "PUT",
      body: JSON.stringify({ title, description }),
    });
    closeModal();
    setNotice("Cambios guardados.", "ok", true);
    await fetchItems(true);
  } catch (err) {
    setNotice(`No se pudo editar: ${err.message}`, "error");
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !editModal.hidden) closeModal();
});

searchInput.addEventListener("input", drawBoard);

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((b) => b.classList.remove("chip--active"));
    btn.classList.add("chip--active");
    activeFilter = btn.dataset.filter;
    drawBoard();
  });
});

fetchItems();