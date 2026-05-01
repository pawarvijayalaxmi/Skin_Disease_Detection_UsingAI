# ============================================================
# Skin Disease Detection System (Optimized for 4-Class Dataset)
# Author: Akash Patil
# ============================================================

import os
import numpy as np
import matplotlib.pyplot as plt
from sklearn.metrics import classification_report, confusion_matrix
import tensorflow as tf
from tensorflow import keras
from tensorflow.keras import layers
from tensorflow.keras.preprocessing.image import ImageDataGenerator
from tensorflow.keras.callbacks import EarlyStopping, ReduceLROnPlateau
from tensorflow.keras.models import Model
from PIL import Image
from matplotlib import cm
import warnings
warnings.filterwarnings("ignore")

# ------------------------------------------------------------
# CONFIGURATION
# ------------------------------------------------------------
DATASET_DIR = r"balanced_dataset"
MODEL_PATH = r"models\skin_cnn_model.h5"

IMG_HEIGHT, IMG_WIDTH = 224, 224
BATCH_SIZE = 16
EPOCHS = 25
SEED = 42

np.random.seed(SEED)
tf.random.set_seed(SEED)

# ------------------------------------------------------------
# GPU CONFIGURATION
# ------------------------------------------------------------
gpus = tf.config.experimental.list_physical_devices('GPU')
if gpus:
    try:
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
        print(f"🚀 GPU Found: {len(gpus)} GPU(s) available")
    except RuntimeError as e:
        print(f"GPU setup error: {e}")
else:
    print("⚠️ No GPU found. Using CPU mode.")

# ------------------------------------------------------------
# DATASET SETUP
# ------------------------------------------------------------
def setup_data_generators(dataset_dir):
    print("\n📁 Setting up data generators...")
    datagen_train = ImageDataGenerator(
        rescale=1. / 255,
        rotation_range=20,
        width_shift_range=0.15,
        height_shift_range=0.15,
        zoom_range=0.2,
        shear_range=0.1,
        brightness_range=(0.9, 1.1),
        horizontal_flip=True,
        validation_split=0.2
    )

    datagen_val = ImageDataGenerator(rescale=1. / 255, validation_split=0.2)

    train_gen = datagen_train.flow_from_directory(
        dataset_dir,
        target_size=(IMG_HEIGHT, IMG_WIDTH),
        batch_size=BATCH_SIZE,
        class_mode="categorical",
        subset="training",
        shuffle=True
    )

    val_gen = datagen_val.flow_from_directory(
        dataset_dir,
        target_size=(IMG_HEIGHT, IMG_WIDTH),
        batch_size=BATCH_SIZE,
        class_mode="categorical",
        subset="validation",
        shuffle=False
    )

    print(f"✅ Data loaded successfully.")
    print(f"   Classes: {train_gen.class_indices}")
    print(f"   Train samples: {train_gen.samples}")
    print(f"   Validation samples: {val_gen.samples}")
    return train_gen, val_gen


# ------------------------------------------------------------
# MODEL CREATION
# ------------------------------------------------------------
def build_cnn_model(num_classes):
    inputs = layers.Input(shape=(IMG_HEIGHT, IMG_WIDTH, 3))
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
    x = layers.GlobalAveragePooling2D()(x)

    x = layers.Dropout(0.4)(x)
    x = layers.Dense(256, activation='relu')(x)
    x = layers.Dropout(0.3)(x)
    outputs = layers.Dense(num_classes, activation='softmax')(x)

    model = keras.Model(inputs, outputs)
    model.compile(
        optimizer=keras.optimizers.Adam(learning_rate=0.001),
        loss=keras.losses.CategoricalCrossentropy(label_smoothing=0.05),
        metrics=['accuracy']
    )
    return model


# ------------------------------------------------------------
# GRAD-CAM UTILITY
# ------------------------------------------------------------
def compute_gradcam(model, img_array, class_index=None):
    last_conv = None
    for layer in reversed(model.layers):
        if isinstance(layer, layers.Conv2D):
            last_conv = layer
            break
    if last_conv is None:
        return None
    grad_model = Model(inputs=model.input, outputs=[last_conv.output, model.output])
    with tf.GradientTape() as tape:
        conv_outputs, predictions = grad_model(img_array)
        if class_index is None:
            class_index = tf.argmax(predictions[0])
        loss = predictions[:, class_index]
    grads = tape.gradient(loss, conv_outputs)
    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
    conv_outputs = conv_outputs[0]
    heatmap = tf.reduce_sum(tf.multiply(pooled_grads, conv_outputs), axis=-1)
    heatmap = tf.nn.relu(heatmap)
    heatmap = heatmap / (tf.reduce_max(heatmap) + 1e-8)
    return heatmap.numpy()


