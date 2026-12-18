import { useEffect, useState } from 'react';
import {
  ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronRight, CircleCheck, Clock3, Inbox,
  LayoutGrid, ListChecks, Plus, Radio, Search, X,
} from 'lucide-react';
import { ITEM_PRIORITIES, ITEM_STATUSES, PRIORITY_LABELS, STATUS_LABELS } from '../../shared/items.js';
import { itemsApi } from './api/items.js';
import { ItemDialog } from './components/ItemDialog.jsx';
import { ItemTable } from './components/ItemTable.jsx';

const today = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric' });
const metrics = [
  { status: 'all', label: 'Total items', icon: ListChecks, color: 'violet' },
  { status: 'open', label: 'Open', icon: Inbox, color: 'blue' },
  { status: 'in-progress', label: 'In progress', icon: Clock3, color: 'amber' },
  { status: 'resolved', label: 'Resolved', icon: CircleCheck, color: 'green' },
];

export function App() {
  const [items, setItems] = useState([]);
  const [load, setLoad] = useState({ loading: true, error: null });
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState('all');
  const [priority, setPriority] = useState('all');
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    itemsApi.list(controller.signal).then((list) => {
      setItems(list);
      setLoad({ loading: false, error: null });
    }).catch((error) => {
      if (error.name !== 'AbortError') setLoad({ loading: false, error: error.message });
    });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const counts = { all: items.length, open: 0, 'in-progress': 0, resolved: 0 };
  for (const item of items) counts[item.status] += 1;
  const query = search.trim().toLowerCase();
  const filtered = Boolean(query || status !== 'all' || priority !== 'all');
  const visible = items.filter((item) => (
    (status === 'all' || item.status === status) &&
    (priority === 'all' || item.priority === priority) &&
    (!query || [item.title, item.service, item.owner, item.notes].some((text) => text.toLowerCase().includes(query)))
  ));

  function resetFilters() {
    setStatus('all');
    setPriority('all');
    setSearch('');
  }

  function retry() {
    setLoad({ loading: true, error: null });
    setAttempt((current) => current + 1);
  }

  async function save(item, values) {
    const saved = item ? await itemsApi.update(item.id, values) : await itemsApi.create(values);
    setItems((current) => [saved, ...current.filter(({ id }) => id !== saved.id)]);
    if (!item) resetFilters();
    setEditor(null);
    setNotice(item ? 'Handoff item updated' : 'Handoff item added');
  }

  async function remove(id) {
    await itemsApi.remove(id);
    setItems((current) => current.filter((item) => item.id !== id));
    setEditor(null);
    setNotice('Handoff item deleted');
  }

  function openNewItem() { setEditor({ item: null }); }

  return (
    <div className="workspace">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Relay home">
          <span className="brand-icon"><Radio size={23} strokeWidth={2} /></span>
          <span><strong>Relay</strong><small>Shift handoffs</small></span>
        </a>
        <nav aria-label="Workspace" className="sidebar-nav">
          <p>Workspace</p>
          <a href="/" aria-current="page" className="sidebar-link"><LayoutGrid size={18} />Handoff board</a>
        </nav>
        <div className="sidebar-footer">
          <span className={`connection-dot ${load.loading ? 'loading' : load.error ? 'offline' : ''}`} />
          {load.loading ? 'Connecting…' : load.error ? 'API unavailable' : 'API connected'}
        </div>
      </aside>

      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={13} /><strong>Handoff board</strong></div>
          <div className="today"><CalendarDays size={16} />{today.format(new Date())}</div>
        </header>

        <main className="content">
          <section className="hero" aria-labelledby="board-title">
            <div className="hero-copy">
              <h1 id="board-title">Handoff board</h1>
              <p>Track operational issues and give the next shift a clear plan.</p>
            </div>
            <button className="button button-hero" type="button" onClick={openNewItem} disabled={load.loading || Boolean(load.error)}>
              <Plus size={19} /> New handoff item
            </button>
          </section>

          <section className="metrics" aria-label="Handoff summary">
            {metrics.map(({ status: metricStatus, icon: Icon, label, color }) => (
              <button key={metricStatus} type="button" className="metric" onClick={() => setStatus(metricStatus)}
                aria-pressed={status === metricStatus} aria-label={`${label}: ${load.loading || load.error ? 'unavailable' : counts[metricStatus]}`}>
                <span className={`metric-icon ${color}`}><Icon size={21} strokeWidth={1.8} /></span>
                <span className="metric-copy"><span>{label}</span><strong>{load.loading || load.error ? '—' : counts[metricStatus]}</strong></span>
                <ArrowUpRight className="metric-arrow" size={15} aria-hidden="true" />
              </button>
            ))}
          </section>

          <section className="queue" aria-labelledby="queue-title">
            <div className="queue-heading">
              <div><h2 id="queue-title">Handoff queue</h2><p>Search and manage items across shifts.</p></div>
              <div className="search-box">
                <Search size={17} aria-hidden="true" />
                <input type="search" aria-label="Search handoff items" placeholder="Search items…" value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
            </div>

            <div className="queue-controls">
              <div className="filter-tabs" role="group" aria-label="Filter by status">
                {['all', ...ITEM_STATUSES].map((option) => (
                  <button key={option} type="button" aria-pressed={status === option} onClick={() => setStatus(option)}>
                    {option === 'all' ? 'All items' : STATUS_LABELS[option]}
                    {!load.loading && !load.error && <span className="tab-count" aria-hidden="true">{counts[option]}</span>}
                  </button>
                ))}
              </div>
              <div className="select-wrap priority-filter">
                <select value={priority} aria-label="Filter by priority" onChange={(event) => setPriority(event.target.value)}>
                  <option value="all">All priorities</option>
                  {ITEM_PRIORITIES.map((option) => <option key={option} value={option}>{PRIORITY_LABELS[option]}</option>)}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </div>
            </div>

            <ItemTable items={visible} {...load} filtered={filtered} onRetry={retry} onReset={resetFilters}
              onCreate={openNewItem} onEdit={(item) => setEditor({ item })} />

            {!load.loading && !load.error && items.length > 0 && (
              <footer className="queue-footer" aria-live="polite">
                Showing {visible.length} of {items.length} {items.length === 1 ? 'item' : 'items'}
              </footer>
            )}
          </section>
        </main>
      </div>

      {editor && <ItemDialog item={editor.item} onClose={() => setEditor(null)} onSave={save} onDelete={remove} />}
      <div className="notice-region" role="status">
        {notice && <div className="notice"><Check size={17} />{notice}
          <button className="icon-button" type="button" aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={16} /></button>
        </div>}
      </div>
    </div>
  );
}
