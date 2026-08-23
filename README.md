# CF OneDrive Index (cf-onedrive-index)

[![Deploy to Cloudflare Workers](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/zhaozhuoran/cf-onedrive-index)

A clean, modern, and lightweight OneDrive directory index application built natively for **Cloudflare Workers** and **Cloudflare D1**.

Inspired by [`onedrive-vercel-index`](https://github.com/spencerwooo/onedrive-vercel-index), **CF OneDrive Index** provides a simple, performant, and secure way to showcase, browse, preview, and download files from OneDrive using Cloudflare edge technologies.

---

## 🌟 Key Features

* **Server-Side Rendered (SSR) UI**: Ultra-fast HTML rendering powered by [Hono](https://hono.dev) + JSX with Tailwind CSS and FontAwesome icons.
* **Cloudflare Native**: Lightweight architecture running entirely on Cloudflare Workers edge nodes.
* **Minimal D1 State**: D1 is used strictly for persistent OAuth tokens and metadata. OneDrive remains the source of truth for file listings.
* **Admin-Secured OAuth Flow**: Azure App setup and authorization is protected behind an admin password. Public visitors never need to authenticate.
* **Automatic Token Refresh**: Automatically handles OAuth access token expiration and background refresh using Microsoft Graph API.
* **Rich File Previews**: Built-in inline previews for images, audio/video, PDF documents, text, code, and Markdown files.
* **Configurable Base Directory**: Share a specific folder (default: `/Public`) or your entire OneDrive root (`/`).

---

## 🏗 Architecture Overview

```
Public Visitor / Admin
         │
         ▼
 ┌────────────────────────┐
 │   Cloudflare Worker    │
 │    (Hono + JSX SSR)    │
 └───────────┬────────────┘
             │
      ┌──────┴────────────────────────┐
      ▼                               ▼
┌───────────┐             ┌───────────────────────┐
│           │             │  Microsoft Graph API  │
│    D1     │             │     (OneDrive)        │
│ (Tokens)  │             └───────────────────────┘
└───────────┘
```

---

## ⚙️ Environment Variables & Secrets

For variable definitions and comments, see [.env.example](.env.example) in the repository root.

| Variable | Description | Example Value |
| --- | --- | --- |
| `CLIENT_ID` | Microsoft Azure Application (Client) ID obtained from [Azure Portal](https://portal.azure.com/#blade/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/RegisteredApps) | `12345678-abcd-1234-abcd-1234567890ab` |
| `CLIENT_SECRET` | Microsoft Azure Application Client Secret created in "Certificates & secrets" on [Azure Portal](https://portal.azure.com/#blade/Microsoft_AAD_IAM/ActiveDirectoryMenuBlade/RegisteredApps) | `abc123secret~value` |
| `REDIRECT_URI` | OAuth redirect URI matching the Web Redirect URI configured in Azure | `https://cf-onedrive-index.<your-subdomain>.workers.dev/auth/callback` |
| `ADMIN_PASSWORD` | Password for accessing the `/admin` dashboard to perform initial OAuth binding | `your-secure-admin-password` |
| `BASE_DIRECTORY` | Initial OneDrive directory path to serve (optional, default: `/Public`) | `/Public` |
| `SITE_TITLE` | Custom title for the web interface (optional, default: `CF OneDrive Index`) | `CF OneDrive Index` |

---

## 🚀 Quick Start & Deployment Guide

### 1. One-Click Deploy

Click the **Deploy to Cloudflare Workers** button above. Cloudflare will automatically clone the repository and prompt you to enter the environment variables during setup.

### 2. Manual Deployment

#### Prerequisites

* Node.js (v18+)
* A Cloudflare account and `wrangler` CLI.
* Microsoft Azure / OneDrive Account with access to register an Azure Active Directory Application.

#### Setup Steps

1. **Clone repository**:
   ```bash
   git clone https://github.com/zhaozhuoran/cf-onedrive-index.git
   cd cf-onedrive-index
   npm install
   ```

2. **Create D1 Database**:
   ```bash
   npx wrangler d1 create cf-onedrive-db
   ```
   Update `wrangler.jsonc` with the returned `database_id`.

3. **Configure Environment Variables & Secrets**:
   - Set `CLIENT_ID`, `REDIRECT_URI`, `BASE_DIRECTORY`, and `SITE_TITLE` in `wrangler.jsonc`.
   - Set secret variables using Wrangler:
     ```bash
     npx wrangler secret put CLIENT_SECRET
     npx wrangler secret put ADMIN_PASSWORD
     ```

4. **Run Database Migrations & Deploy**:
   ```bash
   npm run d1:migrate:remote
   npm run deploy
   ```

---

## 🔒 Initial Setup & OAuth Authorization

1. Open the admin dashboard URL of your deployed worker (e.g., `https://your-worker.workers.dev/admin`).
2. Log in using your configured `ADMIN_PASSWORD`.
3. Click **Connect OneDrive Account** to navigate to Microsoft OAuth authorization and complete account binding.
4. Once connected, visit the homepage (`/`) to start browsing and sharing your files!

---

## 📄 License

This repository is licensed under the [GNU Affero General Public License v3.0 (AGPL-3.0)](LICENSE).
