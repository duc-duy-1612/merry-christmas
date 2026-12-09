import type { GiftTheme } from '../types/experience';

interface GlobeOverlayProps {
  visible: boolean;
  ready: boolean;
  theme: GiftTheme;
  recipient: string;
  openedCount: number;
  allGiftsOpened: boolean;
  onShake: () => void;
  onOpenLetter: () => void;
  onBackToGifts: () => void;
  onOpenSecretFinale: () => void;
}

export function GlobeOverlay({
  visible,
  ready,
  theme,
  recipient,
  openedCount,
  allGiftsOpened,
  onShake,
  onOpenLetter,
  onBackToGifts,
  onOpenSecretFinale,
}: GlobeOverlayProps) {
  if (!visible) return null;

  return (
    <div className="globe-overlay">
      <header className="globe-header">
        <h1 className="globe-header__title">
          {theme.globeTitleTop}
          <br />
          {theme.globeTitleBottom}
        </h1>
        <p className="globe-header__subtitle" style={{ color: theme.accentHex }}>
          MERRY CHRISTMAS 2026
        </p>
      </header>

      <div className="globe-footer">
        <div className="landmark-plaque" aria-label={theme.plaqueText}>
          {theme.plaqueText}
        </div>

        {ready && (
          <>
            <div className="globe-actions">
              <button
                type="button"
                className="whisper-pill-btn whisper-pill-btn--primary"
                onClick={onOpenLetter}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2.5" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <span>Mở lá thư gửi {recipient}</span>
              </button>

              <button type="button" className="whisper-pill-btn" onClick={onShake}>
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 2v20M2 12h20M4.93 4.93l14.14 14.14M19.07 4.93 4.93 19.07" />
                </svg>
                <span>Lắc cầu tuyết</span>
              </button>

              <button type="button" className="whisper-pill-btn" onClick={onBackToGifts}>
                <span>
                  Chọn quà khác{openedCount > 0 && openedCount < 4 ? ` (${openedCount}/4)` : ''}
                </span>
              </button>

              {allGiftsOpened && (
                <button
                  type="button"
                  className="whisper-pill-btn whisper-pill-btn--finale"
                  onClick={onOpenSecretFinale}
                >
                  <span>✨ Điều bí mật 4/4</span>
                </button>
              )}
            </div>
            <p className="globe-hint">
              Kéo để xoay 360° · Cuộn hoặc chạm đúp để phóng to
            </p>
          </>
        )}
      </div>
    </div>
  );
}
