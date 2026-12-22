import { formatMs } from '../utils/format';

/** The row of totals at the top of the page. */
export default function SummaryCards({ summary }) {
  if (!summary) return null;
  const cards = [
    { label: 'Monitors', value: summary.total },
    { label: 'Up', value: summary.up, tone: 'up' },
    { label: 'Down', value: summary.down, tone: 'down' },
    { label: 'Paused', value: summary.paused },
    { label: 'Avg response', value: formatMs(summary.avgResponseTimeMs) },
  ];
  return (
    <div className="summary">
      {cards.map((c) => (
        <div key={c.label} className={`card ${c.tone ? `card-${c.tone}` : ''}`}>
          <div className="card-value">{c.value}</div>
          <div className="card-label">{c.label}</div>
        </div>
      ))}
    </div>
  );
}
