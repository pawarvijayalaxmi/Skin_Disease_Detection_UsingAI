// Doctor Analyses JavaScript
class DoctorAnalyses {
    constructor() {
        this.currentUser = null;
        this.analyses = [];
        this.patients = [];
        this.currentAnalysisId = null;
        this.searchQuery = '';
        this.statusFilter = '';
        this.dateFilter = '';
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
            console.error('Error initializing doctor analyses:', error);
            this.showError('Failed to initialize analyses page');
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
                                    this.loadAnalyses(),
                                    this.loadPatients()
                                ]);
                                this.updateUserInfo();
                                this.renderAnalyses();
                                this.updateQuickStats();
                                this.renderPriorityQueue();
                            }
                        } else if (role === 'patient') {
                            this.isRedirecting = true;
                            window.location.href = '/patient/analyses';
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
            const usersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
            const snapshot = await window.firebaseDatabaseMethods.get(usersRef);
            
            if (snapshot.exists()) {
                const allUsers = snapshot.val();
                this.patients = Object.entries(allUsers)
                    .map(([id, data]) => ({ id, ...data }))
                    .filter(user => user.role === 'patient');
            }
        } catch (error) {
            console.error('Error loading patients:', error);
        }
    }

    setupEventListeners() {
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

            // Search functionality
            const searchBtn = document.getElementById('searchBtn');
            if (searchBtn) {
                searchBtn.addEventListener('click', () => this.searchAnalyses());
            }

        const searchInput = document.getElementById('searchAnalyses');
        if (searchInput) {
            searchInput.addEventListener('input', () => this.searchAnalyses());
            searchInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.searchAnalyses();
                }
            });
        }

            // Filters
            const statusFilter = document.getElementById('statusFilter');
            const dateFilter = document.getElementById('dateFilter');
            if (statusFilter) statusFilter.addEventListener('change', () => this.applyFilters());
            if (dateFilter) dateFilter.addEventListener('change', () => this.applyFilters());

            // Action buttons
            const exportAnalysesBtn = document.getElementById('exportAnalysesBtn');
            const generateReportBtn = document.getElementById('generateReportBtn');
            const settingsBtn = document.getElementById('settingsBtn');
            
        if (exportAnalysesBtn) exportAnalysesBtn.addEventListener('click', () => this.exportAnalyses());
        if (generateReportBtn) generateReportBtn.addEventListener('click', () => this.showInfo('Report generation coming soon'));
        if (settingsBtn) settingsBtn.addEventListener('click', () => this.showInfo('Settings coming soon'));

            // Modal buttons
            const closeAnalysisModal = document.getElementById('closeAnalysisModal');
            if (closeAnalysisModal) {
                closeAnalysisModal.addEventListener('click', () => this.closeAnalysisModal());
            }

            const requestRevisionBtn = document.getElementById('requestRevisionBtn');
            const scheduleFollowupBtn = document.getElementById('scheduleFollowupBtn');
            const approveAnalysisBtn = document.getElementById('approveAnalysisBtn');
            
        if (requestRevisionBtn) requestRevisionBtn.addEventListener('click', () => this.requestRevision());
        if (scheduleFollowupBtn) scheduleFollowupBtn.addEventListener('click', () => this.scheduleFollowup());
        if (approveAnalysisBtn) approveAnalysisBtn.addEventListener('click', () => this.approveAnalysis());

        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target.id === 'analysisModal') {
                this.closeAnalysisModal();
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

    async loadAnalyses() {
        try {
            this.showLoading(true);
            
            const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');
            const snapshot = await window.firebaseDatabaseMethods.get(analysesRef);
            
            if (snapshot.exists()) {
                const allAnalyses = snapshot.val();
                this.analyses = Object.entries(allAnalyses)
                    .map(([id, data]) => ({ id, ...data }))
                    .sort((a, b) => {
                        const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                        const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                        return tsB - tsA; // Newest first
                    });
                
                console.log('Loaded analyses:', this.analyses.length);
            } else {
                this.analyses = [];
            }
        } catch (error) {
            console.error('Error loading analyses:', error);
            this.showError('Failed to load analyses');
        } finally {
            this.showLoading(false);
        }
    }

    renderAnalyses() {
            const analysesList = document.getElementById('analysesList');
            if (!analysesList) return;

            if (!this.analyses || this.analyses.length === 0) {
                analysesList.innerHTML = `
                    <div class="text-center py-12">
                        <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                            <i class="fas fa-microscope text-gray-400 text-2xl"></i>
                        </div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">No analyses found</h3>
                    <p class="text-gray-600">${this.searchQuery || this.statusFilter || this.dateFilter ? 'Try adjusting your filters' : 'New patient analyses will appear here for your review'}</p>
                    </div>
                `;
                return;
            }

            // Apply filters
            let filteredAnalyses = this.analyses || [];
            
            // Search filter
            if (this.searchQuery) {
                const query = this.searchQuery.toLowerCase();
                filteredAnalyses = filteredAnalyses.filter(analysis => {
                    const patientName = (analysis.patientName || '').toLowerCase();
                    const condition = (analysis.predictedClass || '').toLowerCase();
                    const id = (analysis.id || '').toLowerCase();
                    return patientName.includes(query) || condition.includes(query) || id.includes(query);
                });
            }

            // Status filter
            if (this.statusFilter) {
                filteredAnalyses = filteredAnalyses.filter(analysis => {
                    const status = analysis.status || 'pending';
                    return status === this.statusFilter;
                });
            }

            // Date filter
            if (this.dateFilter) {
                const now = new Date();
                let cutoffDate;
                
                switch (this.dateFilter) {
                    case 'today':
                        cutoffDate = new Date();
                        cutoffDate.setHours(0, 0, 0, 0);
                        break;
                    case 'week':
                        cutoffDate = new Date();
                        cutoffDate.setDate(cutoffDate.getDate() - 7);
                        break;
                    case 'month':
                        cutoffDate = new Date();
                        cutoffDate.setMonth(cutoffDate.getMonth() - 1);
                        break;
                }
                
                if (cutoffDate) {
                    filteredAnalyses = filteredAnalyses.filter(analysis => {
                        const createdAt = analysis.createdAt ? new Date(analysis.createdAt) : new Date(analysis.timestamp || 0);
                        return createdAt >= cutoffDate;
                    });
                }
            }

            const analyses = filteredAnalyses;

            // Format analyses for display
            const formattedAnalyses = analyses.map(analysis => {
                const createdAt = analysis.createdAt ? new Date(analysis.createdAt) : new Date(analysis.timestamp || Date.now());
                const dateStr = createdAt.toISOString().split('T')[0];
                const timeStr = createdAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                
                return {
                    id: analysis.id,
                    patient: analysis.patientName || 'Unknown Patient',
                    patientId: analysis.patientId || '',
                    date: dateStr,
                    time: timeStr,
                    status: analysis.status || 'pending',
                    priority: analysis.priority || 'low',
                    condition: analysis.predictedClass || 'Unknown Condition',
                    confidence: typeof analysis.confidence === 'number' 
                        ? parseFloat(analysis.confidence).toFixed(1) + '%'
                        : analysis.confidence || '0%',
                    imageUrl: analysis.imageUrl || 'https://via.placeholder.com/200/E5E7EB/9CA3AF?text=No+Image',
                    symptoms: analysis.notes || 'No additional symptoms reported',
                    location: analysis.patientDetails?.location || 'Not specified',
                    patientEmail: analysis.patientEmail || '',
                    patientDetails: analysis.patientDetails || {}
                };
            });

            analysesList.innerHTML = `
                <div class="space-y-4">
                    ${formattedAnalyses.map(a => `
                        <div class="analysis-card card-modern p-6 hover:border-emerald-500 transition-colors duration-200 ${a.priority === 'high' ? 'border-l-4 border-red-500' : a.priority === 'medium' ? 'border-l-4 border-orange-500' : ''}" data-id="${a.id}" data-analysis='${JSON.stringify(a)}'>
                            <div class="flex items-start space-x-6">
                                <div class="w-32 h-32 rounded-xl overflow-hidden shadow-lg flex-shrink-0">
                                    <img src="${a.imageUrl}" alt="Analysis ${a.id}" class="w-full h-full object-cover">
                                </div>
                                <div class="flex-grow">
                                    <div class="flex items-center justify-between mb-3">
                                        <div>
                                            <h3 class="text-xl font-bold text-gray-900">${a.patient}</h3>
                                            <p class="text-gray-600 text-sm">Analysis ID: ${a.id.substring(0, 12)} • ${a.date} at ${a.time}</p>
                                        </div>
                                        <div class="flex flex-col items-end space-y-2">
                                            <span class="px-3 py-1 rounded-full text-xs font-medium ${a.status === 'pending' ? 'bg-orange-100 text-orange-600' : a.status === 'urgent' ? 'bg-red-100 text-red-600' : a.status === 'reviewed' ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'}">
                                                ${a.status}
                                            </span>
                                            ${a.priority === 'high' ? '<span class="px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-600"><i class="fas fa-exclamation-triangle mr-1"></i>High Priority</span>' : ''}
                                        </div>
                                    </div>
                                    <div class="grid grid-cols-2 gap-4 mb-3">
                                        <div>
                                            <p class="text-sm font-semibold text-gray-700 mb-1"><i class="fas fa-diagnoses mr-2 text-emerald-600"></i>AI Diagnosis</p>
                                            <p class="text-gray-900 font-medium">${a.condition}</p>
                                        </div>
                                        <div>
                                            <p class="text-sm font-semibold text-gray-700 mb-1"><i class="fas fa-percentage mr-2 text-emerald-600"></i>Confidence</p>
                                            <p class="text-gray-900 font-medium">${a.confidence}</p>
                                        </div>
                                    </div>
                                    <div class="flex items-center space-x-4 text-sm text-gray-600">
                                        <span><i class="fas fa-map-marker-alt mr-1"></i>${a.location}</span>
                                        <span><i class="fas fa-info-circle mr-1"></i>${a.symptoms}</span>
                                    </div>
                                </div>
                                <button class="btn-outline flex-shrink-0" onclick="event.stopPropagation(); doctorAnalyses.openAnalysisModal('${a.id}')">
                                    <i class="fas fa-eye mr-2"></i>Review
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;

            // Add click handlers to analysis cards
            analysesList.querySelectorAll('.analysis-card').forEach(card => {
                card.addEventListener('click', () => {
                    const analysisId = card.dataset.id;
                    this.openAnalysisModal(analysisId);
                });
            });
    }

    updateQuickStats() {
            const analyses = this.analyses || [];
            
            // Calculate stats from real data
            const pendingReviews = analyses.filter(a => !a.reviewed && (a.status === 'pending' || !a.status)).length;
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todayCount = analyses.filter(a => {
                const createdAt = a.createdAt ? new Date(a.createdAt) : new Date(a.timestamp || 0);
                return createdAt >= today;
            }).length;
            
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            const weekCount = analyses.filter(a => {
                const createdAt = a.createdAt ? new Date(a.createdAt) : new Date(a.timestamp || 0);
                return createdAt >= weekAgo;
            }).length;
            
            const urgentCases = analyses.filter(a => a.priority === 'high' && !a.reviewed).length;
            
            document.getElementById('pendingReviews').textContent = pendingReviews;
            document.getElementById('todayCount').textContent = todayCount;
            document.getElementById('weekCount').textContent = weekCount;
            document.getElementById('urgentCases').textContent = urgentCases;
    }

    renderPriorityQueue() {
        const container = document.getElementById('priorityQueue');
        if (!container) return;

        const priorityItems = this.analyses
            .filter(a => a.priority === 'high' && !(a.reviewed || a.status === 'reviewed'))
            .sort((a, b) => {
                const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                return tsA - tsB; // Oldest first
            })
            .slice(0, 5);

        if (priorityItems.length === 0) {
            container.innerHTML = `
                <div class="text-center py-4 text-gray-500 text-sm">
                    No urgent cases
                </div>
            `;
            return;
        }

        container.innerHTML = priorityItems.map(item => {
            const createdAt = item.createdAt ? new Date(item.createdAt) : new Date(item.timestamp || 0);
            const timeAgo = this.getTimeAgo(createdAt);
            const safeId = item.id?.replace(/'/g, "\\'") || item.id || 'unknown';
            
            return `
                <div class="p-3 bg-gradient-to-r from-red-50 to-orange-50 rounded-xl border border-red-200 cursor-pointer hover:border-red-300 transition-colors"
                     onclick="doctorAnalyses.openAnalysisModal('${safeId}')">
                    <div class="flex items-center justify-between mb-2">
                        <span class="text-sm font-semibold text-gray-900">${item.patientName || 'Unknown'}</span>
                        <span class="px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-600">High</span>
                    </div>
                    <p class="text-xs font-medium text-gray-700 mb-1">${item.predictedClass || 'Unknown'}</p>
                    <p class="text-xs text-gray-600">ID: ${item.id.substring(0, 8)}</p>
                    <p class="text-xs text-gray-500">${timeAgo}</p>
                </div>
            `;
        }).join('');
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

    getStatusClass(status) {
        switch (status) {
            case 'pending':
                return 'bg-orange-100 text-orange-800';
            case 'reviewed':
                return 'bg-blue-100 text-blue-800';
            case 'completed':
                return 'bg-emerald-100 text-emerald-800';
            case 'urgent':
            case 'revision_requested':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
        }
    }

    searchAnalyses() {
        const searchInput = document.getElementById('searchAnalyses');
        if (searchInput) {
            this.searchQuery = searchInput.value.trim();
            this.renderAnalyses();
        }
    }

    applyFilters() {
        const statusFilterEl = document.getElementById('statusFilter');
        const dateFilterEl = document.getElementById('dateFilter');
        
        if (statusFilterEl) {
            this.statusFilter = statusFilterEl.value;
        }
        if (dateFilterEl) {
            this.dateFilter = dateFilterEl.value;
        }
        
        this.searchAnalyses(); // This will also trigger render
    }

    openAnalysisModal(analysisId) {
        this.currentAnalysisId = analysisId;
        
        const analysis = this.analyses.find(a => a.id === analysisId);
        if (!analysis) {
            this.showError('Analysis not found');
            return;
        }

        const container = document.getElementById('analysisReview');
        if (!container) return;

            const createdAt = analysis.createdAt ? new Date(analysis.createdAt) : new Date(analysis.timestamp || Date.now());
            const dateStr = createdAt.toLocaleDateString();
            const timeStr = createdAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
            const confidence = typeof analysis.confidence === 'number' 
                ? parseFloat(analysis.confidence).toFixed(1) + '%'
                : analysis.confidence || '0%';

        container.innerHTML = `
                <div class="space-y-6">
                    ${analysis.imageUrl ? `
                    <div class="grid md:grid-cols-2 gap-6">
                        <div>
                            <img src="${analysis.imageUrl}" alt="Analysis Image" class="w-full rounded-xl shadow-lg">
                        </div>
                        <div>
                            <h4 class="text-xl font-bold text-gray-900 mb-4">Analysis Details</h4>
                            <div class="space-y-3">
                                <div>
                                    <p class="text-sm font-semibold text-gray-700 mb-1">Patient</p>
                                    <p class="text-gray-900">${analysis.patientName || 'Unknown'}</p>
                                </div>
                                <div>
                                    <p class="text-sm font-semibold text-gray-700 mb-1">Email</p>
                                    <p class="text-gray-900">${analysis.patientEmail || 'N/A'}</p>
                                </div>
                                <div>
                                    <p class="text-sm font-semibold text-gray-700 mb-1">Date & Time</p>
                                    <p class="text-gray-900">${dateStr} at ${timeStr}</p>
                                </div>
                                <div>
                                    <p class="text-sm font-semibold text-gray-700 mb-1">AI Diagnosis</p>
                                    <p class="text-gray-900 font-semibold">${analysis.predictedClass || 'Unknown'}</p>
                                </div>
                                <div>
                                    <p class="text-sm font-semibold text-gray-700 mb-1">Confidence</p>
                                    <p class="text-gray-900 font-semibold">${confidence}</p>
                                </div>
                                <div>
                                    <p class="text-sm font-semibold text-gray-700 mb-1">Status</p>
                                    <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${analysis.status === 'pending' ? 'bg-orange-100 text-orange-600' : analysis.status === 'reviewed' ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'}">
                                        ${analysis.status || 'pending'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                    ` : `
                    <div>
                        <h4 class="text-xl font-bold text-gray-900 mb-4">Analysis Details</h4>
                        <div class="grid grid-cols-2 gap-4">
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-1">Patient</p>
                                <p class="text-gray-900">${analysis.patientName || 'Unknown'}</p>
                            </div>
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-1">Email</p>
                                <p class="text-gray-900">${analysis.patientEmail || 'N/A'}</p>
                            </div>
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-1">Date & Time</p>
                                <p class="text-gray-900">${dateStr} at ${timeStr}</p>
                            </div>
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-1">AI Diagnosis</p>
                                <p class="text-gray-900 font-semibold">${analysis.predictedClass || 'Unknown'}</p>
                            </div>
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-1">Confidence</p>
                                <p class="text-gray-900 font-semibold">${confidence}</p>
                            </div>
                            <div>
                                <p class="text-sm font-semibold text-gray-700 mb-1">Status</p>
                                <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium ${analysis.status === 'pending' ? 'bg-orange-100 text-orange-600' : analysis.status === 'reviewed' ? 'bg-blue-100 text-blue-600' : 'bg-emerald-100 text-emerald-600'}">
                                    ${analysis.status || 'pending'}
                                </span>
                            </div>
                        </div>
                    </div>
                    `}

                    ${analysis.results && analysis.results.length > 0 ? `
                    <div class="p-4 bg-blue-50 rounded-xl border border-blue-200">
                        <h5 class="font-semibold text-blue-800 mb-2">Detailed Model Results</h5>
                        <div class="space-y-2">
                            ${analysis.results.map(result => `
                                <div class="p-3 bg-white rounded-lg">
                                    <div class="flex justify-between items-center mb-1">
                                        <span class="font-medium text-gray-900">${result.model || 'Unknown Model'}</span>
                                        <span class="text-sm text-gray-600">${((result.confidence || 0) * 100).toFixed(1)}%</span>
                                    </div>
                                    <p class="text-sm text-gray-700">${result.predictedClass || 'Unknown'}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                    ` : ''}

                    ${analysis.patientDetails ? `
                    <div class="p-4 bg-purple-50 rounded-xl border border-purple-200">
                        <h5 class="font-semibold text-purple-800 mb-2">Patient Information</h5>
                        <div class="grid grid-cols-2 gap-2 text-sm text-gray-700">
                            ${analysis.patientDetails.firstName ? `<div><span class="font-medium">First Name:</span> ${analysis.patientDetails.firstName}</div>` : ''}
                            ${analysis.patientDetails.lastName ? `<div><span class="font-medium">Last Name:</span> ${analysis.patientDetails.lastName}</div>` : ''}
                            ${analysis.patientDetails.age ? `<div><span class="font-medium">Age:</span> ${analysis.patientDetails.age}</div>` : ''}
                            ${analysis.patientDetails.gender ? `<div><span class="font-medium">Gender:</span> ${analysis.patientDetails.gender}</div>` : ''}
                        </div>
                    </div>
                    ` : ''}

                    ${analysis.notes ? `
                    <div class="p-4 bg-yellow-50 rounded-xl border border-yellow-200">
                        <h5 class="font-semibold text-yellow-800 mb-2">Additional Notes</h5>
                        <p class="text-gray-700">${analysis.notes}</p>
                    </div>
                    ` : ''}
                </div>
            `;

        document.getElementById('analysisModal').classList.remove('hidden');
    }

    closeAnalysisModal() {
        const modal = document.getElementById('analysisModal');
        if (modal) {
            modal.classList.add('hidden');
        }
        this.currentAnalysisId = null;
    }

    async approveAnalysis() {
        try {
            const analysisId = this.currentAnalysisId;
            if (!analysisId) {
                this.showError('No analysis selected');
                return;
            }

            const analysisRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `analyses/${analysisId}`);
            
            await window.firebaseDatabaseMethods.update(analysisRef, {
                status: 'reviewed',
                reviewed: true,
                reviewedBy: this.currentUser.uid,
                reviewedAt: new Date().toISOString(),
                timestamp: Date.now()
            });

            this.showSuccess('Analysis approved and sent to patient');
            this.closeAnalysisModal();
            await this.loadAnalyses();
            this.renderAnalyses();
            this.updateQuickStats();
            this.renderPriorityQueue();
        } catch (error) {
            console.error('Error approving analysis:', error);
            this.showError('Failed to approve analysis');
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
            if (!revisionNotes) return;

            const analysisRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `analyses/${analysisId}`);
            
            await window.firebaseDatabaseMethods.update(analysisRef, {
                status: 'revision_requested',
                reviewed: false,
                revisionNotes: revisionNotes,
                timestamp: Date.now()
            });

            this.showSuccess('Revision request sent to patient');
            this.closeAnalysisModal();
            await this.loadAnalyses();
            this.renderAnalyses();
            this.updateQuickStats();
            this.renderPriorityQueue();
        } catch (error) {
            console.error('Error requesting revision:', error);
            this.showError('Failed to request revision');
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

    async scheduleFollowup() {
        try {
            const analysisId = this.currentAnalysisId;
            if (!analysisId) {
                this.showError('No analysis selected');
                return;
            }

            const analysis = this.analyses.find(a => a.id === analysisId);
            if (!analysis) {
                this.showError('Analysis not found');
                return;
            }

            const followupDate = prompt('Enter follow-up date (YYYY-MM-DD):');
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
            
            await window.firebaseDatabaseMethods.set(newAppointmentRef, {
                analysisId: analysisId,
                patientId: analysis.patientId,
                patientName: analysis.patientName,
                doctorId: this.currentUser.uid,
                doctorName: `Dr. ${this.currentUser.firstName || ''} ${this.currentUser.lastName || ''}`.trim(),
                date: localDateTime.toISOString(), // Store as ISO string for consistency
                dateString: followupDate, // Store date string for easy filtering
                timeString: time, // Store time string for easy filtering
                status: 'scheduled',
                type: 'followup',
                createdAt: new Date().toISOString(),
                timestamp: Date.now(),
                duration: 30,
                notes: `Follow-up for analysis ${analysisId}`
            });
            
            // Update analysis status
            const analysisRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `analyses/${analysisId}`);
            await window.firebaseDatabaseMethods.update(analysisRef, {
                status: 'followup_scheduled',
                timestamp: Date.now()
            });
            
            this.showSuccess('Follow-up scheduled successfully');
            this.closeAnalysisModal();
            await this.loadAnalyses();
            this.renderAnalyses();
        } catch (error) {
            console.error('Error scheduling follow-up:', error);
            this.showError('Failed to schedule follow-up: ' + error.message);
        }
    }

    async exportAnalyses() {
        try {
            const csvContent = [
                ['Patient', 'Condition', 'Confidence', 'Date', 'Status'].join(','),
                ...this.analyses.map(analysis => {
                    const date = analysis.createdAt ? new Date(analysis.createdAt) : new Date(analysis.timestamp || 0);
                    return [
                        analysis.patientName || 'Unknown',
                        analysis.predictedClass || '',
                        typeof analysis.confidence === 'number' ? parseFloat(analysis.confidence).toFixed(1) + '%' : analysis.confidence || '0%',
                        date.toLocaleDateString(),
                        analysis.status || 'pending'
                    ].join(',');
                })
            ].join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `analyses-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
            
            this.showSuccess('Analyses exported successfully');
        } catch (error) {
            console.error('Error exporting analyses:', error);
            this.showError('Failed to export analyses');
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
        window.doctorAnalyses = new DoctorAnalyses();
    });
} else {
    window.doctorAnalyses = new DoctorAnalyses();
}
