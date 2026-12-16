import crypto from 'crypto';
import mongoose from 'mongoose';
import SeatLock from '../../database/models/SeatLock.js';
import Seat from '../../database/models/Seat.js';
import Trip from '../../database/models/Trip.js';
import Booking from '../../database/models/Booking.js';
import Passenger from '../../database/models/Passenger.js';
import SecurityLog from '../../database/models/SecurityLog.js';

const LOCK_TTL_SECONDS = Number(process.env.SEAT_LOCK_TTL_SECONDS) || 300;
const VALID_GENDERS = new Set(['ERKEK', 'KADIN']);

function normalizeGender(gender) {
  if (!gender || typeof gender !== 'string') return null;
  const upper = gender.trim().toUpperCase();
  return VALID_GENDERS.has(upper) ? upper : null;
}

function getAdjacentSeatsInRow(rowSeats, targetSeat, layoutType) {
  const sameRow = rowSeats.filter(s => s.row_idx === targetSeat.row_idx);

  if (layoutType === '1+1+1') {
    return [];
  }

  const sortedByCol = [...sameRow].sort((a, b) => a.col_idx - b.col_idx);
  const idx = sortedByCol.findIndex(s => s.seat_number === targetSeat.seat_number);
  if (idx === -1) return [];

  if (layoutType === '2+2') {
    const pairIndex = Math.floor(targetSeat.col_idx / 2);
    return sameRow.filter(s => Math.floor(s.col_idx / 2) === pairIndex && s.seat_number !== targetSeat.seat_number);
  }

  if (layoutType === '2+1') {
    // UI: column 0 is single; columns 1 and 2 form the double pair.
    const doubleSide = sortedByCol.filter(s => s.col_idx === 1 || s.col_idx === 2);
    if (doubleSide.some(s => s.seat_number === targetSeat.seat_number)) {
      return doubleSide.filter(s => s.seat_number !== targetSeat.seat_number);
    }
    return [];
  }

  return [];
}

async function getSeatGenderMap(tripId, now = new Date()) {
  const genderBySeat = new Map();

  const tripBookings = await Booking.find({
    trip_id: tripId,
    payment_status: { $ne: 'CANCELLED' }
  })
    .select('_id')
    .lean();

  const bookingIds = tripBookings.map(b => b._id);
  if (bookingIds.length > 0) {
    const passengers = await Passenger.find({ booking_id: { $in: bookingIds } })
      .select('seat_number gender')
      .lean();
    for (const p of passengers) {
      if (p.seat_number != null && p.gender) {
        genderBySeat.set(p.seat_number, p.gender);
      }
    }
  }

  const activeLocks = await SeatLock.find({
    trip_id: tripId,
    status: 'LOCKED',
    expires_at: { $gt: now }
  })
    .select('seat_number locked_gender')
    .lean();

  for (const l of activeLocks) {
    if (l.seat_number != null && l.locked_gender && !genderBySeat.has(l.seat_number)) {
      genderBySeat.set(l.seat_number, l.locked_gender);
    }
  }

  return genderBySeat;
}

function checkGenderCompatibility(adjacentSeats, genderBySeat, candidateGender) {
  if (!candidateGender) return { ok: true };

  for (const adj of adjacentSeats) {
    const adjGender = genderBySeat.get(adj.seat_number);
    if (adjGender && adjGender !== candidateGender) {
      return {
        ok: false,
        message: `Seat adjacent to seat ${adj.seat_number} is reserved for ${adjGender}.`
      };
    }
  }
  return { ok: true };
}

