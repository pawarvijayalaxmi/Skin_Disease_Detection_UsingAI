// Patient Forum JavaScript
class PatientForum {
  constructor() {
    this.currentUser = null;
    this.questions = [];
    this.currentQuestion = null;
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
    // New question button
    const newQuestionBtn = document.getElementById('newQuestionBtn');
    if (newQuestionBtn) {
      newQuestionBtn.addEventListener('click', () => this.showModal('newQuestionModal'));
    }

    // Close modals
    const closeQuestionModal = document.getElementById('closeQuestionModal');
    if (closeQuestionModal) {
      closeQuestionModal.addEventListener('click', () => this.closeModal('newQuestionModal'));
    }

    const closeQuestionDetailModal = document.getElementById('closeQuestionDetailModal');
    if (closeQuestionDetailModal) {
      closeQuestionDetailModal.addEventListener('click', () => this.closeModal('questionDetailModal'));
    }

    // Search
    const searchBtn = document.getElementById('searchBtn');
    if (searchBtn) {
      searchBtn.addEventListener('click', () => this.searchQuestions());
    }

    const searchInput = document.getElementById('searchForum');
    if (searchInput) {
      searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          this.searchQuestions();
        }
      });
    }

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }
  }

  checkAuthState() {
    if (!window.firebaseAuthMethods) return;
    
    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        this.currentUser = user;
        this.loadUserData();
        this.loadQuestions();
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

  async loadQuestions() {
    try {
      const questionsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'forum/questions');
      const snapshot = await window.firebaseDatabaseMethods.get(questionsRef);
      
      if (snapshot.exists()) {
        const allQuestions = Object.entries(snapshot.val()).map(([id, data]) => ({
          id,
          ...data
        }));
        
        // Sort by date (newest first)
        this.questions = allQuestions.sort((a, b) => {
          const dateA = new Date(a.createdAt || a.timestamp || 0);
          const dateB = new Date(b.createdAt || b.timestamp || 0);
          return dateB - dateA;
        });
      } else {
        this.questions = [];
      }
      
      this.displayQuestions();
    } catch (error) {
      console.error('Error loading questions:', error);
      this.questions = [];
      this.displayQuestions();
    }
  }

  displayQuestions() {
    const questionsList = document.getElementById('questionsList');
    if (!questionsList) return;

    if (this.questions.length === 0) {
      questionsList.innerHTML = `
        <div class="text-center py-12 card-modern">
          <div class="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
            <i class="fas fa-question-circle text-white text-3xl"></i>
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-3">No questions yet</h3>
          <p class="text-gray-600 mb-6">Be the first to ask a question and start a discussion!</p>
          <button class="btn-primary" onclick="patientForum.showModal('newQuestionModal')">
            <i class="fas fa-plus mr-2"></i>
            Ask a Question
          </button>
        </div>
      `;
      return;
    }

    questionsList.innerHTML = this.questions.map(question => {
      const createdAt = new Date(question.createdAt || question.timestamp);
      const repliesCount = question.replies ? Object.keys(question.replies).length : 0;
      
      return `
        <div class="card-modern p-6 hover:shadow-xl transition-all duration-300 cursor-pointer" onclick="patientForum.viewQuestion('${question.id}')">
          <div class="flex items-start justify-between mb-4">
            <div class="flex-1">
              <h3 class="text-xl font-bold text-gray-900 mb-2">${question.title || 'Untitled Question'}</h3>
              <p class="text-gray-600 line-clamp-2">${question.content || ''}</p>
            </div>
            <span class="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold ml-4">
              ${question.category || 'general'}
            </span>
          </div>
          
          <div class="flex items-center justify-between mt-4 pt-4 border-t border-gray-200">
            <div class="flex items-center space-x-4 text-sm text-gray-600">
              <div class="flex items-center space-x-2">
                <i class="fas fa-user-circle"></i>
                <span>${question.authorName || 'Anonymous'}</span>
              </div>
              <div class="flex items-center space-x-2">
                <i class="fas fa-clock"></i>
                <span>${this.formatDate(createdAt)}</span>
              </div>
            </div>
            <div class="flex items-center space-x-4">
              <div class="flex items-center space-x-2 text-blue-600">
                <i class="fas fa-comments"></i>
                <span class="font-semibold">${repliesCount} ${repliesCount === 1 ? 'reply' : 'replies'}</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  async viewQuestion(questionId) {
    try {
      const questionRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `forum/questions/${questionId}`);
      const snapshot = await window.firebaseDatabaseMethods.get(questionRef);
      
      if (!snapshot.exists()) {
        alert('Question not found');
        return;
      }

      this.currentQuestion = { id: questionId, ...snapshot.val() };
      this.displayQuestionDetail();
      this.showModal('questionDetailModal');
    } catch (error) {
      console.error('Error loading question:', error);
      alert('Failed to load question details');
    }
  }

  displayQuestionDetail() {
    const contentDiv = document.getElementById('questionDetailContent');
    const titleDiv = document.getElementById('questionDetailTitle');
    
    if (!contentDiv || !this.currentQuestion) return;

    if (titleDiv) {
      titleDiv.textContent = this.currentQuestion.title || 'Question Details';
    }

    const createdAt = new Date(this.currentQuestion.createdAt || this.currentQuestion.timestamp);
    const replies = this.currentQuestion.replies ? Object.entries(this.currentQuestion.replies).map(([id, data]) => ({
      id,
      ...data
    })).sort((a, b) => {
      const dateA = new Date(a.createdAt || a.timestamp || 0);
      const dateB = new Date(b.createdAt || b.timestamp || 0);
      return dateA - dateB;
    }) : [];

    contentDiv.innerHTML = `
      <div class="space-y-6">
        <!-- Question -->
        <div class="card-modern p-6">
          <div class="flex items-start justify-between mb-4">
            <div class="flex-1">
              <div class="flex items-center space-x-3 mb-3">
                <div class="w-12 h-12 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-full flex items-center justify-center">
                  <span class="text-white font-bold">${(this.currentQuestion.authorName || 'A').charAt(0).toUpperCase()}</span>
                </div>
                <div>
                  <div class="font-semibold text-gray-900">${this.currentQuestion.authorName || 'Anonymous'}</div>
                  <div class="text-sm text-gray-600">${this.formatDate(createdAt)}</div>
                </div>
              </div>
              <h3 class="text-2xl font-bold text-gray-900 mb-3">${this.currentQuestion.title || 'Untitled Question'}</h3>
              <p class="text-gray-700 whitespace-pre-wrap">${this.currentQuestion.content || ''}</p>
              <div class="mt-4">
                <span class="px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-semibold">
                  ${this.currentQuestion.category || 'general'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- Replies Section -->
        <div>
          <div class="flex items-center justify-between mb-4">
            <h4 class="text-xl font-bold text-gray-900">
              <i class="fas fa-comments text-blue-600 mr-2"></i>
              Replies (${replies.length})
            </h4>
          </div>
          
          <div class="space-y-4 mb-6">
            ${replies.length === 0 ? `
              <div class="text-center py-8 card-modern">
                <i class="fas fa-comment-slash text-gray-400 text-3xl mb-3"></i>
                <p class="text-gray-600">No replies yet. Be the first to reply!</p>
              </div>
            ` : replies.map(reply => {
              const replyDate = new Date(reply.createdAt || reply.timestamp);
              return `
                <div class="card-modern p-6">
                  <div class="flex items-start space-x-4">
                    <div class="w-10 h-10 bg-gradient-to-br from-purple-500 to-pink-600 rounded-full flex items-center justify-center flex-shrink-0">
                      <span class="text-white font-bold text-sm">${(reply.authorName || 'U').charAt(0).toUpperCase()}</span>
                    </div>
                    <div class="flex-1">
                      <div class="flex items-center justify-between mb-2">
                        <div class="font-semibold text-gray-900">${reply.authorName || 'Anonymous'}</div>
                        <div class="text-sm text-gray-600">${this.formatDate(replyDate)}</div>
                      </div>
                      <p class="text-gray-700 whitespace-pre-wrap">${reply.content || ''}</p>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Reply Form -->
          <div class="card-modern p-6">
            <h5 class="font-bold text-gray-900 mb-4">Post a Reply</h5>
            <form id="replyForm" onsubmit="event.preventDefault(); patientForum.submitReply()">
              <textarea 
                id="replyContent" 
                class="form-input-modern w-full h-32 resize-none mb-4" 
                placeholder="Type your reply here..."
                required
              ></textarea>
              <button type="submit" class="btn-primary">
                <i class="fas fa-paper-plane mr-2"></i>
                Post Reply
              </button>
            </form>
          </div>
        </div>
      </div>
    `;
  }

  async submitQuestion() {
    const title = document.getElementById('questionTitle').value.trim();
    const category = document.getElementById('questionCategory').value;
    const content = document.getElementById('questionContent').value.trim();

    if (!title || !category || !content) {
      alert('Please fill in all fields');
      return;
    }

    try {
      // Get user data
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
      const userSnapshot = await window.firebaseDatabaseMethods.get(userRef);
      const userData = userSnapshot.exists() ? userSnapshot.val() : {};

      const questionData = {
        title,
        category,
        content,
        authorId: this.currentUser.uid,
        authorName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Anonymous',
        authorEmail: this.currentUser.email,
        createdAt: new Date().toISOString(),
        timestamp: Date.now(),
        replies: {}
      };

      const questionsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'forum/questions');
      await window.firebaseDatabaseMethods.push(questionsRef, questionData);

      this.closeModal('newQuestionModal');
      document.getElementById('questionForm').reset();
      this.loadQuestions();
      
      this.showSuccessMessage('Question posted successfully!');
    } catch (error) {
      console.error('Error posting question:', error);
      alert('Failed to post question. Please try again.');
    }
  }

  async submitReply() {
    if (!this.currentQuestion) return;

    const content = document.getElementById('replyContent').value.trim();
    if (!content) {
      alert('Please enter a reply');
      return;
    }

    try {
      // Get user data
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
      const userSnapshot = await window.firebaseDatabaseMethods.get(userRef);
      const userData = userSnapshot.exists() ? userSnapshot.val() : {};

      const replyData = {
        content,
        authorId: this.currentUser.uid,
        authorName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Anonymous',
        authorEmail: this.currentUser.email,
        createdAt: new Date().toISOString(),
        timestamp: Date.now()
      };

      const repliesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `forum/questions/${this.currentQuestion.id}/replies`);
      await window.firebaseDatabaseMethods.push(repliesRef, replyData);

      document.getElementById('replyContent').value = '';
      this.viewQuestion(this.currentQuestion.id);
      this.showSuccessMessage('Reply posted successfully!');
    } catch (error) {
      console.error('Error posting reply:', error);
      alert('Failed to post reply. Please try again.');
    }
  }

  searchQuestions() {
    const searchQuery = document.getElementById('searchForum').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;

    let filtered = this.questions;

    if (categoryFilter) {
      filtered = filtered.filter(q => q.category === categoryFilter);
    }

    if (searchQuery) {
      filtered = filtered.filter(q => 
        (q.title || '').toLowerCase().includes(searchQuery) ||
        (q.content || '').toLowerCase().includes(searchQuery)
      );
    }

    // Temporarily replace questions array for display
    const originalQuestions = this.questions;
    this.questions = filtered;
    this.displayQuestions();
    this.questions = originalQuestions;
  }

  formatDate(date) {
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
    if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
    if (days < 7) return `${days} ${days === 1 ? 'day' : 'days'} ago`;
    
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('show');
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
  window.patientForum = new PatientForum();
});

