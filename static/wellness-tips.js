// Wellness Tips JavaScript
class WellnessTips {
  constructor() {
    this.currentUser = null;
    this.selectedSkinType = null;
    this.skinTypeData = {
      normal: {
        title: 'Normal Skin',
        description: 'Well-balanced skin with few imperfections',
        characteristics: ['Even texture', 'Small pores', 'Few blemishes', 'Good circulation'],
        routine: {
          morning: ['Gentle cleanser', 'Lightweight moisturizer', 'SPF 30+ sunscreen'],
          evening: ['Gentle cleanser', 'Moisturizer', 'Optional: Antioxidant serum']
        },
        products: ['pH-balanced cleansers', 'Lightweight lotions', 'Broad-spectrum sunscreen'],
        diet: ['Balanced diet with fruits and vegetables', 'Adequate hydration', 'Omega-3 rich foods'],
        tips: ['Maintain current routine', 'Protect from sun exposure', 'Stay hydrated']
      },
      dry: {
        title: 'Dry Skin',
        description: 'Skin that lacks moisture and may feel tight',
        characteristics: ['Tight feeling', 'Flaky patches', 'Fine lines visible', 'Dull appearance'],
        routine: {
          morning: ['Cream-based cleanser', 'Rich moisturizer', 'SPF 30+ sunscreen'],
          evening: ['Gentle cleanser', 'Heavy moisturizer', 'Face oil or occlusive']
        },
        products: ['Cream cleansers', 'Rich moisturizers', 'Hyaluronic acid serums', 'Face oils'],
        diet: ['Foods rich in healthy fats', 'Omega-3 supplements', 'Avocado, nuts, seeds'],
        tips: ['Avoid hot water', 'Use humidifiers', 'Limit exfoliation', 'Apply moisturizer on damp skin']
      },
      oily: {
        title: 'Oily Skin',
        description: 'Skin that produces excess sebum',
        characteristics: ['Shiny appearance', 'Large pores', 'Prone to acne', 'Thick texture'],
        routine: {
          morning: ['Foaming cleanser', 'Oil-free moisturizer', 'SPF 30+ (non-comedogenic)'],
          evening: ['Deep cleansing', 'Oil-free moisturizer', 'Salicylic acid or retinol']
        },
        products: ['Gel or foaming cleansers', 'Oil-free moisturizers', 'Clay masks', 'BHA products'],
        diet: ['Low-glycemic foods', 'Limit dairy if triggers acne', 'Green tea', 'Antioxidant-rich foods'],
        tips: ['Don\'t over-cleanse', 'Use blotting papers', 'Choose non-comedogenic products', 'Avoid heavy creams']
      },
      combination: {
        title: 'Combination Skin',
        description: 'Skin with both oily and dry areas',
        characteristics: ['Oily T-zone', 'Dry cheeks', 'Variable texture', 'Mixed concerns'],
        routine: {
          morning: ['Gentle cleanser', 'Lightweight moisturizer (more on dry areas)', 'SPF 30+'],
          evening: ['Gentle cleanser', 'Moisturizer (adjust by area)', 'Targeted treatments']
        },
        products: ['Balanced cleansers', 'Lightweight moisturizers', 'Multi-masking products'],
        diet: ['Balanced nutrition', 'Adequate hydration', 'Omega-3 foods'],
        tips: ['Treat different areas differently', 'Use lighter products on T-zone', 'Rich products on dry areas']
      },
      sensitive: {
        title: 'Sensitive Skin',
        description: 'Skin that reacts easily to products and environmental factors',
        characteristics: ['Redness', 'Irritation', 'Burning sensation', 'Tightness'],
        routine: {
          morning: ['Fragrance-free cleanser', 'Gentle moisturizer', 'Mineral SPF'],
          evening: ['Gentle cleanser', 'Soothing moisturizer', 'Avoid harsh treatments']
        },
        products: ['Fragrance-free products', 'Hypoallergenic formulas', 'Minimal ingredient lists', 'Calming ingredients'],
        diet: ['Anti-inflammatory foods', 'Avoid trigger foods', 'Omega-3 rich foods', 'Probiotics'],
        tips: ['Patch test new products', 'Avoid fragrances and alcohol', 'Use gentle, minimal routines', 'Protect from environmental factors']
      }
    };
    this.init();
  }

