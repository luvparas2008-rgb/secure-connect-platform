# Secure Connect Communication Platform

Lab 4 implementation with Express, JWT, bcrypt, Socket.IO, Node.js EventEmitter, and JSON-file data persistence.

## Setup

```bash
npm install
npm run setup
npm start
```

Open `http://localhost:3000`.

These commands work in macOS Terminal, Windows PowerShell, and other Node.js environments. `npm run setup` creates a `.env` file with a random JWT secret; it preserves an existing valid `.env`.

On a fresh install, select **Create account** to register. Accounts and data are saved locally in `data/database.json` on that computer; they are not shared across computers or included in this repository.

### Start automatically on Windows

After setup, run this from PowerShell in the project folder to start the server at sign-in and restart it after a failure:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\install-windows-startup.ps1
```

The task runs as your Windows user. To stop and remove it:

```powershell
Stop-ScheduledTask -TaskName SecureConnectServer
Unregister-ScheduledTask -TaskName SecureConnectServer -Confirm:$false
```

## API

- `POST /api/auth/signup` - register and receive JWT
- `POST /api/auth/login` - login and receive JWT
- `GET /api/users/me` - authenticated profile
- `GET /api/admin/users` - admin-only user list
- `GET /api/notes` - list the logged-in user's notes
- `POST /api/notes` - create a note
- `PUT /api/notes/:id` - update an owned note
- `DELETE /api/notes/:id` - delete an owned note
- `GET /api/chat/messages` - recent chat messages

Send protected requests with:

```text
Authorization: Bearer <token>
```
