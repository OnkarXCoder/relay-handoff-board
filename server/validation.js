import { ITEM_PRIORITIES, ITEM_STATUSES, ITEM_TEXT } from '../shared/items.js';

const choices = { status: ITEM_STATUSES, priority: ITEM_PRIORITIES };

export function validateItem(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { message: 'Send a JSON object with the item fields.' };
  }

  const keys = Object.keys(body);
  if (partial && keys.length === 0) {
    return { message: 'Send at least one field to update.' };
  }
  if (keys.some((key) => !Object.hasOwn(ITEM_TEXT, key) && !Object.hasOwn(choices, key))) {
    return { message: 'The request contains an unsupported item field.' };
  }

  const data = {};
  const fields = {};

  for (const [name, { label, required, maxLength }] of Object.entries(ITEM_TEXT)) {
    if (!Object.hasOwn(body, name)) {
      if (required && !partial) fields[name] = `${label} is required.`;
      continue;
    }
    if (typeof body[name] !== 'string') {
      fields[name] = `${label} must be text.`;
      continue;
    }

    const value = body[name].trim();
    if (!value && required) fields[name] = `${label} is required.`;
    else if (value.length > maxLength) fields[name] = `${label} must be ${maxLength} characters or fewer.`;
    else data[name] = value;
  }

  for (const [name, values] of Object.entries(choices)) {
    if (!Object.hasOwn(body, name)) continue;
    if (!values.includes(body[name])) fields[name] = `Choose a valid ${name}.`;
    else data[name] = body[name];
  }

  return Object.keys(fields).length ? { message: 'Check the highlighted fields.', fields } : { data };
}
