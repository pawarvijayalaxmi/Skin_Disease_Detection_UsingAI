// Patient Profile JavaScript
class PatientProfile {
    constructor() {
        this.currentUser = null;
        this.userData = null;
        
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
            console.error('Error initializing patient profile:', error);
            this.showError('Failed to load profile');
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
            console.error('Error initializing patient profile:', error);
            this.showError('Failed to load profile');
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
                console.log('User authenticated, loading profile...');
                this.currentUser = user;
                this.userData = await this.getUserData(user);
                
                if (this.userData) {
                    // Update UI
                    this.updateUserInfo();
                    this.loadProfileData();
                    this.loadHealthStats();
                    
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

    setupEventListeners() {
        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => {
                this.logout();
            });
        }

        // Form submissions
        const personalInfoForm = document.getElementById('personalInfoForm');
        if (personalInfoForm) {
            personalInfoForm.addEventListener('submit', (e) => this.handlePersonalInfoSubmit(e));
        }

        const medicalInfoForm = document.getElementById('medicalInfoForm');
        if (medicalInfoForm) {
            medicalInfoForm.addEventListener('submit', (e) => this.handleMedicalInfoSubmit(e));
        }

        const emergencyContactForm = document.getElementById('emergencyContactForm');
        if (emergencyContactForm) {
            emergencyContactForm.addEventListener('submit', (e) => this.handleEmergencyContactSubmit(e));
        }

        // Password modal
        const closePasswordModal = document.getElementById('closePasswordModal');
        if (closePasswordModal) {
            closePasswordModal.addEventListener('click', () => this.closeChangePasswordModal());
        }

        const cancelPasswordChange = document.getElementById('cancelPasswordChange');
        if (cancelPasswordChange) {
            cancelPasswordChange.addEventListener('click', () => this.closeChangePasswordModal());
        }

        const savePasswordChange = document.getElementById('savePasswordChange');
        if (savePasswordChange) {
            savePasswordChange.addEventListener('click', () => this.handlePasswordChange());
        }

        // Account settings buttons
        const changePasswordBtn = document.getElementById('changePasswordBtn');
        if (changePasswordBtn) {
            changePasswordBtn.addEventListener('click', () => this.openChangePasswordModal());
        }

        const changePhotoBtn = document.getElementById('changePhotoBtn');
        if (changePhotoBtn) {
            changePhotoBtn.addEventListener('click', () => this.handlePhotoChange());
        }
    }

    updateUserInfo() {
        if (this.userData) {
            const firstName = this.userData.firstName || this.userData.email?.split('@')[0] || 'Patient';
            const lastName = this.userData.lastName || '';
            const fullName = `${firstName} ${lastName}`.trim();
            
            document.getElementById('patientName').textContent = fullName || 'Patient';
            document.getElementById('userEmail').textContent = this.userData.email || '';
            document.getElementById('userAvatar').textContent = firstName.charAt(0).toUpperCase();
            
            document.getElementById('profileName').textContent = fullName || 'Patient';
            document.getElementById('profileEmail').textContent = this.userData.email || '';
            document.getElementById('profileAvatar').textContent = firstName.charAt(0).toUpperCase();
        }
    }

    loadProfileData() {
        if (!this.userData) return;

        // Load personal information
        document.getElementById('firstName').value = this.userData.firstName || '';
        document.getElementById('lastName').value = this.userData.lastName || '';
        document.getElementById('email').value = this.userData.email || '';
        document.getElementById('dateOfBirth').value = this.userData.dateOfBirth || '';
        document.getElementById('gender').value = this.userData.gender || '';
        document.getElementById('phoneNumber').value = this.userData.phoneNumber || '';

        // Load medical information
        document.getElementById('medicalConditions').value = this.userData.medicalConditions || '';
        document.getElementById('currentMedications').value = this.userData.currentMedications || '';
        document.getElementById('medicalHistory').value = this.userData.medicalHistory || '';

        // Load emergency contact
        document.getElementById('emergencyContactName').value = this.userData.emergencyContactName || '';
        document.getElementById('emergencyContactPhone').value = this.userData.emergencyContactPhone || '';
        document.getElementById('emergencyContactRelationship').value = this.userData.emergencyContactRelationship || '';
    }

