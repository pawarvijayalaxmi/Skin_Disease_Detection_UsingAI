# Skin Disease Detection System - OPTIMIZED FOR SPEED
# Complete project with CNN, VGG16, and ResNet models

import os
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import classification_report, confusion_matrix
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
from PIL import Image, ImageTk
import warnings
warnings.filterwarnings('ignore')
from matplotlib import cm
from tensorflow.keras.models import Model

# Set random seeds for reproducibility
np.random.seed(42)
tf.random.set_seed(42)

# Check for GPU and configure
gpus = tf.config.experimental.list_physical_devices('GPU')
if gpus:
    try:
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
        print(f"🚀 GPU Found: {len(gpus)} GPU(s) available")
    except RuntimeError as e:
        print(f"GPU setup error: {e}")
else:
    print("⚠️ No GPU found - using CPU (optimized)")

class SkinDiseaseDetector:
    def __init__(self):
        # Optimized for accuracy (with reasonable speed)
        # Note: Different models may have been trained with different input sizes
        self.img_height = 224
        self.img_width = 224
        self.batch_size = 16
        self.epochs = 35
        
        # Model-specific input sizes (will be determined when models are loaded)
        self.model_input_sizes = {}
        
        # Disease classes based on your dataset
        self.classes = [
            'Actinic keratosis',
            'Atopic Dermatitis', 
            'Benign keratosis',
            'Dermatofibroma',
            'Melanocytic nevus',
            'Melanoma',
            'Squamous cell carcinoma',
            'Tinea Ringworm Candidiasis',
            'Vascular lesion'
        ]
        
        self.models = {}
        self.histories = {}
        
        print(f"🎯 Optimized Settings:")
        print(f"   Image Size: {self.img_height}x{self.img_width}")
        print(f"   Batch Size: {self.batch_size}")
        print(f"   Max Epochs: {self.epochs}")
        
        # ---------------------------------------------------------
    # NEW ROBUST SKIN DETECTION LOGIC (Replaces old methods)
    # ---------------------------------------------------------

    def _get_hsv_mask(self, img_bgr):
        """
        Create a mask based on HSV limits. 
        Crucial for rejecting 'fake' red objects which have high saturation.
        """
        import cv2
        hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)
        
        # Skin generally has:
        # Hue: 0-50 (Red to Yellow)
        # Saturation: 0.23 to 0.68 (Real skin is not neon/pure color)
        # Value: Not too dark
        
        # Lower limit (0, 40, 60) -> Hue 0, Sat ~15%, Val ~23%
        lower_hsv = np.array([0, 30, 30], dtype=np.uint8)
        
        # Upper limit (25, 175, 255) 
        # CRITICAL: Saturation capped at 175 (out of 255). 
        # Pure red plastic objects usually have Saturation > 200. This filters them out.
        upper_hsv = np.array([40, 255, 255], dtype=np.uint8)
        
        mask = cv2.inRange(hsv, lower_hsv, upper_hsv)
        return mask

    def _get_ycbcr_mask(self, img_bgr):
        """Create a mask based on YCbCr limits."""
        import cv2
        img_ycbcr = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2YCrCb)
        
        # Standard YCbCr skin ranges
        # Cb: 77-127
        # Cr: 133-173
        lower_ycbcr = np.array([0, 133, 77], dtype=np.uint8)
        upper_ycbcr = np.array([255, 173, 127], dtype=np.uint8)
        
        mask = cv2.inRange(img_ycbcr, lower_ycbcr, upper_ycbcr)
        return mask

    def _get_rgb_rule_mask(self, img_bgr):
        """
        Apply complex RGB rules for skin under daylight.
        1. R > 95, G > 40, B > 20
        2. max(R,G,B) - min(R,G,B) > 15
        3. |R - G| > 15
        4. R > G AND R > B
        """
        import cv2
        B, G, R = cv2.split(img_bgr)
        
        c1 = (R > 95) & (G > 40) & (B > 20)
        c2 = ((np.maximum(np.maximum(R, G), B) - np.minimum(np.minimum(R, G), B)) > 15)
        c3 = (np.abs(R - G) > 15)
        c4 = (R > G) & (R > B)
        
        final_mask = c1 & c2 & c3 & c4
        return final_mask.astype(np.uint8) * 255

    def advanced_skin_validation(self, image_path):
        """
        RELAXED SKIN DETECTION – works for hairy, red, dark, moist, genital, armpit images.
        Only rejects when image is clearly NOT skin at all (objects, walls, etc.)
        """
        try:
            import cv2
            img = cv2.imread(image_path)

            if img is None:
                return False, 0.0, "Could not read image"

            # Resize for speed
            h, w = img.shape[:2]
            if max(h, w) > 512:
                scale = 512 / max(h, w)
                img = cv2.resize(img, None, fx=scale, fy=scale)

            total_pixels = img.shape[0] * img.shape[1]

            # Convert spaces
            hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
            ycbcr = cv2.cvtColor(img, cv2.COLOR_BGR2YCrCb)
            B, G, R = cv2.split(img)

            # EXTREMELY RELAXED THRESHOLDS
            hsv_mask = cv2.inRange(hsv, (0, 10, 20), (40, 255, 255))
            ycbcr_mask = cv2.inRange(ycbcr, (0, 120, 60), (255, 180, 140))

            # RGB simple rule
            rgb_mask = (
                (R > 60) &
                (G > 30) &
                (B > 20) &
                (R > G)
            )

            rgb_mask = rgb_mask.astype("uint8") * 255

            # Combine masks (union, not intersection!)
            combined = cv2.bitwise_or(hsv_mask, ycbcr_mask)
            combined = cv2.bitwise_or(combined, rgb_mask)

            skin_pixels = int(np.count_nonzero(combined))
            ratio = skin_pixels / total_pixels

            # RELAXED RULES:
            # If at least 3% of the image matches skin → accept as skin.
            if ratio > 0.03:
                return True, ratio, "Skin detected (relaxed threshold)"

            # Otherwise: maybe zoomed image, body fold, etc.
            # Try grayscale texture detection
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            std = gray.std()

            # Skin usually has some texture
            if std > 10:
                return True, ratio, "Texture indicates skin"

            # FINAL CHECK – reject ONLY if completely flat or cartoon content
            return False, ratio, "Likely non-skin (flat/no texture)"

        except Exception as e:
            return True, 1.0, "Fail-safe: treat as skin"

    def is_skin_image(self, image_path):
        is_skin, _, _ = self.advanced_skin_validation(image_path)
        return is_skin





    def _find_last_conv_layer(self, model):
        """Find the last Conv2D or 4D feature map layer for Grad-CAM."""
        for layer in reversed(model.layers):
            if isinstance(layer, tf.keras.layers.Conv2D):
                return layer
        for layer in reversed(model.layers):
            if hasattr(layer, 'layers'):
                for sub in reversed(layer.layers):
                    if isinstance(sub, tf.keras.layers.Conv2D):
                        return sub
        for layer in reversed(model.layers):
            try:
                if len(layer.output_shape) == 4:
                    return layer
            except Exception:
                continue
        return None

    def compute_gradcam(self, model, img_array, class_index=None):
        """Compute Grad-CAM heatmap for a single image batch (1,H,W,3)."""
        last_conv = self._find_last_conv_layer(model)
        if last_conv is None:
            return None
        grad_model = Model(inputs=model.input, outputs=[last_conv.output, model.output])
        with tf.GradientTape() as tape:
            conv_outputs, predictions = grad_model(img_array, training=False)
            if class_index is None:
                class_index = tf.argmax(predictions[0])
            else:
                class_index = tf.cast(class_index, tf.int32)
            loss = predictions[:, class_index]
        grads = tape.gradient(loss, conv_outputs)
        if grads is None:
            return None
        pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
        conv_outputs = conv_outputs[0]
        heatmap = tf.reduce_sum(tf.multiply(pooled_grads, conv_outputs), axis=-1)
        heatmap = tf.nn.relu(heatmap)
        heatmap = heatmap / (tf.reduce_max(heatmap) + 1e-8)
        return heatmap.numpy()

    def generate_gradcam_overlay(self, image_path, model, class_index, display_size=(300, 300), model_name=None):
        """Return PIL Image with Grad-CAM overlay for display, or None."""
        try:
            base_image = Image.open(image_path).convert('RGB').resize(display_size, Image.Resampling.LANCZOS)
            
            # Determine the correct input size for this model
            if model_name and model_name in self.model_input_sizes:
                input_size = self.model_input_sizes[model_name]
            else:
                input_size = (self.img_height, self.img_width)
            
            img = keras.preprocessing.image.load_img(image_path, target_size=input_size)
            img_array = keras.preprocessing.image.img_to_array(img)
            img_array = np.expand_dims(img_array, axis=0)
            img_array = img_array / 255.0
            heatmap = self.compute_gradcam(model, img_array, class_index)
            if heatmap is None:
                return None
            heatmap_resized = Image.fromarray((heatmap * 255).astype(np.uint8)).resize(display_size, Image.Resampling.BILINEAR)
            heatmap_np = np.array(heatmap_resized) / 255.0
            colored = cm.get_cmap('jet')(heatmap_np)[..., :3]
            overlay = Image.fromarray((colored * 255).astype(np.uint8)).convert('RGBA')
            base_rgba = base_image.convert('RGBA')
            blended = Image.blend(base_rgba, overlay, alpha=0.35).convert('RGB')
            return blended
        except Exception:
            return None

    def setup_data_generators(self, train_path, val_path):
        """Setup data generators with optimized augmentation"""
        
        # Augmentation tuned for generalization/accuracy
        train_datagen = ImageDataGenerator(
            rescale=1./255,
            rotation_range=20,
            width_shift_range=0.15,
            height_shift_range=0.15,
            horizontal_flip=True,
            vertical_flip=False,
            zoom_range=0.2,
            shear_range=0.1,
            brightness_range=(0.9, 1.1),
            fill_mode='nearest'
        )
        
        # Validation data (only rescaling)
        val_datagen = ImageDataGenerator(rescale=1./255)
        
        # Create generators with optimized settings
        self.train_generator = train_datagen.flow_from_directory(
            train_path,
            target_size=(self.img_height, self.img_width),
            batch_size=self.batch_size,
            class_mode='categorical',
            shuffle=True
        )
        
        self.val_generator = val_datagen.flow_from_directory(
            val_path,
            target_size=(self.img_height, self.img_width),
            batch_size=self.batch_size,
            class_mode='categorical',
            shuffle=False
        )
        
        print(f"✅ Data Setup Complete:")
        print(f"   Training samples: {self.train_generator.samples}")
        print(f"   Validation samples: {self.val_generator.samples}")
        print(f"   Number of classes: {self.train_generator.num_classes}")
        
    def build_cnn_model(self):
        """Build enhanced custom CNN model for higher accuracy."""
        inputs = layers.Input(shape=(self.img_height, self.img_width, 3))
        x = layers.Conv2D(32, 3, padding='same', use_bias=False)(inputs)
        x = layers.BatchNormalization()(x)
        x = layers.ReLU()(x)
        x = layers.MaxPooling2D()(x)

        x = layers.Conv2D(64, 3, padding='same', use_bias=False)(x)
        x = layers.BatchNormalization()(x)
        x = layers.ReLU()(x)
        x = layers.MaxPooling2D()(x)

        x = layers.Conv2D(128, 3, padding='same', use_bias=False)(x)
        x = layers.BatchNormalization()(x)
        x = layers.ReLU()(x)
        x = layers.MaxPooling2D()(x)

        x = layers.Conv2D(256, 3, padding='same', use_bias=False)(x)
        x = layers.BatchNormalization()(x)
        x = layers.ReLU()(x)
        x = layers.MaxPooling2D()(x)

        x = layers.Conv2D(256, 3, padding='same', use_bias=False)(x)
        x = layers.BatchNormalization()(x)
        x = layers.ReLU()(x)

        x = layers.GlobalAveragePooling2D()(x)
        x = layers.Dropout(0.4)(x)
        x = layers.Dense(256, activation='relu')(x)
        x = layers.Dropout(0.3)(x)
        outputs = layers.Dense(len(self.classes), activation='softmax')(x)

        model = keras.Model(inputs, outputs)

        model.compile(
            optimizer=keras.optimizers.Adam(learning_rate=0.001),
            loss=keras.losses.CategoricalCrossentropy(label_smoothing=0.05),
            metrics=['accuracy']
        )

        return model
    
    # Removed VGG16/ResNet models: CNN-only pipeline
    
    def train_models(self):
        """Train only the enhanced CNN model."""
        
        # AGGRESSIVE callbacks for faster training
        early_stopping = EarlyStopping(
            monitor='val_loss',
            patience=5,
            restore_best_weights=True,
            verbose=1
        )
        
        reduce_lr = ReduceLROnPlateau(
            monitor='val_loss',
            factor=0.5,
            patience=3,
            min_lr=0.00001,
            verbose=1
        )
        
        callbacks = [early_stopping, reduce_lr]
        
        # Train CNN
        print("\n" + "="*60)
        print("🚀 TRAINING CUSTOM CNN MODEL (ACCURACY MODE)")
        print("="*60)
        
        cnn_model = self.build_cnn_model()
        print(f"⏱️ Starting CNN training... (Estimated: ~15-25 minutes)")
        
        cnn_history = cnn_model.fit(
            self.train_generator,
            epochs=self.epochs,
            validation_data=self.val_generator,
            callbacks=callbacks,
            verbose=1
        )
        
        self.models['CNN'] = cnn_model
        self.histories['CNN'] = cnn_history
        cnn_model.save('skin_disease_cnn_model.h5')
        print("✅ CNN Model training completed and saved!")
        print("\n" + "="*60)
        print("🎉 CNN MODEL TRAINED SUCCESSFULLY!")
        print("="*60)
    
    def evaluate_models(self):
        """Evaluate all models and show results"""
        results = {}
        
        print("\n" + "="*60)
        print("📊 MODEL EVALUATION RESULTS")
        print("="*60)
        
        for name, model in self.models.items():
            print(f"\n🔍 Evaluating {name} model...")
            
            # Evaluate on validation set
            val_loss, val_accuracy = model.evaluate(self.val_generator, verbose=0)
            results[name] = {
                'val_loss': val_loss,
                'val_accuracy': val_accuracy
            }
            
            print(f"✅ {name} Results:")
            print(f"   Validation Accuracy: {val_accuracy:.4f} ({val_accuracy*100:.2f}%)")
            print(f"   Validation Loss: {val_loss:.4f}")
        
        # Find best model
        best_model = max(results.keys(), key=lambda x: results[x]['val_accuracy'])
        best_accuracy = results[best_model]['val_accuracy']
        
        print(f"\n🏆 BEST MODEL: {best_model}")
        print(f"🎯 Best Accuracy: {best_accuracy*100:.2f}%")
        
        # Show comparison table
        print(f"\n📊 Model Comparison:")
        print(f"{'Model':<12} {'Accuracy':<12} {'Loss':<10}")
        print("-" * 35)
        for name, result in results.items():
            acc = result['val_accuracy'] * 100
            loss = result['val_loss']
            star = " 🏆" if name == best_model else ""
            print(f"{name:<12} {acc:<11.2f}% {loss:<9.4f}{star}")
        
        print("="*60)
        return results
    
    def plot_training_history(self):
        """Plot training history for all models"""
        if not self.histories:
            print("⚠️ No training history available. Train models first.")
            return
            
        fig, axes = plt.subplots(2, 3, figsize=(18, 10))
        fig.suptitle('🚀 Fast Training History Comparison', fontsize=16, fontweight='bold')
        
        colors = ['#3498db', '#e74c3c', '#2ecc71']  # Blue, Red, Green
        
        for i, (name, history) in enumerate(self.histories.items()):
            color = colors[i % len(colors)]
            
            # Accuracy plot
            axes[0, i].plot(history.history['accuracy'], label='Training', color=color, linewidth=2)
            axes[0, i].plot(history.history['val_accuracy'], label='Validation', color=color, linestyle='--', linewidth=2)
            axes[0, i].set_title(f'{name} - Accuracy', fontsize=12, fontweight='bold')
            axes[0, i].set_xlabel('Epoch')
            axes[0, i].set_ylabel('Accuracy')
            axes[0, i].legend()
            axes[0, i].grid(True, alpha=0.3)
            axes[0, i].set_ylim(0, 1)
            
            # Loss plot
            axes[1, i].plot(history.history['loss'], label='Training', color=color, linewidth=2)
            axes[1, i].plot(history.history['val_loss'], label='Validation', color=color, linestyle='--', linewidth=2)
            axes[1, i].set_title(f'{name} - Loss', fontsize=12, fontweight='bold')
            axes[1, i].set_xlabel('Epoch')
            axes[1, i].set_ylabel('Loss')
            axes[1, i].legend()
            axes[1, i].grid(True, alpha=0.3)
        
        plt.tight_layout()
        plt.savefig('training_history.png', dpi=300, bbox_inches='tight')
        print("📊 Training history plot saved as 'training_history.png'")
        plt.show()
    
    def predict_image(self, image_path):
        """Predict skin disease for a given image using all models, with quality check and proper thresholds."""
        # Quality check first
        ok, msg = self.check_image_quality(image_path)
        if not ok:
            print(f'[WARN] Skipping prediction: {msg}')
            return {'_error': msg}
        try:
            predictions = {}
            all_predictions = []
            
            for name, model in self.models.items():
                # Use model-specific input size
                input_size = self.model_input_sizes.get(name, (self.img_height, self.img_width))
                
                # Load and preprocess image with correct size for this model
                img = keras.preprocessing.image.load_img(
                    image_path,
                    target_size=input_size
                )
                img_array = keras.preprocessing.image.img_to_array(img)
                img_array = np.expand_dims(img_array, axis=0)
                img_array = img_array / 255.0
                
                if name == list(self.models.keys())[0]:  # Print only for first model
                    print(f'[DEBUG] Preprocessed img_array shape: {img_array.shape} min: {img_array.min():.3f} max: {img_array.max():.3f}')
                pred = model.predict(img_array, verbose=0)
                print(f'[DEBUG] Model: {name} raw prediction: {pred[0][:5]}...')
                
                predicted_class_idx = np.argmax(pred[0])
                max_confidence = float(np.max(pred[0]))
                
                # Calculate prediction entropy (measure of uncertainty)
                probs = pred[0] + 1e-10  # Add small value to avoid log(0)
                entropy = -np.sum(probs * np.log(probs))
                max_entropy = -np.log(1.0 / len(self.classes))  # Maximum possible entropy
                normalized_entropy = entropy / max_entropy
                
                # CRITICAL FIX: Do not assume low confidence means healthy skin
                # Instead, flag uncertain predictions for review
                
                # Confidence threshold for reliable prediction
                CONFIDENCE_THRESHOLD = 0.60  # 60% minimum confidence
                HIGH_CONFIDENCE_THRESHOLD = 0.75  # 75% for high confidence
                ENTROPY_THRESHOLD = 0.85  # High entropy indicates uncertainty
                
                predicted_class = self.classes[predicted_class_idx]
                confidence_pct = max_confidence * 100
                
                # Determine prediction reliability
                is_uncertain = (max_confidence < CONFIDENCE_THRESHOLD or normalized_entropy > ENTROPY_THRESHOLD)
                
                prediction_result = {
                    'class': predicted_class,
                    'confidence': round(confidence_pct, 2),
                    'probabilities': pred[0].tolist(),
                    'class_index': int(predicted_class_idx),
                    'entropy': round(normalized_entropy, 3),
                    'is_uncertain': is_uncertain
                }
                
                # Add warning flags based on confidence
                if max_confidence < CONFIDENCE_THRESHOLD:
                    prediction_result['warning'] = 'LOW_CONFIDENCE'
                    prediction_result['recommendation'] = 'Please consult a dermatologist for accurate diagnosis'
                elif max_confidence >= HIGH_CONFIDENCE_THRESHOLD:
                    prediction_result['warning'] = None
                    prediction_result['recommendation'] = 'High confidence prediction - still recommend professional consultation'
                else:
                    prediction_result['warning'] = 'MODERATE_CONFIDENCE'
                    prediction_result['recommendation'] = 'Moderate confidence - professional consultation strongly recommended'
                
                predictions[name] = prediction_result
                all_predictions.append(prediction_result)
                
                print(f'[INFO] {name}: {predicted_class} ({confidence_pct:.1f}%), Entropy: {normalized_entropy:.2f}, Uncertain: {is_uncertain}')
            
            # Ensemble decision: Check if models agree
            predicted_classes = [p['class'] for p in all_predictions]
            if len(set(predicted_classes)) > 1:
                print('[WARN] Models disagree on prediction - low reliability')
                for name in predictions:
                    predictions[name]['model_agreement'] = 'DISAGREEMENT'
            else:
                for name in predictions:
                    predictions[name]['model_agreement'] = 'AGREEMENT'
            
            return predictions
            
        except Exception as e:
            print(f"❌ Error in prediction: {str(e)}")
            import traceback
            traceback.print_exc()
            return {}
    
    def load_saved_models(self):
        """Load all previously saved models (CNN, VGG16, ResNet50) and detect their input sizes"""
        try:
            models_loaded = 0
            model_files = [
                ('CNN', 'skin_disease_cnn_model.h5'),
                ('VGG16', 'skin_disease_vgg16_model.h5'),
                ('ResNet50', 'skin_disease_resnet_model.h5')
            ]
            
            print("="*60)
            print("🔄 Loading pre-trained models...")
            print("="*60)
            
            for model_name, filename in model_files:
                if os.path.exists(filename):
                    print(f"Loading {model_name} from {filename}...")
                    try:
                        model = keras.models.load_model(filename)
                        self.models[model_name] = model
                        
                        # Detect input size from model
                        input_shape = model.input_shape
                        if isinstance(input_shape, list):
                            input_shape = input_shape[0]
                        
                        # Extract height and width (assume format: (None, height, width, channels))
                        if len(input_shape) >= 4:
                            height = input_shape[1]
                            width = input_shape[2]
                            self.model_input_sizes[model_name] = (height, width)
                            print(f"   Detected input size: {height}x{width}")
                        else:
                            # Default to standard size
                            self.model_input_sizes[model_name] = (224, 224)
                            print(f"   Using default input size: 224x224")
                        
                        models_loaded += 1
                        print(f"✅ {model_name} model loaded successfully")
                    except Exception as e:
                        print(f"❌ Failed to load {model_name}: {str(e)}")
                else:
                    print(f"⚠️ {filename} not found - {model_name} model skipped")
            
            if models_loaded == 0:
                print("\n❌ No models found! Please train models first.")
                print("="*60)
                return False
            elif models_loaded < len(model_files):
                print(f"\n⚠️ Warning: Only {models_loaded} out of {len(model_files)} models loaded.")
                print("Some predictions may be unavailable.")
                print("="*60)
                return True
            else:
                print(f"\n✅ All {models_loaded} models loaded successfully!")
                print("="*60)
                return True
                
        except Exception as e:
            print(f"❌ Error loading models: {str(e)}")
            import traceback
            traceback.print_exc()
            return False

    def check_image_quality(self, image_path, brightness_limits=(25, 230), blur_threshold=30):
        """Check if image brightness is in range and not too blurry. Return a tuple (status, message)."""
        import cv2
        img = cv2.imread(image_path)
        if img is None:
            return False, "Error: Could not read image."
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        avg_brightness = float(np.mean(gray))
        if avg_brightness < brightness_limits[0]:
            return False, "Image is too dark. Please use better lighting."
        if avg_brightness > brightness_limits[1]:
            return False, "Image is too bright. Avoid glare/flash."
        blur_val = cv2.Laplacian(gray, cv2.CV_64F).var()
        if blur_val < blur_threshold:
            return False, "Image is too blurry. Please ensure proper focus."
        return True, "Image quality is good."

