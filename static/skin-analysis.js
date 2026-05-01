// Skin Analysis with ImgBB Image Hosting
class SkinAnalysis {
    constructor() {
        this.currentUser = null;
        this.selectedFile = null;
        this.uploadedImageUrl = null;
        this.analysisResults = null;
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuth();
    }

    async checkAuth() {
        try {
            // Check if user is authenticated
            const loggedInUser = sessionStorage.getItem('patient_logged_in');
            if (!loggedInUser) {
                // Try to get current user from Firebase
                if (window.authManager && window.firebaseAuth) {
                    const currentUser = window.firebaseAuth.currentUser;
                    if (currentUser) {
                        this.currentUser = currentUser;
                    } else {
                        window.location.href = '/patient/login';
                        return;
                    }
                } else {
                    window.location.href = '/patient/login';
                    return;
                }
            } else {
                this.currentUser = { uid: loggedInUser };
            }
        } catch (error) {
            console.error('Auth check error:', error);
            // Don't redirect on error, let user try to use the feature
        }
    }

    setupEventListeners() {
        // File input change
        const fileInput = document.getElementById('file-input');
        if (fileInput) {
            fileInput.addEventListener('change', (e) => this.handleFileSelect(e));
        }

        // Dropzone events
        const dropzone = document.getElementById('dropzone');
        if (dropzone) {
            dropzone.addEventListener('click', () => fileInput?.click());
            dropzone.addEventListener('dragover', (e) => this.handleDragOver(e));
            dropzone.addEventListener('drop', (e) => this.handleDrop(e));
        }

        // Remove image button
        const removeImageBtn = document.getElementById('removeImage');
        if (removeImageBtn) {
            removeImageBtn.addEventListener('click', () => this.removeImage());
        }

        // Browse button
        const browseBtn = document.getElementById('browse');
        if (browseBtn) {
            browseBtn.addEventListener('click', () => fileInput?.click());
        }

        // Analyze button
        const analyzeBtn = document.getElementById('analyze-btn');
        if (analyzeBtn) {
            analyzeBtn.addEventListener('click', () => this.analyzeImage());
        }

        // Download report button
        const downloadBtn = document.getElementById('download-report');
        if (downloadBtn) {
            downloadBtn.addEventListener('click', () => this.downloadReport());
        }

        // Logout button
        const logoutBtn = document.getElementById('logoutBtn');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', () => this.handleLogout());
        }
    }

    handleFileSelect(event) {
        const file = event.target.files[0];
        if (file) {
            this.selectFile(file);
        }
    }

    handleDragOver(event) {
        event.preventDefault();
        const dropzone = document.getElementById('dropzone');
        if (dropzone) {
            dropzone.classList.add('border-primary-blue');
        }
    }

    handleDrop(event) {
        event.preventDefault();
        const dropzone = document.getElementById('dropzone');
        if (dropzone) {
            dropzone.classList.remove('border-primary-blue');
        }

        const files = event.dataTransfer.files;
        if (files.length > 0) {
            this.selectFile(files[0]);
        }
    }

    selectFile(file) {
        // Validate file
        const validation = window.imgbbUploader.validateImage(file);
        if (!validation.valid) {
            this.showError(validation.error);
            return;
        }

        this.selectedFile = file;
        this.uploadedImageUrl = null; // Reset uploaded URL
        
        // Show preview
        const reader = new FileReader();
        reader.onload = (e) => {
            const previewImg = document.getElementById('preview-img');
            const preview = document.getElementById('preview');
            
            if (previewImg) {
                previewImg.src = e.target.result;
                previewImg.style.display = 'block';
            }
            
            if (preview) {
                preview.classList.remove('hidden');
            }

            // Hide dropzone
            const dropzone = document.getElementById('dropzone');
            if (dropzone) {
                dropzone.classList.add('hidden');
            }
        };
        reader.readAsDataURL(file);
    }

    removeImage() {
        this.selectedFile = null;
        this.uploadedImageUrl = null;
        
        const preview = document.getElementById('preview');
        const dropzone = document.getElementById('dropzone');
        const previewImg = document.getElementById('preview-img');
        const fileInput = document.getElementById('file-input');
        
        if (preview) preview.classList.add('hidden');
        if (dropzone) dropzone.classList.remove('hidden');
        if (previewImg) previewImg.src = '';
        if (fileInput) fileInput.value = '';
    }

    async analyzeImage() {
        if (!this.selectedFile) {
            this.showError('Please select an image first');
            return;
        }

        // Show loading
        this.showLoading(true);

        try {
            // Step 1: Upload image to ImgBB
            console.log('Uploading image to ImgBB...');
            const uploadResult = await window.imgbbUploader.uploadImage(this.selectedFile);
            
            if (!uploadResult.success) {
                this.showError(uploadResult.error || 'Failed to upload image');
                this.showLoading(false);
                return;
            }

            this.uploadedImageUrl = uploadResult.url;
            console.log('Image uploaded successfully:', this.uploadedImageUrl);

            // Step 2: Save image info to Firebase
            await this.saveImageToFirebase(uploadResult);

            // Step 3: Analyze image (mock analysis for now)
            const analysisResult = this.runMockAnalysis(uploadResult.url);
            this.analysisResults = analysisResult;

            // Step 4: Save analysis results to Firebase
            await this.saveAnalysisToFirebase(analysisResult);

            // Step 5: Display results
            this.displayResults(analysisResult);
            
            this.showLoading(false);

        } catch (error) {
            console.error('Analysis error:', error);
            this.showError('An error occurred during analysis. Please try again.');
            this.showLoading(false);
        }
    }

    async saveImageToFirebase(imageData) {
        try {
            if (!this.currentUser) {
                console.log('No current user, skipping Firebase save');
                return;
            }

            const imageInfo = {
                url: imageData.url,
                thumbnailUrl: imageData.thumbnailUrl || imageData.url,
                imageId: imageData.imageId,
                uploadedAt: new Date().toISOString(),
                userId: this.currentUser.uid
            };

            // Save to Firebase Realtime Database
            if (window.firebaseDatabase && window.firebaseDatabaseMethods) {
                const imageRef = window.firebaseDatabaseMethods.ref(
                    window.firebaseDatabase, 
                    `patient_images/${this.currentUser.uid}/${Date.now()}`
                );
                await window.firebaseDatabaseMethods.set(imageRef, imageInfo);
                console.log('Image info saved to Firebase');
            }
        } catch (error) {
            console.error('Error saving image to Firebase:', error);
            // Don't throw error, analysis can still proceed
        }
    }

    runMockAnalysis(imageUrl) {
        // This would be replaced with actual ML model prediction
        const conditions = ['Melanoma', 'Basal Cell Carcinoma', 'Benign Mole', 'Skin Rash', 'Normal Skin'];
        const condition = conditions[Math.floor(Math.random() * conditions.length)];
        const confidence = (Math.random() * 30 + 70).toFixed(1); // 70-100% confidence

        return {
            condition: condition,
            confidence: confidence + '%',
            severity: condition.includes('Carcinoma') || condition === 'Melanoma' ? 'High' : 'Low',
            recommendation: this.getRecommendation(condition),
            timestamp: new Date().toISOString(),
            imageUrl: imageUrl
        };
    }

    getRecommendation(condition) {
        const recommendations = {
            'Melanoma': 'Immediate consultation with a dermatologist is highly recommended.',
            'Basal Cell Carcinoma': 'Schedule an appointment with a dermatologist for further evaluation.',
            'Benign Mole': 'Continue monitoring. Schedule regular check-ups.',
            'Skin Rash': 'Monitor the area and consult a doctor if symptoms persist.',
            'Normal Skin': 'No abnormalities detected. Continue regular skin checks.'
        };
        return recommendations[condition] || 'Please consult with a healthcare professional.';
    }

    async saveAnalysisToFirebase(analysisResult) {
        try {
            if (!this.currentUser) {
                console.log('No current user, skipping Firebase save');
                return;
            }

            const analysisData = {
                ...analysisResult,
                userId: this.currentUser.uid,
                analyzedAt: new Date().toISOString()
            };

            // Save to Firebase Realtime Database
            if (window.firebaseDatabase && window.firebaseDatabaseMethods) {
                const analysisRef = window.firebaseDatabaseMethods.ref(
                    window.firebaseDatabase, 
                    `patient_analyses/${this.currentUser.uid}/${Date.now()}`
                );
                await window.firebaseDatabaseMethods.set(analysisRef, analysisData);
                console.log('Analysis results saved to Firebase');
            }
        } catch (error) {
            console.error('Error saving analysis to Firebase:', error);
            // Don't throw error, results are still displayed
        }
    }

    displayResults(results) {
        // Update result section
        const conditionElement = document.getElementById('condition');
        const confidenceElement = document.getElementById('confidence');
        const severityElement = document.getElementById('severity');
        const recommendationElement = document.getElementById('recommendation');
        const resultSection = document.getElementById('result-section');

        if (conditionElement) conditionElement.textContent = results.condition;
        if (confidenceElement) confidenceElement.textContent = results.confidence;
        if (severityElement) severityElement.textContent = results.severity;
        if (recommendationElement) recommendationElement.textContent = results.recommendation;
        
        if (resultSection) {
            resultSection.classList.remove('hidden');
        }

        // Scroll to results
        resultSection?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    downloadReport() {
        if (!this.analysisResults) {
            this.showError('No analysis results to download');
            return;
        }

        const report = {
            analysis: this.analysisResults,
            timestamp: new Date().toISOString(),
            patientId: this.currentUser?.uid
        };

        const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `skin-analysis-report-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    showLoading(show) {
        const loadingElement = document.getElementById('loading');
        const analyzeBtn = document.getElementById('analyze-btn');
        
        if (loadingElement) {
            loadingElement.classList.toggle('show', show);
        }
        
        if (analyzeBtn) {
            analyzeBtn.disabled = show;
            analyzeBtn.textContent = show ? 'Analyzing...' : 'Analyze';
        }
    }

    showError(message) {
        // Implement error display
        alert(message);
    }

    handleLogout() {
        sessionStorage.removeItem('patient_logged_in');
        if (window.authManager) {
            window.authManager.signOut();
        }
        window.location.href = '/patient/login';
    }
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    new SkinAnalysis();
});

