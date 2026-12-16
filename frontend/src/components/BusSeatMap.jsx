import React from 'react';

// Erkek Silüet İkonu
export function MaleIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2a4 4 0 100 8 4 4 0 000-8zm-5 11c-1.66 0-3 1.34-3 3v4a1 1 0 001 1h14a1 1 0 001-1v-4c0-1.66-1.34-3-3-3H7z" />
    </svg>
  );
}

// Kadın Silüet İkonu
export function FemaleIcon({ className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2a4 4 0 100 8 4 4 0 000-8zm-4.5 10.5C6.12 12.5 5 13.62 5 15v1.5l1.5 5h11l1.5-5V15c0-1.38-1.12-2.5-2.5-2.5h-9z" />
    </svg>
  );
}

// Direksiyon İkonu (Kaptan Koltuğu)
function SteeringWheelIcon({ className = 'w-7 h-7' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 14.2V21" />
      <path d="M9.8 11.5L3.6 9.2" />
      <path d="M14.2 11.5l6.2-2.3" />
    </svg>
  );
}

/**
 * Gerçekçi Vektörel Otobüs Koltuğu
 * orientation: 'horizontal' (Masaüstü - otobüs önüne/sola bakar) | 'vertical' (Mobil - yukarı bakar)
 */
function RealisticCoachSeat({
  seatNumber,
  palette,
  icon,
  orientation = 'horizontal',
}) {
  if (orientation === 'horizontal') {
    return (
      <div
        className={`relative w-11 h-10 rounded-l-lg rounded-r-xl border-2 flex items-center justify-between pl-1.5 pr-2 transition-all duration-150 select-none ${palette.body}`}
      >
        {/* Üst ve Alt Kolçaklar */}
        <div
          className={`absolute left-1.5 right-3 -top-[3px] h-[4px] rounded-full border ${palette.armrest}`}
        />
        <div
          className={`absolute left-1.5 right-3 -bottom-[3px] h-[4px] rounded-full border ${palette.armrest}`}
        />

        {/* Koltuk İçeriği: Numara + İkon */}
        <div className="flex items-center space-x-1 z-10">
          <span className="text-[11px] font-extrabold leading-none tracking-tight">
            {seatNumber}
          </span>
          {icon}
        </div>

        {/* Sağ Tarafta Kalın Sırtlık & Baş Dayama Yastığı */}
        <div
          className={`w-2 h-7 rounded-md shrink-0 flex flex-col items-center justify-center ${palette.backrest}`}
        >
          <div className={`w-1 h-4 rounded-full opacity-60 ${palette.headrest}`} />
        </div>
      </div>
    );
  }

  // Mobil Dikey Koltuk (Otobüs önüne / yukarı bakar)
  return (
    <div
      className={`relative w-11 h-12 rounded-t-lg rounded-b-xl border-2 flex flex-col items-center justify-between pt-1.5 pb-1 transition-all duration-150 select-none ${palette.body}`}
    >
      {/* Sol ve Sağ Kolçaklar */}
      <div
        className={`absolute top-1.5 bottom-3 -left-[3px] w-[4px] rounded-full border ${palette.armrest}`}
      />
      <div
        className={`absolute top-1.5 bottom-3 -right-[3px] w-[4px] rounded-full border ${palette.armrest}`}
      />

      {/* Koltuk Numarası & İkon */}
      <div className="flex flex-col items-center z-10">
        <span className="text-[10px] font-extrabold leading-none">{seatNumber}</span>
        {icon && <div className="mt-0.5">{icon}</div>}
      </div>

      {/* Alt Sırtlık & Baş Dayama */}
      <div
        className={`w-7 h-2 rounded-md shrink-0 flex items-center justify-center ${palette.backrest}`}
      >
        <div className={`w-4 h-1 rounded-full opacity-60 ${palette.headrest}`} />
      </div>
    </div>
  );
}

/**
 * Merdiven / Kapı Basamağı Görseli (Ön Kapı ve Orta Kapı için)
 */
