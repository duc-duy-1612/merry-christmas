import { useCallback, useEffect, useState } from 'react';
import { SCENE_META, SCENE_ORDER, type SceneId } from '../types/experience';

interface CinematicControlsProps {
  scene: SceneId;
  soundOn: boolean;
  onToggleSound: () => void;
  onReplay: () => void;
  onSelectScene: (scene: SceneId) => void;
}

export function CinematicControls({
  scene,
  soundOn,
  onToggleSound,
  onReplay,
  onSelectScene,
}: CinematicControlsProps) {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      void document.exitFullscreen?.().catch(() => undefined);
    }
  }, []);

  return (
    <>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {SCENE_META[scene].announcement}
      </div>

      <div className="top-controls">
        <div>
          {scene === 'sky' && (
            <button
              type="button"
              className="whisper-pill-btn"
              onClick={() => onSelectScene('tree')}
            >
              <span>ĐẾN CÂY THÔNG</span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>

        {/* Luxury top-right cluster inspired by roses-for-you: Sound · Fullscreen · Replay */}
        <div className="top-right-cluster">
          <button
            type="button"
            className={`ghost-icon-btn ${soundOn ? 'ghost-icon-btn--active' : ''}`}
            aria-label={soundOn ? 'Tắt nhạc hộp Giáng sinh' : 'Bật nhạc hộp Giáng sinh'}
            aria-pressed={soundOn}
            title={soundOn ? 'Tắt nhạc hộp' : 'Bật nhạc hộp Giáng sinh'}
            onClick={onToggleSound}
          >
            {soundOn ? (
              <span className="sound-bars" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            ) : (
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            )}
          </button>

          <button
            type="button"
            className="ghost-icon-btn"
            aria-label={isFullscreen ? 'Thoát toàn màn hình' : 'Xem toàn màn hình'}
            title={isFullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
            onClick={handleToggleFullscreen}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {isFullscreen ? (
                <>
                  <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                  <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                  <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                  <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                </>
              ) : (
                <>
                  <path d="M15 3h6v6" />
                  <path d="M9 21H3v-6" />
                  <path d="M21 3l-7 7" />
                  <path d="M3 21l7-7" />
                </>
              )}
            </svg>
          </button>

          <button
            type="button"
            className="replay-pill-btn"
            aria-label="Phát lại từ đầu"
            onClick={onReplay}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>REPLAY</span>
          </button>
        </div>
      </div>

      <nav className="chapter-nav" aria-label="Điều hướng các cảnh Giáng sinh">
        {SCENE_ORDER.map((id) => {
          const active = scene === id;
          return (
            <button
              key={id}
              type="button"
              className={`chapter-dot ${active ? 'chapter-dot--active' : ''}`}
              aria-current={active ? 'step' : undefined}
              aria-label={`Chuyển đến cảnh ${SCENE_META[id].label}`}
              onClick={() => onSelectScene(id)}
            >
              <span className="chapter-dot__pip" aria-hidden="true" />
              <span className="chapter-dot__label">{SCENE_META[id].label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
