// Professional Form Validation Utility
class FormValidator {
    constructor() {
        this.toastContainer = null;
        this.createToastContainer();
    }

    createToastContainer() {
        if (!document.getElementById('toast-container')) {
            this.toastContainer = document.createElement('div');
            this.toastContainer.id = 'toast-container';
            this.toastContainer.className = 'fixed top-4 right-4 z-[9999] flex flex-col gap-3 max-w-md';
            document.body.appendChild(this.toastContainer);
        } else {
            this.toastContainer = document.getElementById('toast-container');
        }
    }

    // Validation Rules
    validateEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!email) return { valid: false, message: 'Email is required' };
        if (!emailRegex.test(email)) return { valid: false, message: 'Please enter a valid email address' };
        return { valid: true };
    }

    validatePassword(password) {
        const errors = [];
        if (!password) return { valid: false, message: 'Password is required' };
        if (password.length < 6) errors.push('at least 6 characters');
        if (!/[A-Z]/.test(password)) errors.push('one uppercase letter');
        if (!/[a-z]/.test(password)) errors.push('one lowercase letter');
        if (!/[0-9]/.test(password)) errors.push('one number');
        if (!/[!@#$%^&*(),.?":{}|<>_]/.test(password)) errors.push('one special character');

        if (errors.length > 0) {
            return { valid: false, message: `Password must contain ${errors.join(', ')}` };
        }
        return { valid: true };
    }

    validateConfirmPassword(password, confirmPassword) {
        if (!confirmPassword) return { valid: false, message: 'Please confirm your password' };
        if (password !== confirmPassword) return { valid: false, message: 'Passwords do not match' };
        return { valid: true };
    }

    validatePhone(phone) {
        if (!phone) return { valid: true }; // Phone is optional
        const phoneRegex = /^[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}$/;
        if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
            return { valid: false, message: 'Please enter a valid phone number' };
        }
        return { valid: true };
    }

    validateName(name, fieldName = 'Name') {
        if (!name || name.trim().length === 0) {
            return { valid: false, message: `${fieldName} is required` };
        }
        if (name.trim().length < 2) {
            return { valid: false, message: `${fieldName} must be at least 2 characters` };
        }
        return { valid: true };
    }

    validateRequired(value, fieldName) {
        if (!value || (typeof value === 'string' && value.trim().length === 0)) {
            return { valid: false, message: `${fieldName} is required` };
        }
        return { valid: true };
    }

    // Show field-level error
    showFieldError(fieldId, message) {
        const field = document.getElementById(fieldId);
        const errorEl = document.getElementById(`${fieldId}Error`);

        if (field) {
            field.classList.add('border-red-500', 'focus:ring-red-500', 'focus:border-red-500');
            field.classList.remove('border-gray-300', 'focus:ring-blue-500', 'focus:border-blue-500');
        }

        if (errorEl) {
            errorEl.textContent = message;
            errorEl.classList.remove('opacity-0');
            errorEl.classList.add('opacity-100');
        }
    }

    // Clear field-level error
    clearFieldError(fieldId) {
        const field = document.getElementById(fieldId);
        const errorEl = document.getElementById(`${fieldId}Error`);

        if (field) {
            field.classList.remove('border-red-500', 'focus:ring-red-500', 'focus:border-red-500');
            field.classList.add('border-gray-300');
        }

        if (errorEl) {
            errorEl.textContent = '';
            errorEl.classList.add('opacity-0');
            errorEl.classList.remove('opacity-100');
        }
    }

    // Toast Notifications
    showToast(type, title, message, duration = 5000) {
        const toast = document.createElement('div');
        toast.className = `toast-notification transform translate-x-full opacity-0 transition-all duration-300 ease-out`;

        const icons = {
            success: '<i class="fas fa-check-circle text-xl"></i>',
            error: '<i class="fas fa-exclamation-circle text-xl"></i>',
            warning: '<i class="fas fa-exclamation-triangle text-xl"></i>',
            info: '<i class="fas fa-info-circle text-xl"></i>'
        };

        const colors = {
            success: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white',
            error: 'bg-gradient-to-r from-red-500 to-rose-500 text-white',
            warning: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white',
            info: 'bg-gradient-to-r from-blue-500 to-indigo-500 text-white'
        };

        toast.innerHTML = `
      <div class="${colors[type]} rounded-xl shadow-2xl p-4 flex items-start gap-3 min-w-[320px] max-w-md backdrop-blur-sm">
        <div class="flex-shrink-0 mt-0.5">
          ${icons[type]}
        </div>
        <div class="flex-1">
          <h4 class="font-bold text-sm">${title}</h4>
          <p class="text-sm opacity-90 mt-0.5">${message}</p>
        </div>
        <button class="flex-shrink-0 hover:opacity-70 transition-opacity" onclick="this.closest('.toast-notification').remove()">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;

        this.toastContainer.appendChild(toast);

        // Animate in
        requestAnimationFrame(() => {
            toast.classList.remove('translate-x-full', 'opacity-0');
            toast.classList.add('translate-x-0', 'opacity-100');
        });

        // Auto remove
        setTimeout(() => {
            toast.classList.add('translate-x-full', 'opacity-0');
            setTimeout(() => toast.remove(), 300);
        }, duration);
    }

    showSuccess(title, message) {
        this.showToast('success', title, message);
    }

    showError(title, message) {
        this.showToast('error', title, message);
    }

    showWarning(title, message) {
        this.showToast('warning', title, message);
    }

    showInfo(title, message) {
        this.showToast('info', title, message);
    }

    // Parse Firebase errors to user-friendly messages
    parseFirebaseError(error) {
        const errorCode = error.code || error.message || String(error);

        const errorMessages = {
            'auth/email-already-in-use': 'This email is already registered. Please login or use a different email.',
            'auth/invalid-email': 'Please enter a valid email address.',
            'auth/operation-not-allowed': 'Email/password accounts are not enabled. Please contact support.',
            'auth/weak-password': 'Password is too weak. Please use a stronger password.',
            'auth/user-disabled': 'This account has been disabled. Please contact support.',
            'auth/user-not-found': 'No account found with this email address.',
            'auth/wrong-password': 'Incorrect password. Please try again.',
            'auth/invalid-credential': 'Invalid email or password. Please check your credentials.',
            'auth/too-many-requests': 'Too many failed attempts. Please try again later.',
            'auth/network-request-failed': 'Network error. Please check your internet connection.',
            'auth/popup-closed-by-user': 'Login popup was closed. Please try again.',
            'auth/requires-recent-login': 'Please login again to perform this action.',
            'auth/invalid-login-credentials': 'Invalid email or password. Please check your credentials and try again.'
        };

        for (const [code, message] of Object.entries(errorMessages)) {
            if (errorCode.includes(code)) {
                return message;
            }
        }

        return 'An unexpected error occurred. Please try again.';
    }

    // Validate signup form
    validateSignupForm(formData) {
        let isValid = true;
        const errors = [];

        // First Name
        const firstNameResult = this.validateName(formData.firstName, 'First name');
        if (!firstNameResult.valid) {
            this.showFieldError('firstName', firstNameResult.message);
            errors.push(firstNameResult.message);
            isValid = false;
        } else {
            this.clearFieldError('firstName');
        }

        // Last Name
        const lastNameResult = this.validateName(formData.lastName, 'Last name');
        if (!lastNameResult.valid) {
            this.showFieldError('lastName', lastNameResult.message);
            errors.push(lastNameResult.message);
            isValid = false;
        } else {
            this.clearFieldError('lastName');
        }

        // Email
        const emailResult = this.validateEmail(formData.email);
        if (!emailResult.valid) {
            this.showFieldError('email', emailResult.message);
            errors.push(emailResult.message);
            isValid = false;
        } else {
            this.clearFieldError('email');
        }

        // Password
        const passwordResult = this.validatePassword(formData.password);
        if (!passwordResult.valid) {
            this.showFieldError('password', passwordResult.message);
            errors.push(passwordResult.message);
            isValid = false;
        } else {
            this.clearFieldError('password');
        }

        // Confirm Password
        const confirmResult = this.validateConfirmPassword(formData.password, formData.confirmPassword);
        if (!confirmResult.valid) {
            this.showFieldError('confirmPassword', confirmResult.message);
            errors.push(confirmResult.message);
            isValid = false;
        } else {
            this.clearFieldError('confirmPassword');
        }

        // Phone (optional but validate if provided)
        if (formData.phone) {
            const phoneResult = this.validatePhone(formData.phone);
            if (!phoneResult.valid) {
                this.showFieldError('phoneNumber', phoneResult.message);
                errors.push(phoneResult.message);
                isValid = false;
            } else {
                this.clearFieldError('phoneNumber');
            }
        }

        // Terms
        if (!formData.terms) {
            this.showFieldError('terms', 'You must accept the terms and conditions');
            errors.push('Please accept the terms and conditions');
            isValid = false;
        } else {
            this.clearFieldError('terms');
        }

        return { valid: isValid, errors };
    }

    // Validate login form
    validateLoginForm(formData) {
        let isValid = true;
        const errors = [];

        // Email
        const emailResult = this.validateEmail(formData.email);
        if (!emailResult.valid) {
            this.showFieldError('email', emailResult.message);
            errors.push(emailResult.message);
            isValid = false;
        } else {
            this.clearFieldError('email');
        }

        // Password (just check if provided for login)
        if (!formData.password) {
            this.showFieldError('password', 'Password is required');
            errors.push('Password is required');
            isValid = false;
        } else {
            this.clearFieldError('password');
        }

        return { valid: isValid, errors };
    }

    // Setup real-time validation
    setupRealTimeValidation(fieldId, validationFn) {
        const field = document.getElementById(fieldId);
        if (!field) return;

        field.addEventListener('blur', () => {
            const result = validationFn(field.value);
            if (!result.valid) {
                this.showFieldError(fieldId, result.message);
            } else {
                this.clearFieldError(fieldId);
            }
        });

        field.addEventListener('input', () => {
            // Clear error on input
            this.clearFieldError(fieldId);
        });
    }
}

// Global instance
window.formValidator = new FormValidator();

// Add styles for toast animations
const style = document.createElement('style');
style.textContent = `
  .toast-notification {
    animation: slideIn 0.3s ease-out;
  }
  
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
`;
document.head.appendChild(style);