function DoorStepArea({ label, vertical = false }) {
  return (
    <div
      className={`flex items-center justify-center rounded-xl border border-dashed border-slate-400/80 bg-gradient-to-b from-slate-200/90 to-slate-300/70 shadow-inner ${
        vertical ? 'w-11 h-[86px]' : 'w-[94px] h-11'
      }`}
    >
      <div className={`flex flex-col items-center justify-center gap-0.5 ${vertical ? '-rotate-90' : ''}`}>
        <span className="text-[9px] font-black text-slate-600 uppercase tracking-wider whitespace-nowrap">
          {label}
        </span>
        <div className="flex space-x-0.5">
          <span className="w-2 h-0.5 bg-slate-400 rounded-full" />
          <span className="w-2 h-0.5 bg-slate-400 rounded-full" />
          <span className="w-2 h-0.5 bg-slate-400 rounded-full" />
        </div>
      </div>
    </div>
  );
}

/**
 * Dinamik Otobüs Koltuk Şeması Bileşeni (Obilet / Travego Tarzı Yatay Masaüstü + Dikey Mobil)
 * Desteklenen düzenler: '1+1+1' (VIP), '2+1' (Rahat), '2+2' (Ekspres)
 */
export default function BusSeatMap({
  layoutType = '2+1',
  seats = [],
  selectedSeats = [],
  onSeatClick,
}) {
  const rowNumbers = [...new Set(seats.map((s) => s.row))].sort((a, b) => a - b);

  const getSeatAppearance = (seat) => {
    const selectedInfo = selectedSeats.find((s) => s.seatNumber === seat.seatNumber);
    const isBooked =
      seat.status === 'BOOKED' ||
      seat.status === 'OCCUPIED_M' ||
      seat.status === 'OCCUPIED_F';
    const isPendingOther = seat.status === 'PENDING' || seat.status === 'LOCKED';

    const bookedGender =
      seat.gender ||
      (seat.status === 'OCCUPIED_M' ? 'M' : seat.status === 'OCCUPIED_F' ? 'F' : null);

    if (selectedInfo) {
      return {
        isDisabled: false,
        statusLabel: `Seçili / Kilitli (${selectedInfo.gender === 'M' ? 'Erkek' : 'Kadın'})`,
        icon:
          selectedInfo.gender === 'M' ? (
            <MaleIcon className="w-3.5 h-3.5 text-amber-950" />
          ) : (
            <FemaleIcon className="w-3.5 h-3.5 text-amber-950" />
          ),
        palette: {
          body: 'bg-amber-400 border-amber-600 text-amber-950 shadow-md ring-2 ring-amber-300/80 scale-[1.04]',
          armrest: 'bg-amber-500 border-amber-700',
          backrest: 'bg-amber-600',
          headrest: 'bg-amber-200',
        },
      };
    }

    if (isPendingOther) {
      return {
        isDisabled: true,
        statusLabel: 'Geçici Kilitli (Pending)',
        icon: null,
        palette: {
          body: 'bg-amber-100 border-amber-300 text-amber-700 opacity-85',
          armrest: 'bg-amber-200 border-amber-300',
          backrest: 'bg-amber-300',
          headrest: 'bg-amber-100',
        },
      };
    }

    if (isBooked) {
      if (bookedGender === 'F') {
        return {
          isDisabled: true,
          statusLabel: 'Dolu (Kadın)',
          icon: <FemaleIcon className="w-3.5 h-3.5 text-white" />,
          palette: {
            body: 'bg-pink-500 border-pink-600 text-white shadow-xs',
            armrest: 'bg-pink-600 border-pink-700',
            backrest: 'bg-pink-700',
            headrest: 'bg-pink-300',
          },
        };
      }
      return {
        isDisabled: true,
        statusLabel: 'Dolu (Erkek)',
        icon: <MaleIcon className="w-3.5 h-3.5 text-white" />,
        palette: {
          body: 'bg-blue-500 border-blue-600 text-white shadow-xs',
          armrest: 'bg-blue-600 border-blue-700',
          backrest: 'bg-blue-700',
          headrest: 'bg-blue-300',
        },
      };
    }

    // Boş (Available)
    return {
      isDisabled: false,
      statusLabel: 'Boş (Available)',
      icon: null,
      palette: {
        body: 'bg-emerald-50 border-emerald-500 text-emerald-900 hover:bg-emerald-100 hover:border-emerald-600 hover:shadow-sm',
        armrest: 'bg-emerald-200 border-emerald-500',
        backrest: 'bg-emerald-500',
        headrest: 'bg-emerald-200',
      },
    };
  };

  const renderSeatButton = (seat, orientation = 'horizontal') => {
    if (!seat) {
      return <div className={orientation === 'horizontal' ? 'w-11 h-10' : 'w-11 h-12'} />;
    }

    const { isDisabled, statusLabel, icon, palette } = getSeatAppearance(seat);

    return (
      <button
        key={seat.seatNumber}
        type="button"
        disabled={isDisabled}
        onClick={() => onSeatClick(seat)}
        className={`focus:outline-none transition-transform ${
          isDisabled ? 'cursor-not-allowed' : 'cursor-pointer active:scale-95'
        }`}
        title={`Koltuk ${seat.seatNumber} - ${statusLabel}`}
      >
        <RealisticCoachSeat
          seatNumber={seat.seatNumber}
          palette={palette}
          icon={icon}
          orientation={orientation}
        />
      </button>
    );
  };

  return (
    <>
      {/* ============================================================
          1. MASAÜSTÜ GÖRÜNÜMÜ (md+): ŞEHİRLERARASI LÜKS OTOBÜS KABİNİ
          ============================================================ */}
      <div className="hidden md:flex justify-center mb-6 overflow-x-auto py-3 px-2">
        <div className="relative inline-flex items-stretch">
          {/* Sol Üst & Alt Yan Dikiz Aynaları */}
          <div className="hidden lg:block absolute -top-2 left-6 w-5 h-2.5 bg-slate-700 rounded-t-md shadow-xs" />
          <div className="hidden lg:block absolute -bottom-2 left-6 w-5 h-2.5 bg-slate-700 rounded-b-md shadow-xs" />

          {/* Ana Otobüs Şasisi */}
          <div className="relative bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 border-[3px] border-slate-400 rounded-l-[52px] rounded-r-[26px] pl-3 pr-5 py-3.5 shadow-lg inline-flex items-stretch">
            {/* Üst ve Alt Pencere Çerçevesi Vurgusu */}
            <div className="pointer-events-none absolute top-0 left-14 right-8 h-[4px] bg-slate-700/75 rounded-full" />
            <div className="pointer-events-none absolute bottom-0 left-14 right-8 h-[4px] bg-slate-700/75 rounded-full" />

            {/* Ön Cam & Kaptan Bölümü (Sol Burun) */}
            <div className="relative flex flex-col justify-between items-center pl-2 pr-3.5 mr-3 border-r-2 border-dashed border-slate-300 min-w-[78px]">
              {/* Ön Cam Kavisi */}
              <div className="pointer-events-none absolute -left-2.5 top-3 bottom-3 w-3 rounded-l-full bg-gradient-to-r from-sky-900/80 to-sky-700/40 border-l-2 border-sky-300/60" />

              {/* Ön Kapı Basamakları (Üst) */}
              <div className="px-2 py-1 rounded-lg bg-slate-200/90 border border-slate-300 text-[9px] font-black text-slate-600 uppercase tracking-wider text-center shadow-2xs">
                Ön Kapı
              </div>

              {/* Otobüs Tipi Etiketi */}
              <div className="px-2 py-0.5 rounded-full bg-slate-200/70 text-[9px] font-extrabold text-slate-500 uppercase tracking-widest -rotate-90 whitespace-nowrap">
                {layoutType}
              </div>

              {/* Kaptan Direksiyonu (Alt) */}
              <div className="flex flex-col items-center bg-slate-200/80 border border-slate-300 rounded-xl px-2 py-1.5 text-slate-700 shadow-2xs">
                <SteeringWheelIcon className="w-6 h-6 text-slate-800" />
                <span className="text-[8px] font-black uppercase tracking-wider mt-0.5">
                  Kaptan
                </span>
              </div>
            </div>

            {/* Yolcu Kabini: Sürekli Koridor Halısı + Koltuk Sıraları */}
            <div className="relative flex items-stretch gap-2">
              {/* Orta Koridor Halısı (1+1+1 için çift halı, 2+1 ve 2+2 için tek merkezi halı) */}
              {layoutType === '1+1+1' ? (
                <>
                  <div className="pointer-events-none absolute left-0 right-0 top-[30%] h-4 bg-slate-200/60 border-y border-dashed border-slate-300/80 rounded-full" />
                  <div className="pointer-events-none absolute left-0 right-0 bottom-[30%] h-4 bg-slate-200/60 border-y border-dashed border-slate-300/80 rounded-full" />
                </>
              ) : (
                <div
                  className={`pointer-events-none absolute left-0 right-0 ${
                    layoutType === '2+2' ? 'top-1/2 -translate-y-1/2' : 'bottom-[50px]'
                  } h-5 bg-slate-200/65 border-y border-dashed border-slate-300/80 rounded-full`}
                />
              )}

              {rowNumbers.map((rowNumber) => {
                const rowSeats = seats.filter((s) => s.row === rowNumber);

                // 1+1+1 VIP Yatay
                if (layoutType === '1+1+1') {
                  const left = rowSeats.find((s) => s.col === 1 || s.side === 'left');
                  const middle = rowSeats.find((s) => s.col === 2 || s.side === 'middle');
                  const right = rowSeats.find((s) => s.col === 3 || s.side === 'right');

                  return (
                    <div
                      key={rowNumber}
                      className="relative z-10 flex flex-col items-center justify-between gap-4 py-0.5"
                    >
                      {renderSeatButton(right, 'horizontal')}
                      {renderSeatButton(middle, 'horizontal')}
                      {renderSeatButton(left, 'horizontal')}
                    </div>
                  );
                }

                // 2+2 Ekspres Yatay
                if (layoutType === '2+2') {
                  const left1 = rowSeats.find((s) => s.col === 1 || s.side === 'left_1');
                  const left2 = rowSeats.find((s) => s.col === 2 || s.side === 'left_2');
                  const right1 = rowSeats.find((s) => s.col === 3 || s.side === 'right_1');
                  const right2 = rowSeats.find((s) => s.col === 4 || s.side === 'right_2');
                  const isMiddleDoor = !right1 && !right2;

                  return (
                    <div
                      key={rowNumber}
                      className="relative z-10 flex flex-col items-center justify-between gap-7 py-0.5"
                    >
                      {isMiddleDoor ? (
                        <DoorStepArea label="Orta Kapı" vertical />
                      ) : (
                        <div className="flex flex-col gap-1.5">
                          {renderSeatButton(right2, 'horizontal')}
                          {renderSeatButton(right1, 'horizontal')}
                        </div>
                      )}

                      <div className="flex flex-col gap-1.5">
                        {renderSeatButton(left2, 'horizontal')}
                        {renderSeatButton(left1, 'horizontal')}
                      </div>
                    </div>
                  );
                }

                // 2+1 Rahat Hat Yatay (Varsayılan)
                const singleSeat = rowSeats.find((s) => s.col === 1 || s.side === 'single');
                const doubleLeft = rowSeats.find((s) => s.col === 2 || s.side === 'double_left');
                const doubleRight = rowSeats.find((s) => s.col === 3 || s.side === 'double_right');
                const isMiddleDoor = !doubleLeft && !doubleRight;

                return (
                  <div
                    key={rowNumber}
                    className="relative z-10 flex flex-col items-center justify-between gap-7 py-0.5"
                  >
                    {isMiddleDoor ? (
                      <DoorStepArea label="Orta Kapı" vertical />
                    ) : (
                      <div className="flex flex-col gap-1.5">
                        {renderSeatButton(doubleRight, 'horizontal')}
                        {renderSeatButton(doubleLeft, 'horizontal')}
                      </div>
                    )}

                    <div>{renderSeatButton(singleSeat, 'horizontal')}</div>
                  </div>
                );
              })}
            </div>

            {/* Arka Stop Lambası Vurgusu (Şasi dış arka kenarında) */}
            <div className="pointer-events-none absolute -right-1.5 top-5 w-1.5 h-6 bg-rose-500 rounded-r-full shadow-xs" />
            <div className="pointer-events-none absolute -right-1.5 bottom-5 w-1.5 h-6 bg-rose-500 rounded-r-full shadow-xs" />
          </div>
        </div>
      </div>

      {/* ============================================================
          2. MOBİL GÖRÜNÜMÜ (< md): DİKEY OTOBÜS KABİNİ
          ============================================================ */}
      <div
        className={`md:hidden bg-gradient-to-b from-slate-100 to-slate-50 p-4 rounded-t-[44px] rounded-b-3xl border-[3px] border-slate-400 mx-auto mb-6 shadow-lg relative ${
          layoutType === '2+2' || layoutType === '1+1+1' ? 'max-w-sm' : 'max-w-xs'
        }`}
      >
        <div className="flex items-center justify-between pb-3 mb-4 border-b-2 border-dashed border-slate-300 px-2">
          <div className="flex items-center space-x-1.5 text-slate-700">
            <SteeringWheelIcon className="w-5 h-5" />
            <span className="text-[10px] font-black uppercase">Kaptan</span>
          </div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {layoutType}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-slate-200 text-[9px] font-black text-slate-600 uppercase">
            Ön Kapı
          </span>
        </div>

        <div className="space-y-3">
          {rowNumbers.map((rowNumber) => {
            const rowSeats = seats.filter((s) => s.row === rowNumber);

            if (layoutType === '1+1+1') {
              const left = rowSeats.find((s) => s.col === 1 || s.side === 'left');
              const middle = rowSeats.find((s) => s.col === 2 || s.side === 'middle');
              const right = rowSeats.find((s) => s.col === 3 || s.side === 'right');

              return (
                <div key={rowNumber} className="flex items-center justify-between gap-2">
                  <div>{renderSeatButton(left, 'vertical')}</div>
                  <div className="w-4 border-l border-dashed border-slate-300 h-10" />
                  <div>{renderSeatButton(middle, 'vertical')}</div>
                  <div className="w-4 border-l border-dashed border-slate-300 h-10" />
                  <div>{renderSeatButton(right, 'vertical')}</div>
                </div>
              );
            }

            if (layoutType === '2+2') {
              const left1 = rowSeats.find((s) => s.col === 1 || s.side === 'left_1');
              const left2 = rowSeats.find((s) => s.col === 2 || s.side === 'left_2');
              const right1 = rowSeats.find((s) => s.col === 3 || s.side === 'right_1');
              const right2 = rowSeats.find((s) => s.col === 4 || s.side === 'right_2');
              const isMiddleDoor = !right1 && !right2;

              return (
                <div key={rowNumber} className="flex items-center justify-between gap-2">
                  <div className="flex items-center space-x-1.5">
                    {renderSeatButton(left1, 'vertical')}
                    {renderSeatButton(left2, 'vertical')}
                  </div>
                  <div className="w-5 border-l border-dashed border-slate-300 h-10" />
                  {isMiddleDoor ? (
                    <DoorStepArea label="Orta Kapı" />
                  ) : (
                    <div className="flex items-center space-x-1.5">
                      {renderSeatButton(right1, 'vertical')}
                      {renderSeatButton(right2, 'vertical')}
                    </div>
                  )}
                </div>
              );
            }

            const singleSeat = rowSeats.find((s) => s.col === 1 || s.side === 'single');
            const doubleLeft = rowSeats.find((s) => s.col === 2 || s.side === 'double_left');
            const doubleRight = rowSeats.find((s) => s.col === 3 || s.side === 'double_right');
            const isMiddleDoor = !doubleLeft && !doubleRight;

            return (
              <div key={rowNumber} className="flex items-center justify-between gap-2">
                <div>{renderSeatButton(singleSeat, 'vertical')}</div>
                <div className="w-6 border-l border-dashed border-slate-300 h-10" />
                {isMiddleDoor ? (
                  <DoorStepArea label="Orta Kapı" />
                ) : (
                  <div className="flex items-center space-x-1.5">
                    {renderSeatButton(doubleLeft, 'vertical')}
                    {renderSeatButton(doubleRight, 'vertical')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
