import React, { useState, useEffect, useCallback } from 'react';
import { Star, Download, X } from 'lucide-react';

interface NavbarProps {
  onShowFavorites: () => void;
  showFavoritesOnly: boolean;
  favoritesCount: number;
  onInstallClick: () => void;
  isInstalled: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  onShowFavorites,
  showFavoritesOnly,
  favoritesCount,
  onInstallClick,
  isInstalled,
}) => {
  const [modalMounted, setModalMounted] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const openModal = useCallback(() => {
    setModalMounted(true);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setModalVisible(true));
    });
  }, []);

  // #3 & #4 Allow reversals + Shortened 115ms exit
  const closeModal = useCallback(() => {
    setModalVisible(false);
    setTimeout(() => {
      setModalMounted(false);
    }, 120);
  }, []);

  useEffect(() => {
    if (!modalMounted) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalMounted, closeModal]);

  return (
    <>
      <header className="sticky top-0 z-30 glass-nav pt-safe backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          {/* Brand: Sacred Medallion + Title */}
          <div className="flex items-center space-x-3">
            {/* #11 & #12 Shared crop + proportional corner radius (10px) */}
            <button
              type="button"
              onClick={openModal}
              style={{ viewTransitionName: modalMounted ? undefined : 'sacred-medallion' }}
              className="group relative w-9 h-9 rounded-[10px] overflow-hidden border border-[#D4AF37]/60 shadow-[0_0_12px_rgba(212,175,55,0.2)] shrink-0 bg-slate-900 btn-press focus:outline-none focus:ring-1 focus:ring-[#D4AF37]/50"
              title="View sacred icon of Our Lady of Perpetual Help"
              aria-label="View sacred icon of Our Lady of Perpetual Help"
            >
              <img
                src="/mother_of_perpetual_help.jpg"
                alt="Sacred Byzantine icon of Our Lady of Perpetual Help"
                className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
              />
            </button>

            <div>
              <h1 className="text-base font-semibold text-white tracking-wide leading-tight">
                Christmas Carols
              </h1>
              <p className="text-[11px] text-[#E2B867]/80 font-sans font-medium">
                Tamil &amp; English Lyrics
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center space-x-2">
            {/* Starred Carols Filter Button (#13 reserved digit space) */}
            <button
              type="button"
              onClick={onShowFavorites}
              className={`flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-medium transition-all duration-150 btn-press tabular-numbers ${
                showFavoritesOnly
                  ? 'bg-[#D4AF37] text-slate-950 font-semibold shadow-sm'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700/60'
              }`}
              title="Filter starred carols"
              aria-label="Filter starred carols"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  showFavoritesOnly ? 'fill-slate-950 text-slate-950' : 'text-[#E2B867] fill-[#E2B867]'
                }`}
              />
              <span className="min-w-[1.6ch] text-center">{favoritesCount}</span>
            </button>

            {/* Install PWA Button */}
            {!isInstalled && (
              <button
                type="button"
                onClick={onInstallClick}
                className="flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500/40 transition-all duration-150 btn-press shadow-sm"
                title="Install app to your home screen"
                aria-label="Install app"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">Install</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Sacred Icon Modal Viewer (Interruptible transition: 200ms in, 115ms out) */}
      {modalMounted && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md transition-opacity ${
            modalVisible ? 'opacity-100 duration-200' : 'opacity-0 duration-120 pointer-events-none'
          }`}
          onClick={closeModal}
        >
          <div
            className={`relative max-w-sm w-full bg-[#0E131F] rounded-[20px] border border-[#D4AF37]/50 shadow-[0_16px_50px_rgba(0,0,0,0.8)] overflow-hidden p-5 text-center transition-all ease-out ${
              modalVisible
                ? 'opacity-100 scale-100 translate-y-0 duration-200'
                : 'opacity-0 scale-95 translate-y-2 duration-120'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeModal}
              className="absolute top-3.5 right-3.5 w-9 h-9 rounded-full bg-slate-800/80 hover:bg-slate-700 border border-slate-600/50 flex items-center justify-center text-slate-300 hover:text-white transition-colors duration-150 btn-press"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>

            {/* #12 Proportional radius (16px) */}
            <div className="w-48 h-60 mx-auto rounded-[16px] overflow-hidden border border-[#D4AF37]/70 shadow-[0_0_25px_rgba(212,175,55,0.25)] bg-black">
              <img
                src="/mother_of_perpetual_help.jpg"
                alt="Sacred Byzantine icon of Our Lady of Perpetual Help"
                className="w-full h-full object-cover object-top"
              />
            </div>

            <h3 className="mt-4 text-base font-semibold text-white tracking-wide">
              Our Lady of Perpetual Help
            </h3>
            <p className="text-xs text-[#E2B867] font-medium mt-1">
              நித்திய சகாய மாதா
            </p>
            <p className="text-[11px] text-slate-300 mt-2 italic">
              &ldquo;Sing joyful carols to the newborn King&rdquo;
            </p>
          </div>
        </div>
      )}
    </>
  );
};
