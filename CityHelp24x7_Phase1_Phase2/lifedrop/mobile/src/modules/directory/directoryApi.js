import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import axiosInstance, { API_BASE_URL } from '../../api/axiosInstance';

const unwrap = (res) => res.data?.data;

/** Photos are served by the API as /api/media/{id}; make them absolute for <Image>. */
export const mediaUrl = (path) => (!path ? null : /^https?:/i.test(path) ? path : `${API_BASE_URL}${path}`);

/** City directory (Raigarh): local businesses and professionals. */
export const directoryApi = {
  async categories(all = false) {
    return unwrap(await axiosInstance.get('/api/directory/categories', { params: all ? { all: true } : {} })) || [];
  },
  async localities() {
    return unwrap(await axiosInstance.get('/api/directory/localities')) || [];
  },
  /**
   * filters: { lat, lng, openNow, verified, minRating, sort: 'relevance' | 'distance' | 'rating' }.
   * With lat/lng each result has distanceKm (when the business has a map pin).
   */
  async listings({ categoryId, mohalla, q, page = 0, size = 30, lat, lng, openNow, verified, minRating, sort } = {}) {
    const params = { page, size };
    if (categoryId) params.categoryId = categoryId;
    if (mohalla) params.mohalla = mohalla;
    if (q && q.trim()) params.q = q.trim();
    if (lat != null && lng != null) {
      params.lat = lat;
      params.lng = lng;
    }
    if (openNow) params.openNow = true;
    if (verified) params.verified = true;
    if (minRating) params.minRating = minRating;
    if (sort) params.sort = sort;
    return unwrap(await axiosInstance.get('/api/directory/listings', { params }));
  },
  /** Search-box suggestions: { categories, listings, areas }. */
  async suggest(q) {
    return unwrap(await axiosInstance.get('/api/directory/suggest', { params: { q } })) || { categories: [], listings: [], areas: [] };
  },
  async reviews(id, page = 0) {
    return unwrap(await axiosInstance.get(`/api/directory/listings/${id}/reviews`, { params: { page, size: 10 } }));
  },
  async saveReview(id, rating, comment) {
    return unwrap(await axiosInstance.put(`/api/directory/listings/${id}/review`, { rating, comment }));
  },
  async deleteReview(id) {
    return unwrap(await axiosInstance.delete(`/api/directory/listings/${id}/review`));
  },
  /** { favorite, owner, myReview } for the signed-in user. */
  async listingMe(id) {
    return unwrap(await axiosInstance.get(`/api/directory/listings/${id}/me`));
  },
  async setFavorite(id, favorite) {
    return unwrap(await axiosInstance.put(`/api/directory/listings/${id}/favorite`, { favorite }));
  },
  async favorites() {
    return unwrap(await axiosInstance.get('/api/directory/favorites')) || [];
  },
  /** Get best price. Send listingId (one business) or categoryId (its businesses). Returns the server message too. */
  async enquire({ listingId, categoryId, message, mohalla }) {
    const res = await axiosInstance.post('/api/directory/enquiries', { listingId, categoryId, message, mohalla });
    return { message: res.data?.message, enquiry: res.data?.data };
  },
  async myEnquiries() {
    return unwrap(await axiosInstance.get('/api/directory/enquiries/mine')) || [];
  },
  async listing(id) {
    return unwrap(await axiosInstance.get(`/api/directory/listings/${id}`));
  },
  /** CALL / WHATSAPP / SHARE, fire and forget: a failed count must never block the call itself. */
  track(id, type) {
    axiosInstance.post(`/api/directory/listings/${id}/track`, null, { params: { type } }).catch(() => {});
  },
};

/** "Launch your business": owner side of the approval flow. */
export const businessApi = {
  async me() {
    return unwrap(await axiosInstance.get('/api/business/me'));
  },
  async submit(body) {
    return unwrap(await axiosInstance.post('/api/business', body));
  },
  async claim(listingId, body) {
    return unwrap(await axiosInstance.post(`/api/business/claim/${listingId}`, body));
  },
  async setOpen(open) {
    return unwrap(await axiosInstance.put('/api/business/me/open', { open }));
  },
  async leads() {
    return unwrap(await axiosInstance.get('/api/business/me/leads')) || [];
  },
  async setOffer(offer) {
    return unwrap(await axiosInstance.put('/api/business/me/offer', { offer }));
  },
  async setLinks({ whatsapp, instagram, website }) {
    return unwrap(await axiosInstance.put('/api/business/me/links', { whatsapp, instagram, website }));
  },
};

/**
 * Lets the user pick a photo, shrinks it to 1280 px JPEG and uploads it.
 * Returns { id, url } or null when the user cancelled.
 */
export const pickAndUploadPhoto = async ({ square = false } = {}) => {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Allow photo access in settings to add pictures.');
  }
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: square,
    aspect: square ? [1, 1] : undefined,
    quality: 1,
  });
  if (res.canceled || !res.assets?.length) return null;
  const asset = res.assets[0];
  const big = Math.max(asset.width || 0, asset.height || 0);
  const resize = big > 1280 ? [{ resize: (asset.width || 0) >= (asset.height || 0) ? { width: 1280 } : { height: 1280 } }] : [];
  const small = await manipulateAsync(asset.uri, resize, { compress: 0.8, format: SaveFormat.JPEG });

  const form = new FormData();
  if (Platform.OS === 'web') {
    const blob = await (await fetch(small.uri)).blob();
    form.append('file', blob, 'photo.jpg');
  } else {
    form.append('file', { uri: small.uri, name: 'photo.jpg', type: 'image/jpeg' });
  }
  const out = await axiosInstance.post('/api/media', form, {
    // On web the browser must write the multipart boundary itself.
    headers: { 'Content-Type': Platform.OS === 'web' ? undefined : 'multipart/form-data' },
    transformRequest: (d) => d,
  });
  return unwrap(out);
};

/** Ionicons per directory section. */
export const SECTION_ICON = {
  'Home Services': 'construct',
  Education: 'school',
  Health: 'medkit',
  Professionals: 'briefcase',
  'Travel & Transport': 'car',
  'Events & Food': 'restaurant',
  Community: 'people',
  'Shops & More': 'storefront',
};

/** "4.3" style rating text, or null when nobody has rated yet. */
export const ratingText = (l) => (l?.ratingCount ? Number(l.rating).toFixed(1) : null);

export const isMobileNumber = (n) => /^[6-9]\d{9}$/.test(n || '');

export const errorText = (e, fallback = 'Could not load.') =>
  e?.message && !e?.response && !e?.isAxiosError
    ? e.message
    : !e?.response
      ? 'Server is waking up or unreachable. Try again in a minute.'
      : e.response.data?.message || fallback;

export default directoryApi;
