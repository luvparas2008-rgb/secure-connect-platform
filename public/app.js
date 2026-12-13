let token = localStorage.getItem("secureConnectToken");
let socket;
let authMode = "login";
let toastTimer;

const authView = document.querySelector("#authView");
const appView = document.querySelector("#appView");

function toast(message) {
  const element = document.querySelector("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("show"), 2600);
}

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { ...options, headers });
  const body = await response.json();
  if (!response.ok) throw new Error(body.message || "Something went wrong.");
  return body;
}

function setAuthMode(mode) {
  authMode = mode;
  const signupMode = mode === "signup";
  document.querySelector("#showLogin").classList.toggle("active", !signupMode);
  document.querySelector("#showSignup").classList.toggle("active", signupMode);
  document.querySelector("#usernameWrap").hidden = !signupMode;
  document.querySelector("#authTitle").textContent = signupMode ? "Create your account" : "Sign in to your workspace";
  document.querySelector("#authSubtitle").textContent = signupMode ? "Start your secure private workspace." : "Enter your details to continue.";
  document.querySelector("#submitAuth span").textContent = signupMode ? "Create account" : "Sign in";
  document.querySelector("#password").autocomplete = signupMode ? "new-password" : "current-password";
}

document.querySelector("#showLogin").addEventListener("click", () => setAuthMode("login"));
document.querySelector("#showSignup").addEventListener("click", () => setAuthMode("signup"));

document.querySelector("#togglePassword").addEventListener("click", (event) => {
  const password = document.querySelector("#password");
  const reveal = password.type === "password";
  password.type = reveal ? "text" : "password";
  event.currentTarget.textContent = reveal ? "Hide" : "Show";
});

document.querySelector("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = document.querySelector("#submitAuth");
  submit.disabled = true;
  try {
    const payload = {
      email: document.querySelector("#email").value.trim(),
      password: document.querySelector("#password").value
    };
    let body;
    if (authMode === "signup") {
      payload.username = document.querySelector("#username").value.trim();
      body = await api("/api/auth/signup", { method: "POST", body: JSON.stringify(payload) });
      toast("Account created successfully");
    } else {
      body = await api("/api/auth/login", { method: "POST", body: JSON.stringify(payload) });
      toast("Welcome back");
    }
    token = body.token;
    localStorage.setItem("secureConnectToken", token);
    await startApp(body.user);
  } catch (error) {
    toast(error.message);
  } finally {
    submit.disabled = false;
  }
});

async function loadNotes() {
  const notes = await api("/api/notes");
  document.querySelector("#noteCount").textContent = notes.length;
  window.currentNotes = notes;
  renderNotes(notes);
}

