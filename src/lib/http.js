export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Accepts either a compact base64 image data URL (uploaded from the client)
 * or a valid http(s) image URL. Rejects anything else and caps payload size.
 */
export const cleanImage = (value, { maxLength = 1200000 } = {}) => {
  const v = String(value ?? '').trim();
  if (!v) return '';
  if (v.startsWith('data:image/')) {
    if (!/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(v)) {
      throw new HttpError(400, 'Uploaded image format is invalid');
    }
    if (v.length > maxLength) throw new HttpError(400, 'Image is too large. Please upload a smaller image.');
    return v;
  }
  if (v.length > 2048) throw new HttpError(400, 'Image URL is too long');
  try {
    const parsed = new URL(v);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return v;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, 'Image must be an uploaded image file or a valid http(s) URL');
};
