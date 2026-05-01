// Doctor Analytics JavaScript
class DoctorAnalytics {
    constructor() {
        this.currentUser = null;
        this.currentPeriod = 'month';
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
            console.error('Error initializing doctor analytics:', error);
            this.showError('Failed to initialize analytics page');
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
                                await this.loadAnalytics();
                                this.updateUserInfo();
                            }
                        } else if (role === 'patient') {
                            this.isRedirecting = true;
                            window.location.href = '/patient/dashboard';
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

    async loadAnalytics() {
        try {
            this.showLoading(true);
            
            await Promise.all([
                this.loadKeyMetrics(),
                this.loadPatientAcquisition(),
                this.loadConditionDistribution(),
                this.loadAppointmentTypes()
            ]);
            
                this.renderMonthlyOverview();
            this.showLoading(false);
        } catch (error) {
            console.error('Error loading analytics:', error);
            this.showError('Failed to load analytics');
            this.showLoading(false);
        }
    }

    async loadKeyMetrics() {
        try {
            // Load patients count
            const usersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
            const usersSnapshot = await window.firebaseDatabaseMethods.get(usersRef);
            let totalPatients = 0;
            if (usersSnapshot.exists()) {
                const users = usersSnapshot.val();
                totalPatients = Object.values(users).filter(u => u.role === 'patient').length;
            }

            // Load appointments count
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            const appointmentsSnapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
            let totalAppointments = 0;
            const now = new Date();
            let periodStart;
            
            switch (this.currentPeriod) {
                case 'today':
                    periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    break;
                case 'week':
                    periodStart = new Date(now);
                    periodStart.setDate(periodStart.getDate() - 7);
                    break;
                case 'month':
                    periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
                    break;
                case 'year':
                    periodStart = new Date(now.getFullYear(), 0, 1);
                    break;
            }
            
            if (appointmentsSnapshot.exists()) {
                const appointments = appointmentsSnapshot.val();
                totalAppointments = Object.values(appointments).filter(a => {
                    if (a.doctorId !== this.currentUser.uid) return false;
                    const aptDate = new Date(a.date || a.createdAt || 0);
                    return aptDate >= periodStart;
                }).length;
            }

            // Load analyses count
            const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');
            const analysesSnapshot = await window.firebaseDatabaseMethods.get(analysesRef);
            let totalAnalyses = 0;
            if (analysesSnapshot.exists()) {
                const analyses = analysesSnapshot.val();
                totalAnalyses = Object.values(analyses).filter(a => {
                    const anDate = new Date(a.createdAt || a.timestamp || 0);
                    return anDate >= periodStart;
                }).length;
            }

            const totalPatientsEl = document.getElementById('totalPatients');
            const totalAppointmentsEl = document.getElementById('totalAppointments');
            const totalAnalysesEl = document.getElementById('totalAnalyses');
            const avgRatingEl = document.getElementById('avgRating');
            
            if (totalPatientsEl) totalPatientsEl.textContent = totalPatients;
            if (totalAppointmentsEl) totalAppointmentsEl.textContent = totalAppointments;
            if (totalAnalysesEl) totalAnalysesEl.textContent = totalAnalyses;
            if (avgRatingEl) avgRatingEl.textContent = '4.8'; // Placeholder for rating calculation
        } catch (error) {
            console.error('Error loading key metrics:', error);
        }
    }

    async loadPatientAcquisition() {
        try {
            const usersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
            const snapshot = await window.firebaseDatabaseMethods.get(usersRef);
            
            if (!snapshot.exists()) return;

            const users = snapshot.val();
            const patients = Object.values(users).filter(u => u.role === 'patient');
            
            // Group by month
            const monthlyData = {};
            patients.forEach(patient => {
                if (patient.createdAt) {
                    const date = new Date(patient.createdAt);
                    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                    monthlyData[monthKey] = (monthlyData[monthKey] || 0) + 1;
                }
            });

            const sortedMonths = Object.keys(monthlyData).sort().slice(-6);
            const data = sortedMonths.map(monthKey => {
                const date = new Date(monthKey + '-01');
                return {
                    month: date.toLocaleDateString('en-US', { month: 'short' }),
                    patients: monthlyData[monthKey]
                };
            });

            this.renderPatientAcquisition(data);
        } catch (error) {
            console.error('Error loading patient acquisition:', error);
        }
    }

    async loadConditionDistribution() {
        try {
            const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');
            const snapshot = await window.firebaseDatabaseMethods.get(analysesRef);
            
            if (!snapshot.exists()) return;

            const bimanalyses = snapshot.val();
            const conditionCounts = {};
            let total = 0;

            Object.values(analyses).forEach(analysis => {
                const condition = analysis.predictedClass || 'Unknown';
                conditionCounts[condition] = (conditionCounts[condition] || 0) + 1;
                total++;
            });

            const data = Object.entries(conditionCounts)
                .map(([condition, count]) => ({
                    condition,
                    count,
                    percentage: total > 0 ? Math.round((count / total) * 100) : 0
                }))
                .sort((a, b) => b.count - a.count)
                .slice(0, 5);

            this.renderConditionDistribution(data);
        } catch (error) {
            console.error('Error loading condition distribution:', error);
        }
    }

    async loadAppointmentTypes() {
        try {
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            const snapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
            
            if (!snapshot.exists()) return;

            const appointments = snapshot.val();
            const typeCounts = {};
            let total = 0;

            Object.values(appointments).forEach(apt => {
                if (apt.doctorId === this.currentUser.uid) {
                    const type = apt.type || 'Consultation';
                    typeCounts[type] = (typeCounts[type] || 0) + 1;
                    total++;
                }
            });

            const data = Object.entries(typeCounts)
                .map(([type, count]) => ({
                    type,
                    count,
                    percentage: total > 0 ? Math.round((count / total) * 100) : 0
                }));

            this.renderAppointmentTypes(data);
        } catch (error) {
            console.error('Error loading appointment types:', error);
        }
    }

    renderPatientAcquisition(data) {
        const container = document.getElementById('patientAcquisition');
        if (!container) return;

        if (!data || data.length === 0) {
            container.innerHTML = '<div class="text-center py-8 text-gray-500 text-sm">No data available</div>';
            return;
        }

        const maxPatients = Math.max(...data.map(d => d.patients), 1);

        container.innerHTML = `
                <div class="space-y-3">
                    ${data.map(item => `
                        <div>
                            <div class="flex items-center justify-between mb-2">
                                <span class="text-sm font-semibold text-gray-700">${item.month}</span>
                                <span class="text-sm font-bold text-emerald-600">${item.patients}</span>
                            </div>
                            <div class="w-full bg-gray-200 rounded-full h-2">
                            <div class="bg-gradient-to-r from-emerald-500 to-teal-600 h-2 rounded-full" style="width: ${(item.patients / maxPatients) * 100}%"></div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
    }

    renderConditionDistribution(data) {
        const container = document.getElementById('conditionDistribution');
        if (!container) return;

        if (!data || data.length === 0) {
            container.innerHTML = '<div class="text-center py-8 text-gray-500 text-sm">No data available</div>';
            return;
        }

        container.innerHTML = `
                <div class="space-y-4">
                    ${data.map(item => `
                        <div>
                            <div class="flex items-center justify-between mb-2">
                                <span class="text-sm font-semibold text-gray-900">${item.condition}</span>
                                <span class="text-sm font-bold text-gray-900">${item.count} (${item.percentage}%)</span>
                            </div>
                            <div class="w-full bg-gray-200 rounded-full h-3">
                                <div class="bg-gradient-to-r from-emerald-500 to-teal-600 h-3 rounded-full" style="width: ${item.percentage}%"></div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
    }

    renderAppointmentTypes(data) {
        const container = document.getElementById('appointmentTypes');
        if (!container) return;

        if (!data || data.length === 0) {
            container.innerHTML = '<div class="text-center py-8 text-gray-500 text-sm">No data available</div>';
            return;
        }

        container.innerHTML = `
                <div class="space-y-4">
                    ${data.map(item => `
                        <div class="flex items-center space-x-4">
                            <div class="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0">
                            <i class="fas fa-${item.type.toLowerCase().includes('video') ? 'video' : 'user'} text-white"></i>
                            </div>
                            <div class="flex-grow">
                                <p class="font-semibold text-gray-900">${item.type}</p>
                                <div class="flex items-center space-x-2">
                                    <div class="flex-grow bg-gray-200 rounded-full h-2">
                                        <div class="bg-gradient-to-r from-blue-500 to-indigo-600 h-2 rounded-full" style="width: ${item.percentage}%"></div>
                                    </div>
                                    <span class="text-sm font-semibold text-gray-900">${item.count}</span>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
    }

    renderMonthlyOverview() {
        const chart = document.getElementById('monthlyOverviewChart');
        if (!chart) return;

        chart.innerHTML = `
            <div class="flex items-center justify-center h-full">
                <div class="text-center">
                    <i class="fas fa-chart-line text-6xl text-gray-300 mb-4"></i>
                    <p class="text-gray-500">Monthly analytics chart</p>
                    <p class="text-sm text-gray-400 mt-2">Would integrate with Chart.js or similar library</p>
                </div>
            </div>
        `;
    }

    filterByPeriod(period) {
        this.currentPeriod = period;
            
            // Update button states
        const buttons = {
            'today': document.getElementById('todayBtn'),
            'week': document.getElementById('weekBtn'),
            'month': document.getElementById('monthBtn'),
            'year': document.getElementById('yearBtn')
        };
        
        Object.keys(buttons).forEach(key => {
            if (buttons[key]) {
                buttons[key].className = key === period ? 'btn-primary btn-sm' : 'btn-outline btn-sm';
            }
        });
        
        this.loadAnalytics();
    }

    async exportAnalytics() {
        try {
            this.showInfo('Exporting analytics data...');
            // CSV export implementation would go here
        } catch (error) {
            console.error('Error exporting analytics:', error);
            this.showError('Failed to export analytics');
        }
    }

    setupEventListeners() {
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        const todayBtn = document.getElementById('todayBtn');
        const weekBtn = document.getElementById('weekBtn');
        const monthBtn = document.getElementById('monthBtn');
        const yearBtn = document.getElementById('yearBtn');
        const exportBtn = document.getElementById('exportBtn');
        
        if (todayBtn) todayBtn.addEventListener('click', () => this.filterByPeriod('today'));
        if (weekBtn) weekBtn.addEventListener('click', () => this.filterByPeriod('week'));
        if (monthBtn) monthBtn.addEventListener('click', () => this.filterByPeriod('month'));
        if (yearBtn) yearBtn.addEventListener('click', () => this.filterByPeriod('year'));
        if (exportBtn) exportBtn.addEventListener('click', () => this.exportAnalytics());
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
        // Loading state management
        console.log('Loading:', show);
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
        setTimeout(() => notification.remove(), 3000);
    }

    showError(message) {
        const notification = document.createElement('div');
        notification.className = 'fixed top-4gic right-4 bg-red-500 text-white px-6 py-4 rounded-xl shadow-2xl z-50 animate-slide-up border-2 border-red-600';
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
        setTimeout(() => notification.remove(), 3000);
    }
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.doctorAnalytics = new DoctorAnalytics();
    });
} else {
    window.doctorAnalytics = new DoctorAnalytics();
}
