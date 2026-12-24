import { useEffect, useRef, useState } from 'react';
import { GIFT_CONFIG } from '../config/giftConfig';
import { soundEngine } from '../engine/audio';
import { formatLetterText, type PersonalizationConfig } from '../types/experience';

interface SecretFinaleModalProps {
  open: boolean;
  personalization: PersonalizationConfig;
  onClose: () => void;
  onChooseAnotherGift: () => void;
}

const CELEBRATION_SPARKS = [
  { id: 0, dx: '-120px', dy: '-96px', glyph: '✦', delay: '0s' },
  { id: 1, dx: '126px', dy: '-92px', glyph: '✦', delay: '0.05s' },
  { id: 2, dx: '-82px', dy: '-128px', glyph: '★', delay: '0.08s' },
  { id: 3, dx: '86px', dy: '-124px', glyph: '★', delay: '0.12s' },
  { id: 4, dx: '0px', dy: '-142px', glyph: '✦', delay: '0.04s' },
  { id: 5, dx: '-148px', dy: '-38px', glyph: '✧', delay: '0.14s' },
  { id: 6, dx: '150px', dy: '-42px', glyph: '✧', delay: '0.1s' },
  { id: 7, dx: '-46px', dy: '-104px', glyph: '❄', delay: '0.16s' },
  { id: 8, dx: '50px', dy: '-108px', glyph: '❄', delay: '0.18s' },
] as const;

export function SecretFinaleModal({
  open,
  personalization,
  onClose,
  onChooseAnotherGift,
}: SecretFinaleModalProps) {
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    if (!open) {
      setAccepted(false);
      return;
    }
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const { recipient, sender } = personalization;
  const { secretFinale } = GIFT_CONFIG;

  const handleCelebrate = () => {
    setAccepted(true);
    soundEngine.playSecretUnlock();
    window.setTimeout(() => soundEngine.playStarDing(), 380);
  };

  return (
    <div
      className="letter-backdrop letter-backdrop--finale"
      role="dialog"
      aria-modal="true"
      aria-labelledby="secret-finale-title"
    >
      <article className="letter-card letter-card--finale">
        <div className="letter-seal" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2l2.4 6.8L21 11.2l-6.6 2.4L12 20.5l-2.4-6.9L3 11.2l6.6-2.4L12 2z" />
          </svg>
        </div>

        <p className="letter-eyebrow">{secretFinale.eyebrow}</p>

        <h2 id="secret-finale-title" className="letter-title">
          {formatLetterText(secretFinale.title, recipient)}
        </h2>

        <p className="letter-salutation">Gửi {recipient},</p>

        <div className="letter-body">
          {secretFinale.paragraphs.map((p, idx) => (
            <p
              key={idx}
              className="letter-paragraph letter-paragraph--slow"
              style={{ animationDelay: `${0.35 + idx * 0.55}s` }}
            >
              {formatLetterText(p, recipient)}
            </p>
          ))}
        </div>

        <div className="letter-signoff letter-signoff--slow">
          <p className="letter-closing">{formatLetterText(secretFinale.closing, recipient)}</p>
          {sender && <p className="letter-signature">{sender}</p>}
        </div>

        {accepted && (
          <div className="finale-accepted-banner" role="status" aria-live="polite">
            <div className="finale-sparks" aria-hidden="true">
              {CELEBRATION_SPARKS.map((sp) => (
                <span
                  key={sp.id}
                  className="finale-spark"
                  style={
                    {
                      '--dx': sp.dx,
                      '--dy': sp.dy,
                      animationDelay: sp.delay,
                    } as React.CSSProperties
                  }
                >
                  {sp.glyph}
                </span>
              ))}
            </div>
            <span>Chúc {recipient} một đêm Noel thật êm và thật nhiều niềm vui ✦</span>
          </div>
        )}

        <p className="letter-footer-greeting">MERRY CHRISTMAS 2026 · PEACE &amp; JOY</p>

        <div className="letter-actions">
          {!accepted && (
            <button
              type="button"
              className="letter-btn letter-btn--finale"
              onClick={handleCelebrate}
            >
              <span>✦ Nhận trọn lời chúc</span>
            </button>
          )}
          <button
            ref={closeRef}
            type="button"
            className="letter-btn letter-btn--accent"
            onClick={onClose}
          >
            <span>Ngắm tiếp cầu tuyết</span>
          </button>
          <button type="button" className="letter-btn" onClick={onChooseAnotherGift}>
            <span>Quay lại cây thông</span>
          </button>
        </div>
      </article>
    </div>
  );
}
