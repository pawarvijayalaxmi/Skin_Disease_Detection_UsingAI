import tensorflow as tf

print("🔍 TensorFlow Version:", tf.__version__)

# List available GPUs
gpus = tf.config.list_physical_devices('GPU')
if gpus:
    print("\n🚀 GPU Detected!")
    for gpu in gpus:
        print("➡️  GPU Device:", gpu)

    # Enable memory growth (prevents OOM errors)
    try:
        for gpu in gpus:
            tf.config.experimental.set_memory_growth(gpu, True)
        print("\n⚙️ GPU Memory Growth Enabled")
    except Exception as e:
        print("⚠️ Could not set memory growth:", e)

    # Run small test operation on GPU
    with tf.device('/GPU:0'):
        test = tf.random.uniform((1000, 1000))
        result = tf.matmul(test, test)
        print("\n🔥 GPU Test Successful — Training WILL RUN on GPU!")

else:
    print("\n❌ No GPU Found — Training will run on CPU.")
    print("⚠️ Check if CUDA, cuDNN, and NVIDIA drivers are properly installed.")
