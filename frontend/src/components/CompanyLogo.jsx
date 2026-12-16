import React from 'react';

/**
 * Otobüs firmalarına özel kurumsal vektörel (SVG) logo rozetleri.
 * Dış bağlantı gerektirmez; internet olmasa bile keskin görünür.
 */
export default function CompanyLogo({ companyName = '' }) {
  const name = companyName.toLowerCase();

  if (name.includes('kamil koç') || name.includes('kamil koc')) {
    return (
      <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#0B2C6B] text-white shadow-xs border border-[#082152]">
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none">
          <circle cx="12" cy="12" r="10" fill="#E11D48" />
          <path
            d="M7 15.5L10.5 8.5H13L9.5 15.5H7ZM12.5 15.5L16 8.5H18.5L15 15.5H12.5Z"
            fill="white"
          />
        </svg>
        <div className="leading-none">
          <span className="font-black text-xs tracking-wide block">KAMİL KOÇ</span>
          <span className="text-[9px] text-blue-200 font-semibold tracking-widest">1926&apos;DAN BERİ</span>
        </div>
      </div>
    );
  }

  if (name.includes('pamukkale')) {
    return (
      <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#C8102E] text-white shadow-xs border border-[#A30D25]">
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none">
          <rect x="2" y="2" width="20" height="20" rx="6" fill="white" fillOpacity="0.18" />
          <path d="M7 16V8h5.5a3 3 0 010 6H9.5v2H7zm2.5-4h2.8a1 1 0 000-2H9.5v2z" fill="white" />
        </svg>
        <div className="leading-none">
          <span className="font-black text-xs tracking-wide block">PAMUKKALE</span>
          <span className="text-[9px] text-rose-100 font-semibold tracking-widest">TURİZM</span>
        </div>
      </div>
    );
  }

  if (name.includes('metro')) {
    return (
      <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#0F172A] text-white shadow-xs border border-amber-400/50">
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none">
          <polygon points="12,2 22,19 2,19" fill="#F59E0B" />
          <path d="M8.5 16L12 9l3.5 7h-2L12 13l-1.5 3h-2z" fill="#0F172A" />
        </svg>
        <div className="leading-none">
          <span className="font-black text-xs tracking-wide text-amber-400 block">METRO</span>
          <span className="text-[9px] text-slate-300 font-semibold tracking-widest">SUIT VIP</span>
        </div>
      </div>
    );
  }

  if (name.includes('adana')) {
    return (
      <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#EA580C] text-white shadow-xs border border-[#C2410C]">
        <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" fill="none">
          <circle cx="12" cy="12" r="9.5" stroke="white" strokeWidth="2" />
          <path d="M8 16l4-9 4 9h-2.2l-.7-1.8h-2.2L10.2 16H8zm3.1-3.5h1.8L12 10l-.9 2.5z" fill="white" />
        </svg>
        <div className="leading-none">
          <span className="font-black text-xs tracking-wide block">ADANA LÜKS</span>
          <span className="text-[9px] text-orange-100 font-semibold tracking-widest">SEYAHAT</span>
        </div>
      </div>
    );
  }

  // Veritabanından gelebilecek diğer firmalar için şık varsayılan rozet
  const initials = companyName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-slate-800 text-white shadow-xs border border-slate-700">
      <div className="w-5 h-5 rounded-md bg-white/15 flex items-center justify-center text-[10px] font-black">
        {initials || 'OT'}
      </div>
      <span className="font-bold text-xs tracking-wide">{companyName || 'Otobüs Firması'}</span>
    </div>
  );
}
