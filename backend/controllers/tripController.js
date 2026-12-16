import Trip from '../../database/models/Trip.js';
import Bus from '../../database/models/Bus.js';
import Seat from '../../database/models/Seat.js';
import SeatLock from '../../database/models/SeatLock.js';
import Booking from '../../database/models/Booking.js';
import Passenger from '../../database/models/Passenger.js';

function escapeRegex(text = '') {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function searchTrips(req, res) {
  const { origin, destination, date } = req.query;
  try {
    const filter = { is_active: true };
    if (origin && String(origin).trim()) {
      filter.origin = { $regex: escapeRegex(String(origin).trim()), $options: 'i' };
    }
    if (destination && String(destination).trim()) {
      filter.destination = { $regex: escapeRegex(String(destination).trim()), $options: 'i' };
    }

    if (date && String(date).trim()) {
      const start = new Date(String(date).trim());
      if (!Number.isNaN(start.getTime())) {
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 1);
        filter.departure_time = { $gte: start, $lt: end };
      }
    }

    const trips = await Trip.find(filter)
      .populate('bus_id', 'plate_number layout_type model company_name total_capacity')
      .sort({ departure_time: 1 })
      .lean();

    return res.json({ success: true, trips });
  } catch (err) {
    console.error('searchTrips error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

export async function getTripSeats(req, res) {
  const { id } = req.params;
  try {
    const now = new Date();
    const trip = await Trip.findById(id).populate('bus_id').lean();
    if (!trip || !trip.bus_id) {
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    const seats = await Seat.find({ bus_id: trip.bus_id._id, is_active: true })
      .sort({ seat_number: 1 })
      .lean();

    const activeLocks = await SeatLock.find({
      trip_id: id,
      status: 'LOCKED',
      expires_at: { $gt: now }
    }).lean();

    const lockedMap = new Map();
    for (const l of activeLocks) {
      lockedMap.set(l.seat_number, l.locked_gender || null);
    }

    const tripBookings = await Booking.find({
      trip_id: id,
      payment_status: { $ne: 'CANCELLED' }
    })
      .select('_id')
      .lean();

    const bookingIds = tripBookings.map(b => b._id);
    const bookedMap = new Map();

    if (bookingIds.length > 0) {
      const bookedPassengers = await Passenger.find({
        booking_id: { $in: bookingIds }
      })
        .select('seat_number gender')
        .lean();

      for (const p of bookedPassengers) {
        bookedMap.set(p.seat_number, p.gender);
      }
    }

    const enriched = seats.map(seat => {
      const isBooked = bookedMap.has(seat.seat_number);
      const isLocked = !isBooked && lockedMap.has(seat.seat_number);

      return {
        ...seat,
        lock_status: isBooked ? 'BOOKED' : isLocked ? 'LOCKED' : 'AVAILABLE',
        gender: isBooked ? bookedMap.get(seat.seat_number) : isLocked ? lockedMap.get(seat.seat_number) : null
      };
    });

    return res.json({ success: true, seats: enriched, trip });
  } catch (err) {
    console.error('getTripSeats error:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}
