import { useEffect, useRef } from 'react';
import {
  formatLetterText,
  type GiftTheme,
  type PersonalizationConfig,
} from '../types/experience';

interface LetterModalProps {
  open: boolean;
  theme: GiftTheme;
  personalization: PersonalizationConfig;
  openedCount: number;
  allGiftsOpened: boolean;
  onCloseToGlobe: () => void;
  onChooseAnotherGift: () => void;
  onOpenSecretFinale: () => void;
}

export function LetterModal({
  open,
  theme,
  personalization,
  openedCount,
  allGiftsOpened,
  onCloseToGlobe,
  onChooseAnotherGift,
  onOpenSecretFinale,
}: LetterModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseToGlobe();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCloseToGlobe]);

  if (!open) return null;

  const { recipient, sender } = personalization;

  return (
    <div
      className="letter-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="christmas-letter-title"
    >
      <article
        key={theme.id}
        className="letter-card"
        style={
          {
            '--letter-accent': theme.accentHex,
            '--letter-glow': theme.glowHex,
          } as React.CSSProperties
        }
      >
        <div className="letter-seal" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4L12 2z" />
          </svg>
        </div>

        <p className="letter-eyebrow">
          {theme.name} · {theme.whisperLabel}
        </p>

        <h2 id="christmas-letter-title" className="letter-title">
          {theme.letterTitle}
        </h2>

        <p className="letter-salutation">Gửi {recipient},</p>

        <div className="letter-body">
          {theme.paragraphs.map((p, idx) => (
            <p
              key={idx}
              className="letter-paragraph letter-paragraph--slow"
              style={{ animationDelay: `${0.32 + idx * 0.52}s` }}
            >
              {formatLetterText(p, recipient)}
            </p>
          ))}
        </div>

        <div className="letter-signoff letter-signoff--slow">
          <p className="letter-closing">{formatLetterText(theme.closing, recipient)}</p>
          {sender && <p className="letter-signature">{sender}</p>}
        </div>

        <p className="letter-footer-greeting">MERRY CHRISTMAS 2026</p>

        <div className="letter-actions">
          {allGiftsOpened && (
            <button
              type="button"
              className="letter-btn letter-btn--finale"
              onClick={onOpenSecretFinale}
            >
              <span>✨ Mở điều bí mật 4/4</span>
            </button>
          )}

          <button
            ref={closeBtnRef}
            type="button"
            className="letter-btn letter-btn--accent"
            onClick={onCloseToGlobe}
          >
            <span>Ngắm tiếp cầu tuyết</span>
          </button>

          <button type="button" className="letter-btn" onClick={onChooseAnotherGift}>
            <span>
              Mở hộp quà khác{openedCount > 0 && openedCount < 4 ? ` (${openedCount}/4)` : ''}
            </span>
          </button>
        </div>
      </article>
    </div>
  );
}
