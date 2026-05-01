// Patient Appointments JavaScript
class PatientAppointments {
    constructor() {
        this.currentUser = null;
        this.appointments = [];
        this.doctors = [];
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
            console.error('Error initializing patient appointments:', error);
            this.showError('Failed to load appointments');
        }
    }

    async startInitialization() {
        try {
            // Wait for Firebase to be fully initialized
            await new Promise(resolve => setTimeout(resolve, 500));
            
            // Setup event listeners first
            this.setupEventListeners();
            
            // Use Firebase auth state listener instead of direct check
            this.checkAuthState();
            
        } catch (error) {
            console.error('Error initializing patient appointments:', error);
            this.showError('Failed to load appointments');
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
                    // Load data
                    await this.loadAppointments();
                    await this.loadDoctors();
                    
                    // Update UI
                    this.updateUserInfo();
                    this.renderAppointments();
                    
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

    async loadAppointments() {
        try {
            this.showLoading(true);
            
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            
            let snapshot;
            try {
                const patientAppointmentsQuery = window.firebaseDatabaseMethods.query(
                    appointmentsRef,
                    window.firebaseDatabaseMethods.orderByChild('patientId'),
                    window.firebaseDatabaseMethods.equalTo(this.currentUser.uid)
                );
                snapshot = await window.firebaseDatabaseMethods.get(patientAppointmentsQuery);
            } catch (queryError) {
                if (queryError.message.includes('Index not defined')) {
                    console.warn('Index not defined for appointments. Falling back to full fetch.');
                    const fullSnapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
                    if (fullSnapshot.exists()) {
                        const allData = fullSnapshot.val();
                        this.appointments = Object.entries(allData)
                            .map(([id, data]) => ({ id, ...data }))
                            .filter(apt => apt.patientId === this.currentUser.uid)
                            .sort((a, b) => {
                                const dateA = new Date(a.date || a.createdAt || 0);
                                const dateB = new Date(b.date || b.createdAt || 0);
                                return dateB - dateA;
                            });
                        console.log('Loaded appointments from fallback:', this.appointments.length);
                        return;
                    }
                    snapshot = fullSnapshot;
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
                        return dateB - dateA;
                    });
            } else {
                this.appointments = [];
            }
            
        } catch (error) {
            console.error('Error loading appointments:', error);
            this.showError('Failed to load appointments');
        } finally {
            this.showLoading(false);
        }
    }

    async loadDoctors() {
        try {
            console.log('Loading doctors from users collection...');
            const usersRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'users');
            
            let snapshot;
            try {
                const doctorsQuery = window.firebaseDatabaseMethods.query(
                    usersRef,
                    window.firebaseDatabaseMethods.orderByChild('role'),
                    window.firebaseDatabaseMethods.equalTo('doctor')
                );
                snapshot = await window.firebaseDatabaseMethods.get(doctorsQuery);
            } catch (queryError) {
                if (queryError.message.includes('Index not defined')) {
                    console.warn('Index not defined for users role. Falling back to full fetch and local filtering.');
                    const fullSnapshot = await window.firebaseDatabaseMethods.get(usersRef);
                    if (fullSnapshot.exists()) {
                        const allUsers = fullSnapshot.val();
                        this.doctors = Object.entries(allUsers)
                            .map(([id, data]) => ({ id, ...data }))
                            .filter(user => user.role === 'doctor');
                        console.log('Loaded doctors from fallback:', this.doctors.length);
                        this.populateDoctorSelect();
                        return;
                    }
                    snapshot = fullSnapshot;
                } else {
                    throw queryError;
                }
            }
            
            if (snapshot && snapshot.exists()) {
                const doctorsData = snapshot.val();
                this.doctors = Object.entries(doctorsData)
                    .map(([id, data]) => ({ id, ...data }));
                
                console.log('Doctors found:', this.doctors.length);
            } else {
                this.doctors = [];
            }
            
            this.populateDoctorSelect();
        } catch (error) {
            console.error('Error loading doctors:', error);
            this.doctors = [];
            this.populateDoctorSelect();
        }
    }

    populateDoctorSelect() {
        const select = document.getElementById('doctorSelect');
        if (!select) return;

        select.innerHTML = '<option value="">Choose a doctor</option>';
        this.doctors.forEach(doctor => {
            const option = document.createElement('option');
            option.value = doctor.id;
            const specialization = doctor.specialization || 'General Practice';
            option.textContent = `Dr. ${doctor.firstName} ${doctor.lastName} - ${specialization}`;
            select.appendChild(option);
        });
        
        console.log('Populated doctor select with', this.doctors.length, 'doctors');
    }

    setupEventListeners() {
        // Filter tabs
        const filterTabs = document.querySelectorAll('.filter-tab');
        filterTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                this.setActiveFilter(e.target.dataset.filter);
            });
        });

        // Book appointment button
        const bookBtn = document.getElementById('bookAppointmentBtn');
        if (bookBtn) {
            bookBtn.addEventListener('click', () => {
                this.showBookModal();
            });
        }

        // Modal close buttons
        const closeBookModal = document.getElementById('closeBookModal');
        if (closeBookModal) {
            closeBookModal.addEventListener('click', () => {
                this.hideBookModal();
            });
        }

        const closeDetailsModal = document.getElementById('closeDetailsModal');
        if (closeDetailsModal) {
            closeDetailsModal.addEventListener('click', () => {
                this.hideDetailsModal();
            });
        }

        // Form submission
        const appointmentForm = document.getElementById('appointmentForm');
        if (appointmentForm) {
            appointmentForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.submitAppointment();
            });
        }

        // Confirm appointment button
        const confirmBtn = document.getElementById('confirmAppointment');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', () => {
                this.submitAppointment();
            });
        }

        // Cancel appointment button
        const cancelBtn = document.getElementById('cancelAppointment');
        if (cancelBtn) {
            cancelBtn.addEventListener('click', () => {
                this.hideBookModal();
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
        
        // Update tab appearance with smooth transition
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        
        const activeTab = document.querySelector(`[data-filter="${filter}"]`);
        if (activeTab) {
            activeTab.classList.add('active');
        }
        
        // Add smooth fade animation to sections
        const upcomingSection = document.getElementById('upcomingSection');
        const recentSection = document.getElementById('recentSection');
        
        if (upcomingSection) {
            upcomingSection.style.opacity = '0';
            upcomingSection.style.transform = 'translateY(10px)';
        }
        
        // Re-render after short delay for smooth animation
        setTimeout(() => {
            this.renderAppointments();
            
            // Fade in sections
            if (upcomingSection) {
                upcomingSection.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                upcomingSection.style.opacity = '1';
                upcomingSection.style.transform = 'translateY(0)';
            }
            if (recentSection) {
                recentSection.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                recentSection.style.opacity = '1';
                recentSection.style.transform = 'translateY(0)';
            }
        }, 50);
    }

    renderAppointments() {
        const filteredAppointments = this.getFilteredAppointments();
        
        // Update tab badges with counts
        this.updateTabBadges();
        
        // Show/hide sections based on filter
        const upcomingSection = document.getElementById('upcomingSection');
        const recentSection = document.getElementById('recentSection');
        
        if (this.currentFilter === 'all') {
            // Show both sections
            if (upcomingSection) upcomingSection.style.display = 'block';
            if (recentSection) recentSection.style.display = 'block';
            
            // Split appointments
            const upcoming = filteredAppointments.filter(apt => 
                apt.status === 'scheduled' || apt.status === 'confirmed' || apt.status === 'pending'
            );
            const recent = filteredAppointments.filter(apt => 
                apt.status === 'completed' || apt.status === 'cancelled'
            );
            
            this.renderAppointmentList('upcomingAppointments', upcoming);
            this.renderAppointmentList('recentAppointments', recent);
        } else {
            // Hide recent section and show only main section
            if (upcomingSection) upcomingSection.style.display = 'block';
            if (recentSection) recentSection.style.display = 'none';
            
            // Update section title based on filter
            const titleEl = upcomingSection?.querySelector('h2');
            const descEl = upcomingSection?.querySelector('p');
            
            const titles = {
                'upcoming': 'Upcoming Appointments',
                'completed': 'Completed Appointments',
                'cancelled': 'Cancelled Appointments'
            };
            
            if (titleEl) titleEl.innerHTML = `<i class="fas fa-calendar-alt mr-3 text-blue-600"></i>${titles[this.currentFilter] || 'Appointments'}`;
            if (descEl) descEl.textContent = this.getFilterDescription(this.currentFilter);
            
            // Render all filtered appointments in the main section
            this.renderAppointmentList('upcomingAppointments', filteredAppointments);
            this.renderAppointmentList('recentAppointments', []); // Clear recent section
        }
    }
    
    updateTabBadges() {
        // Get appointment counts for each filter
        const allCount = this.appointments.length;
        const upcomingCount = this.appointments.filter(apt => 
            apt.status === 'scheduled' || apt.status === 'confirmed' || apt.status === 'pending'
        ).length;
        const completedCount = this.appointments.filter(apt => 
            apt.status === 'completed'
        ).length;
        const cancelledCount = this.appointments.filter(apt => 
            apt.status === 'cancelled'
        ).length;
        
        // Update tab badges with animation
        const allTab = document.querySelector('[data-filter="all"]');
        const upcomingTab = document.querySelector('[data-filter="upcoming"]');
        const completedTab = document.querySelector('[data-filter="completed"]');
        const cancelledTab = document.querySelector('[data-filter="cancelled"]');
        
        const updateBadge = (tab, count, icon, label) => {
            if (tab) {
                const existingBadge = tab.querySelector('.badge');
                const currentCount = existingBadge ? parseInt(existingBadge.textContent) : 0;
                
                tab.innerHTML = `${icon} ${label} <span class="badge ${count !== currentCount ? 'pulse' : ''}">${count}</span>`;
                
                // Remove pulse class after animation
                const newBadge = tab.querySelector('.badge');
                if (newBadge && newBadge.classList.contains('pulse')) {
                    setTimeout(() => {
                        newBadge.classList.remove('pulse');
                    }, 500);
                }
            }
        };
        
        updateBadge(allTab, allCount, '<i class="fas fa-list"></i>', 'All');
        updateBadge(upcomingTab, upcomingCount, '<i class="fas fa-clock"></i>', 'Upcoming');
        updateBadge(completedTab, completedCount, '<i class="fas fa-check-circle"></i>', 'Completed');
        updateBadge(cancelledTab, cancelledCount, '<i class="fas fa-times-circle"></i>', 'Cancelled');
    }
    
    getFilterDescription(filter) {
        const descriptions = {
            'upcoming': 'Your scheduled appointments',
            'completed': 'Your completed appointments',
            'cancelled': 'Your cancelled appointments'
        };
        return descriptions[filter] || 'Your appointments';
    }

    getFilteredAppointments() {
        switch (this.currentFilter) {
            case 'upcoming':
                return this.appointments.filter(apt => 
                    apt.status === 'scheduled' || apt.status === 'confirmed' || apt.status === 'pending'
                );
            case 'completed':
                return this.appointments.filter(apt => apt.status === 'completed');
            case 'cancelled':
                return this.appointments.filter(apt => apt.status === 'cancelled');
            default:
                return this.appointments;
        }
    }

    renderAppointmentList(containerId, appointments) {
        const container = document.getElementById(containerId);
        if (!container) return;

        if (appointments.length === 0) {
            container.innerHTML = `
                <div class="text-center py-12">
                    <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                        <i class="fas fa-calendar text-gray-400 text-2xl"></i>
                    </div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">No appointments found</h3>
                    <p class="text-gray-600">${containerId === 'upcomingAppointments' ? 'You have no upcoming appointments' : 'No recent appointments'}</p>
                </div>
            `;
            return;
        }

        const appointmentsHTML = appointments.map(appointment => {
            // Use consistent date/time formatting
            const appointmentDate = appointment.date ? new Date(appointment.date) : null;
            const dateStr = appointmentDate ? this.formatDateConsistent(appointmentDate) : 'N/A';
            const timeStr = appointmentDate ? this.formatTimeConsistent(appointmentDate) : 'N/A';
            
            return `
            <div class="appointment-item" onclick="patientAppointments.viewAppointment('${appointment.id}')">
                <div class="flex items-center justify-between">
                    <div class="flex items-center space-x-4">
                        <div class="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center">
                            <i class="fas fa-calendar text-white text-xl"></i>
                        </div>
                        <div>
                            <h3 class="text-lg font-bold text-gray-900">${appointment.doctorName || 'Dr. Unknown'}</h3>
                            <p class="text-gray-600">${dateStr} at ${timeStr}</p>
                            <p class="text-gray-500 text-sm">${appointment.reason || 'No reason specified'}</p>
                        </div>
                    </div>
                    <div class="text-right">
                        <span class="appointment-status ${appointment.status}">${appointment.status}</span>
                        <p class="text-gray-500 text-sm mt-1">${appointment.duration || '30'} minutes</p>
                    </div>
                </div>
            </div>
        `;
        }).join('');

        container.innerHTML = appointmentsHTML;
    }

    viewAppointment(appointmentId) {
        const appointment = this.appointments.find(apt => apt.id === appointmentId);
        if (!appointment) return;

        const container = document.getElementById('appointmentDetails');
        container.innerHTML = `
            <div class="space-y-6">
                <div class="flex items-center space-x-4">
                    <div class="w-16 h-16 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center">
                        <i class="fas fa-calendar text-white text-xl"></i>
                    </div>
                    <div>
                        <h3 class="text-2xl font-bold text-gray-900">Appointment Details</h3>
                        <p class="text-gray-600">${appointment.doctorName || 'Dr. Unknown'}</p>
                    </div>
                </div>
                
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label class="block text-sm font-medium text-gray-700">Date</label>
                        <p class="text-gray-900">${this.formatDateConsistent(new Date(appointment.date))}</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">Time</label>
                        <p class="text-gray-900">${this.formatTimeConsistent(new Date(appointment.date))}</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">Duration</label>
                        <p class="text-gray-900">${appointment.duration || '30'} minutes</p>
                    </div>
                    <div>
                        <label class="block text-sm font-medium text-gray-700">Status</label>
                        <span class="appointment-status ${appointment.status}">${appointment.status}</span>
                    </div>
                </div>
                
                <div>
                    <label class="block text-sm font-medium text-gray-700">Reason for Visit</label>
                    <p class="text-gray-900">${appointment.reason || 'No reason specified'}</p>
                </div>
                
                <div>
                    <label class="block text-sm font-medium text-gray-700">Notes</label>
                    <p class="text-gray-900">${appointment.notes || 'No notes available'}</p>
                </div>
            </div>
        `;

        this.showDetailsModal();
    }

    async checkAppointmentAvailability(doctorId, date, time) {
        try {
            // Optimization: Get only appointments for this specific doctor
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            let snapshot;
            try {
                const doctorAppointmentsQuery = window.firebaseDatabaseMethods.query(
                    appointmentsRef,
                    window.firebaseDatabaseMethods.orderByChild('doctorId'),
                    window.firebaseDatabaseMethods.equalTo(doctorId)
                );
                snapshot = await window.firebaseDatabaseMethods.get(doctorAppointmentsQuery);
            } catch (queryError) {
                if (queryError.message.includes('Index not defined')) {
                    console.warn('Index not defined for appointments doctorId. Falling back to full fetch.');
                    snapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
                } else {
                    throw queryError;
                }
            }
            
            if (!snapshot || !snapshot.exists()) {
                return { available: true };
            }
            
            let allAppointments = snapshot.val();
            
            // If we fetched everything, filter by doctor locally
            if (!snapshot.key || snapshot.key === 'appointments') {
                allAppointments = Object.fromEntries(
                    Object.entries(allAppointments).filter(([id, apt]) => apt.doctorId === doctorId)
                );
            }
            const selectedDateTime = new Date(date + 'T' + time);
            const appointmentDuration = 30; // minutes
            const bufferTime = 15; // minutes buffer between appointments
            
            // Check for conflicts
            for (const [id, apt] of Object.entries(allAppointments)) {
                // Only check scheduled/confirmed appointments (not cancelled/completed)
                if (apt.status === 'cancelled' || apt.status === 'completed') continue;
                
                const existingDate = new Date(apt.date);
                
                // Check if dates are the same (compare date only, not time)
                const selectedDateOnly = new Date(selectedDateTime.getFullYear(), selectedDateTime.getMonth(), selectedDateTime.getDate());
                const existingDateOnly = new Date(existingDate.getFullYear(), existingDate.getMonth(), existingDate.getDate());
                
                if (selectedDateOnly.getTime() === existingDateOnly.getTime()) {
                    // Check if times overlap (within appointment duration + buffer)
                    const timeDiff = Math.abs(selectedDateTime.getTime() - existingDate.getTime()) / (1000 * 60); // minutes
                    
                    if (timeDiff < (appointmentDuration + bufferTime)) {
                        return {
                            available: false,
                            conflictAppointment: {
                                id: id,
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
            // If check fails, allow booking but log warning
            return { available: true, warning: 'Could not verify availability' };
        }
    }

    async submitAppointment() {
        try {
            // Validate form
            const doctorId = document.getElementById('doctorSelect').value;
            const appointmentDate = document.getElementById('appointmentDate').value;
            const appointmentTime = document.getElementById('appointmentTime').value;
            
            if (!doctorId) {
                this.showError('Please select a doctor');
                return;
            }
            
            if (!appointmentDate) {
                this.showError('Please select a date');
                return;
            }
            
            if (!appointmentTime) {
                this.showError('Please select a time');
                return;
            }
            
            // Check if date is in the past
            const selectedDate = new Date(appointmentDate + 'T' + appointmentTime);
            if (selectedDate < new Date()) {
                this.showError('Cannot book appointments in the past. Please select a future date and time.');
                return;
            }
            
            // Check availability before booking
            const availability = await this.checkAppointmentAvailability(doctorId, appointmentDate, appointmentTime);
            
            if (!availability.available) {
                const conflict = availability.conflictAppointment;
                this.showError(`Doctor is unavailable at this time. There is already an appointment with ${conflict.patientName} on ${conflict.date} at ${conflict.time}. Please choose a different time or date.`);
                return;
            }
            
            // Create appointment date/time - use local timezone to avoid timezone conversion issues
            // Combine date and time in local timezone, then convert to ISO for storage
            // This ensures the time displayed matches what was selected
            const localDateTime = new Date(appointmentDate + 'T' + appointmentTime + ':00');
            
            // Validate the date is valid
            if (isNaN(localDateTime.getTime())) {
                this.showError('Invalid date or time selected. Please try again.');
                return;
            }
            
            const appointmentData = {
                patientId: this.currentUser.uid,
                patientName: `${this.currentUser.firstName || ''} ${this.currentUser.lastName || ''}`.trim() || this.currentUser.email,
                doctorId: doctorId,
                doctorName: this.getDoctorName(doctorId),
                date: localDateTime.toISOString(), // Store as ISO string (UTC) for consistency
                dateString: appointmentDate, // Store date string for easy filtering
                timeString: appointmentTime, // Store time string for easy filtering
                reason: document.getElementById('appointmentReason').value || 'General consultation',
                contactMethod: document.getElementById('contactMethod').value || 'email',
                status: 'pending',
                createdAt: new Date().toISOString(),
                timestamp: Date.now(),
                duration: 30
            };

            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            const newAppointmentRef = window.firebaseDatabaseMethods.push(appointmentsRef);
            await window.firebaseDatabaseMethods.set(newAppointmentRef, appointmentData);
            
            // Send website notification to doctor
            if (window.notificationManager) {
                await NotificationManager.send(doctorId, {
                    title: 'New Appointment Request',
                    message: `Patient ${appointmentData.patientName} has requested an appointment on ${appointmentDate} at ${appointmentTime}.`,
                    type: 'info'
                });
            }

            this.showSuccess('Appointment request sent! Waiting for doctor confirmation.');
            this.hideBookModal();
            await this.loadAppointments();
            this.renderAppointments();
            
        } catch (error) {
            console.error('Error booking appointment:', error);
            this.showError('Failed to book appointment: ' + error.message);
        }
    }

    getDoctorName(doctorId) {
        const doctor = this.doctors.find(d => d.id === doctorId);
        if (doctor) {
            return `Dr. ${doctor.firstName} ${doctor.lastName}`;
        }
        console.warn('Doctor not found for ID:', doctorId);
        return 'Unknown Doctor';
    }

    async showBookModal() {
        const modal = document.getElementById('bookAppointmentModal');
        if (modal) {
            modal.classList.remove('hidden');
            
            // Set minimum date to today
            const dateInput = document.getElementById('appointmentDate');
            if (dateInput) {
                const today = new Date().toISOString().split('T')[0];
                dateInput.min = today;
                dateInput.value = today; // Set default to today
            }
            
            // Add event listeners for date/time changes to update available slots
            const doctorSelect = document.getElementById('doctorSelect');
            const timeSelect = document.getElementById('appointmentTime');
            
            // Update available time slots when doctor or date changes
            const updateTimeSlots = async () => {
                const doctorId = doctorSelect.value;
                const selectedDate = dateInput.value;
                
                if (doctorId && selectedDate) {
                    await this.updateAvailableTimeSlots(doctorId, selectedDate);
                } else {
                    // Reset to all times if no doctor/date selected
                    this.resetTimeSlots();
                }
            };
            
            // Remove old listeners and add new ones
            dateInput.removeEventListener('change', updateTimeSlots);
            doctorSelect.removeEventListener('change', updateTimeSlots);
            dateInput.addEventListener('change', updateTimeSlots);
            doctorSelect.addEventListener('change', updateTimeSlots);
        }
    }

    async updateAvailableTimeSlots(doctorId, date) {
        try {
            const timeSelect = document.getElementById('appointmentTime');
            if (!timeSelect) return;
            
            // Optimization: Get only appointments for this specific doctor
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            let snapshot;
            try {
                const doctorAppointmentsQuery = window.firebaseDatabaseMethods.query(
                    appointmentsRef,
                    window.firebaseDatabaseMethods.orderByChild('doctorId'),
                    window.firebaseDatabaseMethods.equalTo(doctorId)
                );
                snapshot = await window.firebaseDatabaseMethods.get(doctorAppointmentsQuery);
            } catch (queryError) {
                if (queryError.message.includes('Index not defined')) {
                    console.warn('Index not defined for appointments doctorId. Falling back to full fetch.');
                    snapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
                } else {
                    throw queryError;
                }
            }
            
            const bookedTimes = new Set();
            const appointmentDuration = 30; // minutes
            const bufferTime = 15; // minutes buffer
            
            if (snapshot && snapshot.exists()) {
                let allAppointments = snapshot.val();
                
                // If we fetched everything, filter by doctor locally
                if (snapshot.key === 'appointments' || !snapshot.key) {
                    allAppointments = Object.fromEntries(
                        Object.entries(allAppointments).filter(([id, apt]) => apt.doctorId === doctorId)
                    );
                }
                
                const selectedDate = new Date(date);
                
                for (const [id, apt] of Object.entries(allAppointments)) {
                    if (apt.status === 'cancelled' || apt.status === 'completed') continue;
                    
                    const aptDate = new Date(apt.date);
                    
                    // Check if same day (compare date strings, not time)
                    const aptDateOnly = new Date(aptDate.getFullYear(), aptDate.getMonth(), aptDate.getDate());
                    const selectedDateOnly = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate());
                    
                    if (aptDateOnly.getTime() === selectedDateOnly.getTime()) {
                        // Extract time in HH:MM format (24-hour)
                        const hours = aptDate.getHours().toString().padStart(2, '0');
                        const minutes = aptDate.getMinutes().toString().padStart(2, '0');
                        const aptTime = `${hours}:${minutes}`;
                        bookedTimes.add(aptTime);
                        
                        // Also mark buffer times as unavailable (15 min before and after appointment)
                        const aptDateTime = new Date(aptDate);
                        for (let i = -bufferTime; i <= appointmentDuration + bufferTime; i += 15) {
                            const bufferDateTime = new Date(aptDateTime.getTime() + i * 60000);
                            const bufferHours = bufferDateTime.getHours().toString().padStart(2, '0');
                            const bufferMinutes = bufferDateTime.getMinutes().toString().padStart(2, '0');
                            const bufferTimeStr = `${bufferHours}:${bufferMinutes}`;
                            bookedTimes.add(bufferTimeStr);
                        }
                    }
                }
            }
            
            // Update time select options
            const allTimeSlots = [
                { value: '09:00', label: '9:00 AM' },
                { value: '10:00', label: '10:00 AM' },
                { value: '11:00', label: '11:00 AM' },
                { value: '12:00', label: '12:00 PM' },
                { value: '13:00', label: '1:00 PM' },
                { value: '14:00', label: '2:00 PM' },
                { value: '15:00', label: '3:00 PM' },
                { value: '16:00', label: '4:00 PM' },
                { value: '17:00', label: '5:00 PM' }
            ];
            
            timeSelect.innerHTML = '<option value="">Select time</option>';
            
            allTimeSlots.forEach(slot => {
                const option = document.createElement('option');
                option.value = slot.value;
                
                if (bookedTimes.has(slot.value)) {
                    option.textContent = `${slot.label} (Unavailable - Doctor has another appointment)`;
                    option.disabled = true;
                    option.style.color = '#ef4444';
                } else {
                    option.textContent = slot.label;
                }
                
                timeSelect.appendChild(option);
            });
            
        } catch (error) {
            console.error('Error updating time slots:', error);
        }
    }

    resetTimeSlots() {
        const timeSelect = document.getElementById('appointmentTime');
        if (!timeSelect) return;
        
        timeSelect.innerHTML = `
            <option value="">Select time</option>
            <option value="09:00">9:00 AM</option>
            <option value="10:00">10:00 AM</option>
            <option value="11:00">11:00 AM</option>
            <option value="12:00">12:00 PM</option>
            <option value="13:00">1:00 PM</option>
            <option value="14:00">2:00 PM</option>
            <option value="15:00">3:00 PM</option>
            <option value="16:00">4:00 PM</option>
            <option value="17:00">5:00 PM</option>
        `;
    }

    hideBookModal() {
        const modal = document.getElementById('bookAppointmentModal');
        if (modal) {
            modal.classList.add('hidden');
            document.getElementById('appointmentForm').reset();
        }
    }

    showDetailsModal() {
        const modal = document.getElementById('appointmentDetailsModal');
        if (modal) {
            modal.classList.remove('hidden');
        }
    }

    hideDetailsModal() {
        const modal = document.getElementById('appointmentDetailsModal');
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

    formatDate(date) {
        if (!date) return 'Unknown';
        const d = new Date(date);
        if (isNaN(d.getTime())) return 'Unknown';
        return d.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    formatTime(date) {
        if (!date) return 'Unknown';
        const d = new Date(date);
        if (isNaN(d.getTime())) return 'Unknown';
        return d.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    // Consistent date/time formatting functions (same as doctor side)
    formatTimeConsistent(date) {
        if (!date || isNaN(new Date(date).getTime())) return 'N/A';
        const d = new Date(date);
        // Format as HH:MM in 12-hour format with AM/PM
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
        return d.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        });
    }
}

// Initialize appointments when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.patientAppointments = new PatientAppointments();
});