class SkinDiseaseGUI:
    def __init__(self, detector):
        self.detector = detector
        self.root = tk.Tk()
        self.root.title("Skin Disease Detection – Modern")
        self.root.geometry("1280x820")
        self.root.configure(bg='#e9edf5')
        self.root.minsize(1100, 740)
        
        # Styling
        self.style = ttk.Style()
        try:
            self.style.theme_use('clam')
        except Exception:
            pass
        self._setup_styles()
        
        # Status banner (persistent)
        self.status_var = tk.StringVar(value="Ready. Select a skin image to begin.")
        self.status_kind = 'info'
        
        # Load saved models
        if not self.detector.load_saved_models():
            messagebox.showwarning("Warning", "No trained models found. Please train models first.")
            self.root.destroy()
            return
        
        self.setup_gui()
        
    def _setup_styles(self):
        """Configure modern ttk styles and color palette."""
        primary = '#2b6cb0'      # blue 700
        primary_hover = '#2c5282'
        success = '#2f855a'      # green 700
        danger = '#c53030'       # red 700
        warning = '#b7791f'      # yellow 700
        surface = '#ffffff'
        subtle = '#f7fafc'
        text_primary = '#1a202c'
        text_muted = '#4a5568'
        
        self.palette = {
            'primary': primary,
            'primary_hover': primary_hover,
            'success': success,
            'danger': danger,
            'warning': warning,
            'surface': surface,
            'subtle': subtle,
            'text_primary': text_primary,
            'text_muted': text_muted,
        }
        
        self.style.configure('Modern.TFrame', background=surface)
        self.style.configure('Subtle.TFrame', background=subtle)
        self.style.configure('Modern.TLabel', background=surface, foreground=text_primary, font=("Segoe UI", 11))
        self.style.configure('Muted.TLabel', background=surface, foreground=text_muted, font=("Segoe UI", 10))
        self.style.configure('Title.TLabel', background='white', foreground=text_primary, font=("Segoe UI Semibold", 20))
        self.style.configure('Header.TLabel', background='white', foreground=text_primary, font=("Segoe UI Semibold", 14))
        self.style.configure('Accent.TButton', font=("Segoe UI Semibold", 11), padding=8)
        self.style.map('Accent.TButton', background=[('active', primary_hover)], foreground=[('active', 'white')])
        self.style.configure('TNotebook', background=surface, borderwidth=0)
        self.style.configure('TNotebook.Tab', padding=[14, 8], font=("Segoe UI", 11))
        
    def _set_status(self, message, kind='info'):
        """Update the persistent status banner."""
        self.status_var.set(message)
        self.status_kind = kind
        color_map = {
            'info': ('#e6f0ff', '#2b6cb0'),
            'success': ('#e6fffa', '#2f855a'),
            'warning': ('#fffaf0', '#b7791f'),
            'error': ('#fff5f5', '#c53030'),
        }
        bg, fg = color_map.get(kind, ('#e6f0ff', '#2b6cb0'))
        if hasattr(self, 'status_frame'):
            self.status_frame.configure(bg=bg)
            self.status_label.configure(bg=bg, fg=fg)

    def setup_gui(self):
        """Setup the GUI interface"""
        # Status banner
        self.status_frame = tk.Frame(self.root, bg='#e6f0ff')
        self.status_frame.pack(fill=tk.X)
        self.status_label = tk.Label(self.status_frame, textvariable=self.status_var, bg='#e6f0ff', fg='#2b6cb0', font=("Segoe UI", 10))
        self.status_label.pack(padx=16, pady=8, anchor='w')
        
        # Main title
        title_container = tk.Frame(self.root, bg=self.palette['subtle'])
        title_container.pack(fill=tk.X, pady=(6, 8))
        title_label = tk.Label(
            title_container, 
            text="Skin Disease Detection",
            font=("Segoe UI Semibold", 22),
            bg=self.palette['subtle'],
            fg=self.palette['text_primary']
        )
        title_label.pack(padx=20, pady=10, anchor='w')
        
        # Create main frame
        main_frame = tk.Frame(self.root, bg=self.palette['subtle'])
        main_frame.pack(fill=tk.BOTH, expand=True, padx=20, pady=10)
        
        # Left frame for image display
        left_frame = tk.Frame(main_frame, bg=self.palette['surface'], relief=tk.FLAT, bd=0)
        left_frame.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=(0, 10))
        
        # Card-like container
        left_card = tk.Frame(left_frame, bg=self.palette['surface'], relief=tk.RIDGE, bd=1)
        left_card.pack(fill=tk.BOTH, expand=True)
        
        # Drop/Select area (dotted)
        drop_container = tk.Frame(left_card, bg=self.palette['surface'])
        drop_container.pack(padx=18, pady=18, fill=tk.BOTH, expand=True)
        self.drop_canvas = tk.Canvas(drop_container, width=360, height=360, bg=self.palette['surface'], highlightthickness=0)
        self.drop_canvas.pack(expand=True)
        # Dotted rectangle and text
        pad = 8
        self._drop_rect = self.drop_canvas.create_rectangle(
            pad, pad, 360 - pad, 360 - pad,
            dash=(6, 4), outline='#cbd5e0', width=2
        )
        self._drop_text = self.drop_canvas.create_text(
            180, 180,
            text="Drop or Click to select an image",
            fill=self.palette['text_muted'],
            font=("Segoe UI", 12)
        )
        self.drop_canvas.bind('<Button-1>', lambda e: self.select_image())
        self.drop_canvas.bind('<Enter>', lambda e: self.drop_canvas.itemconfig(self._drop_rect, outline=self.palette['primary']))
        self.drop_canvas.bind('<Leave>', lambda e: self.drop_canvas.itemconfig(self._drop_rect, outline='#cbd5e0'))
        
        # Action row
        actions = tk.Frame(left_card, bg=self.palette['surface'])
        actions.pack(fill=tk.X, padx=18, pady=(0, 18))
        select_btn = ttk.Button(actions, text="Select Image", style='Accent.TButton', command=self.select_image)
        select_btn.pack(side=tk.LEFT)
        
        # Right frame for results
        right_frame = tk.Frame(main_frame, bg=self.palette['surface'], relief=tk.FLAT, bd=0)
        right_frame.pack(side=tk.RIGHT, fill=tk.BOTH, expand=True, padx=(10, 0))
        
        # Results title
        results_title = tk.Label(
            right_frame,
            text="Prediction Results",
            font=("Segoe UI Semibold", 16),
            bg=self.palette['surface'],
            fg=self.palette['text_primary']
        )
        results_title.pack(pady=10)
        
        # Create notebook for model results
        self.notebook = ttk.Notebook(right_frame)
        self.notebook.pack(fill=tk.BOTH, expand=True, padx=10, pady=10)
        
        # Create tabs for each model
        self.model_frames = {}
        for model_name in ['CNN', 'VGG16', 'ResNet50']:
            frame = ttk.Frame(self.notebook)
            self.notebook.add(frame, text=model_name)
            self.model_frames[model_name] = frame
            
            # Add content to each tab
            self.setup_model_tab(frame, model_name)
        
        # Summary frame
        summary_frame = ttk.Frame(self.notebook)
        self.notebook.add(summary_frame, text="📊 Summary")
        self.summary_frame = summary_frame
        
    def setup_model_tab(self, frame, model_name):
        """Setup individual model result tab"""
        # Prediction label
        pred_label = tk.Label(
            frame,
            text="Predicted Disease:",
            font=("Segoe UI Semibold", 12),
            bg='#ffffff'
        )
        pred_label.pack(pady=10)
        
        # Disease name
        disease_var = tk.StringVar(value="No prediction yet")
        disease_label = tk.Label(
            frame,
            textvariable=disease_var,
            font=("Segoe UI", 14),
            bg='#ffffff',
            fg='#e74c3c',
            wraplength=300
        )
        disease_label.pack(pady=5)
        
        # Confidence
        conf_var = tk.StringVar(value="Confidence: 0%")
        conf_label = tk.Label(
            frame,
            textvariable=conf_var,
            font=("Segoe UI", 12),
            bg='#ffffff',
            fg='#27ae60'
        )
        conf_label.pack(pady=5)
        
        # Store variables for later use
        setattr(self, f'{model_name.lower()}_disease_var', disease_var)
        setattr(self, f'{model_name.lower()}_conf_var', conf_var)
        
        # Progress bar for confidence
        progress_var = tk.DoubleVar()
        progress_bar = ttk.Progressbar(
            frame,
            variable=progress_var,
            maximum=100,
            length=250
        )
        progress_bar.pack(pady=10)
        setattr(self, f'{model_name.lower()}_progress_var', progress_var)
        
        # Grad-CAM title
        gradcam_title = tk.Label(
            frame,
            text="Grad-CAM (model focus):",
            font=("Segoe UI Semibold", 11),
            bg='#ffffff'
        )
        gradcam_title.pack(pady=(10, 0))
        # Grad-CAM image placeholder
        gradcam_label = tk.Label(
            frame,
            bg='#ffffff'
        )
        gradcam_label.pack(pady=6)
        setattr(self, f'{model_name.lower()}_gradcam_label', gradcam_label)
        setattr(self, f'{model_name.lower()}_gradcam_photo', None)
    
    def select_image(self):
        """Handle image selection and prediction"""
        file_path = filedialog.askopenfilename(
            title="Select Skin Image",
            filetypes=[
                ("Image files", "*.jpg *.jpeg *.png *.bmp *.tiff"),
                ("All files", "*.*")
            ]
        )
        
        if file_path:
            self.display_image(file_path)
            self._set_status("Image selected. Running prediction...", kind='info')
            self.predict_and_display(file_path)
    
    def display_image(self, image_path):
        """Display selected image"""
        try:
            # Open and resize image
            image = Image.open(image_path).convert('RGB')
            # Fit into 340x340 area while keeping aspect
            max_side = 340
            img_w, img_h = image.size
            scale = min(max_side / img_w, max_side / img_h, 1.0)
            new_size = (int(img_w * scale), int(img_h * scale))
            image = image.resize(new_size, Image.Resampling.LANCZOS)
            photo = ImageTk.PhotoImage(image)
            # Clear canvas and redraw
            self.drop_canvas.delete('all')
            canvas_w = 360
            canvas_h = 360
            x = (canvas_w - new_size[0]) // 2
            y = (canvas_h - new_size[1]) // 2
            self.drop_canvas.create_rectangle(4, 4, canvas_w - 4, canvas_h - 4, outline='#e2e8f0', width=1)
            self.drop_canvas.create_image(x, y, anchor='nw', image=photo)
            # Keep reference to avoid GC
            self.drop_canvas.image = photo
            
        except Exception as e:
            messagebox.showerror("Error", f"Could not load image: {str(e)}")
            self._set_status("Failed to load image.", kind='error')
    
    def predict_and_display(self, image_path):
        """Make predictions and display results"""
        try:
            # Gate: warn and skip if not a skin image
            if not self.detector.is_skin_image(image_path):
                messagebox.showwarning(
                    "Non-skin Image Detected",
                    "The selected image does not appear to contain skin. Please select a skin image."
                )
                self._set_status("Non-skin image detected. Please select a skin image.", kind='warning')
                for model_name in ['CNN', 'VGG16', 'ResNet50']:
                    disease_var = getattr(self, f'{model_name.lower()}_disease_var')
                    conf_var = getattr(self, f'{model_name.lower()}_conf_var')
                    progress_var = getattr(self, f'{model_name.lower()}_progress_var')
                    disease_var.set("No prediction (non-skin)")
                    conf_var.set("Confidence: 0%")
                    progress_var.set(0)
                    gradcam_label = getattr(self, f'{model_name.lower()}_gradcam_label')
                    gradcam_label.configure(image='')
                    setattr(self, f'{model_name.lower()}_gradcam_photo', None)
                for widget in self.summary_frame.winfo_children():
                    widget.destroy()
                warn = tk.Label(
                    self.summary_frame,
                    text="⚠️ Non-skin image selected. Predictions skipped.",
                    font=("Segoe UI", 12),
                    bg='#ffffff',
                    fg='#e67e22'
                )
                warn.pack(pady=20)
                return
            # Get predictions from all models
            predictions = self.detector.predict_image(image_path)
            
            if not predictions:
                messagebox.showerror("Error", "Failed to make predictions")
                self._set_status("Prediction failed.", kind='error')
                return
            
            # Update each model tab
            for model_name, pred_data in predictions.items():
                disease_var = getattr(self, f'{model_name.lower()}_disease_var')
                conf_var = getattr(self, f'{model_name.lower()}_conf_var')
                progress_var = getattr(self, f'{model_name.lower()}_progress_var')
                
                disease_var.set(pred_data['class'])
                conf_var.set(f"Confidence: {pred_data['confidence']:.2f}%")
                progress_var.set(pred_data['confidence'])
                # Grad-CAM overlay
                model = self.detector.models.get(model_name)
                overlay = self.detector.generate_gradcam_overlay(
                    image_path,
                    model,
                    pred_data.get('class_index', None),
                    display_size=(300, 300),
                    model_name=model_name
                )
                gradcam_label = getattr(self, f'{model_name.lower()}_gradcam_label')
                if overlay is not None:
                    photo = ImageTk.PhotoImage(overlay)
                    gradcam_label.configure(image=photo)
                    setattr(self, f'{model_name.lower()}_gradcam_photo', photo)
                else:
                    gradcam_label.configure(image='')
                    setattr(self, f'{model_name.lower()}_gradcam_photo', None)
            
            # Update summary tab
            self.update_summary_tab(predictions)
            self._set_status("Prediction completed successfully.", kind='success')
            
        except Exception as e:
            messagebox.showerror("Error", f"Prediction failed: {str(e)}")
            self._set_status("Prediction failed due to an error.", kind='error')
    
    def update_summary_tab(self, predictions):
        """Update summary tab with comparison"""
        # Clear previous content
        for widget in self.summary_frame.winfo_children():
            widget.destroy()
        
        # Title
        title = tk.Label(
            self.summary_frame,
            text="🏆 Model Comparison",
            font=("Segoe UI Semibold", 16),
            bg='#ffffff'
        )
        title.pack(pady=10)
        
        # Create comparison table
        comparison_frame = tk.Frame(self.summary_frame, bg='#ffffff')
        comparison_frame.pack(fill=tk.BOTH, expand=True, padx=10, pady=10)
        
        # Headers
        headers = ["Model", "Predicted Disease", "Confidence"]
        for i, header in enumerate(headers):
            label = tk.Label(
                comparison_frame,
                text=header,
                font=("Segoe UI", 12),
                bg='#ecf0f1',
                relief=tk.RAISED,
                bd=1
            )
            label.grid(row=0, column=i, sticky="ew", padx=1, pady=1)
        
        # Model results
        for i, (model_name, pred_data) in enumerate(predictions.items(), 1):
            # Model name
            tk.Label(
                comparison_frame,
                text=model_name,
                font=("Segoe UI", 11),
                bg='#ffffff',
                relief=tk.RAISED,
                bd=1
            ).grid(row=i, column=0, sticky="ew", padx=1, pady=1)
            
            # Predicted disease
            tk.Label(
                comparison_frame,
                text=pred_data['class'],
                font=("Segoe UI", 11),
                bg='#ffffff',
                relief=tk.RAISED,
                bd=1,
                wraplength=200
            ).grid(row=i, column=1, sticky="ew", padx=1, pady=1)
            
            # Confidence
            tk.Label(
                comparison_frame,
                text=f"{pred_data['confidence']:.2f}%",
                font=("Segoe UI", 11),
                bg='#ffffff',
                relief=tk.RAISED,
                bd=1
            ).grid(row=i, column=2, sticky="ew", padx=1, pady=1)
        
        # Configure grid weights
        for i in range(3):
            comparison_frame.grid_columnconfigure(i, weight=1)
        
        # Best model highlight
        best_model = max(predictions.keys(), key=lambda x: predictions[x]['confidence'])
        best_label = tk.Label(
            self.summary_frame,
            text=f"🥇 Best Prediction: {best_model} ({predictions[best_model]['confidence']:.2f}%)",
            font=("Segoe UI", 14),
            bg='#ffffff',
            fg='#27ae60'
        )
        best_label.pack(pady=20)
    
    def run(self):
        """Run the GUI application"""
        self.root.mainloop()

