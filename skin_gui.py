import tkinter as tk
from tkinter import filedialog, ttk, messagebox
from PIL import Image, ImageTk
import numpy as np
import tensorflow as tf
from tensorflow import keras
import cv2
import matplotlib.cm as cm

# --------------------------
# CONFIGURATION
# --------------------------
MODEL_PATH = r"skin_cnn_model.h5"  # Path to your trained model
IMG_SIZE = (224, 224)
CLASS_NAMES = ["Fungal / Ringworm", "Healthy"]

# --------------------------
# LOAD MODEL
# --------------------------
print("🔄 Loading model...")
try:
    model = keras.models.load_model(MODEL_PATH)
    print("✅ Model loaded successfully!")
except Exception as e:
    print("❌ Error loading model:", e)
    exit()

# --------------------------
# GRAD-CAM FUNCTION
# --------------------------
def get_gradcam_heatmap(img_array, model, last_conv_layer_name=None, pred_index=None):
    """Generate Grad-CAM heatmap for a single image array."""
    # Automatically find last conv layer
    if last_conv_layer_name is None:
        for layer in reversed(model.layers):
            if isinstance(layer, tf.keras.layers.Conv2D):
                last_conv_layer_name = layer.name
                break

    grad_model = tf.keras.models.Model(
        [model.inputs], [model.get_layer(last_conv_layer_name).output, model.output]
    )

    with tf.GradientTape() as tape:
        conv_outputs, predictions = grad_model(img_array)
        if pred_index is None:
            pred_index = tf.argmax(predictions[0])
        class_channel = predictions[:, pred_index]

    grads = tape.gradient(class_channel, conv_outputs)
    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
    conv_outputs = conv_outputs[0]

    # Compute weighted sum of activations
    heatmap = tf.reduce_sum(tf.multiply(pooled_grads, conv_outputs), axis=-1)

    # Convert to numpy safely
    heatmap = np.maximum(heatmap, 0)
    heatmap /= (np.max(heatmap) + 1e-10)

    # Ensure it's a numpy array (handles both TensorFlow and NumPy cases)
    if hasattr(heatmap, 'numpy'):
        heatmap = heatmap.numpy()
    return heatmap



def overlay_gradcam(original_img, heatmap, alpha=0.4):
    """Overlay heatmap on top of the original image."""
    heatmap = np.uint8(255 * heatmap)
    jet = cm.get_cmap("jet")
    jet_colors = jet(np.arange(256))[:, :3]
    jet_heatmap = jet_colors[heatmap]
    jet_heatmap = Image.fromarray((jet_heatmap * 255).astype(np.uint8))
    jet_heatmap = jet_heatmap.resize(original_img.size)
    overlay = Image.blend(original_img.convert("RGBA"), jet_heatmap.convert("RGBA"), alpha)
    return overlay


# --------------------------
# PREDICTION FUNCTION
# --------------------------
def predict_image(image_path):
    """Predict class and generate Grad-CAM for an uploaded image."""
    img = keras.preprocessing.image.load_img(image_path, target_size=IMG_SIZE)
    img_array = keras.preprocessing.image.img_to_array(img) / 255.0
    img_array = np.expand_dims(img_array, axis=0)

    predictions = model.predict(img_array)
    predicted_class = np.argmax(predictions[0])
    confidence = float(np.max(predictions[0])) * 100

    # Generate Grad-CAM
    heatmap = get_gradcam_heatmap(img_array, model)
    overlay = overlay_gradcam(Image.open(image_path).convert("RGB").resize(IMG_SIZE), heatmap)

    return CLASS_NAMES[predicted_class], confidence, overlay


# --------------------------
# TKINTER GUI
# --------------------------
class SkinDiseaseApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Skin Disease Detection (Ringworm vs Healthy)")
        self.root.geometry("900x700")
        self.root.configure(bg="#f0f4f8")

        # Title
        title = tk.Label(root, text="🩺 Skin Disease Detection", font=("Segoe UI Semibold", 20), bg="#f0f4f8", fg="#2b6cb0")
        title.pack(pady=15)

        # Frame for image display
        self.image_label = tk.Label(root, bg="#ffffff", relief=tk.SOLID, bd=1)
        self.image_label.pack(pady=10, ipadx=10, ipady=10)

        # Buttons
        button_frame = tk.Frame(root, bg="#f0f4f8")
        button_frame.pack(pady=10)
        upload_btn = ttk.Button(button_frame, text="📁 Upload Image", command=self.upload_image)
        upload_btn.grid(row=0, column=0, padx=10)
        exit_btn = ttk.Button(button_frame, text="❌ Exit", command=root.destroy)
        exit_btn.grid(row=0, column=1, padx=10)

        # Result
        self.result_var = tk.StringVar(value="Upload an image to get prediction")
        result_label = tk.Label(root, textvariable=self.result_var, font=("Segoe UI", 14), bg="#f0f4f8", fg="#333333")
        result_label.pack(pady=10)

        # Confidence bar
        self.confidence_var = tk.DoubleVar()
        confidence_label = tk.Label(root, text="Prediction Confidence", font=("Segoe UI", 12), bg="#f0f4f8")
        confidence_label.pack()
        self.conf_bar = ttk.Progressbar(root, variable=self.confidence_var, maximum=100, length=300)
        self.conf_bar.pack(pady=5)

        # Grad-CAM area
        tk.Label(root, text="Model Focus (Grad-CAM)", font=("Segoe UI", 12, "bold"), bg="#f0f4f8").pack(pady=5)
        self.gradcam_label = tk.Label(root, bg="#ffffff", relief=tk.SOLID, bd=1)
        self.gradcam_label.pack(pady=10)

    def upload_image(self):
        """Handle file upload and display prediction."""
        file_path = filedialog.askopenfilename(
            title="Select an image",
            filetypes=[("Image Files", "*.jpg *.jpeg *.png *.bmp *.tiff"), ("All Files", "*.*")]
        )
        if not file_path:
            return

        # Display original image
        img = Image.open(file_path).convert("RGB")
        img_resized = img.resize((300, 300))
        photo = ImageTk.PhotoImage(img_resized)
        self.image_label.configure(image=photo)
        self.image_label.image = photo

        # Predict
        self.result_var.set("🔍 Processing...")
        self.root.update()

        try:
            predicted_class, confidence, gradcam_overlay = predict_image(file_path)
            self.result_var.set(f"Prediction: {predicted_class}\nConfidence: {confidence:.2f}%")
            self.confidence_var.set(confidence)

            # Display Grad-CAM
            grad_img = gradcam_overlay.resize((300, 300))
            grad_photo = ImageTk.PhotoImage(grad_img)
            self.gradcam_label.configure(image=grad_photo)
            self.gradcam_label.image = grad_photo

        except Exception as e:
            messagebox.showerror("Error", f"Failed to predict: {e}")
            print("Error:", e)


# --------------------------
# MAIN LOOP
# --------------------------
if __name__ == "__main__":
    root = tk.Tk()
    app = SkinDiseaseApp(root)
    root.mainloop()
