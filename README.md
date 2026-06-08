# ☁️ TeleCloud

**Infinite, un-bannable cloud storage powered by a headless Telegram MTProto client.**

TeleCloud bypasses traditional cloud storage limits by utilizing Telegram's "Saved Messages" feature as a personal, headless hard drive. Built with a React/Vite frontend and a Node.js/GramJS backend, it allows users to log in with their phone number and directly upload files up to 2GB natively to their own Telegram account without ever leaving the dashboard.

---

## ✨ Key Features

* **Infinite Free Storage:** Leverages Telegram's architecture to provide unlimited storage capacity.
* **Massive File Limits:** Supports individual file uploads up to **2.0 GB** natively via MTProto.
* **100% User Owned:** Files are stored securely in the user's personal "Saved Messages" chat. The server holds zero actual files.
* **Passwordless Authentication:** Frictionless 2-step login using Telegram's official OTP system.
* **Fully Containerized:** Deploys instantly via a multi-stage Docker Compose architecture, making it OS-agnostic and incredibly resilient.

## 🏗️ System Architecture

TeleCloud uses a Hybrid Containerized Architecture designed for self-hosting on a VPS (like DigitalOcean):

* **Frontend (Docker / Nginx Alpine):** React + Vite SPA built via a multi-stage process to ensure C-library compatibility with modern Rust-based compilers (Tailwind v4 / Rolldown), served statically via an ultra-lightweight Nginx container.
* **Backend (Docker / Node Alpine):** Express.js API handling temporary file buffering via Multer and MTProto communication via GramJS.
* **Database (SQLite + Docker Volume):** Lightweight local database storing strictly GramJS session strings and file metadata mapping, secured via persistent Docker volumes.
* **Routing Layer:** Nginx Proxy Manager handling reverse proxying and automated Let's Encrypt SSL certificates.

---

## 🚀 Getting Started (Local Development)

### Prerequisites
1. Docker and Docker Compose installed.
2. A Telegram Developer Application. Get your `api_id` and `api_hash` from [my.telegram.org](https://my.telegram.org).

### Setup
1. Clone the repository.
2. In the `telecloud-backend` directory, create a `.env` file:
   ```env
   PORT=5001
   JWT_SECRET=your_super_secret_jwt_key
   TELEGRAM_API_ID=your_api_id
   TELEGRAM_API_HASH=your_api_hash
