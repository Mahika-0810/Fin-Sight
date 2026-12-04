import api from './api.js';

export const getAnalytics = (from, to, signal) =>
  api.get('/analytics', { params: { from, to }, signal }).then((r) => r.data);
