// Doctor Dashboard JavaScript
class DoctorDashboard {
  constructor() {
    this.currentUser = null;
    this.patients = [];
    this.analyses = [];
    this.appointments = [];
    this.currentAnalysisId = null;
    this.currentPatientId = null;
    this.isRedirecting = false;
    this.startInitialization();
  }

  async startInitialization() {
    try {
      // Wait for Firebase to be ready
      if (!window.firebaseAuth || !window.firebaseAuthMethods) {
        await new Promise((resolve) => {
          const handler = () => {
            window.removeEventListener('firebaseReady', handler);
            resolve();
          };
          window.addEventListener('firebaseReady', handler);
          setTimeout(resolve, 500);
        });
      }
      
      this.setupEventListeners();
      this.checkAuthState();
    } catch (error) {
      console.error('Error initializing doctor dashboard:', error);
      this.showError('Failed to initialize dashboard');
    }
  }

  checkAuthState() {
    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        this.currentUser = user;
        
        setTimeout(async () => {
          if (this.isRedirecting) return;
          
          try {
            let role = await window.authManager.getUserRole(user.uid);
            
            if (!role) {
              console.log('No role found, attempting to fix for doctor');
              role = await window.authManager.checkAndFixUserRole(user.uid, 'doctor');
            }
            
            if (role === 'doctor') {
              await Promise.all([
                this.loadUserData(),
                this.loadDashboardData()
              ]);
            } else if (role === 'patient') {
              this.isRedirecting = true;
              window.location.href = '/patient/dashboard';
            } else {
              console.warn('Invalid role:', role);
              this.isRedirecting = true;
              window.location.href = '/';
            }
          } catch (error) {
            console.error('Error checking user role:', error);
            this.isRedirecting = true;
            window.location.href = '/';
          }
        }, 100);
      } else {
        if (!this.isRedirecting) {
          this.isRedirecting = true;
          window.location.href = '/doctor/login';
        }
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
    const welcomeName = document.getElementById('welcomeName');
    const doctorName = document.getElementById('doctorName');
    const userEmail = document.getElementById('userEmail');
    const userAvatar = document.getElementById('userAvatar');

    if (welcomeName) {
      welcomeName.textContent = userData.firstName || 'Doctor';
    }

    if (doctorName) {
      doctorName.textContent = userData.firstName || 'Doctor';
    }

    if (userEmail) {
      userEmail.textContent = this.currentUser.email || '';
    }

    if (userAvatar) {
      userAvatar.textContent = (userData.firstName || 'D').charAt(0).toUpperCase();
    }
  }

  async loadDashboardData() {
    try {
      this.showLoading(true);
      await Promise.all([
        this.loadPatients(),
        this.loadAnalyses(),
        this.loadAppointments()
      ]);
      this.updateStats();
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      this.showError('Failed to load dashboard data');
    } finally {
      this.showLoading(false);
    }
  }

  async loadPatients() {
    try {
      const usersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
      
      let snapshot;
      try {
        const patientsQuery = window.firebaseDatabaseMethods.query(
          usersRef,
          window.firebaseDatabaseMethods.orderByChild('role'),
          window.firebaseDatabaseMethods.equalTo('patient')
        );
        snapshot = await window.firebaseDatabaseMethods.get(patientsQuery);
      } catch (queryError) {
        if (queryError.message.includes('Index not defined')) {
          console.warn('Firebase Index not defined for users. Falling back to client-side filtering.');
          snapshot = await window.firebaseDatabaseMethods.get(usersRef);
          if (snapshot.exists()) {
            const allUsers = snapshot.val();
            this.patients = Object.entries(allUsers)
              .map(([id, data]) => ({ id, ...data }))
              .filter(user => user.role === 'patient');
            console.log('Loaded patients from fallback:', this.patients.length);
            this.renderPatients();
            return;
          }
        } else {
          throw queryError;
        }
      }
      
      if (snapshot && snapshot.exists()) {
        const patientsData = snapshot.val();
        this.patients = Object.entries(patientsData)
          .map(([id, data]) => ({ id, ...data }));
        
        console.log('Loaded patients from query:', this.patients.length);
      } else {
        this.patients = [];
      }
      
      this.renderPatients();
    } catch (error) {
      console.error('Error loading patients:', error);
      this.patients = [];
      this.renderPatients();
    }
  }

