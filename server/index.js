import { createApp } from './app.js';
import { connectDatabase } from './db.js';

const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || '127.0.0.1';
let database;

try {
  database = await connectDatabase();
  const server = createApp(database).listen(port, host, () => {
    console.log(`Relay is listening at http://${host}:${port}`);
  });

  server.on('error', async (error) => {
    console.error(`Could not start Relay (${error.code || error.name}).`);
    await database.close();
    process.exitCode = 1;
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      server.close(async () => {
        await database.close();
      });
    });
  }
} catch (error) {
  console.error(`Could not connect to MongoDB (${error.name}). Check MONGODB_URI and whether MongoDB is running.`);
  process.exitCode = 1;
}
