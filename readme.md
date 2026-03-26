# **📟 Comunicações P2P de Sobrevivência (v1.0)**

Um sistema de comunicação descentralizado (Peer-to-Peer) projetado para projetos de isolamento, onde não há servidor central ou conexão com a internet global. Este software transforma máquinas na mesma rede local em nós de uma rede de rádio digital criptografada.

## **🛠️ O Conceito**
Em um cenário de “apocalipse digital”, os servidores centrais (Google, WhatsApp, Discord) são os primeiros a cair. O Survival P2P utiliza protocolos de baixo nível para descoberta e troca de mensagens:

1. **UDP Broadcast:** Para gritar na rede e encontrar outros sobreviventes sem saber o IP deles.
2. **TCP Direct:** Para estabelecer uma conexão estável e privada entre dois nós.
3. **AES-256-CBC:** Criptografia de nível militar para garantir que suas mensagens não sejam lidas por invasores.

## **🚀 Funcionalidades**
1. **Descoberta Automática:** Encontre pares na rede local com um clique.
2. **Interface Tática:** UI inspirada em terminais CRT militares (Verde Fósforo).
3. **Banco de Dados Local Protegido:** Histórico de conversas salvas em JSON criptografado.
4. **Segurança:** Todas as mensagens em segurança são protegidas por chave simétrica.
5. **Zero Dependência Externa:** Funciona totalmente offline.

## **📦 Tecnologias Utilizadas**
1. **Backend:** Node.js e TypeScript
2. **Comunicação:** dgram (UDP) e net(TCP)
3. **Interface:** HTML5, CSS3 (CRT Overlay) e Socket.io para ponte UI-Server
4. **Segurança:** Módulo cryptonativo do Node.js

## **🔧 Como Rodar**
1. Clonar o:
```bash
https://github.com/7-Dodi/Chat-p2p.git
```

2. Instale as partes::
```bash
npm install
```

3. Inicie o sistema:
```bash
npx ts-node --esm chat.ts
```

4. Acesse a interface: </br> 
Abra o navegador em: http://localhost:8081

## **🛡️ Configuração de Segurança**
O sistema utiliza uma chave de criptografia definida no arquivo chat.ts. Para uso real, comprove-se de que todos nós da sua rede compartilhamos a mesma coisa SECRET_PASSWORD.

## **📜 Licença**
Distribuído sob licença MIT. Veja LICENSEpara mais informações.