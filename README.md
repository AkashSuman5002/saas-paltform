# SaaS Starter

A beginner-friendly multi-tenant SaaS starter with:

- React + Tailwind frontend
- Node.js + Express backend
- **MongoDB** for persistent data (recommended)
- JWT auth and role-based access
- Plans, subscriptions, and purchases

## Roles

- **Super Admin** — entire platform (all users, orgs, purchases)
- **Admin** — their company only (team, purchases; cannot buy plans)
- **User** — own profile, buy plans, billing

## Quick start (MongoDB — recommended)

### 1. Install MongoDB

- **Local:** [MongoDB Community](https://www.mongodb.com/try/download/community) and run the service, or  
- **Cloud:** [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) free cluster

### 2. Environment

```bash
cp .env.example .env
```

Edit `.env`:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/saas_starter
USE_DEMO_STORE=false
JWT_SECRET=your_long_random_secret
```

For **Atlas**, replace `MONGODB_URI` with your connection string.

### 3. Install and seed

```bash
npm install
npm run seed
npm run create-super-admin
```

### 4. Run

```bash
npm run dev
```

- Frontend: http://localhost:5173  
- API health: http://localhost:5000/api/health  

Health should show:

```json
{ "ok": true, "database": "mongodb", "mongoReady": true }
```

### 5. Demo logins (after seed)

| Role        | Email                   | Password        |
|------------|-------------------------|-----------------|
| Super Admin | superadmin@saas.local   | SuperAdmin@123  |
| Admin      | admin@democo.local      | Admin@123       |
| User       | user@democo.local       | User@123        |

---

## Demo JSON mode (local only)

Only if you **do not** have MongoDB:

```env
# .env — comment out or remove MONGODB_URI
USE_DEMO_STORE=true
```

Data is stored in `backend/data/demo-store.json` and is **not** suitable for production.

---

## Production

1. Set on your host (Render, Railway, etc.):

```env
NODE_ENV=production
MONGODB_URI=mongodb+srv://...
USE_DEMO_STORE=false
JWT_SECRET=strong_random_secret
CLIENT_URL=https://your-frontend.com
```

2. Run seed once against production DB (from your machine or a release job):

```bash
npm run seed
npm run create-super-admin
```

3. Deploy backend + frontend; set `VITE_API_URL` to your API URL at build time.

---

## Project structure

- `frontend/` — React app  
- `backend/` — Express API  
- `backend/scripts/seed.js` — plans + demo users in MongoDB  
- `backend/src/data/plansCatalog.js` — all subscription plans  

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Backend + frontend |
| `npm run seed` | Insert/update plans and demo users in MongoDB |
| `npm run create-super-admin` | Create super admin account |

## Learning path

1. Auth flow (JWT, roles)  
2. Organizations and multi-tenant admin scope  
3. Plans and checkout  
4. [Razorpay setup](docs/RAZORPAY.md) (UPI, cards, India)  
5. Deploy with MongoDB Atlas  
