const { EventEmitter } = require("node:events");

const appEvents = new EventEmitter();

appEvents.on("user.signup", (user) => {
  console.log(`[EVENT] New user signup: ${user.username}`);
});

appEvents.on("note.created", ({ note, username }) => {
  console.log(`[EVENT] Note created by ${username}: ${note.title}`);
});

appEvents.on("chat.message", ({ username, room }) => {
  console.log(`[EVENT] Chat message from ${username} in room ${room}`);
});

module.exports = appEvents;
