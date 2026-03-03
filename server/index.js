import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import helmet from "helmet";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nanoid } from "nanoid";
import { createStore } from "./store.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || "*";

const app = express();
const httpServer = createServer(app);

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json());

// Serve React build if present (production)
const clientDist = path.resolve(__dirname, "../client/dist");
app.use(express.static(clientDist));

// ── Store ──────────────────────────────────────────────────────────────────
const store = await createStore();

// ── Rate Limiter (per socket, simple token-bucket) ─────────────────────────
const RATE_LIMIT = { tokens: 5, interval: 3000 }; // 5 msgs per 3 s
const buckets = new Map();

function rateLimitOk(socketId) {
  const now = Date.now();
  let bucket = buckets.get(socketId);
  if (!bucket) {
    bucket = { tokens: RATE_LIMIT.tokens, last: now };
    buckets.set(socketId, bucket);
  }
  const elapsed = now - bucket.last;
  bucket.tokens = Math.min(RATE_LIMIT.tokens, bucket.tokens + (elapsed / RATE_LIMIT.interval) * RATE_LIMIT.tokens);
  bucket.last = now;
  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    return true;
  }
  return false;
}

// ── Socket.IO ──────────────────────────────────────────────────────────────
const io = new Server(httpServer, {
  cors: { origin: CORS_ORIGIN, methods: ["GET", "POST"] },
  pingInterval: 25000,
  pingTimeout: 20000,
});

io.on("connection", (socket) => {
  let currentRoom = null;
  let userName = null;
  let userId = null;

  socket.on("join", ({ roomId, name, uid }) => {
    if (!roomId || !name) return;

    // sanitise
    userName = String(name).slice(0, 30);
    userId = uid || nanoid(12);
    currentRoom = String(roomId).slice(0, 64);

    socket.join(currentRoom);

    // send history
    const history = store.getMessages(currentRoom);
    socket.emit("history", { messages: history, userId });

    // broadcast join
    const joinMsg = {
      type: "system",
      text: `${userName} が入室しました`,
      ts: new Date().toISOString(),
    };
    store.addMessage(currentRoom, joinMsg);
    io.to(currentRoom).emit("message", joinMsg);
  });

  socket.on("message", ({ text }) => {
    if (!currentRoom || !text) return;
    if (!rateLimitOk(socket.id)) {
      socket.emit("error_msg", { text: "送信が早すぎます。少し待ってください。" });
      return;
    }

    const msg = {
      type: "message",
      userId,
      userName,
      text: String(text).slice(0, 2000),
      ts: new Date().toISOString(),
    };
    store.addMessage(currentRoom, msg);
    io.to(currentRoom).emit("message", msg);
  });

  socket.on("disconnect", () => {
    buckets.delete(socket.id);
    if (!currentRoom || !userName) return;
    const leaveMsg = {
      type: "system",
      text: `${userName} が退室しました`,
      ts: new Date().toISOString(),
    };
    store.addMessage(currentRoom, leaveMsg);
    io.to(currentRoom).emit("message", leaveMsg);
  });
});

// ── REST: create room ──────────────────────────────────────────────────────
app.post("/api/rooms", (_req, res) => {
  const roomId = nanoid(16); // 推測耐性: 16 chars ≈ 85 bits
  res.json({ roomId });
});

// SPA fallback
app.get("*", (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});

// ── Start ──────────────────────────────────────────────────────────────────
httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
