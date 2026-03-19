import fs from "fs";
import dotenv from "dotenv";
import { Game } from "@gathertown/gather-game-client";

dotenv.config();

const SPACE_ID = process.env.GATHER_SPACE_ID;
const API_KEY = process.env.GATHER_API_KEY;
const MAP_ID = process.env.GATHER_MAP_ID;
const BOT_NAME = process.env.BOT_NAME || "Agente IA";
const STATE_FILE = process.env.STATE_FILE || "../backend/runtime/state.json";

const game = new Game(
  SPACE_ID,
  () => Promise.resolve({ apiKey: API_KEY }),
);

// posição da "mesa" / descanso
const HOME = { x: 24, y: 14 };

// área onde ela pode circular quando estiver trabalhando
const WORK_ROUTE = [
  { x: 23, y: 14 },
  { x: 24, y: 14 },
  { x: 25, y: 14 },

  { x: 25, y: 13 },
  { x: 25, y: 12 },

  { x: 24, y: 12 },
  { x: 23, y: 12 },

  { x: 23, y: 13 },

  { x: 24, y: 13 },

  { x: 24, y: 15 },
  { x: 23, y: 15 },
  { x: 25, y: 15 },
];

let currentStatus = "idle";
let npcEntered = false;
let routeIndex = 0;

function readState() {
  try {
    const raw = fs.readFileSync(STATE_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (error) {
    console.log("Erro lendo state.json:", error.message);
    return { status: "idle", detail: "Sem estado" };
  }
}

function setBotVisual(status, detail = "") {
  try {
    const statusText =
      status === "working"
        ? `🤖 Lendo emails...`
        : status === "sending"
        ? `📤 Enviando WhatsApp...`
        : status === "error"
        ? `❌ Erro`
        : `✅ Aguardando`;

    const displayName =
      status === "working"
        ? "Agente IA - trabalhando"
        : status === "sending"
        ? "Agente IA - enviando"
        : status === "error"
        ? "Agente IA - erro"
        : BOT_NAME;

    // nome visível do NPC
    if (typeof game.setName === "function") {
      game.setName(displayName);
    }

    // texto/status, se a SDK suportar
    if (typeof game.setTextStatus === "function") {
      game.setTextStatus(detail ? `${statusText} ${detail}` : statusText);
    }

    console.log("Visual atualizado:", displayName, "-", statusText, "-", detail);
  } catch (error) {
    console.log("Não consegui atualizar visual:", error.message);
  }
}

function goHome() {
  try {
    game.teleport(MAP_ID, HOME.x, HOME.y);
    console.log(`Voltando para mesa: ${HOME.x}, ${HOME.y}`);
  } catch (error) {
    console.log("Erro ao voltar para mesa:", error.message);
  }
}

function doWorkingMovement() {
  const next = WORK_ROUTE[routeIndex];

  try {
    game.teleport(MAP_ID, next.x, next.y);
    console.log(`Movendo para: ${next.x}, ${next.y}`);
    routeIndex = (routeIndex + 1) % WORK_ROUTE.length;
  } catch (error) {
    console.log("Erro ao mover:", error.message);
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
      console.log("Monitorando estado do backend...");

      setInterval(() => {
        const state = readState();
        const status = state.status || "idle";
        const detail = state.detail || "";

        console.log("Estado atual:", status, "-", detail);

        // se mudou de estado, atualiza visual
        if (status !== currentStatus) {
          currentStatus = status;
          setBotVisual(status, detail);

          if (status === "idle") {
            goHome();
          }

          if (status === "error") {
            goHome();
          }
        } else {
          // mantém o texto atualizado mesmo sem mudar status
          setBotVisual(status, detail);
        }

        // movimento só quando estiver trabalhando/enviando
        if (status === "working" || status === "sending") {
          doWorkingMovement();
        }
      }, 1500);
    }, 3000);
  }
});

game.connect();