def overlay_gradcam(image_path, model, class_idx, output_path="gradcam_overlay.jpg"):
    image = Image.open(image_path).convert("RGB").resize((IMG_WIDTH, IMG_HEIGHT))
    img_array = np.expand_dims(np.array(image) / 255.0, axis=0)
    heatmap = compute_gradcam(model, img_array, class_idx)
    if heatmap is None:
        return None
    heatmap = Image.fromarray((heatmap * 255).astype(np.uint8)).resize(image.size)
    heatmap_np = np.array(heatmap) / 255.0
    colored = cm.get_cmap('jet')(heatmap_np)[..., :3]
    overlay = Image.blend(image.convert('RGBA'), Image.fromarray((colored * 255).astype(np.uint8)).convert('RGBA'), 0.4)
    overlay.save(output_path)
    print(f"🔥 Grad-CAM saved: {output_path}")


# ------------------------------------------------------------
# TRAINING PIPELINE
# ------------------------------------------------------------
def train_model():
    train_gen, val_gen = setup_data_generators(DATASET_DIR)
    num_classes = train_gen.num_classes
    model = build_cnn_model(num_classes)

    callbacks = [
        EarlyStopping(monitor="val_loss", patience=5, restore_best_weights=True),
        ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=3, min_lr=1e-5, verbose=1)
    ]

    print("\n🚀 Starting training...")
    history = model.fit(
        train_gen,
        validation_data=val_gen,
        epochs=EPOCHS,
        callbacks=callbacks,
        verbose=1
    )

    model.save(MODEL_PATH)
    print(f"\n✅ Model saved: {MODEL_PATH}")
    plot_history(history)
    evaluate_model(model, val_gen)


# ------------------------------------------------------------
# EVALUATION & PLOTTING
# ------------------------------------------------------------
def plot_history(history):
    plt.figure(figsize=(12, 5))
    plt.subplot(1, 2, 1)
    plt.plot(history.history['accuracy'], label='train_acc')
    plt.plot(history.history['val_accuracy'], label='val_acc')
    plt.title('Accuracy')
    plt.legend()

    plt.subplot(1, 2, 2)
    plt.plot(history.history['loss'], label='train_loss')
    plt.plot(history.history['val_loss'], label='val_loss')
    plt.title('Loss')
    plt.legend()

    plt.tight_layout()
    plt.savefig('training_history.png', dpi=300)
    print("📊 Training history saved: training_history.png")
    plt.show()


def evaluate_model(model, val_gen):
    val_gen.reset()
    preds = model.predict(val_gen, verbose=1)
    y_pred = np.argmax(preds, axis=1)
    y_true = val_gen.classes
    target_names = list(val_gen.class_indices.keys())
    print("\nClassification Report:")
    print(classification_report(y_true, y_pred, target_names=target_names))

    cm = confusion_matrix(y_true, y_pred)
    plt.figure(figsize=(6, 5))
    plt.imshow(cm, cmap='Blues')
    plt.title("Confusion Matrix")
    plt.xlabel("Predicted")
    plt.ylabel("True")
    plt.colorbar()
    plt.tight_layout()
    plt.savefig("confusion_matrix.png", dpi=300)
    print("✅ Confusion matrix saved: confusion_matrix.png")
    plt.show()


# ------------------------------------------------------------
# PREDICTION (CLI)
# ------------------------------------------------------------
def predict_image(image_path):
    if not os.path.exists(MODEL_PATH):
        print("❌ Model not found. Please train the model first.")
        return

    model = keras.models.load_model(MODEL_PATH)

    img = keras.preprocessing.image.load_img(image_path, target_size=(IMG_HEIGHT, IMG_WIDTH))
    img_array = keras.preprocessing.image.img_to_array(img) / 255.0
    img_array = np.expand_dims(img_array, axis=0)

    preds = model.predict(img_array)
    class_idx = np.argmax(preds[0])
    confidence = preds[0][class_idx] * 100

    # FIX: Load class names properly
    class_names = sorted(os.listdir(DATASET_DIR))
    predicted_class = class_names[class_idx]

    print(f"\n🩺 Prediction: {predicted_class} | Confidence: {confidence:.2f}%")

    overlay_gradcam(image_path, model, class_idx)



# ------------------------------------------------------------
# MAIN MENU
# ------------------------------------------------------------
def main():
    print("=" * 60)
    print("🧠 SKIN DISEASE DETECTION - CNN BASED SYSTEM")
    print("=" * 60)
    print("1️⃣ Train Model")
    print("2️⃣ Predict Image")
    print("3️⃣ Exit")

    choice = input("\nEnter choice: ").strip()
    if choice == '1':
        train_model()
    elif choice == '2':
        image_path = input("Enter image path: ").strip()
        predict_image(image_path)
    else:
        print("👋 Exiting...")


if __name__ == "__main__":
    main()
