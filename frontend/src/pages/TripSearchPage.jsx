import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRightLeft,
  Search,
  Clock,
  Armchair,
  AlertCircle,
  Loader2,
  SearchX,
  ArrowRight,
  Sparkles,
  Wifi,
  Zap,
  Tv,
  Coffee,
  ArrowUpDown,
  ShieldCheck,
  QrCode,
  CheckCircle2,
} from 'lucide-react';
import { useBooking } from '../context/BookingContext';
import Header from '../components/Header';
import CompanyLogo from '../components/CompanyLogo';
import CityCombobox from '../components/CityCombobox';
import TurkishCalendarPicker from '../components/TurkishCalendarPicker';
import { mapTripFromApi } from '../utils/apiMapper';

const API_BASE_URL = 'http://localhost:5000';

// Yerel tarih formatlayıcı (YYYY-MM-DD)
function getOffsetDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const TODAY_STR = getOffsetDateStr(0);
const TOMORROW_STR = getOffsetDateStr(1);

// Örnek Sefer Verisi (Sunucuya bağlanılamadığında fallback olarak kullanılır)
const MOCK_TRIPS = [
  {
    tripId: 'TRP-2026-101',
    companyName: 'Metro Suit VIP',
    busPlate: '34 MS 101',
    layoutType: '1+1+1',
    busType: '1+1+1 VIP Lounge',
    from: 'İstanbul (Esenler)',
    to: 'Ankara (AŞTİ)',
    departureDate: TODAY_STR,
    departureTime: '09:00',
    arrivalTime: '14:15',
    estimatedDuration: '5 saat 15 dk',
    pricePerSeat: 950,
    availableSeats: 11,
  },
  {
    tripId: 'TRP-2026-202',
    companyName: 'Pamukkale Turizm',
    busPlate: '34 PK 1923',
    layoutType: '2+1',
    busType: '2+1 Rahat Hat',
    from: 'İstanbul (Esenler)',
    to: 'Ankara (AŞTİ)',
    departureDate: TODAY_STR,
    departureTime: '14:30',
    arrivalTime: '20:00',
    estimatedDuration: '5 saat 30 dk',
    pricePerSeat: 650,
    availableSeats: 18,
  },
  {
    tripId: 'TRP-2026-303',
    companyName: 'Kamil Koç',
    busPlate: '06 KK 452',
    layoutType: '2+2',
    busType: '2+2 Ekspres',
    from: 'İstanbul (Esenler)',
    to: 'Ankara (AŞTİ)',
    departureDate: TODAY_STR,
    departureTime: '22:00',
    arrivalTime: '03:30',
    estimatedDuration: '5 saat 30 dk',
    pricePerSeat: 520,
    availableSeats: 26,
  },
  {
    tripId: 'TRP-2026-304',
    companyName: 'Pamukkale Turizm',
    busPlate: '34 PK 2026',
    layoutType: '2+1',
    busType: '2+1 Rahat Hat',
    from: 'İstanbul (Esenler)',
    to: 'Ankara (AŞTİ)',
    departureDate: TOMORROW_STR,
    departureTime: '10:30',
    arrivalTime: '16:00',
    estimatedDuration: '5 saat 30 dk',
    pricePerSeat: 680,
    availableSeats: 22,
  },
  {
    tripId: 'TRP-2026-305',
    companyName: 'Metro Suit VIP',
    busPlate: '34 MS 205',
    layoutType: '1+1+1',
    busType: '1+1+1 VIP Lounge',
    from: 'İstanbul (Esenler)',
    to: 'Ankara (AŞTİ)',
    departureDate: TOMORROW_STR,
    departureTime: '16:00',
    arrivalTime: '21:15',
    estimatedDuration: '5 saat 15 dk',
    pricePerSeat: 980,
    availableSeats: 15,
  },
  {
    tripId: 'TRP-2026-404',
    companyName: 'Adana Lüks Turizm',
    busPlate: '01 AD 001',
    layoutType: '1+1+1',
    busType: '1+1+1 VIP Lounge',
    from: 'Adana',
    to: 'İstanbul (Esenler)',
    departureDate: TODAY_STR,
    departureTime: '19:30',
    arrivalTime: '07:00',
    estimatedDuration: '11 saat 30 dk',
    pricePerSeat: 1250,
    availableSeats: 7,
  },
];

