import React, { createContext, useContext, useState, useEffect } from 'react';

// 1. Context'i oluşturuyoruz (Merkezi Veri Havuzu)
const BookingContext = createContext();

// Şimdilik Team Member 2 henüz koltuk ekranını bağlamadığı için
// test edebileceğimiz gerçekçi bir "Örnek Sefer ve Koltuk" verisi tanımlıyoruz.
const INITIAL_MOCK_TRIP = {
  tripId: 'TRP-2026-3406',
  companyName: 'Pamukkale Turizm',
  busPlate: '34 PK 1923',
  busType: '2+1 Rahat Hat',
  from: 'İstanbul (Esenler Otogarı)',
  to: 'Ankara (AŞTİ)',
  departureDate: '15 Ekim 2026',
  departureTime: '14:30',
  estimatedDuration: '5 saat 30 dk',
  pricePerSeat: 650, // TL
  // Kullanıcının seçtiği koltuklar (başlangıçta boş; koltuk seçiminde dolar)
  selectedSeats: [],
  // 5 dakikalık kilit süresi (milisaniye cinsinden bitiş zamanı)
  lockExpiresAt: Date.now() + 5 * 60 * 1000, 
};

// 2. Provider Bileşeni: Bu bileşen tüm uygulamayı saracak ve verileri dağıtacak
export function BookingProvider({ children }) {
  // 1. STATE BAŞLATMA (Initialization)
  // Tarayıcı hafızasını (sessionStorage) kontrol ederek başlar.
  const [tripData, setTripData] = useState(() => {
    const saved = sessionStorage.getItem('tripData');
    return saved ? JSON.parse(saved) : INITIAL_MOCK_TRIP;
  });

  const [passengers, setPassengers] = useState(() => {
    const saved = sessionStorage.getItem('passengers');
    if (saved) return JSON.parse(saved);
    // İlk kez açılıyorsa boş yolcu listesi oluştur
    return INITIAL_MOCK_TRIP.selectedSeats.map((seat) => ({
      seatNumber: seat.seatNumber,
      genderConstraint: seat.genderConstraint,
      fullName: '',
      tcNo: '',
      gender: seat.genderConstraint === 'M' ? 'M' : seat.genderConstraint === 'F' ? 'F' : 'M',
      email: '',
      phone: '',
    }));
  });

  const [timeLeft, setTimeLeft] = useState(() => {
    const saved = sessionStorage.getItem('timeLeft');
    return saved ? JSON.parse(saved) : 300; // 300 saniye = 5 dk
  });

  const [isLockedExpired, setIsLockedExpired] = useState(() => {
    const saved = sessionStorage.getItem('isLockedExpired');
    return saved ? JSON.parse(saved) : false;
  });

  const [confirmedBooking, setConfirmedBooking] = useState(() => {
    const saved = sessionStorage.getItem('confirmedBooking');
    return saved ? JSON.parse(saved) : null;
  });

  // Mock/Demo modunda satın alınan koltukları sefer bazında hatırla ({ [tripId]: [{ seatNumber, gender }] })
  const [purchasedSeatsByTrip, setPurchasedSeatsByTrip] = useState(() => {
    const saved = sessionStorage.getItem('purchasedSeatsByTrip');
    return saved ? JSON.parse(saved) : {};
  });

  // 2. OTOMATİK KAYIT MEKANİZMASI (Auto-Save)
  useEffect(() => {
    sessionStorage.setItem('tripData', JSON.stringify(tripData));
    sessionStorage.setItem('passengers', JSON.stringify(passengers));
    sessionStorage.setItem('timeLeft', JSON.stringify(timeLeft));
    sessionStorage.setItem('isLockedExpired', JSON.stringify(isLockedExpired));
    sessionStorage.setItem('confirmedBooking', JSON.stringify(confirmedBooking));
    sessionStorage.setItem('purchasedSeatsByTrip', JSON.stringify(purchasedSeatsByTrip));
  }, [tripData, passengers, timeLeft, isLockedExpired, confirmedBooking, purchasedSeatsByTrip]);

  // 3. KOLTUKLAR DEĞİŞTİĞİNDE YOLCU LİSTESİNİ SENKRONİZE ETME (Bug Fix)
  // Koltuk seçim sayfasında (TM2) yeni koltuk seçilirse veya iptal edilirse, 
  // yolcu formlarının sayısını ve verilerini ona göre ayarlar.
  useEffect(() => {
    setPassengers((prevPassengers) => {
      // Seçilen koltuklara göre yeni yolcu listesi oluştur
      return tripData.selectedSeats.map((seat) => {
        // Eğer bu koltuk önceden varsa (isim vs. yazılmışsa) onun verisini koru
        const existingPassenger = prevPassengers.find(p => p.seatNumber === seat.seatNumber);
        const determinedGender = seat.gender || (seat.genderConstraint === 'M' ? 'M' : seat.genderConstraint === 'F' ? 'F' : 'M');

        if (existingPassenger) {
          return {
            ...existingPassenger,
            gender: seat.gender || existingPassenger.gender || determinedGender,
            genderConstraint: seat.genderConstraint,
          };
        }
        // Yepyeni seçilmiş bir koltuksa koltuk seçimindeki cinsiyeti aktar
        return {
          seatNumber: seat.seatNumber,
          genderConstraint: seat.genderConstraint,
          fullName: '',
          tcNo: '',
          gender: determinedGender,
          email: '',
          phone: '',
        };
      });
    });
  }, [tripData.selectedSeats]);

  // Kilit Süresi Sayacı (Timeout Logic)
  // Yalnızca en az 1 koltuk seçiliyse, bilet henüz onaylanmadıysa ve süre dolmadıysa çalışır.
  const hasSelectedSeats = (tripData?.selectedSeats?.length || 0) > 0;
  const isTimerActive = hasSelectedSeats && !confirmedBooking && !isLockedExpired;

  useEffect(() => {
    if (!isTimerActive) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setIsLockedExpired(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Cleanup: Bileşen ekrandan kalkarsa veya kilit durumu değişirse sayacı durdur
    return () => clearInterval(timer);
  }, [isTimerActive]);

  // Tek bir yolcunun bilgisini güncelleme fonksiyonu
  const updatePassenger = (seatNumber, field, value) => {
    setPassengers((prevPassengers) =>
      prevPassengers.map((p) =>
        p.seatNumber === seatNumber ? { ...p, [field]: value } : p
      )
    );
  };

  // Toplam Tutar Hesaplama
  const totalPrice = passengers.length * (tripData?.pricePerSeat || 0);

  // Süreyi sıfırlama veya yeni kilit alma (örnek butonlar için)
  const resetLockTimer = (newDurationSeconds = 300) => {
    setTimeLeft(newDurationSeconds);
    setIsLockedExpired(false);
  };

  // Satın alınan koltukları ilgili sefer için kalıcı (dolu) olarak işaretle
  const markSeatsAsPurchased = (tripId, boughtPassengers) => {
    if (!tripId || !Array.isArray(boughtPassengers) || boughtPassengers.length === 0) return;
    setPurchasedSeatsByTrip((prev) => {
      const existing = prev[tripId] || [];
      const updatedMap = new Map(existing.map((s) => [s.seatNumber, s]));
      for (const p of boughtPassengers) {
        updatedMap.set(p.seatNumber, {
          seatNumber: p.seatNumber,
          gender: p.gender === 'F' ? 'F' : 'M',
        });
      }
      return {
        ...prev,
        [tripId]: Array.from(updatedMap.values()),
      };
    });
  };

  // Yeni sefer/biletleme için state'i sıfırlama fonksiyonu
  const resetBooking = () => {
    setTripData({ ...INITIAL_MOCK_TRIP, selectedSeats: [] });
    setPassengers([]);
    setTimeLeft(300);
    setIsLockedExpired(false);
    setConfirmedBooking(null);
    sessionStorage.removeItem('confirmedBooking');
    sessionStorage.removeItem('passengers');
    sessionStorage.removeItem('tripData');
  };

  return (
    <BookingContext.Provider
      value={{
        tripData,
        setTripData,
        passengers,
        updatePassenger,
        totalPrice,
        timeLeft,
        isLockedExpired,
        resetLockTimer,
        resetBooking,
        confirmedBooking,
        setConfirmedBooking,
        purchasedSeatsByTrip,
        markSeatsAsPurchased,
      }}
    >
      {children}
    </BookingContext.Provider>
  );
}

// 3. Kolay kullanım için Custom Hook
export function useBooking() {
  const context = useContext(BookingContext);
  if (!context) {
    throw new Error('useBooking mutlaka BookingProvider içinde kullanılmalıdır!');
  }
  return context;
}
