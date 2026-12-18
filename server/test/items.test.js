import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { seedExamples } from '../demo-data.js';
import { startServer, startTestApp } from './test-app.js';

const example = { title: ' Verify worker retry ', service: 'Email', notes: 'Check the dead-letter queue.' };

function send(url, path = '/api/items', method = 'GET', body) {
  return fetch(`${url}${path}`, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

test('creates, reads, updates and deletes a persisted handoff item', async (t) => {
  const { url, database } = await startTestApp(t);
  const health = await send(url, '/api/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).data.database, 'connected');

  const empty = await send(url);
  assert.equal(empty.status, 200);
  assert.deepEqual(await empty.json(), { data: [] });

  const created = await send(url, '/api/items', 'POST', example);
  assert.equal(created.status, 201);
  const { data: item } = await created.json();
  assert.equal(created.headers.get('location'), `/api/items/${item.id}`);
  assert.equal(item.title, 'Verify worker retry');
  assert.equal(item.owner, '');
  assert.equal(item.priority, 'normal');
  assert.equal(item.status, 'open');
  assert.ok(item.createdAt && item.updatedAt);
  assert.equal(item._id, undefined);

  const path = `/api/items/${item.id}`;
  const second = await send(url, '/api/items', 'POST', { ...example, title: 'Review the queue dashboard' });
  assert.equal(second.status, 201);
  const { data: other } = await second.json();
  const fetched = await send(url, path);
  assert.deepEqual((await fetched.json()).data, item);

  const changed = await send(url, path, 'PATCH', { status: 'in-progress', priority: 'high', owner: ' Maya Patel ' });
  assert.equal(changed.status, 200);
  const { data: updated } = await changed.json();
  assert.equal(updated.status, 'in-progress');
  assert.equal(updated.owner, 'Maya Patel');
  assert.equal(updated.notes, example.notes);
  assert.equal(updated.createdAt, item.createdAt);

  const items = await send(url);
  const sorted = [updated, other].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id));
  assert.deepEqual((await items.json()).data, sorted);
  const collection = database.collection('items');
  const stored = await collection.findOne({ _id: new mongoose.Types.ObjectId(item.id) });
  assert.equal(stored.status, 'in-progress');
  assert.equal(stored.priority, 'high');

  const deleted = await send(url, path, 'DELETE');
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), '');
  assert.equal(await collection.countDocuments({ _id: stored._id }), 0);
  assert.equal((await send(url, path)).status, 404);
  assert.equal((await send(url, path, 'DELETE')).status, 404);
});

test('validates item input and returns JSON errors with suitable status codes', async (t) => {
  const { url, database } = await startTestApp(t);
  const bad = await send(url, '/api/items', 'POST', {
    title: '   ', service: 12, owner: 'a'.repeat(61), priority: 'critical', status: 'closed',
  });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys((await bad.json()).error.fields).sort(), ['notes', 'owner', 'priority', 'service', 'status', 'title']);
  assert.equal(await database.collection('items').countDocuments(), 0);

  const malformed = await send(url, '/api/items', 'POST', '{');
  assert.equal(malformed.status, 400);
  assert.match((await malformed.json()).error.message, /invalid JSON/);
  assert.equal((await send(url, '/api/items', 'POST', [example])).status, 400);
  assert.equal((await send(url, '/api/items', 'POST', { ...example, createdAt: '2024-01-01' })).status, 400);
  assert.equal((await send(url, '/api/items', 'POST', { ...example, notes: 'a'.repeat(18_000) })).status, 413);
  assert.equal((await send(url, '/api/items/not-an-id')).status, 400);
  assert.equal((await send(url, '/api/unknown')).status, 404);

  const missing = `/api/items/${new mongoose.Types.ObjectId()}`;
  assert.equal((await send(url, missing, 'PATCH', {})).status, 400);
  assert.equal((await send(url, missing, 'PATCH', { status: 'resolved' })).status, 404);

  const created = await send(url, '/api/items', 'POST', example);
  const path = created.headers.get('location');
  assert.equal((await send(url, path, 'PATCH', { notes: '' })).status, 400);
  assert.equal((await send(url, path, 'PATCH', { owner: null })).status, 400);
  assert.equal((await send(url, path, 'PATCH', { owner: '' })).status, 200);
  assert.equal((await (await send(url, path)).json()).data.notes, example.notes);
});

test('editing an older item moves it to the front of the queue', async (t) => {
  const { url, database } = await startTestApp(t);
  const collection = database.collection('items');
  const older = new Date('2024-01-01T00:00:00.000Z');
  const newer = new Date('2024-01-02T00:00:00.000Z');
  const { insertedIds } = await collection.insertMany([
    { ...example, title: 'Older handoff', createdAt: older, updatedAt: older },
    { ...example, title: 'Newer handoff', createdAt: newer, updatedAt: newer },
  ]);
  const olderId = insertedIds[0];
  const newerId = insertedIds[1];

  const before = await send(url);
  assert.deepEqual((await before.json()).data.map(({ id }) => id), [String(newerId), String(olderId)]);

  const updated = await send(url, `/api/items/${olderId}`, 'PATCH', { status: 'resolved' });
  assert.equal(updated.status, 200);
  const stored = await collection.findOne({ _id: olderId });
  assert.ok(stored.updatedAt > newer);

  const after = await send(url);
  assert.deepEqual((await after.json()).data.map(({ id }) => id), [String(olderId), String(newerId)]);
});

test('reports database unavailability', async (t) => {
  const database = mongoose.createConnection();
  const url = await startServer(t, database);
  t.after(() => database.close());

  const health = await send(url, '/api/health');
  assert.equal(health.status, 503);
  assert.equal((await health.json()).data.database, 'unavailable');
  const items = await send(url);
  assert.equal(items.status, 503);
  assert.match((await items.json()).error.message, /temporarily unavailable/);
});

test('seeding twice preserves edited sample data', async (t) => {
  const { url, database } = await startTestApp(t);
  assert.equal(await seedExamples(database), 6);
  const { data: samples } = await (await send(url)).json();
  const path = `/api/items/${samples[0].id}`;
  await send(url, path, 'PATCH', { status: 'resolved' });
  assert.equal(await seedExamples(database), 0);
  assert.equal((await (await send(url, path)).json()).data.status, 'resolved');
  assert.equal((await (await send(url)).json()).data.length, 6);
});
