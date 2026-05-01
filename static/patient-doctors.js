// Patient Doctors JavaScript
class PatientDoctors {
    constructor() {
        this.currentUser = null;
        this.doctors = [];
        this.filteredDoctors = [];
        this.currentPage = 1;
        this.doctorsPerPage = 6;
        this.currentFilter = 'all';

        this.init();
    }

    async init() {
        try {
            // Wait for Firebase to be ready
            if (typeof window.firebaseAuth === 'undefined' || !window.firebaseAuthMethods) {
                window.addEventListener('firebaseReady', () => {
                    this.startInitialization();
                });
            } else {
                this.startInitialization();
            }
        } catch (error) {
            console.error('Error initializing patient doctors:', error);
            this.showError('Failed to load doctors');
        }
    }

    async startInitialization() {
        try {
            // Wait for Firebase to be fully initialized
            await new Promise(resolve => setTimeout(resolve, 500));

            // Setup event listeners first
            this.setupEventListeners();

            // Use Firebase auth state listener
            this.checkAuthState();

        } catch (error) {
            console.error('Error initializing patient doctors:', error);
            this.showError('Failed to load doctors');
        }
    }

    checkAuthState() {
        if (!window.firebaseAuth || !window.firebaseAuthMethods) {
            console.log('Firebase not ready, waiting...');
            setTimeout(() => this.checkAuthState(), 100);
            return;
        }

        // Show loading while checking auth
        this.showLoading(true);

        window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
            if (user) {
                console.log('User authenticated, loading data...');
                this.currentUser = await this.getUserData(user);

                if (this.currentUser) {
                    // Load doctors
                    await this.loadDoctors();

                    // Update UI
                    this.updateUserInfo();
                    this.renderDoctors();

                    // Hide loading
                    this.showLoading(false);
                } else {
                    console.error('Could not get user data');
                    this.showLoading(false);
                    this.showError('Failed to load user data');
                }
            } else {
                console.log('No user authenticated, redirecting to login...');
                this.showLoading(false);
                window.location.href = '/patient/login';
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

    async loadDoctors() {
        try {
            this.showLoading(true);
            console.log('Loading doctors from users collection...');

            const usersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
            const snapshot = await window.firebaseDatabaseMethods.get(usersRef);

            if (snapshot.exists()) {
                const allUsers = snapshot.val();
                console.log('All users:', allUsers);

                // Filter users where role is 'doctor'
                this.doctors = Object.entries(allUsers)
                    .map(([id, data]) => ({ id, ...data }))
                    .filter(user => user.role === 'doctor');

                console.log('Doctors found:', this.doctors);
            }

            this.filteredDoctors = [...this.doctors];

        } catch (error) {
            console.error('Error loading doctors:', error);
            this.showError('Failed to load doctors');
        } finally {
            this.showLoading(false);
        }
    }

    setupEventListeners() {
        // Filter pills (updated from filter-tab to filter-pill)
        const filterPills = document.querySelectorAll('.filter-pill');
        filterPills.forEach(pill => {
            pill.addEventListener('click', (e) => {
                e.preventDefault();
                const filter = e.target.closest('.filter-pill').dataset.filter;
                this.setActiveFilter(filter);
            });
        });

        // Search input
        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.filterDoctors();
            });
        }

