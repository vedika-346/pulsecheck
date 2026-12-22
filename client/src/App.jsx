import { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import SummaryCards from './components/SummaryCards';
import MonitorList from './components/MonitorList';
import MonitorForm from './components/MonitorForm';
import MonitorDetail from './components/MonitorDetail';

const REFRESH_MS = 15000; // the scheduler updates results in the background, so poll for them

export default function App() {
  const [monitors, setMonitors] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [formMode, setFormMode] = useState(null); // null | 'add' | monitor being edited
  const [selectedId, setSelectedId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const load = useCallback(async () => {
    try {
      const [list, sum] = await Promise.all([api.listMonitors(), api.getSummary()]);
      setMonitors(list);
      setSummary(sum);
      setError('');
      setRefreshKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  // Show a short message that disappears by itself
  const flash = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 3000);
  };

  const handleSave = async (data) => {
    if (formMode === 'add') {
      const created = await api.createMonitor(data);
      flash(`Added ${created.name}. Checking it now…`);
      setSelectedId(created._id);
      setFormMode(null);
      await api.checkNow(created._id).catch(() => {}); // first result straight away
    } else {
      await api.updateMonitor(formMode._id, data);
      flash('Changes saved');
      setFormMode(null);
    }
    load();
  };

  const handleCheck = async (m) => {
    setBusyId(m._id);
    try {
      const { result } = await api.checkNow(m._id);
      flash(result.ok ? `${m.name} responded in ${result.responseTimeMs} ms` : `${m.name} failed: ${result.error}`);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handleTogglePause = async (m) => {
    try {
      await api.updateMonitor(m._id, { isPaused: !m.isPaused });
      flash(m.isPaused ? `Resumed ${m.name}` : `Paused ${m.name}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (m) => {
    if (!window.confirm(`Delete "${m.name}" and all its check history?`)) return;
    try {
      await api.deleteMonitor(m._id);
      if (selectedId === m._id) setSelectedId(null);
      flash(`Deleted ${m.name}`);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="app">
      <header>
        <div>
          <h1>
            <span className="logo" aria-hidden="true">●</span> PulseCheck
          </h1>
          <p className="muted">Know when your websites go down. Before your users do.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setFormMode('add')}>
          + Add website
        </button>
      </header>

      {error && (
        <div className="alert" role="alert">
          {error} <button className="link" onClick={load}>Retry</button>
        </div>
      )}
      {notice && <div className="toast" role="status">{notice}</div>}

      <SummaryCards summary={summary} />

      {formMode && (
        <div className="modal-backdrop" onClick={() => setFormMode(null)}>
          <div onClick={(e) => e.stopPropagation()}>
            <MonitorForm
              key={formMode === 'add' ? 'add' : formMode._id}
              initial={formMode === 'add' ? undefined : formMode}
              onSubmit={handleSave}
              onCancel={() => setFormMode(null)}
            />
          </div>
        </div>
      )}

      <main className={selectedId ? 'with-detail' : ''}>
        {loading ? (
          <div className="panel"><p className="muted">Loading monitors…</p></div>
        ) : (
          <MonitorList
            monitors={monitors}
            selectedId={selectedId}
            busyId={busyId}
            onSelect={setSelectedId}
            onCheck={handleCheck}
            onTogglePause={handleTogglePause}
            onEdit={(m) => setFormMode(m)}
            onDelete={handleDelete}
          />
        )}
        {selectedId && (
          <MonitorDetail id={selectedId} refreshKey={refreshKey} onClose={() => setSelectedId(null)} />
        )}
      </main>

      <footer className="muted small">
        A site is marked <strong>Down</strong> only after 3 failed checks in a row, so one network blip doesn't
        cause a false alarm. Results refresh every {REFRESH_MS / 1000}s.
      </footer>
    </div>
  );
}
