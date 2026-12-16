import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowLeft, X, Loader2, AlertCircle, Armchair, Lock } from 'lucide-react';
import { useBooking } from '../context/BookingContext';
import Header from '../components/Header';
import CompanyLogo from '../components/CompanyLogo';
import BusSeatMap, { MaleIcon, FemaleIcon } from '../components/BusSeatMap';
import { mapSeatsFromApi, toBackendGender } from '../utils/apiMapper';

const API_BASE_URL = 'http://localhost:5000';

/**
 * Seçilen otobüs tipine göre gerçekçi koltuk dizilimi üretir (Backend'de kayıt yoksa veya bağlantı hatasında fallback).
 */
function buildMockSeatsForLayout(layoutType) {
  const seats = [];
  let num = 1;

  if (layoutType === '1+1+1') {
    for (let row = 1; row <= 10; row++) {
      seats.push(
        {
          seatNumber: num++,
          row,
          col: 1,
          side: 'left',
          status: row === 2 || row === 7 ? 'OCCUPIED_F' : row === 5 ? 'OCCUPIED_M' : 'AVAILABLE',
        },
        {
          seatNumber: num++,
          row,
          col: 2,
          side: 'middle',
          status: row === 3 || row === 8 ? 'PENDING' : row === 4 ? 'OCCUPIED_M' : 'AVAILABLE',
        },
        {
          seatNumber: num++,
          row,
          col: 3,
          side: 'right',
          status: row === 1 || row === 9 ? 'OCCUPIED_M' : row === 6 ? 'OCCUPIED_F' : 'AVAILABLE',
        }
      );
    }
    return seats;
  }

  if (layoutType === '2+2') {
    for (let row = 1; row <= 11; row++) {
      seats.push(
        {
          seatNumber: num++,
          row,
          col: 1,
          side: 'left_1',
          status: row === 1 || row === 8 ? 'OCCUPIED_M' : row === 5 ? 'OCCUPIED_F' : 'AVAILABLE',
        },
        {
          seatNumber: num++,
          row,
          col: 2,
          side: 'left_2',
          status: row === 3 ? 'PENDING' : row === 5 ? 'OCCUPIED_F' : 'AVAILABLE',
        }
      );

      if (row !== 6) {
        seats.push(
          {
            seatNumber: num++,
            row,
            col: 3,
            side: 'right_1',
            status: row === 2 || row === 9 ? 'OCCUPIED_F' : row === 4 ? 'PENDING' : 'AVAILABLE',
          },
          {
            seatNumber: num++,
            row,
            col: 4,
            side: 'right_2',
            status: row === 7 ? 'OCCUPIED_M' : 'AVAILABLE',
          }
        );
      }
    }
    return seats;
  }

  for (let row = 1; row <= 12; row++) {
    seats.push({
      seatNumber: num++,
      row,
      col: 1,
      side: 'single',
      status: row === 3 || row === 10 ? 'OCCUPIED_M' : row === 7 ? 'OCCUPIED_F' : 'AVAILABLE',
    });

    if (row !== 6) {
      seats.push(
        {
          seatNumber: num++,
          row,
          col: 2,
          side: 'double_left',
          status:
            row === 1 || row === 8
              ? 'OCCUPIED_F'
              : row === 2 || row === 11
              ? 'OCCUPIED_M'
              : row === 4
              ? 'PENDING'
              : 'AVAILABLE',
        },
        {
          seatNumber: num++,
          row,
          col: 3,
          side: 'double_right',
          status: row === 9 ? 'OCCUPIED_F' : 'AVAILABLE',
        }
      );
    }
  }
  return seats;
}

function detectLayoutType(tripData) {
  if (tripData?.layoutType) return tripData.layoutType;
  const typeText = tripData?.busType || '';
  if (typeText.includes('1+1+1')) return '1+1+1';
  if (typeText.includes('2+2')) return '2+2';
  return '2+1';
}

