import {
  GIFT_ORDER,
  GIFT_THEMES,
  type GiftId,
  type ProjectedGiftHitbox,
} from '../types/experience';
import { soundEngine } from '../engine/audio';

interface GiftOverlayProps {
  visible: boolean;
  hitboxes: ProjectedGiftHitbox[];
  hoveredGift: GiftId | null;
  openedGifts: ReadonlySet<GiftId>;
  recipient: string;
  onHoverGift: (gift: GiftId | null) => void;
  onSelectGift: (gift: GiftId) => void;
  onOpenSecretFinale: () => void;
}

export function GiftOverlay({
  visible,
  hitboxes,
  hoveredGift,
  openedGifts,
  recipient,
  onHoverGift,
  onSelectGift,
  onOpenSecretFinale,
}: GiftOverlayProps) {
  if (!visible) return null;

  const openedCount = openedGifts.size;
  const allOpened = openedCount >= GIFT_ORDER.length;

  const promptText =
    openedCount === 0
      ? `Ông già Noel đã gửi 4 hộp quà dưới gốc cây — hãy chọn một món quà dành cho ${recipient}`
      : allOpened
        ? `Cả 4/4 quả cầu tuyết đều đã sáng đèn — có một điều bí mật cuối cùng dành cho ${recipient}`
        : `Đã mở ${openedCount}/4 hộp quà — vẫn còn ${GIFT_ORDER.length - openedCount} quả cầu tuyết bất ngờ nữa dành cho ${recipient}…`;

  return (
    <div className="gift-overlay">
      {hitboxes.map((hb) => {
        const theme = GIFT_THEMES[hb.id];
        const isHovered = hoveredGift === hb.id;
        const isOpened = openedGifts.has(hb.id);
        const size = Math.max(52, hb.radius * 2);
        return (
          <button
            key={hb.id}
            type="button"
            className="gift-hit-btn"
            style={{
              left: `${hb.x}px`,
              top: `${hb.y}px`,
              width: `${size}px`,
              height: `${size}px`,
            }}
            aria-label={`Mở ${theme.name}: ${theme.whisperLabel}${isOpened ? ' (đã mở)' : ''}`}
            onMouseEnter={() => {
              soundEngine.playGiftHover();
              onHoverGift(hb.id);
            }}
            onMouseLeave={() => onHoverGift(null)}
            onFocus={() => onHoverGift(hb.id)}
            onBlur={() => onHoverGift(null)}
            onClick={() => onSelectGift(hb.id)}
          >
            {isHovered && (
              <span className="gift-tooltip">
                {isOpened ? '★ ' : ''}
                {theme.whisperLabel}
              </span>
            )}
          </button>
        );
      })}

      <div className="tree-prompt">
        <p className="tree-prompt__text">{promptText}</p>
        <div className="tree-quick-gifts" role="group" aria-label="Chọn một trong bốn hộp quà">
          {GIFT_ORDER.map((id) => {
            const theme = GIFT_THEMES[id];
            const isHovered = hoveredGift === id;
            const isOpened = openedGifts.has(id);
            return (
              <button
                key={id}
                type="button"
                className={`tree-gift-chip ${isHovered ? 'tree-gift-chip--hovered' : ''} ${
                  isOpened ? 'tree-gift-chip--opened' : ''
                }`}
                onMouseEnter={() => {
                  soundEngine.playGiftHover();
                  onHoverGift(id);
                }}
                onMouseLeave={() => onHoverGift(null)}
                onClick={() => onSelectGift(id)}
              >
                <span
                  className="tree-gift-chip__dot"
                  style={{ backgroundColor: theme.accentHex }}
                  aria-hidden="true"
                />
                <span>{theme.whisperLabel}</span>
                {isOpened && (
                  <span className="tree-gift-chip__star" aria-label="Đã mở" title="Đã mở">
                    ★
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {allOpened && (
          <div className="tree-finale-cta-wrap">
            <button
              type="button"
              className="whisper-pill-btn whisper-pill-btn--finale"
              onClick={onOpenSecretFinale}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4L12 2z" />
              </svg>
              <span>Mở điều bí mật cuối cùng (4/4)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
