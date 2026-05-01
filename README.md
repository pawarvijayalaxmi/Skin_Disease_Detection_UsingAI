🔬 Skin Disease Detection System
This project is a fast and efficient Skin Disease Detection System that uses three different deep learning models—a custom Convolutional Neural Network (CNN), VGG16, and ResNet50—to classify skin lesions. The system includes a command-line interface for training models and a graphical user interface (GUI) for real-time image prediction and model comparison.

The project is optimized for speed, allowing for quick training and inference, making it suitable for both demonstration and practical use.




<img width="1920" height="1080" alt="1 project setup" src="https://github.com/user-attachments/assets/4b08917e-c210-47e6-9cd0-d902c7ad90c3" />


<img width="1920" height="1080" alt="2 training_process_1 png" src="https://github.com/user-attachments/assets/86356f87-a6d5-4d5d-9bad-5a67890e19c9" />

<img width="1920" height="1080" alt="3 training_process_2 png" src="https://github.com/user-attachments/assets/782d0044-11a9-403c-a2a3-225e72e6bb67" />

<img width="1920" height="1080" alt="4 training_process_3 png" src="https://github.com/user-attachments/assets/d583b580-1a01-438e-9318-26b50d9903b7" />


<img width="1920" height="1080" alt="5 model_evaluation png" src="https://github.com/user-attachments/assets/7fd8ce17-ee00-4946-b27b-f604e9415029" />


✨ Features<img width="1920" height="1080" alt="6 models_loading" src="https://github.com/user-attachments/assets/8d986a12-7273-4971-88dd-2b5c836144cb" />
<img width="1920" height="1080" alt="7 training_history png" src="https://github.com/user-attachments/assets/21184d3e-d92a-48c2-9306-08f8afcca226" />


<img width="1920" height="1080" alt="8 gui_main png" src="https://github.com/user-attachments/asset<img width="1920" height="1080" alt="9 cnn_prediction png" src="https://github.com/user-attachments/assets/d1dbdb25-ed35-4c1b-ad72-49b6f45fd483" />
s/027722a2-31ef-40ab-b7ff-d428494ca4c6" />


<img width="1920" height="1080" alt="10 vgg16_prediction png" src="https://github.com/user-attachments/assets/ea242703-0a34-47c3-8d21-443034126155" />
<img width="1920" height="1080" alt="11 resnet50_prediction png" src="https://github.com/user-attachments/assets/2d07417f-1647-446f-8dfd-30b8fb5a8bfd" />


<img width="1920" height="1080" alt="12 model_comparision png" src="https://github.com/user-attachments/assets/4dc2fad2-be80-4970-a5bc-65cea83ccc4f" />

Three-Model Architecture: Compares! the performance of a custom CNN, a VGG16 transfer learning model, and a ResNet50 transfer learning model.

Fast Training Mode: The models are configured with reduced image sizes and aggressive callbacks (Early Stopping, ReduceLROnPlateau) to significantly cut down training time (approx. 25-35 minutes).

Interactive GUI: A user-friendly graphical interface built with tkinter for easy image selection and prediction.

Model Comparison: The GUI provides a summary tab to directly compare the predictions and confidence scores of all three models on a single image.

Training History Visualization: Automatically generates and saves plots of training and validation accuracy and loss for all models.

Robust Setup: Includes a setup.py script to automatically install all required Python libraries.

📁 Project Structure
The project is organized in a clear and logical manner. Your dataset should be placed in the SkinDiseaseDataset directory as shown below.

SkinDiseaseDetection/
├── skin_disease_detector.py      # Main program with all the logic and GUI
├── requirements.txt              # List of required Python packages
├── setup.py                      # Installation helper script
└── SkinDiseaseDataset/           # Your dataset folder
    └── Split_smol/
       ├── train/
       │  ├── Actinic keratosis/
       │  └── ... (and other classes)
       └── val/
          ├── Actinic keratosis/
          └── ... (and other classes)
🚀 Getting Started
Prerequisites
Python 3.7 or higher

A working internet connection (for downloading model weights)

Installation
Clone or download the project to your local machine.

Place your dataset in the SkinDiseaseDataset/Split_smol/ folder as described in the Project Structure section.

Run the setup script to install all necessary packages. Open your terminal or command prompt in the project's root directory and run:

Bash

python setup.py
This script will automatically install all the libraries listed in requirements.txt.

💻 Usage
1. Training the Models (Command-Line)
Before using the GUI, you need to train the models. Run the main script from your terminal:

Bash: python skin_disease_detector.py
You will be presented with a menu. Choose option 1 to start the training process. You'll be prompted to enter the paths for your training and validation data, which should be SkinDiseaseDataset/Split_smol/train and SkinDiseaseDataset/Split_smol/val respectively.

The training process is optimized and will take approximately 25-35 minutes depending on your hardware. You'll see the training progress for each model in the terminal.

Once training is complete, the program will automatically evaluate the models and save the trained weights. It will also generate a plot of the training history.

2. Using the GUI for Prediction
After training is finished (or if you already have the .h5 model files), you can launch the GUI.

Run the main script again from your terminal:

Bash: python skin_disease_detector.py
This time, choose option 2 to "Use existing models (GUI)". The graphical interface will open.

Click the "Select Image" button to choose an image of a skin lesion from your computer.

The system will analyze the image and display the prediction results for each model (CNN, VGG16, ResNet50) on separate tabs.

CNN Prediction:

VGG16 Prediction:

ResNet50 Prediction:

Navigate to the "Summary" tab to see a side-by-side comparison of the predictions and confidence levels from all three models. The system will also highlight the model with the highest confidence.

🛠️ Technical Details
Language: Python

Frameworks:

TensorFlow/Keras: For building, training, and evaluating the deep learning models.

Pillow (PIL): For image handling.

scikit-learn: For generating evaluation metrics.

Matplotlib & Seaborn: For plotting training history.

tkinter: For creating the graphical user interface.


🤝 Contribution
This project is a great starting point for anyone interested in medical image analysis. Feel free to fork the repository, improve the model architectures, experiment with different hyperparameters, or enhance the GUI.
