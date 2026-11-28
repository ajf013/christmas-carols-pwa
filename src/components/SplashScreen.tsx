import React, { useState, useEffect, useCallback } from 'react';

interface SplashScreenProps {
  onDismiss: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDismiss }) => {
  const [isFadingOut, setIsFadingOut] = useState(false);

  const handleClose = useCallback(() => {
    if (isFadingOut) return;
    setIsFadingOut(true);
    // #4 Shortened 150ms exit
    setTimeout(() => {
      onDismiss();
    }, 150);
  }, [isFadingOut, onDismiss]);

  useEffect(() => {
    const timer = setTimeout(() => {
      handleClose();
    }, 1600);

    return () => clearTimeout(timer);
  }, [handleClose]);

  return (
    <div
      onClick={handleClose}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07090F] candlelight-glow px-6 cursor-pointer select-none transition-opacity duration-150 ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="Launch screen, tap anywhere to enter"
      role="banner"
    >
      {/* #11 & #12 Medallion Frame (24px proportional radius) */}
      <div className="relative mb-6">
        <div className="w-48 h-60 sm:w-56 sm:h-72 rounded-[24px] overflow-hidden border border-[#D4AF37]/45 shadow-2xl shadow-black/80 bg-slate-900 flex items-center justify-center transition-transform duration-200">
          <img
            src="/mother_of_perpetual_help.jpg"
            alt="Sacred Byzantine icon of Our Lady of Perpetual Help"
            className="w-full h-full object-cover object-top"
          />
        </div>
      </div>

      {/* #5 Heading arrives cleanly */}
      <div className="text-center animate-heading-enter">
        <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-wide font-sans">
          Christmas Carols
        </h1>
        <p className="text-xs text-[#E2B867] tracking-widest uppercase font-semibold mt-2 font-sans opacity-90">
          Tamil &amp; English
        </p>
      </div>
    </div>
  );
};
