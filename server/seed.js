import { connectDatabase } from './db.js';
import { seedExamples } from './demo-data.js';

let database;
try {
  database = await connectDatabase();
  const count = await seedExamples(database);
  console.log(`Added ${count} sample handoff ${count === 1 ? 'item' : 'items'}.`);
} catch (error) {
  console.error(`Could not seed sample items (${error.name}). Check your MongoDB connection.`);
  process.exitCode = 1;
} finally {
  await database?.close();
}
