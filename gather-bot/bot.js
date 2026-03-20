import fs from "fs";
import dotenv from "dotenv";
import { Game } from "@gathertown/gather-game-client";

dotenv.config();

const SPACE_ID = process.env.GATHER_SPACE_ID;
const API_KEY = process.env.GATHER_API_KEY;
const MAP_ID = process.env.GATHER_MAP_ID;
const BOT_NAME = process.env.BOT_NAME || "Agente IA";
const STATE_FILE = process.env.STATE_FILE || "../backend/runtime/state.json";

if (!SPACE_ID || !API_KEY || !MAP_ID) {
  console.error("Faltam variáveis no .env do gather-bot.");
  console.error("Verifique: GATHER_SPACE_ID, GATHER_API_KEY, GATHER_MAP_ID");
  process.exit(1);
}

const game = new Game(
  SPACE_ID,
  () => Promise.resolve({ apiKey: API_KEY }),
);

// =========================
// POSIÇÕES
// =========================

// sofá
const HOME = { x: 30, y: 22 };

// lousa
const BOARD = { x: 32, y: 21 };

// rota sofá -> lousa
const TO_BOARD_ROUTE = [
  { x: 30, y: 22 },
  { x: 31, y: 22 },
  { x: 32, y: 22 },
  { x: 32, y: 21 },
];

// rota lousa -> sofá
const TO_HOME_ROUTE = [
  { x: 32, y: 21 },
  { x: 32, y: 22 },
  { x: 31, y: 22 },
  { x: 30, y: 22 },
];

// tempos
const TICK_MS = 1800;
const PAUSE_AT_BOARD_TICKS = 5;
const PAUSE_AT_HOME_TICKS = 2;

// =========================
// CONTROLE
// =========================

let npcEntered = false;
let currentStatus = "idle";
let currentDetail = "";

let mode = "idle"; // idle | goingToBoard | atBoard | goingHome | atHome
let routeIndex = 0;
let pauseTicks = 0;
let boardFacingDone = false;

function readState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.log("Erro lendo state.json:", error.message);
    return { status: "idle", detail: "Sem estado" };
  }
}

function safeTeleport(point) {
  try {
    game.teleport(MAP_ID, point.x, point.y);
    console.log(`Teleportando para: ${point.x}, ${point.y}`);
  } catch (error) {
    console.log("Erro ao teleportar:", error.message);
  }
}

function goHomeNow() {
  safeTeleport(HOME);
  mode = "idle";
  routeIndex = 0;
  pauseTicks = 0;
  boardFacingDone = false;
}

function setBotVisual(status, detail = "") {
  const displayName =
    status === "working"
      ? "Agente IA - trabalhando"
      : status === "sending"
      ? "Agente IA - enviando"
      : status === "error"
      ? "Agente IA - erro"
      : BOT_NAME;

  const statusText =
    status === "working"
      ? "🤖 Lendo emails..."
      : status === "sending"
      ? "📤 Enviando WhatsApp..."
      : status === "error"
      ? "❌ Erro"
      : "✅ Aguardando";

  try {
    if (typeof game.setName === "function") {
      game.setName(displayName);
    }

    if (typeof game.setTextStatus === "function") {
      game.setTextStatus(detail ? `${statusText} ${detail}` : statusText);
    }
  } catch (error) {
    console.log("Não consegui atualizar visual:", error.message);
  }

  console.log("Visual:", displayName, "|", statusText, "|", detail);
}

function startWorkCycle() {
  if (mode === "idle") {
    mode = "goingToBoard";
    routeIndex = 0;
    pauseTicks = 0;
    boardFacingDone = false;
    console.log("Iniciando ciclo: sofá -> lousa");
  }
}

function faceBoard() {
  try {
    console.log("Tentando virar para a lousa...");

    // A LOUSA ESTÁ NA DIREITA
    game.move("down");
  } catch (error) {
    console.log("Erro ao virar para a lousa:", error.message);
  }
}

function advanceWorkCycle() {
  if (mode === "goingToBoard") {
    const point = TO_BOARD_ROUTE[routeIndex];
    safeTeleport(point);
    routeIndex += 1;

    if (routeIndex >= TO_BOARD_ROUTE.length) {
      mode = "atBoard";
      pauseTicks = PAUSE_AT_BOARD_TICKS;
      routeIndex = 0;
      boardFacingDone = false;
      console.log("Chegou na lousa. Pausando...");
    }
    return;
  }

  if (mode === "atBoard") {
    // mantém virada para a lousa enquanto está parada lá
    faceBoard();

    if (!boardFacingDone) {
      boardFacingDone = true;
    }

    console.log(`Na lousa... (${pauseTicks})`);
    pauseTicks -= 1;

    if (pauseTicks <= 0) {
      mode = "goingHome";
      routeIndex = 0;
      boardFacingDone = false;
      console.log("Saindo da lousa -> sofá");
    }
    return;
  }

  if (mode === "goingHome") {
    const point = TO_HOME_ROUTE[routeIndex];
    safeTeleport(point);
    routeIndex += 1;

    if (routeIndex >= TO_HOME_ROUTE.length) {
      mode = "atHome";
      pauseTicks = PAUSE_AT_HOME_TICKS;
      routeIndex = 0;
      console.log("Chegou no sofá. Pausando...");
    }
    return;
  }

  if (mode === "atHome") {
    console.log(`No sofá... (${pauseTicks})`);
    pauseTicks -= 1;

    if (pauseTicks <= 0) {
      mode = "goingToBoard";
      routeIndex = 0;
      boardFacingDone = false;
      console.log("Voltando ao ciclo: sofá -> lousa");
    }
  }
}

game.subscribeToConnection((connected) => {
  console.log("Conectado:", connected);

  if (connected && !npcEntered) {
    npcEntered = true;

    console.log("Entrando como NPC...");
    game.enter({
      isNpc: true,
      name: BOT_NAME,
      map: MAP_ID,
      x: HOME.x,
      y: HOME.y,
    });

    setTimeout(() => {
      goHomeNow();
      console.log("Monitorando estado do backend...");

      setInterval(() => {
        const state = readState();
        const status = state.status || "idle";
        const detail = state.detail || "";

        const changed = status !== currentStatus || detail !== currentDetail;
        currentStatus = status;
        currentDetail = detail;

        if (changed) {
          console.log("Estado atual:", status, "-", detail);
          setBotVisual(status, detail);
        }

        if (status === "working" || status === "sending") {
          startWorkCycle();
          advanceWorkCycle();
          return;
        }

        if (status === "idle") {
          if (mode !== "idle") {
            console.log("Backend idle. Voltando para o sofá.");
            goHomeNow();
          }
          return;
        }

        if (status === "error") {
          console.log("Backend em erro. Voltando para o sofá.");
          goHomeNow();
        }
      }, TICK_MS);
    }, 3000);
  }
});

game.connect();