// Comprehensive Skin Disease Data Dictionary
const DISEASE_DATA = {
    'Actinic keratosis': {
        name: 'Actinic Keratosis',
        description: 'A precancerous skin condition caused by long-term sun exposure',
        severity: 'Moderate',
        symptoms: [
            'Rough, scaly patches on sun-exposed skin',
            'Pink, red, or brown colored lesions',
            'Flat or slightly raised texture',
            'Size ranging from 2-6mm',
            'May feel like sandpaper when touched',
            'Common on face, ears, scalp, neck, hands, and arms'
        ],
        remedies: [
            'Topical treatments: 5-fluorouracil cream',
            'Cryotherapy (freezing with liquid nitrogen)',
            'Photodynamic therapy (PDT)',
            'Chemical peels for superficial lesions',
            'Laser therapy for resistant cases',
            'Surgical removal for suspicious lesions'
        ],
        precautions: [
            'Use broad-spectrum sunscreen (SPF 30+) daily',
            'Wear protective clothing and wide-brimmed hats',
            'Avoid peak sun hours (10 AM - 4 PM)',
            'Regular skin self-examinations',
            'Annual dermatologist check-ups',
            'Avoid tanning beds and excessive sun exposure'
        ],
        whenToSeeDoctor: 'If lesions change in appearance, become painful, or don\'t respond to treatment',
        emergency: false
    },
    'Atopic Dermatitis': {
        name: 'Atopic Dermatitis (Eczema)',
        description: 'A chronic inflammatory skin condition causing dry, itchy, and inflamed skin',
        severity: 'Moderate to Severe',
        symptoms: [
            'Intense itching, especially at night',
            'Dry, scaly, or thickened skin',
            'Red to brownish-gray patches',
            'Small, raised bumps that may leak fluid when scratched',
            'Cracked, raw, or sensitive skin from scratching',
            'Common on hands, feet, ankles, wrists, neck, upper chest, eyelids, and inside bends of elbows and knees'
        ],
        remedies: [
            'Moisturize skin regularly with fragrance-free creams',
            'Topical corticosteroids for inflammation',
            'Antihistamines to reduce itching',
            'Wet wrap therapy for severe cases',
            'Calcineurin inhibitors (tacrolimus, pimecrolimus)',
            'Phototherapy for widespread cases',
            'Systemic medications for severe, resistant cases'
        ],
        precautions: [
            'Identify and avoid triggers (stress, allergens, irritants)',
            'Use gentle, fragrance-free skin care products',
            'Keep nails short to prevent skin damage from scratching',
            'Wear soft, breathable fabrics (cotton)',
            'Maintain cool, humidified environment',
            'Avoid hot showers and harsh soaps'
        ],
        whenToSeeDoctor: 'If symptoms interfere with daily activities, cause sleep problems, or show signs of infection',
        emergency: false
    },
    'Benign keratosis': {
        name: 'Seborrheic Keratosis',
        description: 'A common, benign skin growth that appears as a waxy, stuck-on lesion',
        severity: 'Mild',
        symptoms: [
            'Waxy, stuck-on appearance',
            'Light tan to dark brown or black color',
            'Round or oval shape with well-defined borders',
            'Rough, scaly, or bumpy texture',
            'Size ranging from very small to over 1 inch',
            'Common on face, chest, shoulders, and back'
        ],
        remedies: [
            'Usually no treatment needed unless cosmetically bothersome',
            'Cryotherapy (freezing) for removal',
            'Curettage (scraping) for removal',
            'Electrocautery for removal',
            'Laser therapy for removal',
            'Shave biopsy for suspicious lesions'
        ],
        precautions: [
            'Regular skin self-examinations',
            'Annual dermatologist check-ups',
            'Monitor for changes in size, color, or texture',
            'Protect skin from excessive sun exposure',
            'Avoid picking or scratching lesions',
            'Document any changes with photos'
        ],
        whenToSeeDoctor: 'If lesions change rapidly, become painful, or show signs of bleeding',
        emergency: false
    },
    'Dermatofibroma': {
        name: 'Dermatofibroma',
        description: 'A common, benign skin growth that feels like a hard lump under the skin',
        severity: 'Mild',
        symptoms: [
            'Small, hard, raised bump',
            'Brown, pink, or purple color',
            'Firm texture when pressed',
            'May be slightly tender or itchy',
            'Size typically 3-10mm',
            'Common on legs, arms, and trunk',
            'Dimple sign: dimples inward when squeezed from the sides'
        ],
        remedies: [
            'Usually no treatment needed',
            'Surgical removal if cosmetically bothersome',
            'Cryotherapy for removal',
            'Laser therapy for removal',
            'Shave biopsy for suspicious lesions',
            'Observation for any changes'
        ],
        precautions: [
            'Regular skin self-examinations',
            'Monitor for changes in size, color, or texture',
            'Avoid trauma to the area',
            'Annual dermatologist check-ups',
            'Document any changes with photos',
            'Protect skin from excessive sun exposure'
        ],
        whenToSeeDoctor: 'If lesions change rapidly, become painful, or show signs of bleeding',
        emergency: false
    },
    'Melanocytic nevus': {
        name: 'Melanocytic Nevus (Mole)',
        description: 'A common, usually benign growth of melanocytes (pigment-producing cells)',
        severity: 'Mild to Moderate',
        symptoms: [
            'Small, dark brown spots or bumps',
            'Round or oval shape with smooth borders',
            'Uniform color (brown, black, or skin-colored)',
            'Size typically less than 6mm',
            'May be flat or raised',
            'Can appear anywhere on the body',
            'May have hair growing from them'
        ],
        remedies: [
            'Regular monitoring with ABCDE rule',
            'Surgical removal if suspicious',
            'Shave biopsy for evaluation',
            'Excisional biopsy for complete removal',
            'Dermoscopy for detailed examination',
            'Regular dermatologist follow-ups'
        ],
        precautions: [
            'Monthly self-examinations using ABCDE rule',
            'Annual dermatologist check-ups',
            'Use broad-spectrum sunscreen daily',
            'Avoid tanning beds',
            'Wear protective clothing in sun',
            'Document changes with photos',
            'Know your family history of melanoma'
        ],
        whenToSeeDoctor: 'If moles show asymmetry, irregular borders, color changes, diameter increase, or evolution (ABCDE rule)',
        emergency: false
    },
    'Melanoma': {
        name: 'Melanoma',
        description: 'A serious form of skin cancer that can spread to other parts of the body',
        severity: 'Severe',
        symptoms: [
            'Asymmetrical shape (one half different from the other)',
            'Irregular, notched, or blurred borders',
            'Color variations (brown, black, red, white, blue)',
            'Diameter larger than 6mm (size of a pencil eraser)',
            'Evolution or change in size, shape, or color over time',
            'May itch, bleed, or become painful',
            'New mole appearing after age 30'
        ],
        remedies: [
            'Immediate surgical excision (wide local excision)',
            'Sentinel lymph node biopsy for staging',
            'Immunotherapy for advanced cases',
            'Targeted therapy for specific mutations',
            'Chemotherapy for metastatic disease',
            'Radiation therapy for certain cases',
            'Clinical trials for advanced melanoma'
        ],
        precautions: [
            'Immediate dermatologist consultation',
            'Regular skin self-examinations',
            'Annual full-body skin exams by dermatologist',
            'Use broad-spectrum sunscreen (SPF 30+) daily',
            'Avoid peak sun hours and tanning beds',
            'Wear protective clothing and hats',
            'Know family history and genetic risk factors'
        ],
        whenToSeeDoctor: 'Immediately if any ABCDE warning signs are present',
        emergency: true
    },
    'Squamous cell carcinoma': {
        name: 'Squamous Cell Carcinoma',
        description: 'A common form of skin cancer that can grow and spread if not treated',
        severity: 'Moderate to Severe',
        symptoms: [
            'Firm, red nodule on sun-exposed skin',
            'Flat lesion with scaly, crusted surface',
            'New sore or raised area on an old scar or ulcer',
            'Rough, scaly patch on lip that may evolve to open sore',
            'Red, raised patch or wart-like sore in anal or genital area',
            'May be tender to touch or bleed easily',
            'Common on face, ears, neck, lips, and backs of hands'
        ],
        remedies: [
            'Surgical excision (most common treatment)',
            'Mohs micrographic surgery for high-risk areas',
            'Curettage and electrodesiccation',
            'Cryotherapy for superficial lesions',
            'Radiation therapy for inoperable cases',
            'Topical medications (5-fluorouracil, imiquimod)',
            'Photodynamic therapy for superficial lesions'
        ],
        precautions: [
            'Immediate dermatologist consultation',
            'Regular skin self-examinations',
            'Annual full-body skin exams',
            'Use broad-spectrum sunscreen (SPF 30+) daily',
            'Wear protective clothing and wide-brimmed hats',
            'Avoid peak sun hours and tanning beds',
            'Monitor for recurrence after treatment'
        ],
        whenToSeeDoctor: 'Immediately if suspicious lesions are present',
        emergency: true
    },
    'Tinea Ringworm Candidiasis': {
        name: 'Fungal Skin Infection',
        description: 'A common fungal infection affecting the skin, hair, or nails',
        severity: 'Mild to Moderate',
        symptoms: [
            'Red, scaly, circular rash with raised edges',
            'Itching and burning sensation',
            'Clear center with red, scaly border (ringworm)',
            'Moist, red areas in skin folds (candidiasis)',
            'White, thick, crumbly nails (nail fungus)',
            'Hair loss in affected areas (scalp ringworm)',
            'Small, pus-filled bumps around hair follicles'
        ],
        remedies: [
            'Topical antifungal creams (clotrimazole, miconazole)',
            'Oral antifungal medications for severe cases',
            'Antifungal shampoos for scalp infections',
            'Keep affected areas clean and dry',
            'Wear breathable, loose-fitting clothing',
            'Change socks and underwear daily',
            'Use antifungal powders in shoes'
        ],
        precautions: [
            'Keep skin clean and dry',
            'Don\'t share personal items (towels, clothing)',
            'Wear flip-flops in public showers and pools',
            'Change wet clothing promptly',
            'Use antifungal powders in shoes',
            'Wash hands frequently',
            'Avoid tight-fitting clothing'
        ],
        whenToSeeDoctor: 'If symptoms persist after 2 weeks of treatment or worsen',
        emergency: false
    },
    'Vascular lesion': {
        name: 'Vascular Lesion',
        description: 'Abnormal growth or malformation of blood vessels in the skin',
        severity: 'Mild to Moderate',
        symptoms: [
            'Red, pink, or purple colored spots or patches',
            'Flat or raised appearance',
            'May be present at birth or develop later',
            'Can be small dots or large patches',
            'May blanch (turn white) when pressed',
            'Common on face, neck, chest, and back',
            'May grow or change over time'
        ],
        remedies: [
            'Laser therapy (most common treatment)',
            'Pulsed dye laser for red lesions',
            'Intense pulsed light (IPL) therapy',
            'Sclerotherapy for certain types',
            'Surgical removal for large lesions',
            'Observation for stable, small lesions',
            'Cosmetic camouflage for visible areas'
        ],
        precautions: [
            'Regular dermatologist monitoring',
            'Protect from trauma and injury',
            'Use broad-spectrum sunscreen daily',
            'Avoid excessive sun exposure',
            'Monitor for changes in size or color',
            'Document with photos for tracking',
            'Consider treatment if cosmetically bothersome'
        ],
        whenToSeeDoctor: 'If lesions change rapidly, become painful, or are cosmetically concerning',
        emergency: false
    }
};

// Helper function to get disease data
function getDiseaseData(diseaseName) {
    return DISEASE_DATA[diseaseName] || null;
}

// Helper function to format severity with appropriate styling
function getSeverityClass(severity) {
    switch(severity) {
        case 'Mild': return 'severity-mild';
        case 'Moderate': return 'severity-moderate';
        case 'Severe': return 'severity-severe';
        default: return 'severity-mild';
    }
}

// Helper function to get emergency status
function isEmergency(diseaseName) {
    const data = getDiseaseData(diseaseName);
    return data ? data.emergency : false;
}
