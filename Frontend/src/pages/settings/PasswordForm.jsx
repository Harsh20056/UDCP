import { useState } from 'react';
import axiosInstance from '../../api/axiosInstance.js';
import { ENDPOINTS } from '../../api/endpoints.js';
import { serverMessage } from '../../utils/serverMessage.js';

const EMPTY = { current: '', next: '', repeat: '' };

const FIELDS = [
  ['current', 'Current password', 'current-password'],
  ['next', 'New password (at least 8 characters)', 'new-password'],
  ['repeat', 'Repeat new password', 'new-password'],
];

export default function PasswordForm() {
  const [values, setValues] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaved(false);
    if (values.next !== values.repeat) {
      setError('The two new passwords are not the same.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await axiosInstance.post(ENDPOINTS.AUTH_PASSWORD, { currentPassword: values.current, newPassword: values.next });
      setValues(EMPTY);
      setSaved(true);
    } catch (err) {
      setError(serverMessage(err, 'Could not change your password. Please try again.').replace(/^newPassword:/, 'The new password'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
      <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">Change Password</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {FIELDS.map(([key, label, autoComplete]) => (
          <div key={key} className="space-y-1.5">
            <label htmlFor={`password-${key}`} className="text-sm font-semibold text-slate-600 dark:text-slate-400">{label}</label>
            <input
              id={`password-${key}`}
              type="password"
              required
              minLength={key === 'current' ? undefined : 8}
              maxLength={72}
              autoComplete={autoComplete}
              value={values[key]}
              onChange={(e) => setValues(prev => ({ ...prev, [key]: e.target.value }))}
              className="w-full h-10 px-3 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-sm text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary"
            />
          </div>
        ))}
      </div>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {saved && <p role="status" className="text-sm text-green-700 dark:text-green-400">Password changed. Your other devices have been logged out.</p>}
      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="bg-primary text-white text-xs font-semibold py-2 px-6 rounded-lg hover:bg-primary/95 shadow-sm transition-colors disabled:opacity-60">
          {saving ? 'Saving...' : 'Change Password'}
        </button>
      </div>
    </form>
  );
}