  async loadAnalyses() {
    try {
      const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');
      
      let snapshot;
      try {
        // Fetch only the most recent 20 analyses to improve performance
        const recentAnalysesQuery = window.firebaseDatabaseMethods.query(
          analysesRef,
          window.firebaseDatabaseMethods.orderByChild('timestamp'),
          window.firebaseDatabaseMethods.limitToLast(20)
        );
        snapshot = await window.firebaseDatabaseMethods.get(recentAnalysesQuery);
      } catch (queryError) {
        if (queryError.message.includes('Index not defined')) {
          console.warn('Firebase Index not defined for analyses. Falling back to full fetch.');
          snapshot = await window.firebaseDatabaseMethods.get(analysesRef);
        } else {
          throw queryError;
        }
      }
      
      if (snapshot && snapshot.exists()) {
        const analysesData = snapshot.val();
        let allAnalyses = Object.entries(analysesData).map(([id, data]) => ({
          id,
          ...data
        }));
        
        // Sort by timestamp (newest first)
        this.analyses = allAnalyses
          .sort((a, b) => {
            const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
            const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
            return tsB - tsA;
          });

        // Limit if we fetched everything
        if (this.analyses.length > 20) {
          this.analyses = this.analyses.slice(0, 20);
        }
        
        console.log('Loaded recent analyses:', this.analyses.length);
      } else {
        this.analyses = [];
      }
      
      this.renderAnalyses();
    } catch (error) {
      console.error('Error loading analyses:', error);
      this.analyses = [];
      this.renderAnalyses();
    }
  }

  async loadAppointments() {
    try {
      const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
      
      let snapshot;
      try {
        const doctorAppointmentsQuery = window.firebaseDatabaseMethods.query(
          appointmentsRef,
          window.firebaseDatabaseMethods.orderByChild('doctorId'),
          window.firebaseDatabaseMethods.equalTo(this.currentUser.uid)
        );
        snapshot = await window.firebaseDatabaseMethods.get(doctorAppointmentsQuery);
      } catch (queryError) {
        if (queryError.message.includes('Index not defined')) {
          console.warn('Firebase Index not defined for appointments. Falling back to client-side filtering.');
          snapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
          if (snapshot.exists()) {
            const allAppointments = Object.entries(snapshot.val()).map(([id, data]) => ({
              id,
              ...data
            }));
            this.appointments = allAppointments
              .filter(apt => apt.doctorId === this.currentUser.uid)
              .sort((a, b) => {
                const dateA = new Date(a.date || a.createdAt || 0);
                const dateB = new Date(b.date || b.createdAt || 0);
                return dateA - dateB;
              });
            console.log('Loaded appointments from fallback:', this.appointments.length);
            this.renderAppointments();
            return;
          }
        } else {
          throw queryError;
        }
      }
      
      if (snapshot && snapshot.exists()) {
        const appointmentsData = snapshot.val();
        this.appointments = Object.entries(appointmentsData)
          .map(([id, data]) => ({ id, ...data }))
          .sort((a, b) => {
            const dateA = new Date(a.date || a.createdAt || 0);
            const dateB = new Date(b.date || b.createdAt || 0);
            return dateA - dateB;
          });
        
        console.log('Loaded appointments for doctor:', this.appointments.length);
      } else {
        this.appointments = [];
      }
      
      this.renderAppointments();
    } catch (error) {
      console.error('Error loading appointments:', error);
      this.appointments = [];
      this.renderAppointments();
    }
  }

