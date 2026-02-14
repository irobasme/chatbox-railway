// app.js - Client-side JavaScript
let socket;
let currentUser = null;
let typingTimeout;

// Connexion au serveur Socket.io
function connectToServer() {
    // Détection automatique de l'URL (local ou Railway)
    socket = io();

    socket.on('connect', () => {
        console.log('✅ Connecté au serveur');
        updateStatus('Connecté', true);
    });

    socket.on('disconnect', () => {
        console.log('❌ Déconnecté du serveur');
        updateStatus('Déconnecté', false);
    });

    // Historique des messages
    socket.on('message:history', (messages) => {
        messages.forEach(msg => {
            displayMessage(msg);
        });
        scrollToBottom();
    });

    // Nouveau message reçu
    socket.on('message:receive', (message) => {
        displayMessage(message);
        scrollToBottom();
    });

    // Utilisateur rejoint
    socket.on('user:joined', (data) => {
        addSystemMessage(`${data.nickname} a rejoint le chat`);
        updateUserCount(data.userCount);
    });

    // Utilisateur part
    socket.on('user:left', (data) => {
        addSystemMessage(`${data.nickname} a quitté le chat`);
        updateUserCount(data.userCount);
    });

    // Liste des utilisateurs
    socket.on('users:list', (users) => {
        updateUsersList(users);
    });

    // Notification de frappe
    socket.on('user:typing', (nickname) => {
        showTypingIndicator(nickname);
    });

    socket.on('user:stop-typing', () => {
        hideTypingIndicator();
    });
}

// Rejoindre le chat
function joinChat() {
    const nickname = document.getElementById('nicknameInput').value.trim();
    
    if (!nickname) {
        alert('Veuillez entrer un pseudo');
        return;
    }

    if (nickname.length > 20) {
        alert('Le pseudo doit faire maximum 20 caractères');
        return;
    }

    currentUser = nickname;
    
    // Émettre l'événement de connexion
    socket.emit('user:join', nickname);
    
    // Passer à l'écran de chat
    document.getElementById('loginScreen').style.display = 'none';
    document.getElementById('chatScreen').classList.add('active');
    
    // Focus sur l'input de message
    document.getElementById('messageInput').focus();
}

// Envoyer un message
function sendMessage() {
    const input = document.getElementById('messageInput');
    const text = input.value.trim();
    
    if (!text) return;
    
    socket.emit('message:send', { text });
    
    input.value = '';
    input.style.height = 'auto';
    
    // Arrêter l'indicateur de frappe
    socket.emit('user:stop-typing');
}

// Afficher un message
function displayMessage(message) {
    const wrapper = document.getElementById('messagesWrapper');
    const isOwn = message.socketId === socket.id;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isOwn ? 'own' : ''}`;
    
    const time = new Date(message.timestamp).toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
    });
    
    messageDiv.innerHTML = `
        <div class="message-header">
            <span class="message-user">${escapeHtml(message.user)}</span>
            <span class="message-time">${time}</span>
        </div>
        <div class="message-bubble">${escapeHtml(message.text)}</div>
    `;
    
    wrapper.appendChild(messageDiv);
}

// Ajouter un message système
function addSystemMessage(text) {
    const wrapper = document.getElementById('messagesWrapper');
    const messageDiv = document.createElement('div');
    messageDiv.className = 'system-message';
    messageDiv.textContent = text;
    wrapper.appendChild(messageDiv);
    scrollToBottom();
}

// Mettre à jour le statut
function updateStatus(text, connected) {
    const statusText = document.getElementById('statusText');
    statusText.textContent = text;
    
    const statusDot = document.querySelector('.status-dot');
    statusDot.style.background = connected ? 'var(--accent-blue)' : '#ff4a4a';
    statusDot.style.boxShadow = connected ? '0 0 12px var(--accent-blue)' : '0 0 12px #ff4a4a';
}

// Mettre à jour le compteur d'utilisateurs
function updateUserCount(count) {
    document.getElementById('userCount').textContent = `${count} utilisateur${count > 1 ? 's' : ''} en ligne`;
    document.getElementById('onlineCount').textContent = count;
}

// Mettre à jour la liste des utilisateurs
function updateUsersList(users) {
    const usersList = document.getElementById('usersList');
    usersList.innerHTML = '';
    
    users.forEach(user => {
        const userDiv = document.createElement('div');
        userDiv.className = 'user-item';
        
        const initial = user.charAt(0).toUpperCase();
        
        userDiv.innerHTML = `
            <div class="user-avatar">${initial}</div>
            <div class="user-name">${escapeHtml(user)}</div>
        `;
        
        usersList.appendChild(userDiv);
    });
}

// Afficher l'indicateur de frappe
function showTypingIndicator(nickname) {
    const indicator = document.getElementById('typingIndicator');
    const typingUser = document.getElementById('typingUser');
    
    typingUser.textContent = `${nickname} est en train d'écrire`;
    indicator.classList.add('active');
    
    scrollToBottom();
}

// Masquer l'indicateur de frappe
function hideTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    indicator.classList.remove('active');
}

// Scroll automatique vers le bas
function scrollToBottom() {
    const wrapper = document.getElementById('messagesWrapper');
    setTimeout(() => {
        wrapper.scrollTop = wrapper.scrollHeight;
    }, 100);
}

// Échapper le HTML pour éviter les injections
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Gestion de l'input de message
document.addEventListener('DOMContentLoaded', () => {
    // Connexion au serveur
    connectToServer();
    
    const messageInput = document.getElementById('messageInput');
    const nicknameInput = document.getElementById('nicknameInput');
    
    // Auto-resize du textarea
    messageInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = Math.min(this.scrollHeight, 120) + 'px';
        
        // Indicateur de frappe
        socket.emit('user:typing');
        
        clearTimeout(typingTimeout);
        typingTimeout = setTimeout(() => {
            socket.emit('user:stop-typing');
        }, 1000);
    });
    
    // Envoyer avec Entrée
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    
    // Rejoindre avec Entrée
    nicknameInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            joinChat();
        }
    });
});
