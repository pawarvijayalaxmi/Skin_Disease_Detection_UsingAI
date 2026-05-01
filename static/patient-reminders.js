// Patient Reminders JavaScript
class PatientReminders {
  constructor() {
    this.currentUser = null;
    this.reminders = [];
    this.init();
  }

  init() {
    if (typeof window.firebaseAuth !== 'undefined' && window.firebaseAuthMethods) {
      this.setupEventListeners();
      this.checkAuthState();
    } else {
      window.addEventListener('firebaseReady', () => {
        this.setupEventListeners();
        this.checkAuthState();
      });
    }
  }

  setupEventListeners() {
    // New reminder button
    const newReminderBtn = document.getElementById('newReminderBtn');
    if (newReminderBtn) {
      newReminderBtn.addEventListener('click', () => this.showModal('newReminderModal'));
    }

    // Close modal
    const closeReminderModal = document.getElementById('closeReminderModal');
    if (closeReminderModal) {
      closeReminderModal.addEventListener('click', () => this.closeModal('newReminderModal'));
    }

    // Filter
    const filterReminders = document.getElementById('filterReminders');
    if (filterReminders) {
      filterReminders.addEventListener('change', () => this.filterReminders());
    }

    // Notification settings
    ['emailNotifications', 'browserNotifications', 'dailyReminders'].forEach(id => {
      const checkbox = document.getElementById(id);
      if (checkbox) {
        checkbox.addEventListener('change', () => this.saveNotificationSettings());
      }
    });

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }

