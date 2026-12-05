export async function compressImageFileToDataUrl(
  file: File,
  options?: { maxDim?: number; quality?: number }
): Promise<string> {
  const maxDim = options?.maxDim ?? 900;
  const quality = options?.quality ?? 0.78;

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image'));
    reader.readAsDataURL(file);
  });

  if (!rawDataUrl.startsWith('data:image/') || rawDataUrl.startsWith('data:image/svg')) {
    return rawDataUrl;
  }

  try {
    return await new Promise<string>((resolve) => {
      const img = new Image();
      img.onload = () => {
        const largest = Math.max(img.width || 1, img.height || 1);
        const scale = Math.min(1, maxDim / largest);
        if (
          scale >= 1 &&
          rawDataUrl.length <= 160_000 &&
          /^data:image\/(jpeg|jpg|webp);base64,/i.test(rawDataUrl)
        ) {
          resolve(rawDataUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round((img.width || 800) * scale));
        canvas.height = Math.max(1, Math.round((img.height || 800) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawDataUrl);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed.startsWith('data:image/') ? compressed : rawDataUrl);
      };
      img.onerror = () => resolve(rawDataUrl);
      img.src = rawDataUrl;
    });
  } catch {
    return rawDataUrl;
  }
}
