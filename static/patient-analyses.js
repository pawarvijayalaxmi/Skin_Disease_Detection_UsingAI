// Patient Analyses JavaScript
class PatientAnalyses {
    constructor() {
        this.currentUser = null;
        this.analyses = [];
        this.currentFilter = 'all';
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
                    // Fallback timeout
                    setTimeout(resolve, 500);
                });
            }

            // Setup event listeners first
            this.setupEventListeners();

            // Check auth state
            this.checkAuthState();
        } catch (error) {
            console.error('Error initializing patient analyses:', error);
            this.showError('Failed to initialize page');
        }
    }

    checkAuthState() {
        if (!window.firebaseAuthMethods || !window.firebaseAuth) {
            // Retry after a short delay
            setTimeout(() => this.checkAuthState(), 100);
            return;
        }

        window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
            if (user) {
                this.currentUser = user;
                // Load data in parallel for better performance
                await Promise.all([
                    this.loadUserData(),
                    this.loadAnalyses()
                ]);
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
                document.getElementById('patientName').textContent = `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Patient';
                document.getElementById('userEmail').textContent = this.currentUser.email || '';
                document.getElementById('userAvatar').textContent = (userData.firstName || 'P').charAt(0).toUpperCase();
            }
        } catch (error) {
            console.error('Error loading user data:', error);
        }
    }

    setupEventListeners() {
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        // Filter tabs
        const filterTabs = document.querySelectorAll('.filter-tab');
        filterTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                const filter = tab.getAttribute('data-filter');
                this.setActiveFilter(filter);
            });
        });

        // Modal close
        const closeModal = document.getElementById('closeAnalysisModal');
        if (closeModal) {
            closeModal.addEventListener('click', () => this.closeModal('analysisModal'));
        }

        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target.id === 'analysisModal') {
                this.closeModal('analysisModal');
            }
        });
    }

    setActiveFilter(filter) {
        this.currentFilter = filter;

        // Update active tab
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.remove('active');
            if (tab.getAttribute('data-filter') === filter) {
                tab.classList.add('active');
            }
        });

        // Re-render analyses with filter
        this.renderAnalyses();
    }

    async loadAnalyses() {
        try {
            this.showLoading(true);

            if (!window.firebaseDatabaseMethods || !window.firebaseDatabase) {
                throw new Error('Firebase not initialized');
            }

            const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');

            let snapshot;
            try {
                const patientAnalysesQuery = window.firebaseDatabaseMethods.query(
                    analysesRef,
                    window.firebaseDatabaseMethods.orderByChild('patientId'),
                    window.firebaseDatabaseMethods.equalTo(this.currentUser.uid)
                );
                snapshot = await window.firebaseDatabaseMethods.get(patientAnalysesQuery);
            } catch (queryError) {
                if (queryError.message.includes('Index not defined')) {
                    console.warn('Index not defined for analyses. Falling back to full fetch.');

                    // Show a warning message to the user about indexing
                    this.showIndexingWarning();

                    const fullSnapshot = await window.firebaseDatabaseMethods.get(analysesRef);
                    if (fullSnapshot.exists()) {
                        const allData = fullSnapshot.val();
                        const patientAnalyses = Object.entries(allData)
                            .map(([id, data]) => ({ id, ...data }))
                            .filter(an => an.patientId === this.currentUser.uid);

                        this.analyses = patientAnalyses.sort((a, b) => {
                            const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                            const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                            return tsB - tsA;
                        });
                        console.log('Loaded analyses from fallback:', this.analyses.length);
                        this.updateStats(); // Ensure stats are updated
                        this.renderAnalyses();
                        this.showLoading(false);
                        return;
                    }
                    snapshot = fullSnapshot;
                } else {
                    throw queryError;
                }
            }

            if (snapshot && snapshot.exists()) {
                const analysesData = snapshot.val();
                const patientAnalyses = Object.entries(analysesData).map(([id, data]) => ({
                    id,
                    ...data
                }));

                // Sort by timestamp (most efficient)
                this.analyses = patientAnalyses.sort((a, b) => {
                    const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                    const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                    return tsB - tsA;
                });

                console.log('Loaded analyses for patient:', this.analyses.length);
            } else {
                this.analyses = [];
            }

            // Update UI using requestAnimationFrame for smooth rendering
            requestAnimationFrame(() => {
                this.updateStats();
                this.renderAnalyses();
                this.showLoading(false);
            });
        } catch (error) {
            console.error('Error loading analyses:', error);
            this.showError('Failed to load analyses');
            this.showLoading(false);
        }
    }

    updateStats() {
        // Optimize: Single pass through analyses
        let pendingAnalyses = 0;
        let reviewedAnalyses = 0;
        let monthAnalyses = 0;

        const now = new Date();
        const currentMonth = now.getMonth();
        const currentYear = now.getFullYear();

        for (const analysis of this.analyses) {
            const status = analysis.status;
            if (status === 'pending') pendingAnalyses++;
            if (status === 'reviewed' || status === 'completed') reviewedAnalyses++;

            // Check if this month
            const timestamp = analysis.timestamp || (analysis.createdAt ? new Date(analysis.createdAt).getTime() : 0);
            if (timestamp) {
                const createdDate = new Date(timestamp);
                if (createdDate.getMonth() === currentMonth && createdDate.getFullYear() === currentYear) {
                    monthAnalyses++;
                }
            }
        }

        const totalAnalyses = this.analyses.length;

        // Batch DOM updates
        const totalEl = document.getElementById('totalAnalyses');
        const pendingEl = document.getElementById('pendingAnalyses');
        const reviewedEl = document.getElementById('reviewedAnalyses');
        const monthEl = document.getElementById('monthAnalyses');

        if (totalEl) totalEl.textContent = totalAnalyses;
        if (pendingEl) pendingEl.textContent = pendingAnalyses;
        if (reviewedEl) reviewedEl.textContent = reviewedAnalyses;
        if (monthEl) monthEl.textContent = monthAnalyses;
    }

    renderAnalyses() {
        const analysesList = document.getElementById('analysesList');
        if (!analysesList) return;

        // Optimize: Single pass filter
        let filteredAnalyses = this.analyses;
        if (this.currentFilter !== 'all') {
            filteredAnalyses = this.analyses.filter(a => {
                if (this.currentFilter === 'pending') return a.status === 'pending';
                if (this.currentFilter === 'reviewed') return a.status === 'reviewed';
                if (this.currentFilter === 'completed') return a.status === 'completed';
                return true;
            });
        }

        if (filteredAnalyses.length === 0) {
            analysesList.innerHTML = `
                <div class="card-modern p-12 text-center">
                    <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                        <i class="fas fa-microscope text-gray-400 text-2xl"></i>
                    </div>
                    <h3 class="text-xl font-bold text-gray-900 mb-3">No analyses found</h3>
                    <p class="text-gray-600 mb-6">${this.currentFilter === 'all' ? 'Upload your first skin image to get started with AI analysis' : `No ${this.currentFilter} analyses found`}</p>
                    ${this.currentFilter === 'all' ? `
                        <a href="/patient/dashboard" class="btn-primary inline-flex">
                            <i class="fas fa-upload mr-2"></i>
                            Upload Image
                        </a>
                    ` : ''}
                </div>
            `;
            return;
        }

        // Use document fragment for better performance
        const fragment = document.createDocumentFragment();
        const tempDiv = document.createElement('div');

        tempDiv.innerHTML = filteredAnalyses.map(analysis => {
            // Pre-compute values for better performance
            const imageUrl = analysis.imageUrl || analysis.imgbbUrl || analysis.originalImageUrl;
            const hasImage = imageUrl && (imageUrl.startsWith('http') || imageUrl.startsWith('data:'));
            const status = analysis.status || 'pending';
            const predictedClass = analysis.predictedClass || 'Unknown';
            const confidence = analysis.confidence ? parseFloat(analysis.confidence).toFixed(1) : 'N/A';
            const timestamp = analysis.timestamp || (analysis.createdAt ? new Date(analysis.createdAt).getTime() : Date.now());
            const createdAt = new Date(timestamp);
            const dateStr = createdAt.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
            const safeId = analysis.id?.replace(/'/g, "\\'") || 'unknown';

            return `
                <div class="analysis-card" onclick="patientAnalyses.viewAnalysis('${safeId}')">
                    <div class="flex items-center space-x-4">
                        ${hasImage ? `
                            <div class="w-24 h-24 rounded-xl overflow-hidden flex-shrink-0">
                                <img src="${imageUrl}" alt="Analysis Image" class="w-full h-full object-cover" loading="lazy">
                            </div>
                        ` : `
                            <div class="w-24 h-24 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center flex-shrink-0">
                                <i class="fas fa-microscope text-white text-2xl"></i>
                            </div>
                        `}
                        <div class="flex-1">
                            <div class="flex items-center justify-between mb-2">
                                <h4 class="text-lg font-bold text-gray-900">Analysis #${analysis.id?.slice(-6) || 'Unknown'}</h4>
                                <span class="status-badge ${status}">${status.toUpperCase()}</span>
                            </div>
                            <div class="grid grid-cols-2 gap-4 mb-2">
                                <div>
                                    <p class="text-sm text-gray-600">Condition</p>
                                    <p class="font-semibold text-gray-900">${predictedClass}</p>
                                </div>
                                <div>
                                    <p class="text-sm text-gray-600">Confidence</p>
                                    <p class="font-semibold text-gray-900">${confidence}%</p>
                                </div>
                            </div>
                            <p class="text-sm text-gray-600">
                                <i class="fas fa-calendar mr-2"></i>
                                ${dateStr}
                            </p>
                        </div>
                        <div class="flex-shrink-0">
                            <button class="btn-outline">
                                <i class="fas fa-eye mr-2"></i>
                                View
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        // Use innerHTML once for better performance
        analysesList.innerHTML = tempDiv.innerHTML;
    }

    viewAnalysis(analysisId) {
        const analysis = this.analyses.find(a => a.id === analysisId);
        if (!analysis) return;

        const analysisResults = document.getElementById('analysisResults');
        if (analysisResults) {
            const imageUrl = analysis.imageUrl || analysis.imgbbUrl || analysis.originalImageUrl;
            const hasImage = imageUrl && (imageUrl.startsWith('http') || imageUrl.startsWith('data:'));
            const status = analysis.status || 'pending';
            const predictedClass = analysis.predictedClass || 'Unknown';
            const confidence = analysis.confidence ? parseFloat(analysis.confidence).toFixed(1) : 'N/A';
            const createdAt = new Date(analysis.createdAt || analysis.timestamp);

            analysisResults.innerHTML = `
                <div class="space-y-6">
                    ${hasImage ? `
                        <div class="bg-gray-100 rounded-xl overflow-hidden">
                            <img src="${imageUrl}" alt="Analysis Image" class="w-full h-96 object-cover">
                        </div>
                    ` : ''}
                    
                    <div class="grid grid-cols-2 gap-4">
                        <div class="bg-blue-50 rounded-xl p-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-calendar mr-2 text-blue-600"></i>Date
                            </label>
                            <p class="text-lg font-bold text-gray-900">
                                ${createdAt.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            })}
                            </p>
                            <p class="text-sm text-gray-600">
                                ${createdAt.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit'
            })}
                            </p>
                        </div>
                        
                        <div class="bg-emerald-50 rounded-xl p-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-stethoscope mr-2 text-emerald-600"></i>Status
                            </label>
                            <span class="status-badge ${status} inline-block">${status.toUpperCase()}</span>
                        </div>
                        
                        <div class="bg-purple-50 rounded-xl p-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-diagnoses mr-2 text-purple-600"></i>Condition
                            </label>
                            <p class="text-lg font-bold text-purple-600">${predictedClass}</p>
                        </div>
                        
                        <div class="bg-orange-50 rounded-xl p-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-chart-line mr-2 text-orange-600"></i>Confidence
                            </label>
                            <p class="text-lg font-bold text-orange-600">${confidence}%</p>
                        </div>
                    </div>
                    
                    ${analysis.notes ? `
                        <div class="bg-gray-50 rounded-xl p-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-notes-medical mr-2 text-blue-600"></i>Doctor's Notes
                            </label>
                            <p class="text-gray-900">${analysis.notes}</p>
                        </div>
                    ` : ''}
                    
                    ${analysis.reviewedBy ? `
                        <div class="bg-indigo-50 rounded-xl p-4">
                            <label class="block text-sm font-semibold text-gray-700 mb-2">
                                <i class="fas fa-user-md mr-2 text-indigo-600"></i>Reviewed By
                            </label>
                            <p class="text-gray-900">${analysis.reviewedBy}</p>
                            ${analysis.reviewedAt ? `
                                <p class="text-sm text-gray-600 mt-1">
                                    ${new Date(analysis.reviewedAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            })}
                                </p>
                            ` : ''}
                        </div>
                    ` : ''}
                </div>
            `;
        }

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

    showLoading(show) {
        const loadingState = document.getElementById('loadingState');
        const analysesList = document.getElementById('analysesList');

        if (loadingState) {
            loadingState.style.display = show ? 'block' : 'none';
        }
        if (analysesList) {
            analysesList.style.display = show ? 'none' : 'block';
        }
    }

    showError(message) {
        // You can implement a toast notification here
        console.error(message);
    }

    async handleLogout() {
        try {
            await window.firebaseAuthMethods.signOut(window.firebaseAuth);
            window.location.href = '/';
        } catch (error) {
            console.error('Error logging out:', error);
        }
    }

    showIndexingWarning() {
        const warningDiv = document.createElement('div');
        warningDiv.className = 'bg-amber-50 border-l-4 border-amber-400 p-4 mb-6 shadow-sm rounded-r-xl';
        warningDiv.innerHTML = `
            <div class="flex">
                <div class="flex-shrink-0">
                    <i class="fas fa-exclamation-triangle text-amber-400"></i>
                </div>
                <div class="ml-3">
                    <p class="text-sm text-amber-700">
                        <strong class="font-bold">Performance Note:</strong> Database indexing is not configured. 
                        Data loading might be slow. Please apply the specialized <span class="font-mono bg-amber-100 px-1 rounded">Firebase Rules</span> to fix this.
                    </p>
                </div>
            </div>
        `;

    }
}

// Initialize patient analyses when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.patientAnalyses = new PatientAnalyses();
    });
} else {
    // DOM already loaded
    window.patientAnalyses = new PatientAnalyses();
}

