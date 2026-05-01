// Doctor Authentication Logic with Professional Validation
class DoctorAuth {
  constructor() {
    this.validator = null;
    this.init();
  }

  init() {
    // Wait for Firebase and FormValidator to be loaded
    const checkDependencies = () => {
      if (typeof window.firebaseAuth !== 'undefined' && window.firebaseAuthMethods && window.formValidator) {
        this.validator = window.formValidator;
        this.setupEventListeners();
        this.setupRealTimeValidation();
      } else {
        setTimeout(checkDependencies, 100);
      }
    };

    if (typeof window.firebaseAuth !== 'undefined' && window.firebaseAuthMethods) {
      checkDependencies();
    } else {
      window.addEventListener('firebaseReady', checkDependencies);
    }
  }

  setupRealTimeValidation() {
    if (!this.validator) return;

    // Email validation
    this.validator.setupRealTimeValidation('email', (value) => this.validator.validateEmail(value));

    // Password validation
    this.validator.setupRealTimeValidation('password', (value) => this.validator.validatePassword(value));

    // Confirm password validation
    const confirmPassword = document.getElementById('confirmPassword');
    if (confirmPassword) {
      confirmPassword.addEventListener('blur', () => {
        const password = document.getElementById('password')?.value || '';
        const result = this.validator.validateConfirmPassword(password, confirmPassword.value);
        if (!result.valid) {
          this.validator.showFieldError('confirmPassword', result.message);
        } else {
          this.validator.clearFieldError('confirmPassword');
        }
      });
    }

    // Name validations
    this.validator.setupRealTimeValidation('firstName', (value) => this.validator.validateName(value, 'First name'));
    this.validator.setupRealTimeValidation('lastName', (value) => this.validator.validateName(value, 'Last name'));
  }

  setupEventListeners() {
    // Login form
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }

    // Signup form
    const signupForm = document.getElementById('signupForm');
    if (signupForm) {
      signupForm.addEventListener('submit', (e) => this.handleSignup(e));
    }

