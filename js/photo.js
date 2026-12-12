// Shrinks a photo before saving it. A redrawn photo also loses its hidden
// details, such as the place it was taken.
const LONGEST_SIDE = 1280;

export async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!photo) throw new Error('The photo could not be shrunk');
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}