  updateStats() {
    // Single pass calculation for better performance
    let todayAnalyses = 0;
    let pendingReviews = 0;
    const today = new Date();
    const todayDateStr = today.toDateString();
    
    for (const analysis of this.analyses) {
      const status = analysis.status || 'pending';
      if (status === 'pending') pendingReviews++;
      
      const timestamp = analysis.timestamp || (analysis.createdAt ? new Date(analysis.createdAt).getTime() : 0);
      if (timestamp) {
        const analysisDate = new Date(timestamp);
        if (analysisDate.toDateString() === todayDateStr) {
          todayAnalyses++;
        }
      }
    }

    const totalPatients = this.patients.length;
    const upcomingAppointments = this.appointments.filter(apt => {
      const aptDate = new Date(apt.date || apt.createdAt || 0);
      return aptDate >= today && (apt.status === 'scheduled' || apt.status === 'confirmed' || apt.status === 'pending');
    }).length;

    // Batch DOM updates
    const totalPatientsEl = document.getElementById('totalPatients');
    const todayAnalysesEl = document.getElementById('todayAnalyses');
    const pendingReviewsEl = document.getElementById('pendingReviews');
    const upcomingAppointmentsEl = document.getElementById('upcomingAppointments');
    
    if (totalPatientsEl) totalPatientsEl.textContent = totalPatients;
    if (todayAnalysesEl) todayAnalysesEl.textContent = todayAnalyses;
    if (pendingReviewsEl) pendingReviewsEl.textContent = pendingReviews;
    if (upcomingAppointmentsEl) upcomingAppointmentsEl.textContent = upcomingAppointments;
  }

