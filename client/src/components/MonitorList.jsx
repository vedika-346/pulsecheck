import StatusBadge from './StatusBadge';
import { timeAgo, formatMs } from '../utils/format';

/** Table of all monitors. Clicking a row opens its details. */
export default function MonitorList({ monitors, selectedId, busyId, onSelect, onCheck, onTogglePause, onEdit, onDelete }) {
  if (monitors.length === 0) {
    return (
      <div className="panel empty">
        <p>No websites yet.</p>
        <p className="muted">Add one to start checking whether it is up.</p>
      </div>
    );
  }

  return (
    <div className="panel table-wrap">
      <table>
        <thead>
          <tr>
            <th>Status</th>
            <th>Name</th>
            <th>Response</th>
            <th>Last checked</th>
            <th aria-label="Actions" />
          </tr>
        </thead>
        <tbody>
          {monitors.map((m) => (
            <tr
              key={m._id}
              className={m._id === selectedId ? 'selected' : ''}
              onClick={() => onSelect(m._id)}
            >
              <td>
                <StatusBadge monitor={m} />
              </td>
              <td>
                <div className="name">{m.name}</div>
                <div className="muted small url">{m.url}</div>
                {m.consecutiveFailures > 0 && m.status !== 'down' && (
                  <div className="warn small">
                    {m.consecutiveFailures} failed check{m.consecutiveFailures > 1 ? 's' : ''} in a row
                  </div>
                )}
              </td>
              <td>{formatMs(m.lastResponseTimeMs)}</td>
              <td className="muted">
                {timeAgo(m.lastCheckedAt)}
                <div className="small">every {m.intervalMinutes} min</div>
              </td>
              {/* stopPropagation: clicking a button shouldn't also select the row */}
              <td className="row-actions" onClick={(e) => e.stopPropagation()}>
                <button className="btn btn-small" onClick={() => onCheck(m)} disabled={busyId === m._id}>
                  {busyId === m._id ? 'Checking…' : 'Check now'}
                </button>
                <button className="btn btn-small" onClick={() => onTogglePause(m)}>
                  {m.isPaused ? 'Resume' : 'Pause'}
                </button>
                <button className="btn btn-small" onClick={() => onEdit(m)}>
                  Edit
                </button>
                <button className="btn btn-small btn-danger" onClick={() => onDelete(m)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
