class DiseaseDictionary {
    constructor() {
        this.diseases = [];
        this.filteredDiseases = [];
        this.init();
    }

    async init() {
        try {
            await this.loadData();
            this.setupAlphabetNav();
            this.renderFiltered();
            this.setupEventListeners();
            document.getElementById('loadingState').classList.add('hidden');
        } catch (error) {
            console.error('Initialization error:', error);
            document.getElementById('loadingState').innerHTML = `
                <div class="text-center text-red-500">
                    <i class="fas fa-exclamation-circle text-4xl mb-4"></i>
                    <p class="text-xl font-bold">Failed to load dictionary data</p>
                    <p>Please try refreshing the page.</p>
                </div>
            `;
        }
    }

    async loadData() {
        const response = await fetch('/static/data/skin_diseases.json');
        if (!response.ok) throw new Error('Data fetch failed');
        this.diseases = await response.json();
        this.filteredDiseases = [...this.diseases];
    }

    setupAlphabetNav() {
        const nav = document.getElementById('alphabetNav');
        const template = document.getElementById('alphabetTemplate');
        const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

        letters.forEach(letter => {
            const clone = template.content.cloneNode(true);
            const link = clone.querySelector('.alphabet-link');
            link.textContent = letter;
            link.href = `#group-${letter}`;
            
            // Check if we have diseases starting with this letter
            const hasDiseases = this.diseases.some(d => d.letter === letter);
            if (!hasDiseases) {
                link.classList.add('opacity-30', 'pointer-events-none');
            }

            link.addEventListener('click', (e) => {
                e.preventDefault();
                const target = document.getElementById(`group-${letter}`);
                if (target) {
                    const offset = 120;
                    const bodyRect = document.body.getBoundingClientRect().top;
                    const elementRect = target.getBoundingClientRect().top;
                    const elementPosition = elementRect - bodyRect;
                    const offsetPosition = elementPosition - offset;

                    window.scrollTo({
                        top: offsetPosition,
                        behavior: 'smooth'
                    });

                    // Update active state
                    document.querySelectorAll('.alphabet-link').forEach(l => l.classList.remove('active'));
                    link.classList.add('active');
                }
            });

            nav.appendChild(clone);
        });
    }

    renderFiltered() {
        const container = document.getElementById('diseaseGroups');
        const noResults = document.getElementById('noResults');
        container.innerHTML = '';

        if (this.filteredDiseases.length === 0) {
            noResults.classList.remove('hidden');
            return;
        }
        noResults.classList.add('hidden');

        // Group by letter
        const groups = this.filteredDiseases.reduce((acc, disease) => {
            if (!acc[disease.letter]) acc[disease.letter] = [];
            acc[disease.letter].push(disease);
            return acc;
        }, {});

        Object.keys(groups).sort().forEach(letter => {
            const groupDiv = document.createElement('div');
            groupDiv.id = `group-${letter}`;
            groupDiv.className = 'animate-slide-up';
            
            groupDiv.innerHTML = `
                <div class="flex items-center space-x-6 mb-8">
                    <div class="w-16 h-16 bg-white shadow-md border border-slate-100 rounded-2xl flex items-center justify-center text-3xl font-black text-blue-600">
                        ${letter}
                    </div>
                    <div class="h-px flex-1 bg-gradient-to-r from-slate-200 to-transparent"></div>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    ${groups[letter].map((disease, idx) => `
                        <div class="disease-card bg-white rounded-[2rem] p-8 border border-slate-100 shadow-sm cursor-pointer" 
                             onclick="diseaseDictionary.openDetail('${disease.name.replace(/'/g, "\\'")}')"
                             style="animation-delay: ${idx * 0.1}s">
                            <h3 class="text-xl font-bold text-slate-900 mb-3">${disease.name}</h3>
                            <p class="text-slate-500 line-clamp-2 leading-relaxed mb-6">${disease.description}</p>
                            <div class="flex items-center text-blue-600 font-bold text-sm tracking-wide group">
                                <span>VIEW DETAILS</span>
                                <i class="fas fa-arrow-right ml-2 transition-transform group-hover:translate-x-1"></i>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
            container.appendChild(groupDiv);
        });
    }

    setupEventListeners() {
        const searchInput = document.getElementById('diseaseSearch');
        searchInput.addEventListener('input', (e) => {
            const term = e.target.value.toLowerCase();
            this.filteredDiseases = this.diseases.filter(d => 
                d.name.toLowerCase().includes(term) || 
                d.description.toLowerCase().includes(term) ||
                d.symptoms.some(s => s.toLowerCase().includes(term)) ||
                d.remedies.some(r => r.toLowerCase().includes(term))
            );
            this.renderFiltered();
        });

        // Modal close
        document.getElementById('closeModal').addEventListener('click', () => this.closeDetail());
        document.getElementById('modalOverlay').addEventListener('click', () => this.closeDetail());
        
        // Escape key for modal
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.closeDetail();
        });
    }

    openDetail(name) {
        const disease = this.diseases.find(d => d.name === name);
        if (!disease) return;

        document.getElementById('modalLetter').textContent = disease.letter;
        document.getElementById('modalName').textContent = disease.name;
        document.getElementById('modalDescription').textContent = disease.description;
        
        const symptomsList = document.getElementById('modalSymptoms');
        symptomsList.innerHTML = disease.symptoms.map(s => `
            <li class="flex items-start space-x-3 text-slate-600">
                <div class="w-2 h-2 bg-blue-400 rounded-full mt-2.5 flex-shrink-0"></div>
                <span>${s}</span>
            </li>
        `).join('');

        const remediesList = document.getElementById('modalRemedies');
        remediesList.innerHTML = disease.remedies.map(r => `
            <li class="flex items-start space-x-3 text-blue-700">
                <i class="fas fa-check-circle mt-1 flex-shrink-0"></i>
                <span class="font-medium">${r}</span>
            </li>
        `).join('');

        const precautionsList = document.getElementById('modalPrecautions');
        precautionsList.innerHTML = disease.precautions.map(p => `
            <li class="flex items-start space-x-3 text-emerald-700">
                <i class="fas fa-shield-alt mt-1 flex-shrink-0"></i>
                <span class="font-medium">${p}</span>
            </li>
        `).join('');

        const modal = document.getElementById('diseaseModal');
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden'; // Prevent scroll
    }

    closeDetail() {
        document.getElementById('diseaseModal').classList.add('hidden');
        document.body.style.overflow = 'auto';
    }
}

// Initialize
const diseaseDictionary = new DiseaseDictionary();
