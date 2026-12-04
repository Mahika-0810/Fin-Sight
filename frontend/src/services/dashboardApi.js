import api from './api.js';

export const getDashboard = (month, signal) =>
  api.get('/dashboard', { params: month ? { month } : {}, signal }).then((r) => r.data);
