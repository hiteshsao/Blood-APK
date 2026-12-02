import axiosInstance from '../api/axiosInstance';

/** Full URL for a photo path returned by the API ("/api/media/<id>"). */
export const mediaUrl = (path) => {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  return `${axiosInstance.defaults.baseURL || ''}${path}`;
};

/** Shrinks a photo in the browser (longest side 1280 px, JPEG) so uploads are small and fast. */
export async function resizeImage(file, maxSide = 1280, quality = 0.82) {
  if (!file || !file.type?.startsWith('image/')) throw new Error('Choose a photo (JPG or PNG).');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('This photo could not be opened. Try another one.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error('This photo could not be processed. Try another one.');
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Resizes and uploads one photo. Returns { id, url }. */
export async function uploadPhoto(file) {
  const blob = await resizeImage(file);
  const form = new FormData();
  form.append('file', blob, 'photo.jpg');
  const res = await axiosInstance.post('/api/media', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return res.data?.data;
}

/** Records a Call / WhatsApp / Share tap for the business owner's stats. Never blocks the action. */
export function trackListing(id, type) {
  axiosInstance.post(`/api/directory/listings/${id}/track`, null, { params: { type } }).catch(() => {});
}
