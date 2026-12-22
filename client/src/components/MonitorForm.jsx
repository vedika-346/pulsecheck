import { useState } from 'react';

const EMPTY = { name: '', url: '', intervalMinutes: 5 };

/**
 * Checks the same things the server checks, so users get instant feedback.
 * The server still validates everything: this is only for convenience.
 */
function validate(values) {
  const errors = {};
  const name = values.name.trim();
  if (name.length < 2 || name.length > 50) errors.name = 'Name must be 2-50 characters';
  if (!/^https?:\/\/.+/i.test(values.url.trim())) errors.url = 'Enter a full URL starting with http:// or https://';
  const n = Number(values.intervalMinutes);
  if (!Number.isInteger(n) || n < 1 || n > 60) errors.intervalMinutes = 'Choose a whole number from 1 to 60';
  return errors;
}

/**
 * Used for both adding and editing. `initial` is the monitor being edited, or undefined.
 * `onSubmit` returns a promise; if the server rejects the data, its field errors are shown.
 */
export default function MonitorForm({ initial, onSubmit, onCancel }) {
  const [values, setValues] = useState(
    initial ? { name: initial.name, url: initial.url, intervalMinutes: initial.intervalMinutes } : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((v) => ({ ...v, [name]: value }));
    setErrors((errs) => ({ ...errs, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length) {
      setErrors(clientErrors);
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      await onSubmit({
        name: values.name.trim(),
        url: values.url.trim(),
        intervalMinutes: Number(values.intervalMinutes),
      });
    } catch (err) {
      setErrors(err.details || {});
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="panel form" onSubmit={handleSubmit} noValidate>
      <h2>{initial ? 'Edit monitor' : 'Add a website'}</h2>

      <label>
        Name
        <input name="name" value={values.name} onChange={handleChange} placeholder="My portfolio" autoFocus />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </label>

      <label>
        URL
        <input name="url" value={values.url} onChange={handleChange} placeholder="https://example.com" />
        {errors.url && <span className="field-error">{errors.url}</span>}
      </label>

      <label>
        Check every
        <select name="intervalMinutes" value={values.intervalMinutes} onChange={handleChange}>
          {[1, 2, 5, 10, 15, 30, 60].map((n) => (
            <option key={n} value={n}>
              {n} min
            </option>
          ))}
        </select>
        {errors.intervalMinutes && <span className="field-error">{errors.intervalMinutes}</span>}
      </label>

      {initial && values.url.trim() !== initial.url && (
        <p className="hint">Changing the URL clears this monitor's check history.</p>
      )}
      {formError && <p className="form-error">{formError}</p>}

      <div className="actions">
        <button type="button" className="btn" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : initial ? 'Save changes' : 'Add monitor'}
        </button>
      </div>
    </form>
  );
}
