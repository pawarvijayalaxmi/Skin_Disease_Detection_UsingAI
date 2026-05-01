// Doctor Appointments JavaScript
class DoctorAppointments {
    constructor() {
        this.currentUser = null;
        this.appointments = [];
        this.patients = [];
        this.currentFilter = 'today';
        this.currentAppointmentId = null;
        this.isRedirecting = false;
        this.calendar = null;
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
            console.error('Error initializing doctor appointments:', error);
            this.showError('Failed to initialize appointments');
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
                                    this.loadAppointments(),
                                    this.loadPatients()
                                ]);
                                this.updateUserInfo();
                                this.renderAppointments();
                            }
                        } else if (role === 'patient') {
                            this.isRedirecting = true;
                            window.location.href = '/patient/appointments';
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

    async loadAppointments() {
        try {
            this.showLoading(true);
            
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            const snapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
            
            if (snapshot.exists()) {
                const allAppointments = snapshot.val();
                // Filter appointments for current doctor
                this.appointments = Object.entries(allAppointments)
                    .map(([id, data]) => ({ id, ...data }))
                    .filter(apt => apt.doctorId === this.currentUser.uid)
                    .sort((a, b) => {
                        const tsA = a.timestamp || (a.date ? new Date(a.date).getTime() : (a.createdAt ? new Date(a.createdAt).getTime() : 0));
                        const tsB = b.timestamp || (b.date ? new Date(b.date).getTime() : (b.createdAt ? new Date(b.createdAt).getTime() : 0));
                        return tsA - tsB; // Sort ascending (earliest first)
                    });
                
                console.log('Loaded appointments:', this.appointments.length);
            } else {
                this.appointments = [];
            }
            
            this.updateStats();
        } catch (error) {
            console.error('Error loading appointments:', error);
            this.showError('Failed to load appointments');
        } finally {
            this.showLoading(false);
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

    updateStats() {
        const today = new Date();
        const todayDateStr = today.toDateString();
        
        let todayTotal = 0;
        let todayCompleted = 0;
        let todayPending = 0;
        let todayCancelled = 0;
        
        for (const apt of this.appointments) {
            const aptDate = new Date(apt.date || apt.createdAt || 0);
            if (aptDate.toDateString() === todayDateStr) {
                todayTotal++;
                const status = apt.status || 'pending';
                if (status === 'completed') todayCompleted++;
                else if (status === 'pending' || status === 'scheduled' || status === 'confirmed') todayPending++;
                else if (status === 'cancelled') todayCancelled++;
            }
        }

        const todayTotalEl = document.getElementById('todayTotal');
        const todayCompletedEl = document.getElementById('todayCompleted');
        const todayPendingEl = document.getElementById('todayPending');
        const todayCancelledEl = document.getElementById('todayCancelled');
        
        if (todayTotalEl) todayTotalEl.textContent = todayTotal;
        if (todayCompletedEl) todayCompletedEl.textContent = todayCompleted;
        if (todayPendingEl) todayPendingEl.textContent = todayPending;
        if (todayCancelledEl) todayCancelledEl.textContent = todayCancelled;
    }

    renderAppointments() {
        this.renderStats(); // Update stats first
        this.renderFilteredAppointments();
        this.renderRecentActivity();
    }

    renderFilteredAppointments() {
        const todayContainer = document.getElementById('todayAppointments');
        const upcomingContainer = document.getElementById('upcomingAppointments');
        
        if (!todayContainer || !upcomingContainer) return;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayEnd = new Date(today);
        todayEnd.setHours(23, 59, 59, 999);

        let filtered = [];
        let sectionTitle = "Today's Schedule";
        let sectionDesc = "Your appointments for today";

        switch(this.currentFilter) {
            case 'today':
                filtered = this.appointments.filter(apt => {
                    const aptDate = new Date(apt.date || apt.createdAt || 0);
                    return aptDate >= today && aptDate <= todayEnd;
                });
                break;
            case 'week':
                const weekEnd = new Date(today);
                weekEnd.setDate(today.getDate() + 7);
                filtered = this.appointments.filter(apt => {
                    const aptDate = new Date(apt.date || apt.createdAt || 0);
                    return aptDate >= today && aptDate <= weekEnd;
                });
                sectionTitle = "This Week's Schedule";
                sectionDesc = "Your appointments for the next 7 days";
                break;
            case 'month':
                const monthEnd = new Date(today);
                monthEnd.setMonth(today.getMonth() + 1);
                filtered = this.appointments.filter(apt => {
                    const aptDate = new Date(apt.date || apt.createdAt || 0);
                    return aptDate >= today && aptDate <= monthEnd;
                });
                sectionTitle = "This Month's Schedule";
                sectionDesc = "Your appointments for the next 30 days";
                break;
        }

        // Update the header of the main section
        const mainSectionHeader = todayContainer.parentElement.querySelector('h2');
        const mainSectionDesc = todayContainer.parentElement.querySelector('p');
        if (mainSectionHeader) mainSectionHeader.innerHTML = `<i class="fas fa-calendar-day mr-3 text-emerald-600"></i>${sectionTitle}`;
        if (mainSectionDesc) mainSectionDesc.textContent = sectionDesc;

        this.renderAppointmentList(todayContainer, filtered, "No appointments found for this period");

        // Keep Upcoming section for strictly future appointments (beyond today)
        const futureAppointments = this.appointments.filter(apt => {
            const aptDate = new Date(apt.date || apt.createdAt || 0);
            return aptDate > todayEnd && (apt.status === 'scheduled' || apt.status === 'confirmed' || apt.status === 'pending');
        }).slice(0, 5);

        this.renderAppointmentList(upcomingContainer, futureAppointments, "No upcoming appointments");
    }

    renderAppointmentList(container, appointments, emptyMessage) {
        if (appointments.length === 0) {
            container.innerHTML = `
                <div class="text-center py-12">
                    <div class="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                        <i class="fas fa-calendar-check text-gray-400 text-2xl"></i>
                    </div>
                    <h3 class="text-xl font-bold text-gray-900 mb-2">${emptyMessage}</h3>
                </div>
            `;
            return;
        }

        container.innerHTML = appointments.map(app => {
            const patientName = app.patientName || 'Unknown Patient';
            const appointmentDate = app.date ? new Date(app.date) : null;
            const time = appointmentDate ? this.formatTimeConsistent(appointmentDate) : 'N/A';
            const dateStr = appointmentDate ? this.formatDateConsistent(appointmentDate) : 'N/A';
            const type = app.type || 'Consultation';
            const status = app.status || 'pending';
            const safeId = app.id?.replace(/'/g, "\\'") || 'unknown';
            
            return `
                <div class="card-modern p-6 flex items-center justify-between hover:border-emerald-500 transition-all duration-300 cursor-pointer transform hover:scale-[1.01]" 
                     onclick="doctorAppointments.openAppointmentModal('${safeId}')">
                    <div class="flex items-center space-x-4">
                        <div class="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-xl flex items-center justify-center flex-shrink-0">
                            <span class="text-white font-bold text-sm text-center line-clamp-2">${time}</span>
                        </div>
                        <div>
                            <h3 class="text-lg font-bold text-gray-900">${patientName}</h3>
                            <p class="text-gray-600 text-sm">
                                <i class="fas fa-calendar-alt mr-2"></i>${dateStr}
                            </p>
                            <p class="text-gray-500 text-sm">${type}</p>
                        </div>
                    </div>
                    <span class="px-3 py-1 rounded-full text-xs font-medium ${this.getStatusClass(status)}">
                        ${status.toUpperCase()}
                    </span>
                </div>
            `;
        }).join('');
    }

    renderStats() {
        this.updateStats();
    }

    renderRecentActivity() {
        const container = document.getElementById('recentActivity');
        if (!container) return;

        // Get recent cancellations and changes
        const recentActivities = this.appointments
            .filter(apt => apt.status === 'cancelled' || apt.status === 'completed')
            .sort((a, b) => {
                const tsA = a.timestamp || (a.createdAt ? new Date(a.createdAt).getTime() : 0);
                const tsB = b.timestamp || (b.createdAt ? new Date(b.createdAt).getTime() : 0);
                return tsB - tsA; // Newest first
            })
            .slice(0, 5);

        if (recentActivities.length === 0) {
            container.innerHTML = `
                <div class="text-center py-8">
                    <p class="text-gray-600 text-sm">No recent activity</p>
                </div>
            `;
            return;
        }

        container.innerHTML = recentActivities.map(activity => {
            const patientName = activity.patientName || 'Unknown Patient';
            const timestamp = activity.timestamp || (activity.createdAt ? new Date(activity.createdAt).getTime() : Date.now());
            const timeAgo = this.getTimeAgo(new Date(timestamp));
            const action = activity.status === 'cancelled' ? 'Appointment cancelled' : 'Appointment completed';
            const typeClass = activity.status === 'cancelled' ? 'text-red-600' : 'text-emerald-600';
            
            return `
                <div class="p-3 bg-gray-50 rounded-xl border-2 border-gray-200">
                    <p class="text-sm font-semibold text-gray-900">${action}</p>
                    <p class="text-xs text-gray-600">${patientName} • ${timeAgo}</p>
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

    filterByDay(period) {
        this.currentFilter = period;
            
            // Update button states
        const buttons = {
            'today': document.getElementById('todayBtn'),
            'week': document.getElementById('weekBtn'),
            'month': document.getElementById('monthBtn')
        };
        
        Object.keys(buttons).forEach(key => {
            if (buttons[key]) {
                buttons[key].className = key === period ? 'btn-primary btn-sm' : 'btn-outline btn-sm';
            }
        });
        
        this.renderAppointments();
    }

    setupEventListeners() {
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        // Filter buttons
        const todayBtn = document.getElementById('todayBtn');
        const weekBtn = document.getElementById('weekBtn');
        const monthBtn = document.getElementById('monthBtn');
        
        if (todayBtn) todayBtn.addEventListener('click', () => this.filterByDay('today'));
        if (weekBtn) weekBtn.addEventListener('click', () => this.filterByDay('week'));
        if (monthBtn) monthBtn.addEventListener('click', () => this.filterByDay('month'));

        // Action buttons
        const newAppointmentBtn = document.getElementById('newAppointmentBtn');
        const viewCalendarBtn = document.getElementById('viewCalendarBtn');
        
        if (newAppointmentBtn) newAppointmentBtn.addEventListener('click', () => this.createNewAppointment());
        if (viewCalendarBtn) viewCalendarBtn.addEventListener('click', () => this.showInfo('Calendar view coming soon'));

        // Quick action buttons
        const blockTimeBtn = document.getElementById('blockTimeBtn');
        const availabilityBtn = document.getElementById('availabilityBtn');
        const exportScheduleBtn = document.getElementById('exportScheduleBtn');
        
        if (blockTimeBtn) blockTimeBtn.addEventListener('click', () => this.showInfo('Time blocking feature coming soon'));
        if (availabilityBtn) availabilityBtn.addEventListener('click', () => this.showInfo('Availability settings coming soon'));
        if (exportScheduleBtn) exportScheduleBtn.addEventListener('click', () => this.exportSchedule());

        // View Calendar button
        if (viewCalendarBtn) {
            viewCalendarBtn.addEventListener('click', () => this.openCalendarModal());
        }

        // Modal buttons
        const closeCalendarModal = document.getElementById('closeCalendarModal');
        if (closeCalendarModal) {
            closeCalendarModal.addEventListener('click', () => this.closeCalendarModal());
        }
        const closeAppointmentModal = document.getElementById('closeAppointmentModal');
        if (closeAppointmentModal) {
            closeAppointmentModal.addEventListener('click', () => this.closeAppointmentModal());
        }

        const cancelAppointmentBtn = document.getElementById('cancelAppointmentBtn');
        const completeAppointmentBtn = document.getElementById('completeAppointmentBtn');
        const confirmAppointmentBtn = document.getElementById('confirmAppointmentBtn');
        
        if (cancelAppointmentBtn) cancelAppointmentBtn.addEventListener('click', () => this.cancelAppointment());
        if (completeAppointmentBtn) completeAppointmentBtn.addEventListener('click', () => this.completeAppointment());
        if (confirmAppointmentBtn) confirmAppointmentBtn.addEventListener('click', () => this.confirmAppointment());

        // Close modal when clicking outside
        window.addEventListener('click', (e) => {
            if (e.target.id === 'appointmentModal') {
                this.closeAppointmentModal();
            }
        });
    }

    openAppointmentModal(appointmentId) {
        this.currentAppointmentId = appointmentId;
        
        const appointment = this.appointments.find(a => a.id === appointmentId);
        if (!appointment) {
            this.showError('Appointment not found');
            return;
        }

        const container = document.getElementById('appointmentDetails');
        if (!container) return;

        const patientName = appointment.patientName || 'Unknown Patient';
        const date = new Date(appointment.date || appointment.createdAt || 0);
        // Use consistent date/time formatting
        const time = this.formatTimeConsistent(date);
        const type = appointment.type || 'Consultation';
        const duration = appointment.duration || '30 minutes';
        const status = appointment.status || 'pending';
        const notes = appointment.notes || 'No notes';
        const dateStr = this.formatDateConsistent(date);
        
        // Get patient details
        const patient = this.patients.find(p => p.id === appointment.patientId);
        const contactInfo = patient ? `${patient.email || 'N/A'}${patient.phoneNumber ? ` • ${patient.phoneNumber}` : ''}` : 'N/A';

        container.innerHTML = `
                <div class="space-y-6">
                    <div class="flex items-center space-x-6">
                        <div class="w-24 h-24 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center flex-shrink-0">
                        <span class="text-white text-xl font-bold">${time}</span>
                        </div>
                        <div>
                        <h4 class="text-2xl font-bold text-gray-900 mb-2">${patientName}</h4>
                        <p class="text-gray-600 mb-1"><i class="fas fa-calendar mr-2 text-emerald-600"></i>${dateStr}</p>
                        <p class="text-gray-600 mb-1"><i class="fas fa-${type.toLowerCase().includes('video') ? 'video' : 'user'} mr-2 text-emerald-600"></i>${type}</p>
                        <p class="text-gray-600"><i class="fas fa-clock mr-2 text-emerald-600"></i>${duration}</p>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 gap-4">
                    <div class="p-4 bg-emerald-50 rounded-xl border-2 border-emerald-200 text-center">
                        <p class="text-xl font-bold text-emerald-800">${appointment.id?.substring(0, 8) || 'N/A'}</p>
                            <p class="text-sm text-emerald-600">Appointment ID</p>
                        </div>
                    <div class="p-4 bg-blue-50 rounded-xl border-2 border-blue-200 text-center">
                        <p class="text-xl font-bold text-blue-800">${status.toUpperCase()}</p>
                            <p class="text-sm text-blue-600">Status</p>
                        </div>
                    </div>

                <div class="p-4 bg-gray-50 rounded-xl border-2 border-gray-200">
                        <h5 class="font-semibold text-gray-800 mb-2">Appointment Notes</h5>
                    <p class="text-gray-700">${notes}</p>
                    </div>

                ${contactInfo !== 'N/A' ? `
                <div class="p-4 bg-purple-50 rounded-xl border-2 border-purple-200">
                        <h5 class="font-semibold text-purple-800 mb-2">Contact Information</h5>
                    <p class="text-gray-700">${contactInfo}</p>
                    </div>
                ` : ''}
                </div>
            `;


            // Show/Hide relevant buttons based on status
            const confirmBtn = document.getElementById('confirmAppointmentBtn');
            const completeBtn = document.getElementById('completeAppointmentBtn');
            const cancelBtn = document.getElementById('cancelAppointmentBtn');

            if (confirmBtn) confirmBtn.classList.toggle('hidden', status !== 'pending');
            if (completeBtn) completeBtn.classList.toggle('hidden', status === 'completed' || status === 'cancelled' || status === 'pending');
            if (cancelBtn) cancelBtn.classList.toggle('hidden', status === 'completed' || status === 'cancelled');

            document.getElementById('appointmentModal').classList.remove('hidden');
    }

    closeAppointmentModal() {
        const modal = document.getElementById('appointmentModal');
        if (modal) {
            modal.classList.add('hidden');
        }
        this.currentAppointmentId = null;
    }

    openCalendarModal() {
        const modal = document.getElementById('calendarModal');
        if (modal) {
            modal.classList.remove('hidden');
            // Small delay to ensure modal is visible before initializing FullCalendar
            setTimeout(() => this.initCalendar(), 100);
        }
    }

    closeCalendarModal() {
        const modal = document.getElementById('calendarModal');
        if (modal) {
            modal.classList.add('hidden');
        }
    }

    initCalendar() {
        const calendarEl = document.getElementById('calendar');
        if (!calendarEl || this.calendar) {
            if (this.calendar) {
                this.calendar.render(); // Just re-render if it exists
                this.calendar.updateSize();
            }
            return;
        }

        // Map appointments to FullCalendar events
        const events = this.appointments.map(apt => {
            const date = new Date(apt.date || apt.createdAt || Date.now());
            const endTime = new Date(date.getTime() + (apt.duration || 30) * 60000);
            
            return {
                id: apt.id,
                title: `${apt.patientName || 'Patient'} - ${apt.reason || 'Consultation'}`,
                start: date,
                end: endTime,
                extendedProps: { ...apt },
                className: `status-${apt.status || 'pending'}`
            };
        });

        this.calendar = new FullCalendar.Calendar(calendarEl, {
            initialView: 'dayGridMonth',
            headerToolbar: {
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay'
            },
            events: events,
            eventClick: (info) => {
                this.closeCalendarModal();
                this.openAppointmentModal(info.event.id);
            },
            height: 'auto',
            themeSystem: 'standard'
        });

        this.calendar.render();
    }

    async confirmAppointment() {
        try {
            const appointmentId = this.currentAppointmentId;
            if (!appointmentId) {
                this.showError('No appointment selected');
                return;
            }

            const appointment = this.appointments.find(a => a.id === appointmentId);
            if (!appointment) return;

            const appointmentRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `appointments/${appointmentId}`);
            
            await window.firebaseDatabaseMethods.update(appointmentRef, {
                status: 'confirmed',
                timestamp: Date.now()
            });

            // Send notification to patient
            if (window.notificationManager) {
                await NotificationManager.send(appointment.patientId, {
                    title: 'Appointment Confirmed',
                    message: `Dr. ${this.currentUser.firstName} ${this.currentUser.lastName} has confirmed your appointment.`,
                    type: 'success'
                });
            }

            this.showSuccess('Appointment confirmed successfully');
            this.closeAppointmentModal();
            await this.loadAppointments();
            this.renderAppointments();
        } catch (error) {
            console.error('Error confirming appointment:', error);
            this.showError('Failed to confirm appointment');
        }
    }

    async cancelAppointment() {
        try {
            const appointmentId = this.currentAppointmentId;
            if (!appointmentId) {
                this.showError('No appointment selected');
                return;
            }

            if (!confirm('Are you sure you want to cancel this appointment?')) {
                return;
            }

            const appointmentRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `appointments/${appointmentId}`);
            
            await window.firebaseDatabaseMethods.update(appointmentRef, {
                status: 'cancelled',
                timestamp: Date.now()
            });

            this.showSuccess('Appointment cancelled successfully');
            this.closeAppointmentModal();
            await this.loadAppointments();
            this.renderAppointments();
        } catch (error) {
            console.error('Error cancelling appointment:', error);
            this.showError('Failed to cancel appointment');
        }
    }

    async completeAppointment() {
        try {
            const appointmentId = this.currentAppointmentId;
            if (!appointmentId) {
                this.showError('No appointment selected');
                return;
            }

            const appointmentRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `appointments/${appointmentId}`);
            
            await window.firebaseDatabaseMethods.update(appointmentRef, {
                status: 'completed',
                timestamp: Date.now()
            });

            this.showSuccess('Appointment marked as complete');
            this.closeAppointmentModal();
            await this.loadAppointments();
            this.renderAppointments();
        } catch (error) {
            console.error('Error completing appointment:', error);
            this.showError('Failed to complete appointment');
        }
    }

    createNewAppointment() {
        // Redirect to create appointment or show modal
        this.showInfo('New appointment creation feature coming soon');
    }

    async exportSchedule() {
        try {
            const csvContent = [
                ['Patient', 'Date', 'Time', 'Type', 'Status'].join(','),
                ...this.appointments.map(apt => [
                    apt.patientName || 'Unknown',
                    apt.date || '',
                    apt.time || '',
                    apt.type || '',
                    apt.status || ''
                ].join(','))
            ].join('\n');

            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `appointments-${new Date().toISOString().split('T')[0]}.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
            
            this.showSuccess('Schedule exported successfully');
        } catch (error) {
            console.error('Error exporting schedule:', error);
            this.showError('Failed to export schedule');
        }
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
            if (show) {
                loading.classList.remove('hidden');
            } else {
                loading.classList.add('hidden');
            }
        }
    }

    getStatusClass(status) {
        switch (status) {
            case 'completed':
                return 'bg-emerald-100 text-emerald-800';
            case 'confirmed':
            case 'scheduled':
                return 'bg-blue-100 text-blue-800';
            case 'pending':
                return 'bg-orange-100 text-orange-800';
            case 'cancelled':
                return 'bg-red-100 text-red-800';
            default:
                return 'bg-gray-100 text-gray-800';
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

    // Consistent date/time formatting functions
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

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.doctorAppointments = new DoctorAppointments();
    });
} else {
    window.doctorAppointments = new DoctorAppointments();
}
