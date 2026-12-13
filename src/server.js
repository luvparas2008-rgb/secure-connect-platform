require("dotenv").config();
const path = require("node:path");
const express = require("express");
const http = require("node:http");
const bcrypt = require("bcrypt");
const { Server } = require("socket.io");
const { readDatabase, writeDatabase, id } = require("./store");
const { signToken, authenticate, authorize } = require("./auth");
const appEvents = require("./events");

if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "replace-this-with-a-long-random-secret") {
  console.error("Missing or insecure JWT_SECRET. Run npm run setup to create a secure .env file.");
  process.exit(1);
}

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.post("/api/auth/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ message: "username, email and password are required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const db = readDatabase();
    if (db.users.some((user) => user.email.toLowerCase() === email.toLowerCase())) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    const user = {
      id: id(),
      username: username.trim(),
      email: email.trim().toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
      role: "user",
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
    writeDatabase(db);
    appEvents.emit("user.signup", user);

    return res.status(201).json({
      message: "User registered successfully.",
      user: { id: user.id, username: user.username, email: user.email, role: user.role },
      token: signToken(user)
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Signup failed." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: "email and password are required." });
  }

  const db = readDatabase();
  const user = db.users.find((item) => item.email.toLowerCase() === email.toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ message: "Invalid email or password." });
  }

  return res.json({
    message: "Login successful.",
    user: { id: user.id, username: user.username, email: user.email, role: user.role },
    token: signToken(user)
  });
});

app.get("/api/users/me", authenticate, (req, res) => {
  const db = readDatabase();
  const user = db.users.find((item) => item.id === req.user.id);
  if (!user) return res.status(404).json({ message: "User not found." });
  return res.json({
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role
  });
});

app.get("/api/admin/users", authenticate, authorize("admin"), (req, res) => {
  const db = readDatabase();
  return res.json(db.users.map(({ passwordHash, ...user }) => user));
});

app.get("/api/notes", authenticate, (req, res) => {
  const db = readDatabase();
  return res.json(db.notes.filter((note) => note.ownerId === req.user.id));
});

app.post("/api/notes", authenticate, (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ message: "title and content are required." });
  }

  const db = readDatabase();
  const note = {
    id: id(),
    title: title.trim(),
    content: content.trim(),
    ownerId: req.user.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  db.notes.push(note);
  writeDatabase(db);
  appEvents.emit("note.created", { note, username: req.user.username });
  return res.status(201).json(note);
});

app.put("/api/notes/:id", authenticate, (req, res) => {
  const db = readDatabase();
  const note = db.notes.find((item) => item.id === req.params.id);
  if (!note) return res.status(404).json({ message: "Note not found." });
  if (note.ownerId !== req.user.id) return res.status(403).json({ message: "You can only edit your own notes." });

  if (req.body.title !== undefined) note.title = req.body.title.trim();
  if (req.body.content !== undefined) note.content = req.body.content.trim();
  note.updatedAt = new Date().toISOString();
  writeDatabase(db);
  return res.json(note);
});

app.delete("/api/notes/:id", authenticate, (req, res) => {
  const db = readDatabase();
  const index = db.notes.findIndex((item) => item.id === req.params.id);
  if (index === -1) return res.status(404).json({ message: "Note not found." });
  if (db.notes[index].ownerId !== req.user.id) {
    return res.status(403).json({ message: "You can only delete your own notes." });
  }
  const deleted = db.notes.splice(index, 1)[0];
  writeDatabase(db);
  return res.json({ message: "Note deleted.", note: deleted });
});

app.get("/api/chat/messages", authenticate, (req, res) => {
  const db = readDatabase();
  return res.json(db.chatMessages.slice(-100));
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error("Authentication required"));
    socket.user = require("jsonwebtoken").verify(token, process.env.JWT_SECRET);
    return next();
  } catch (error) {
    return next(new Error("Invalid or expired token"));
  }
});

io.on("connection", (socket) => {
  console.log(`${socket.user.username} connected`);

  socket.on("join_room", (room = "general") => {
    socket.join(room);
    socket.emit("joined_room", room);
  });

  socket.on("send_message", ({ room = "general", message }) => {
    if (!message || typeof message !== "string" || !message.trim()) return;
    const chatMessage = {
      id: id(),
      room,
      username: socket.user.username,
      message: message.trim(),
      createdAt: new Date().toISOString()
    };
    const db = readDatabase();
    db.chatMessages.push(chatMessage);
    writeDatabase(db);
    appEvents.emit("chat.message", chatMessage);
    io.to(room).emit("receive_message", chatMessage);
  });

  socket.on("disconnect", () => {
    console.log(`${socket.user.username} disconnected`);
  });
});

app.use((req, res) => res.status(404).json({ message: "Route not found." }));

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Secure Connect server running on http://localhost:${PORT}`);
});
