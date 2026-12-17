import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdtemp, copyFile, writeFile, unlink, rmdir } from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryReplSet, MongoMemoryServer } from 'mongodb-memory-server-core';
import Bus from '../../database/models/Bus.js';
import Seat from '../../database/models/Seat.js';
import Trip from '../../database/models/Trip.js';
import SeatLock from '../../database/models/SeatLock.js';
import Booking from '../../database/models/Booking.js';
import Passenger from '../../database/models/Passenger.js';
import SecurityLog from '../../database/models/SecurityLog.js';
import { lockSeat, unlockSeat, confirmBooking } from '../controllers/bookingController.js';
import { searchTrips, getTripSeats } from '../controllers/tripController.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
let database;
let trip;

async function call(handler, body = {}, extras = {}) {
  const response = { statusCode: 200, status(code) { this.statusCode = code; return this; },
    json(data) { this.body = data; return this; } };
  await handler({ body, ip: '127.0.0.1', ...extras }, response);
  return response;
}

before(async () => {
  database = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(database.getUri());
  await Promise.all([Bus, Seat, Trip, SeatLock, Booking, Passenger, SecurityLog].map(model => model.init()));
});

after(async () => {
  await mongoose.disconnect();
  await database?.stop();
});

beforeEach(async () => {
  await Promise.all([Bus, Seat, Trip, SeatLock, Booking, Passenger, SecurityLog].map(model => model.deleteMany({})));
  const bus = await Bus.create({ plate_number: '34 TEST 01', model: 'Test Coach',
    company_name: 'Test Company', total_capacity: 6, layout_type: '2+1' });
  await Seat.insertMany(Array.from({ length: 6 }, (_, i) => ({ bus_id: bus._id,
    seat_number: i + 1, row_idx: Math.floor(i / 3), col_idx: i % 3 })));
  trip = await Trip.create({ bus_id: bus._id, origin: 'İstanbul', destination: 'Ankara',
    departure_time: new Date('2030-01-01T10:00:00Z'),
    arrival_time: new Date('2030-01-01T16:00:00Z'), base_fare: 850 });
});

test('company name survives storage and is included in trip search', async () => {
  const response = await call(searchTrips, {}, { query: {} });
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.trips[0].bus_id.company_name, 'Test Company');
});

test('lock gender survives storage and is returned in seat availability', async () => {
  await call(lockSeat, { trip_id: trip.id, seat_number: 2, gender: 'KADIN' });
  assert.equal((await SeatLock.findOne({ trip_id: trip.id, seat_number: 2 })).locked_gender, 'KADIN');
  const response = await call(getTripSeats, {}, { params: { id: trip.id } });
  assert.equal(response.body.seats[1].gender, 'KADIN');
  assert.equal(response.body.seats[1].lock_status, 'LOCKED');
});

test('2+1 pairs columns 1 and 2 and leaves column 0 independent', async () => {
  await call(lockSeat, { trip_id: trip.id, seat_number: 2, gender: 'KADIN' });
  const single = await call(lockSeat, { trip_id: trip.id, seat_number: 1, gender: 'ERKEK' });
  assert.equal(single.statusCode, 200);
  const conflict = await call(lockSeat, { trip_id: trip.id, seat_number: 3, gender: 'ERKEK' });
  assert.equal(conflict.statusCode, 409);
  const sameGender = await call(lockSeat, { trip_id: trip.id, seat_number: 3, gender: 'KADIN' });
  assert.equal(sameGender.statusCode, 200);
});

test('1+1+1 has no adjacent-seat gender restriction', async () => {
  await Bus.updateOne({ _id: trip.bus_id }, { $set: { layout_type: '1+1+1' } });
  await call(lockSeat, { trip_id: trip.id, seat_number: 1, gender: 'KADIN' });
  const response = await call(lockSeat, { trip_id: trip.id, seat_number: 2, gender: 'ERKEK' });
  assert.equal(response.statusCode, 200);
});

test('2+2 uses physical columns even if a seat is missing in a partial row', async () => {
  await Bus.updateOne({ _id: trip.bus_id }, { $set: { layout_type: '2+2' } });
  await Seat.deleteMany({ bus_id: trip.bus_id });
  await Seat.insertMany([0, 2, 3].map(col => ({ bus_id: trip.bus_id,
    seat_number: col + 1, row_idx: 0, col_idx: col })));
  await call(lockSeat, { trip_id: trip.id, seat_number: 3, gender: 'KADIN' });
  const acrossAisle = await call(lockSeat, { trip_id: trip.id, seat_number: 1, gender: 'ERKEK' });
  assert.equal(acrossAisle.statusCode, 200);
  const adjacent = await call(lockSeat, { trip_id: trip.id, seat_number: 4, gender: 'ERKEK' });
  assert.equal(adjacent.statusCode, 409);
});

test('unlock clears gender and an expired lock can be reused without stale gender', async () => {
  const locked = await call(lockSeat, { trip_id: trip.id, seat_number: 2, gender: 'KADIN' });
  await call(unlockSeat, { trip_id: trip.id, seat_number: 2, lock_token: locked.body.lockToken });
  assert.equal((await SeatLock.findOne({ trip_id: trip.id, seat_number: 2 })).locked_gender, null);
  await SeatLock.updateOne({ trip_id: trip.id, seat_number: 2 },
    { $set: { status: 'LOCKED', locked_gender: 'KADIN', expires_at: new Date(Date.now() - 1000) } });
  await call(lockSeat, { trip_id: trip.id, seat_number: 2 });
  assert.equal((await SeatLock.findOne({ trip_id: trip.id, seat_number: 2 })).locked_gender, null);
});

