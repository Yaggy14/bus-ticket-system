import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/bus_booking';

export async function connectDB() {
  console.log('[MongoDB] Starting connectDB with URI:', MONGODB_URI);
  console.log('[MongoDB] Mongoose version:', mongoose.version);

  try {
    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 3000,
    });

    console.log('[MongoDB] Connected to:', {
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      db: mongoose.connection.name,
      readyState: mongoose.connection.readyState,
    });
  } catch (err) {
    console.error('[MongoDB] Connection error:', err);
    process.exit(1);
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Disconnected from database.');
});

mongoose.connection.on('error', (err) => {
  console.error('[MongoDB] Runtime connection error:', err);
});