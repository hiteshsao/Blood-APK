import axiosInstance from './axiosInstance';

/**
 * Authentication and User Profile API methods
 */
export const authApi = {
  /**
   * Log in user with email and password
   * @param {{ email: string, password: string }} credentials
   * @returns {Promise<{ token: string, user: object }>}
   */
  async login(credentials) {
    const response = await axiosInstance.post('/api/auth/login', credentials);
    return response.data?.data;
  },

  /**
   * Request email login OTP code
   * @param {string} email
   * @returns {Promise<{ success: boolean, message: string }>}
   */
  async sendOtp(email) {
    const response = await axiosInstance.post('/api/auth/otp/send', {
      email: email.trim().toLowerCase(),
    });
    return response.data;
  },

  /**
   * Verify email login OTP code
   * @param {string} email
   * @param {string} otp
   * @returns {Promise<{ token: string, user: object }>}
   */
  async verifyOtp(email, otp) {
    const response = await axiosInstance.post('/api/auth/otp/verify', {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
    });
    return response.data?.data;
  },

  /** Forgot password step 1: emails a 6-digit reset code (same reply for unknown emails). */
  async forgotPassword(email) {
    const response = await axiosInstance.post('/api/auth/password/forgot', {
      email: email.trim().toLowerCase(),
    });
    return response.data;
  },

  /** Forgot password step 2: code + new password. Returns { token, user }. */
  async resetPassword(email, otp, newPassword) {
    const response = await axiosInstance.post('/api/auth/password/reset', {
      email: email.trim().toLowerCase(),
      otp: otp.trim(),
      newPassword,
    });
    return response.data?.data;
  },

  /** Logged-in password change. Returns { token, user }; other devices are signed out. */
  async changePassword(currentPassword, newPassword) {
    const response = await axiosInstance.put('/api/users/me/password', { currentPassword, newPassword });
    return response.data?.data;
  },

  /** Sign out of every device. */
  async logoutAll() {
    const response = await axiosInstance.post('/api/users/me/logout-all');
    return response.data;
  },

  /**
   * Register a new DONOR or RECIPIENT
   * @param {object} payload
   * @returns {Promise<{ token: string, user: object }>}
   */
  async register(payload) {
    const response = await axiosInstance.post('/api/auth/register', payload);
    return response.data?.data;
  },

  /**
   * Fetch current authenticated user summary
   * @returns {Promise<object>}
   */
  async getCurrentUser() {
    const response = await axiosInstance.get('/api/auth/me');
    return response.data?.data;
  },

  /**
   * Fetch detailed user profile
   * @returns {Promise<object>}
   */
  async getMyProfile() {
    const response = await axiosInstance.get('/api/users/me');
    return response.data?.data;
  },

  /**
   * Update user GPS coordinates
   * @param {{ latitude: number, longitude: number }} location
   */
  async updateLocation(location) {
    const response = await axiosInstance.put('/api/users/location', location);
    return response.data?.data;
  },

  /**
   * Register device push notification token
   * @param {string} pushToken
   */
  async updatePushToken(pushToken) {
    const response = await axiosInstance.put('/api/users/push-token', { pushToken });
    return response.data?.data;
  },
};

export default authApi;
