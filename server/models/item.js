import { Schema } from 'mongoose';
import { DEFAULT_ITEM, ITEM_PRIORITIES, ITEM_STATUSES, ITEM_TEXT } from '../../shared/items.js';

const textFields = Object.fromEntries(
  Object.entries(ITEM_TEXT).map(([name, rules]) => [name, {
    type: String,
    trim: true,
    required: Boolean(rules.required),
    maxlength: rules.maxLength,
    default: DEFAULT_ITEM[name],
  }]),
);

const itemSchema = new Schema({
  ...textFields,
  status: { type: String, enum: ITEM_STATUSES, default: DEFAULT_ITEM.status, required: true },
  priority: { type: String, enum: ITEM_PRIORITIES, default: DEFAULT_ITEM.priority, required: true },
}, {
  timestamps: true,
  versionKey: false,
  toJSON: {
    transform(_document, item) {
      item.id = item._id.toString();
      delete item._id;
      return item;
    },
  },
});

itemSchema.index({ updatedAt: -1, _id: -1 });

export function createItemModel(connection) {
  return connection.model('Item', itemSchema);
}
