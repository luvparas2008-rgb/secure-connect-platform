const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.join(__dirname, "..");
const envFile = path.join(projectRoot, ".env");
const templateFile = path.join(projectRoot, ".env.example");
const exists = fs.existsSync(envFile);
let contents = exists ? fs.readFileSync(envFile, "utf8") : fs.readFileSync(templateFile, "utf8");
const secretLine = /^JWT_SECRET=(.*)$/m;
const currentSecret = contents.match(secretLine)?.[1]?.trim();

if (currentSecret && currentSecret !== "replace-this-with-a-long-random-secret") {
  console.log("Existing JWT_SECRET preserved.");
  process.exit(0);
}

const generatedSecret = crypto.randomBytes(48).toString("base64url");
if (secretLine.test(contents)) {
  contents = contents.replace(secretLine, `JWT_SECRET=${generatedSecret}`);
} else {
  contents += `${contents.endsWith("\n") ? "" : "\n"}JWT_SECRET=${generatedSecret}\n`;
}

fs.writeFileSync(envFile, contents, { mode: 0o600 });
console.log("Created a secure JWT_SECRET in .env.");
