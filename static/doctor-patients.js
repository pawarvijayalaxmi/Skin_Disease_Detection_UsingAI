// Doctor Patients JavaScript
class DoctorPatients {
    constructor() {
        this.currentUser = null;
        this.patients = [];
        this.analyses = [];
        this.appointments = [];
        this.currentPatientId = null;
        this.searchQuery = '';
        this.statusFilter = '';
        this.sortBy = 'name';
        this.isRedirecting = false;
        this.startInitialization();
    }

    async startInitialization() {
        try {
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
            console.error('Error initializing doctor patients:', error);
            this.showError('Failed to initialize patients page');
        }
    }

    checkAuthState() {
        if (!window.firebaseAuthMethods || !window.firebaseAuth) {
            setTimeout(() => this.checkAuthState(), 100);
            return;
        }

        window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
            if (user) {
                setTimeout(async () => {
                    if (this.isRedirecting) return;
                    
                    try {
                        let role = await window.authManager.getUserRole(user.uid);
                        
                        if (!role) {
                            role = await window.authManager.checkAndFixUserRole(user.uid, 'doctor');
                        }
                        
                        if (role === 'doctor') {
                            this.currentUser = await this.getUserData(user);
                            if (this.currentUser) {
                                await Promise.all([
                                    this.loadPatients(),
                                    this.loadAnalyses(),
                                    this.loadAppointments()
                                ]);
                                this.updateUserInfo();
                                this.renderPatients();
                                this.updateQuickStats();
                                this.renderRecentActivity();
                            }
                        } else if (role === 'patient') {
                            this.isRedirecting = true;
                            window.location.href = '/patient/profile';
                        } else {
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

    async getUserData(user) {
        try {
            const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${user.uid}`);
            const snapshot = await window.firebaseDatabaseMethods.get(userRef);
            
            if (snapshot.exists()) {
                const userData = snapshot.val();
                return { 
                    uid: user.uid,
                    email: user.email,
                    ...userData 
                };
            }
            return null;
        } catch (error) {
            console.error('Error getting user data:', error);
            return null;
        }
    }

    updateUserInfo() {
        if (this.currentUser) {
            const doctorName = document.getElementById('doctorName');
            const userEmail = document.getElementById('userEmail');
            const userAvatar = document.getElementById('userAvatar');

            if (doctorName) {
                doctorName.textContent = `${this.currentUser.firstName || ''} ${this.currentUser.lastName || ''}`.trim() || 'Doctor';
            }

            if (userEmail) {
                userEmail.textContent = this.currentUser.email || '';
            }

            if (userAvatar) {
                userAvatar.textContent = (this.currentUser.firstName || 'D').charAt(0).toUpperCase();
            }
        }
    }

    async loadPatients() {
        try {
            this.showLoading(true);
            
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
                    console.warn('Index not defined for users. Falling back to full fetch.');
                    const fullSnapshot = await window.firebaseDatabaseMethods.get(usersRef);
                    if (fullSnapshot.exists()) {
                        const allData = fullSnapshot.val();
                        this.patients = Object.entries(allData)
                            .map(([id, data]) => ({ id, ...data }))
                            .filter(user => user.role === 'patient');
                        console.log('Loaded patients from fallback:', this.patients.length);
                        return;
                    }
                    snapshot = fullSnapshot;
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
        } catch (error) {
            console.error('Error loading patients:', error);
            this.showError('Failed to load patients');
        } finally {
            this.showLoading(false);
        }
    }

    async loadAnalyses() {
        try {
            const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');
            
            let snapshot;
            try {
                // Optimization: Limit to the most recent 100 analyses for activity tracking
                const recentAnalysesQuery = window.firebaseDatabaseMethods.query(
                    analysesRef,
                    window.firebaseDatabaseMethods.orderByChild('timestamp'),
                    window.firebaseDatabaseMethods.limitToLast(100)
                );
                snapshot = await window.firebaseDatabaseMethods.get(recentAnalysesQuery);
            } catch (queryError) {
                if (queryError.message.includes('Index not defined')) {
                    console.warn('Index not defined for analyses on patients page. Falling back to full fetch.');
                    snapshot = await window.firebaseDatabaseMethods.get(analysesRef);
                } else {
                    throw queryError;
                }
            }
            
            if (snapshot && snapshot.exists()) {
                const analysesData = snapshot.val();
                this.analyses = Object.entries(analysesData).map(([id, data]) => ({
                    id,
                    ...data
                }));

                // Limit if we fetched everything
                if (this.analyses.length > 100) {
                    this.analyses = this.analyses.sort((a, b) => {
                        const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                        const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                        return tsB - tsA;
                    }).slice(0, 100);
                }
            } else {
                this.analyses = [];
            }
        } catch (error) {
            console.error('Error loading analyses:', error);
            this.analyses = [];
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
                    console.warn('Index not defined for appointments on patients page. Falling back to client-side filtering.');
                    snapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
                    if (snapshot.exists()) {
                        const allData = snapshot.val();
                        this.appointments = Object.entries(allData)
                            .map(([id, data]) => ({ id, ...data }))
                            .filter(apt => apt.doctorId === this.currentUser.uid);
                        return;
                    }
                } else {
                    throw queryError;
                }
            }
            
            if (snapshot && snapshot.exists()) {
                const appointmentsData = snapshot.val();
                this.appointments = Object.entries(appointmentsData)
                    .map(([id, data]) => ({ id, ...data }));
            } else {
                this.appointments = [];
            }
        } catch (error) {
            console.error('Error loading appointments:', error);
            this.appointments = [];
        }
    }

    updateQuickStats() {
        const totalPatients = this.patients.length;
        const activePatients = this.patients.length; // All registered patients are active
        
        // Calculate new patients this month
        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();
        
        const newPatients = this.patients.filter(patient => {
            const createdAt = patient.createdAt ? new Date(patient.createdAt) : null;
            if (!createdAt) return false;
            return createdAt.getMonth() === currentMonth && createdAt.getFullYear() === currentYear;
        }).length;

        // Calculate average analyses per patient
        const totalAnalyses = this.analyses.length;
        const avgAnalyses = totalPatients > 0 ? (totalAnalyses / totalPatients).toFixed(1) : 0;

        const totalPatientsEl = document.getElementById('totalPatients');
        const activePatientsEl = document.getElementById('activePatients');
        const newPatientsEl = document.getElementById('newPatients');
        const avgAnalysesEl = document.getElementById('avgAnalyses');
        
        if (totalPatientsEl) totalPatientsEl.textContent = totalPatients;
        if (activePatientsEl) activePatientsEl.textContent = activePatients;
        if (newPatientsEl) newPatientsEl.textContent = newPatients;
        if (avgAnalysesEl) avgAnalysesEl.textContent = avgAnalyses;
    }

    renderPatients() {
        const container = document.getElementById('patientsList');
        if (!container) return;

        // Apply filters
        let filteredPatients = this.patients;
        
        // Search filter
        if (this.searchQuery) {
            const query = this.searchQuery.toLowerCase();
            filteredPatients = filteredPatients.filter(patient => {
                const firstName = (patient.firstName || '').toLowerCase();
                const lastName = (patient.lastName || '').toLowerCase();
                const email = (patient.email || '').toLowerCase();
                const id = (patient.id || '').toLowerCase();
                return firstName.includes(query) || lastName.includes(query) || email.includes(query) || id.includes(query);
            });
        }

        // Status filter
        if (this.statusFilter) {
            if (this.statusFilter === 'new') {
                const oneMonthAgo = new Date();
                oneMonthAgo.setMonth(oneMonthAgo.getMonth() - 1);
                filteredPatients = filteredPatients.filter(patient => {
                    const createdAt = patient.createdAt ? new Date(patient.createdAt) : null;
                    return createdAt && createdAt >= oneMonthAgo;
                });
            }
            // Active/inactive can be based on last activity
        }

        // Sort
        filteredPatients.sort((a, b) => {
            switch (this.sortBy) {
                case 'name':
                    const nameA = `${a.firstName || ''} ${a.lastName || ''}`.trim();
                    const nameB = `${b.firstName || ''} ${b.lastName || ''}`.trim();
                    return nameA.localeCompare(nameB);
                case 'last-visit':
                    // Sort by last analysis or appointment
                    return 0; // TODO: Implement when we have visit tracking
                case 'total-analyses':
                    const analysesA = this.analyses.filter(an => an.patientId === a.id).length;
                    const analysesB = this.analyses.filter(an => an.patientId === b.id).length;
                    return analysesB - analysesA;
                case 'registration':
                    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
                    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
                    return dateB - dateA;
                default:
                    return 0;
            }
        });

        if (filteredPatients.length === 0) {
            container.innerHTML = `
                <div class="text-center py-12">
                    <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                        <i class="fas fa-users text-gray-400 text-2xl"></i>
                    </div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">No patients found</h3>
                    <p class="text-gray-600">${this.searchQuery ? 'Try adjusting your search terms' : 'Patients will appear here when they register'}</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filteredPatients.map(patient => {
            const firstName = patient.firstName || '';
            const lastName = patient.lastName || '';
            const fullName = `${firstName} ${lastName}`.trim() || 'Unknown Patient';
            const email = patient.email || 'No email';
            const phone = patient.phoneNumber || 'No phone';
            const avatar = firstName.charAt(0).toUpperCase() || 'P';
            const safeId = patient.id?.replace(/'/g, "\\'") || patient.id || 'unknown';
            const safeName = fullName.replace(/'/g, "\\'");
            
            // Get patient stats
            const patientAnalyses = this.analyses.filter(an => an.patientId === patient.id);
            const totalAnalyses = patientAnalyses.length;
            const lastAnalysis = patientAnalyses.length > 0 
                ? patientAnalyses.sort((a, b) => {
                    const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                    const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                    return tsB - tsA;
                })[0]
                : null;
            const lastVisit = lastAnalysis 
                ? new Date(lastAnalysis.timestamp || lastAnalysis.createdAt).toLocaleDateString()
                : 'Never';
            
            // Get next appointment
            const nextAppointment = this.appointments
                .filter(apt => apt.patientId === patient.id && (apt.status === 'scheduled' || apt.status === 'confirmed'))
                .sort((a, b) => {
                    const dateA = new Date(a.date || a.createdAt || 0);
                    const dateB = new Date(b.date || b.createdAt || 0);
                    return dateA - dateB;
                })[0];
            const nextAppointmentStr = nextAppointment 
                ? new Date(nextAppointment.date || nextAppointment.createdAt).toLocaleDateString()
                : 'None scheduled';

            return `
                <div class="patient-card p-6 bg-white rounded-xl border-2 border-gray-200 hover:border-emerald-400 hover:shadow-xl transition-all duration-300 cursor-pointer transform hover:scale-[1.01]" 
                     onclick="doctorPatients.viewPatient('${safeId}')">
                    <div class="flex items-center space-x-4">
                        <div class="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0">
                            <span class="text-white font-bold text-lg">${avatar}</span>
                        </div>
                        <div class="flex-1">
                            <div class="flex items-center justify-between mb-2">
                                <h3 class="text-lg font-bold text-gray-900">${safeName}</h3>
                                <span class="px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                                    Active
                                </span>
                            </div>
                            <div class="grid grid-cols-2 gap-4 text-sm text-gray-600">
                                <div>
                                    <p><i class="fas fa-envelope mr-2"></i>${email}</p>
                                    <p><i class="fas fa-phone mr-2"></i>${phone}</p>
                                </div>
                                <div>
                                    <p><i class="fas fa-microscope mr-2"></i>${totalAnalyses} analyses</p>
                                    <p><i class="fas fa-calendar mr-2"></i>Last visit: ${lastVisit}</p>
                                </div>
                            </div>
                            ${nextAppointment ? `
                            <div class="mt-3 p-2 bg-blue-50 rounded-lg border border-blue-200">
                                <p class="text-sm text-blue-700">
                                    <i class="fas fa-calendar-check mr-2"></i>
                                    Next appointment: ${nextAppointmentStr}
                                </p>
                            </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    renderRecentActivity() {
        const container = document.getElementById('recentActivity');
        if (!container) return;

        // Get recent analyses and appointments
        const recentItems = [];
        
        // Add recent analyses
        this.analyses
            .sort((a, b) => {
                const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                return tsB - tsA;
            })
            .slice(0, 5)
            .forEach(analysis => {
                const patient = this.patients.find(p => p.id === analysis.patientId);
                if (patient) {
                    recentItems.push({
                        type: 'analysis',
                        patientName: `${patient.firstName || ''} ${patient.lastName || ''}`.trim(),
                        action: 'New analysis submitted',
                        timestamp: analysis.timestamp || (analysis.createdAt ? new Date(analysis.createdAt).getTime() : Date.now())
                    });
                }
            });

        // Add recent appointments
        this.appointments
            .filter(apt => apt.status === 'completed' || apt.status === 'cancelled')
            .sort((a, b) => {
                const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                return tsB - tsA;
            })
            .slice(0, 5)
            .forEach(appointment => {
                const patient = this.patients.find(p => p.id === appointment.patientId);
                if (patient) {
                    recentItems.push({
                        type: 'appointment',
                        patientName: `${patient.firstName || ''} ${patient.lastName || ''}`.trim(),
                        action: `Appointment ${appointment.status}`,
                        timestamp: appointment.timestamp || (appointment.createdAt ? new Date(appointment.createdAt).getTime() : Date.now())
                    });
                }
            });

        // Sort all by timestamp and take top 5
        recentItems.sort((a, b) => b.timestamp - a.timestamp).slice(0, 5);

        if (recentItems.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8">
                    <p class="text-gray-600 text-sm">No recent activity</p>
                </div>
            `;
            return;
        }

        container.innerHTML = recentItems.map(item => {
            const timeAgo = this.getTimeAgo(new Date(item.timestamp));
            return `
                <div class="p-3 bg-gray-50 rounded-xl border-2 border-gray-200">
                    <p class="text-sm font-semibold text-gray-900">${item.action}</p>
                    <p class="text-xs text-gray-600">${item.patientName} • ${timeAgo}</p>
                </div>
            `;
        }).join('');
    }

    getTimeAgo(date) {
        const seconds = Math.floor((new Date() - date) / 1000);
        if (seconds < 60) return 'just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
        const days = Math.floor(hours / 24);
        return `${days} day${days > 1 ? 's' : ''} ago`;
    }

    searchPatients() {
        const searchInput = document.getElementById('searchPatients');
        if (searchInput) {
            this.searchQuery = searchInput.value.trim();
            this.renderPatients();
        }
    }

    applyFilters() {
        const statusFilterEl = document.getElementById('statusFilter');
        const sortByEl = document.getElementById('sortBy');
        
        if (statusFilterEl) {
            this.statusFilter = statusFilterEl.value;
        }
        if (sortByEl) {
            this.sortBy = sortByEl.value;
        }
        
        this.renderPatients();
    }

    viewPatient(patientId) {
        this.currentPatientId = patientId;
        
        const patient = this.patients.find(p => p.id === patientId);
        if (!patient) return;

        const container = document.getElementById('patientDetails');
        if (!container) return;

        const firstName = patient.firstName || '';
        const lastName = patient.lastName || '';
        const fullName = `${firstName} ${lastName}`.trim() || 'Unknown Patient';
        const avatar = firstName.charAt(0).toUpperCase() || 'P';
        
        // Get patient statistics
        const patientAnalyses = this.analyses.filter(an => an.patientId === patientId);
        const patientAppointments = this.appointments.filter(apt => apt.patientId === patientId);
        const lastAnalysis = patientAnalyses.length > 0 
            ? patientAnalyses.sort((a, b) => {
                const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                return tsB - tsA;
            })[0]
            : null;

        container.innerHTML = `
            <div class="space-y-6">
                <div class="flex items-center space-x-6">
                    <div class="w-24 h-24 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center">
                        <span class="text-white font-bold text-2xl">${avatar}</span>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-gray-900">${fullName}</h3>
                        <p class="text-gray-600">${patient.email || 'No email'}</p>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div class="bg-blue-50 rounded-xl p-4">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Total Analyses</label>
                        <p class="text-2xl font-bold text-blue-600">${patientAnalyses.length}</p>
                    </div>
                    <div class="bg-emerald-50 rounded-xl p-4">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Appointments</label>
                        <p class="text-2xl font-bold text-emerald-600">${patientAppointments.length}</p>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-4">
                    <div class="bg-purple-50 rounded-xl p-4">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
                        <p class="text-gray-900">${patient.dateOfBirth || 'Not provided'}</p>
                    </div>
                    <div class="bg-orange-50 rounded-xl p-4">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Gender</label>
                        <p class="text-gray-900">${patient.gender || 'Not specified'}</p>
                    </div>
                    <div class="bg-indigo-50 rounded-xl p-4">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                        <p class="text-gray-900">${patient.phoneNumber || 'Not provided'}</p>
                    </div>
                    <div class="bg-teal-50 rounded-xl p-4">
                        <label class="block text-sm font-medium text-gray-700 mb-1">Member Since</label>
                        <p class="text-gray-900">${patient.createdAt ? new Date(patient.createdAt).toLocaleDateString() : 'Unknown'}</p>
                    </div>
                </div>

                ${lastAnalysis ? `
                <div class="bg-gray-50 rounded-xl p-4 border-2 border-gray-200">
                    <label class="block text-sm font-medium text-gray-700 mb-2">Last Analysis</label>
                    <p class="text-gray-900 font-semibold">${lastAnalysis.predictedClass || 'Unknown'}</p>
                    <p class="text-sm text-gray-600 mt-1">
                        ${new Date(lastAnalysis.timestamp || lastAnalysis.createdAt).toLocaleDateString()}
                    </p>
                </div>
                ` : ''}
            </div>
        `;

        document.getElementById('patientModal').classList.remove('hidden');
    }

    async checkAppointmentAvailability(doctorId, date, time) {
        try {
            // Optimization: Get only appointments for this specific doctor
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            const doctorAppointmentsQuery = window.firebaseDatabaseMethods.query(
                appointmentsRef,
                window.firebaseDatabaseMethods.orderByChild('doctorId'),
                window.firebaseDatabaseMethods.equalTo(doctorId)
            );
            const snapshot = await window.firebaseDatabaseMethods.get(doctorAppointmentsQuery);
            
            if (!snapshot.exists()) {
                return { available: true };
            }
            
            const allAppointments = snapshot.val();
            const selectedDateTime = new Date(date + 'T' + time + ':00');
            const appointmentDuration = 30;
            const bufferTime = 15;
            
            for (const [id, apt] of Object.entries(allAppointments)) {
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
            const patientId = this.currentPatientId;
            if (!patientId) {
                this.showError('No patient selected');
                return;
            }

            const patient = this.patients.find(p => p.id === patientId);
            const patientName = patient ? `${patient.firstName || ''} ${patient.lastName || ''}`.trim() : 'Unknown';

            const followupDate = prompt(`Enter follow-up date for ${patientName} (YYYY-MM-DD):`);
            if (!followupDate) return;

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
                patientId: patientId,
                patientName: patientName,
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
            document.getElementById('patientModal').classList.add('hidden');
            
            // Reload appointments
            await this.loadAppointments();
            this.renderPatients();
            this.renderRecentActivity();
        } catch (error) {
            console.error('Error scheduling appointment:', error);
            this.showError('Failed to schedule appointment: ' + error.message);
        }
    }

    async saveNewPatient() {
        try {
            const firstName = document.getElementById('newPatientFirstName')?.value.trim();
            const lastName = document.getElementById('newPatientLastName')?.value.trim();
            const email = document.getElementById('newPatientEmail')?.value.trim();
            const phone = document.getElementById('newPatientPhone')?.value.trim();
            const dob = document.getElementById('newPatientDOB')?.value;
            const gender = document.getElementById('newPatientGender')?.value;

            if (!firstName || !lastName || !email) {
                this.showError('Please fill in all required fields');
                return;
            }

            // Check if email already exists
            const usersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
            const snapshot = await window.firebaseDatabaseMethods.get(usersRef);
            
            if (snapshot.exists()) {
                const allUsers = snapshot.val();
                const existingUser = Object.values(allUsers).find(u => u.email === email);
                if (existingUser) {
                    this.showError('A user with this email already exists');
                    return;
                }
            }

            // Create user account first (would need Firebase Auth)
            // For now, just create user record
            const newUserRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
            const newUserPushRef = window.firebaseDatabaseMethods.push(newUserRef);
            
            const userData = {
                firstName,
                lastName,
                email,
                phoneNumber: phone,
                dateOfBirth: dob,
                gender,
                role: 'patient',
                createdAt: new Date().toISOString(),
                timestamp: Date.now()
            };

            await window.firebaseDatabaseMethods.set(newUserPushRef, userData);
            
            this.showSuccess('Patient added successfully');
            document.getElementById('addPatientModal').classList.add('hidden');
            
            // Reset form
            document.getElementById('addPatientForm').reset();
            
            // Reload patients
            await this.loadPatients();
            this.renderPatients();
            this.updateQuickStats();
        } catch (error) {
            console.error('Error saving new patient:', error);
            this.showError('Failed to add patient');
        }
    }

    async exportPatients() {
        try {
            const csvContent = [
                ['Name', 'Email', 'Phone', 'Date of Birth', 'Gender', 'Total Analyses', 'Member Since'].join(','),
                ...this.patients.map(patient => {
                    const analysesCount = this.analyses.filter(an => an.patientId === patient.id).length;
                    return [
                        `"${(patient.firstName || '')} ${(patient.lastName || '')}"`,
                        patient.email || '',
                        patient.phoneNumber || '',
                        patient.dateOfBirth || '',
                        patient.gender || '',
                        analysesCount,
                        patient.createdAt ? new Date(patient.createdAt).toLocaleDateString() : ''
                    ].join(',');
                })
            ].join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `patients-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
            
            this.showSuccess('Patient list exported successfully');
        } catch (error) {
            console.error('Error exporting patients:', error);
            this.showError('Failed to export patient list');
        }
    }

    setupEventListeners() {
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        // Search
            const searchInput = document.getElementById('searchPatients');
            if (searchInput) {
            searchInput.addEventListener('input', () => this.searchPatients());
                searchInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') {
                        this.searchPatients();
                    }
                });
            }

        const searchBtn = document.getElementById('searchBtn');
        if (searchBtn) {
            searchBtn.addEventListener('click', () => this.searchPatients());
        }

        // Filters
            const statusFilter = document.getElementById('statusFilter');
            const sortBy = document.getElementById('sortBy');
            if (statusFilter) statusFilter.addEventListener('change', () => this.applyFilters());
            if (sortBy) sortBy.addEventListener('change', () => this.applyFilters());

        // Quick actions
            const addPatientBtn = document.getElementById('addPatientBtn');
            if (addPatientBtn) {
            addPatientBtn.addEventListener('click', () => {
                document.getElementById('addPatientModal').classList.remove('hidden');
            });
            }

            const exportPatientsBtn = document.getElementById('exportPatientsBtn');
            if (exportPatientsBtn) {
                exportPatientsBtn.addEventListener('click', () => this.exportPatients());
            }

            const sendBulkMessageBtn = document.getElementById('sendBulkMessageBtn');
            if (sendBulkMessageBtn) {
            sendBulkMessageBtn.addEventListener('click', () => {
                this.showInfo('Bulk messaging feature coming soon');
            });
            }

            // Modal buttons
            const closePatientModal = document.getElementById('closePatientModal');
            if (closePatientModal) {
            closePatientModal.addEventListener('click', () => {
                document.getElementById('patientModal').classList.add('hidden');
            });
            }

            const closeAddPatientModal = document.getElementById('closeAddPatientModal');
            if (closeAddPatientModal) {
            closeAddPatientModal.addEventListener('click', () => {
                document.getElementById('addPatientModal').classList.add('hidden');
            });
            }

            const cancelAddPatient = document.getElementById('cancelAddPatient');
            if (cancelAddPatient) {
            cancelAddPatient.addEventListener('click', () => {
                document.getElementById('addPatientModal').classList.add('hidden');
                document.getElementById('addPatientForm').reset();
            });
        }

        const saveNewPatientBtn = document.getElementById('saveNewPatient');
        if (saveNewPatientBtn) {
            saveNewPatientBtn.addEventListener('click', () => this.saveNewPatient());
            }

            const scheduleAppointmentBtn = document.getElementById('scheduleAppointmentBtn');
            if (scheduleAppointmentBtn) {
                scheduleAppointmentBtn.addEventListener('click', () => this.scheduleAppointment());
            }

            const sendMessageBtn = document.getElementById('sendMessageBtn');
            if (sendMessageBtn) {
            sendMessageBtn.addEventListener('click', () => {
                this.showInfo('Messaging feature coming soon');
            });
        }

        // Close modals when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target.id === 'patientModal') {
            document.getElementById('patientModal').classList.add('hidden');
            }
            if (e.target.id === 'addPatientModal') {
            document.getElementById('addPatientModal').classList.add('hidden');
            }
        });
    }

    async handleLogout() {
        try {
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

    showInfo(message) {
        const notification = document.createElement('div');
        notification.className = 'fixed top-4 right-4 bg-blue-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-slide-up';
        notification.innerHTML = `
            <div class="flex items-center">
                <i class="fas fa-info-circle mr-3"></i>
                <span>${message}</span>
            </div>
        `;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.doctorPatients = new DoctorPatients();
    });
} else {
    window.doctorPatients = new DoctorPatients();
}
