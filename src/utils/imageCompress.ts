const MAX_DATA_URL_CHARS = 82000;
const MAX_DIMENSION = 640;

/**
 * Compresses a user-selected image file client-side to a compact JPEG data URL
 * so it stays cleanly within the Firestore document payload limit (<= 85 KB).
 */
export function compressImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a JPEG, PNG, or WebP image file.'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('Image file must be smaller than 15 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Unable to read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('The selected file could not be decoded as an image.'));
      img.onload = () => {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
        let targetW = Math.max(1, Math.round(img.width * scale));
        let targetH = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser image compression is unavailable.'));
          return;
        }

        const qualities = [0.72, 0.58, 0.45, 0.34, 0.25];
        for (const quality of qualities) {
          canvas.width = targetW;
          canvas.height = targetH;
          ctx.clearRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          if (dataUrl.length <= MAX_DATA_URL_CHARS) {
            resolve(dataUrl);
            return;
          }
          targetW = Math.max(240, Math.round(targetW * 0.8));
          targetH = Math.max(180, Math.round(targetH * 0.8));
        }

        reject(new Error('Photo is too detailed to compress cleanly. Try a smaller image.'));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
