// Doctor Profile JavaScript
class DoctorProfile {
    constructor() {
        this.currentUser = null;
        this.userData = null;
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
            console.error('Error initializing doctor profile:', error);
            this.showError('Failed to initialize profile page');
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
                            this.currentUser = user;
                            this.userData = await this.getUserData(user);
                            
                            if (this.userData) {
                                this.updateUserInfo();
                                this.loadProfileData();
                                this.loadPracticeStats();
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
        if (this.userData) {
            const doctorName = document.getElementById('doctorName');
            const userEmail = document.getElementById('userEmail');
            const userAvatar = document.getElementById('userAvatar');
            const profileName = document.getElementById('profileName');
            const profileAvatar = document.getElementById('profileAvatar');

            const fullName = `${this.userData.firstName || ''} ${this.userData.lastName || ''}`.trim() || 'Doctor';
            const avatar = (this.userData.firstName || 'D').charAt(0).toUpperCase();

            if (doctorName) doctorName.textContent = fullName;
            if (userEmail) userEmail.textContent = this.userData.email || '';
            if (userAvatar) userAvatar.textContent = avatar;
            if (profileName) profileName.textContent = fullName;
            if (profileAvatar) profileAvatar.textContent = avatar;
        }
    }

    loadProfileData() {
        if (!this.userData) return;

        // Professional Information
        const firstName = document.getElementById('firstName');
        const lastName = document.getElementById('lastName');
        const medicalLicense = document.getElementById('medicalLicense');
        const specialty = document.getElementById('specialty');
        const yearsExperience = document.getElementById('yearsExperience');
        const bio = document.getElementById('bio');

        if (firstName) firstName.value = this.userData.firstName || '';
        if (lastName) lastName.value = this.userData.lastName || '';
        if (medicalLicense) medicalLicense.value = this.userData.medicalLicense || '';
        if (specialty) specialty.value = this.userData.specialty || this.userData.specialization || '';
        if (yearsExperience) yearsExperience.value = this.userData.yearsExperience || '';
        if (bio) bio.value = this.userData.bio || '';

        // Contact Information
        const email = document.getElementById('email');
        const phone = document.getElementById('phone');
        const emergencyContact = document.getElementById('emergencyContact');
        const officeAddress = document.getElementById('officeAddress');

        if (email) email.value = this.userData.email || '';
        if (phone) phone.value = this.userData.phoneNumber || '';
        if (emergencyContact) emergencyContact.value = this.userData.emergencyContact || '';
        if (officeAddress) officeAddress.value = this.userData.officeAddress || '';

        // Practice Settings
        const consultationFee = document.getElementById('consultationFee');
        const startTime = document.getElementById('startTime');
        const endTime = document.getElementById('endTime');

        if (consultationFee) consultationFee.value = this.userData.consultationFee || '';
        if (startTime) startTime.value = this.userData.startTime || '';
        if (endTime) endTime.value = this.userData.endTime || '';
    }

    async loadPracticeStats() {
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
            if (appointmentsSnapshot.exists()) {
                const appointments = appointmentsSnapshot.val();
                totalAppointments = Object.values(appointments).filter(a => a.doctorId === this.currentUser.uid).length;
            }

            const totalPatientsEl = document.querySelector('.card-modern:has([id="profileAvatar"]) ~ .card-modern .space-y-4 div:first-child span:last-child');
            // Update stats display if elements exist
            // Note: This is a simplified version. You may need to add specific IDs to the HTML for better targeting
        } catch (error) {
            console.error('Error loading practice stats:', error);
        }
    }

    setupEventListeners() {
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }

        const professionalInfoForm = document.getElementById('professionalInfoForm');
        const contactInfoForm = document.getElementById('contactInfoForm');
        const practiceSettingsForm = document.getElementById('practiceSettingsForm');

        if (professionalInfoForm) {
            professionalInfoForm.addEventListener('submit', (e) => this.handleSubmit(e, 'professional'));
        }
        if (contactInfoForm) {
            contactInfoForm.addEventListener('submit', (e) => this.handleSubmit(e, 'contact'));
        }
        if (practiceSettingsForm) {
            practiceSettingsForm.addEventListener('submit', (e) => this.handleSubmit(e, 'settings'));
        }

        const changePasswordBtn = document.getElementById('changePasswordBtn');
        const twoFactorBtn = document.getElementById('twoFactorBtn');
        const privacyBtn = document.getElementById('privacyBtn');
        const changePhotoBtn = document.getElementById('changePhotoBtn');

        if (changePasswordBtn) changePasswordBtn.addEventListener('click', () => this.showInfo('Password change feature coming soon'));
        if (twoFactorBtn) twoFactorBtn.addEventListener('click', () => this.showInfo('Two-factor authentication coming soon'));
        if (privacyBtn) privacyBtn.addEventListener('click', () => this.showInfo('Privacy settings coming soon'));
        if (changePhotoBtn) changePhotoBtn.addEventListener('click', () => this.changePhoto());
    }

    async handleSubmit(e, type) {
        e.preventDefault();
        
        try {
            const updates = {};
            
            if (type === 'professional') {
                updates.firstName = document.getElementById('firstName').value.trim();
                updates.lastName = document.getElementById('lastName').value.trim();
                updates.medicalLicense = document.getElementById('medicalLicense').value.trim();
                updates.specialty = document.getElementById('specialty').value.trim();
                updates.specialization = document.getElementById('specialty').value.trim();
                updates.yearsExperience = document.getElementById('yearsExperience').value.trim();
                updates.bio = document.getElementById('bio').value.trim();
            } else if (type === 'contact') {
                updates.email = document.getElementById('email').value.trim();
                updates.phoneNumber = document.getElementById('phone').value.trim();
                updates.emergencyContact = document.getElementById('emergencyContact').value.trim();
                updates.officeAddress = document.getElementById('officeAddress').value.trim();
            } else if (type === 'settings') {
                updates.consultationFee = document.getElementById('consultationFee').value.trim();
                updates.startTime = document.getElementById('startTime').value.trim();
                updates.endTime = document.getElementById('endTime').value.trim();
                
                // Get available days
                const availableDays = [];
                document.querySelectorAll('#practiceSettingsForm input[type="checkbox"]:checked').forEach(cb => {
                    availableDays.push(cb.value);
                });
                updates.availableDays = availableDays;
            }

            const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
            await window.firebaseDatabaseMethods.update(userRef, updates);
            
            this.userData = { ...this.userData, ...updates };
            this.updateUserInfo();
            this.loadProfileData();
            this.showSuccess(`${type} information saved successfully!`);
        } catch (error) {
            console.error(`Error saving ${type} information:`, error);
            this.showError(`Failed to save ${type} information`);
        }
    }

    changePhoto() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (file) {
                // Note: Image upload would need to be implemented with ImgBB or similar
                this.showInfo('Profile photo upload feature coming soon');
            }
        };
        input.click();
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
        window.doctorProfile = new DoctorProfile();
    });
} else {
    window.doctorProfile = new DoctorProfile();
}
