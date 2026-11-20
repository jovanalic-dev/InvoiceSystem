# Ledgerly — beginner-friendly invoicing system

This starter project uses:

- **Vue 3 + Vite** for the front end
- **Tailwind CSS** for styling
- **Node.js + Express** for the back end
- **MongoDB + Mongoose** for saving invoices

## 1. Install dependencies

From the project folder:

```bash
npm install
npm run install:all
```

## 2. Start MongoDB

Install MongoDB locally, or create a free MongoDB Atlas database. Then copy `server/.env.example` to `server/.env` and update `MONGODB_URI` if needed.

## 3. Run the app

```bash
npm run dev
```

The Vue app runs at `http://localhost:5173` and the API runs at `http://localhost:4000`.

## Project map

```text
client/src/App.vue       Main dashboard and beginner-friendly UI logic
client/src/style.css     Tailwind setup and a few global styles
server/src/server.js     Express app and MongoDB connection
server/src/models/       Mongoose data shapes
server/src/routes/       API endpoints
```

The dashboard starts with sample invoices so it is easy to explore if the API is offline. When the API is running, the dashboard loads invoices from MongoDB and the **Save draft** button sends new invoices to `POST /api/invoices`.
