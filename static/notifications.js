// Notification Manager for DermaAI
class NotificationManager {
    constructor() {
        this.currentUser = null;
        this.notifications = [];
        this.init();
    }

    init() {
        document.addEventListener('DOMContentLoaded', () => {
            this.setupUI();
            this.listenForAuth();
        });
    }

    setupUI() {
        const btn = document.getElementById('notificationBtn');
        const menu = document.getElementById('notificationMenu');
        const markRead = document.getElementById('markAllRead');

        if (btn && menu) {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                menu.classList.toggle('hidden');
            });

            document.addEventListener('click', () => {
                menu.classList.add('hidden');
            });

            menu.addEventListener('click', (e) => e.stopPropagation());
        }

        if (markRead) {
            markRead.addEventListener('click', () => this.markAllAsRead());
        }
    }

    listenForAuth() {
        if (!window.firebaseAuthMethods || !window.firebaseAuth) {
            setTimeout(() => this.listenForAuth(), 200);
            return;
        }

        window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, (user) => {
            if (user) {
                this.currentUser = user;
                this.startListening();
            }
        });
    }

    startListening() {
        const notifRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `notifications/${this.currentUser.uid}`);
        
        // Listen for value changes
        window.firebaseDatabaseMethods.onValue(notifRef, (snapshot) => {
            if (snapshot.exists()) {
                const data = snapshot.val();
                this.notifications = Object.entries(data)
                    .map(([id, val]) => ({ id, ...val }))
                    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                this.render();
            } else {
                this.notifications = [];
                this.render();
            }
        });
    }

    render() {
        const badge = document.getElementById('notificationBadge');
        const list = document.getElementById('notificationList');
        
        const unreadCount = this.notifications.filter(n => !n.read).length;

        if (badge) {
            if (unreadCount > 0) {
                badge.textContent = unreadCount > 9 ? '9+' : unreadCount;
                badge.classList.remove('hidden');
            } else {
                badge.classList.add('hidden');
            }
        }

        if (list) {
            if (this.notifications.length === 0) {
                list.innerHTML = `<div class="p-8 text-center text-gray-500 italic">No notifications</div>`;
                return;
            }

            list.innerHTML = this.notifications.map(n => `
                <div class="p-4 border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer ${n.read ? '' : 'bg-blue-50/30'}" onclick="window.notificationManager.markAsRead('${n.id}')">
                    <div class="flex items-start">
                        <div class="w-8 h-8 rounded-full flex items-center justify-center mr-3 flex-shrink-0 ${this.getIconClass(n.type)}">
                            <i class="${this.getIcon(n.type)} text-xs"></i>
                        </div>
                        <div class="flex-1">
                            <p class="text-sm font-semibold text-gray-900">${n.title}</p>
                            <p class="text-xs text-gray-600 mt-1">${n.message}</p>
                            <p class="text-[10px] text-gray-400 mt-2">${this.formatTime(n.timestamp)}</p>
                        </div>
                        ${n.read ? '' : '<div class="w-2 h-2 bg-blue-600 rounded-full mt-2"></div>'}
                    </div>
                </div>
            `).join('');
        }
    }

    getIconClass(type) {
        switch (type) {
            case 'success': return 'bg-emerald-100 text-emerald-600';
            case 'warning': return 'bg-orange-100 text-orange-600';
            case 'error': return 'bg-red-100 text-red-600';
            default: return 'bg-blue-100 text-blue-600';
        }
    }

    getIcon(type) {
        switch (type) {
            case 'success': return 'fas fa-check-circle';
            case 'warning': return 'fas fa-exclamation-triangle';
            case 'error': return 'fas fa-times-circle';
            default: return 'fas fa-info-circle';
        }
    }

    formatTime(ts) {
        if (!ts) return '';
        const now = Date.now();
        const diff = now - ts;
        const mins = Math.floor(diff / 60000);
        if (mins < 1) return 'Just now';
        if (mins < 60) return `${mins}m ago`;
        const hours = Math.floor(mins / 60);
        if (hours < 24) return `${hours}h ago`;
        return new Date(ts).toLocaleDateString();
    }

    async markAsRead(id) {
        const notifRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `notifications/${this.currentUser.uid}/${id}`);
        await window.firebaseDatabaseMethods.update(notifRef, { read: true });
    }

    async markAllAsRead() {
        const updates = {};
        this.notifications.forEach(n => {
            if (!n.read) {
                updates[`notifications/${this.currentUser.uid}/${n.id}/read`] = true;
            }
        });
        if (Object.keys(updates).length > 0) {
            await window.firebaseDatabaseMethods.update(window.firebaseDatabaseMethods.ref(window.firebaseDatabase), updates);
        }
    }

    /**
     * Static method to send a notification to a specific user
     */
    static async send(userId, { title, message, type = 'info' }) {
        if (!userId) return;
        const notifRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `notifications/${userId}`);
        const newNotifRef = window.firebaseDatabaseMethods.push(notifRef);
        await window.firebaseDatabaseMethods.set(newNotifRef, {
            title,
            message,
            type,
            timestamp: Date.now(),
            read: false
        });
        
        // Also trigger email via API
        try {
            fetch('/api/notify-appointment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ userId, title, message })
            });
        } catch (e) {
            console.error('Email notification trigger failed:', e);
        }
    }
}

window.notificationManager = new NotificationManager();
