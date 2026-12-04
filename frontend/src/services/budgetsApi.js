import api from './api.js';

// ---- budgets
export const listBudgets = (month, signal) => api.get('/budgets', { params: { month }, signal }).then((r) => r.data);
export const createBudget = (data) => api.post('/budgets', data).then((r) => r.data.budget);
export const updateBudget = (id, limit) => api.patch(`/budgets/${id}`, { limit }).then((r) => r.data.budget);
export const deleteBudget = (id) => api.delete(`/budgets/${id}`).then((r) => r.data);
export const copyBudgets = (fromMonth, toMonth) => api.post('/budgets/copy', { fromMonth, toMonth }).then((r) => r.data);

// ---- savings goals
export const listGoals = (signal) => api.get('/goals', { signal }).then((r) => r.data.goals);
export const createGoal = (data) => api.post('/goals', data).then((r) => r.data.goal);
export const updateGoal = (id, data) => api.patch(`/goals/${id}`, data).then((r) => r.data.goal);
export const deleteGoal = (id) => api.delete(`/goals/${id}`).then((r) => r.data);
export const contributeToGoal = (id, amount) => api.post(`/goals/${id}/contribute`, { amount }).then((r) => r.data.goal);
