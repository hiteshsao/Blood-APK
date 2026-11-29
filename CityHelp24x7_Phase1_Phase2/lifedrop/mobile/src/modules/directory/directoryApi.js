import axiosInstance from '../../api/axiosInstance';

const unwrap = (res) => res.data?.data;

/** City directory (Raigarh): local businesses and professionals. */
export const directoryApi = {
  async categories(cityId) {
    return unwrap(await axiosInstance.get('/api/directory/categories', { params: cityId ? { cityId } : {} })) || [];
  },
  async listings({ cityId, categoryId, q, page = 0, size = 30 } = {}) {
    const params = { page, size };
    if (cityId) params.cityId = cityId;
    if (categoryId) params.categoryId = categoryId;
    if (q && q.trim()) params.q = q.trim();
    return unwrap(await axiosInstance.get('/api/directory/listings', { params }));
  },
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

export const isMobileNumber = (n) => /^[6-9]\d{9}$/.test(n || '');

export default directoryApi;
