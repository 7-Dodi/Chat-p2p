const socket = io();

// Seletores do DOM
const btnDiscover = document.getElementById("btn-discover");
const btnSend = document.getElementById("btn-send");
const msgInput = document.getElementById("msg-input");
const chatHistory = document.getElementById("chat-history");
const contactList = document.getElementById("contact-list");
const myCodenameDisplay = document.getElementById("my-codename");
const targetDisplay = document.getElementById("target-codename");

let myName = "";
let selectedTarget = null;

// 1. LOGIN DE SOBREVIVENTE
// Assim que abrir, pedimos o codinome
window.onload = () => {
  const name = prompt("IDENTIFIQUE-SE, SOBREVIVENTE:");
  if (name) {
    myName = name;
    myCodenameDisplay.innerText = myName;
    socket.emit("ui-login", myName);
  } else {
    window.location.reload();
  }
};

// 2. DESCOBERTA (UDP)
btnDiscover.onclick = () => {
  addSystemMessage("EMITINDO SINAL DE BUSCA VIA BROADCAST...");
  socket.emit("ui-discover");
};

// 3. SELEÇÃO DE CONTATO
function selectContact(name) {
  selectedTarget = name;
  targetDisplay.innerText = name;
  msgInput.disabled = false;
  btnSend.disabled = false;
  msgInput.focus();

  // Limpa destaque de outros e foca no selecionado
  document
    .querySelectorAll("#contact-list li")
    .forEach((li) => li.classList.remove("selected"));
  // (Adicionaremos a classe via lógica de renderização abaixo)
}

// 4. ENVIO DE MENSAGEM
const performSend = () => {
  const text = msgInput.value.trim();
  if (text && selectedTarget) {
    socket.emit("ui-send-msg", { target: selectedTarget, text: text });
    appendMessage(myName, text, "sent");
    msgInput.value = "";
  }
};

btnSend.onclick = performSend;
msgInput.onkeypress = (e) => {
  if (e.key === "Enter") performSend();
};

// 5. ESCUTANDO O BACKEND (SOCKET.IO EVENTS)

// Atualiza lista de contatos
socket.on("update-contacts", (contacts) => {
  contactList.innerHTML = "";
  Object.keys(contacts).forEach((name) => {
    const li = document.createElement("li");
    li.innerText = `${name} (${contacts[name]})`;
    li.className = "online"; // Por padrão tratamos como ativo se veio no update
    li.onclick = () => selectContact(name);
    contactList.appendChild(li);
  });
});

// Recebe nova mensagem do P2P
socket.on("new-msg", ({ from, text }) => {
  appendMessage(from, text, "received");
  // Se não for o alvo atual, avisa o usuário
  if (from !== selectedTarget) {
    addSystemMessage(`NOVA TRANSMISSÃO DE: ${from}`);
  }
});

// Helpers de Interface
function appendMessage(sender, text, type) {
  const div = document.createElement("div");
  div.className = `msg ${type}`;
  div.innerHTML = `<span class="sender">${sender}:</span> ${text}`;
  chatHistory.appendChild(div);
  chatHistory.scrollTop = chatHistory.scrollHeight; // Auto-scroll
}

function addSystemMessage(text) {
  const div = document.createElement("div");
  div.className = "msg system";
  div.innerText = `>> ${text}`;
  chatHistory.appendChild(div);
  chatHistory.scrollTop = chatHistory.scrollHeight;
}
