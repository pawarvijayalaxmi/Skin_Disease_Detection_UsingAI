// Patient Dashboard Logic
class PatientDashboard {
  constructor() {
    this.currentUser = null;
    this.analyses = [];
    this.appointments = [];
    this.currentImage = null;
    this.currentAnalysisResult = null; // Store current analysis result for detailed view
    this.isRedirecting = false; // Prevent multiple redirects
    this.init();
  }

  init() {
    // Wait for Firebase to be loaded
    if (typeof window.firebaseAuth !== 'undefined' && window.firebaseAuthMethods) {
      this.setupEventListeners();
      this.checkAuthState();
    } else {
      // Wait for Firebase to be ready
      window.addEventListener('firebaseReady', () => {
        this.setupEventListeners();
        this.checkAuthState();
      });
    }
  }

  setupEventListeners() {
    // Logout button
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => this.handleLogout());
    }

    // File upload
    const fileInput = document.getElementById('file-input');
    const dropzone = document.getElementById('dropzone');
    const browseBtn = document.getElementById('browse');

    if (fileInput) {
      fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
    }

    if (dropzone) {
      dropzone.addEventListener('click', () => fileInput.click());
      dropzone.addEventListener('dragover', (e) => this.handleDragOver(e));
      dropzone.addEventListener('drop', (e) => this.handleDrop(e));
    }

    if (browseBtn) {
      browseBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        fileInput.click();
      });
    }

    // Analyze button
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', () => this.analyzeImage());
    }

    // Modal close
    const closeAnalysisModal = document.getElementById('closeAnalysisModal');
    if (closeAnalysisModal) {
      closeAnalysisModal.addEventListener('click', () => this.closeModal('analysisModal'));
    }

    // Remove image button
    const removeImageBtn = document.getElementById('removeImage');
    if (removeImageBtn) {
      removeImageBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.removeImage();
      });
    }

    // Close modals when clicking outside
    window.addEventListener('click', (e) => {
      if (e.target.classList.contains('modal')) {
        this.closeModal(e.target.id);
      }
    });
  }

  removeImage() {
    const preview = document.getElementById('preview');
    const results = document.getElementById('results');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('file-input');

    if (preview) preview.hidden = true;
    if (results) results.hidden = true;
    if (dropzone) dropzone.style.display = 'block';
    if (analyzeBtn) analyzeBtn.style.display = 'none';
    if (fileInput) fileInput.value = '';

    this.currentImage = null;
  }

  checkAuthState() {
    window.firebaseAuthMethods.onAuthStateChanged(window.firebaseAuth, async (user) => {
      if (user) {
        this.currentUser = user;

        // Add a small delay to ensure Firebase state is fully established
        setTimeout(async () => {
          if (this.isRedirecting) return; // Prevent multiple redirects

          try {
            let role = await window.authManager.getUserRole(user.uid);

            // If no role found, try to fix it by assuming it should be a patient
            if (!role) {
              console.log('No role found in dashboard, attempting to fix for patient');
              role = await window.authManager.checkAndFixUserRole(user.uid, 'patient');
            }

            if (role === 'patient') {
              this.loadUserData();
              this.loadDashboardData();
            } else if (role === 'doctor') {
              // Redirect to doctor dashboard
              this.isRedirecting = true;
              window.location.href = '/doctor/dashboard';
            } else {
              // Role not found or invalid, redirect to welcome page
              console.warn('User role not found or invalid:', role);
              this.isRedirecting = true;
              window.location.href = '/';
            }
          } catch (error) {
            console.error('Error checking user role:', error);
            // If there's an error getting the role, redirect to welcome page
            this.isRedirecting = true;
            window.location.href = '/';
          }
        }, 100);
      } else {
        // User not authenticated, redirect to login
        if (!this.isRedirecting) {
          this.isRedirecting = true;
          window.location.href = '/patient/login';
        }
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
      patientName.textContent = `${userData.firstName} ${userData.lastName}`;
    }

    if (userEmail) {
      userEmail.textContent = this.currentUser.email;
    }

    if (userAvatar) {
      userAvatar.textContent = userData.firstName.charAt(0).toUpperCase();
    }
  }

  async loadDashboardData() {
    await this.loadAnalyses();
    await this.loadAppointments();
    this.updateStats();
  }

  async loadAnalyses() {
    try {
      const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');

      let snapshot;
      try {
        // Attempt optimized query first
        const patientAnalysesQuery = window.firebaseDatabaseMethods.query(
          analysesRef,
          window.firebaseDatabaseMethods.orderByChild('patientId'),
          window.firebaseDatabaseMethods.equalTo(this.currentUser.uid)
        );
        snapshot = await window.firebaseDatabaseMethods.get(patientAnalysesQuery);
        console.log('Using optimized query for analyses');
      } catch (queryError) {
        if (queryError.message.includes('Index not defined')) {
          console.warn('Firebase Index not defined for analyses. Falling back to client-side filtering. Performance will be degraded. Please add ".indexOn": "patientId" to /analyses rules.');
          // Fallback: Fetch everything and filter locally
          const allSnapshot = await window.firebaseDatabaseMethods.get(analysesRef);
          if (allSnapshot.exists()) {
            const allData = allSnapshot.val();
            const filteredData = {};
            for (const [id, data] of Object.entries(allData)) {
              if (data.patientId === this.currentUser.uid) {
                filteredData[id] = data;
              }
            }
            // Create a mock snapshot object or just use the data
            this.handleAnalysesData(filteredData);
            return;
          }
          snapshot = allSnapshot;
        } else {
          throw queryError;
        }
      }

      if (snapshot && snapshot.exists()) {
        this.handleAnalysesData(snapshot.val());
      } else {
        this.analyses = [];
        console.log('No analyses found for patient');
        this.displayAnalyses();
      }
    } catch (error) {
      console.error('Error loading analyses:', error);
      this.analyses = [];
    }
  }

  handleAnalysesData(data) {
    this.analyses = Object.entries(data).map(([id, data]) => ({
      id,
      ...data
    }));
    console.log('Loaded analyses for patient:', this.analyses.length);
    this.displayAnalyses();
  }

  async loadAppointments() {
    try {
      this.appointments = [];
      const appointmentsRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'appointments');

      let snapshot;
      try {
        // Attempt optimized query
        const patientAppointmentsQuery = window.firebaseDatabaseMethods.query(
          appointmentsRef,
          window.firebaseDatabaseMethods.orderByChild('patientId'),
          window.firebaseDatabaseMethods.equalTo(this.currentUser.uid)
        );
        snapshot = await window.firebaseDatabaseMethods.get(patientAppointmentsQuery);
        console.log('Using optimized query for appointments');
      } catch (queryError) {
        if (queryError.message.includes('Index not defined')) {
          console.warn('Firebase Index not defined for appointments. Falling back to client-side filtering. Performance will be degraded. Please add ".indexOn": "patientId" to /appointments rules.');
          const allSnapshot = await window.firebaseDatabaseMethods.get(appointmentsRef);
          if (allSnapshot.exists()) {
            const allData = allSnapshot.val();
            const filteredAppointments = Object.entries(allData)
              .map(([id, data]) => ({ id, ...data }))
              .filter(apt => apt.patientId === this.currentUser.uid);
            this.appointments = filteredAppointments;
            console.log('Loaded appointments for patient (fallback):', this.appointments.length);
            return;
          }
          snapshot = allSnapshot;
        } else {
          throw queryError;
        }
      }

      if (snapshot && snapshot.exists()) {
        const allAppointments = snapshot.val();
        this.appointments = Object.entries(allAppointments)
          .map(([id, data]) => ({ id, ...data }));
        console.log('Loaded appointments for patient:', this.appointments.length);
      }
    } catch (error) {
      console.error('Error loading appointments:', error);
      this.appointments = [];
    }
  }


  displayAnalyses() {
    const analysesList = document.getElementById('analysesList');
    if (!analysesList) return;

    if (this.analyses.length === 0) {
      analysesList.innerHTML = `
        <div class="text-center py-10">
          <div class="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <i class="fas fa-microscope text-gray-400 text-xl"></i>
          </div>
          <p class="text-gray-500 font-medium mb-2">No analyses yet</p>
          <p class="text-gray-400 text-sm mb-4">Upload your first image to get started</p>
          <button onclick="document.getElementById('file-input').click()" class="text-blue-600 font-medium text-sm hover:underline">
            <i class="fas fa-plus mr-1"></i>Start Analysis
          </button>
        </div>
      `;
      return;
    }

    // Show only recent analyses (last 5)
    const recentAnalyses = this.analyses
      .sort((a, b) => new Date(b.createdAt || b.timestamp) - new Date(a.createdAt || a.timestamp))
      .slice(0, 5);

    analysesList.innerHTML = recentAnalyses.map(analysis => {
      const imageUrl = analysis.imageUrl || analysis.originalImageUrl;
      const hasImage = imageUrl && (imageUrl.startsWith('http') || imageUrl.startsWith('data:'));
      const status = analysis.status || 'pending';
      const statusClass = status === 'reviewed' ? 'status-reviewed' : 'status-pending';
      const date = new Date(analysis.createdAt || analysis.timestamp);
      const formattedDate = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const condition = analysis.predictedClass || 'Unknown';
      const confidence = analysis.confidence ? parseFloat(analysis.confidence).toFixed(0) + '%' : '';

      return `
        <div class="analysis-card" onclick="patientDashboard.viewAnalysis('${analysis.id}')">
          <div class="flex items-center gap-4">
            ${hasImage ? `
              <img src="${imageUrl}" alt="Scan" class="analysis-image">
            ` : `
              <div class="analysis-image bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                <i class="fas fa-microscope text-white"></i>
              </div>
            `}
            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2 mb-1">
                <h4 class="font-semibold text-gray-800 text-sm truncate">${condition}</h4>
                <span class="status-pill ${statusClass}">${status}</span>
              </div>
              <p class="text-xs text-gray-500 mb-1">${formattedDate}</p>
              ${confidence ? `
                <div class="flex items-center gap-2">
                  <div class="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div class="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style="width: ${confidence}"></div>
                  </div>
                  <span class="text-xs font-medium text-gray-600">${confidence}</span>
                </div>
              ` : ''}
            </div>
            <i class="fas fa-chevron-right text-gray-300"></i>
          </div>
        </div>
      `;
    }).join('');
  }

  updateStats() {
    console.log('Updating stats with', this.analyses?.length || 0, 'analyses');

    const totalAnalyses = document.getElementById('totalAnalyses');
    const recentAnalyses = document.getElementById('recentAnalyses');
    const pendingResults = document.getElementById('pendingResults');
    const doctorConsultations = document.getElementById('doctorConsultations');

    // Total Analyses
    if (totalAnalyses) {
      const totalCount = this.analyses?.length || 0;
      totalAnalyses.textContent = totalCount;
      console.log('Total analyses:', totalCount);
    }

    // This Month
    if (recentAnalyses) {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

      const recentCount = (this.analyses || []).filter(analysis => {
        if (!analysis.createdAt) return false;
        const analysisDate = new Date(analysis.createdAt);
        return analysisDate >= startOfMonth;
      }).length;

      recentAnalyses.textContent = recentCount;
      console.log('Recent analyses (this month):', recentCount);
    }

    // Pending Results
    if (pendingResults) {
      const pendingCount = (this.analyses || []).filter(analysis => {
        return !analysis.status || analysis.status === 'pending' || analysis.status === 'reviewing';
      }).length;

      pendingResults.textContent = pendingCount;
      console.log('Pending results:', pendingCount);
    }

    // Doctor Consultations (Total Appointments)
    if (doctorConsultations) {
      const consultationsCount = this.appointments?.length || 0;
      doctorConsultations.textContent = consultationsCount;
      console.log('Total consultations:', consultationsCount);
    }
  }

  handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
      this.processFile(file);
    }
  }

  handleDragOver(event) {
    event.preventDefault();
    event.currentTarget.classList.add('dragover');
  }

  handleDrop(event) {
    event.preventDefault();
    event.currentTarget.classList.remove('dragover');

    const files = event.dataTransfer.files;
    if (files.length > 0) {
      this.processFile(files[0]);
    }
  }

  processFile(file) {
    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file.');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      alert('File size must be less than 5MB.');
      return;
    }

    this.currentImage = file;
    this.showPreview(file);
    this.showAnalyzeButton();
  }

  showPreview(file) {
    const preview = document.getElementById('preview');
    const previewImg = document.getElementById('preview-img');
    const dropzone = document.getElementById('dropzone');

    if (preview && previewImg) {
      const reader = new FileReader();
      reader.onload = (e) => {
        previewImg.src = e.target.result;
        preview.hidden = false;
        dropzone.style.display = 'none';
      };
      reader.readAsDataURL(file);
    }
  }

  showAnalyzeButton() {
    const analyzeBtn = document.getElementById('analyzeBtn');
    if (analyzeBtn) {
      analyzeBtn.style.display = 'block';
    }
  }

  async analyzeImage() {
    if (!this.currentImage) {
      alert('Please select an image first.');
      return;
    }

    const analyzeBtn = document.getElementById('analyzeBtn');
    const preview = document.getElementById('preview');
    const results = document.getElementById('results');
    const analyzingAnimation = document.getElementById('analyzingAnimation');

    // Hide button, show analyzing animation
    if (analyzeBtn) {
      analyzeBtn.style.display = 'none';
    }

    if (results) {
      results.hidden = true;
    }

    if (analyzingAnimation) {
      analyzingAnimation.hidden = false;
      analyzingAnimation.style.display = 'block';
    }

    // Show step 2 as active
    this.updateAnalyzingStep(2, 'active');

    try {
      // Step 1: Upload image to ImgBB first
      console.log('Step 1: Uploading image to ImgBB...');
      const imgbbApiKey = 'b554bb2934a02cbde6db02045cfbc3f3';
      const imgbbUrl = `https://api.imgbb.com/1/upload?key=${imgbbApiKey}`;

      const formData = new FormData();
      formData.append('image', this.currentImage);

      const imgbbResponse = await fetch(imgbbUrl, {
        method: 'POST',
        body: formData
      });

      if (!imgbbResponse.ok) {
        throw new Error('Failed to upload image to ImgBB');
      }

      const imgbbResult = await imgbbResponse.json();

      let uploadedImageUrl = null;

      if (imgbbResult.success && imgbbResult.data && imgbbResult.data.url) {
        uploadedImageUrl = imgbbResult.data.url;
        console.log('✅ Image uploaded to ImgBB:', uploadedImageUrl);

        // Update preview to show ImgBB URL
        const previewImg = document.getElementById('preview-img');
        if (previewImg) {
          previewImg.src = uploadedImageUrl;
        }
      } else {
        console.error('❌ ImgBB upload failed:', imgbbResult);
      }

      // Update to step 3
      this.updateAnalyzingStep(3, 'active');

      // Step 2: Get AI analysis
      console.log('Step 2: Getting AI analysis...');
      const analysisFormData = new FormData();
      analysisFormData.append('image', this.currentImage);

      const response = await fetch('/api/predict', {
        method: 'POST',
        body: analysisFormData
      });

      if (!response.ok) {
        throw new Error('Analysis request failed');
      }

      const result = await response.json();
      console.log('📊 Received prediction result:', result);

      // Hide analyzing animation regardless of result
      if (analyzingAnimation) {
        analyzingAnimation.hidden = true;
        analyzingAnimation.style.display = 'none';
      }

      if (result.ok) {
        console.log('✅ Prediction successful, displaying results...');
        if (result.nonSkin) {
          // Store result with nonSkin flag to prevent saving
          result.imgbbUrl = uploadedImageUrl;
          this.currentAnalysisResult = result; // Store to prevent saving attempts

          // Show error toast notification
          this.showErrorMessage('The uploaded image doesn\'t appear to contain skin. The image could be healthy skin or an object. Please ensure you upload a proper, clear image of your skin area for accurate analysis.');
          // Show detailed non-skin message
          this.showNonSkinMessage(uploadedImageUrl);
          // Do NOT save non-skin images to database
          console.log('⚠️ Non-skin image detected - not saving to database');
        } else {
          // Add ImgBB URL to the result
          result.imgbbUrl = uploadedImageUrl;
          console.log('Step 3: Presenting analysis preview with ImgBB URL:', result.imgbbUrl);
          // Store current result for detailed view (do not auto-save)
          this.currentAnalysisResult = result;

          // Show results in the main results div
          this.showAnalysisResults(result);

          // Also show detailed modal (optional - user can click "View Details" button)
          // this.viewDetailedResults();
        }
      } else {
        this.showErrorMessage('Analysis failed: ' + result.error);
        this.resetAnalysisUI();
      }
    } catch (error) {
      console.error('❌ Analysis error:', error);
      // Hide analyzing animation on error
      const analyzingAnimation = document.getElementById('analyzingAnimation');
      if (analyzingAnimation) {
        analyzingAnimation.hidden = true;
        analyzingAnimation.style.display = 'none';
      }
      this.showErrorMessage('An error occurred during analysis: ' + error.message);
      this.resetAnalysisUI();
    }
  }

  updateAnalyzingStep(stepNumber, status) {
    const step = document.getElementById(`step${stepNumber}`);
    if (!step) return;

    if (status === 'active') {
      step.classList.remove('opacity-50');
      step.classList.add('step-active');
      step.querySelector('div').innerHTML = '<div class="loading-spinner-small border-2 border-blue-600"></div>';
    } else if (status === 'completed') {
      step.classList.remove('opacity-50');
      step.classList.add('step-completed');
      step.querySelector('div').innerHTML = '<i class="fas fa-check text-white text-sm"></i>';
      step.querySelector('div').classList.remove('bg-blue-600');
      step.querySelector('div').classList.add('bg-emerald-500');
    }
  }

  resetAnalysisUI() {
    const analyzingAnimation = document.getElementById('analyzingAnimation');
    const analyzeBtn = document.getElementById('analyzeBtn');

    if (analyzingAnimation) {
      analyzingAnimation.hidden = true;
      analyzingAnimation.style.display = 'none';
    }

    if (analyzeBtn) {
      analyzeBtn.style.display = 'block';
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = 'Analyze Image with AI';
    }
  }

  showNonSkinMessage(imageUrl) {
    const results = document.getElementById('results');
    const analyzingAnimation = document.getElementById('analyzingAnimation');

    // Hide analyzing animation
    if (analyzingAnimation) {
      analyzingAnimation.hidden = true;
      analyzingAnimation.style.display = 'none';
    }

    if (results) {
      results.innerHTML = `
        <div class="bg-gradient-to-br from-orange-50 to-red-50 rounded-2xl p-8 border-2 border-red-300">
          <!-- Error Banner -->
          <div class="bg-gradient-to-r from-red-600 to-orange-600 rounded-xl p-4 mb-6 shadow-lg">
            <div class="flex items-center justify-between text-white">
              <div class="flex items-center space-x-3">
                <div class="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                  <i class="fas fa-exclamation-triangle text-2xl"></i>
                </div>
                <div>
                  <h3 class="text-xl font-bold">Invalid Image Detected</h3>
                  <p class="text-sm opacity-90">The uploaded image doesn't appear to contain skin</p>
                </div>
              </div>
            </div>
          </div>

          <div class="text-center mb-6">
            <div class="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-orange-500 to-red-600 rounded-2xl mb-4 shadow-lg animate-pulse">
              <i class="fas fa-exclamation-triangle text-white text-3xl"></i>
            </div>
            <h3 class="text-2xl font-bold text-gray-900 mb-2">Non-Skin Image Detected</h3>
            <p class="text-red-600 font-semibold mb-2">⚠️ Warning: Please upload a valid skin image for analysis</p>
            <p class="text-gray-600">The image does not appear to contain skin tissue and cannot be analyzed</p>
          </div>
          
          ${imageUrl ? `
            <div class="mb-6 bg-white rounded-xl overflow-hidden shadow-lg border-2 border-red-200">
              <div class="bg-red-50 px-4 py-2 border-b border-red-200">
                <div class="flex items-center text-red-700">
                  <i class="fas fa-image mr-2"></i>
                  <span class="font-semibold text-sm">Uploaded Image (Not Suitable for Analysis)</span>
                </div>
              </div>
              <img src="${imageUrl}" alt="Uploaded Image" class="w-full h-64 object-cover opacity-75">
            </div>
          ` : ''}
          
          <div class="bg-white rounded-xl p-6 shadow-lg">
            <div class="bg-red-50 border-l-4 border-red-500 p-4 mb-4 rounded-r-lg">
              <div class="flex items-start space-x-3">
                <div class="w-10 h-10 bg-red-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <i class="fas fa-times text-white"></i>
                </div>
                <div>
                  <h4 class="font-bold text-red-900 mb-2">Analysis Cannot Be Performed</h4>
                  <p class="text-red-700 mb-3">Our AI system detected that this image does not contain skin tissue. To ensure accurate analysis and proper medical assessment, please upload a clear, focused image of the skin area you wish to analyze.</p>
                  
                  <!-- Important Note -->
                  <div class="bg-yellow-50 border-l-4 border-yellow-500 p-3 rounded-r-lg mt-3">
                    <p class="text-sm text-yellow-900">
                      <i class="fas fa-info-circle text-yellow-600 mr-2"></i>
                      <strong>Note:</strong> The image could be healthy skin or an object. Please ensure you upload a proper, clear image of your skin area for accurate analysis.
                    </p>
                  </div>
                </div>
              </div>
            </div>
            
            <div class="border-t border-gray-200 pt-4">
              <h5 class="font-semibold text-gray-900 mb-3 flex items-center">
                <i class="fas fa-lightbulb text-yellow-500 mr-2"></i>
                Tips for best results:
              </h5>
              <ul class="space-y-2 text-sm text-gray-600">
                <li class="flex items-start">
                  <i class="fas fa-check-circle text-emerald-500 mr-2 mt-1"></i>
                  <span>Upload an image that clearly shows skin tissue</span>
                </li>
                <li class="flex items-start">
                  <i class="fas fa-check-circle text-emerald-500 mr-2 mt-1"></i>
                  <span>Use good lighting with natural or white light</span>
                </li>
                <li class="flex items-start">
                  <i class="fas fa-check-circle text-emerald-500 mr-2 mt-1"></i>
                  <span>Capture the skin area clearly and in focus</span>
                </li>
                <li class="flex items-start">
                  <i class="fas fa-check-circle text-emerald-500 mr-2 mt-1"></i>
                  <span>Ensure the lesion or area of concern is visible</span>
                </li>
                <li class="flex items-start">
                  <i class="fas fa-check-circle text-emerald-500 mr-2 mt-1"></i>
                  <span>Avoid shadows, blur, or low-quality images</span>
                </li>
              </ul>
            </div>
            
            <div class="mt-6 space-y-3">
              <button class="btn-primary w-full" onclick="patientDashboard.resetAnalysis()">
                <i class="fas fa-upload mr-2"></i>
                Upload a Valid Skin Image
              </button>
              <button class="btn-outline w-full" onclick="patientDashboard.resetAnalysis()">
                <i class="fas fa-redo mr-2"></i>
                Try Again
              </button>
            </div>
          </div>
        </div>
      `;
      results.hidden = false;
    }
  }

  async saveAnalysis(result) {
    try {
      console.log('💾 Saving analysis to Firebase...');

      // Prevent saving non-skin images
      if (result.nonSkin) {
        console.warn('⚠️ Attempted to save non-skin image - blocked');
        throw new Error('Non-skin images cannot be saved. Please upload a valid skin image for analysis.');
      }

      // Get patient details (optimized - get name in parallel)
      const [userSnapshot, patientName] = await Promise.all([
        window.firebaseDatabaseMethods.get(
          window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`)
        ),
        this.getPatientName()
      ]);

      const userData = userSnapshot.exists() ? userSnapshot.val() : {};

      // Use ImgBB URL if available, otherwise fall back to base64 preview
      const imageUrl = result.imgbbUrl || result.preview || '';

      const analysisData = {
        patientId: this.currentUser.uid,
        patientName: patientName,
        patientEmail: this.currentUser.email,
        patientDetails: {
          firstName: userData.firstName || '',
          lastName: userData.lastName || '',
          age: userData.age || '',
          gender: userData.gender || ''
        },
        imageUrl: imageUrl, // Use ImgBB URL
        originalImageUrl: result.preview || '', // Keep base64 as backup
        imgbbUrl: result.imgbbUrl || '', // Explicitly store ImgBB URL
        predictedClass: result.results[0]?.predictedClass || 'Unknown',
        confidence: result.results[0]?.confidence || 0,
        model: result.results[0]?.model || 'unknown',
        results: result.results,
        severity: result.results[0]?.severity || 'Unknown',
        description: result.results[0]?.description || '',
        recommendation: result.results[0]?.recommendation || 'Consult a dermatologist',
        status: 'pending',
        priority: this.determinePriority(result.results[0]?.predictedClass, result.results[0]?.severity),
        createdAt: new Date().toISOString(),
        timestamp: Date.now(),
        reviewed: false,
        reviewedBy: null,
        reviewedAt: null,
        notes: '',
        uploadedVia: result.imgbbUrl ? 'imgbb' : 'local' // Track upload method
      };

      // Save to Firebase (single operation)
      const analysesRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, 'analyses');
      const newAnalysisRef = window.firebaseDatabaseMethods.push(analysesRef);
      await window.firebaseDatabaseMethods.set(newAnalysisRef, analysisData);

      console.log('✅ Analysis saved to Firebase:', {
        imageUrl: analysisData.imageUrl,
        imgbbUrl: analysisData.imgbbUrl,
        predictedClass: analysisData.predictedClass
      });

      // Reload analyses in background (non-blocking)
      this.loadAnalyses().then(() => {
        this.updateStats();
      }).catch(err => {
        console.warn('Background reload failed:', err);
        // Still update stats with current data
        this.updateStats();
      });

    } catch (error) {
      console.error('❌ Error saving analysis:', error);
      throw error; // Re-throw to be handled by caller
    }
  }

  determinePriority(predictedClass, severity) {
    // Use severity from HAM10000 if available
    if (severity) {
      if (severity.includes('Very High') || severity.includes('High')) {
        return 'high';
      } else if (severity.includes('Medium')) {
        return 'medium';
      }
      return 'low';
    }

    // Fallback to class-based priority
    if (!predictedClass) return 'low';

    const highPriorityConditions = ['Melanoma', 'Basal Cell Carcinoma', 'Squamous Cell Carcinoma', 'Basal cell carcinoma'];
    const mediumPriorityConditions = ['Actinic Keratosis', 'Actinic keratoses', 'Seborrheic Keratosis'];

    if (highPriorityConditions.some(cond => predictedClass.includes(cond))) {
      return 'high';
    }
    if (mediumPriorityConditions.some(cond => predictedClass.includes(cond))) {
      return 'medium';
    }
    return 'low';
  }

  showSuccessMessage(message) {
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

  showErrorMessage(message) {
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

    // Auto-remove after 5 seconds
    setTimeout(() => {
      if (notification.parentElement) {
        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';
        notification.style.transition = 'all 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
      }
    }, 5000);
  }

  async getPatientName() {
    try {
      const userRef = window.firebaseDatabaseMethods.ref(window.firebaseDatabase, `users/${this.currentUser.uid}`);
      const snapshot = await window.firebaseDatabaseMethods.get(userRef);

      if (snapshot.exists()) {
        const userData = snapshot.val();
        return `${userData.firstName} ${userData.lastName}`;
      }
    } catch (error) {
      console.error('Error getting patient name:', error);
    }
    return 'Unknown Patient';
  }

  showAnalysisResults(result) {
    console.log('🎨 showAnalysisResults called with:', result);
    const results = document.getElementById('results');
    const analyzingAnimation = document.getElementById('analyzingAnimation');
    const previewImg = document.getElementById('preview-img');

    console.log('📋 Results div found:', !!results);

    // Hide analyzing animation
    if (analyzingAnimation) {
      analyzingAnimation.hidden = true;
      analyzingAnimation.style.display = 'none';
    }

    if (results) {
      // Get image URL - prefer ImgBB URL, then preview from backend, then current preview
      let imageUrl = result.imgbbUrl || result.preview;
      if (!imageUrl && previewImg) {
        imageUrl = previewImg.src;
      }
      if (imageUrl && !imageUrl.startsWith('http') && !imageUrl.startsWith('data:')) {
        // If it's a base64 string without prefix, add the data URL prefix
        imageUrl = `data:image/png;base64,${imageUrl}`;
      }

      const firstResult = result.results[0] || {};
      const predictedClass = firstResult.predictedClass || 'Unknown';
      // Confidence is already a percentage from backend
      const confidence = parseFloat(firstResult.confidence || 0).toFixed(1);
      const severity = firstResult.severity || 'Unknown';
      const description = firstResult.description || '';
      const recommendation = firstResult.recommendation || 'Consult a dermatologist';
      const model = firstResult.model || 'CNN';

      // Check if prediction is healthy
      const isHealthy = predictedClass.toLowerCase().includes('healthy') ||
        predictedClass.toLowerCase().includes('heathy') ||
        predictedClass.toLowerCase().includes('healthy skin');

      // Determine severity color
      let severityIconClass = 'text-gray-600';
      let severityTextClass = 'text-gray-600';
      let severityBg = 'bg-gray-50';
      if (severity.includes('Very High') || severity.includes('High')) {
        severityIconClass = 'text-red-600';
        severityTextClass = 'text-red-600';
        severityBg = 'bg-red-50';
      } else if (severity.includes('Medium')) {
        severityIconClass = 'text-orange-600';
        severityTextClass = 'text-orange-600';
        severityBg = 'bg-orange-50';
      } else {
        severityIconClass = 'text-green-600';
        severityTextClass = 'text-green-600';
        severityBg = 'bg-green-50';
      }

      results.innerHTML = `
        <div class="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 rounded-2xl p-8 border-2 border-blue-200 shadow-xl">
          <!-- Success Header -->
          <div class="text-center mb-6">
            ${isHealthy ? `
              <div class="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl mb-4 shadow-lg animate-scale-in">
                <i class="fas fa-heart text-white text-3xl"></i>
              </div>
              <h3 class="text-3xl font-bold text-gray-900 mb-2">Great News!</h3>
              <p class="text-gray-600 text-lg">No disease detected - Your skin appears healthy</p>
            ` : `
              <div class="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl mb-4 shadow-lg animate-scale-in">
                <i class="fas fa-check-circle text-white text-3xl"></i>
              </div>
              <h3 class="text-3xl font-bold text-gray-900 mb-2">Analysis Complete</h3>
              <p class="text-gray-600 text-lg">Your skin analysis results are ready</p>
            `}
          </div>
          
          ${isHealthy ? `
            <!-- Healthy Skin Message -->
            <div class="mb-6 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-6 border-2 border-green-300 shadow-lg">
              <div class="flex items-start space-x-4">
                <div class="flex-shrink-0">
                  <div class="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center">
                    <i class="fas fa-check-circle text-white text-2xl"></i>
                  </div>
                </div>
                <div class="flex-1">
                  <h4 class="text-xl font-bold text-green-900 mb-2">No Disease Detected</h4>
                  <p class="text-green-800 mb-3">The AI analysis indicates that your skin appears healthy with no signs of disease. This is great news!</p>
                  <div class="bg-white rounded-lg p-4 border border-green-200">
                    <p class="text-sm text-gray-700">
                      <i class="fas fa-info-circle text-green-600 mr-2"></i>
                      <strong>Note:</strong> Healthy skin predictions are not saved to your medical records. If you have any concerns about your skin, please consult with a dermatologist for a professional evaluation.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ` : ''}
          
          <!-- Uploaded Image Display -->
          ${imageUrl ? `
            <div class="mb-6">
              <div class="relative rounded-xl overflow-hidden shadow-2xl border-4 border-white">
                <img src="${imageUrl}" alt="Analysis Image" class="w-full h-80 object-cover" id="resultImage">
                <div class="absolute top-4 right-4 bg-black/70 text-white px-4 py-2 rounded-lg text-sm font-semibold">
                  <i class="fas fa-image mr-2"></i>
                  Analyzed Image
                </div>
              </div>
            </div>
          ` : ''}
          
          <!-- Prediction Results Card -->
          <div class="bg-white rounded-xl p-6 shadow-lg mb-6">
            <h4 class="text-xl font-bold text-gray-900 mb-4 flex items-center">
              <i class="fas fa-brain text-blue-600 mr-3"></i>
              AI Prediction Results
            </h4>
            
            <!-- Main Prediction Stats -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              <div class="${isHealthy ? 'bg-gradient-to-br from-green-50 to-emerald-50 border-2 border-green-200' : 'bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200'} rounded-xl p-5">
                <div class="flex items-center mb-3">
                  <i class="fas ${isHealthy ? 'fa-heart text-green-600' : 'fa-diagnoses text-blue-600'} mr-2 text-xl"></i>
                  <span class="text-sm font-semibold text-gray-700 uppercase tracking-wide">${isHealthy ? 'Status' : 'Condition'}</span>
                </div>
                <p class="text-2xl font-bold ${isHealthy ? 'text-green-600' : 'text-blue-600'} mt-2">${isHealthy ? 'Healthy Skin' : predictedClass}</p>
                <p class="text-xs text-gray-500 mt-1">Model: ${model}</p>
              </div>
              
              <div class="bg-gradient-to-br from-emerald-50 to-teal-50 rounded-xl p-5 border-2 border-emerald-200">
                <div class="flex items-center mb-3">
                  <i class="fas fa-chart-line text-emerald-600 mr-2 text-xl"></i>
                  <span class="text-sm font-semibold text-gray-700 uppercase tracking-wide">Confidence</span>
                </div>
                <p class="text-2xl font-bold text-emerald-600 mt-2">${confidence}%</p>
                <div class="mt-2 bg-emerald-100 rounded-full h-2">
                  <div class="bg-emerald-600 h-2 rounded-full" style="width: ${confidence}%"></div>
                </div>
              </div>
              
              <div class="${severityBg} rounded-xl p-5 border-2 ${severity.includes('High') ? 'border-red-200' : severity.includes('Medium') ? 'border-orange-200' : 'border-green-200'}">
                <div class="flex items-center mb-3">
                  <i class="fas fa-exclamation-triangle ${severityIconClass} mr-2 text-xl"></i>
                  <span class="text-sm font-semibold text-gray-700 uppercase tracking-wide">Severity</span>
                </div>
                <p class="text-2xl font-bold ${severityTextClass} mt-2">${severity}</p>
              </div>
            </div>
            
            <!-- Additional Information -->
            ${description ? `
              <div class="mb-4 p-4 bg-blue-50 rounded-xl border-l-4 border-blue-500">
                <h4 class="font-semibold text-gray-900 mb-2 flex items-center">
                  <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                  About this condition:
                </h4>
                <p class="text-gray-700">${description}</p>
              </div>
            ` : ''}
            
            ${recommendation ? `
              <div class="mb-4 p-4 bg-yellow-50 rounded-xl border-l-4 border-yellow-500">
                <h4 class="font-semibold text-gray-900 mb-2 flex items-center">
                  <i class="fas fa-user-md text-yellow-600 mr-2"></i>
                  Medical Recommendation:
                </h4>
                <p class="text-gray-700">${recommendation}</p>
              </div>
            ` : ''}
          </div>
          
          <!-- Action Buttons -->
          <div class="flex flex-col sm:flex-row gap-4">
            ${!isHealthy ? `
              <button id="savePredictionBtn" class="btn-primary flex-1 text-lg py-4 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300" onclick="patientDashboard.saveCurrentAnalysis(event)">
                <i class="fas fa-save mr-2"></i>
                Save Prediction
              </button>
              <button class="bg-gradient-to-r from-emerald-600 to-teal-600 text-white flex-1 text-lg py-4 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300 rounded-xl font-bold" onclick="patientDashboard.consultSpecialist('${predictedClass.replace(/'/g, "\\'")}')">
                <i class="fas fa-user-md mr-2"></i>
                Consult Specialist
              </button>
            ` : ''}
            <div class="flex gap-4 w-full sm:w-auto">
              <button class="${isHealthy ? 'btn-primary w-full' : 'btn-outline flex-1'} text-lg py-4 shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300" onclick="patientDashboard.resetAnalysis()">
                <i class="fas fa-redo mr-2"></i>
                Re-test
              </button>
            </div>
          </div>
            </button>
          </div>
        </div>
      `;

      // Make sure results div is visible
      results.classList.remove('hidden');
      results.hidden = false;
      results.style.display = 'block';

      // Scroll to results smoothly
      setTimeout(() => {
        results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 100);

      console.log('✅ Results displayed successfully');
    } else {
      console.error('❌ Results div not found');
    }
  }

  viewDetailedResults() {
    // Show detailed results in modal with current analysis result
    if (!this.currentAnalysisResult) {
      console.warn('No current analysis result available');
      return;
    }

    const analysisResults = document.getElementById('analysisResults');
    if (analysisResults) {
      const result = this.currentAnalysisResult;
      const firstResult = result.results[0] || {};
      const imageUrl = result.imgbbUrl || result.preview;
      const predictedClass = firstResult.predictedClass || 'Unknown';
      const confidence = parseFloat(firstResult.confidence || 0).toFixed(1);
      const severity = firstResult.severity || 'Unknown';
      const description = firstResult.description || '';
      const recommendation = firstResult.recommendation || 'Consult a dermatologist';
      const model = firstResult.model || 'Unknown';
      const warning = firstResult.warning || null;

      // Determine severity color
      let severityIconClass = 'text-gray-600';
      let severityTextClass = 'text-gray-600';
      let severityBg = 'bg-gray-50';
      if (severity.includes('Very High') || severity.includes('High')) {
        severityIconClass = 'text-red-600';
        severityTextClass = 'text-red-600';
        severityBg = 'bg-red-50';
      } else if (severity.includes('Medium')) {
        severityIconClass = 'text-orange-600';
        severityTextClass = 'text-orange-600';
        severityBg = 'bg-orange-50';
      } else {
        severityIconClass = 'text-green-600';
        severityTextClass = 'text-green-600';
        severityBg = 'bg-green-50';
      }

      analysisResults.innerHTML = `
        <div class="space-y-6">
          <div class="text-center mb-6">
            <h3 class="text-2xl font-bold text-gray-900 mb-2">Detailed Analysis Results</h3>
            <p class="text-gray-600">Complete information about your skin analysis</p>
          </div>
          
          ${imageUrl ? `
            <div class="bg-gray-100 rounded-xl overflow-hidden shadow-lg">
              <img src="${imageUrl}" alt="Analysis Image" class="w-full h-64 object-cover">
            </div>
          ` : ''}
          
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="bg-blue-50 rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-diagnoses text-blue-600 mr-2"></i>Condition
              </label>
              <p class="text-lg font-bold text-blue-600">${predictedClass}</p>
            </div>
            
            <div class="bg-emerald-50 rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-chart-line text-emerald-600 mr-2"></i>Confidence
              </label>
              <p class="text-lg font-bold text-emerald-600">${confidence}%</p>
            </div>
            
            <div class="${severityBg} rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-exclamation-triangle ${severityIconClass} mr-2"></i>Severity
              </label>
              <p class="text-lg font-bold ${severityTextClass}">${severity}</p>
            </div>
            
            <div class="bg-purple-50 rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-brain text-purple-600 mr-2"></i>Model
              </label>
              <p class="text-lg font-bold text-purple-600">${model}</p>
            </div>
            
            ${warning ? `
              <div class="bg-yellow-50 rounded-xl p-4 border-l-4 border-yellow-500">
                <label class="block text-sm font-semibold text-gray-700 mb-2">
                  <i class="fas fa-exclamation-triangle text-yellow-600 mr-2"></i>Warning
                </label>
                <p class="text-sm font-bold text-yellow-700">${warning === 'LOW_CONFIDENCE' ? 'Low Confidence' : warning === 'MODERATE_CONFIDENCE' ? 'Moderate Confidence' : warning}</p>
              </div>
            ` : ''}
          </div>
          
          ${description ? `
            <div class="bg-gray-50 rounded-xl p-4 border-l-4 border-blue-500">
              <h4 class="font-semibold text-gray-900 mb-2 flex items-center">
                <i class="fas fa-info-circle text-blue-600 mr-2"></i>
                About this condition:
              </h4>
              <p class="text-gray-700">${description}</p>
            </div>
          ` : ''}
          
          ${recommendation ? `
            <div class="bg-yellow-50 rounded-xl p-4 border-l-4 border-yellow-500">
              <h4 class="font-semibold text-gray-900 mb-2 flex items-center">
                <i class="fas fa-user-md text-yellow-600 mr-2"></i>
                Medical Recommendation:
              </h4>
              <p class="text-gray-700">${recommendation}</p>
            </div>
          ` : ''}
          
          ${result.results && result.results.length > 1 ? `
            <div class="bg-white rounded-xl p-4 border-2 border-gray-200">
              <h4 class="font-semibold text-gray-900 mb-3">
                <i class="fas fa-layer-group text-gray-600 mr-2"></i>
                All Model Predictions:
              </h4>
              <div class="space-y-2">
                ${result.results.map(r => `
                  <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span class="font-medium text-gray-700">${r.model || 'Unknown'}</span>
                    <span class="text-sm text-gray-600">${r.predictedClass || 'Unknown'} (${parseFloat(r.confidence || 0).toFixed(1)}%)</span>
                  </div>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      `;
    }

    this.showModal('analysisModal');
  }

  async saveCurrentAnalysis(event) {
    try {
      if (!this.currentAnalysisResult) {
        this.showErrorMessage('No analysis to save.');
        return;
      }

      // Prevent saving non-skin images
      if (this.currentAnalysisResult.nonSkin) {
        this.showErrorMessage('Non-skin images cannot be saved. Please upload a valid skin image for analysis.');
        return;
      }

      // Check if prediction is healthy - prevent saving healthy predictions
      const firstResult = this.currentAnalysisResult.results?.[0] || {};
      const predictedClass = firstResult.predictedClass || '';
      const isHealthy = predictedClass.toLowerCase().includes('healthy') ||
        predictedClass.toLowerCase().includes('heathy') ||
        predictedClass.toLowerCase().includes('healthy skin');

      if (isHealthy) {
        this.showErrorMessage('Healthy skin predictions cannot be saved. Only predictions with detected conditions are saved to your medical records.');
        return;
      }

      // Get the save button and disable it
      const saveBtn = event?.target?.closest('button') || document.getElementById('savePredictionBtn') || document.querySelector('button[onclick*="saveCurrentAnalysis"]');
      const originalHTML = saveBtn?.innerHTML || '<i class="fas fa-save mr-2"></i>Save Prediction';

      // Show loading state on button
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Saving...';
        saveBtn.style.opacity = '0.7';
        saveBtn.style.cursor = 'not-allowed';
      }

      // Show loading overlay
      this.showSavingLoader();

      // Save the analysis
      await this.saveAnalysis(this.currentAnalysisResult);

      // Hide loading overlay
      this.hideSavingLoader();

      // Restore button
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalHTML;
        saveBtn.style.opacity = '1';
        saveBtn.style.cursor = 'pointer';
      }

      this.showSuccessMessage('Analysis saved successfully!');

      // Reset analysis to allow new upload
      this.resetAnalysis();

    } catch (e) {
      console.error('Save analysis error:', e);

      // Hide loading overlay on error
      this.hideSavingLoader();

      // Restore button on error
      const saveBtn = document.getElementById('savePredictionBtn') || document.querySelector('button[onclick*="saveCurrentAnalysis"]');
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="fas fa-save mr-2"></i>Save Prediction';
        saveBtn.style.opacity = '1';
        saveBtn.style.cursor = 'pointer';
      }

      this.showErrorMessage('Failed to save analysis. Please try again.');
    }
  }

  showSavingLoader() {
    // Remove existing loader if any
    const existingLoader = document.getElementById('savingLoader');
    if (existingLoader) {
      existingLoader.remove();
    }

    // Create loading overlay
    const loader = document.createElement('div');
    loader.id = 'savingLoader';
    loader.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center';
    loader.innerHTML = `
      <div class="bg-white rounded-2xl p-8 shadow-2xl max-w-sm w-full mx-4">
        <div class="text-center">
          <div class="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-full mb-4">
            <i class="fas fa-spinner fa-spin text-white text-2xl"></i>
          </div>
          <h3 class="text-xl font-bold text-gray-900 mb-2">Saving Analysis</h3>
          <p class="text-gray-600">Please wait while we save your prediction...</p>
        </div>
      </div>
    `;
    document.body.appendChild(loader);
  }

  hideSavingLoader() {
    const loader = document.getElementById('savingLoader');
    if (loader) {
      loader.remove();
    }
  }

  retryAnalysis() {
    this.closeModal('analysisModal');
    this.resetAnalysis();
  }

  consultSpecialist(condition) {
    console.log('👨‍⚕️ Redirecting to specialist search');
    window.location.href = `/patient/doctors`;
  }

  resetAnalysis() {
    console.log('🔄 Resetting analysis...');

    const preview = document.getElementById('preview');
    const previewImg = document.getElementById('preview-img');
    const results = document.getElementById('results');
    const analyzingAnimation = document.getElementById('analyzingAnimation');
    const dropzone = document.getElementById('dropzone');
    const analyzeBtn = document.getElementById('analyzeBtn');
    const fileInput = document.getElementById('file-input');

    // Clear and hide results
    if (results) {
      results.innerHTML = '';
      results.classList.add('hidden');
      results.hidden = true;
      results.style.display = 'none';
    }

    // Hide analyzing animation
    if (analyzingAnimation) {
      analyzingAnimation.hidden = true;
      analyzingAnimation.style.display = 'none';
    }

    // Clear and hide preview
    if (preview) {
      preview.hidden = true;
      preview.style.display = 'none';
    }
    if (previewImg) {
      previewImg.src = '';
      previewImg.alt = '';
    }

    // Show dropzone
    if (dropzone) {
      dropzone.style.display = 'block';
    }

    // Hide and reset analyze button
    if (analyzeBtn) {
      analyzeBtn.style.display = 'none';
      analyzeBtn.disabled = false;
      analyzeBtn.textContent = 'Analyze Image with AI';
    }

    // Clear file input
    if (fileInput) {
      fileInput.value = '';
    }

    // Clear current state
    this.currentImage = null;
    this.currentAnalysisResult = null;

    console.log('✅ Analysis reset complete - ready for new upload');
  }

  viewAnalysis(analysisId) {
    const analysis = this.analyses.find(a => a.id === analysisId);
    if (!analysis) return;

    const analysisResults = document.getElementById('analysisResults');
    if (analysisResults) {
      const imageUrl = analysis.imageUrl || analysis.imgbbUrl || analysis.originalImageUrl;
      const hasImage = imageUrl && (imageUrl.startsWith('http') || imageUrl.startsWith('data:'));

      analysisResults.innerHTML = `
        <div class="space-y-6">
          <div class="text-center mb-6">
            <h3 class="text-2xl font-bold text-gray-900 mb-2">Analysis Details</h3>
            <p class="text-gray-600">Review your skin analysis results</p>
          </div>
          
          ${hasImage ? `
            <div class="bg-gray-100 rounded-xl overflow-hidden">
              <img src="${imageUrl}" alt="Analysis Image" class="w-full h-64 object-cover">
            </div>
          ` : ''}
          
          <div class="grid grid-cols-2 gap-4">
            <div class="bg-blue-50 rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-calendar mr-2 text-blue-600"></i>Date
              </label>
              <p class="text-lg font-bold text-gray-900">
                ${new Date(analysis.createdAt || analysis.timestamp).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })}
              </p>
            </div>
            
            <div class="bg-emerald-50 rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-stethoscope mr-2 text-emerald-600"></i>Status
              </label>
              <p class="text-lg font-bold text-gray-900 uppercase">${analysis.status || 'pending'}</p>
            </div>
            
            <div class="bg-purple-50 rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-diagnoses mr-2 text-purple-600"></i>Condition
              </label>
              <p class="text-lg font-bold text-purple-600">${analysis.predictedClass || 'Unknown'}</p>
            </div>
            
            <div class="bg-orange-50 rounded-xl p-4">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-chart-line mr-2 text-orange-600"></i>Confidence
              </label>
              <p class="text-lg font-bold text-orange-600">${parseFloat(analysis.confidence || 0).toFixed(1)}%</p>
            </div>
            
            ${analysis.severity ? `
              <div class="bg-red-50 rounded-xl p-4">
                <label class="block text-sm font-semibold text-gray-700 mb-2">
                  <i class="fas fa-exclamation-triangle mr-2 text-red-600"></i>Severity
                </label>
                <p class="text-lg font-bold text-red-600">${analysis.severity}</p>
              </div>
            ` : ''}
          </div>
          
          ${analysis.description ? `
            <div class="bg-gray-50 rounded-xl p-4 border-l-4 border-blue-500">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-info-circle mr-2 text-blue-600"></i>Description
              </label>
              <p class="text-gray-700">${analysis.description}</p>
            </div>
          ` : ''}
          
          ${analysis.recommendation ? `
            <div class="bg-yellow-50 rounded-xl p-4 border-l-4 border-yellow-500">
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-user-md mr-2 text-yellow-600"></i>Recommendation
              </label>
              <p class="text-gray-700">${analysis.recommendation}</p>
            </div>
          ` : ''}
          
          ${analysis.notes ? `
            <div>
              <label class="block text-sm font-semibold text-gray-700 mb-2">
                <i class="fas fa-notes-medical mr-2 text-blue-600"></i>Notes
              </label>
              <p class="text-gray-900">${analysis.notes}</p>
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
      modal.classList.add('show');
    }
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove('show');
    }
  }

  async handleLogout() {
    try {
      await window.authManager.signOut();
      window.location.href = '/';
    } catch (error) {
      console.error('Error logging out:', error);
    }
  }

  bookConsultation() {
    // Close analysis modal and redirect to appointments page
    this.closeModal('analysisModal');
    window.location.href = '/patient/appointments';
  }

  submitConsultation() {
    // This function should handle the consultation form submission
    // For now, just redirect to appointments page
    this.closeModal('consultationModal');
    window.location.href = '/patient/appointments';
  }
}

// Initialize patient dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  window.patientDashboard = new PatientDashboard();
});
