import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Bus, Clock, AlertTriangle, ShieldCheck, Headphones, Ticket } from 'lucide-react';
import { useBooking } from '../context/BookingContext';

export default function Header({ currentStep = 3, showTimer = true, showSteps = true }) {
  const navigate = useNavigate();
  const { timeLeft, isLockedExpired } = useBooking();

  // Kalan süreyi Dakika : Saniye (04:59) formatına dönüştürme
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // Süreye göre renk değişimi (Son 60 saniyede kırmızıya döner)
  const isTimeCritical = timeLeft < 60;

  const steps = [
    { number: 2, label: 'Koltuk Seçimi' },
    { number: 3, label: 'Yolcu Bilgileri' },
    { number: 4, label: 'Ödeme & Özet' },
    { number: 5, label: 'Bilet Onayı' },
  ];

  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/90 sticky top-0 z-40 shadow-xs">
      <div className="max-w-6xl mx-auto px-4 py-3">
        {/* Üst Navigasyon Çubuğu */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Sol: Ticari Marka Logosu */}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center space-x-2.5 group cursor-pointer focus:outline-none text-left"
          >
            <div className="bg-gradient-to-br from-rose-600 to-rose-700 text-white p-2 rounded-xl shadow-sm group-hover:shadow-md transition-all flex items-center justify-center">
              <Bus className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xl font-black tracking-tight leading-none">
                <span className="text-slate-900">bilet</span>
                <span className="text-rose-600">matik</span>
              </div>
              <span className="text-[10px] font-semibold text-slate-400 tracking-wide block mt-0.5">
                TÜRKİYE&apos;NİN SEYAHAT PLATFORMU
              </span>
            </div>
          </button>

          {/* Sağ Alan: Ana Sayfada Ticari Menü / Rezervasyon Akışında Kilit Sayacı */}
          {!showSteps && !showTimer ? (
            <div className="flex items-center space-x-2 sm:space-x-5">
              <nav className="hidden md:flex items-center space-x-1">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-700 text-xs font-bold flex items-center space-x-1.5 cursor-pointer"
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>Otobüs Bileti</span>
                </button>
                <span className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center space-x-1.5 cursor-default">
                  <Headphones className="w-3.5 h-3.5 text-slate-400" />
                  <span>7/24 Müşteri Hizmetleri</span>
                </span>
              </nav>

              <div className="flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-bold">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>256-Bit SSL Güvenli</span>
              </div>
            </div>
          ) : (
            showTimer && (
              <div
                className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-full border text-xs sm:text-sm font-semibold transition-colors ${
                  isLockedExpired
                    ? 'bg-red-50 text-red-700 border-red-200'
                    : isTimeCritical
                    ? 'bg-amber-50 text-amber-800 border-amber-300 animate-pulse'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {isLockedExpired ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    <span>Kilit Süresi Doldu!</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-emerald-600" />
                    <span>Koltuk Kilit Süresi:</span>
                    <span className="font-mono text-sm sm:text-base font-bold">{formattedTime}</span>
                  </>
                )}
              </div>
            )
          )}
        </div>

        {/* Alt Kısım: Yalnızca Rezervasyon Akışında Görünen İnce Step Çubuğu */}
        {showSteps && (
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between max-w-2xl mx-auto">
            {steps.map((step, index) => {
              const isCompleted = step.number < currentStep;
              const isCurrent = step.number === currentStep;

              return (
                <React.Fragment key={step.number}>
                  <div className="flex items-center space-x-2 shrink-0">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold transition-all ${
                        isCompleted
                          ? 'bg-emerald-500 text-white'
                          : isCurrent
                          ? 'bg-rose-600 text-white ring-4 ring-rose-100'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {isCompleted ? '✓' : index + 1}
                    </div>
                    <span
                      className={`text-xs font-medium hidden sm:inline ${
                        isCurrent
                          ? 'text-rose-600 font-bold'
                          : isCompleted
                          ? 'text-slate-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>

                  {index < steps.length - 1 && (
                    <div
                      className={`h-[2px] flex-1 mx-2 sm:mx-3 rounded-full ${
                        isCompleted ? 'bg-emerald-400' : 'bg-slate-100'
                      }`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
