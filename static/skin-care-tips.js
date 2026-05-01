// static/skin-care-tips.js
document.addEventListener('DOMContentLoaded', () => {
    const skinCareTips = {
        init: function() {
            this.setupEventListeners();
            this.loadUserData();
        },

        setupEventListeners: function() {
            // Logout button
            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn) {
                logoutBtn.addEventListener('click', () => {
                    console.log('Patient Logout clicked');
                    // Example: firebase.auth().signOut();
                    window.location.href = '/patient/login';
                });
            }

            // Search functionality
            const searchBtn = document.getElementById('searchBtn');
            if (searchBtn) {
                searchBtn.addEventListener('click', () => this.searchTips());
            }

            const searchInput = document.getElementById('searchTips');
            if (searchInput) {
                searchInput.addEventListener('keypress', (e) => {
                    if (e.key === 'Enter') {
                        this.searchTips();
                    }
                });
            }

            // Category filter
            const categoryFilter = document.getElementById('categoryFilter');
            if (categoryFilter) {
                categoryFilter.addEventListener('change', () => this.filterTips());
            }

            // Product buttons
            document.addEventListener('click', (e) => {
                if (e.target.closest('.product-card button')) {
                    this.handleProductClick(e.target.closest('.product-card'));
                }
            });

            // Quiz button
            const quizBtn = document.querySelector('.card-modern button');
            if (quizBtn && quizBtn.textContent.includes('Take Quiz')) {
                quizBtn.addEventListener('click', () => this.startSkinTypeQuiz());
            }

            // Expert advice buttons
            const expertButtons = document.querySelectorAll('.card-modern button');
            expertButtons.forEach(button => {
                if (button.textContent.includes('Video Consultation')) {
                    button.addEventListener('click', () => this.openVideoConsultation());
                } else if (button.textContent.includes('Chat with Expert')) {
                    button.addEventListener('click', () => this.openExpertChat());
                } else if (button.textContent.includes('Book Appointment')) {
                    button.addEventListener('click', () => this.bookAppointment());
                }
            });
        },

        loadUserData: function() {
            console.log('Loading user data...');
            // Simulate fetching data
            setTimeout(() => {
                document.getElementById('patientName').textContent = 'Patient';
                document.getElementById('userEmail').textContent = 'patient@example.com';
                document.getElementById('userAvatar').textContent = 'P';
            }, 1000);
        },

        searchTips: function() {
            const searchQuery = document.getElementById('searchTips').value.toLowerCase();
            const categoryFilter = document.getElementById('categoryFilter').value;
            
            console.log(`Searching for: "${searchQuery}" in category: "${categoryFilter}"`);
            
            // Simulate search
            this.showSearchResults(searchQuery, categoryFilter);
        },

        filterTips: function() {
            const categoryFilter = document.getElementById('categoryFilter').value;
            console.log(`Filtering by category: ${categoryFilter}`);
            
            // Simulate filtering
            this.showFilteredTips(categoryFilter);
        },

        showSearchResults: function(query, category) {
            // Simulate search results
            const results = this.getMockSearchResults(query, category);
            
            // Update the tips content
            this.updateTipsContent(results);
            
            // Show search status
            this.showSearchStatus(`Found ${results.length} tips for "${query}"`);
        },

        showFilteredTips: function(category) {
            // Simulate filtered results
            const results = this.getMockFilteredResults(category);
            
            // Update the tips content
            this.updateTipsContent(results);
            
            // Show filter status
            const categoryName = category ? category.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase()) : 'All Categories';
            this.showSearchStatus(`Showing tips for: ${categoryName}`);
        },

        getMockSearchResults: function(query, category) {
            // Mock data based on search query and category
            const allTips = [
                {
                    id: 1,
                    title: 'Gentle Cleansing',
                    content: 'Use a mild, pH-balanced cleanser twice daily. Avoid harsh scrubs that can damage your skin barrier.',
                    category: 'daily-routine',
                    tags: ['Morning', 'Evening']
                },
                {
                    id: 2,
                    title: 'Moisturize Regularly',
                    content: 'Apply moisturizer while skin is still damp to lock in hydration. Choose products suitable for your skin type.',
                    category: 'daily-routine',
                    tags: ['Hydration', 'Barrier Protection']
                },
                {
                    id: 3,
                    title: 'Sun Protection',
                    content: 'Apply broad-spectrum SPF 30+ sunscreen daily, even on cloudy days. Reapply every 2 hours when outdoors.',
                    category: 'daily-routine',
                    tags: ['SPF 30+', 'Daily Use']
                },
                {
                    id: 4,
                    title: 'Hydrating Serum',
                    content: 'Use a hyaluronic acid serum for extra hydration, especially in dry climates or during winter months.',
                    category: 'products',
                    tags: ['Hydration', 'Serum']
                },
                {
                    id: 5,
                    title: 'Stay Hydrated',
                    content: 'Drink plenty of water throughout the day to keep your skin hydrated from the inside out.',
                    category: 'lifestyle',
                    tags: ['Hydration', 'Water']
                }
            ];

            let filteredTips = allTips;

            // Filter by category
            if (category) {
                filteredTips = filteredTips.filter(tip => tip.category === category);
            }

            // Filter by search query
            if (query) {
                filteredTips = filteredTips.filter(tip => 
                    tip.title.toLowerCase().includes(query) || 
                    tip.content.toLowerCase().includes(query) ||
                    tip.tags.some(tag => tag.toLowerCase().includes(query))
                );
            }

            return filteredTips;
        },

        getMockFilteredResults: function(category) {
            return this.getMockSearchResults('', category);
        },

        updateTipsContent: function(tips) {
            // This would update the actual content on the page
            // For now, just log the results
            console.log('Updated tips content:', tips);
        },

        showSearchStatus: function(message) {
            // Create status notification
            const status = document.createElement('div');
            status.className = 'fixed top-4 right-4 bg-blue-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-slide-up';
            status.innerHTML = `
                <div class="flex items-center">
                    <i class="fas fa-info-circle mr-3"></i>
                    <span>${message}</span>
                </div>
            `;
            document.body.appendChild(status);

            // Remove after 3 seconds
            setTimeout(() => {
                status.remove();
            }, 3000);
        },

        handleProductClick: function(productCard) {
            const productName = productCard.querySelector('h3').textContent;
            console.log(`Product clicked: ${productName}`);
            
            // Simulate product search
            this.showProductSearch(productName);
        },

        showProductSearch: function(productName) {
            // Create product search notification
            const notification = document.createElement('div');
            notification.className = 'fixed top-4 right-4 bg-emerald-500 text-white px-6 py-3 rounded-xl shadow-lg z-50 animate-slide-up';
            notification.innerHTML = `
                <div class="flex items-center">
                    <i class="fas fa-shopping-cart mr-3"></i>
                    <span>Searching for "${productName}"...</span>
                </div>
            `;
            document.body.appendChild(notification);

            // Remove after 3 seconds
            setTimeout(() => {
                notification.remove();
            }, 3000);
        },

        startSkinTypeQuiz: function() {
            console.log('Starting skin type quiz...');
            
            // Create quiz modal
            const quizModal = document.createElement('div');
            quizModal.className = 'fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4';
            quizModal.innerHTML = `
                <div class="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                    <div class="flex items-center justify-between p-6 border-b border-gray-200">
                        <h3 class="text-xl font-bold text-gray-900">Skin Type Quiz</h3>
                        <button id="closeQuizModal" class="w-8 h-8 bg-gray-100 hover:bg-gray-200 rounded-full flex items-center justify-center transition-colors duration-200">
                            <i class="fas fa-times text-gray-600"></i>
                        </button>
                    </div>
                    <div class="p-6">
                        <div id="quizContent">
                            <div class="text-center py-8">
                                <div class="w-20 h-20 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                                    <i class="fas fa-question-circle text-white text-2xl"></i>
                                </div>
                                <h4 class="text-xl font-bold text-gray-900 mb-4">Let's find your skin type!</h4>
                                <p class="text-gray-600 mb-6">Answer a few questions to get personalized skin care recommendations.</p>
                                <button id="startQuizBtn" class="btn-primary">
                                    <i class="fas fa-play mr-2"></i>
                                    Start Quiz
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
            
            document.body.appendChild(quizModal);

            // Add event listeners
            const closeBtn = document.getElementById('closeQuizModal');
            const startBtn = document.getElementById('startQuizBtn');
            
            closeBtn.addEventListener('click', () => quizModal.remove());
            startBtn.addEventListener('click', () => this.runQuiz(quizModal));
        },

        runQuiz: function(modal) {
            const quizContent = document.getElementById('quizContent');
            quizContent.innerHTML = `
                <div class="text-center py-8">
                    <div class="w-16 h-16 bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg">
                        <i class="fas fa-check-circle text-white text-xl"></i>
                    </div>
                    <h4 class="text-xl font-bold text-gray-900 mb-4">Quiz Complete!</h4>
                    <p class="text-gray-600 mb-6">Based on your answers, we recommend a gentle, hydrating routine for normal to dry skin.</p>
                    <div class="space-y-4">
                        <button class="btn-primary w-full">
                            <i class="fas fa-list mr-2"></i>
                            View Recommended Routine
                        </button>
                        <button class="btn-outline w-full" onclick="this.closest('.fixed').remove()">
                            Close
                        </button>
                    </div>
                </div>
            `;
        },

        openVideoConsultation: function() {
            console.log('Opening video consultation...');
            alert('Video consultation feature would open here');
        },

        openExpertChat: function() {
            console.log('Opening expert chat...');
            alert('Expert chat feature would open here');
        },

        bookAppointment: function() {
            console.log('Booking appointment...');
            window.location.href = '/patient/doctors';
        }
    };

    skinCareTips.init();
});
