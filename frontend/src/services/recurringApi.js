import api from './api.js';

export const listRecurring = (signal) => api.get('/recurring', { signal }).then((r) => r.data.rules);
export const createRecurring = (data) => api.post('/recurring', data).then((r) => r.data.rule);
export const updateRecurring = (id, data) => api.patch(`/recurring/${id}`, data).then((r) => r.data.rule);
export const deleteRecurring = (id) => api.delete(`/recurring/${id}`).then((r) => r.data);
