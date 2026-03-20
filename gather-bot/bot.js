import fs from "fs";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { Game } from "@gathertown/gather-game-client";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SPACE_ID = process.env.GATHER_SPACE_ID;
const API_KEY = process.env.GATHER_API_KEY;
const MAP_ID = process.env.GATHER_MAP_ID; // Office Main
const BOT_NAME = process.env.BOT_NAME || "Agente IA";
const STATE_FILE = path.resolve(
  __dirname,
  process.env.STATE_FILE || "../backend/runtime/state.json"
);

const game = new Game(
  SPACE_ID,
  () => Promise.resolve({ apiKey: API_KEY })
);

// ======================================
// POSIÇÕES
// ======================================

// cadeira (onde ela começa e termina)
const SEAT = { x: 30, y: 22 };

// rota de movimentação dentro da sala
const WORK_ROUTE = [
  { x: 29, y: 23 },
  { x: 30, y: 23 },
  { x: 31, y: 23 },

  { x: 31, y: 24 },
  { x: 30, y: 24 },
  { x: 29, y: 24 },
];

let currentStatus = "idle";
let currentDetail = "";
let npcEntered = false;
let routeIndex = 0;
let monitorInterval = null;

function readState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.log("Erro lendo state.json:", error.message);
    return { status: "idle", detail: "Sem estado" };
  }
}

// ================= VISUAL =================

function getStatusText(status, detail = "") {
  const base =
    status === "working"
      ? "🤖 Lendo emails..."
      : status === "sending"
      ? "📤 Enviando WhatsApp..."
      : status === "error"
      ? "❌ Erro"
      : "✅ Aguardando";

  return detail ? `${base} ${detail}` : base;
}

function getDisplayName(status) {
  if (status === "working") return "Agente IA - trabalhando";
  if (status === "sending") return "Agente IA - enviando";
  if (status === "error") return "Agente IA - erro";
  return BOT_NAME;
}

function setBotVisual(status, detail = "") {
  try {
    const displayName = getDisplayName(status);
    const statusText = getStatusText(status, detail);

    game.setName?.(displayName);
    game.setTextStatus?.(statusText);

    console.log("Visual:", displayName, "-", statusText);
  } catch (error) {
    console.log("Erro visual:", error.message);
  }
}

// ================= MOVIMENTO =================

function teleportTo(pos) {
  try {
    game.teleport(MAP_ID, pos.x, pos.y);
    return true;
  } catch (e) {
    console.log("Erro teleport:", e.message);
    return false;
  }
}

function goToSeat() {
  teleportTo(SEAT);
  console.log("Sentando na cadeira:", SEAT);
}

function doWorkingMovement() {
  const next = WORK_ROUTE[routeIndex];

  if (teleportTo(next)) {
    console.log("Movendo:", next);
    routeIndex = (routeIndex + 1) % WORK_ROUTE.length;
  }
}

// ================= ESTADO =================

function handleState(status, detail) {
  const changed = status !== currentStatus || detail !== currentDetail;

  if (changed) {
    currentStatus = status;
    currentDetail = detail;
  }

  setBotVisual(status, detail);

  if (status === "working" || status === "sending") {
    doWorkingMovement();
    return;
  }

  // idle ou erro → senta
  goToSeat();
}

function startMonitoring() {
  if (monitorInterval) return;

  monitorInterval = setInterval(() => {
    const state = readState();
    const status = state.status || "idle";
    const detail = state.detail || "";

    console.log("Estado:", status, "-", detail);
    handleState(status, detail);
  }, 1500);
}

// ================= CONEXÃO =================

game.subscribeToConnection((connected) => {
  console.log("Conectado:", connected);

  if (!connected || npcEntered) return;
  npcEntered = true;

  console.log("Entrando como NPC...");

  game.enter({
    isNpc: true,
    name: BOT_NAME,
    map: MAP_ID,
    x: SEAT.x,
    y: SEAT.y,
  });

  setTimeout(() => {
    setBotVisual("idle", "Aguardando");
    goToSeat(); // já começa sentada
    startMonitoring();
  }, 3000);
});

game.connect();