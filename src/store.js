const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const dataFile = process.env.DATA_FILE || path.join(__dirname, "..", "data", "database.json");

function readDatabase() {
  if (!fs.existsSync(dataFile)) {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    fs.writeFileSync(dataFile, JSON.stringify({ users: [], notes: [], chatMessages: [] }, null, 2));
  }
  return JSON.parse(fs.readFileSync(dataFile, "utf8"));
}

function writeDatabase(database) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(database, null, 2));
}

function id() {
  return crypto.randomUUID();
}

module.exports = { readDatabase, writeDatabase, id };