  init() {
    if (typeof window.firebaseAuth !== 'undefined' && window.firebaseAuthMethods) {
      this.setupEventListeners();
      this.checkAuthState();
    } else {
      window.addEventListener('firebaseReady', () => {
        this.setupEventListeners();
        this.checkAuthState();
      });
    }
  }

  setupEventListeners() {
    // Tab navigation
    const tabButtons = document.querySelectorAll('.tab-btn');
    tabButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tabName = e.currentTarget.dataset.tab;
        this.switchTab(tabName);
      });
    });

    // Skin type buttons
    const skinTypeButtons = document.querySelectorAll('.skin-type-btn');
    skinTypeButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const skinType = e.currentTarget.dataset.type;
        this.selectSkinType(skinType);
      });
    });

    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }
  }

  checkAuthState() {
    if (!window.firebaseAuthMethods) return;
    
    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        this.currentUser = user;
        this.loadUserData();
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
        this.updateUserInterface(userData);
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  }

  updateUserInterface(userData) {
    const patientName = document.getElementById('patientName');
    const userEmail = document.getElementById('userEmail');
    const userAvatar = document.getElementById('userAvatar');

    if (patientName) {
      patientName.textContent = `${userData.firstName || ''} ${userData.lastName || ''}`.trim() || 'Patient';
    }

    if (userEmail) {
      userEmail.textContent = this.currentUser.email;
    }

    if (userAvatar) {
      const firstName = userData.firstName || 'P';
      userAvatar.textContent = firstName.charAt(0).toUpperCase();
    }
  }

  switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.remove('active', 'bg-blue-600', 'text-white');
      btn.classList.add('bg-gray-100', 'text-gray-700');
    });
    
    const activeBtn = document.querySelector(`[data-tab="${tabName}"]`);
    if (activeBtn) {
      activeBtn.classList.add('active', 'bg-blue-600', 'text-white');
      activeBtn.classList.remove('bg-gray-100', 'text-gray-700');
    }

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.add('hidden');
      content.classList.remove('active');
    });

    const activeContent = document.getElementById(`${tabName}-tab`);
    if (activeContent) {
      activeContent.classList.remove('hidden');
      activeContent.classList.add('active');
    }
  }

  selectSkinType(skinType) {
    this.selectedSkinType = skinType;
    const data = this.skinTypeData[skinType];
    if (!data) return;

    // Update button states
    document.querySelectorAll('.skin-type-btn').forEach(btn => {
      btn.classList.remove('border-blue-500', 'bg-blue-50');
      const icon = btn.querySelector('i');
      if (icon) icon.classList.remove('text-blue-500');
      if (icon) icon.classList.add('text-gray-400');
    });

    const selectedBtn = document.querySelector(`[data-type="${skinType}"]`);
    if (selectedBtn) {
      selectedBtn.classList.add('border-blue-500', 'bg-blue-50');
      const icon = selectedBtn.querySelector('i');
      if (icon) {
        icon.classList.remove('text-gray-400');
        icon.classList.add('text-blue-500');
      }
    }

    // Update content
    this.displaySkinTypeContent(data);
  }

  displaySkinTypeContent(data) {
    const contentDiv = document.getElementById('skinTypeContent');
    if (!contentDiv) return;

    contentDiv.innerHTML = `
      <div class="card-modern p-8 animate-slide-up">
        <div class="mb-6">
          <h2 class="text-3xl font-bold text-gray-900 mb-2">${data.title}</h2>
          <p class="text-xl text-gray-600">${data.description}</p>
        </div>

        <!-- Characteristics -->
        <div class="mb-8">
          <h3 class="text-xl font-bold text-gray-900 mb-4">
            <i class="fas fa-list-ul text-blue-600 mr-2"></i>
            Characteristics
          </h3>
          <div class="grid md:grid-cols-2 gap-4">
            ${data.characteristics.map(char => `
              <div class="flex items-center space-x-3 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
                <i class="fas fa-check-circle text-blue-500"></i>
                <span class="text-gray-700">${char}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Daily Routine -->
        <div class="mb-8">
          <h3 class="text-xl font-bold text-gray-900 mb-4">
            <i class="fas fa-calendar-day text-blue-600 mr-2"></i>
            Daily Routine
          </h3>
          <div class="grid md:grid-cols-2 gap-6">
            <div class="p-6 bg-gradient-to-br from-yellow-50 to-orange-50 rounded-xl border border-yellow-200">
              <h4 class="font-bold text-gray-900 mb-3 flex items-center">
                <i class="fas fa-sun text-yellow-500 mr-2"></i>
                Morning Routine
              </h4>
              <ul class="space-y-2">
                ${data.routine.morning.map(item => `
                  <li class="flex items-start text-sm text-gray-700">
                    <i class="fas fa-check text-green-500 mr-2 mt-1"></i>
                    <span>${item}</span>
                  </li>
                `).join('')}
              </ul>
            </div>
            <div class="p-6 bg-gradient-to-br from-indigo-50 to-purple-50 rounded-xl border border-indigo-200">
              <h4 class="font-bold text-gray-900 mb-3 flex items-center">
                <i class="fas fa-moon text-indigo-500 mr-2"></i>
                Evening Routine
              </h4>
              <ul class="space-y-2">
                ${data.routine.evening.map(item => `
                  <li class="flex items-start text-sm text-gray-700">
                    <i class="fas fa-check text-green-500 mr-2 mt-1"></i>
                    <span>${item}</span>
                  </li>
                `).join('')}
              </ul>
            </div>
          </div>
        </div>

        <!-- Recommended Products -->
        <div class="mb-8">
          <h3 class="text-xl font-bold text-gray-900 mb-4">
            <i class="fas fa-shopping-bag text-blue-600 mr-2"></i>
            Recommended Products
          </h3>
          <div class="grid md:grid-cols-2 gap-4">
            ${data.products.map(product => `
              <div class="p-4 bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl border border-purple-200">
                <div class="flex items-center space-x-3">
                  <i class="fas fa-check-circle text-purple-500"></i>
                  <span class="text-gray-700">${product}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Diet Recommendations -->
        <div class="mb-8">
          <h3 class="text-xl font-bold text-gray-900 mb-4">
            <i class="fas fa-apple-alt text-blue-600 mr-2"></i>
            Diet Recommendations
          </h3>
          <div class="grid md:grid-cols-2 gap-4">
            ${data.diet.map(item => `
              <div class="p-4 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-200">
                <div class="flex items-center space-x-3">
                  <i class="fas fa-leaf text-green-500"></i>
                  <span class="text-gray-700">${item}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Additional Tips -->
        <div>
          <h3 class="text-xl font-bold text-gray-900 mb-4">
            <i class="fas fa-lightbulb text-blue-600 mr-2"></i>
            Additional Tips
          </h3>
          <div class="space-y-3">
            ${data.tips.map(tip => `
              <div class="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
                <div class="flex items-start space-x-3">
                  <i class="fas fa-star text-yellow-500 mt-1"></i>
                  <span class="text-gray-700">${tip}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  }

  async handleLogout() {
    try {
      if (window.authManager) {
        await window.authManager.signOut();
      }
      window.location.href = '/';
    } catch (error) {
      console.error('Error logging out:', error);
    }
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.wellnessTips = new WellnessTips();
});

