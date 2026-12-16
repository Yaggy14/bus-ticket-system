import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MapPin, Search, ChevronDown, X } from 'lucide-react';

// Türkiye'nin 81 İli (Alfabetik)
const TURKEY_81_CITIES = [
  'Adana', 'Adıyaman', 'Afyonkarahisar', 'Ağrı', 'Aksaray', 'Amasya', 'Ankara', 'Antalya',
  'Ardahan', 'Artvin', 'Aydın', 'Balıkesir', 'Bartın', 'Batman', 'Bayburt', 'Bilecik',
  'Bingöl', 'Bitlis', 'Bolu', 'Burdur', 'Bursa', 'Çanakkale', 'Çankırı', 'Çorum',
  'Denizli', 'Diyarbakır', 'Düzce', 'Edirne', 'Elazığ', 'Erzincan', 'Erzurum', 'Eskişehir',
  'Gaziantep', 'Giresun', 'Gümüşhane', 'Hakkari', 'Hatay', 'Iğdır', 'Isparta', 'İstanbul',
  'İzmir', 'Kahramanmaraş', 'Karabük', 'Karaman', 'Kars', 'Kastamonu', 'Kayseri', 'Kırıkkale',
  'Kırklareli', 'Kırşehir', 'Kilis', 'Kocaeli', 'Konya', 'Kütahya', 'Malatya', 'Manisa',
  'Mardin', 'Mersin', 'Muğla', 'Muş', 'Nevşehir', 'Niğde', 'Ordu', 'Osmaniye',
  'Rize', 'Sakarya', 'Samsun', 'Siirt', 'Sinop', 'Sivas', 'Şanlıurfa', 'Şırnak',
  'Tekirdağ', 'Tokat', 'Trabzon', 'Tunceli', 'Uşak', 'Van', 'Yalova', 'Yozgat', 'Zonguldak',
];

const POPULAR_CITIES = ['İstanbul', 'Ankara', 'İzmir', 'Adana', 'Antalya', 'Bursa', 'Mersin'];

/**
 * 81 İl İçin Aranabilir Şehir Seçici (Obilet Tarzı Combobox)
 */
export default function CityCombobox({
  label,
  value,
  onChange,
  iconColorClass = 'text-rose-600',
  placeholder = 'İl seçin...',
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Dışarı tıklanınca kapat
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  // Açıldığında arama kutusuna odaklan
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  const filteredCities = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('tr-TR');
    if (!q) {
      // Arama boşken popüler şehirleri en üste al, altında tüm 81 ili göster
      const rest = TURKEY_81_CITIES.filter((c) => !POPULAR_CITIES.includes(c));
      return { popular: POPULAR_CITIES, others: rest };
    }
    const matches = TURKEY_81_CITIES.filter((city) =>
      city.toLocaleLowerCase('tr-TR').includes(q)
    );
    return { popular: [], others: matches };
  }, [query]);

  const handleSelect = (cityName) => {
    onChange(cityName);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <label className="block text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-1">
        {label}
      </label>

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between py-1 text-left cursor-pointer focus:outline-none group"
      >
        <div className="flex items-center min-w-0">
          <MapPin className={`w-4 h-4 shrink-0 mr-2 ${iconColorClass}`} />
          <span
            className={`text-sm font-bold truncate ${
              value ? 'text-slate-800' : 'text-slate-400'
            }`}
          >
            {value || placeholder}
          </span>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 ml-1 transition-transform ${
            isOpen ? 'rotate-180 text-rose-600' : 'group-hover:text-slate-600'
          }`}
        />
      </button>

      {/* Açılır Arama & 81 İl Listesi */}
      {isOpen && (
        <div className="absolute left-0 top-full mt-3 w-64 sm:w-72 bg-white rounded-2xl shadow-2xl border border-slate-200 z-50 overflow-hidden">
          {/* Arama Inputu */}
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/80">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="İl ara... (örn: Adana)"
                className="w-full pl-9 pr-8 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Seçenekler */}
          <div className="max-h-64 overflow-y-auto py-1.5">
            {/* Tüm Şehirler seçeneği */}
            {!query && (
              <button
                type="button"
                onClick={() => handleSelect('')}
                className={`w-full px-3.5 py-2 text-left text-xs font-bold flex items-center justify-between hover:bg-rose-50 transition cursor-pointer ${
                  value === '' ? 'bg-rose-50 text-rose-700' : 'text-slate-500'
                }`}
              >
                <span>Tüm Şehirler</span>
                {value === '' && <span className="text-[10px]">✓</span>}
              </button>
            )}

            {/* Popüler Şehirler */}
            {filteredCities.popular.length > 0 && (
              <>
                <div className="px-3.5 pt-2 pb-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                  Popüler Şehirler
                </div>
                {filteredCities.popular.map((city) => (
                  <button
                    key={`pop-${city}`}
                    type="button"
                    onClick={() => handleSelect(city)}
                    className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between hover:bg-rose-50 transition cursor-pointer ${
                      value === city ? 'bg-rose-50 text-rose-700 font-bold' : 'text-slate-700'
                    }`}
                  >
                    <span>{city}</span>
                    {value === city && <span className="text-[10px] font-bold">✓</span>}
                  </button>
                ))}
                <div className="px-3.5 pt-2.5 pb-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider border-t border-slate-100 mt-1">
                  Diğer İller (81 İl)
                </div>
              </>
            )}

            {/* Eşleşen / Kalan İller */}
            {filteredCities.others.length === 0 && filteredCities.popular.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                &ldquo;{query}&rdquo; ile eşleşen il bulunamadı.
              </div>
            ) : (
              filteredCities.others.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => handleSelect(city)}
                  className={`w-full px-3.5 py-2 text-left text-xs font-semibold flex items-center justify-between hover:bg-rose-50 transition cursor-pointer ${
                    value === city ? 'bg-rose-50 text-rose-700 font-bold' : 'text-slate-700'
                  }`}
                >
                  <span>{city}</span>
                  {value === city && <span className="text-[10px] font-bold">✓</span>}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
