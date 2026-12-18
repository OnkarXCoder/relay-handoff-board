import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createApp } from '../app.js';
import { connectDatabase } from '../db.js';

export async function startServer(t, connection) {
  const server = createApp(connection).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, 'listening');
  return `http://127.0.0.1:${server.address().port}`;
}

export async function startTestApp(t) {
  const database = await connectDatabase(process.env.MONGODB_TEST_URI, {
    dbName: `relay_test_${randomUUID().replaceAll('-', '')}`,
  });

  try {
    const url = await startServer(t, database);
    t.after(async () => {
      try {
        await database.dropDatabase();
      } finally {
        await database.close();
      }
    });
    return { url, database };
  } catch (error) {
    await database.close();
    throw error;
  }
}