function renderNotes(notes) {
  const container = document.querySelector("#notes");
  const empty = document.querySelector("#emptyNotes");
  container.innerHTML = "";
  empty.hidden = notes.length !== 0;
  container.hidden = notes.length === 0;

  for (const note of notes) {
    const card = document.createElement("article");
    card.className = "note-card";
    card.innerHTML = `
      <div class="note-meta">
        <span class="note-chip">Personal</span>
        <button class="delete-note" type="button" aria-label="Delete note" data-note-id="${note.id}">×</button>
      </div>
      <h3>${escapeHtml(note.title)}</h3>
      <p>${escapeHtml(note.content)}</p>
      <span class="note-date">${formatDate(note.updatedAt)}</span>`;
    container.append(card);
  }
  container.querySelectorAll(".delete-note").forEach((button) => {
    button.addEventListener("click", () => deleteNote(button.dataset.noteId));
  });
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

async function createNote(event) {
  event.preventDefault();
  try {
    await api("/api/notes", {
      method: "POST",
      body: JSON.stringify({
        title: document.querySelector("#noteTitle").value,
        content: document.querySelector("#noteContent").value
      })
    });
    closeNoteModal();
    document.querySelector("#noteForm").reset();
    await loadNotes();
    toast("Note saved");
  } catch (error) {
    toast(error.message);
  }
}

async function deleteNote(noteId) {
  try {
    await api(`/api/notes/${noteId}`, { method: "DELETE" });
    await loadNotes();
    toast("Note deleted");
  } catch (error) {
    toast(error.message);
  }
}

async function startApp(user) {
  authView.hidden = true;
  appView.hidden = false;
  document.querySelector("#profileName").textContent = user.username;
  document.querySelector("#profileRole").textContent = user.role;
  document.querySelector("#avatar").textContent = user.username.charAt(0).toUpperCase();
  await loadNotes();
  await loadChat();

  socket = io({ auth: { token } });
  socket.on("connect", () => socket.emit("join_room", "general"));
  socket.on("receive_message", addMessage);
  socket.on("connect_error", (error) => toast(error.message));
}

async function loadChat() {
  const messages = await api("/api/chat/messages");
  document.querySelector("#messages").innerHTML = "";
  messages.forEach(addMessage);
  scrollChat();
}

function addMessage(message) {
  const profileName = document.querySelector("#profileName").textContent;
  const own = message.username === profileName;
  const item = document.createElement("div");
  item.className = `message${own ? " own" : ""}`;
  item.innerHTML = `
    <div class="message-avatar">${escapeHtml(message.username.charAt(0).toUpperCase())}</div>
    <div class="message-body">
      <div class="message-meta">${escapeHtml(message.username)} · ${formatTime(message.createdAt)}</div>
      <div class="message-bubble">${escapeHtml(message.message)}</div>
    </div>`;
  document.querySelector("#messages").append(item);
  scrollChat();
}

function formatTime(value) {
  return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function scrollChat() {
  const messages = document.querySelector("#messages");
  messages.scrollTop = messages.scrollHeight;
}

function openNoteModal() {
  document.querySelector("#noteModal").hidden = false;
  document.querySelector("#noteTitle").focus();
}

function closeNoteModal() {
  document.querySelector("#noteModal").hidden = true;
}

document.querySelector("#openNoteModal").addEventListener("click", openNoteModal);
document.querySelector("#emptyCreate").addEventListener("click", openNoteModal);
document.querySelector("#closeNoteModal").addEventListener("click", closeNoteModal);
document.querySelector("#cancelNote").addEventListener("click", closeNoteModal);
document.querySelector("#noteForm").addEventListener("submit", createNote);

document.querySelectorAll(".nav-item").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-item").forEach((item) => item.classList.remove("active"));
    button.classList.add("active");
    const chat = button.dataset.view === "chat";
    document.querySelector("#notesView").hidden = chat;
    document.querySelector("#chatView").hidden = !chat;
    document.querySelector("#viewTitle").textContent = chat ? "Team Chat" : "My Notes";
    document.querySelector("#viewEyebrow").textContent = chat ? "Live workspace" : "Personal workspace";
    document.querySelector(".sidebar").classList.remove("open");
  });
});

document.querySelector("#chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#chatMessage");
  if (!socket || !input.value.trim()) return;
  socket.emit("send_message", { room: "general", message: input.value });
  input.value = "";
});

document.querySelector("#noteSearch").addEventListener("input", (event) => {
  const query = event.target.value.toLowerCase();
  renderNotes((window.currentNotes || []).filter((note) =>
    note.title.toLowerCase().includes(query) || note.content.toLowerCase().includes(query)
  ));
});

document.querySelector("#logout").addEventListener("click", () => {
  localStorage.removeItem("secureConnectToken");
  if (socket) socket.disconnect();
  token = null;
  appView.hidden = true;
  authView.hidden = false;
  setAuthMode("login");
});

document.querySelector("#mobileMenu").addEventListener("click", () => {
  document.querySelector(".sidebar").classList.toggle("open");
});

if (token) {
  api("/api/users/me")
    .then(startApp)
    .catch(() => {
      localStorage.removeItem("secureConnectToken");
      token = null;
    });
}