// Otobüs şeması rozeti için renk stili
function getLayoutBadgeStyle(layoutType) {
  switch (layoutType) {
    case '1+1+1':
      return 'bg-purple-50 text-purple-700 border-purple-200';
    case '2+1':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case '2+2':
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export default function TripSearchPage({
  externalTrips = null,
  isLoading = false,
  errorMessage = null,
  onSearchSubmit = null,
}) {
  const navigate = useNavigate();
  const { setTripData, purchasedSeatsByTrip, setConfirmedBooking, resetLockTimer } = useBooking();

  // Arama & Filtre State'leri
  const [fromCity, setFromCity] = useState('İstanbul');
  const [toCity, setToCity] = useState('Ankara');
  const [travelDate, setTravelDate] = useState(TODAY_STR);
  const [layoutFilter, setLayoutFilter] = useState('ALL'); // ALL | 1+1+1 | 2+1 | 2+2
  const [sortBy, setSortBy] = useState('TIME'); // TIME | PRICE

  // API Fetch State'leri
  const [apiTrips, setApiTrips] = useState(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState(null);

  // UI Test Modu (Loading / Error / Empty durumlarını önizlemek için opsiyonel)
  const [uiPreviewState, setUiPreviewState] = useState('NORMAL'); // NORMAL | LOADING | ERROR | EMPTY

  const fetchTripsFromApi = useCallback(
    async ({ origin, destination, date } = {}) => {
      if (externalTrips) return;

      setApiLoading(true);
      setApiError(null);

      try {
        const params = new URLSearchParams();
        if (origin) params.set('origin', origin);
        if (destination) params.set('destination', destination);
        if (date) params.set('date', date);

        const queryString = params.toString();
        const url = `${API_BASE_URL}/api/trips/search${queryString ? `?${queryString}` : ''}`;

        const response = await fetch(url);
        let data;
        try {
          data = await response.json();
        } catch {
          data = {};
        }

        if (!response.ok || !data.success) {
          setApiError(data.message || data.error || 'Seferler yüklenemedi.');
          setApiTrips(null);
          return;
        }

        setApiTrips(Array.isArray(data.trips) ? data.trips : []);
      } catch {
        // Backend sunucusu kapalı/ulaşılamaz olduğunda örnek seferlerle çalışmaya devam et
        setApiError(null);
        setApiTrips(null);
      } finally {
        setApiLoading(false);
      }
    },
    [externalTrips]
  );

  // İlk açılışta seferleri backend'den çek
  useEffect(() => {
    fetchTripsFromApi({ origin: fromCity, destination: toCity, date: travelDate });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchTripsFromApi]);

  // Şehirleri Yer Değiştirme (Swap)
  const handleSwapCities = () => {
    setFromCity(toCity);
    setToCity(fromCity);
  };

  // Arama Formu Gönderimi
  const handleSearch = (e) => {
    e.preventDefault();
    setUiPreviewState('NORMAL');
    fetchTripsFromApi({ origin: fromCity, destination: toCity, date: travelDate });
    if (onSearchSubmit) {
      onSearchSubmit({ origin: fromCity, destination: toCity, date: travelDate });
    }
  };

  // Listelenecek seferlerin hazırlanması (Backend başarılı yanıt verirse boş dizi de olsa backend verisi esastır)
  const sourceTrips = useMemo(() => {
    if (externalTrips) {
      return externalTrips.map(mapTripFromApi).filter(Boolean);
    }
    if (apiError || !Array.isArray(apiTrips)) {
      return MOCK_TRIPS;
    }
    return apiTrips.map(mapTripFromApi).filter(Boolean);
  }, [externalTrips, apiTrips, apiError]);

  const filteredTrips = useMemo(() => {
    if (uiPreviewState === 'EMPTY') return [];
    const filtered = sourceTrips.filter((trip) => {
      const matchFrom =
        !fromCity || trip.from.toLocaleLowerCase('tr-TR').includes(fromCity.toLocaleLowerCase('tr-TR'));
      const matchTo =
        !toCity || trip.to.toLocaleLowerCase('tr-TR').includes(toCity.toLocaleLowerCase('tr-TR'));
      const matchDate = !travelDate || trip.departureDate === travelDate;
      const matchLayout = layoutFilter === 'ALL' || trip.layoutType === layoutFilter;
      return matchFrom && matchTo && matchDate && matchLayout;
    });

    return [...filtered].sort((a, b) => {
      if (sortBy === 'PRICE') return a.pricePerSeat - b.pricePerSeat;
      return a.departureTime.localeCompare(b.departureTime);
    });
  }, [sourceTrips, fromCity, toCity, travelDate, layoutFilter, sortBy, uiPreviewState]);

  // Sefer Seçimi -> Önceki onaylı bileti temizle, Context'e yaz ve Koltuk Seçimine geç
  const handleSelectTrip = (trip) => {
    setConfirmedBooking(null);
    resetLockTimer(300);
    setTripData({
      ...trip,
      selectedSeats: [],
    });
    navigate('/seats');
  };

  const effectiveLoading = isLoading || apiLoading || uiPreviewState === 'LOADING';
  const effectiveError =
    errorMessage ||
    apiError ||
    (uiPreviewState === 'ERROR'
      ? 'Sunucuya bağlanılamadı. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.'
      : null);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Header currentStep={1} showTimer={false} showSteps={false} />

      {/* Üst Hero & Bütünleşik Arama Çubuğu */}
      <section className="relative z-20 bg-gradient-to-br from-[#0B1324] via-[#172542] to-[#0F172A] text-white pt-9 pb-12 px-4 shadow-md">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 right-10 w-80 h-80 rounded-full bg-rose-600/15 blur-3xl" />
          <div className="absolute -bottom-24 left-10 w-80 h-80 rounded-full bg-blue-500/15 blur-3xl" />
        </div>

        <div className="relative max-w-5xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                Türkiye&apos;nin Her Noktasına Güvenli Otobüs Bileti
              </h2>
              <p className="text-slate-300 text-sm mt-1">
                Seçkin otobüs firmalarının seferlerini karşılaştırın, dilediğiniz koltuğu anında seçin.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-200">
              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/10">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Komisyonsuz Fiyat</span>
              </span>
              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white/10 border border-white/10">
                <QrCode className="w-3.5 h-3.5 text-amber-400" />
                <span>Anında PNR Bilet</span>
              </span>
            </div>
          </div>

          {/* Tek Parça Bütünleşik Arama Çubuğu */}
          <form
            onSubmit={handleSearch}
            className="bg-white text-slate-800 rounded-2xl p-2 shadow-2xl border border-white/20"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch md:divide-x md:divide-slate-200">
              <div className="md:col-span-4 px-3 md:pr-8 py-2 relative flex flex-col justify-center">
                <CityCombobox
                  label="Nereden"
                  value={fromCity}
                  onChange={setFromCity}
                  iconColorClass="text-rose-600"
                  placeholder="Kalkış ili seçin..."
                />

                <button
                  type="button"
                  onClick={handleSwapCities}
                  title="Şehirleri Yer Değiştir"
                  className="hidden md:flex items-center justify-center w-8 h-8 rounded-full bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 shadow-sm absolute -right-4 top-1/2 -translate-y-1/2 z-10 transition active:scale-90 cursor-pointer"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="md:hidden flex justify-end px-3 py-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleSwapCities}
                  className="text-xs font-bold text-rose-600 flex items-center space-x-1"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>Gidiş - Dönüş Değiştir</span>
                </button>
              </div>

              <div className="md:col-span-3 px-3 md:pl-7 py-2 flex flex-col justify-center border-t md:border-t-0 border-slate-100">
                <CityCombobox
                  label="Nereye"
                  value={toCity}
                  onChange={setToCity}
                  iconColorClass="text-emerald-600"
                  placeholder="Varış ili seçin..."
                />
              </div>

              <div className="md:col-span-3 px-3 py-2 flex flex-col justify-center border-t md:border-t-0 border-slate-100">
                <TurkishCalendarPicker
                  value={travelDate}
                  onChange={setTravelDate}
                  todayStr={TODAY_STR}
                  tomorrowStr={TOMORROW_STR}
                />
              </div>

              <div className="md:col-span-2 p-1.5 flex items-center">
                <button
                  type="submit"
                  className="w-full h-full min-h-[46px] px-4 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl shadow-md shadow-rose-900/20 flex items-center justify-center space-x-2 transition active:scale-[0.98] cursor-pointer"
                >
                  <Search className="w-4 h-4" />
                  <span>Bilet Bul</span>
                </button>
              </div>
            </div>
          </form>

          {/* Popüler Rotalar Hızlı Seçim */}
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400 font-semibold">Popüler Rotalar:</span>
            {[
              { from: 'İstanbul', to: 'Ankara' },
              { from: 'Adana', to: 'İstanbul' },
              { from: '', to: '' },
            ].map((route, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setFromCity(route.from);
                  setToCity(route.to);
                  setTravelDate(TODAY_STR);
                  fetchTripsFromApi({
                    origin: route.from,
                    destination: route.to,
                    date: TODAY_STR,
                  });
                }}
                className="px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 border border-white/10 transition cursor-pointer font-medium"
              >
                {route.from && route.to ? `${route.from} → ${route.to}` : 'Tüm Seferler'}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Ana İçerik: Filtre Çubuğu + Sefer Listesi */}
      <main className="max-w-5xl mx-auto px-4 py-8 w-full grow">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase mr-1">Otobüs Tipi:</span>
            {['ALL', '1+1+1', '2+1', '2+2'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setLayoutFilter(type)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  layoutFilter === type
                    ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {type === 'ALL' ? 'Tümü' : type}
              </button>
            ))}

            <div className="h-5 w-px bg-slate-200 mx-1 hidden sm:block" />

            <div className="flex items-center space-x-1.5">
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => setSortBy('TIME')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  sortBy === 'TIME'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                En Erken
              </button>
              <button
                type="button"
                onClick={() => setSortBy('PRICE')}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                  sortBy === 'PRICE'
                    ? 'bg-slate-800 text-white border-slate-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                En Ucuz
              </button>
            </div>
          </div>

          <div className="text-xs font-semibold text-slate-500">
            Toplam <span className="text-slate-900 font-bold">{filteredTrips.length}</span> sefer listeleniyor
          </div>
        </div>

        {/* 1. LOADING STATE */}
        {effectiveLoading && (
          <div className="space-y-4">
            <div className="flex items-center justify-center space-x-2 text-indigo-600 text-sm font-semibold py-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Uygun seferler aranıyor...</span>
            </div>
            {[1, 2, 3].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white rounded-2xl border border-slate-200 p-5 animate-pulse flex flex-col sm:flex-row justify-between gap-4"
              >
                <div className="space-y-2.5 w-full sm:w-2/3">
                  <div className="h-4 bg-slate-200 rounded w-1/3" />
                  <div className="h-6 bg-slate-200 rounded w-1/2" />
                  <div className="h-3 bg-slate-100 rounded w-1/4" />
                </div>
                <div className="flex items-center justify-end sm:w-1/3">
                  <div className="h-10 bg-slate-200 rounded-xl w-32" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* 2. ERROR STATE */}
        {!effectiveLoading && effectiveError && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center max-w-lg mx-auto my-8">
            <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
            <h3 className="text-base font-bold text-red-800">Bir Hata Oluştu</h3>
            <p className="text-sm text-red-600 mt-1">{effectiveError}</p>
            <button
              type="button"
              onClick={() => {
                setUiPreviewState('NORMAL');
                fetchTripsFromApi({ origin: fromCity, destination: toCity, date: travelDate });
              }}
              className="mt-4 px-5 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Tekrar Dene
            </button>
          </div>
        )}

        {/* 3. EMPTY STATE */}
        {!effectiveLoading && !effectiveError && filteredTrips.length === 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-lg mx-auto my-8 shadow-xs">
            <div className="w-14 h-14 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <SearchX className="w-7 h-7 text-slate-400" />
            </div>
            <h3 className="text-lg font-bold text-slate-800">Uygun Sefer Bulunamadı</h3>
            <p className="text-sm text-slate-500 mt-1.5">
              Seçtiğiniz güzergah, tarih veya otobüs tipi için aktif sefer kaydı yok. Filtreleri temizleyerek tekrar deneyebilirsiniz.
            </p>
            <button
              type="button"
              onClick={() => {
                setFromCity('');
                setToCity('');
                setTravelDate('');
                setLayoutFilter('ALL');
                setUiPreviewState('NORMAL');
                fetchTripsFromApi({});
              }}
              className="mt-5 px-5 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              Tüm Seferleri Göster
            </button>
          </div>
        )}

        {/* 4. NORMAL STATE: SEFER KARTLARI */}
        {!effectiveLoading && !effectiveError && filteredTrips.length > 0 && (
          <div className="space-y-4">
            {filteredTrips.map((trip) => (
              <div
                key={trip.tripId}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:shadow-md hover:border-indigo-200 transition-all flex flex-col md:flex-row md:items-center justify-between gap-5"
              >
                <div className="flex flex-col items-start space-y-2 md:w-1/4">
                  <CompanyLogo companyName={trip.companyName} />

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md text-xs font-bold border ${getLayoutBadgeStyle(
                        trip.layoutType
                      )}`}
                    >
                      {trip.layoutType === '1+1+1' && <Sparkles className="w-3 h-3" />}
                      <span>{trip.busType}</span>
                    </span>
                  </div>

                  <div className="flex items-center space-x-2 text-slate-400 pt-0.5">
                    <span title="Ücretsiz Wi-Fi" className="p-1 rounded-md bg-slate-50 border border-slate-100">
                      <Wifi className="w-3.5 h-3.5 text-slate-500" />
                    </span>
                    <span title="220V Priz & USB" className="p-1 rounded-md bg-slate-50 border border-slate-100">
                      <Zap className="w-3.5 h-3.5 text-slate-500" />
                    </span>
                    <span title="Koltuk Arkası TV" className="p-1 rounded-md bg-slate-50 border border-slate-100">
                      <Tv className="w-3.5 h-3.5 text-slate-500" />
                    </span>
                    {trip.layoutType !== '2+2' && (
                      <span title="İkram Servisi" className="p-1 rounded-md bg-slate-50 border border-slate-100">
                        <Coffee className="w-3.5 h-3.5 text-slate-500" />
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-center gap-4 md:w-2/5 border-y md:border-y-0 border-slate-100 py-3 md:py-0">
                  <div className="text-left md:text-center">
                    <div className="text-xl font-extrabold text-slate-800">{trip.departureTime}</div>
                    <div className="text-xs text-slate-500 font-medium">{trip.from}</div>
                  </div>

                  <div className="flex flex-col items-center px-2">
                    <div className="flex items-center space-x-1 text-[11px] font-semibold text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>{trip.estimatedDuration}</span>
                    </div>
                    <div className="w-20 h-[2px] bg-slate-200 my-1.5 relative">
                      <div className="w-2 h-2 rounded-full bg-rose-500 absolute -right-0.5 -top-[3px]" />
                    </div>
                    <div className="text-[11px] text-emerald-600 font-semibold flex items-center space-x-1">
                      <Armchair className="w-3 h-3" />
                      <span>
                        {Math.max(
                          0,
                          trip.availableSeats - (purchasedSeatsByTrip?.[trip.tripId]?.length || 0)
                        )}{' '}
                        boş koltuk
                      </span>
                    </div>
                  </div>

                  <div className="text-right md:text-center">
                    <div className="text-xl font-extrabold text-slate-800">{trip.arrivalTime}</div>
                    <div className="text-xs text-slate-500 font-medium">{trip.to}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between md:justify-end gap-4 md:w-1/3">
                  <div className="text-left md:text-right">
                    <span className="text-2xl font-extrabold text-slate-900">
                      {trip.pricePerSeat} ₺
                    </span>
                    <span className="block text-[11px] text-slate-400">Kişi başı</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectTrip(trip)}
                    className="px-5 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm rounded-xl shadow-sm flex items-center space-x-2 transition active:scale-95 shrink-0 cursor-pointer"
                  >
                    <span>Koltuk Seç</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Güven & Ticari Alt Bilgi */}
      <footer className="bg-white border-t border-slate-200 mt-10">
        <div className="max-w-5xl mx-auto px-4 py-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-6 border-b border-slate-100">
            <div className="flex items-start space-x-3">
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-600 shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800">3D Secure Güvenli Ödeme</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Kart bilgileriniz 256-Bit SSL ve SMS doğrulama güvencesiyle korunur.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600 shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800">5 Dakika Koltuk Koruma</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Seçtiğiniz koltuklar bilgilerinizi girerken yalnızca sizin için rezerve tutulur.
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600 shrink-0">
                <QrCode className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-800">Anında QR & PNR Bilet</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Ödeme sonrası PNR kodunuz ve yazdırılabilir biletiniz anında oluşturulur.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400">
            <span>© 2026 BiletMatik Seyahat Teknolojileri A.Ş. Tüm hakları saklıdır.</span>
            <div className="flex items-center space-x-1 opacity-70 hover:opacity-100 transition-opacity">
              <span className="mr-1">UI Durum Önizleme:</span>
              {['NORMAL', 'LOADING', 'EMPTY', 'ERROR'].map((stateKey) => (
                <button
                  key={stateKey}
                  type="button"
                  onClick={() => setUiPreviewState(stateKey)}
                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] cursor-pointer ${
                    uiPreviewState === stateKey
                      ? 'bg-slate-700 text-white'
                      : 'hover:bg-slate-100 text-slate-400'
                  }`}
                >
                  {stateKey}
                </button>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}