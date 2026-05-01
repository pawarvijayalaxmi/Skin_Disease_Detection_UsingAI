import os
import io
import base64
from flask import Flask, render_template, request, jsonify, redirect, url_for, session
from flask_mail import Mail, Message
from werkzeug.utils import secure_filename
from PIL import Image
import firebase_admin
from firebase_admin import credentials, auth, db
import json

# New CNN model utilities
from tensorflow import keras
import numpy as np
from matplotlib import cm
from skin_disease_project import compute_gradcam, IMG_WIDTH, IMG_HEIGHT, MODEL_PATH

# Import skin detection
try:
    from skin_disease_detector import SkinDiseaseDetector
    skin_detector = SkinDiseaseDetector()
    SKIN_DETECTION_AVAILABLE = True
    print("[INFO] Skin detection module loaded successfully")
except Exception as e:
    print(f"[WARN] Skin detection module not available: {e}")
    SKIN_DETECTION_AVAILABLE = False
    skin_detector = None


def pil_image_to_base64(img, fmt='PNG'):
    buffer = io.BytesIO()
    img.save(buffer, format=fmt)
    buffer.seek(0)
    return base64.b64encode(buffer.read()).decode('utf-8')

def create_app():
    app = Flask(__name__, static_folder='static', template_folder='templates')
    app.secret_key = 'your-secret-key-here'  # Change this in production

    # Mail configuration (Gmail SMTP)
    # IMPORTANT: Need to use an "App Password" for Gmail
    app.config['MAIL_SERVER'] = 'smtp.gmail.com'
    app.config['MAIL_PORT'] = 587
    app.config['MAIL_USE_TLS'] = True
    app.config['MAIL_USERNAME'] = 'your-email@gmail.com' # CHANGE THIS
    app.config['MAIL_PASSWORD'] = 'your-app-password'   # CHANGE THIS
    app.config['MAIL_DEFAULT_SENDER'] = 'your-email@gmail.com'
    
    mail = Mail(app)

    # Initialize Firebase Admin SDK
    try:
        cred = credentials.Certificate('serviceAccountKey.json')
        firebase_admin.initialize_app(cred, {
            'databaseURL': 'https://skin-disease-f3858-default-rtdb.firebaseio.com'
        })
        print("Firebase Admin SDK initialized successfully")
    except Exception as e:
        print(f"Firebase initialization error: {e}")
        print("Continuing without Firebase for development")

    # Disease class names - MUST match the order used during model training
    # Based on your balanced_dataset folder structure, you likely have 2 classes:
    # Option 1: If model was trained with 2 classes from balanced_dataset
    # Load actual class names from dataset folder
    DATASET_DIR = r"balanced_dataset"
    DISEASE_CLASSES = sorted([d for d in os.listdir(DATASET_DIR) if os.path.isdir(os.path.join(DATASET_DIR, d))])

    print("[INFO] Loaded class names:", DISEASE_CLASSES)
    
    # Option 2: If model was trained with 9 classes (uncomment if needed):
    # DISEASE_CLASSES = [
    #     'Actinic keratosis',
    #     'Atopic Dermatitis', 
    #     'Benign keratosis',
    #     'Dermatofibroma',
    #     'Melanocytic nevus',
    #     'Melanoma',
    #     'Squamous cell carcinoma',
    #     'Tinea Ringworm Candidiasis',
    #     'Vascular lesion'
    # ]
    
    print(f"[INFO] Using {len(DISEASE_CLASSES)} disease classes: {DISEASE_CLASSES}")
    
    # Load CNN model
    cnn_model = None
    models_ok = False
    try:
        cnn_model = keras.models.load_model(
            MODEL_PATH,
            compile=False
        )
        cnn_model.compile(
            optimizer="adam",
            loss="categorical_crossentropy",
            metrics=["accuracy"]
        )
        models_ok = True
        print(f"[INFO] CNN model loaded successfully from: {MODEL_PATH}")
        print(f"[INFO] Model output classes: {cnn_model.output_shape[-1]}")
    except Exception as e:
        print(f"[ERROR] Unable to load CNN model: {e}")
    os.makedirs(os.path.join(os.getcwd(), 'tmp_uploads'), exist_ok=True)

    def preprocess_for_cnn(pil_image):
        image_resized = pil_image.resize((IMG_WIDTH, IMG_HEIGHT))
        img_array = np.asarray(image_resized).astype('float32') / 255.0
        img_array = np.expand_dims(img_array, axis=0)
        return img_array

    def make_gradcam_overlay(pil_image, model, class_index):
        try:
            img_array = np.expand_dims(np.asarray(pil_image.resize((IMG_WIDTH, IMG_HEIGHT))).astype('float32') / 255.0, axis=0)
            heatmap = compute_gradcam(model, img_array, class_index)
            if heatmap is None:
                return None
            heatmap_img = Image.fromarray((heatmap * 255).astype(np.uint8)).resize(pil_image.size)
            heatmap_np = np.asarray(heatmap_img) / 255.0
            colored = cm.get_cmap('jet')(heatmap_np)[..., :3]
            colored_img = Image.fromarray((colored * 255).astype(np.uint8)).convert('RGBA')
            base_img = pil_image.convert('RGBA')
            overlay = Image.blend(base_img, colored_img, 0.4)
            return overlay.convert('RGB')
        except Exception as e:
            print(f"[WARN] Grad-CAM generation failed: {e}")
            return None
    # Welcome page with role selection
    @app.route('/')
    def index():
        return render_template('welcome_new.html')

    # Test styling page
    @app.route('/test-styling')
    def test_styling():
        return render_template('test_styling.html')

    # Doctor routes
    @app.route('/doctor/login')
    def doctor_login():
        return render_template('doctor_login.html')

    @app.route('/doctor/signup')
    def doctor_signup():
        return render_template('doctor_signup.html')

    @app.route('/doctor/dashboard')
    def doctor_dashboard():
        return render_template('doctor_dashboard.html')

    # Patient routes
    @app.route('/patient/login')
    def patient_login():
        return render_template('patient_login.html')

    @app.route('/patient/signup')
    def patient_signup():
        return render_template('patient_signup.html')

    @app.route('/patient/dashboard')
    def patient_dashboard():
        return render_template('patient_dashboard.html')

    # Test route for Firebase
    @app.route('/test-firebase')
    def test_firebase():
        return render_template('test_firebase.html')

    # Additional pages
    @app.route('/skin-analysis')
    def skin_analysis():
        return render_template('skin_analysis.html')
    
    @app.route('/skin-care-tips')
    def skin_care_tips():
        return render_template('skin_care_tips.html')
    
    @app.route('/wellness-tips')
    def wellness_tips():
        return render_template('wellness_tips.html')
    
    @app.route('/patient/forum')
    def patient_forum():
        return render_template('patient_forum.html')
    
    @app.route('/patient/reminders')
    def patient_reminders():
        return render_template('patient_reminders.html')
    
    @app.route('/patient/disease-dictionary')
    def disease_dictionary():
        return render_template('patient_disease_dictionary.html')
    
    @app.route('/patient/questionnaire')
    def patient_questionnaire():
        return render_template('patient_questionnaire.html')
    
    @app.route('/patient/appointments')
    def patient_appointments():
        return render_template('patient_appointments.html')
    
    @app.route('/patient/doctors')
    def patient_doctors():
        return render_template('patient_doctors.html')
    
    @app.route('/patient/profile')
    def patient_profile():
        return render_template('patient_profile.html')
    
    @app.route('/patient/analyses')
    def patient_analyses():
        return render_template('patient_analyses.html')
    
    @app.route('/doctor/patients')
    def doctor_patients():
        return render_template('doctor_patients.html')
    
    @app.route('/doctor/analyses')
    def doctor_analyses():
        return render_template('doctor_analyses.html')
    
    @app.route('/doctor/appointments')
    def doctor_appointments():
        return render_template('doctor_appointments.html')
    
    @app.route('/doctor/profile')
    def doctor_profile():
        return render_template('doctor_profile.html')
    
    @app.route('/doctor/analytics')
    def doctor_analytics():
        return render_template('doctor_analytics.html')
    
    @app.route('/doctor/reports')
    def doctor_reports():
        return render_template('doctor_reports.html')

    # Legacy routes for backward compatibility
    @app.route('/predict')
    def predict_page():
        return render_template('predict.html')

    @app.route('/health')
    def health():
        return jsonify({'ok': True, 'modelsLoaded': models_ok})

    @app.route('/api/predict', methods=['POST'])
    def predict_api():
        if 'image' not in request.files:
            return jsonify({
                'ok': False,
                'error': 'No file part in the request.'
            }), 400

        file = request.files['image']
        if file.filename == '':
            return jsonify({'ok': False, 'error': 'No selected file.'}), 400

        filename = secure_filename(file.filename)
        print(f'Incoming prediction request: {filename}')
        try:
            image = Image.open(file.stream).convert('RGB')
            print(f'Original image size: {image.size}')
        except Exception:
            print('[ERROR] Invalid image file')
            return jsonify({'ok': False, 'error': 'Invalid image file.'}), 400

        tmp_dir = os.path.join(os.getcwd(), 'tmp_uploads')
        os.makedirs(tmp_dir, exist_ok=True)
        tmp_path = os.path.join(tmp_dir, filename)
        try:
            image.save(tmp_path)
            print(f'Saved uploaded image to: {tmp_path}')
        except Exception:
            print('[ERROR] Failed to save upload')
            return jsonify({'ok': False, 'error': 'Failed to save upload.'}), 500

        # Non-skin detection - check if image contains skin before prediction
        is_skin_image = True
        skin_validation_message = None
        if SKIN_DETECTION_AVAILABLE and skin_detector:
            try:
                print('[INFO] Running skin validation...')
                is_skin_image = skin_detector.is_skin_image(tmp_path)
                if not is_skin_image:
                    print('[WARN] Non-skin image detected - skipping prediction')
                    skin_validation_message = 'The uploaded image does not appear to contain skin tissue. The image could be healthy skin or an object. Please ensure you upload a proper, clear image of your skin area for accurate analysis.'
                    # Clean up temp file
                    try:
                        os.remove(tmp_path)
                    except Exception:
                        pass
                    # Return preview for display
                    try:
                        preview = image.copy()
                        preview.thumbnail((460, 460), Image.Resampling.LANCZOS)
                        preview_b64 = pil_image_to_base64(preview)
                    except Exception:
                        preview_b64 = None
                    
                    return jsonify({
                        'ok': True,
                        'nonSkin': True,
                        'message': skin_validation_message,
                        'preview': preview_b64,
                        'results': []
                    })
                else:
                    print('[INFO] Skin validation passed - proceeding with prediction')
            except Exception as e:
                print(f'[WARN] Skin validation error: {e} - proceeding with prediction anyway')
                # Continue with prediction if validation fails

        # Run CNN prediction
        if not models_ok or cnn_model is None:
            try:
                os.remove(tmp_path)
            except Exception:
                pass
            return jsonify({'ok': False, 'error': 'Model not loaded on server'}), 500

        try:
            input_tensor = preprocess_for_cnn(image)
            preds = cnn_model.predict(input_tensor, verbose=0)
            class_idx = int(np.argmax(preds[0]))
            confidence = float(preds[0][class_idx]) * 100.0  # percentage
            
            # Get actual disease name from class index
            if class_idx < len(DISEASE_CLASSES):
                predicted_class_name = DISEASE_CLASSES[class_idx]
            else:
                predicted_class_name = f'Class #{class_idx}'
            
            print(f'[INFO] Predicted: {predicted_class_name} (Class {class_idx}) with {confidence:.1f}% confidence')
            
            overlay_img = make_gradcam_overlay(image, cnn_model, class_idx)
            overlay_b64 = pil_image_to_base64(overlay_img) if overlay_img is not None else None
            
            # Determine severity based on disease type
            severity = 'Medium'
            description = f'AI analysis indicates {predicted_class_name}. Please consult with a dermatologist for professional diagnosis and treatment.'
            
            if 'Melanoma' in predicted_class_name or 'carcinoma' in predicted_class_name.lower():
                severity = 'High'
                description = f'AI analysis indicates {predicted_class_name}, which requires immediate medical attention. Please consult with a dermatologist as soon as possible for professional evaluation and treatment.'
            elif 'Ringworm' in predicted_class_name or 'Tinea' in predicted_class_name:
                severity = 'Medium'
                description = f'AI analysis indicates {predicted_class_name}. This is a fungal infection that typically requires antifungal treatment. Please consult with a dermatologist for proper diagnosis and treatment plan.'
            elif 'Healthy' in predicted_class_name or 'Heathy' in predicted_class_name:
                severity = 'Low'
                description = 'The analysis suggests healthy skin with no signs of disease. Continue regular skin care and monitoring. If you have concerns, consult with a dermatologist.'
            elif 'keratosis' in predicted_class_name.lower() or 'Dermatitis' in predicted_class_name:
                severity = 'Medium'
                description = f'AI analysis indicates {predicted_class_name}. This condition may require treatment. Please consult with a dermatologist for professional evaluation.'
            
            results = [{
                'model': 'CNN',
                'predictedClass': predicted_class_name,
                'confidence': round(confidence, 1),
                'overlay': overlay_b64,
                'severity': severity,
                'description': description,
                'recommendation': 'Consult a dermatologist for professional evaluation and treatment plan.',
                'classIndex': class_idx
            }]
        except Exception as e:
            try:
                os.remove(tmp_path)
            except Exception:
                pass
            print(f'[ERROR] Prediction failed: {str(e)}')
            return jsonify({'ok': False, 'error': f'Prediction failed: {str(e)}'}), 500
        # Remove tmp image
        try:
            os.remove(tmp_path)
        except Exception:
            pass
        print(f'[INFO] Prediction results ready and sent to client.')
        # Also return a resized preview image
        try:
            preview = image.copy()
            preview.thumbnail((460, 460), Image.Resampling.LANCZOS)
            preview_b64 = pil_image_to_base64(preview)
        except Exception:
            preview_b64 = None

        return jsonify({
            'ok': True,
            'nonSkin': False,
            'preview': preview_b64,
            'results': results
        })

    # API routes for Firebase integration
    @app.route('/api/verify-token', methods=['POST'])
    def verify_token():
        try:
            data = request.get_json()
            token = data.get('token')
            
            if not token:
                return jsonify({'valid': False, 'error': 'No token provided'}), 400
            
            # Verify the Firebase token
            decoded_token = auth.verify_id_token(token)
            return jsonify({
                'valid': True,
                'uid': decoded_token['uid'],
                'email': decoded_token.get('email')
            })
        except Exception as e:
            return jsonify({'valid': False, 'error': str(e)}), 401

    @app.route('/api/user-data', methods=['POST'])
    def get_user_data():
        try:
            data = request.get_json()
            uid = data.get('uid')
            
            if not uid:
                return jsonify({'error': 'No UID provided'}), 400
            
            # Get user data from Firebase
            user_ref = db.reference(f'users/{uid}')
            user_data = user_ref.get()
            
            if user_data:
                return jsonify({'success': True, 'data': user_data})
            else:
                return jsonify({'success': False, 'error': 'User not found'}), 404
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 500

    @app.route('/api/notify-appointment', methods=['POST'])
    def notify_appointment():
        try:
            data = request.get_json()
            user_id = data.get('userId')
            title = data.get('title')
            message = data.get('message')

            if not user_id:
                return jsonify({'ok': False, 'error': 'Missing userId'}), 400

            # Get user email
            user_ref = db.reference(f'users/{user_id}')
            user_data = user_ref.get()
            if not user_data or 'email' not in user_data:
                return jsonify({'ok': False, 'error': 'User email not found'}), 404

            recipient_email = user_data['email']
            print(f"[MAIL] Sending notification to {recipient_email}: {title}")

            # Send actual email
            try:
                msg = Message(title,
                            recipients=[recipient_email],
                            body=f"{message}\n\nBest regards,\nDermaAI Team")
                mail.send(msg)
                print(f"[MAIL SUCCESS] Email sent to {recipient_email}")
            except Exception as mail_err:
                print(f"[MAIL ERROR] Failed to send email via SMTP: {mail_err}")
                # Note: We return success for the API because the DB notification was already saved
                # and this might be a configuration issue.

            return jsonify({'ok': True})
        except Exception as e:
            print(f"[MAIL ERROR] {e}")
            return jsonify({'ok': False, 'error': str(e)}), 500

    return app


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app = create_app()
    app.run(host='0.0.0.0', port=port, debug=True)


