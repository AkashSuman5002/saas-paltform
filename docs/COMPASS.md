# MongoDB Compass (local — no Atlas)

Use **Compass** to view and edit data. The app uses the **same** local database.

## 1. Install

- [MongoDB Community Server](https://www.mongodb.com/try/download/community) (includes `mongod`)
- [MongoDB Compass](https://www.mongodb.com/try/download/compass)

Start the **MongoDB** Windows service (Services app → **MongoDB** → Start), or run `mongod`.

## 2. Connect in Compass

1. Open **MongoDB Compass**
2. Connection string:

```text
mongodb://127.0.0.1:27017
```

3. Click **Connect**
4. Open database **`saas_starter`** (created after `npm run seed`)

Collections: `users`, `plans`, `organizations`, `subscriptions`, `purchases`, etc.

## 3. App `.env` (must match)

```env
MONGODB_URI=mongodb://127.0.0.1:27017/saas_starter
USE_DEMO_STORE=false
```

## 4. Seed & run

```powershell
cd C:\Users\asus\Desktop\saas
npm run check-mongo
npm run seed
npm run dev
```

## Troubleshooting

| Problem | Fix |
|--------|-----|
| Compass “connect ECONNREFUSED” | Start MongoDB service on Windows |
| App can’t connect | Same URI as above; run `npm run check-mongo` |
| Empty database in Compass | Run `npm run seed` first |

Do **not** use Atlas `mongodb+srv://…` in `.env` if you want local + Compass only.

## demo-store.json → MongoDB (automatic)

When MongoDB is connected, the backend:

1. Syncs **new** users/orgs from `backend/data/demo-store.json` on **startup**
2. Syncs again when you **save** that file (e.g. edit in VS Code)
3. Syncs when the app writes to demo JSON (demo mode only)

**New registrations** while using MongoDB go **straight to MongoDB** (Register page) — you do not need the JSON file.

To force a full manual sync: `npm run import-demo`  
To also reset passwords from JSON: `npm run import-demo -- --passwords`
