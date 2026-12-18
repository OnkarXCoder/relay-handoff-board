import { ChevronRight, CircleAlert, ClipboardList, LoaderCircle, SearchX, UserRound } from 'lucide-react';
import { PRIORITY_LABELS, STATUS_LABELS } from '../../../shared/items.js';

const dateFormat = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

function Owner({ name }) {
  if (!name) return <span className="owner unassigned"><span className="avatar"><UserRound size={13} /></span>Unassigned</span>;

  const initials = name.split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join('').toUpperCase();
  const color = (name.codePointAt(0) + name.length) % 4;
  return <span className="owner"><span className={`avatar avatar-${color}`} aria-hidden="true">{initials}</span>{name}</span>;
}

export function ItemTable({ items, loading, error, filtered, onRetry, onReset, onCreate, onEdit }) {
  if (loading) {
    return <div className="queue-state" role="status"><LoaderCircle className="spin" size={23} /><p>Loading handoff items…</p></div>;
  }

  if (error) {
    return <div className="queue-state" role="alert"><CircleAlert size={23} /><h3>Couldn’t load the board</h3>
      <p>{error}</p><button type="button" className="button button-secondary" onClick={onRetry}>Try again</button></div>;
  }

  if (!items.length) {
    return <div className="queue-state">
      {filtered ? <SearchX size={25} /> : <ClipboardList size={25} />}
      <h3>{filtered ? 'No matching items' : 'The handoff queue is empty'}</h3>
      <p>{filtered ? 'Try a different search or clear the filters.' : 'Add the first item for your next shift.'}</p>
      <button type="button" className="button button-secondary" onClick={filtered ? onReset : onCreate}>
        {filtered ? 'Clear filters' : 'Add an item'}
      </button>
    </div>;
  }

  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label="Handoff items">
      <table>
        <thead><tr><th scope="col">Item</th><th scope="col">Priority</th><th scope="col">Status</th>
          <th scope="col">Owner</th><th scope="col">Updated</th><th scope="col" className="table-action"><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {items.map((item) => (
            <tr key={item.id}>
              <td>
                <button type="button" className="item-title" onClick={() => onEdit(item)}>{item.title}</button>
                <span className="item-service">{item.service}</span>
              </td>
              <td><span className={`priority priority-${item.priority}`}><i aria-hidden="true" />{PRIORITY_LABELS[item.priority]}</span></td>
              <td><span className={`status-chip status-${item.status}`}><i aria-hidden="true" />{STATUS_LABELS[item.status]}</span></td>
              <td><Owner name={item.owner} /></td>
              <td><time dateTime={item.updatedAt} title={new Date(item.updatedAt).toLocaleString()}>{dateFormat.format(new Date(item.updatedAt))}</time></td>
              <td className="table-action"><button type="button" className="icon-button" aria-label={`Edit ${item.title}`} onClick={() => onEdit(item)}><ChevronRight size={18} /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
