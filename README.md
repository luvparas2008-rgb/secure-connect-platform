# Secure Connect Communication Platform

Lab 4 implementation with Express, JWT, bcrypt, Socket.IO, Node.js EventEmitter, and JSON-file data persistence.

## Setup

```bash
npm install
cp .env.example .env
npm start
```

Open `http://localhost:3000`.

On a fresh install, select **Create account** to register. Account credentials and local user data are not included in this repository.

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
