import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("mederba.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT, -- 'admin', 'reception', 'room'
    full_name TEXT,
    room_id INTEGER
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE
  );

  CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER,
    item_name TEXT,
    status TEXT DEFAULT 'intact', -- 'intact' (سليم), 'broken' (مكسور), 'missing' (مفقود)
    FOREIGN KEY(room_id) REFERENCES rooms(id)
  );

  CREATE TABLE IF NOT EXISTS checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER,
    receptionist_id INTEGER,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    notes TEXT,
    FOREIGN KEY(room_id) REFERENCES rooms(id),
    FOREIGN KEY(receptionist_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER,
    user_id INTEGER,
    message TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'pending',
    FOREIGN KEY(room_id) REFERENCES rooms(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS stays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER,
    user_id INTEGER,
    guest_name TEXT,
    guest_profession TEXT,
    guest_company TEXT,
    entry_date TEXT,
    exit_date TEXT,
    FOREIGN KEY(room_id) REFERENCES rooms(id),
    FOREIGN KEY(user_id) REFERENCES users(id)
  );
`);

// Seed Admin and Initial Rooms if empty
const adminExists = db.prepare("SELECT * FROM users WHERE role = 'admin'").get();
if (!adminExists) {
  db.prepare("INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)").run(
    "admin",
    "admin123",
    "admin",
    "رئيس المحطة"
  );

  // Initial 30 rooms
  for (let i = 1; i <= 30; i++) {
    const roomName = `غرفة ${i}`;
    const result = db.prepare("INSERT INTO rooms (name) VALUES (?)").run(roomName);
    const roomId = result.lastInsertRowid;
    
    // Default inventory as requested
    const items = ["السرير", "الخزانة", "التلفاز", "المكيف", "الستائر", "المصابيح", "النوافذ"];
    const insertItem = db.prepare("INSERT INTO inventory (room_id, item_name, status) VALUES (?, ?, ?)");
    items.forEach(item => insertItem.run(roomId, item, 'intact'));

    // Create room account
    db.prepare("INSERT INTO users (username, password, role, full_name, room_id) VALUES (?, ?, ?, ?, ?)").run(
      `room${i}`,
      `pass${i}`,
      "room",
      roomName,
      roomId
    );
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Auth API
  app.post("/api/login", (req, res) => {
    const { username, password } = req.body;
    const user = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password);
    if (user) {
      res.json({ success: true, user });
    } else {
      res.status(401).json({ success: false, message: "خطأ في اسم المستخدم أو كلمة المرور" });
    }
  });

  // Rooms API
  app.get("/api/rooms", (req, res) => {
    const rooms = db.prepare("SELECT * FROM rooms").all();
    res.json(rooms);
  });

  app.post("/api/rooms", (req, res) => {
    const { name } = req.body;
    try {
      const result = db.prepare("INSERT INTO rooms (name) VALUES (?)").run(name);
      const roomId = result.lastInsertRowid;
      // Default items
      const items = ["السرير", "الخزانة", "التلفاز", "المكيف", "الستائر", "المصابيح", "النوافذ"];
      const insertItem = db.prepare("INSERT INTO inventory (room_id, item_name, status) VALUES (?, ?, ?)");
      items.forEach(item => insertItem.run(roomId, item, 'intact'));
      
      // Create room account
      db.prepare("INSERT INTO users (username, password, role, full_name, room_id) VALUES (?, ?, ?, ?, ?)").run(
        `room_${roomId}`,
        `pass_${roomId}`,
        "room",
        name,
        roomId
      );

      res.json({ success: true, roomId });
    } catch (e) {
      res.status(400).json({ success: false, message: "اسم الغرفة موجود مسبقاً" });
    }
  });

  app.put("/api/rooms/:id", (req, res) => {
    const { name } = req.body;
    const { id } = req.params;
    db.prepare("UPDATE rooms SET name = ? WHERE id = ?").run(name, id);
    db.prepare("UPDATE users SET full_name = ? WHERE room_id = ?").run(name, id);
    res.json({ success: true });
  });

  // Inventory API
  app.get("/api/inventory/:roomId", (req, res) => {
    const items = db.prepare("SELECT * FROM inventory WHERE room_id = ?").all(req.params.roomId);
    res.json(items);
  });

  app.post("/api/inventory/:roomId", (req, res) => {
    const { item_name } = req.body;
    db.prepare("INSERT INTO inventory (room_id, item_name) VALUES (?, ?)").run(req.params.roomId, item_name);
    res.json({ success: true });
  });

  // Checks API
  app.post("/api/checks", (req, res) => {
    const { room_id, receptionist_id, notes, items } = req.body;
    const check = db.prepare("INSERT INTO checks (room_id, receptionist_id, notes) VALUES (?, ?, ?)").run(room_id, receptionist_id, notes);
    
    // Update inventory status
    const updateItem = db.prepare("UPDATE inventory SET status = ? WHERE id = ?");
    items.forEach((item: any) => {
      updateItem.run(item.status, item.id);
    });

    res.json({ success: true, checkId: check.lastInsertRowid });
  });

  app.get("/api/checks", (req, res) => {
    const checks = db.prepare(`
      SELECT c.*, r.name as room_name, u.full_name as receptionist_name 
      FROM checks c 
      JOIN rooms r ON c.room_id = r.id 
      JOIN users u ON c.receptionist_id = u.id
      ORDER BY c.timestamp DESC
    `).all();
    res.json(checks);
  });

  // Reports API
  app.post("/api/reports", (req, res) => {
    const { room_id, user_id, message } = req.body;
    db.prepare("INSERT INTO reports (room_id, user_id, message) VALUES (?, ?, ?)").run(room_id, user_id, message);
    res.json({ success: true });
  });

  app.get("/api/reports", (req, res) => {
    const reports = db.prepare(`
      SELECT rep.*, r.name as room_name, u.full_name as user_name 
      FROM reports rep 
      JOIN rooms r ON rep.room_id = r.id 
      JOIN users u ON rep.user_id = u.id
      ORDER BY rep.timestamp DESC
    `).all();
    res.json(reports);
  });

  // Stays API
  app.post("/api/stays", (req, res) => {
    const { room_id, user_id, guest_name, guest_profession, guest_company, entry_date, exit_date } = req.body;
    db.prepare("INSERT INTO stays (room_id, user_id, guest_name, guest_profession, guest_company, entry_date, exit_date) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      room_id, 
      user_id || null, 
      guest_name, 
      guest_profession, 
      guest_company, 
      entry_date, 
      exit_date
    );
    res.json({ success: true });
  });

  app.get("/api/stays", (req, res) => {
    const stays = db.prepare(`
      SELECT s.*, r.name as room_name, u.full_name as user_name 
      FROM stays s 
      JOIN rooms r ON s.room_id = r.id 
      LEFT JOIN users u ON s.user_id = u.id
      ORDER BY s.id DESC
    `).all();
    res.json(stays);
  });

  // Users Management (Admin only)
  app.get("/api/users", (req, res) => {
    const users = db.prepare("SELECT id, username, role, full_name, room_id FROM users").all();
    res.json(users);
  });

  app.post("/api/users", (req, res) => {
    const { username, password, role, full_name } = req.body;
    try {
      db.prepare("INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)").run(username, password, role, full_name);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ success: false, message: "اسم المستخدم موجود مسبقاً" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  const PORT = 3000;
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
