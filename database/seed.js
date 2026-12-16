import mongoose from 'mongoose';
import { connectDB } from '../backend/db.js';
import Bus from './models/Bus.js';
import Seat from './models/Seat.js';
import Trip from './models/Trip.js';

function generateSeatsForLayout(busId, layoutType, totalCapacity) {
  const seats = [];
  const colsPerRow = layoutType === '1+1+1' ? 3 : layoutType === '2+1' ? 3 : 4;
  let seatNum = 1;
  let rowIdx = 0;

  while (seatNum <= totalCapacity) {
    for (let colIdx = 0; colIdx < colsPerRow && seatNum <= totalCapacity; colIdx++) {
      seats.push({
        bus_id: busId,
        seat_number: seatNum,
        row_idx: rowIdx,
        col_idx: colIdx,
        is_active: true
      });
      seatNum++;
    }
    rowIdx++;
  }

  return seats;
}

function makeDateAt(daysOffset, hours, minutes = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  d.setHours(hours, minutes, 0, 0);
  return d;
}

async function runSeed() {
  try {
    await connectDB();

    const busesData = [
      {
        plate_number: '34 ABC 101',
        company_name: 'Pamukkale Turizm',
        model: 'Mercedes-Benz Travego 16 SHD',
        total_capacity: 39,
        layout_type: '2+1',
        is_active: true
      },
      {
        plate_number: '01 DEF 202',
        company_name: 'Metro Turizm',
        model: 'Setra S 516 HD',
        total_capacity: 44,
        layout_type: '2+2',
        is_active: true
      },
      {
        plate_number: '06 GHI 303',
        company_name: 'Kamil Koç',
        model: 'MAN Lion’s Coach',
        total_capacity: 30,
        layout_type: '1+1+1',
        is_active: true
      }
    ];

    const savedBuses = [];
    for (const b of busesData) {
      const bus = await Bus.findOneAndUpdate(
        { plate_number: b.plate_number },
        { $set: b },
        { upsert: true, returnDocument: 'after', runValidators: true }
      );
      savedBuses.push(bus);

      const existingCount = await Seat.countDocuments({ bus_id: bus._id });
      if (existingCount === 0) {
        const seatDocs = generateSeatsForLayout(bus._id, bus.layout_type, bus.total_capacity);
        await Seat.insertMany(seatDocs);
      }
    }

    const [bus21, bus22, bus111] = savedBuses;

    // رحلات اليوم (+0) والغد (+1) لتظهر فوراً عند البحث بتاريخ اليوم أو الغد
    const tripsData = [
      {
        bus_id: bus21._id,
        origin: 'İstanbul',
        destination: 'Ankara',
        departure_time: makeDateAt(0, 21, 0),
        arrival_time: makeDateAt(1, 3, 30),
        base_fare: 850,
        is_active: true
      },
      {
        bus_id: bus22._id,
        origin: 'Adana',
        destination: 'İstanbul',
        departure_time: makeDateAt(0, 22, 0),
        arrival_time: makeDateAt(1, 10, 0),
        base_fare: 1150,
        is_active: true
      },
      {
        bus_id: bus111._id,
        origin: 'İstanbul',
        destination: 'Ankara',
        departure_time: makeDateAt(1, 10, 30),
        arrival_time: makeDateAt(1, 17, 0),
        base_fare: 980,
        is_active: true
      },
      {
        bus_id: bus21._id,
        origin: 'Ankara',
        destination: 'Adana',
        departure_time: makeDateAt(1, 14, 0),
        arrival_time: makeDateAt(1, 21, 30),
        base_fare: 900,
        is_active: true
      }
    ];

    for (const t of tripsData) {
      await Trip.findOneAndUpdate(
        {
          bus_id: t.bus_id,
          origin: t.origin,
          destination: t.destination,
          departure_time: t.departure_time
        },
        { $set: t },
        { upsert: true, returnDocument: 'after', runValidators: true }
      );
    }

    console.log('Seed completed successfully: buses, seats, and trips are ready.');
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err);
    process.exit(1);
  }
}

runSeed();
