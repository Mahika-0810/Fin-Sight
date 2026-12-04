import { useCallback, useEffect, useState } from 'react';
import Card from '../components/Card.jsx';
import PageHeader from '../components/PageHeader.jsx';
import Pagination from '../components/Pagination.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { getAdminStats, getAdminUsers, setUserRole } from '../services/adminApi.js';
import { parseApiError } from '../services/api.js';
import { formatDate } from '../utils/format.js';

function Stat({ label, value }) {
  return (
    <div className="card p-5">
      <p className="text-sm text-slate-400">{label}</p>
      <p className="mt-2 text-2xl font-semibold text-white">{value.toLocaleString('en-IN')}</p>
    </div>
  );
}

export default function AdminPage() {
  const { user: me } = useAuth();
  const [stats, setStats] = useState(null);
  const [list, setList] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([getAdminStats(controller.signal), getAdminUsers(page, controller.signal)])
      .then(([s, l]) => { setStats(s); setList(l); setError(''); })
      .catch((err) => { if (err.code !== 'ERR_CANCELED') setError(parseApiError(err).message); });
    return () => controller.abort();
  }, [page, reload]);

  const changeRole = useCallback(async (u) => {
    setBusyId(u._id);
    setError('');
    try {
      await setUserRole(u._id, u.role === 'admin' ? 'user' : 'admin');
      setReload((n) => n + 1);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setBusyId(null);
    }
  }, []);

  return (
    <>
      <PageHeader title="Admin" description="Accounts and system size. Admins cannot see anyone's transactions, budgets or goals." />
      {error && <p role="alert" className="mb-4 text-sm text-danger">{error}</p>}
      {stats && (
        <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Users" value={stats.users} />
          <Stat label="Admins" value={stats.admins} />
          <Stat label="New in last 7 days" value={stats.newUsers7d} />
          <Stat label="Transactions stored" value={stats.transactions} />
        </div>
      )}
      <Card title="Users">
        {!list ? <p role="status" className="py-8 text-center text-sm text-slate-400">Loading users...</p> : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="py-2 pr-4 font-medium">Name</th><th className="py-2 pr-4 font-medium">Email</th><th className="py-2 pr-4 font-medium">Role</th><th className="py-2 pr-4 font-medium">Joined</th><th className="py-2 font-medium"><span className="sr-only">Action</span></th></tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-300">
                  {list.items.map((u) => (
                    <tr key={u._id}>
                      <td className="py-2 pr-4 text-white">{u.name}</td>
                      <td className="py-2 pr-4">{u.email}</td>
                      <td className="py-2 pr-4">{u.role}</td>
                      <td className="py-2 pr-4">{formatDate(u.createdAt)}</td>
                      <td className="py-2 text-right">
                        {String(u._id) !== String(me?._id) && (
                          <button onClick={() => changeRole(u)} disabled={busyId === u._id} className="rounded-lg border border-white/10 px-3 py-1 text-xs text-slate-200 hover:bg-white/5 disabled:opacity-50">
                            {u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={list.pagination.page} totalPages={list.pagination.totalPages} total={list.pagination.total} limit={list.pagination.limit} onPage={setPage} />
          </>
        )}
      </Card>
    </>
  );
}