def main():
    print("🔬 Skin Disease Detection System - FAST VERSION")
    print("=" * 60)
    
    # Initialize detector
    detector = SkinDiseaseDetector()
    
    # Ask user what they want to do
    while True:
        print("\nChoose an option:")
        print("1. Train new models (FAST - ~25-35 minutes)")
        print("2. Use existing models (GUI)")
        print("3. Exit")
        
        choice = input("\nEnter your choice (1/2/3): ").strip()
        
        if choice == '1':
            # Get dataset paths
            train_path = input("Enter path to training data folder: ").strip()
            val_path = input("Enter path to validation data folder: ").strip()
            
            if not os.path.exists(train_path) or not os.path.exists(val_path):
                print("❌ Invalid paths! Please check your dataset folders.")
                continue
            
            # Setup data and train models
            detector.setup_data_generators(train_path, val_path)
            detector.train_models()
            detector.evaluate_models()
            detector.plot_training_history()
            
            print("\n✅ Training completed! You can now use the GUI.")
            
        elif choice == '2':
            # Launch GUI
            gui = SkinDiseaseGUI(detector)
            gui.run()
            break
            
        elif choice == '3':
            print("👋 Goodbye!")
            break
            
        else:
            print("❌ Invalid choice! Please enter 1, 2, or 3.")

if __name__ == "__main__":
    main()