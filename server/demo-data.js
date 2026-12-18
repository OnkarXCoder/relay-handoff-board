import { Types } from 'mongoose';
import { createItemModel } from './models/item.js';

const examples = [
  {
    title: 'Investigate elevated checkout latency', service: 'Checkout API', owner: 'Maya Patel',
    priority: 'urgent', status: 'open', daysAgo: 0,
    notes: 'Check the p95 latency dashboard and compare it with the latest deployment. Add a note here if latency stays above 800 ms for 15 minutes.',
  },
  {
    title: 'Review failed nightly backups', service: 'Data platform', owner: 'Jordan Lee',
    priority: 'high', status: 'in-progress', daysAgo: 0,
    notes: 'Verify that the retry completed for the reporting database. Compare the backup size against yesterday’s successful run.',
  },
  {
    title: 'Confirm certificate renewal', service: 'Edge gateway', owner: 'Alex Rivera',
    priority: 'high', status: 'open', daysAgo: 1,
    notes: 'Confirm the replacement certificate is served from the staging endpoint before scheduling the production rollout.',
  },
  {
    title: 'Follow up on delayed email jobs', service: 'Notifications', owner: 'Sam Okafor',
    priority: 'normal', status: 'in-progress', daysAgo: 1,
    notes: 'Watch the queue depth after the worker restart. Record the time it returns to the usual range.',
  },
  {
    title: 'Verify webhook retry limits', service: 'Integrations', owner: '',
    priority: 'normal', status: 'open', daysAgo: 2,
    notes: 'Check the staging configuration against the documented retry policy and assign a follow-up if the values differ.',
  },
  {
    title: 'Close the staging cache alert', service: 'Platform', owner: 'Jordan Lee',
    priority: 'normal', status: 'resolved', daysAgo: 3,
    notes: 'Memory usage returned to baseline after the cleanup. The alert has remained clear for a full shift.',
  },
];

export async function seedExamples(connection) {
  const Item = createItemModel(connection);
  const currentTime = Date.now();

  const result = await Item.bulkWrite(examples.map(({ daysAgo, ...item }, index) => {
    const id = new Types.ObjectId(`72656c61790000000000000${index + 1}`);
    const updatedAt = new Date(currentTime - daysAgo * 86_400_000 - index * 60_000);
    return { updateOne: {
      filter: { _id: id },
      update: { $setOnInsert: { ...item, createdAt: updatedAt, updatedAt } },
      upsert: true,
      timestamps: false,
    } };
  }));

  return result.upsertedCount;
}
