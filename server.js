// server.js - Serveur principal de la messagerie
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Configuration
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.static('public'));

// Route principale
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Stockage des utilisateurs connectés
const users = new Map();
let messageHistory = []; // Historique des 50 derniers messages
const MAX_HISTORY = 50;

// Gestion des connexions Socket.io
io.on('connection', (socket) => {
  console.log(`🔌 Nouveau client connecté: ${socket.id}`);

  // Connexion d'un utilisateur
  socket.on('user:join', (nickname) => {
    // Stocker l'utilisateur
    users.set(socket.id, {
      id: socket.id,
      nickname: nickname,
      joinedAt: new Date()
    });

    console.log(`👤 ${nickname} a rejoint le chat`);

    // Envoyer l'historique des messages au nouvel utilisateur
    socket.emit('message:history', messageHistory);

    // Notifier tous les utilisateurs
    io.emit('user:joined', {
      nickname: nickname,
      userCount: users.size
    });

    // Envoyer la liste des utilisateurs connectés
    const userList = Array.from(users.values()).map(u => u.nickname);
    io.emit('users:list', userList);
  });

  // Réception d'un message
  socket.on('message:send', (data) => {
    const user = users.get(socket.id);
    
    if (!user) {
      console.log('❌ Message reçu d\'un utilisateur non connecté');
      return;
    }

    const message = {
      id: Date.now() + Math.random(), // ID unique
      user: user.nickname,
      text: data.text,
      timestamp: new Date().toISOString(),
      socketId: socket.id
    };

    console.log(`💬 ${user.nickname}: ${data.text}`);

    // Ajouter à l'historique
    messageHistory.push(message);
    
    // Limiter l'historique
    if (messageHistory.length > MAX_HISTORY) {
      messageHistory = messageHistory.slice(-MAX_HISTORY);
    }

    // Diffuser le message à tous
    io.emit('message:receive', message);
  });

  // Notification de frappe
  socket.on('user:typing', () => {
    const user = users.get(socket.id);
    if (user) {
      socket.broadcast.emit('user:typing', user.nickname);
    }
  });

  // Arrêt de frappe
  socket.on('user:stop-typing', () => {
    const user = users.get(socket.id);
    if (user) {
      socket.broadcast.emit('user:stop-typing', user.nickname);
    }
  });

  // Déconnexion
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    
    if (user) {
      console.log(`👋 ${user.nickname} s'est déconnecté`);
      
      users.delete(socket.id);

      // Notifier tous les utilisateurs
      io.emit('user:left', {
        nickname: user.nickname,
        userCount: users.size
      });

      // Mettre à jour la liste des utilisateurs
      const userList = Array.from(users.values()).map(u => u.nickname);
      io.emit('users:list', userList);
    } else {
      console.log(`🔌 Client ${socket.id} déconnecté`);
    }
  });
});

// Démarrage du serveur
server.listen(PORT, '0.0.0.0', () => {
  console.log('='.repeat(60));
  console.log('🚀 SERVEUR CHATBOX DÉMARRÉ');
  console.log('='.repeat(60));
  console.log(`\n✅ Serveur en écoute sur le port ${PORT}`);
  console.log(`📱 URL locale: http://localhost:${PORT}`);
  console.log(`\n🌍 Pour Railway: Le serveur sera accessible via l'URL Railway`);
  console.log('\n🛑 Appuie sur Ctrl+C pour arrêter\n');
  console.log('='.repeat(60) + '\n');
});

// Gestion propre de l'arrêt
process.on('SIGTERM', () => {
  console.log('\n👋 Arrêt du serveur...');
  server.close(() => {
    console.log('✅ Serveur fermé proprement');
    process.exit(0);
  });
});
