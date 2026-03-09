# 👻 GhostRoom v2 — Ephemeral Chat Rooms

> No logs. No history. No trace.

A minimal, anonymous real-time chat app with **three room modes**.

---

## ✨ Features

- **Username-only login** — no passwords, no accounts
- **3 room types:**
  - 🔮 **Create Room** — generates a unique ID (e.g. `GHOST-AB12`), share the ID to let others in
  - 📌 **Fixed Room** — permanent room joined by **name + password** (no Room ID needed), persists even after creator disconnects
  - 🌀 **Join Room** — join by Room ID or Fixed Room name + password
- **User limit** — set max users per room (2–200)
- **Real-time messaging** — powered by Socket.io
- **Ephemeral** — ephemeral rooms deleted when creator leaves; fixed rooms deleted only when explicitly closed
- **Zero persistence** — no database, no message logs, all in-memory

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) v16 or higher

### Install & Run

```bash
git clone https://github.com/YOUR_USERNAME/ghostroom.git
cd ghostroom
npm install
npm start
```

Open **http://localhost:3000**

---

## 🗂 Project Structure

```
ghostroom/
├── public/
│   └── index.html       # Full frontend (single file)
├── server/
│   └── index.js         # Express + Socket.io backend
├── package.json
└── README.md
```

---

## 🔒 Room Types Explained

| Type | Join by | Persists after creator leaves? | Max Users |
|------|---------|-------------------------------|-----------|
| 🔮 Ephemeral | Room ID + password | ❌ No | Configurable |
| 📌 Fixed | Room Name + password | ✅ Yes | Configurable |

---

## 🌐 Deploy Free

### Railway
1. Push to GitHub → [railway.app](https://railway.app) → Deploy from GitHub

### Render
1. Push to GitHub → [render.com](https://render.com) → New Web Service
2. Build: `npm install` · Start: `npm start`

---

## 🛠 Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | HTML, CSS, Vanilla JS |
| Backend | Node.js, Express |
| Realtime | Socket.io |
| Storage | In-memory only |

---

MIT License
