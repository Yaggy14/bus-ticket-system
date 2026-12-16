import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { BookingProvider } from './context/BookingContext';

// Sayfalar
import TripSearchPage from './pages/TripSearchPage';
import SeatSelectionPlaceholder from './pages/SeatSelectionPlaceholder';
import PassengerDetailsPage from './pages/PassengerDetailsPage';
import CheckoutPage from './pages/CheckoutPage';
import ConfirmationPage from './pages/ConfirmationPage';

export default function App() {
  return (
    <BookingProvider>
      <BrowserRouter>
        <Routes>
          {/* 1. Adım: Sefer Arama Sayfası */}
          <Route path="/" element={<TripSearchPage />} />
          <Route path="/search" element={<TripSearchPage />} />

          {/* 2. Adım: Dinamik Koltuk Seçimi (1+1+1, 2+1, 2+2) */}
          <Route path="/seats" element={<SeatSelectionPlaceholder />} />

          {/* 3. Adım: Yolcu Bilgileri */}
          <Route path="/passengers" element={<PassengerDetailsPage />} />

          {/* 4. Adım: Ödeme ve Özet */}
          <Route path="/checkout" element={<CheckoutPage />} />

          {/* 5. Adım: Bilet Onay ve PNR Çıktısı */}
          <Route path="/confirmation" element={<ConfirmationPage />} />

          {/* Tanımsız rotalar için sefer aramaya yönlendir */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </BookingProvider>
  );
}
