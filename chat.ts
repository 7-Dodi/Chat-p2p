import * as dgram from "dgram";
import * as net from "net";
import * as readline from "readline";
import * as fs from "fs/promises";
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from "crypto";
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import path from "path";
import { fileURLToPath } from "url";

// Configuração para encontrar a pasta 'public' em modo ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer); // <--- AQUI O "io" É CRIADO!

// Serve os arquivos da pasta public (HTML/CSS/JS)
app.use(express.static(path.join(__dirname, "public")));

// Constantes
const DB_FILE = "survival_log.json";
const ALGORITHM = "aes-256-cbc";
const IV_LENGTH = 16;
const SECRET_PASSWORD = "uma-senha-muito-segura-e-secreta";
const ENCRYPTION_KEY = createHash("sha256").update(SECRET_PASSWORD).digest();

//Banco de dados
interface Database {
  contacts: Record<string, string>; // Nome -> IP
  history: Array<{ from: string; text: string; date: string }>;
}

// Configurações
const UDP_PORT = 41234;
const TCP_PORT = 3000;
const UI_PORT = 8081;
const BROADCAST_ADDR = "255.255.255.255";

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

// Banco de dados em memória (Key-Value)
const peers = new Map<string, string>(); // Nome -> IP
let myName = "";

/** * --- MOTOR DE DESCOBERTA (UDP) ---
 * Responsável por gritar "Há alguém aí?" e responder a outros.
 */
const discovery = dgram.createSocket("udp4");

discovery.on("message", (msg, rinfo) => {
  const data = JSON.parse(msg.toString());

  if (data.type === "DISCOVERY_REQUEST" && data.name !== myName) {
    console.log(`\n[Sinal recebido de: ${data.name} em ${rinfo.address}]`);
    peers.set(data.name, rinfo.address);
    io.emit("update-contacts", Object.fromEntries(peers));

    // Responde diretamente para quem perguntou
    const response = Buffer.from(
      JSON.stringify({ type: "DISCOVERY_RESPONSE", name: myName }),
    );
    discovery.send(response, UDP_PORT, rinfo.address);
  }

  if (data.type === "DISCOVERY_RESPONSE") {
    peers.set(data.name, rinfo.address);
    io.emit("update-contacts", Object.fromEntries(peers));
    console.log(`\n[Amigo encontrado: ${data.name} (${rinfo.address})]`);
  }
});

discovery.on("listening", () => {
  discovery.setBroadcast(true);
  console.log(`Servidor de descoberta ativo na porta ${UDP_PORT}`);
});

discovery.bind(UDP_PORT);

/**
 * --- CRIPTOGRAFIA ---
 * Funções auxiliares para criptografia e descriptografia
 */

export function encrypt(text: string): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  // Guardamos o IV junto com o texto para poder descriptografar depois
  return iv.toString("hex") + ":" + encrypted.toString("hex");
}

export function decrypt(text: string): string {
  const textParts = text.split(":");
  const iv = Buffer.from(textParts.shift()!, "hex");
  const encryptedText = Buffer.from(textParts.join(":"), "hex");
  const decipher = createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}


/** 
 * --- INICIALIZAÇÃO DO BANCO DE DADOS ---
 * Se o banco de dados não existir, cria um novo.
 */

async function loadDB(): Promise<Database> {
  try {
    const encryptedData = await fs.readFile(DB_FILE, "utf-8");
    const decryptedJson = decrypt(encryptedData); // <--- Abrindo o cofre
    return JSON.parse(decryptedJson);
  } catch {
    // Se o arquivo não existir, retorna um banco vazio
    return { contacts: {}, history: [] };
  }
}

async function saveDB(db: Database) {
  const jsonString = JSON.stringify(db, null, 2);
  const encryptedData = encrypt(jsonString); // <--- Proteção ativa
  await fs.writeFile(DB_FILE, encryptedData);
}

/**
 * --- MOTOR DE COMUNICAÇÃO (TCP) ---
 * Responsável por receber mensagens de texto.
 */

