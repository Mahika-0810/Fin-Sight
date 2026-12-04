import api from './api.js';

export const getAdminStats = (signal) => api.get('/admin/stats', { signal }).then((r) => r.data.stats);
export const getAdminUsers = (page, signal) => api.get('/admin/users', { params: { page, limit: 20 }, signal }).then((r) => r.data);
export const setUserRole = (id, role) => api.patch(`/admin/users/${id}/role`, { role }).then((r) => r.data.user);
