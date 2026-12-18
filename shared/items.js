export const ITEM_STATUSES = ['open', 'in-progress', 'resolved'];
export const ITEM_PRIORITIES = ['urgent', 'high', 'normal'];

export const STATUS_LABELS = {
  open: 'Open',
  'in-progress': 'In progress',
  resolved: 'Resolved',
};

export const PRIORITY_LABELS = {
  urgent: 'Urgent',
  high: 'High',
  normal: 'Normal',
};

export const ITEM_TEXT = {
  title: { label: 'Title', maxLength: 100, required: true },
  service: { label: 'Service', maxLength: 60, required: true },
  owner: { label: 'Owner', maxLength: 60 },
  notes: { label: 'Next step', maxLength: 600, required: true },
};

export const DEFAULT_ITEM = {
  title: '',
  service: '',
  owner: '',
  notes: '',
  status: 'open',
  priority: 'normal',
};
