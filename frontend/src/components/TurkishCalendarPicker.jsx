import React, { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const WEEKDAYS_SHORT_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const WEEKDAYS_FULL_TR = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

function toDateStr(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateStr(str) {
  if (!str) return null;
  const [y, m, d] = str.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function formatReadableTurkishDate(str) {
  const dateObj = parseDateStr(str);
  if (!dateObj) return 'Tarih Seçin';
  const day = dateObj.getDate();
  const month = MONTHS_TR[dateObj.getMonth()];
  const weekday = WEEKDAYS_FULL_TR[dateObj.getDay()];
  return `${day} ${month}, ${weekday}`;
}

/**
 * Obilet Tarzı Türkçe Etkileşimli Takvim Açılır Penceresi
 */
export default function TurkishCalendarPicker({
  value,
  onChange,
  todayStr,
  tomorrowStr,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => (parseDateStr(value) || new Date()).getFullYear());
  const [viewMonth, setViewMonth] = useState(() => (parseDateStr(value) || new Date()).getMonth());
  const containerRef = useRef(null);

  // Dışarı tıklanınca takvimi kapat
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleToggleCalendar = () => {
    setIsOpen((prev) => {
      const next = !prev;
      if (next) {
        const target = parseDateStr(value) || parseDateStr(todayStr) || new Date();
        setViewYear(target.getFullYear());
        setViewMonth(target.getMonth());
      }
      return next;
    });
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Ayın günlerini Pazartesi başlangıçlı ızgara için hesapla
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  const startWeekdayIndex = (firstDayOfMonth.getDay() + 6) % 7; // 0 = Pzt, 6 = Paz
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const calendarCells = [];
  for (let i = 0; i < startWeekdayIndex; i++) {
    calendarCells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(new Date(viewYear, viewMonth, d));
  }

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="flex items-center justify-between mb-1">
        <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
          Gidiş Tarihi
        </label>
        <div className="flex items-center space-x-1">
          <button
            type="button"
            onClick={() => onChange(todayStr)}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
              value === todayStr
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600'
            }`}
          >
            Bugün
          </button>
          <button
            type="button"
            onClick={() => onChange(tomorrowStr)}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
              value === tomorrowStr
                ? 'bg-rose-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-rose-50 hover:text-rose-600'
            }`}
          >
            Yarın
          </button>
        </div>
      </div>

      {/* Takvimi Açan Tıklanabilir Tarih Alanı */}
      <button
        type="button"
        onClick={handleToggleCalendar}
        className="w-full flex items-center py-1 text-left cursor-pointer focus:outline-none group"
      >
        <Calendar className="w-4 h-4 text-rose-600 shrink-0 mr-2" />
        <span className="text-sm font-bold text-slate-800 truncate group-hover:text-rose-600 transition-colors">
          {formatReadableTurkishDate(value)}
        </span>
      </button>

      {/* Açılır Türkçe Takvim Penceresi */}
      {isOpen && (
        <div className="absolute right-0 md:left-0 top-full mt-3 w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 p-4 z-50">
          {/* Ay Başlığı & İleri-Geri Okları */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="text-sm font-extrabold text-slate-800">
              {MONTHS_TR[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Haftanın Günleri */}
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {WEEKDAYS_SHORT_TR.map((dayName) => (
              <div
                key={dayName}
                className="text-center text-[10px] font-bold text-slate-400 py-1"
              >
                {dayName}
              </div>
            ))}
          </div>

          {/* Günler Izgarası */}
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cellDate, idx) => {
              if (!cellDate) return <div key={`empty-${idx}`} />;

              const cellStr = toDateStr(cellDate);
              const isPast = cellStr < todayStr;
              const isSelected = cellStr === value;
              const isToday = cellStr === todayStr;

              return (
                <button
                  key={cellStr}
                  type="button"
                  disabled={isPast}
                  onClick={() => {
                    onChange(cellStr);
                    setIsOpen(false);
                  }}
                  className={`h-8 rounded-lg text-xs font-bold transition flex items-center justify-center ${
                    isPast
                      ? 'text-slate-300 cursor-not-allowed'
                      : isSelected
                      ? 'bg-rose-600 text-white shadow-sm cursor-pointer'
                      : isToday
                      ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 cursor-pointer'
                      : 'text-slate-700 hover:bg-slate-100 cursor-pointer'
                  }`}
                >
                  {cellDate.getDate()}
                </button>
              );
            })}
          </div>

          {/* Alt Hızlı Temizle / Bugün Çubuğu */}
          <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px]">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setIsOpen(false);
              }}
              className="text-slate-400 hover:text-slate-600 font-semibold cursor-pointer"
            >
              Tüm Tarihler
            </button>
            <button
              type="button"
              onClick={() => {
                onChange(todayStr);
                setIsOpen(false);
              }}
              className="text-rose-600 hover:text-rose-700 font-bold cursor-pointer"
            >
              Bugüne Git
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
