// Doctor Reports JavaScript
class DoctorReports {
    constructor() {
        this.currentUser = null;
        this.reports = [];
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
            console.error('Error initializing doctor reports:', error);
            this.showError('Failed to initialize reports page');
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
                                await this.loadReports();
                                this.updateUserInfo();
                this.updateStats();
                this.renderRecentActivity();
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

    async loadReports() {
        try {
            // Note: Reports would typically be stored in a 'reports' collection
            // For now, we'll generate reports on-demand or store metadata
            this.reports = [];
            // Future: Load from Firebase 'reports' collection filtered by doctorId
            this.renderReports();
        } catch (error) {
            console.error('Error loading reports:', error);
        }
    }

    renderReports() {
        const container = document.getElementById('reportsList');
        if (!container) return;

        if (this.reports.length === 0) {
            container.innerHTML = `
                    <div class="text-center py-12">
                        <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                            <i class="fas fa-file-alt text-gray-400 text-2xl"></i>
                        </div>
                        <h3 class="text-xl font-bold text-gray-900 mb-2">No reports found</h3>
                        <p class="text-gray-600">Generate your first report to get started</p>
                    </div>
                `;
                return;
            }

        container.innerHTML = `
                <div class="space-y-4">
                ${this.reports.map(report => `
                    <div class="card-modern p-6 flex items-center justify-between hover:border-emerald-500 transition-all duration-300 cursor-pointer transform hover:scale-[1.01]" 
                         onclick="doctorReports.viewReport('${report.id}')">
                            <div class="flex items-center space-x-4">
                                <div class="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0">
                                    <i class="fas fa-file-pdf text-white text-xl"></i>
                                </div>
                                <div>
                                    <h3 class="text-lg font-bold text-gray-900">${report.title}</h3>
                                    <p class="text-gray-600 text-sm"><i class="fas fa-calendar mr-2"></i>${report.date} • ${report.type}</p>
                                ${report.size ? `<p class="text-gray-600 text-sm"><i class="fas fa-file mr-2"></i>${report.size}</p>` : ''}
                                </div>
                            </div>
                            <div class="flex items-center space-x-4">
                                <span class="px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-600">
                                ${report.status || 'completed'}
                                </span>
                            <button class="btn-outline btn-sm" onclick="event.stopPropagation(); doctorReports.downloadReport('${report.id}')">
                                    <i class="fas fa-download mr-2"></i>Download
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
    }

    updateStats() {
        const totalReports = this.reports.length;
        const now = new Date();
        const thisMonth = now.getMonth();
        const thisYear = now.getFullYear();
        
        const monthReports = this.reports.filter(report => {
            if (report.date) {
                const reportDate = new Date(report.date);
                return reportDate.getMonth() === thisMonth && reportDate.getFullYear() === thisYear;
            }
            return false;
        }).length;

        const lastReport = this.reports.length > 0 
            ? new Date(this.reports[0].date || 0).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
            : 'Never';

        const totalReportsEl = document.getElementById('totalReports');
        const monthReportsEl = document.getElementById('monthReports');
        const lastReportEl = document.getElementById('lastReport');
        
        if (totalReportsEl) totalReportsEl.textContent = totalReports;
        if (monthReportsEl) monthReportsEl.textContent = monthReports;
        if (lastReportEl) lastReportEl.textContent = lastReport;
    }

    renderRecentActivity() {
        const container = document.getElementById('recentActivity');
        if (!container) return;

        const activities = this.reports.slice(0, 5).map(report => ({
            action: 'Report generated',
            report: report.title,
            time: this.getTimeAgo(new Date(report.date || report.createdAt || Date.now()))
        }));

        if (activities.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8">
                    <p class="text-gray-600 text-sm">No recent activity</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
                <div class="space-y-3">
                    ${activities.map(activity => `
                    <div class="p-3 bg-gray-50 rounded-xl border-2 border-gray-200">
                            <p class="text-sm font-semibold text-gray-900">${activity.action}</p>
                            <p class="text-xs text-gray-600">${activity.report}</p>
                            <p class="text-xs text-gray-500 mt-1">${activity.time}</p>
                        </div>
                    `).join('')}
                </div>
            `;
    }

    getTimeAgo(date) {
        const seconds = Math.floor((new Date() - date) / 1000);
        if (seconds < 60) return 'Just now';
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
        const days = Math.floor(hours / 24);
        return `${days} day${days > 1 ? 's' : ''} ago`;
    }

    async generateReport() {
        try {
            this.showLoading(true);
            
            // Collect data for report
            const [patientsSnapshot, appointmentsSnapshot, analysesSnapshot] = await Promise.all([
                window.firebaseDatabaseMethods.get(window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users')),
                window.firebaseDatabaseMethods.get(window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments')),
                window.firebaseDatabaseMethods.get(window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses'))
            ]);

            let patientsCount = 0;
            let appointmentsCount = 0;
            let analysesCount = 0;

            if (patientsSnapshot.exists()) {
                const users = patientsSnapshot.val();
                patientsCount = Object.values(users).filter(u => u.role === 'patient').length;
            }

            if (appointmentsSnapshot.exists()) {
                const appointments = appointmentsSnapshot.val();
                appointmentsCount = Object.values(appointments).filter(a => a.doctorId === this.currentUser.uid).length;
            }

            if (analysesSnapshot.exists()) {
                const analyses = analysesSnapshot.val();
                analysesCount = Object.values(analyses).length;
            }

            // Create report data
            const reportData = {
                id: `RPT-${Date.now()}`,
                title: `Practice Report - ${new Date().toLocaleDateString()}`,
                date: new Date().toISOString().split('T')[0],
                type: 'Monthly',
                status: 'completed',
                doctorId: this.currentUser.uid,
                data: {
                    totalPatients: patientsCount,
                    totalAppointments: appointmentsCount,
                    totalAnalyses: analysesCount,
                    generatedAt: new Date().toISOString()
                },
                createdAt: new Date().toISOString(),
                timestamp: Date.now()
            };

            // Save report metadata to Firebase
            const reportsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'reports');
            const newReportRef = window.firebaseDatabaseMethods.push(reportsRef);
            await window.firebaseDatabaseMethods.set(newReportRef, reportData);

            this.reports.unshift(reportData);
            this.renderReports();
            this.updateStats();
            this.renderRecentActivity();
            
            this.showSuccess('Report generated successfully');
            this.showLoading(false);
        } catch (error) {
            console.error('Error generating report:', error);
            this.showError('Failed to generate report');
            this.showLoading(false);
        }
    }

    downloadReport(reportId) {
        const report = this.reports.find(r => r.id === reportId);
        if (!report) {
            this.showError('Report not found');
            return;
        }

        // Generate CSV content from report data
        const csvContent = [
            ['Practice Report', report.title],
            ['Generated Date', new Date(report.date).toLocaleDateString()],
            ['Total Patients', report.data?.totalPatients || '0'],
            ['Total Appointments', report.data?.totalAppointments || '0'],
            ['Total Analyses', report.data?.totalAnalyses || '0']
        ].map(row => row.join(',')).join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${report.title.replace(/\s+/g, '-')}.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
        
        this.showSuccess('Report downloaded successfully');
    }

    async exportAll() {
        try {
            if (this.reports.length === 0) {
                this.showInfo('No reports to export');
                return;
            }

            const csvContent = [
                ['Title', 'Date', 'Type', 'Status'].join(','),
                ...this.reports.map(report => [
                    `"${report.title}"`,
                    report.date,
                    report.type,
                    report.status
                ].join(','))
            ].join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `all-reports-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
            
            this.showSuccess('All reports exported successfully');
        } catch (error) {
            console.error('Error exporting reports:', error);
            this.showError('Failed to export reports');
        }
    }

    viewReport(reportId) {
        const report = this.reports.find(r => r.id === reportId);
        if (report) {
            // Could open a modal or navigate to report view page
            this.showInfo(`Opening report: ${report.title}`);
        }
    }

    setupEventListeners() {
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        const generateReportBtn = document.getElementById('generateReportBtn');
        const exportAllBtn = document.getElementById('exportAllBtn');
        const scheduleBtn = document.getElementById('scheduleBtn');
        const settingsBtn = document.getElementById('settingsBtn');

        if (generateReportBtn) generateReportBtn.addEventListener('click', () => this.generateReport());
        if (exportAllBtn) exportAllBtn.addEventListener('click', () => this.exportAll());
        if (scheduleBtn) scheduleBtn.addEventListener('click', () => this.showInfo('Report scheduling feature coming soon'));
        if (settingsBtn) settingsBtn.addEventListener('click', () => this.showInfo('Report settings feature coming soon'));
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
            setTimeout(() => notification.remove(), 3000);
        }
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.doctorReports = new DoctorReports();
});
} else {
    window.doctorReports = new DoctorReports();
}