    // Request browser notification permission
    this.requestNotificationPermission();
  }

  checkAuthState() {
    if (!window.firebaseAuthMethods) return;
    
    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        this.currentUser = user;
        this.loadUserData();
        this.loadReminders();
        this.loadNotificationSettings();
      } else {
        window.location.href = '/patient/login';
      }
    });
  }

  async loadUserData() {
    try {
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
      const snapshot = await window.firebaseDatabaseMethods.get(userRef);
      
      if (snapshot.exists()) {
        const userData = snapshot.val();
        this.updateUserInterface(userData);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  }

  updateUserInterface(userData) {
    const patientName = document.getElementById('patientName');
    const userEmail = document.getElementById('userEmail');
    const userAvatar = document.getElementById('userAvatar');

    if (patientName) {
      patientName.textContent = `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Patient';
    }

    if (userEmail) {
      userEmail.textContent = this.currentUser.email;
    }

    if (userAvatar) {
      const firstName = userData.firstName || 'P';
      userAvatar.textContent = firstName.charAt(0).toUpperCase();
    }
  }

  async loadReminders() {
    try {
      const remindersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `reminders/${this.currentUser.uid}`);
      const snapshot = await window.firebaseDatabaseMethods.get(remindersRef);
      
      if (snapshot.exists()) {
        const allReminders = Object.entries(snapshot.val()).map(([id, data]) => ({
          id,
          ...data
        }));
        
        // Sort by date
        this.reminders = allReminders.sort((a, b) => {
          const dateA = new Date(`${a.date}T${a.time || '00:00'}`);
          const dateB = new Date(`${b.date}T${b.time || '00:00'}`);
          return dateA - dateB;
        });
      } else {
        this.reminders = [];
      }
      
      this.displayReminders();
      this.updateStats();
      this.scheduleNotifications();
    } catch (error) {
      console.error('Error loading reminders:', error);
      this.reminders = [];
      this.displayReminders();
    }
  }

  displayReminders() {
    const remindersList = document.getElementById('remindersList');
    const pastRemindersList = document.getElementById('pastRemindersList');
    
    if (!remindersList) return;

    const now = new Date();
    const upcoming = [];
    const past = [];

    this.reminders.forEach(reminder => {
      const reminderDate = new Date(`${reminder.date}T${reminder.time || '00:00'}`);
      if (reminderDate >= now) {
        upcoming.push(reminder);
      } else {
        past.push(reminder);
      }
    });

    // Display upcoming reminders
    if (upcoming.length === 0) {
      remindersList.innerHTML = `
        <div class="text-center py-8">
          <div class="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <i class="fas fa-calendar-check text-white text-2xl"></i>
          </div>
          <p class="text-gray-600">No upcoming reminders</p>
        </div>
      `;
    } else {
      remindersList.innerHTML = upcoming.map(reminder => this.createReminderCard(reminder)).join('');
    }

    // Display past reminders
    if (pastRemindersList) {
      if (past.length === 0) {
        pastRemindersList.innerHTML = `
          <div class="text-center py-8 text-gray-500">
            <i class="fas fa-history text-3xl mb-3"></i>
            <p>No past reminders</p>
          </div>
        `;
      } else {
        pastRemindersList.innerHTML = past.slice(0, 5).map(reminder => this.createReminderCard(reminder, true)).join('');
      }
    }
  }

  createReminderCard(reminder, isPast = false) {
    const reminderDate = new Date(`${reminder.date}T${reminder.time || '00:00'}`);
    const isOverdue = !isPast && reminderDate < new Date();
    const isToday = reminderDate.toDateString() === new Date().toDateString();
    
    const typeColors = {
      appointments: 'from-blue-500 to-indigo-600',
      checkups: 'from-emerald-500 to-teal-600',
      medication: 'from-purple-500 to-pink-600',
      other: 'from-gray-500 to-slate-600'
    };

    const typeIcons = {
      appointments: 'fa-calendar-check',
      checkups: 'fa-user-md',
      medication: 'fa-pills',
      other: 'fa-bell'
    };

    return `
      <div class="p-6 bg-white rounded-xl border-2 ${isOverdue ? 'border-red-300' : isToday ? 'border-blue-300' : 'border-gray-200'} hover:shadow-lg transition-all duration-300">
        <div class="flex items-start justify-between">
          <div class="flex items-start space-x-4 flex-1">
            <div class="w-14 h-14 bg-gradient-to-br ${typeColors[reminder.type] || typeColors.other} rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg">
              <i class="fas ${typeIcons[reminder.type] || typeIcons.other} text-white text-xl"></i>
            </div>
            <div class="flex-1">
              <div class="flex items-center space-x-3 mb-2">
                <h3 class="text-lg font-bold text-gray-900">${reminder.title || 'Untitled Reminder'}</h3>
                ${isOverdue ? '<span class="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs font-semibold">Overdue</span>' : ''}
                ${isToday ? '<span class="px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-semibold">Today</span>' : ''}
              </div>
              <p class="text-gray-600 text-sm mb-3">${reminder.description || ''}</p>
              <div class="flex items-center space-x-4 text-sm text-gray-600">
                <div class="flex items-center space-x-2">
                  <i class="fas fa-calendar"></i>
                  <span>${this.formatDate(reminderDate)}</span>
                </div>
                <div class="flex items-center space-x-2">
                  <i class="fas fa-clock"></i>
                  <span>${this.formatTime(reminderDate)}</span>
                </div>
                ${reminder.repeat && reminder.repeat !== 'none' ? `
                  <div class="flex items-center space-x-2">
                    <i class="fas fa-sync-alt"></i>
                    <span>${reminder.repeat}</span>
                  </div>
                ` : ''}
              </div>
            </div>
          </div>
          <div class="flex items-center space-x-2">
            ${!isPast ? `
              <button onclick="patientReminders.completeReminder('${reminder.id}')" class="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors" title="Mark as complete">
                <i class="fas fa-check"></i>
              </button>
            ` : ''}
            <button onclick="patientReminders.deleteReminder('${reminder.id}')" class="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  async submitReminder() {
    const title = document.getElementById('reminderTitle').value.trim();
    const type = document.getElementById('reminderType').value;
    const date = document.getElementById('reminderDate').value;
    const time = document.getElementById('reminderTime').value;
    const description = document.getElementById('reminderDescription').value.trim();
    const repeat = document.getElementById('reminderRepeat').value;

    if (!title || !type || !date || !time) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      const reminderData = {
        title,
        type,
        date,
        time,
        description,
        repeat,
        completed: false,
        createdAt: new Date().toISOString(),
        timestamp: Date.now()
      };

      const remindersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `reminders/${this.currentUser.uid}`);
      await window.firebaseDatabaseMethods.push(remindersRef, reminderData);

      this.closeModal('newReminderModal');
      document.getElementById('reminderForm').reset();
      this.loadReminders();
      
      this.showSuccessMessage('Reminder created successfully!');
    } catch (error) {
      console.error('Error creating reminder:', error);
      alert('Failed to create reminder. Please try again.');
    }
  }

  async completeReminder(reminderId) {
    try {
      const reminderRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `reminders/${this.currentUser.uid}/${reminderId}`);
      await window.firebaseDatabaseMethods.update(reminderRef, { completed: true, completedAt: new Date().toISOString() });
      
      this.loadReminders();
      this.showSuccessMessage('Reminder marked as complete!');
    } catch (error) {
      console.error('Error completing reminder:', error);
      alert('Failed to update reminder.');
    }
  }

  async deleteReminder(reminderId) {
    if (!confirm('Are you sure you want to delete this reminder?')) return;

    try {
      const reminderRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `reminders/${this.currentUser.uid}/${reminderId}`);
      await window.firebaseDatabaseMethods.remove(reminderRef);
      
      this.loadReminders();
      this.showSuccessMessage('Reminder deleted successfully!');
    } catch (error) {
      console.error('Error deleting reminder:', error);
      alert('Failed to delete reminder.');
    }
  }

  filterReminders() {
    const filter = document.getElementById('filterReminders').value;
    // This would filter the displayed reminders
    // For now, we'll just reload all reminders
    this.displayReminders();
  }

  updateStats() {
    const now = new Date();
    const upcoming = this.reminders.filter(r => {
      const reminderDate = new Date(`${r.date}T${r.time || '00:00'}`);
      return reminderDate >= now && !r.completed;
    });
    const completed = this.reminders.filter(r => r.completed);
    const overdue = this.reminders.filter(r => {
      const reminderDate = new Date(`${r.date}T${r.time || '00:00'}`);
      return reminderDate < now && !r.completed;
    });

    const upcomingCount = document.getElementById('upcomingCount');
    const completedCount = document.getElementById('completedCount');
    const overdueCount = document.getElementById('overdueCount');

    if (upcomingCount) upcomingCount.textContent = upcoming.length;
    if (completedCount) completedCount.textContent = completed.length;
    if (overdueCount) overdueCount.textContent = overdue.length;
  }

  async loadNotificationSettings() {
    try {
      const settingsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `notificationSettings/${this.currentUser.uid}`);
      const snapshot = await window.firebaseDatabaseMethods.get(settingsRef);
      
      if (snapshot.exists()) {
        const settings = snapshot.val();
        if (document.getElementById('emailNotifications')) {
          document.getElementById('emailNotifications').checked = settings.emailNotifications !== false;
        }
        if (document.getElementById('browserNotifications')) {
          document.getElementById('browserNotifications').checked = settings.browserNotifications === true;
        }
        if (document.getElementById('dailyReminders')) {
          document.getElementById('dailyReminders').checked = settings.dailyReminders !== false;
        }
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    }
  }

  async saveNotificationSettings() {
    try {
      const settings = {
        emailNotifications: document.getElementById('emailNotifications').checked,
        browserNotifications: document.getElementById('browserNotifications').checked,
        dailyReminders: document.getElementById('dailyReminders').checked
      };

      const settingsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `notificationSettings/${this.currentUser.uid}`);
      await window.firebaseDatabaseMethods.set(settingsRef, settings);
    } catch (error) {
      console.error('Error saving notification settings:', error);
    }
  }

  requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }

  scheduleNotifications() {
    // Schedule browser notifications for upcoming reminders
    if ('Notification' in window && Notification.permission === 'granted') {
      const now = new Date();
      this.reminders.forEach(reminder => {
        if (reminder.completed) return;
        
        const reminderDate = new Date(`${reminder.date}T${reminder.time || '00:00'}`);
        const timeUntil = reminderDate - now;
        
        // Schedule notification 1 hour before
        if (timeUntil > 0 && timeUntil <= 3600000) {
          setTimeout(() => {
            new Notification(`Reminder: ${reminder.title}`, {
              body: reminder.description || `Your reminder is coming up soon.`,
              icon: '/static/favicon.ico'
            });
          }, timeUntil - 3600000);
        }
      });
    }
  }

  formatDate(date) {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    } else if (date.toDateString() === tomorrow.toDateString()) {
      return 'Tomorrow';
    } else {
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined
      });
    }
  }

  formatTime(date) {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('show');
      // Set minimum date to today
      const dateInput = document.getElementById('reminderDate');
      if (dateInput) {
        dateInput.min = new Date().toISOString().split('T')[0];
      }
    }
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('show');
    }
  }

  showSuccessMessage(message) {
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-emerald-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-slide-up';
    notification.innerHTML = `
      <div class="flex items-center">
        <i class="fas fa-check-circle mr-3"></i>
        <span>${message}</span>
      </div>
    `;
    document.body.appendChild(notification);

    setTimeout(() => {
      notification.remove();
    }, 3000);
  }

  async handleLogout() {
    try {
      if (window.authManager) {
        await window.authManager.signOut();
      }
      window.location.href = '/';
    } catch (error) {
      console.error('Error logging out:', error);
    }
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.patientReminders = new PatientReminders();
});

