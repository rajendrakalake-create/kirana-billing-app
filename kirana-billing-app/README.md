# 🛒 Kirana Store - Inventory & Billing Web App

A lightweight, blazing-fast inventory and billing web application tailored specifically for small Kirana and general provision stores in India.

Now includes **Customer Details**, **WhatsApp Digital Billing (`wa.me`)**, and **Client-Side PDF Bill Generation with Web Share API & Download Fallback**.

---

## 🚀 How to Run

Because this app uses standard modern web technologies and browser `localStorage`, **no installation or server is required**.

### Option 1: Direct File (Fastest & Easiest)
1. Open your browser (Google Chrome, Microsoft Edge, or Firefox).
2. Open the file directly:
   ```
   C:\Users\bhara\.gemini\antigravity\scratch\kirana-billing-app\index.html
   ```
   *(Or double-click `index.html` in Windows File Explorer)*.

### Option 2: Local Web Server
If you prefer running via a local server URL:
```powershell
cd "C:\Users\bhara\.gemini\antigravity\scratch\kirana-billing-app"
python -m http.server 8080
```
Then visit: `http://localhost:8080/`

---

## 💬 WhatsApp & Digital Bill Features

### 1. Customer Details & Indian Mobile Validation
- **Customer Name & Mobile Fields** on the checkout card.
- **Auto `+91` Handling:** Displays the `+91` country code badge. Accepts 10-digit Indian numbers (`^[6-9]\d{9}$`), stripping spaces, dashes, or accidental `0`/`91` prefixes.
- **Real-Time Validation:** Shows green tick `✓ Valid Indian Number` when valid, and clear red error warning if invalid (e.g., wrong length or starting digit).

### 2. WhatsApp Text Bill (`wa.me`)
- Clicking **"Save & Send WhatsApp"** or clicking **"Send on WhatsApp"** after saving opens `https://wa.me/91XXXXXXXXXX?text=...` directly.
- **Pre-filled Formatted Receipt:**
  - Store Name & Contact
  - Bill Number & Timestamp
  - Customer Name & Mobile
  - Itemized product list with quantity, unit rate, and total in ₹
  - Total items count & units
  - Subtotal, GST (if enabled), and Grand Total (₹)
  - Friendly Indian Kirana thank-you message (`धन्यवाद! फिर मिलेंगे।`)
- **Clean URL Encoding:** Fully encodes `₹` (`%E2%82%B9`), line breaks (`%0A`), and WhatsApp bold text markdown (`*bold*`).

### 3. PDF Bill Generation & Sharing
- **Pixel-Perfect Offline PDF:** Generates a high-resolution 2x canvas receipt and compiles it directly into a standard PDF 1.4 document. Zero external libraries, zero CDN dependencies, 100% offline.
- **Web Share API:** When supported on mobile or modern browsers, clicking **"Share Bill"** opens the native OS share sheet where the shopkeeper can pick WhatsApp, Gmail, etc.
- **Automatic Download Fallback:** If file sharing is not supported by the browser (such as desktop Windows browsers without Web Share Level 2 file support), the PDF downloads automatically (`Bill_1001.pdf`) and displays a helpful prompt explaining how to attach it in WhatsApp.

---

## ⚡ Core Retail Features

### Fast Kirana Checkout
- **Instant Search:** Press `/` to focus the search bar. Real-time dropdown search by item name or category. Use `Arrow Up/Down` and `Enter` to instantly add to bill.
- **Quick-Add Staples:** 1-click chips for high-frequency Kirana items (Sugar, Atta, Milk, Dal, Salt, Oil, Biscuits).
- **Cart Controls:** Big, touch-friendly `+` and `-` quantity buttons and direct numeric inputs.
- **Non-GST by Default:** Simple billing with an optional **"Include GST"** toggle (5%, 12%, 18%).
- **Cash & Change Calculator:** Enter cash handed by customer (e.g. ₹500 note) to instantly view exact change to return.
- **Automatic Stock Deduction:** Available stock updates immediately as soon as a bill is saved.

### 📦 Inventory Management
- **Pre-seeded Kirana Inventory:** Pre-loaded with realistic staples (Atta, Milk, Salt, Sugar, Dal, Noodles, Oil, etc.).
- **Add, Edit, Delete:** Manage product name, category, price in ₹, stock quantity, unit (`kg`, `g`, `packet`, `piece`, `litre`, `box`), and low-stock alert threshold.
- **Low Stock Alerts:** Automatic badge indicator and warning banner when stock falls below threshold.
- **Quick +10 Restock:** Add stock directly from the table row without opening edit forms.

### 📊 Reports & History
- **Today's Sales Metric:** Live aggregated revenue (₹) and bill count for the current calendar date.
- **Past Bills History:** Searchable list of past bills with date, time, customer details, and total.
- **Reprint & Reshare:** Open past bills to resend on WhatsApp or export PDF anytime.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `/` | Focus Product Search bar |
| `↓` / `↑` | Navigate search results dropdown |
| `Enter` | Add selected search item to cart |
| `F1` | Switch to ⚡ Quick Billing tab |
| `F2` | Switch to 📦 Inventory tab |
| `F3` | Switch to 📊 Reports & History tab |
| `Esc` | Close any open modal |
