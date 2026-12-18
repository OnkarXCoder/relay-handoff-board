import { Router } from 'express';
import { isObjectIdOrHexString } from 'mongoose';
import { validateItem } from '../validation.js';

export function itemsRouter(Item) {
  const router = Router();

  router.param('id', (_request, response, next, id) => {
    if (!isObjectIdOrHexString(id)) {
      return response.status(400).json({ error: { message: 'Invalid item ID.' } });
    }
    next();
  });

  router.get('/', async (_request, response) => {
    const items = await Item.find().sort({ updatedAt: -1, _id: -1 });
    response.json({ data: items });
  });

  router.post('/', async (request, response) => {
    const { data, ...error } = validateItem(request.body);
    if (!data) return response.status(400).json({ error });

    const item = await Item.create(data);
    response.status(201).location(`/api/items/${item.id}`).json({ data: item });
  });

  router.get('/:id', async (request, response) => {
    const item = await Item.findById(request.params.id);
    if (!item) return itemNotFound(response);
    response.json({ data: item });
  });

  router.patch('/:id', async (request, response) => {
    const { data, ...error } = validateItem(request.body, { partial: true });
    if (!data) return response.status(400).json({ error });

    const item = await Item.findByIdAndUpdate(request.params.id, { $set: data }, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!item) return itemNotFound(response);
    response.json({ data: item });
  });

  router.delete('/:id', async (request, response) => {
    const { deletedCount } = await Item.deleteOne({ _id: request.params.id });
    if (!deletedCount) return itemNotFound(response);
    response.status(204).end();
  });

  return router;
}

function itemNotFound(response) {
  return response.status(404).json({ error: { message: 'Handoff item not found.' } });
}
