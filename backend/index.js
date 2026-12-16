import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import tripRoutes from './routes/tripRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import { startLockScheduler } from './services/lockScheduler.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/trips', tripRoutes);
app.use('/api/seats', bookingRoutes);
app.use('/api/bookings', bookingRoutes);

app.get('/api/health', (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(connected ? 200 : 503).json({
    status: connected ? 'ok' : 'unavailable', db: 'mongodb', connected,
    timestamp: new Date().toISOString()
  });
});

// Connect to MongoDB then start server
connectDB().then(() => {
  // Start Background TTL Seat Lock Scheduler (300s TTL)
  startLockScheduler();

  const server = app.listen(PORT, () => {
    console.log(`[CEN317 API] Server running on http://localhost:${server.address().port}`);
  });
}).catch(() => {
  console.error('[CEN317 API] Startup failed: MongoDB is unavailable.');
  process.exitCode = 1;
});
