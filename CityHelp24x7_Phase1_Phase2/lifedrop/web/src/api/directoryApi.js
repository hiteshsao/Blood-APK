import axiosInstance from './axiosInstance';

const data = (r) => r?.data?.data;

/** City Directory engagement: search suggestions, reviews, saved businesses and "Get best price" enquiries. */
export const directoryApi = {
  suggest: async (q) => data(await axiosInstance.get('/api/directory/suggest', { params: { q } })) || { categories: [], listings: [], areas: [] },
  reviews: async (id, page = 0) => data(await axiosInstance.get(`/api/directory/listings/${id}/reviews`, { params: { page, size: 10 } })),
  saveReview: async (id, rating, comment) => data(await axiosInstance.put(`/api/directory/listings/${id}/review`, { rating, comment })),
  deleteReview: async (id) => data(await axiosInstance.delete(`/api/directory/listings/${id}/review`)),
  listingMe: async (id) => data(await axiosInstance.get(`/api/directory/listings/${id}/me`)),
  setFavorite: async (id, favorite) => data(await axiosInstance.put(`/api/directory/listings/${id}/favorite`, { favorite })),
  favorites: async () => data(await axiosInstance.get('/api/directory/favorites')) || [],
  enquire: async (body) => {
    const r = await axiosInstance.post('/api/directory/enquiries', body);
    return { message: r?.data?.message, enquiry: r?.data?.data };
  },
  myEnquiries: async () => data(await axiosInstance.get('/api/directory/enquiries/mine')) || [],
};

/** Business owner: customer enquiries, offer line and WhatsApp / Instagram / website links. */
export const businessApi = {
  leads: async () => data(await axiosInstance.get('/api/business/me/leads')) || [],
  setOffer: async (offer) => data(await axiosInstance.put('/api/business/me/offer', { offer })),
  setLinks: async (links) => data(await axiosInstance.put('/api/business/me/links', links)),
};

export const errorText = (e, fallback = 'Something went wrong. Please try again.') =>
  e?.response?.data?.message || (e?.response ? fallback : 'Server is not reachable. Please try again in a minute.');

export const timeAgo = (iso) => {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};
