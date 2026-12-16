/**
 * apiMapper.js
 * Backend (MongoDB / Express - TM1) ile Frontend (React UI - TM3) arasındaki
 * alan adı ve format farklarını otomatik dönüştüren yardımcı modül.
 */

export function toBackendGender(gender) {
  if (!gender) return 'ERKEK';
  const upper = String(gender).trim().toUpperCase();
  if (upper === 'F' || upper === 'KADIN') return 'KADIN';
  return 'ERKEK';
}

export function toFrontendGender(gender) {
  if (!gender) return null;
  const upper = String(gender).trim().toUpperCase();
  if (upper === 'KADIN' || upper === 'F') return 'F';
  if (upper === 'ERKEK' || upper === 'M') return 'M';
  return null;
}

function formatDurationMinutes(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '—';
  const diffMins = Math.max(0, Math.round((end - start) / 60000));
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return mins > 0 ? `${hours} saat ${mins} dk` : `${hours} saat`;
}

/**
 * GET /api/trips/search yanıtındaki bir seferi UI formatına çevirir.
 * Zaten UI formatındaysa dokunmadan geri döndürür.
 */
export function mapTripFromApi(apiTrip) {
  if (!apiTrip) return null;
  if (apiTrip.tripId && apiTrip.from && apiTrip.to) return apiTrip;

  const bus = apiTrip.bus_id && typeof apiTrip.bus_id === 'object' ? apiTrip.bus_id : {};
  const depDate = apiTrip.departure_time ? new Date(apiTrip.departure_time) : null;
  const arrDate = apiTrip.arrival_time ? new Date(apiTrip.arrival_time) : null;

  const pad = (n) => String(n).padStart(2, '0');
  const departureDate =
    depDate && !Number.isNaN(depDate.getTime())
      ? `${depDate.getFullYear()}-${pad(depDate.getMonth() + 1)}-${pad(depDate.getDate())}`
      : '';
  const departureTime =
    depDate && !Number.isNaN(depDate.getTime())
      ? `${pad(depDate.getHours())}:${pad(depDate.getMinutes())}`
      : '';
  const arrivalTime =
    arrDate && !Number.isNaN(arrDate.getTime())
      ? `${pad(arrDate.getHours())}:${pad(arrDate.getMinutes())}`
      : '';

  const layoutType = bus.layout_type || '2+1';
  const defaultBusLabel =
    layoutType === '1+1+1'
      ? '1+1+1 VIP Lounge'
      : layoutType === '2+2'
      ? '2+2 Ekspres'
      : '2+1 Rahat Hat';

  return {
    tripId: apiTrip._id || apiTrip.id || '',
    companyName: bus.company_name || bus.model || 'BiletMatik Seyahat',
    busPlate: bus.plate_number || '—',
    layoutType,
    busType: bus.model ? `${layoutType} ${bus.model}` : defaultBusLabel,
    from: apiTrip.origin || '',
    to: apiTrip.destination || '',
    departureDate,
    departureTime,
    arrivalTime,
    estimatedDuration: formatDurationMinutes(apiTrip.departure_time, apiTrip.arrival_time),
    pricePerSeat: Number(apiTrip.base_fare) || 0,
    availableSeats: apiTrip.available_seats ?? bus.total_capacity ?? 30,
  };
}

/**
 * GET /api/trips/:id/seats yanıtındaki koltuk dizisini BusSeatMap formatına çevirir.
 */
export function mapSeatsFromApi(apiSeats = []) {
  if (!Array.isArray(apiSeats) || apiSeats.length === 0) return [];

  // Eğer koltuklar zaten UI formatındaysa olduğu gibi döndür
  if (apiSeats[0]?.seatNumber != null && apiSeats[0]?.status) {
    return apiSeats;
  }

  // Backend 0-indeksli (row_idx: 0, col_idx: 0) kullanıyorsa 1-indekse kaydır
  const hasZeroCol = apiSeats.some((s) => s.col_idx === 0);
  const hasZeroRow = apiSeats.some((s) => s.row_idx === 0);

  return apiSeats.map((s) => {
    const mappedGender = toFrontendGender(s.gender);
    let mappedStatus = 'AVAILABLE';

    if (s.lock_status === 'BOOKED') {
      mappedStatus = mappedGender === 'F' ? 'OCCUPIED_F' : 'OCCUPIED_M';
    } else if (s.lock_status === 'LOCKED' || s.lock_status === 'PENDING') {
      mappedStatus = 'PENDING';
    }

    return {
      seatNumber: Number(s.seat_number),
      row: Number(s.row_idx) + (hasZeroRow ? 1 : 0),
      col: Number(s.col_idx) + (hasZeroCol ? 1 : 0),
      status: mappedStatus,
      gender: mappedGender,
    };
  });
}
