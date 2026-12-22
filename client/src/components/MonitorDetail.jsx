import { useEffect, useState } from 'react';
import { api } from '../api';
import StatusBadge from './StatusBadge';
import { timeAgo, formatMs } from '../utils/format';

/**
 * Side panel for one monitor: uptime %, a bar per recent check, and the check log.
 * `refreshKey` changes whenever the list reloads, so this panel reloads too.
 */
export default function MonitorDetail({ id, refreshKey, onClose }) {
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false; // ignore a slow response if the user already picked another monitor
    api
      .getMonitor(id)
      .then((d) => !cancelled && (setDetail(d), setError('')))
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [id, refreshKey]);

  if (error) return <div className="panel detail"><p className="form-error">{error}</p></div>;
  if (!detail) return <div className="panel detail"><p className="muted">Loading…</p></div>;

  // Oldest on the left, newest on the right, like a timeline
  const bars = [...detail.recentChecks].reverse();
  const maxTime = Math.max(1, ...bars.map((c) => c.responseTimeMs || 0));

  return (
    <aside className="panel detail">
      <div className="detail-head">
        <div>
          <h2>{detail.name}</h2>
          <a href={detail.url} target="_blank" rel="noreferrer" className="muted small url">
            {detail.url}
          </a>
        </div>
        <button className="btn btn-small" onClick={onClose} aria-label="Close details">
          ✕
        </button>
      </div>

      <div className="detail-stats">
        <div>
          <StatusBadge monitor={detail} />
        </div>
        <div>
          <strong>{detail.uptimePercent ?? '–'}{detail.uptimePercent != null && '%'}</strong>
          <span className="muted small"> uptime ({detail.totalChecks} {detail.totalChecks === 1 ? 'check' : 'checks'}, last 7 days)</span>
        </div>
      </div>

      {detail.lastError && detail.status !== 'up' && <p className="form-error">Last error: {detail.lastError}</p>}

      <h3>Last {bars.length} {bars.length === 1 ? 'check' : 'checks'}</h3>
      {bars.length === 0 ? (
        <p className="muted">No checks yet. Press “Check now” or wait for the scheduler.</p>
      ) : (
        <>
          <div className="bars" role="img" aria-label="Recent check results">
            {bars.map((c) => (
              <div
                key={c._id}
                className={`bar ${c.ok ? 'bar-ok' : 'bar-fail'}`}
                style={{ height: c.ok ? `${20 + (80 * (c.responseTimeMs || 0)) / maxTime}%` : '100%' }}
                title={`${new Date(c.checkedAt).toLocaleString()} – ${c.ok ? formatMs(c.responseTimeMs) : c.error}`}
              />
            ))}
          </div>
          <table className="checks">
            <tbody>
              {detail.recentChecks.map((c) => (
                <tr key={c._id}>
                  <td>{c.ok ? '✅' : '❌'}</td>
                  <td>{c.statusCode ?? '–'}</td>
                  <td>{c.ok ? formatMs(c.responseTimeMs) : c.error}</td>
                  <td className="muted">{timeAgo(c.checkedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </aside>
  );
}