// --- PONTE ENTRE INTERFACE (UI) E MOTOR P2P ---
io.on("connection", (socket) => {
  console.log("\n[UI] Interface conectada ao motor P2P.");

  // Quando a UI envia o codinome
  socket.on("ui-login", (name) => {
    myName = name;
    console.log(`[UI] Sobrevivente identificado: ${myName}`);
    // Envia os contatos já conhecidos do DB para a nova UI
    socket.emit("update-contacts", Object.fromEntries(peers));
  });

  // Quando você clica em "Emitir Sinal de Presença" na UI
  socket.on("ui-discover", () => {
    console.log("[UI] Comando de busca recebido.");
    broadcastPresence();
  });

  // Quando você envia uma mensagem pela UI
  socket.on("ui-send-msg", ({ target, text }) => {
    console.log(`[UI] Enviando mensagem para ${target}...`);
    sendMessage(target, text);
  });
});

const tcpServer = net.createServer((socket) => {
  socket.on("data", async (data) => {
    const rawMsg = data.toString();
    const [sender, ...textParts] = rawMsg.split(":");
    const text = textParts.join(":").trim();
    console.log(`\n> ${rawMsg}`);

    // 1. Salvar no histórico
    const db = await loadDB();
    db.history.push({
      from: sender!.trim(),
      text: rawMsg,
      date: new Date().toISOString(),
    });
    await saveDB(db);

    // 2. Envia para a Interface Gráfica!
    io.emit("new-msg", { from: sender!.trim(), text: text });
  });
});

tcpServer.listen(TCP_PORT, "0.0.0.0", () => {
  console.log(`Servidor de mensagens ativo na porta ${TCP_PORT}`);
});

/**
 * --- INTERFACE E LÓGICA DE COMANDO ---
 */
function broadcastPresence() {
  const msg = Buffer.from(
    JSON.stringify({ type: "DISCOVERY_REQUEST", name: myName }),
  );
  discovery.send(msg, UDP_PORT, BROADCAST_ADDR);
  console.log("Procurando sobreviventes na rede...");
}

function sendMessage(targetName: string, message: string) {
  const ip = peers.get(targetName);
  if (!ip) {
    console.log("Usuário não encontrado. Tente 'buscar' primeiro.");
    return;
  }

  const client = new net.Socket();
  client.connect(TCP_PORT, ip, () => {
    client.write(`${myName}: ${message}`);
    client.destroy();
  });
}

async function start() {
  const db = await loadDB();

  // Carregar contatos conhecidos para a memória
  if (db.contacts) {
    Object.entries(db.contacts).forEach(([name, ip]) => peers.set(name, ip));
  }

  console.log(`--- SISTEMA P2P AGUARDANDO INTERFACE ---`);
  // rl.question("Qual seu codinome de sobrevivente? ", async (answer) => {
  //   myName = answer;
  //   console.clear();
  //   console.log(`--- SISTEMA P2P ATIVO: ${myName} ---`);

  //   // 1. Carregar contatos conhecidos para a memória do app
  //   Object.entries(db.contacts).forEach(([name, ip]) => peers.set(name, ip));

  //   // 2. Listar conversas recentes
  //   const recentNames = [...new Set(db.history.map((m) => m.from))].slice(-5);

  //   if (recentNames.length > 0) {
  //     console.log("\n[!] Conversas recentes encontradas:");
  //     recentNames.forEach((name) => {
  //       const ip = db.contacts[name] || "IP desconhecido";
  //       console.log(` - ${name} (${ip})`);
  //     });
  //   } else {
  //     console.log("\n[!] Nenhuma conversa anterior registrada.");
  //   }

  //   console.log("\nComandos: 'buscar', 'lista', 'msg <nome> <texto>'");
  //   menu();
  // });
}

function menu() {
  rl.question("", (input) => {
    const [cmd, ...args] = input.split(" ");

    if (cmd === "buscar") {
      broadcastPresence();
    } else if (cmd === "lista") {
      console.log("Sobreviventes conhecidos:", Array.from(peers.entries()));
    } else if (cmd === "msg") {
      const target = args[0];
      const text = args.slice(1).join(" ");
      sendMessage(target!, text);
    }

    menu();
  });
}

start();

httpServer.listen(UI_PORT, () => {
  console.log(`[UI] Interface gráfica ativa em: http://localhost:${UI_PORT}`);
});