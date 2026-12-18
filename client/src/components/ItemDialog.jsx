import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Trash2, X } from 'lucide-react';
import {
  DEFAULT_ITEM, ITEM_PRIORITIES, ITEM_STATUSES, ITEM_TEXT, PRIORITY_LABELS, STATUS_LABELS,
} from '../../../shared/items.js';

export function ItemDialog({ item, onClose, onSave, onDelete }) {
  const dialog = useRef(null);
  const cancelDelete = useRef(null);
  const [values, setValues] = useState(() => Object.fromEntries(
    Object.entries(DEFAULT_ITEM).map(([field, fallback]) => [field, item?.[field] ?? fallback]),
  ));
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    element.querySelector('#title').focus();
    return () => element.close();
  }, []);

  useEffect(() => {
    if (confirmDelete) cancelDelete.current.focus();
  }, [confirmDelete]);

  function change(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      if (confirmDelete) await onDelete(item.id);
      else await onSave(item, values);
    } catch (failure) {
      setError(failure);
      setPending(false);
    }
  }

  function field(name, placeholder, multiline = false) {
    const { label, required, maxLength } = ITEM_TEXT[name];
    const Input = multiline ? 'textarea' : 'input';
    const fieldError = error?.fields?.[name];
    return (
      <div className="field">
        <label htmlFor={name}>{label}{!required && <span>Optional</span>}</label>
        <Input id={name} name={name} value={values[name]} onChange={change}
          placeholder={placeholder} required={required} maxLength={maxLength}
          rows={multiline ? 4 : undefined} aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError ? `${name}-error` : undefined} />
        {fieldError && <p className="field-error" id={`${name}-error`}>{fieldError}</p>}
      </div>
    );
  }

  function select(name, label, options, labels) {
    return (
      <div className="field">
        <label htmlFor={name}>{label}</label>
        <div className="select-wrap">
          <select id={name} name={name} value={values[name]} onChange={change}>
            {options.map((option) => <option key={option} value={option}>{labels[option]}</option>)}
          </select>
          <ChevronDown size={15} aria-hidden="true" />
        </div>
      </div>
    );
  }

  function cancelConfirmation() {
    setError(null);
    setConfirmDelete(false);
  }

  const title = confirmDelete ? 'Delete handoff item?' : item ? 'Edit handoff item' : 'New handoff item';

  return (
    <dialog ref={dialog} className="item-dialog" aria-labelledby="dialog-title" onCancel={(event) => {
      event.preventDefault();
      if (!pending) confirmDelete ? cancelConfirmation() : onClose();
    }}>
      <form onSubmit={submit}>
        <header className="dialog-header">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-button" type="button" onClick={onClose} disabled={pending} aria-label="Close dialog">
            <X size={19} />
          </button>
        </header>
        <div className="dialog-body">
          {error && <div className="inline-error" role="alert">{error.message}</div>}
          {confirmDelete ? (
            <p className="delete-description">“{item.title}” will be permanently removed from the board.</p>
          ) : (
            <fieldset disabled={pending}>
              {field('title', 'Example: Review elevated API latency')}
              <div className="form-row">
                {field('service', 'Example: Payments API')}
                {field('owner', 'Example: Alex Rivera')}
              </div>
              <div className="form-row">
                {select('priority', 'Priority', ITEM_PRIORITIES, PRIORITY_LABELS)}
                {select('status', 'Status', ITEM_STATUSES, STATUS_LABELS)}
              </div>
              {field('notes', 'What should the next shift do or watch for?', true)}
            </fieldset>
          )}
        </div>
        <footer className="dialog-footer">
          {item && !confirmDelete && (
            <button type="button" className="button button-text-danger" disabled={pending} onClick={() => {
              setError(null);
              setConfirmDelete(true);
            }}><Trash2 size={16} /> Delete</button>
          )}
          <div className="dialog-actions">
            <button ref={cancelDelete} type="button" className="button button-secondary" disabled={pending}
              onClick={confirmDelete ? cancelConfirmation : onClose}>Cancel</button>
            <button type="submit" className={`button ${confirmDelete ? 'button-danger' : 'button-primary'}`} disabled={pending}>
              {confirmDelete ? (pending ? 'Deleting…' : 'Delete item') : (pending ? 'Saving…' : 'Save item')}
            </button>
          </div>
        </footer>
      </form>
    </dialog>
  );
}