  renderPatients() {
    const container = document.getElementById('patientsList');
    if (!container) return;

    if (this.patients.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12">
          <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
            <i class="fas fa-users text-gray-400 text-2xl"></i>
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-2">No patients found</h3>
          <p class="text-gray-600">Patients will appear here when they register</p>
        </div>
      `;
      return;
    }

    // Show only first 5 patients on dashboard
    const displayPatients = this.patients.slice(0, 5);
    
    container.innerHTML = displayPatients.map(patient => {
      const firstName = patient.firstName || '';
      const lastName = patient.lastName || '';
      const fullName = `${firstName} ${lastName}`.trim() || 'Unknown Patient';
      const email = patient.email || 'No email';
      const avatar = firstName.charAt(0).toUpperCase() || 'P';
      const safeId = patient.id?.replace(/'/g, "\\'") || patient.id || 'unknown';
      
      return `
        <div class="patient-item p-4 bg-white rounded-xl border-2 border-gray-200 hover:border-emerald-400 hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:scale-[1.01]" onclick="doctorDashboard.viewPatient('${safeId}')">
          <div class="flex items-center space-x-4">
            <div class="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <span class="text-white font-bold text-sm">${avatar}</span>
            </div>
            <div class="flex-1">
              <h4 class="font-bold text-gray-900">${fullName}</h4>
              <p class="text-gray-600 text-sm">${email}</p>
            </div>
            <div class="text-right">
              <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                Active
              </span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  renderAnalyses() {
    const container = document.getElementById('analysesList');
    if (!container) return;

    if (this.analyses.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12">
          <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
            <i class="fas fa-microscope text-gray-400 text-2xl"></i>
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-2">No analyses to review</h3>
          <p class="text-gray-600">Patient analyses will appear here for your review</p>
        </div>
      `;
      return;
    }

    container.innerHTML = this.analyses.map(analysis => {
      const timestamp = analysis.timestamp || (analysis.createdAt ? new Date(analysis.createdAt).getTime() : Date.now());
      const createdAt = new Date(timestamp);
      const patientName = analysis.patientName || 'Unknown Patient';
      const condition = analysis.predictedClass || 'Unknown Condition';
      const confidence = typeof analysis.confidence === 'number' 
        ? parseFloat(analysis.confidence).toFixed(1) + '%' 
        : analysis.confidence || 'N/A';
      const status = analysis.status || 'pending';
      const priority = analysis.priority || 'low';
      const imageUrl = analysis.imageUrl || analysis.imgbbUrl || analysis.originalImageUrl;
      const hasImage = imageUrl && (imageUrl.startsWith('http') || imageUrl.startsWith('data:'));
      const safeId = analysis.id?.replace(/'/g, "\\'") || analysis.id || 'unknown';
      
      return `
        <div class="analysis-item p-6 bg-white rounded-xl border-2 border-gray-200 hover:border-emerald-400 hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:scale-[1.01]" 
             onclick="doctorDashboard.viewAnalysis('${safeId}')"
             ${priority === 'high' ? 'style="border-left: 4px solid rgb(239 68 68);"' : ''}>
          <div class="flex items-center space-x-4">
            ${hasImage ? `
              <div class="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0">
                <img src="${imageUrl}" alt="Analysis" class="w-full h-full object-cover">
              </div>
            ` : `
              <div class="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center flex-shrink-0">
                <i class="fas fa-microscope text-white"></i>
              </div>
            `}
            <div class="flex-1">
              <div class="flex items-center justify-between mb-2">
                <h4 class="font-bold text-gray-900 text-lg">${condition}</h4>
                <div class="flex items-center space-x-2">
                  <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${this.getStatusClass(status)}">
                    ${status.toUpperCase()}
                  </span>
                  ${priority === 'high' ? '<span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-600"><i class="fas fa-exclamation-triangle mr-1"></i>High</span>' : ''}
                </div>
              </div>
              <p class="text-gray-600 text-sm mb-1">Patient: ${patientName}</p>
              <p class="text-gray-500 text-xs mb-1">${this.formatDate(createdAt)}</p>
              <p class="text-sm text-gray-600"><span class="font-medium">Confidence:</span> ${confidence}</p>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  renderAppointments() {
    const container = document.getElementById('todaySchedule');
    if (!container) return;
    
    // Filter today's appointments
    const today = new Date();
    const todayDateStr = today.toDateString();
    const todayAppointments = this.appointments.filter(apt => {
      const aptDate = new Date(apt.date || apt.createdAt || 0);
      return aptDate.toDateString() === todayDateStr;
    });

    if (todayAppointments.length === 0) {
      container.innerHTML = `
        <div class="text-center py-8">
          <div class="w-16 h-16 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
            <i class="fas fa-calendar text-gray-400 text-xl"></i>
          </div>
          <p class="text-gray-600">No appointments scheduled for today</p>
        </div>
      `;
      return;
    }

    container.innerHTML = todayAppointments.map(appointment => {
      const patientName = appointment.patientName || 'Unknown';
      const dateObj = new Date(appointment.date); // always ISO string now
      const status = appointment.status || 'pending';
      
      return `
        <div class="appointment-item p-3 bg-white rounded-xl border-2 border-gray-200 hover:border-emerald-400 hover:shadow-lg transition-all duration-300">
          <div class="flex items-center justify-between">
            <div>
              <h4 class="font-bold text-gray-900 text-sm">${patientName}</h4>
              <p class="text-gray-600 text-xs">${dateObj.toLocaleString()}</p>
            </div>
            <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
              ${status}
            </span>
          </div>
        </div>
      `;
    }).join('');
  }

  setupEventListeners() {
    // Patient search
    const patientSearch = document.getElementById('patientSearch');
    if (patientSearch) {
      patientSearch.addEventListener('input', (e) => {
        this.searchPatients(e.target.value);
      });
    }

    // Modal close buttons
    const closeAnalysisModal = document.getElementById('closeAnalysisModal');
    if (closeAnalysisModal) {
      closeAnalysisModal.addEventListener('click', () => {
        this.closeModal('analysisModal');
      });
    }

    const closePatientModal = document.getElementById('closePatientModal');
    if (closePatientModal) {
      closePatientModal.addEventListener('click', () => {
        this.closeModal('patientModal');
      });
    }

    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        this.handleLogout();
      });
    }

    // Close modals when clicking outside
    window.addEventListener('click', (e) => {
      if (e.target.id === 'analysisModal' || e.target.id === 'patientModal') {
        this.closeModal(e.target.id);
      }
    });
  }

  searchPatients(query) {
    const filteredPatients = this.patients.filter(patient => {
      const firstName = (patient.firstName || '').toLowerCase();
      const lastName = (patient.lastName || '').toLowerCase();
      const email = (patient.email || '').toLowerCase();
      const searchTerm = query.toLowerCase();
      return firstName.includes(searchTerm) || lastName.includes(searchTerm) || email.includes(searchTerm);
    });

    const container = document.getElementById('patientsList');

    if (filteredPatients.length === 0) {
      container.innerHTML = `
        <div class="text-center py-12">
          <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
            <i class="fas fa-search text-gray-400 text-2xl"></i>
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-2">No patients found</h3>
          <p class="text-gray-600">Try adjusting your search terms</p>
        </div>
      `;
      return;
    }

    container.innerHTML = filteredPatients.map(patient => {
      const firstName = patient.firstName || '';
      const lastName = patient.lastName || '';
      const fullName = `${firstName} ${lastName}`.trim() || 'Unknown Patient';
      const email = patient.email || 'No email';
      const avatar = firstName.charAt(0).toUpperCase() || 'P';
      const safeId = patient.id?.replace(/'/g, "\\'") || patient.id || 'unknown';
      
      return `
        <div class="patient-item p-4 bg-white rounded-xl border-2 border-gray-200 hover:border-emerald-400 hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:scale-[1.01]" onclick="doctorDashboard.viewPatient('${safeId}')">
          <div class="flex items-center space-x-4">
            <div class="w-12 h-12 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0">
              <span class="text-white font-bold text-sm">${avatar}</span>
            </div>
            <div class="flex-1">
              <h4 class="font-bold text-gray-900">${fullName}</h4>
              <p class="text-gray-600 text-sm">${email}</p>
            </div>
            <div class="text-right">
              <span class="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                Active
              </span>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  viewPatient(patientId) {
    const patient = this.patients.find(p => p.id === patientId);
    if (!patient) return;
    
    this.currentPatientId = patient.id;
    this.currentPatientName = `${patient.firstName || ''} ${patient.lastName || ''}`.trim() || 'Unknown Patient';

    const container = document.getElementById('patientDetails');
    const firstName = patient.firstName || '';
    const lastName = patient.lastName || '';
    const avatar = firstName.charAt(0).toUpperCase() || 'P';
    
    container.innerHTML = `
      <div class="space-y-6">
        <div class="flex items-center space-x-4">
          <div class="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center">
            <span class="text-white font-bold text-xl">${avatar}</span>
          </div>
          <div>
            <h3 class="text-2xl font-bold text-gray-900">${firstName} ${lastName}</h3>
            <p class="text-gray-600">${patient.email || 'No email'}</p>
          </div>
        </div>
        
        <div class="grid grid-cols-2 gap-4">
          <div class="bg-blue-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
            <p class="text-gray-900">${patient.dateOfBirth || 'Not provided'}</p>
          </div>
          <div class="bg-emerald-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Gender</label>
            <p class="text-gray-900">${patient.gender || 'Not specified'}</p>
          </div>
          <div class="bg-purple-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Phone</label>
            <p class="text-gray-900">${patient.phoneNumber || 'Not provided'}</p>
          </div>
          <div class="bg-orange-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Member Since</label>
            <p class="text-gray-900">${patient.createdAt ? new Date(patient.createdAt).toLocaleDateString() : 'Unknown'}</p>
          </div>
        </div>
        
        ${patient.emergencyContact ? `
        <div class="bg-gray-50 rounded-xl p-4">
          <label class="block text-sm font-medium text-gray-700 mb-1">Emergency Contact</label>
          <p class="text-gray-900">${patient.emergencyContact}</p>
        </div>
        ` : ''}
      </div>
    `;

    this.showModal('patientModal');
  }

  viewAnalysis(analysisId) {
    this.currentAnalysisId = analysisId;
    
    const analysis = this.analyses.find(a => a.id === analysisId);
    if (!analysis) {
      console.error('Analysis not found:', analysisId);
      return;
    }

    const timestamp = analysis.timestamp || (analysis.createdAt ? new Date(analysis.createdAt).getTime() : Date.now());
    const createdAt = new Date(timestamp);
    const confidence = typeof analysis.confidence === 'number' 
      ? parseFloat(analysis.confidence).toFixed(1) 
      : parseFloat(analysis.confidence) || 0;
    const patientName = analysis.patientName || 'Unknown Patient';
    const condition = analysis.predictedClass || 'Unknown Condition';
    const status = analysis.status || 'pending';
    const priority = analysis.priority || 'low';
    const imageUrl = analysis.imageUrl || analysis.imgbbUrl || analysis.originalImageUrl;
    const hasImage = imageUrl && (imageUrl.startsWith('http') || imageUrl.startsWith('data:'));

    const container = document.getElementById('analysisPreview');
    container.innerHTML = `
      <div class="space-y-6">
        <div class="flex items-center justify-between">
          <h3 class="text-xl font-bold text-gray-900">Analysis #${analysis.id?.substring(0, 8) || 'Unknown'}</h3>
          <div class="flex items-center space-x-2">
            <span class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium ${this.getStatusClass(status)}">
              ${status.toUpperCase()}
            </span>
            ${priority === 'high' ? '<span class="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-red-100 text-red-600"><i class="fas fa-exclamation-triangle mr-1"></i>High Priority</span>' : ''}
          </div>
        </div>
        
        ${hasImage ? `
        <div class="flex justify-center">
          <img src="${imageUrl}" alt="Analysis Image" class="max-w-md rounded-xl shadow-lg" loading="lazy">
        </div>
        ` : ''}
        
        <div class="grid grid-cols-2 gap-4">
          <div class="bg-blue-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Patient Name</label>
            <p class="text-gray-900 font-semibold">${patientName}</p>
          </div>
          <div class="bg-emerald-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <p class="text-gray-900 font-semibold">${this.formatDate(createdAt)}</p>
          </div>
          <div class="bg-purple-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Email</label>
            <p class="text-gray-900 font-semibold">${analysis.patientEmail || 'N/A'}</p>
          </div>
          <div class="bg-orange-50 rounded-xl p-4">
            <label class="block text-sm font-medium text-gray-700 mb-1">Priority</label>
            <p class="text-gray-900 font-semibold capitalize">${priority}</p>
          </div>
        </div>
        
        <div class="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4">
          <label class="block text-sm font-medium text-gray-700 mb-1">AI Diagnosis</label>
          <p class="text-gray-900 text-lg font-bold">${condition}</p>
        </div>
        
        <div class="bg-gray-50 rounded-xl p-4">
          <label class="block text-sm font-medium text-gray-700 mb-2">Confidence Score</label>
          <div class="w-full bg-gray-200 rounded-full h-3">
            <div class="bg-emerald-600 h-3 rounded-full transition-all duration-500" style="width: ${confidence}%"></div>
          </div>
          <p class="text-sm text-gray-600 mt-1">${confidence}% confidence</p>
        </div>

        ${analysis.notes ? `
        <div class="bg-yellow-50 rounded-xl p-4 border-2 border-yellow-200">
          <label class="block text-sm font-medium text-yellow-800 mb-1">Notes</label>
          <p class="text-gray-700">${analysis.notes}</p>
        </div>
        ` : ''}
      </div>
    `;

    this.showModal('analysisModal');
  }

  showModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('hidden');
    }
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('hidden');
    }
  }

  async approveAnalysis() {
    try {
      const analysisId = this.currentAnalysisId;
      if (!analysisId) {
        this.showError('No analysis selected');
        return;
      }

      const analysisRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `analyses/${analysisId}`);
      
      const updates = {
        status: 'reviewed',
        reviewed: true,
        reviewedBy: this.currentUser.uid,
        reviewedAt: new Date().toISOString(),
        timestamp: Date.now()
      };

      await window.firebaseDatabaseMethods.update(analysisRef, updates);
      
      this.showSuccess('Analysis approved successfully');
      this.closeModal('analysisModal');
      
      // Reload analyses
      await this.loadAnalyses();
      this.updateStats();
    } catch (error) {
      console.error('Error approving analysis:', error);
      this.showError('Error approving analysis. Please try again.');
    }
  }

  async requestRevision() {
    try {
      const analysisId = this.currentAnalysisId;
      if (!analysisId) {
        this.showError('No analysis selected');
        return;
      }

      const revisionNotes = prompt('Please provide notes for the revision request:');
      if (!revisionNotes || !revisionNotes.trim()) {
        return;
      }

      const analysisRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `analyses/${analysisId}`);
      
      const updates = {
        status: 'revision_requested',
        reviewed: false,
        notes: revisionNotes.trim(),
        timestamp: Date.now()
      };

      await window.firebaseDatabaseMethods.update(analysisRef, updates);
      
      this.showSuccess('Revision request sent');
      this.closeModal('analysisModal');
      
      // Reload analyses
      await this.loadAnalyses();
      this.updateStats();
    } catch (error) {
      console.error('Error requesting revision:', error);
      this.showError('Error requesting revision. Please try again.');
    }
  }

  async checkAppointmentAvailability(doctorId, date, time) {
    try {
      const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
      const snapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
      
      if (!snapshot.exists()) {
        return { available: true };
      }
      
      const allAppointments = snapshot.val();
      const selectedDateTime = new Date(date + 'T' + time + ':00');
      const appointmentDuration = 30;
      const bufferTime = 15;
      
      for (const [id, apt] of Object.entries(allAppointments)) {
        if (apt.doctorId !== doctorId) continue;
        if (apt.status === 'cancelled' || apt.status === 'completed') continue;
        
        const existingDate = new Date(apt.date);
        const selectedDateOnly = new Date(selectedDateTime.getFullYear(), selectedDateTime.getMonth(), selectedDateTime.getDate());
        const existingDateOnly = new Date(existingDate.getFullYear(), existingDate.getMonth(), existingDate.getDate());
        
        if (selectedDateOnly.getTime() === existingDateOnly.getTime()) {
          const timeDiff = Math.abs(selectedDateTime.getTime() - existingDate.getTime()) / (1000 * 60);
          
          if (timeDiff < (appointmentDuration + bufferTime)) {
            return {
              available: false,
              conflictAppointment: {
                patientName: apt.patientName || 'Another patient',
                time: this.formatTimeConsistent(existingDate),
                date: this.formatDateConsistent(existingDate)
              }
            };
          }
        }
      }
      
      return { available: true };
    } catch (error) {
      console.error('Error checking availability:', error);
      return { available: true, warning: 'Could not verify availability' };
    }
  }

  formatTimeConsistent(date) {
    if (!date || isNaN(new Date(date).getTime())) return 'N/A';
    const d = new Date(date);
    const hours = d.getHours();
    const minutes = d.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    const displayMinutes = minutes.toString().padStart(2, '0');
    return `${displayHours}:${displayMinutes} ${ampm}`;
  }

  formatDateConsistent(date) {
    if (!date || isNaN(new Date(date).getTime())) return 'N/A';
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  }

  async scheduleAppointment() {
    try {
      const followupDate = prompt('Enter follow-up date (YYYY-MM-DD):');
      if (!followupDate) {
        return;
      }

      const time = prompt('Enter appointment time (HH:MM, 24-hour format, e.g., 14:00 for 2:00 PM):');
      if (!time) return;

      // Validate time format
      if (!/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/.test(time)) {
        this.showError('Invalid time format. Please use HH:MM format (e.g., 14:00 for 2:00 PM)');
        return;
      }

      // Check availability
      const availability = await this.checkAppointmentAvailability(this.currentUser.uid, followupDate, time);
      
      if (!availability.available) {
        const conflict = availability.conflictAppointment;
        this.showError(`You are unavailable at this time. There is already an appointment with ${conflict.patientName} on ${conflict.date} at ${conflict.time}. Please choose a different time or date.`);
        return;
      }

      // Create appointment date/time in local timezone, then convert to ISO
      const localDateTime = new Date(followupDate + 'T' + time + ':00');
      
      if (isNaN(localDateTime.getTime())) {
        this.showError('Invalid date or time. Please try again.');
        return;
      }

      const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
      const newAppointmentRef = window.firebaseDatabaseMethods.push(appointmentsRef);
      
      const appointmentData = {
        patientId: this.currentPatientId || 'unknown',
        patientName: this.currentPatientName || 'Unknown',
        doctorId: this.currentUser.uid,
        doctorName: `Dr. ${this.currentUser.firstName || ''} ${this.currentUser.lastName || ''}`.trim(),
        date: localDateTime.toISOString(), // Store as ISO string for consistency
        dateString: followupDate, // Store date string for easy filtering
        timeString: time, // Store time string for easy filtering
        status: 'scheduled',
        type: 'consultation',
        createdAt: new Date().toISOString(),
        timestamp: Date.now(),
        duration: 30
      };

      await window.firebaseDatabaseMethods.set(newAppointmentRef, appointmentData);
      
      this.showSuccess('Appointment scheduled successfully');
      this.closeModal('patientModal');
      
      // Reload appointments
      await this.loadAppointments();
      this.updateStats();
    } catch (error) {
      console.error('Error scheduling appointment:', error);
      this.showError('Error scheduling appointment. Please try again.');
    }
  }

  async handleLogout() {
    try {
      sessionStorage.removeItem('doctor_logged_in');
      
      if (window.firebaseAuthMethods && window.firebaseAuth) {
        await window.firebaseAuthMethods.signOut(window.firebaseAuth);
      }
      
      window.location.href = '/doctor/login';
    } catch (error) {
      console.error('Error logging out:', error);
      window.location.href = '/doctor/login';
    }
  }

  showLoading(show) {
    const loading = document.getElementById('loading');
    if (loading) {
      loading.classList.toggle('hidden', !show);
    }
  }

  showSuccess(message) {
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

  showError(message) {
    const notification = document.createElement('div');
    notification.className = 'fixed top-4 right-4 bg-red-500 text-white px-6 py-4 rounded-xl shadow-2xl z-50 animate-slide-up border-2 border-red-600';
    notification.innerHTML = `
      <div class="flex items-start">
        <div class="flex-shrink-0">
          <i class="fas fa-exclamation-triangle text-xl mr-3"></i>
        </div>
        <div class="flex-1">
          <div class="font-bold text-sm mb-1">Error</div>
          <div class="text-sm">${message}</div>
        </div>
        <button onclick="this.parentElement.remove()" class="ml-4 text-white hover:text-red-200 transition-colors">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;
    document.body.appendChild(notification);

    setTimeout(() => {
      if (notification.parentElement) {
        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';
        notification.style.transition = 'all 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
      }
    }, 5000);
  }

  formatDate(date) {
    if (!date) return 'Unknown';
    const d = date.toDate ? date.toDate() : new Date(date);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  }

  formatTime(date) {
    if (!date) return 'Unknown';
    const d = date.toDate ? date.toDate() : new Date(date);
    return d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  getStatusClass(status) {
    switch (status) {
      case 'pending':
        return 'bg-orange-100 text-orange-800';
      case 'completed':
      case 'reviewed':
        return 'bg-emerald-100 text-emerald-800';
      case 'revision_requested':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  }
}

// Initialize dashboard when DOM is loaded
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.doctorDashboard = new DoctorDashboard();
  });
} else {
  window.doctorDashboard = new DoctorDashboard();
}
