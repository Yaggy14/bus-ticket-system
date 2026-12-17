import mongoose from 'mongoose';
import { MONGODB_URI } from './config.js';

export async function connectDB() {
  console.log('[MongoDB] Mongoose version:', mongoose.version);

  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 3000,
    });

    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (!hello.setName || !hello.isWritablePrimary) {
      await mongoose.disconnect();
      throw new Error('Booking transactions require a writable MongoDB replica set. Run npm run db:up for local rs0 on 27018.');
    }

    console.log('[MongoDB] Connected to:', {
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      db: mongoose.connection.name,
      readyState: mongoose.connection.readyState,
    });
  } catch (err) {
    console.error('[MongoDB] Connection error:', err);
    throw err;
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Disconnected from database.');
});

mongoose.connection.on('error', (err) => {
  console.error('[MongoDB] Runtime connection error:', err);
});
