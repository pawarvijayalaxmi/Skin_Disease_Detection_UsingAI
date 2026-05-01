// Image Upload to ImgBB Utility
class ImgBBUploader {
    constructor() {
        this.apiKey = 'b554bb2934a02cbde6db02045cfbc3f3';
        this.apiUrl = 'https://api.imgbb.com/1/upload';
    }

    /**
     * Upload image to ImgBB
     * @param {File} file - The image file to upload
     * @returns {Promise<{success: boolean, url?: string, error?: string}>}
     */
    async uploadImage(file) {
        try {
            // Validate file
            if (!file) {
                return { success: false, error: 'No file provided' };
            }

            // Validate file type
            const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/bmp', 'image/tiff'];
            if (!validTypes.includes(file.type)) {
                return { success: false, error: 'Invalid file type. Please upload JPG, PNG, BMP, or TIFF.' };
            }

            // Validate file size (max 5MB)
            const maxSize = 5 * 1024 * 1024; // 5MB in bytes
            if (file.size > maxSize) {
                return { success: false, error: 'File size too large. Maximum size is 5MB.' };
            }

            // Convert file to base64
            const base64Image = await this.fileToBase64(file);
            
            // Create FormData
            const formData = new FormData();
            formData.append('key', this.apiKey);
            formData.append('image', base64Image);

            // Upload to ImgBB
            const response = await fetch(this.apiUrl, {
                method: 'POST',
                body: formData
            });

            const data = await response.json();

            if (data.success) {
                console.log('Image uploaded successfully:', data.data.url);
                return {
                    success: true,
                    url: data.data.url,
                    imageId: data.data.id,
                    thumbnailUrl: data.data.thumbnail_url || data.data.url,
                    deleteUrl: data.data.delete_url,
                    mediumUrl: data.data.medium?.url || data.data.url
                };
            } else {
                console.error('ImgBB upload failed:', data.error?.message || 'Unknown error');
                return {
                    success: false,
                    error: data.error?.message || 'Failed to upload image'
                };
            }
        } catch (error) {
            console.error('Error uploading image to ImgBB:', error);
            return {
                success: false,
                error: error.message || 'Failed to upload image to ImgBB'
            };
        }
    }

    /**
     * Convert file to base64 string
     * @param {File} file - The file to convert
     * @returns {Promise<string>}
     */
    fileToBase64(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                // Remove data:image/...;base64, prefix
                const base64 = reader.result.split(',')[1];
                resolve(base64);
            };
            reader.onerror = (error) => reject(error);
            reader.readAsDataURL(file);
        });
    }

    /**
     * Upload image using file path (for backend use)
     * @param {string} filePath - Path to the image file
     * @returns {Promise<{success: boolean, url?: string, error?: string}>}
     */
    async uploadFromPath(filePath) {
        try {
            // This would be used in Node.js backend
            // For now, return error as this is frontend-only
            return {
                success: false,
                error: 'uploadFromPath is not supported in frontend. Use uploadImage(file) instead.'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Validate image before upload
     * @param {File} file - The file to validate
     * @returns {{valid: boolean, error?: string}}
     */
    validateImage(file) {
        if (!file) {
            return { valid: false, error: 'No file provided' };
        }

        // Check file type
        const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/bmp', 'image/tiff'];
        if (!validTypes.includes(file.type)) {
            return { valid: false, error: 'Invalid file type. Please upload JPG, PNG, BMP, or TIFF.' };
        }

        // Check file size (max 5MB)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            return { valid: false, error: 'File size too large. Maximum size is 5MB.' };
        }

        return { valid: true };
    }
}

// Export global instance
window.imgbbUploader = new ImgBBUploader();

// Export class for use in modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ImgBBUploader;
}

