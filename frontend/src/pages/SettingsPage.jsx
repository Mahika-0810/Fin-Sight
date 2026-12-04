import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Card from '../components/Card.jsx';
import FormField from '../components/FormField.jsx';
import PageHeader from '../components/PageHeader.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api, { parseApiError, tokenStore } from '../services/api.js';

const PASSWORD_HELP = 'At least 8 characters with a letter and a number';

function Notice({ status }) {
  if (!status) return null;
  const good = status.type === 'success';
  return (
    <p role={good ? 'status' : 'alert'} className={`rounded-lg p-3 text-xs ${good ? 'bg-accent/10 text-accent' : 'bg-danger/10 text-danger'}`}>
      {status.text}
    </p>
  );
}

function ProfileForm() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    if (name.trim().length < 2) return setErrors({ name: 'Name must be at least 2 characters' });
    setErrors({});
    setSaving(true);
    try {
      const res = await api.patch('/auth/me', { name: name.trim() });
      setUser(res.data.user);
      setStatus({ type: 'success', text: 'Profile updated' });
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setStatus({ type: 'error', text: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Profile" subtitle="Your account details">
      <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
        <FormField label="Full name" name="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} autoComplete="name" />
        <div>
          <span className="mb-1.5 block text-sm font-medium text-slate-300">Email</span>
          <p className="rounded-lg border border-white/5 bg-ink-900/50 px-3 py-2.5 text-sm text-slate-400">{user.email}</p>
        </div>
        <Notice status={status} />
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-60">
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const empty = { currentPassword: '', newPassword: '', confirm: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setStatus(null);
    const found = {};
    if (!form.currentPassword) found.currentPassword = 'Current password is required';
    if (form.newPassword.length < 8 || !/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword)) {
      found.newPassword = PASSWORD_HELP;
    }
    if (form.confirm !== form.newPassword) found.confirm = 'Passwords do not match';
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      const res = await api.put('/auth/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      // Changing the password invalidates old tokens; keep this session alive with the new one.
      if (res.data.token) tokenStore.set(res.data.token);
      setForm(empty);
      setStatus({ type: 'success', text: 'Password updated' });
    } catch (err) {
      const { message, fieldErrors } = parseApiError(err);
      setErrors(fieldErrors);
      setStatus({ type: 'error', text: message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title="Change password">
      <form onSubmit={onSubmit} noValidate className="max-w-md space-y-4">
        <FormField label="Current password" name="currentPassword" type="password" autoComplete="current-password" value={form.currentPassword} onChange={onChange} error={errors.currentPassword} />
        <FormField label="New password" name="newPassword" type="password" autoComplete="new-password" value={form.newPassword} onChange={onChange} error={errors.newPassword} placeholder={PASSWORD_HELP} />
        <FormField label="Confirm new password" name="confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={onChange} error={errors.confirm} />
        <Notice status={status} />
        <button type="submit" disabled={saving} className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-ink-950 hover:opacity-90 disabled:opacity-60">
          {saving ? 'Updating...' : 'Update password'}
        </button>
      </form>
    </Card>
  );
}

export default function SettingsPage() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader title="Settings" description="Manage your profile and security." />
      <div className="space-y-4">
        <ProfileForm />
        <PasswordForm />
        <Card title="Session">
          <button
            onClick={() => { logout(); navigate('/login', { replace: true }); }}
            className="inline-flex items-center gap-2 rounded-lg border border-danger/40 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/10"
          >
            <LogOut size={16} aria-hidden="true" /> Log out
          </button>
        </Card>
      </div>
    </>
  );
}
