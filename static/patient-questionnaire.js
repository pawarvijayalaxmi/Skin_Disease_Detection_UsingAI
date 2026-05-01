// Patient Questionnaire JavaScript
class PatientQuestionnaire {
  constructor() {
    this.currentUser = null;
    this.formData = {};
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
    // Form submission
    const form = document.getElementById('questionnaireForm');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        this.submitQuestionnaire();
      });
    }

    // Conditional fields
    this.setupConditionalFields();

    // Progress tracking
    this.trackProgress();

    // Logout
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }
  }

  setupConditionalFields() {
    // Show/hide textareas based on radio button selection
    const conditionalFields = [
      { radio: 'skinConditions', textarea: 'skinConditionsDetails' },
      { radio: 'medications', textarea: 'medicationsDetails' },
      { radio: 'allergies', textarea: 'allergiesDetails' }
    ];

    conditionalFields.forEach(({ radio, textarea }) => {
      const radioButtons = document.querySelectorAll(`input[name="${radio}"]`);
      const textareaEl = document.querySelector(`textarea[name="${textarea}"]`);

      radioButtons.forEach(radioBtn => {
        radioBtn.addEventListener('change', () => {
          if (radioBtn.value === 'yes' && textareaEl) {
            textareaEl.style.display = 'block';
            textareaEl.required = true;
          } else if (textareaEl) {
            textareaEl.style.display = 'none';
            textareaEl.required = false;
            textareaEl.value = '';
          }
        });
      });
    });
  }

  trackProgress() {
    const form = document.getElementById('questionnaireForm');
    if (!form) return;

    const requiredFields = form.querySelectorAll('[required]');
    const progressBar = document.getElementById('progressBar');
    const progressText = document.getElementById('progressText');

    const updateProgress = () => {
      let filled = 0;
      requiredFields.forEach(field => {
        if (field.type === 'checkbox' || field.type === 'radio') {
          const name = field.name;
          const checked = form.querySelector(`[name="${name}"]:checked`);
          if (checked) filled++;
        } else if (field.value.trim() !== '') {
          filled++;
        }
      });

      const progress = (filled / requiredFields.length) * 100;
      if (progressBar) {
        progressBar.style.width = `${progress}%`;
      }
      if (progressText) {
        progressText.textContent = `${Math.round(progress)}%`;
      }
    };

    form.addEventListener('change', updateProgress);
    form.addEventListener('input', updateProgress);
    updateProgress();
  }

  checkAuthState() {
    if (!window.firebaseAuthMethods) return;
    
    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        this.currentUser = user;
        this.loadUserData();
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

  async submitQuestionnaire() {
    const form = document.getElementById('questionnaireForm');
    if (!form) return;

    // Collect form data
    const formData = new FormData(form);
    const data = {};

    // Handle checkboxes (multiple values)
    const checkboxGroups = ['symptoms', 'worseningFactors'];
    checkboxGroups.forEach(group => {
      const checkboxes = form.querySelectorAll(`input[name="${group}"]:checked`);
      data[group] = Array.from(checkboxes).map(cb => cb.value);
    });

    // Handle other fields
    for (const [key, value] of formData.entries()) {
      if (!checkboxGroups.includes(key)) {
        data[key] = value;
      }
    }

    // Validate required fields
    if (!this.validateForm(data)) {
      alert('Please fill in all required fields');
      return;
    }

    try {
      // Get user data
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
      const userSnapshot = await window.firebaseDatabaseMethods.get(userRef);
      const userData = userSnapshot.exists() ? userSnapshot.val() : {};

      const questionnaireData = {
        ...data,
        patientId: this.currentUser.uid,
        patientName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Anonymous',
        patientEmail: this.currentUser.email,
        submittedAt: new Date().toISOString(),
        timestamp: Date.now()
      };

      // Save to Firebase
      const questionnairesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'questionnaires');
      await window.firebaseDatabaseMethods.push(questionnairesRef, questionnaireData);

      // Display results
      this.displayResults(data);
      this.showSuccessMessage('Questionnaire submitted successfully!');
    } catch (error) {
      console.error('Error submitting questionnaire:', error);
      alert('Failed to submit questionnaire. Please try again.');
    }
  }

  validateForm(data) {
    const required = [
      'symptomDuration', 'affectedArea', 'previousSymptoms',
      'severity', 'skinConditions', 'medications', 'allergies',
      'sunscreen', 'smoking', 'stressLevel'
    ];

    for (const field of required) {
      if (!data[field] || (Array.isArray(data[field]) && data[field].length === 0)) {
        return false;
      }
    }

    // Check if symptoms are selected
    if (!data.symptoms || data.symptoms.length === 0) {
      return false;
    }

    // Check conditional fields
    if (data.skinConditions === 'yes' && !data.skinConditionsDetails) {
      return false;
    }
    if (data.medications === 'yes' && !data.medicationsDetails) {
      return false;
    }
    if (data.allergies === 'yes' && !data.allergiesDetails) {
      return false;
    }

    return true;
  }

  displayResults(data) {
    const resultsContent = document.getElementById('resultsContent');
    if (!resultsContent) return;

    // Generate summary
    const symptoms = data.symptoms || [];
    const severity = data.severity || 'Unknown';
    const duration = data.symptomDuration || 'Unknown';

    resultsContent.innerHTML = `
      <div class="space-y-6">
        <div class="text-center mb-6">
          <div class="w-20 h-20 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <i class="fas fa-check-circle text-white text-3xl"></i>
          </div>
          <h3 class="text-2xl font-bold text-gray-900 mb-2">Questionnaire Submitted</h3>
          <p class="text-gray-600">Thank you for completing the questionnaire. Your responses have been saved.</p>
        </div>

        <div class="card-modern p-6">
          <h4 class="font-bold text-gray-900 mb-4">Summary of Your Responses</h4>
          <div class="space-y-3 text-sm">
            <div class="flex justify-between">
              <span class="text-gray-600">Symptom Duration:</span>
              <span class="font-semibold text-gray-900">${this.formatDuration(duration)}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-gray-600">Affected Area:</span>
              <span class="font-semibold text-gray-900">${this.formatArea(data.affectedArea)}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-gray-600">Symptoms:</span>
              <span class="font-semibold text-gray-900">${symptoms.join(', ')}</span>
            </div>
            <div class="flex justify-between">
              <span class="text-gray-600">Severity:</span>
              <span class="font-semibold text-gray-900">${severity.charAt(0).toUpperCase() + severity.slice(1)}</span>
            </div>
          </div>
        </div>

        <div class="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r-lg">
          <div class="flex items-start">
            <i class="fas fa-info-circle text-blue-500 mr-3 mt-1"></i>
            <div>
              <h5 class="font-bold text-blue-900 mb-2">Next Steps</h5>
              <p class="text-blue-800 text-sm mb-2">Your questionnaire responses have been saved to your medical records. A healthcare provider may review this information.</p>
              <p class="text-blue-800 text-sm">For immediate concerns or emergencies, please consult with a healthcare professional directly.</p>
            </div>
          </div>
        </div>

        <div class="flex justify-end space-x-4">
          <button class="btn-outline" onclick="patientQuestionnaire.closeModal('resultsModal')">Close</button>
          <button class="btn-primary" onclick="window.location.href='/patient/dashboard'">
            <i class="fas fa-home mr-2"></i>
            Go to Dashboard
          </button>
        </div>
      </div>
    `;

    this.showModal('resultsModal');
  }

  formatDuration(duration) {
    const map = {
      'less-than-week': 'Less than a week',
      '1-2-weeks': '1-2 weeks',
      '2-4-weeks': '2-4 weeks',
      '1-3-months': '1-3 months',
      'more-than-3-months': 'More than 3 months'
    };
    return map[duration] || duration;
  }

  formatArea(area) {
    return area ? area.charAt(0).toUpperCase() + area.slice(1) : 'Unknown';
  }

  resetForm() {
    if (confirm('Are you sure you want to reset the form? All your answers will be lost.')) {
      document.getElementById('questionnaireForm').reset();
      const progressBar = document.getElementById('progressBar');
      const progressText = document.getElementById('progressText');
      if (progressBar) progressBar.style.width = '0%';
      if (progressText) progressText.textContent = '0%';
      
      // Hide conditional textareas
      ['skinConditionsDetails', 'medicationsDetails', 'allergiesDetails'].forEach(id => {
        const textarea = document.querySelector(`textarea[name="${id}"]`);
        if (textarea) {
          textarea.style.display = 'none';
          textarea.required = false;
        }
      });
    }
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
  window.patientQuestionnaire = new PatientQuestionnaire();
});

