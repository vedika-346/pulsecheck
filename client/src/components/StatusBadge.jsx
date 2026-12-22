const LABELS = { up: 'Up', down: 'Down', pending: 'Pending', paused: 'Paused' };

/** Coloured pill showing a monitor's state. Paused wins over the last known status. */
export default function StatusBadge({ monitor }) {
  const state = monitor.isPaused ? 'paused' : monitor.status;
  return (
    <span className={`badge badge-${state}`}>
      <span className="dot" aria-hidden="true" />
      {LABELS[state]}
    </span>
  );
}