function getAdjacentGenderConstraint(seat, allSeats, layoutType) {
  if (!seat) return null;
  if (seat.adjacentGenderConstraint === 'M' || seat.adjacentGenderConstraint === 'F') {
    return seat.adjacentGenderConstraint;
  }
  if (layoutType === '1+1+1') return null;

  let partnerCol = null;
  if (layoutType === '2+1') {
    if (seat.col === 2) partnerCol = 3;
    else if (seat.col === 3) partnerCol = 2;
  } else if (layoutType === '2+2') {
    if (seat.col === 1) partnerCol = 2;
    else if (seat.col === 2) partnerCol = 1;
    else if (seat.col === 3) partnerCol = 4;
    else if (seat.col === 4) partnerCol = 3;
  }

  if (!partnerCol) return null;

  const partner = allSeats.find((s) => s.row === seat.row && s.col === partnerCol);
  if (!partner) return null;

  if (partner.status === 'OCCUPIED_M') return 'M';
  if (partner.status === 'OCCUPIED_F') return 'F';
  if (partner.status === 'BOOKED' && (partner.gender === 'M' || partner.gender === 'F')) {
    return partner.gender;
  }
  return null;
}

export default function SeatSelectionPlaceholder({
  externalSeats = null,
  isLoading = false,
  errorMessage = null,
  onLockSeat = null,
  onUnlockSeat = null,
}) {
  const navigate = useNavigate();
  const {
    tripData,
    setTripData,
    resetLockTimer,
    purchasedSeatsByTrip,
    isLockedExpired,
  } = useBooking();

  const activeLayout = detectLayoutType(tripData);

  const [apiSeats, setApiSeats] = useState(null);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [seatsError, setSeatsError] = useState(null);
  const [actionLoadingSeat, setActionLoadingSeat] = useState(null);
  const [actionError, setActionError] = useState(null);

  const expiredUnlockedRef = useRef(false);

  const fetchTripSeats = useCallback(async () => {
    if (externalSeats && externalSeats.length > 0) return;
    if (!tripData?.tripId || String(tripData.tripId).startsWith('TRP-')) {
      setApiSeats(null);
      return;
    }

    setSeatsLoading(true);
    setSeatsError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/trips/${tripData.tripId}/seats`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || data.error || 'Koltuk bilgileri alınamadı.');
      }

      const rawList = Array.isArray(data.seats) ? data.seats : Array.isArray(data.data) ? data.data : [];
      setApiSeats(rawList);
    } catch (err) {
      setSeatsError(err.message || 'Koltuklar yüklenirken hata oluştu.');
      setApiSeats(null);
    } finally {
      setSeatsLoading(false);
    }
  }, [externalSeats, tripData?.tripId]);

  useEffect(() => {
    fetchTripSeats();
  }, [fetchTripSeats]);

  const seats = useMemo(() => {
    const rawSource = externalSeats && externalSeats.length > 0 ? externalSeats : apiSeats;
    const baseSeats =
      rawSource && rawSource.length > 0
        ? mapSeatsFromApi(rawSource)
        : buildMockSeatsForLayout(activeLayout);

    const boughtForTrip = purchasedSeatsByTrip?.[tripData?.tripId] || [];
    if (boughtForTrip.length === 0) return baseSeats;

    const boughtMap = new Map(boughtForTrip.map((b) => [b.seatNumber, b.gender]));
    return baseSeats.map((seat) => {
      if (!boughtMap.has(seat.seatNumber)) return seat;
      const gender = boughtMap.get(seat.seatNumber);
      return {
        ...seat,
        status: gender === 'F' ? 'OCCUPIED_F' : 'OCCUPIED_M',
        gender,
      };
    });
  }, [externalSeats, apiSeats, activeLayout, purchasedSeatsByTrip, tripData?.tripId]);

  const [selectedSeats, setSelectedSeats] = useState(() => {
    if (tripData?.selectedSeats && tripData.selectedSeats.length > 0) {
      return tripData.selectedSeats.map((s) => ({
        seatNumber: s.seatNumber,
        gender: s.gender || (s.genderConstraint === 'F' ? 'F' : 'M'),
        genderConstraint: s.genderConstraint || 'ANY',
        lockToken: s.lockToken || s.lock_token || null,
      }));
    }
    return [];
  });

  useEffect(() => {
    if (tripData?.selectedSeats) {
      setSelectedSeats(
        tripData.selectedSeats.map((s) => ({
          seatNumber: s.seatNumber,
          gender: s.gender || (s.genderConstraint === 'F' ? 'F' : 'M'),
          genderConstraint: s.genderConstraint || 'ANY',
          lockToken: s.lockToken || s.lock_token || null,
        }))
      );
    }
  }, [tripData?.selectedSeats]);

  const unlockSeatOnBackend = useCallback(
    async (seatNumber, lockToken) => {
      if (!tripData?.tripId || String(tripData.tripId).startsWith('TRP-')) return;

      try {
        await fetch(`${API_BASE_URL}/api/seats/unlock`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trip_id: tripData.tripId,
            seat_number: seatNumber,
            lock_token: lockToken || undefined,
          }),
        });
      } catch {
        // Ağ hatasında UI akışını bloklamıyoruz
      }
    },
    [tripData?.tripId]
  );

  // 300 saniyelik kilit süresi dolduğunda seçili koltukların kilidini aç ve temizle
  useEffect(() => {
    if (!isLockedExpired) {
      expiredUnlockedRef.current = false;
      return;
    }

    if (expiredUnlockedRef.current || selectedSeats.length === 0) return;
    expiredUnlockedRef.current = true;

    const seatsToRelease = [...selectedSeats];
    setSelectedSeats([]);
    setTripData((prev) => ({
      ...prev,
      selectedSeats: [],
    }));

    seatsToRelease.forEach((s) => {
      unlockSeatOnBackend(s.seatNumber, s.lockToken);
      if (onUnlockSeat) {
        onUnlockSeat(s.seatNumber, s.lockToken);
      }
    });
  }, [isLockedExpired, selectedSeats, setTripData, unlockSeatOnBackend, onUnlockSeat]);

  const [activeGenderModalSeat, setActiveGenderModalSeat] = useState(null);
  const activeSeatRequiredGender = useMemo(
    () => getAdjacentGenderConstraint(activeGenderModalSeat, seats, activeLayout),
    [activeGenderModalSeat, seats, activeLayout]
  );

  const handleSeatClick = async (seat) => {
    setActionError(null);

    if (
      seat.status === 'BOOKED' ||
      seat.status === 'PENDING' ||
      seat.status === 'LOCKED' ||
      seat.status.startsWith('OCCUPIED')
    ) {
      return;
    }

    const existingSeat = selectedSeats.find((s) => s.seatNumber === seat.seatNumber);

    // Zaten seçiliyse seçimi kaldır ve kilidi aç
    if (existingSeat) {
      setActionLoadingSeat(seat.seatNumber);
      try {
        await unlockSeatOnBackend(seat.seatNumber, existingSeat.lockToken);
        if (onUnlockSeat) {
          await onUnlockSeat(seat.seatNumber, existingSeat.lockToken);
        }
        const updated = selectedSeats.filter((s) => s.seatNumber !== seat.seatNumber);
        setSelectedSeats(updated);
        setTripData((prev) => ({
          ...prev,
          selectedSeats: updated,
        }));
      } finally {
        setActionLoadingSeat(null);
      }
      return;
    }

    if (selectedSeats.length >= 4) {
      alert('Tek seferde en fazla 4 adet koltuk seçebilirsiniz.');
      return;
    }

    setActiveGenderModalSeat(seat);
  };

  const applyGenderSelection = async (gender) => {
    if (!activeGenderModalSeat) return;

    const targetSeat = activeGenderModalSeat;
    setActiveGenderModalSeat(null);
    setActionError(null);
    setActionLoadingSeat(targetSeat.seatNumber);

    let lockToken = null;

    try {
      if (tripData?.tripId && !String(tripData.tripId).startsWith('TRP-')) {
        const response = await fetch(`${API_BASE_URL}/api/seats/lock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            trip_id: tripData.tripId,
            seat_number: targetSeat.seatNumber,
            gender: toBackendGender(gender),
          }),
        });

        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.message || data.error || 'Koltuk kilitlenemedi.');
        }

        lockToken = data.lock_token || data.lockToken || data.lock?.lock_token || null;
      }

      if (onLockSeat) {
        const externalToken = await onLockSeat(targetSeat.seatNumber, gender);
        if (externalToken) lockToken = externalToken;
      }

      const newSeat = {
        seatNumber: targetSeat.seatNumber,
        gender,
        genderConstraint: gender,
        lockToken,
      };

      const updated = [...selectedSeats, newSeat];
      setSelectedSeats(updated);
      setTripData((prev) => ({
        ...prev,
        layoutType: activeLayout,
        selectedSeats: updated,
      }));

      // İlk koltuk kilitlendiğinde 300 saniyelik sayacı başlat
      if (selectedSeats.length === 0) {
        resetLockTimer(300);
      }
    } catch (err) {
      setActionError(err.message || 'Koltuk kilitlenirken bir hata oluştu.');
      fetchTripSeats();
    } finally {
      setActionLoadingSeat(null);
    }
  };

  const handleProceed = () => {
    if (selectedSeats.length === 0) {
      alert('Lütfen devam etmek için en az 1 koltuk seçiniz.');
      return;
    }

    setTripData({
      ...tripData,
      layoutType: activeLayout,
      selectedSeats: selectedSeats.map((s) => ({
        seatNumber: s.seatNumber,
        gender: s.gender,
        genderConstraint: s.genderConstraint,
        lockToken: s.lockToken || null,
      })),
    });

    navigate('/passengers');
  };

  const effectiveLoading = isLoading || seatsLoading;
  const effectiveError = errorMessage || seatsError;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header currentStep={2} />

      <main className="max-w-5xl mx-auto px-4 py-8 w-full grow">
        <div className="max-w-4xl mx-auto mb-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center space-x-2 px-4 py-2.5 bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 hover:border-rose-200 rounded-xl shadow-xs text-xs font-bold transition-all cursor-pointer active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Sefer Aramaya Dön</span>
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs max-w-4xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 mb-5 border-b border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <CompanyLogo companyName={tripData.companyName} />
              <div>
                <h2 className="font-bold text-slate-800 text-lg leading-tight">
                  {tripData.from} → {tripData.to}
                </h2>
                <span className="text-xs text-slate-500">
                  {tripData.departureDate} • {tripData.departureTime}
                </span>
              </div>
            </div>

            <span className="px-3 py-1.5 bg-slate-100 font-bold text-xs text-slate-700 rounded-xl border border-slate-200 self-start sm:self-auto">
              {tripData.busType || `${activeLayout} Otobüs`}
            </span>
          </div>

          {actionError && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500" />
              <span>{actionError}</span>
            </div>
          )}

          {actionLoadingSeat && (
            <div className="mb-4 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center space-x-2">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>Koltuk {actionLoadingSeat} için kilit işlemi yapılıyor...</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-4 py-3 px-4 bg-slate-50 rounded-xl mb-6 text-xs text-slate-700 font-semibold">
            <div className="flex items-center space-x-1.5">
              <span className="w-4 h-4 rounded-md bg-emerald-100 border-2 border-emerald-400 inline-block" />
              <span>Boş (Available)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-4 h-4 rounded-md bg-amber-400 border-2 border-amber-500 inline-block" />
              <span>Seçili / Kilitli (Pending)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-4 h-4 rounded-md bg-blue-500 border-2 border-blue-600 inline-block" />
              <span>Dolu (Erkek)</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-4 h-4 rounded-md bg-pink-500 border-2 border-pink-600 inline-block" />
              <span>Dolu (Kadın)</span>
            </div>
          </div>

          {effectiveLoading ? (
            <div className="py-12 flex flex-col items-center justify-center text-indigo-600">
              <Loader2 className="w-8 h-8 animate-spin mb-2" />
              <span className="text-sm font-semibold">Koltuk düzeni yükleniyor...</span>
            </div>
          ) : effectiveError && seats.length === 0 ? (
            <div className="py-8 px-4 bg-red-50 border border-red-200 rounded-2xl text-center text-red-700 mb-6">
              <AlertCircle className="w-7 h-7 mx-auto mb-2 text-red-500" />
              <p className="text-sm font-bold">{effectiveError}</p>
            </div>
          ) : seats.length === 0 ? (
            <div className="py-10 text-center text-slate-400 mb-6">
              <Armchair className="w-8 h-8 mx-auto mb-2" />
              <p className="text-sm font-medium">Bu sefer için koltuk şeması bulunamadı.</p>
            </div>
          ) : (
            <BusSeatMap
              layoutType={activeLayout}
              seats={seats}
              selectedSeats={selectedSeats}
              onSeatClick={handleSeatClick}
            />
          )}

          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-left">
              <div className="text-xs text-slate-500 font-medium">Seçilen Koltuklar</div>
              <div className="text-sm font-bold text-slate-800">
                {selectedSeats.length > 0 ? (
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      {selectedSeats.map((s) => (
                        <span
                          key={s.seatNumber}
                          className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-xs font-bold text-white ${
                            s.gender === 'M' ? 'bg-blue-600' : 'bg-pink-600'
                          }`}
                        >
                          <span>No: {s.seatNumber}</span>
                          {s.gender === 'M' ? (
                            <MaleIcon className="w-3 h-3" />
                          ) : (
                            <FemaleIcon className="w-3 h-3" />
                          )}
                        </span>
                      ))}
                    </div>
                    <span className="text-xs text-indigo-700 font-bold block mt-1.5">
                      Toplam: {selectedSeats.length * (tripData.pricePerSeat || 650)} ₺
                    </span>
                  </div>
                ) : (
                  <span className="text-slate-400 text-xs">Henüz koltuk seçilmedi</span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleProceed}
              className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl flex items-center justify-center space-x-2 shadow-md transition-all cursor-pointer"
            >
              <span>Yolcu Bilgilerini Doldur</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {activeGenderModalSeat && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 animate-fade-in">
            <div className="bg-white rounded-2xl w-full max-w-xs p-6 shadow-2xl border border-slate-100 text-center">
              <div className="flex justify-between items-center mb-3">
                <span className="font-bold text-slate-800 text-base">
                  Koltuk {activeGenderModalSeat.seatNumber}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveGenderModalSeat(null)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-xs text-slate-500 mb-4">
                Lütfen bu koltukta seyahat edecek yolcunun cinsiyetini seçiniz:
              </p>

              {activeSeatRequiredGender && (
                <div
                  className={`mb-4 p-2.5 rounded-xl border text-[11px] font-semibold flex items-center justify-center space-x-1.5 ${
                    activeSeatRequiredGender === 'M'
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-pink-50 border-pink-200 text-pink-800'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Yan koltukta {activeSeatRequiredGender === 'M' ? 'Erkek' : 'Kadın'} yolcu olduğu için yalnızca{' '}
                    {activeSeatRequiredGender === 'M' ? 'Erkek' : 'Kadın'} yolcu seçilebilir.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={activeSeatRequiredGender === 'F'}
                  onClick={() => applyGenderSelection('M')}
                  className={`py-3 px-3 rounded-xl border font-bold text-xs flex flex-col items-center justify-center space-y-1.5 transition-all ${
                    activeSeatRequiredGender === 'F'
                      ? 'bg-slate-100 text-slate-400 border-slate-200 opacity-50 cursor-not-allowed'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 cursor-pointer hover:scale-105'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full text-white flex items-center justify-center ${
                      activeSeatRequiredGender === 'F' ? 'bg-slate-400' : 'bg-blue-500'
                    }`}
                  >
                    <MaleIcon className="w-5 h-5" />
                  </div>
                  <span>Erkek Yolcu</span>
                </button>

                <button
                  type="button"
                  disabled={activeSeatRequiredGender === 'M'}
                  onClick={() => applyGenderSelection('F')}
                  className={`py-3 px-3 rounded-xl border font-bold text-xs flex flex-col items-center justify-center space-y-1.5 transition-all ${
                    activeSeatRequiredGender === 'M'
                      ? 'bg-slate-100 text-slate-400 border-slate-200 opacity-50 cursor-not-allowed'
                      : 'bg-pink-50 hover:bg-pink-100 text-pink-700 border-pink-200 cursor-pointer hover:scale-105'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-full text-white flex items-center justify-center ${
                      activeSeatRequiredGender === 'M' ? 'bg-slate-400' : 'bg-pink-500'
                    }`}
                  >
                    <FemaleIcon className="w-5 h-5" />
                  </div>
                  <span>Kadın Yolcu</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}