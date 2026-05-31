# 🛒 MG POS — Professional Supermarket Point of Sale

> **Created by MG-Mobiles** — A fully-featured, offline-capable POS system with Arabic/English support, licence control, and barcode scanning.

---

## ✨ Features

| Feature | Description |
|---|---|
| 💳 **Smart payments** | Cash, debit card, credit card, mobile pay |
| 👤 **Customer debt tracking** | Partial payments saved per customer with full history |
| 📦 **Stock management** | Add, edit, restock with reasons log |
| 📷 **Barcode scanner** | USB/Bluetooth HID scanner auto-routes scans |
| 📥 **Batch import** | Scan or type multiple products at once |
| 📊 **Reports & analytics** | Revenue, profit, top products, low-stock alerts |
| 🌐 **EN / AR bilingual** | Full Arabic RTL support, switchable at runtime |
| 🏪 **Custom market name** | Your store name on every receipt |
| 🔒 **Remote licence** | Owner controls validity remotely via Cloudflare Worker |
| ⌨️ **Keyboard shortcuts** | F1–F9 for every major action |
| 🖨️ **Receipt printing** | Full / summary / items-only print modes |

---

## 🚀 Quick Start

### Option A — Run locally (zero setup)
```bash
git clone https://github.com/YOUR-USERNAME/mgpos.git
cd mgpos
# Open index.html in your browser — that's it!
```

### Option B — Host on GitHub Pages (free, always online)
1. Fork or push this repo to GitHub
2. Go to **Settings → Pages**
3. Source: `main` branch, root `/`
4. Your POS will be live at `https://YOUR-USERNAME.github.io/mgpos/`

---

## 🔑 Licence System Setup

The app checks a central Cloudflare Worker on every load. You control each client remotely.

### Deploy the worker (one time)
```bash
cd worker
npm install -g wrangler          # install Cloudflare CLI
wrangler login                   # authenticate
wrangler deploy                  # deploy — copy the URL shown
```

### Configure a client
1. Open `js/storage.js`
2. Set `LICENSE_SERVER` to your worker URL
3. Set `CLIENT_ID` to the customer's key (must match `worker/index.js`)
4. Add the client entry to `worker/index.js` and redeploy

### Control remotely
Edit `worker/index.js`, change `valid` / `expiry` / `message`, then:
```bash
cd worker && wrangler deploy
```
Takes effect on the client's next check (≤ 30 minutes).

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| `F1` | Sell tab |
| `F2` | Stock tab |
| `F3` | History tab |
| `F4` | Reports tab |
| `F5` | Process payment |
| `F6` | Open debts |
| `F7` | Add new product |
| `F8` | Settings |
| `F9` | Show shortcuts |
| `Del` | Clear cart |
| `Esc` | Close modal |

---

## 📁 File Structure

```
mgpos/
├── index.html          ← Main app (open this)
├── css/
│   └── styles.css      ← All styles
├── js/
│   ├── data.js         ← Default product catalogue & constants
│   ├── storage.js      ← localStorage + licence system
│   ├── cart.js         ← Cart state & rendering
│   ├── products.js     ← Product grid & stock table
│   ├── modals.js       ← All modal dialogs
│   ├── reports.js      ← History & analytics
│   ├── scanner.js      ← Barcode scanner driver
│   ├── i18n.js         ← EN/AR translations
│   └── app.js          ← Entry point, keyboard shortcuts, clock
└── worker/
    ├── index.js        ← Cloudflare Workers licence server
    └── wrangler.toml   ← Cloudflare deployment config
```

---

## 🌍 Language Support

Switch between English and Arabic at any time via **Settings (⚙️)**. Arabic mode enables full RTL layout automatically.

---

## 🏗️ Technology

- Pure HTML5 / CSS3 / Vanilla JavaScript — no frameworks, no build step
- [Tabler Icons](https://tabler-icons.io/) for icons
- Cloudflare Workers for the licence server
- `localStorage` for all data persistence

---

## 📜 Licence

© MG-Mobiles. All rights reserved.  
This software is proprietary. Redistribution without permission is not permitted.

---

*MG POS — Built with ❤️ by MG-Mobiles*