        // Load more button
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', () => {
                this.loadMoreDoctors();
            });
        }

        // Modal close button
        const closeDoctorModal = document.getElementById('closeDoctorModal');
        if (closeDoctorModal) {
            closeDoctorModal.addEventListener('click', () => {
                this.hideDoctorModal();
            });
        }

        // Book with doctor button
        const bookWithDoctorBtn = document.getElementById('bookWithDoctorBtn');
        if (bookWithDoctorBtn) {
            bookWithDoctorBtn.addEventListener('click', () => {
                this.bookWithDoctor();
            });
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                this.logout();
            });
        }
    }

    setActiveFilter(filter) {
        console.log('Setting filter to:', filter);
        this.currentFilter = filter;

        // Update pill appearance with smooth transition
        document.querySelectorAll('.filter-pill').forEach(pill => {
            pill.classList.remove('active');
        });

        const activePill = document.querySelector(`.filter-pill[data-filter="${filter}"]`);
        if (activePill) {
            activePill.classList.add('active');
        }

        // Filter doctors
        this.filterDoctors();
    }

    filterDoctors() {
        const searchTerm = document.getElementById('searchInput')?.value.toLowerCase() || '';

        this.filteredDoctors = this.doctors.filter(doctor => {
            // Search filter
            const matchesSearch = !searchTerm ||
                doctor.firstName?.toLowerCase().includes(searchTerm) ||
                doctor.lastName?.toLowerCase().includes(searchTerm) ||
                doctor.specialization?.toLowerCase().includes(searchTerm) ||
                doctor.hospital?.toLowerCase().includes(searchTerm);

            // Specialization/availability filter
            let matchesFilter = true;
            if (this.currentFilter === 'dermatology') {
                matchesFilter = doctor.specialization?.toLowerCase().includes('dermatology') ||
                    doctor.specialization?.toLowerCase().includes('skin') ||
                    doctor.specialization?.toLowerCase() === 'dermatology';
            } else if (this.currentFilter === 'available') {
                matchesFilter = doctor.availability === 'online' ||
                    doctor.availability === 'available' ||
                    !doctor.availability; // Show doctors without availability set as potentially available
            }

            return matchesSearch && matchesFilter;
        });

        this.currentPage = 1;
        this.renderDoctors();
    }

    renderDoctors() {
        const container = document.getElementById('doctorsList');
        if (!container) return;

        // Update stats
        const totalDoctorsCount = document.getElementById('totalDoctorsCount');
        const availableDoctorsCount = document.getElementById('availableDoctorsCount');
        if (totalDoctorsCount) totalDoctorsCount.textContent = this.doctors.length;
        if (availableDoctorsCount) {
            const available = this.doctors.filter(d => d.availability === 'online' || d.availability === 'available').length;
            availableDoctorsCount.textContent = available;
        }

        const startIndex = 0;
        const endIndex = this.currentPage * this.doctorsPerPage;
        const doctorsToShow = this.filteredDoctors.slice(startIndex, endIndex);

        if (doctorsToShow.length === 0) {
            container.innerHTML = `
                <div class="col-span-full">
                    <div class="empty-state">
                        <div class="empty-icon">
                            <i class="fas fa-user-md"></i>
                        </div>
                        <h3 class="text-xl font-bold text-gray-800 mb-2">No doctors found</h3>
                        <p class="text-gray-500">Try adjusting your search or filter criteria</p>
                    </div>
                </div>
            `;

            const loadMoreBtn = document.getElementById('loadMoreBtn');
            if (loadMoreBtn) loadMoreBtn.style.display = 'none';
            return;
        }

        const gradients = [
            'from-blue-500 to-indigo-600',
            'from-emerald-500 to-teal-600',
            'from-purple-500 to-pink-600',
            'from-orange-500 to-red-500',
            'from-cyan-500 to-blue-600'
        ];

        const doctorsHTML = doctorsToShow.map((doctor, index) => {
            const gradient = gradients[index % gradients.length];
            const initial = doctor.firstName?.charAt(0) || doctor.email?.charAt(0)?.toUpperCase() || 'D';
            const name = `Dr. ${doctor.firstName || ''} ${doctor.lastName || ''}`.trim() || 'Doctor';
            const specialty = doctor.specialization || 'General Practitioner';
            const hospital = doctor.hospital || 'Private Practice';
            const experience = doctor.experience || '5+';
            const availability = doctor.availability || 'offline';
            const availabilityClass = availability === 'online' || availability === 'available' ? 'available' :
                availability === 'busy' ? 'busy' : 'offline';
            const availabilityText = availability === 'online' || availability === 'available' ? 'Available' :
                availability === 'busy' ? 'Busy' : 'Offline';

            return `
                <div class="doctor-card" onclick="patientDoctors.viewDoctor('${doctor.id}')">
                    <div class="flex items-start gap-4 mb-4">
                        <div class="doctor-avatar bg-gradient-to-br ${gradient}">${initial}</div>
                        <div class="flex-1 min-w-0">
                            <h3 class="doctor-name truncate">${name}</h3>
                            <p class="doctor-specialty">${specialty}</p>
                            <p class="doctor-hospital">
                                <i class="fas fa-hospital"></i>
                                <span class="truncate">${hospital}</span>
                            </p>
                        </div>
                        <span class="availability-badge ${availabilityClass}">
                            <i class="fas fa-circle text-[8px]"></i>
                            ${availabilityText}
                        </span>
                    </div>
                    
                    <div class="flex items-center gap-2 mb-4 flex-wrap">
                        <span class="info-badge">
                            <i class="fas fa-briefcase-medical"></i>
                            ${experience} yrs exp
                        </span>
                        ${doctor.rating ? `
                            <span class="info-badge">
                                <i class="fas fa-star text-yellow-500"></i>
                                ${doctor.rating}/5
                            </span>
                        ` : ''}
                        ${doctor.consultationFee ? `
                            <span class="info-badge">
                                <i class="fas fa-rupee-sign"></i>
                                ${doctor.consultationFee}
                            </span>
                        ` : ''}
                    </div>
                    
                    <a href="/patient/appointments?doctor=${doctor.id}" class="book-btn" onclick="event.stopPropagation()">
                        <i class="fas fa-calendar-plus"></i>
                        Book Appointment
                    </a>
                </div>
            `;
        }).join('');

        container.innerHTML = doctorsHTML;

        // Show/hide load more button
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        if (loadMoreBtn) {
            loadMoreBtn.style.display = endIndex >= this.filteredDoctors.length ? 'none' : 'inline-flex';
        }
    }

    loadMoreDoctors() {
        this.currentPage++;
        this.renderDoctors();
    }

    renderStars(rating) {
        const fullStars = Math.floor(rating);
        const hasHalfStar = rating % 1 !== 0;
        const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

        let starsHTML = '';

        // Full stars
        for (let i = 0; i < fullStars; i++) {
            starsHTML += '<i class="fas fa-star star"></i>';
        }

        // Half star
        if (hasHalfStar) {
            starsHTML += '<i class="fas fa-star-half-alt star"></i>';
        }

        // Empty stars
        for (let i = 0; i < emptyStars; i++) {
            starsHTML += '<i class="fas fa-star star empty"></i>';
        }

        return starsHTML;
    }

    getAvailabilityText(availability) {
        switch (availability) {
            case 'online':
                return 'Available';
            case 'busy':
                return 'Busy';
            case 'offline':
            default:
                return 'Offline';
        }
    }

    viewDoctor(doctorId) {
        const doctor = this.doctors.find(d => d.id === doctorId);
        if (!doctor) return;

        const container = document.getElementById('doctorDetails');
        container.innerHTML = `
            <div class="space-y-6">
                <div class="flex items-center space-x-6">
                    <div class="w-24 h-24 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center flex-shrink-0">
                        <span class="text-white font-bold text-3xl">${doctor.firstName?.charAt(0) || 'D'}</span>
                    </div>
                    <div>
                        <h3 class="text-3xl font-bold text-gray-900">Dr. ${doctor.firstName} ${doctor.lastName}</h3>
                        <p class="text-xl text-gray-600">${doctor.specialization}</p>
                        <p class="text-gray-500">${doctor.hospital || 'Private Practice'}</p>
                    </div>
                </div>
                
                <div class="grid grid-cols-2 gap-6">
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Experience</label>
                        <p class="text-gray-900">${doctor.experience || 0} years</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Rating</label>
                        <div class="doctor-rating">
                            ${this.renderStars(doctor.rating || 0)}
                            <span class="text-gray-600 text-sm ml-2">${doctor.rating || 0}/5</span>
                        </div>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Consultation Fee</label>
                        <p class="text-gray-900">${doctor.consultationFee || 'Free'}</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700 mb-2">Availability</label>
                        <span class="availability-badge ${doctor.availability || 'offline'}">
                            ${this.getAvailabilityText(doctor.availability)}
                        </span>
                    </div>
                </div>
                
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">Specializations</label>
                    <div class="flex flex-wrap gap-2">
                        <span class="specialization-badge">${doctor.specialization}</span>
                        ${doctor.additionalSpecializations ? doctor.additionalSpecializations.map(spec =>
            `<span class="specialization-badge">${spec}</span>`
        ).join('') : ''}
                    </div>
                </div>
                
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">Languages</label>
                    <p class="text-gray-900">${doctor.languages ? doctor.languages.join(', ') : 'English'}</p>
                </div>
                
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">About</label>
                    <p class="text-gray-900">${doctor.bio || 'No bio available'}</p>
                </div>
                
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">Education</label>
                    <p class="text-gray-900">${doctor.education || 'No education information available'}</p>
                </div>
                
                <div>
                    <label class="block text-sm font-medium text-gray-700 mb-2">Certifications</label>
                    <p class="text-gray-900">${doctor.certifications || 'No certifications available'}</p>
                </div>
            </div>
        `;

        this.showDoctorModal();
    }

    bookWithDoctor() {
        // Redirect to appointments page with doctor pre-selected
        const doctorId = this.selectedDoctorId;
        if (doctorId) {
            window.location.href = `/patient/appointments?doctor=${doctorId}`;
        } else {
            window.location.href = '/patient/appointments';
        }
    }

    showDoctorModal() {
        const modal = document.getElementById('doctorDetailsModal');
        if (modal) {
            modal.classList.remove('hidden');
        }
    }

    hideDoctorModal() {
        const modal = document.getElementById('doctorDetailsModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    async logout() {
        try {
            await window.firebaseAuthMethods.signOut(window.firebaseAuth);
            window.location.href = '/';
        } catch (error) {
            console.error('Error logging out:', error);
            this.showError('Failed to logout');
        }
    }

    updateUserInfo() {
        if (this.currentUser) {
            const firstName = this.currentUser.firstName || this.currentUser.email?.split('@')[0] || 'Patient';
            const lastName = this.currentUser.lastName || '';
            const fullName = `${firstName} ${lastName}`.trim();

            document.getElementById('patientName').textContent = fullName || 'Patient';
            document.getElementById('userEmail').textContent = this.currentUser.email || '';
            document.getElementById('userAvatar').textContent = firstName.charAt(0).toUpperCase();
        }
    }

    showLoading(show) {
        const loading = document.getElementById('loading');
        if (loading) {
            if (show) {
                loading.classList.remove('hidden');
            } else {
                loading.classList.add('hidden');
            }
        }
    }

    showSuccess(message) {
        console.log('Success:', message);

        // Create and show a toast notification
        const toast = document.createElement('div');
        toast.className = 'fixed top-4 right-4 bg-emerald-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-slide-up flex items-center space-x-3';
        toast.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <span>${message}</span>
        `;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    showError(message) {
        console.error('Error:', message);

        // Create and show a toast notification
        const toast = document.createElement('div');
        toast.className = 'fixed top-4 right-4 bg-red-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-slide-up flex items-center space-x-3';
        toast.innerHTML = `
            <i class="fas fa-exclamation-circle"></i>
            <span>${message}</span>
        `;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
}

// Initialize doctors when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.patientDoctors = new PatientDoctors();
});
