import api from './api.js';

/** Remove empty filter values so they are not sent as "?search=&type=". */
const clean = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v != null));

export const listTransactions = (params, signal) =>
  api.get('/transactions', { params: clean(params), signal }).then((r) => r.data);

export const createTransaction = (data) => api.post('/transactions', data).then((r) => r.data.transaction);
export const updateTransaction = (id, data) => api.patch(`/transactions/${id}`, data).then((r) => r.data.transaction);
export const deleteTransaction = (id) => api.delete(`/transactions/${id}`).then((r) => r.data);

export const suggestCategory = (description, type) =>
  api.post('/transactions/suggest-category', { description, type }).then((r) => r.data.suggestion);

export const importCsv = (csv, dryRun) =>
  api.post('/transactions/import', { csv, dryRun }, { timeout: 60000 }).then((r) => r.data);

/**
 * Download the transactions matching the current filters as a file. Returns { truncated }.
 * The server sends the file as an attachment; we hand the bytes to the browser through a
 * temporary object URL and a hidden link.
 */
export async function exportTransactions(params, format = 'csv') {
  const res = await api.get('/transactions/export', {
    params: clean({ ...params, format }),
    responseType: 'blob',
    timeout: 60000,
  });
  const match = /filename="([^"]+)"/.exec(res.headers['content-disposition'] || '');
  const url = URL.createObjectURL(res.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = match ? match[1] : `finsight-transactions.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return { truncated: res.headers['x-export-truncated'] === 'true' };
}