const passenger = (seatNumber, gender) => ({ seatNumber, gender, fullName: 'Test Passenger',
  tcNo: '10000000146', phone: '5551234567', email: 'test@example.com' });

test('booking transaction saves passengers and marks their seats booked', async () => {
  await call(lockSeat, { trip_id: trip.id, seat_number: 1, gender: 'ERKEK' });
  await call(lockSeat, { trip_id: trip.id, seat_number: 2, gender: 'KADIN' });
  const response = await call(confirmBooking, { trip_id: trip.id, total_amount: 1700,
    passengers: [passenger(1, 'ERKEK'), passenger(2, 'KADIN')] });
  assert.equal(response.statusCode, 200, JSON.stringify(response.body));
  assert.equal(await Booking.countDocuments(), 1);
  assert.equal(await Passenger.countDocuments(), 2);
  const seats = await call(getTripSeats, {}, { params: { id: trip.id } });
  assert.equal(seats.body.seats[0].lock_status, 'BOOKED');
});

test('booking rejects opposite genders in the double pair without partial writes', async () => {
  const response = await call(confirmBooking, { trip_id: trip.id, total_amount: 1700,
    passengers: [passenger(2, 'ERKEK'), passenger(3, 'KADIN')] });
  assert.equal(response.statusCode, 409);
  assert.equal(await Booking.countDocuments(), 0);
  assert.equal(await Passenger.countDocuments(), 0);
});

test('invalid passenger data rolls back booking and passenger writes', async () => {
  const response = await call(confirmBooking, { trip_id: trip.id, total_amount: 850,
    passengers: [{ ...passenger(1, 'ERKEK'), fullName: '' }] });
  assert.equal(response.statusCode, 500);
  assert.equal(await Booking.countDocuments(), 0);
  assert.equal(await Passenger.countDocuments(), 0);
});

test('configuration loads its own .env even when launched from another directory', async () => {
  // A copy beside an isolated .env avoids reading or changing the user's settings.
  const temp = await mkdtemp(path.join(root, 'backend/tests/config-'));
  try {
    await copyFile(path.join(root, 'backend/config.js'), path.join(temp, 'config.js'));
    const expected = 'mongodb://127.0.0.1:27017/config_test';
    await writeFile(path.join(temp, '.env'), `MONGODB_URI=${expected}\n`);
    const env = { ...process.env };
    delete env.MONGODB_URI;
    const script = `import { MONGODB_URI } from ${JSON.stringify(pathToFileURL(path.join(temp, 'config.js')).href)}; console.log(MONGODB_URI);`;
    const { stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '-e', script],
      { cwd: path.join(root, 'database'), env, timeout: 10000 });
    assert.equal(stdout.trim().split(/\r?\n/).at(-1), expected);
  } finally {
    await unlink(path.join(temp, 'config.js')).catch(() => {});
    await unlink(path.join(temp, '.env')).catch(() => {});
    await rmdir(temp);
  }
});

test('API refuses standalone MongoDB before listening for booking requests', async () => {
  const standalone = await MongoMemoryServer.create();
  try {
    await assert.rejects(
      promisify(execFile)(process.execPath, ['backend/index.js'], {
        cwd: root, env: { ...process.env, MONGODB_URI: standalone.getUri(), PORT: '0' }, timeout: 15000
      }),
      error => error.code === 1 && /transactions require a writable MongoDB replica set/.test(error.stderr)
        && !/Server running on/.test(error.stdout)
    );
  } finally { await standalone.stop(); }
});

test('seed uses MONGODB_URI from either root or database directory and is repeatable', async () => {
  const uri = database.getUri('seed_test');
  for (const cwd of [root, fileURLToPath(new URL('../../database/', import.meta.url)),
    fileURLToPath(new URL('../', import.meta.url))]) {
    await promisify(execFile)(process.execPath, [fileURLToPath(new URL('../../database/seed.js', import.meta.url))],
      { cwd, env: { ...process.env, MONGODB_URI: uri, MONGO_URI: '' }, timeout: 15000 });
  }
  const seeded = mongoose.connection.useDb('seed_test');
  assert.equal(await seeded.collection('buses').countDocuments(), 3);
  assert.equal(await seeded.collection('seats').countDocuments(), 113);
  assert.equal(await seeded.collection('trips').countDocuments(), 4);
  assert.equal(await seeded.collection('buses').countDocuments({ company_name: { $type: 'string' } }), 3);
});

test('API starts with the shared database connection and serves HTTP requests', async () => {
  const child = spawn(process.execPath, ['backend/index.js'], { cwd: root,
    env: { ...process.env, MONGODB_URI: database.getUri(), PORT: '0' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const baseUrl = await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => reject(new Error('API startup timed out')), 10000);
      child.stdout.on('data', chunk => {
        output += chunk;
        const match = output.match(/Server running on (http:\/\/localhost:\d+)/);
        if (match) { clearTimeout(timer); resolve(match[1]); }
      });
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('exit', code => { clearTimeout(timer); reject(new Error(`API exited: ${code}`)); });
      child.stderr.on('data', () => {});
    });
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    assert.equal((await health.json()).connected, true);
    const search = await fetch(`${baseUrl}/api/trips/search`);
    const payload = await search.json();
    assert.equal(payload.trips[0].bus_id.company_name, 'Test Company');
    const locked = await fetch(`${baseUrl}/api/seats/lock`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trip_id: trip.id, seat_number: 2, gender: 'KADIN' })
    });
    assert.equal(locked.status, 200);
    const conflict = await fetch(`${baseUrl}/api/seats/lock`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trip_id: trip.id, seat_number: 3, gender: 'ERKEK' })
    });
    assert.equal(conflict.status, 409);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  }
});