    async loadHealthStats() {
        try {
            // Get total analyses for patient
            const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');
            const analysesSnapshot = await window.firebaseDatabaseMethods.get(analysesRef);
            
            let totalAnalyses = 0;
            if (analysesSnapshot.exists()) {
                const allAnalyses = analysesSnapshot.val();
                totalAnalyses = Object.values(allAnalyses)
                    .filter(analysis => analysis.patientId === this.currentUser.uid)
                    .length;
            }

            // Get total appointments for patient
            const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');
            const appointmentsSnapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
            
            let totalAppointments = 0;
            if (appointmentsSnapshot.exists()) {
                const allAppointments = appointmentsSnapshot.val();
                totalAppointments = Object.values(allAppointments)
                    .filter(apt => apt.patientId === this.currentUser.uid)
                    .length;
            }

            // Get member since date
            const memberSince = this.userData.createdAt 
                ? new Date(this.userData.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short' })
                : '-';

            // Update UI
            document.getElementById('totalAnalyses').textContent = totalAnalyses;
            document.getElementById('totalAppointments').textContent = totalAppointments;
            document.getElementById('memberSince').textContent = memberSince;
        } catch (error) {
            console.error('Error loading health stats:', error);
        }
    }

    async handlePersonalInfoSubmit(e) {
        e.preventDefault();
        console.log('Saving personal information...');
        
        this.showLoading(true);
        
        try {
            const personalData = {
                firstName: document.getElementById('firstName').value,
                lastName: document.getElementById('lastName').value,
                dateOfBirth: document.getElementById('dateOfBirth').value,
                gender: document.getElementById('gender').value,
                phoneNumber: document.getElementById('phoneNumber').value,
                updatedAt: new Date().toISOString()
            };

            // Update in Firebase
            const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
            await window.firebaseDatabaseMethods.update(userRef, personalData);
            
            this.showLoading(false);
            this.showSuccess('Personal information updated successfully!');
            
            // Refresh user data
            this.userData = await this.getUserData(this.currentUser);
            this.updateUserInfo();
            
        } catch (error) {
            console.error('Error saving personal info:', error);
            this.showLoading(false);
            this.showError('Failed to update personal information');
        }
    }

    async handleMedicalInfoSubmit(e) {
        e.preventDefault();
        console.log('Saving medical information...');
        
        this.showLoading(true);
        
        try {
            const medicalData = {
                medicalConditions: document.getElementById('medicalConditions').value,
                currentMedications: document.getElementById('currentMedications').value,
                medicalHistory: document.getElementById('medicalHistory').value,
                updatedAt: new Date().toISOString()
            };

            // Update in Firebase
            const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
            await window.firebaseDatabaseMethods.update(userRef, medicalData);
            
            this.showLoading(false);
            this.showSuccess('Medical information updated successfully!');
            
            // Refresh user data
            this.userData = await this.getUserData(this.currentUser);
            
        } catch (error) {
            console.error('Error saving medical info:', error);
            this.showLoading(false);
            this.showError('Failed to update medical information');
        }
    }

    async handleEmergencyContactSubmit(e) {
        e.preventDefault();
        console.log('Saving emergency contact...');
        
        this.showLoading(true);
        
        try {
            const emergencyData = {
                emergencyContactName: document.getElementById('emergencyContactName').value,
                emergencyContactPhone: document.getElementById('emergencyContactPhone').value,
                emergencyContactRelationship: document.getElementById('emergencyContactRelationship').value,
                updatedAt: new Date().toISOString()
            };

            // Update in Firebase
            const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
            await window.firebaseDatabaseMethods.update(userRef, emergencyData);
            
            this.showLoading(false);
            this.showSuccess('Emergency contact updated successfully!');
            
            // Refresh user data
            this.userData = await this.getUserData(this.currentUser);
            
        } catch (error) {
            console.error('Error saving emergency contact:', error);
            this.showLoading(false);
            this.showError('Failed to update emergency contact');
        }
    }

    openChangePasswordModal() {
        document.getElementById('changePasswordModal').classList.remove('hidden');
    }

    closeChangePasswordModal() {
        document.getElementById('changePasswordModal').classList.add('hidden');
        document.getElementById('changePasswordForm').reset();
    }

    async handlePasswordChange() {
        const currentPassword = document.getElementById('currentPassword').value;
        const newPassword = document.getElementById('newPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;

        if (!currentPassword || !newPassword || !confirmPassword) {
            this.showError('Please fill in all fields');
            return;
        }

        if (newPassword !== confirmPassword) {
            this.showError('New passwords do not match');
            return;
        }

        if (newPassword.length < 8) {
            this.showError('Password must be at least 8 characters long');
            return;
        }

        console.log('Changing password...');
        this.showLoading(true);

        try {
            // For Firebase, you would need to re-authenticate and then update password
            // This is a simplified version
            const user = window.firebaseAuth.currentUser;
            
            // Note: Firebase doesn't allow password changes through the client without re-authentication
            // You would need to implement proper re-authentication flow
            this.showLoading(false);
            this.closeChangePasswordModal();
            this.showSuccess('Password change feature coming soon!');
            
        } catch (error) {
            console.error('Error changing password:', error);
            this.showLoading(false);
            this.showError('Failed to change password');
        }
    }

    handlePhotoChange() {
        // Create file input
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                this.uploadProfilePhoto(file);
            }
        };
        input.click();
    }

    async uploadProfilePhoto(file) {
        console.log('Uploading profile photo...');
        this.showLoading(true);

        try {
            // Note: This would require Firebase Storage to be set up
            // For now, just update the UI
            const reader = new FileReader();
            reader.onload = (e) => {
                const avatar = document.getElementById('profileAvatar');
                avatar.style.backgroundImage = `url(${e.target.result})`;
                avatar.style.backgroundSize = 'cover';
                avatar.style.backgroundPosition = 'center';
                avatar.textContent = '';
                
                this.showLoading(false);
                this.showSuccess('Profile photo updated successfully!');
            };
            reader.readAsDataURL(file);
            
        } catch (error) {
            console.error('Error uploading photo:', error);
            this.showLoading(false);
            this.showError('Failed to upload profile photo');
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

// Initialize patient profile when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.patientProfile = new PatientProfile();
});