    // Check if user is already logged in
    this.checkAuthState();
  }

  checkAuthState() {
    const isLoginPage = window.location.pathname.includes('/doctor/login');
    const isSignupPage = window.location.pathname.includes('/doctor/signup');

    if (!isLoginPage && !isSignupPage) {
      return;
    }

    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        setTimeout(async () => {
          try {
            let role = await window.authManager.getUserRole(user.uid);

            if (!role) {
              role = await window.authManager.checkAndFixUserRole(user.uid, 'doctor');
            }

            if (role === 'doctor' && (isLoginPage || isSignupPage)) {
              window.location.href = '/doctor/dashboard';
            }
          } catch (error) {
            console.error('Error checking user role:', error);
          }
        }, 100);
      }
    });
  }

  async handleLogin(e) {
    e.preventDefault();

    const email = document.getElementById('email')?.value || '';
    const password = document.getElementById('password')?.value || '';

    // Validate login form
    const validation = this.validator.validateLoginForm({ email, password });
    if (!validation.valid) {
      this.validator.showError('Login Failed', validation.errors[0]);
      return;
    }

    this.showLoading(true);

    try {
      const result = await window.authManager.signIn(email, password);

      if (result.success) {
        let role = await window.authManager.getUserRole(result.user.uid);

        if (!role) {
          role = await window.authManager.checkAndFixUserRole(result.user.uid, 'doctor');
        }

        if (role === 'doctor') {
          sessionStorage.setItem('doctor_logged_in', result.user.uid);
          this.validator.showSuccess('Login Successful', 'Redirecting to your dashboard...');
          setTimeout(() => {
            window.location.href = '/doctor/dashboard';
          }, 1500);
        } else {
          this.validator.showError('Access Denied', 'This account is not registered as a doctor. Please use the patient portal.');
          await window.authManager.signOut();
          this.showLoading(false);
        }
      } else {
        const errorMessage = this.validator.parseFirebaseError({ message: result.error });
        this.validator.showError('Login Failed', errorMessage);
        this.showLoading(false);
      }
    } catch (error) {
      const errorMessage = this.validator.parseFirebaseError(error);
      this.validator.showError('Login Failed', errorMessage);
      this.showLoading(false);
    }
  }

  async handleSignup(e) {
    e.preventDefault();

    const formData = this.getFormData();

    // Log form data for debugging
    console.log('Doctor form data collected:', formData);

    // Validate signup form
    const validation = this.validator.validateSignupForm({
      firstName: formData.firstName,
      lastName: formData.lastName,
      email: formData.email,
      password: formData.password,
      confirmPassword: formData.confirmPassword,
      terms: document.getElementById('terms')?.checked
    });

    if (!validation.valid) {
      this.validator.showWarning('Please Fix Errors', 'Please correct the highlighted fields before submitting.');
      return;
    }

    // Validate specialization
    if (!formData.specialization) {
      this.validator.showFieldError('specialization', 'Please select your specialization');
      this.validator.showWarning('Missing Information', 'Please select your medical specialization.');
      return;
    }

    // Validate license number
    if (!formData.licenseNumber) {
      this.validator.showFieldError('licenseNumber', 'License number is required');
      this.validator.showWarning('Missing Information', 'Please enter your medical license number.');
      return;
    }

    // Validate hospital
    if (!formData.hospital) {
      this.validator.showFieldError('hospital', 'Hospital/Clinic name is required');
      this.validator.showWarning('Missing Information', 'Please enter your hospital or clinic name.');
      return;
    }

    this.showLoading(true);

    try {
      // Prepare additional data with proper trimming
      const additionalData = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        specialization: formData.specialization,
        licenseNumber: formData.licenseNumber.trim(),
        hospital: formData.hospital.trim()
      };

      console.log('Doctor additional data to save:', additionalData);

      const result = await window.authManager.signUp(
        formData.email.trim(),
        formData.password,
        'doctor',
        additionalData
      );

      console.log('Doctor signup result:', result);

      if (result.success) {
        this.validator.showSuccess('Registration Successful', 'Your account has been created. Redirecting to dashboard...');
        setTimeout(() => {
          window.location.href = '/doctor/dashboard';
        }, 1500);
      } else {
        const errorMessage = this.validator.parseFirebaseError({ message: result.error });
        this.validator.showError('Registration Failed', errorMessage);
        this.showLoading(false);
      }
    } catch (error) {
      console.error('Doctor signup error:', error);
      const errorMessage = this.validator.parseFirebaseError(error);
      this.validator.showError('Registration Failed', errorMessage);
      this.showLoading(false);
    }
  }

  getFormData() {
    return {
      firstName: document.getElementById('firstName')?.value || '',
      lastName: document.getElementById('lastName')?.value || '',
      email: document.getElementById('email')?.value || '',
      password: document.getElementById('password')?.value || '',
      confirmPassword: document.getElementById('confirmPassword')?.value || '',
      specialization: document.getElementById('specialization')?.value || '',
      licenseNumber: document.getElementById('licenseNumber')?.value || '',
      hospital: document.getElementById('hospital')?.value || ''
    };
  }

  showLoading(show) {
    const loadingElement = document.getElementById('loading');
    const submitButton = document.getElementById('loginBtn') || document.getElementById('signupBtn');

    if (loadingElement) {
      if (show) {
        loadingElement.classList.remove('hidden');
      } else {
        loadingElement.classList.add('hidden');
      }
    }

    if (submitButton) {
      submitButton.disabled = show;
      if (show) {
        submitButton.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Processing...';
      } else {
        if (submitButton.id === 'loginBtn') {
          submitButton.innerHTML = '<i class="fas fa-sign-in-alt mr-2"></i>Sign In';
        } else {
          submitButton.innerHTML = '<i class="fas fa-user-md mr-2"></i>Register as Healthcare Provider';
        }
      }
    }
  }
}

// Initialize doctor authentication when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new DoctorAuth();
});