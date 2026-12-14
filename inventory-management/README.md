# StockDesk — Inventory Management System

A local educational full-stack project using React, JavaScript, HTML, CSS and core Python (OOP, http.server, JSON). No Flask, Django, FastAPI or external database.

## Run on Windows (VS Code / PowerShell)
Prerequisites: Python 3.10+, Node.js 22 LTS or newer, npm. Extract the ZIP and open the inventory-management folder in VS Code.

Terminal 1 (keep running):
```powershell
python backend/server.py
```
Terminal 2:
```powershell
cd frontend
npm install
npm run dev
```
Open the URL printed by Vite (normally http://localhost:5173). The frontend proxies /api to port 8000. No Python pip packages are required. npm install requires internet access.

## Features
Dashboard, product CRUD, search by ID/name/category, configurable low-stock alerts, sales with automatic stock deduction, persistent sales history, revenue and inventory value reports. Prices are displayed in INR. Start by adding a product, then record a sale.

## API
| Method | Path | Purpose |
|---|---|---|
| GET/POST | /api/products | List/create |
| GET/PUT/DELETE | /api/products/{id} | Read/update/delete |
| GET/POST | /api/sales | History/record sale |
| GET | /api/low-stock | Stock <= threshold |
| GET | /api/revenue | Total sales revenue |
| GET | /api/dashboard | Summary metrics |

Product JSON example: `{"name":"Pen","category":"Stationery","price":20,"stock":50,"threshold":5}`. Sale JSON: `{"product_id":"actual-product-id","quantity":2}`.

## Structure and storage
- backend/store.py: Inventory class, validation, CRUD and sale logic.
- backend/server.py: standard library HTTP REST API.
- backend/data/inventory.json: products and sales in one JSON document; atomic replacement keeps sale and stock changes together. Back up this file while the server is stopped.
- frontend/src: React pages and CSS.
- tests: standard library unit tests.

## Testing
From project root: `python -m unittest discover -s tests -v`.
Manual browser checklist: add a product, search by ID, edit, record a sale, verify reduced stock and revenue, check low-stock page, delete product, restart backend and verify sales persist. Try selling more than available stock; it must fail.

## Limitations
Local single-server educational app, no authentication, tax, returns, or multi-user deployment support. Revenue is gross sales, not profit. JSON storage is not a production database. Do not run multiple backend processes against the same file. Frontend dependencies are installed separately; node_modules is not included.
