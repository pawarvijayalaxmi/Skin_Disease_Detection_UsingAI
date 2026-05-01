// Authentication utilities
class AuthManager {
  constructor() {
    this.currentUser = null;
    this.userRole = null;
    this.init();
  }

  init() {
    // Wait for Firebase to be ready
    if (typeof window.firebaseAuth !== 'undefined' && window.firebaseAuthMethods) {
      this.setupAuthListener();
    } else {
      // Wait for Firebase to be ready
      window.addEventListener('firebaseReady', () => {
        this.setupAuthListener();
      });
    }
  }

  setupAuthListener() {
    // Listen for auth state changes
    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        this.currentUser = user;

        // Fetch full user data to update navbar
        try {
          const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${user.uid}`);
          const snapshot = await window.firebaseDatabaseMethods.get(userRef);

          if (snapshot.exists()) {
            const userData = snapshot.val();
            this.userRole = userData.role;
            this.updateNavbar(userData);
            this.handleAuthStateChange(true, userData.role);
          } else {
            // Fallback if no user data found yet
            this.getUserRole(user.uid).then(role => {
              this.userRole = role;
              this.handleAuthStateChange(true, role);
            });
          }
        } catch (error) {
          console.error('Error fetching user data for navbar:', error);
        }

        this.setupLogout();
      } else {
        this.currentUser = null;
        this.userRole = null;
        this.handleAuthStateChange(false, null);
      }
    });
  }

  updateNavbar(userData) {
    // Helper to safely update text content
    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    const firstName = userData.firstName || '';
    const lastName = userData.lastName || '';
    const name = `${firstName} ${lastName}`.trim() || 'User';
    const email = this.currentUser.email || '';
    const initial = (firstName || 'U').charAt(0).toUpperCase();

    // Patient Navbar Elements
    setText('patientName', name);
    setText('mobilePatientName', name);

    // Doctor Navbar Elements
    setText('doctorName', name); // Doctor dashboard uses 'doctorName'
    setText('welcomeName', firstName || 'Doctor'); // Doctor dashboard specific
    setText('mobileDoctorName', name);

    // Common Elements
    setText('userEmail', email);
    setText('mobileUserEmail', email);
    setText('userAvatar', initial);

    // Profile Page Elements (if present)
    setText('profileAvatar', initial);
    setText('profileName', name);
    setText('profileSpecialty', userData.specialty || (userData.role === 'doctor' ? 'Medical Professional' : 'Patient'));
  }

  setupLogout() {
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      // Use onclick to ensure we don't stack listeners if this runs multiple times
      logoutBtn.onclick = (e) => {
        e.preventDefault();
        this.handleLogout();
      };
    }
  }

  async handleLogout() {
    try {
      await this.signOut();
      window.location.href = '/';
    } catch (error) {
      console.error('Logout failed:', error);
      alert('Logout failed. Please try again.');
    }
  }

  async getUserRole(uid) {
    try {
      console.log('Getting user role for UID:', uid);
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${uid}`);
      const snapshot = await window.firebaseDatabaseMethods.get(userRef);

      console.log('User data snapshot:', snapshot.exists() ? snapshot.val() : 'No data found');

      if (snapshot.exists()) {
        const userData = snapshot.val();
        console.log('User role found:', userData.role);
        return userData.role;
      }
      console.log('No user data found for UID:', uid);
      return null;
    } catch (error) {
      console.error('Error getting user role:', error);
      return null;
    }
  }

  async signUp(email, password, role, additionalData = {}) {
    try {
      console.log('SignUp called with:', { email, role, additionalData });

      const userCredential = await window.firebaseAuthMethods.createUserWithEmailAndPassword(
        window.firebaseAuth, email, password
      );

      const user = userCredential.user;

      // Explicitly build the user data object
      const userData = {
        email: email,
        role: role,
        createdAt: new Date().toISOString()
      };

      // Merge additional data explicitly
      if (additionalData.firstName) userData.firstName = additionalData.firstName;
      if (additionalData.lastName) userData.lastName = additionalData.lastName;
      if (additionalData.dateOfBirth) userData.dateOfBirth = additionalData.dateOfBirth;
      if (additionalData.gender) userData.gender = additionalData.gender;
      if (additionalData.phoneNumber) userData.phoneNumber = additionalData.phoneNumber;
      if (additionalData.emergencyContact) userData.emergencyContact = additionalData.emergencyContact;
      if (additionalData.emergencyPhone) userData.emergencyPhone = additionalData.emergencyPhone;
      // Doctor-specific fields
      if (additionalData.specialization) userData.specialization = additionalData.specialization;
      if (additionalData.licenseNumber) userData.licenseNumber = additionalData.licenseNumber;
      if (additionalData.hospital) userData.hospital = additionalData.hospital;

      console.log('Final user data to save:', userData);

      // Save user data to database
      const saveResult = await this.saveUserData(user.uid, userData);
      console.log('Save result:', saveResult);

      return { success: true, user: user };
    } catch (error) {
      console.error('SignUp error:', error);
      return { success: false, error: error.message };
    }
  }

  async signIn(email, password) {
    try {
      const userCredential = await window.firebaseAuthMethods.signInWithEmailAndPassword(
        window.firebaseAuth, email, password
      );

      return { success: true, user: userCredential.user };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async signOut() {
    try {
      await window.firebaseAuthMethods.signOut(window.firebaseAuth);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async saveUserData(uid, userData) {
    try {
      console.log('Saving user data for UID:', uid, 'Data:', userData);
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${uid}`);
      await window.firebaseDatabaseMethods.set(userRef, userData);
      console.log('User data saved successfully');
      return { success: true };
    } catch (error) {
      console.error('Error saving user data:', error);
      return { success: false, error: error.message };
    }
  }

  // Utility function to check and fix user roles
  async checkAndFixUserRole(uid, expectedRole) {
    try {
      console.log('Checking and fixing user role for UID:', uid, 'Expected role:', expectedRole);
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${uid}`);
      const snapshot = await window.firebaseDatabaseMethods.get(userRef);

      if (snapshot.exists()) {
        const userData = snapshot.val();
        console.log('Current user data:', userData);

        if (!userData.role) {
          console.log('No role found, setting role to:', expectedRole);
          await window.firebaseDatabaseMethods.update(userRef, { role: expectedRole });
          console.log('Role updated successfully');
          return expectedRole;
        } else {
          console.log('Role already exists:', userData.role);
          return userData.role;
        }
      } else {
        console.log('No user data found, creating new user data with role:', expectedRole);
        await window.firebaseDatabaseMethods.set(userRef, {
          role: expectedRole,
          createdAt: new Date().toISOString(),
          email: this.currentUser?.email || 'unknown@example.com'
        });
        console.log('User data created with role');
        return expectedRole;
      }
    } catch (error) {
      console.error('Error checking/fixing user role:', error);
      return null;
    }
  }

  handleAuthStateChange(isAuthenticated, role) {
    // Override this method in specific pages
    console.log('Auth state changed:', { isAuthenticated, role });
  }

  isAuthenticated() {
    return this.currentUser !== null;
  }

  getCurrentUser() {
    return this.currentUser;
  }

  getUserRole() {
    return this.userRole;
  }
}

// Global auth manager instance
window.authManager = new AuthManager();