export async function lockSeat(req, res) {
  const { trip_id, seat_number, gender } = req.body;
  if (!trip_id || seat_number == null) {
    return res.status(400).json({
      success: false,
      message: 'trip_id and seat_number are required.'
    });
  }

  const normalizedGender = gender != null ? normalizeGender(gender) : null;
  if (gender != null && !normalizedGender) {
    return res.status(400).json({
      success: false,
      message: 'Invalid gender. Allowed values are ERKEK or KADIN.'
    });
  }

  try {
    const now = new Date();
    const expiresAt = new Date(now.getTime() + LOCK_TTL_SECONDS * 1000);
    const lockToken = crypto.randomBytes(16).toString('hex');

    const tripBookings = await Booking.find({
      trip_id,
      payment_status: { $ne: 'CANCELLED' }
    })
      .select('_id')
      .lean();

    if (tripBookings.length > 0) {
      const alreadyBooked = await Passenger.findOne({
        booking_id: { $in: tripBookings.map(b => b._id) },
        seat_number
      }).lean();

      if (alreadyBooked) {
        return res.status(409).json({
          success: false,
          message: 'Seat is already booked.'
        });
      }
    }

    const existing = await SeatLock.findOne({
      trip_id,
      seat_number,
      status: 'LOCKED',
      expires_at: { $gt: now }
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'Seat is currently locked by another customer. Please try another seat.'
      });
    }

    if (normalizedGender) {
      const trip = await Trip.findById(trip_id).populate('bus_id').lean();
      if (trip && trip.bus_id) {
        const busSeats = await Seat.find({ bus_id: trip.bus_id._id, is_active: true }).lean();
        const targetSeat = busSeats.find(s => s.seat_number === Number(seat_number));
        if (targetSeat) {
          const adjacent = getAdjacentSeatsInRow(busSeats, targetSeat, trip.bus_id.layout_type);
          const genderMap = await getSeatGenderMap(trip_id, now);
          const compat = checkGenderCompatibility(adjacent, genderMap, normalizedGender);
          if (!compat.ok) {
            return res.status(409).json({
              success: false,
              message: compat.message
            });
          }
        }
      }
    }

    const updateFields = {
      lock_token: lockToken,
      status: 'LOCKED',
      expires_at: expiresAt,
      locked_gender: normalizedGender
    };

    const lock = await SeatLock.findOneAndUpdate(
      { trip_id, seat_number },
      { $set: updateFields },
      { upsert: true, returnDocument: 'after', runValidators: true }
    );

    await SecurityLog.create({
      event_type: 'SEAT_LOCKED',
      details: { trip_id, seat_number, lock_token: lockToken, gender: normalizedGender },
      ip_address: req.ip
    });

    return res.json({
      success: true,
      lockToken,
      expiresAt: lock.expires_at,
      ttlSeconds: LOCK_TTL_SECONDS
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

export async function unlockSeat(req, res) {
  const { trip_id, seat_number, lock_token } = req.body;
  try {
    await SeatLock.findOneAndUpdate(
      { trip_id, seat_number, lock_token },
      { $set: { status: 'RELEASED', locked_gender: null } }
    );
    return res.json({ success: true, message: 'Seat released successfully.' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

export async function confirmBooking(req, res) {
  const { trip_id, passengers, total_amount } = req.body;
  if (!trip_id || !Array.isArray(passengers) || passengers.length === 0 || total_amount == null) {
    return res.status(400).json({
      success: false,
      message: 'trip_id, passengers array, and total_amount are required.'
    });
  }

  const normalizedPassengers = [];
  for (const p of passengers) {
    const g = normalizeGender(p.gender);
    if (!g) {
      return res.status(400).json({
        success: false,
        message: `Invalid gender for passenger ${p.fullName || p.seatNumber}. Must be ERKEK or KADIN.`
      });
    }
    normalizedPassengers.push({
      ...p,
      seatNumber: Number(p.seatNumber),
      gender: g
    });
  }

  const pnrCode = 'PNR-' + Math.floor(100000 + Math.random() * 900000);
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const trip = await Trip.findById(trip_id).populate('bus_id').session(session).lean();
    if (!trip || !trip.bus_id) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ success: false, message: 'Trip or bus not found.' });
    }

    const busSeats = await Seat.find({ bus_id: trip.bus_id._id, is_active: true })
      .session(session)
      .lean();
    const genderMap = await getSeatGenderMap(trip_id, new Date());

    for (const np of normalizedPassengers) {
      genderMap.set(np.seatNumber, np.gender);
    }

    for (const np of normalizedPassengers) {
      const targetSeat = busSeats.find(s => s.seat_number === np.seatNumber);
      if (targetSeat) {
        const adjacent = getAdjacentSeatsInRow(busSeats, targetSeat, trip.bus_id.layout_type);
        for (const adj of adjacent) {
          const adjGender = genderMap.get(adj.seat_number);
          if (adjGender && adjGender !== np.gender) {
            await session.abortTransaction();
            session.endSession();
            return res.status(409).json({
              success: false,
              message: `Gender conflict between seat ${np.seatNumber} (${np.gender}) and adjacent seat ${adj.seat_number} (${adjGender}).`
            });
          }
        }
      }
    }

    const [booking] = await Booking.create(
      [{ trip_id, pnr_code: pnrCode, total_amount, payment_status: 'CONFIRMED' }],
      { session }
    );

    const passengerDocs = normalizedPassengers.map(p => ({
      booking_id: booking._id,
      seat_number: p.seatNumber,
      full_name: p.fullName,
      tc_no: p.tcNo,
      gender: p.gender,
      phone: p.phone,
      email: p.email
    }));
    await Passenger.insertMany(passengerDocs, { session });

    for (const p of normalizedPassengers) {
      await SeatLock.findOneAndUpdate(
        { trip_id, seat_number: p.seatNumber },
        { $set: { status: 'COMMITTED' } },
        { session }
      );
    }

    await session.commitTransaction();
    session.endSession();

    await SecurityLog.create({
      event_type: 'BOOKING_CONFIRMED',
      details: { pnr_code: pnrCode, trip_id, seat_count: normalizedPassengers.length },
      ip_address: req.ip
    });

    return res.json({ success: true, pnrCode, bookingId: booking._id });
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    return res.status(500).json({ success: false, error: err.message });
  }
}

export async function validatePassenger(req, res) {
  const { tc_no } = req.body;
  if (!tc_no || !/^\d{11}$/.test(tc_no) || tc_no[0] === '0') {
    return res.status(400).json({ success: false, message: 'Invalid T.C. ID format.' });
  }
  const digits = tc_no.split('').map(Number);
  const oddSum = digits[0] + digits[2] + digits[4] + digits[6] + digits[8];
  const evenSum = digits[1] + digits[3] + digits[5] + digits[7];
  const d10 = ((oddSum * 7 - evenSum) % 10 + 10) % 10;
  if (d10 !== digits[9]) {
    return res.status(400).json({ success: false, message: 'T.C. ID failed algorithmic parity check.' });
  }
  const sumFirst10 = digits.slice(0, 10).reduce((a, b) => a + b, 0);
  if (sumFirst10 % 10 !== digits[10]) {
    return res.status(400).json({ success: false, message: 'T.C. ID failed sum check.' });
  }
  return res.json({ success: true, message: 'T.C. ID is valid.' });
}
