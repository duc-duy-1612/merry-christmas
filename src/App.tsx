import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AtmosphereBackdrop } from './components/AtmosphereBackdrop';
import { ExperienceCanvas } from './components/ExperienceCanvas';
import { IntroGate } from './components/IntroGate';
import { GiftOverlay } from './components/GiftOverlay';
import { GlobeOverlay } from './components/GlobeOverlay';
import { LetterModal } from './components/LetterModal';
import { SecretFinaleModal } from './components/SecretFinaleModal';
import { CinematicControls } from './components/CinematicControls';
import { soundEngine } from './engine/audio';
import {
  GIFT_ORDER,
  GIFT_THEMES,
  parsePersonalization,
  SCENE_ORDER,
  type GiftId,
  type ProjectedGiftHitbox,
  type SceneId,
} from './types/experience';

export function App() {
  const [introOpen, setIntroOpen] = useState(true);
  const [scene, setScene] = useState<SceneId>('sky');
  const [selectedGift, setSelectedGift] = useState<GiftId>('crimson');
  const [openedGifts, setOpenedGifts] = useState<Set<GiftId>>(() => new Set());
  const [hoveredGift, setHoveredGift] = useState<GiftId | null>(null);
  const [openingGift, setOpeningGift] = useState<{ id: GiftId; startedAt: number } | null>(null);
  const [giftHitboxes, setGiftHitboxes] = useState<ProjectedGiftHitbox[]>([]);
  const [giftsInteractive, setGiftsInteractive] = useState(false);
  const [globeReady, setGlobeReady] = useState(false);
  const [shakeSignal, setShakeSignal] = useState(0);
  const [replaySignal, setReplaySignal] = useState(0);
  const [soundOn, setSoundOn] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [secretFinaleOpen, setSecretFinaleOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  const personalization = useMemo(
    () => parsePersonalization(typeof window !== 'undefined' ? window.location.search : ''),
    []
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3600);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    return () => {
      soundEngine.dispose();
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (introOpen || secretFinaleOpen) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const idx = SCENE_ORDER.indexOf(scene);
      if (idx === -1) return;
      const nextIdx =
        e.key === 'ArrowRight'
          ? Math.min(SCENE_ORDER.length - 1, idx + 1)
          : Math.max(0, idx - 1);
      const target = SCENE_ORDER[nextIdx];
      if (target && target !== scene) {
        setOpeningGift(null);
        setHoveredGift(null);
        if (target === 'globe' || target === 'letter') setGlobeReady(true);
        setScene(target);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [scene, introOpen, secretFinaleOpen]);

  const handleStartFromIntro = useCallback(() => {
    const enabled = soundEngine.startWithIntroUnlock();
    setSoundOn(enabled);
    setIntroOpen(false);
    setScene('sky');
  }, []);

  const handleToggleSound = useCallback(() => {
    const enabled = soundEngine.toggle();
    setSoundOn(enabled);
  }, []);

  const handleReplay = useCallback(() => {
    setOpeningGift(null);
    setHoveredGift(null);
    setGiftsInteractive(false);
    setGiftHitboxes([]);
    setGlobeReady(false);
    setSecretFinaleOpen(false);
    setIntroOpen(false);
    setScene('sky');
    setReplaySignal((n) => n + 1);
  }, []);

  const handleSelectScene = useCallback((next: SceneId) => {
    setOpeningGift(null);
    setHoveredGift(null);
    setSecretFinaleOpen(false);
    if (next === 'tree') {
      setGiftsInteractive(false);
      setGiftHitboxes([]);
    }
    if (next === 'globe') {
      setGlobeReady(false);
    }
    if (next === 'letter') {
      setGlobeReady(true);
      soundEngine.playLetterOpen();
    }
    setScene(next);
  }, []);

  const handleSkyComplete = useCallback(() => {
    setScene((current) => (current === 'sky' ? 'tree' : current));
  }, []);

  const handleGiftHitboxes = useCallback(
    (hitboxes: ProjectedGiftHitbox[], interactive: boolean) => {
      setGiftHitboxes(hitboxes);
      setGiftsInteractive(interactive);
    },
    []
  );

  const handleOpenGift = useCallback(
    (giftId: GiftId) => {
      setSelectedGift(giftId);
      setHoveredGift(null);
      setGiftsInteractive(false);
      soundEngine.playGiftOpen();
      setOpeningGift({ id: giftId, startedAt: 0 });
      setOpenedGifts((prev) => {
        if (prev.has(giftId)) return prev;
        const next = new Set(prev);
        next.add(giftId);
        if (next.size === GIFT_ORDER.length) {
          window.setTimeout(() => {
            soundEngine.playSecretUnlock();
            showToast(`✨ Đã mở đủ 4/4 hộp quà — Điều bí mật cuối cùng đã mở khóa!`);
          }, 2600);
        }
        return next;
      });
    },
    [showToast]
  );

  const handleGiftOpenComplete = useCallback(() => {
    setOpeningGift(null);
    setGlobeReady(false);
    setScene('globe');
  }, []);

  const handleShakeGlobe = useCallback(() => {
    setShakeSignal((n) => n + 1);
    soundEngine.playSnowShake();
  }, []);

  const handleOpenLetter = useCallback(() => {
    soundEngine.playLetterOpen();
    setScene('letter');
  }, []);

  const handleCloseToGlobe = useCallback(() => {
    setScene('globe');
  }, []);

  const handleBackToGifts = useCallback(() => {
    setOpeningGift(null);
    setHoveredGift(null);
    setSecretFinaleOpen(false);
    setScene('tree');
  }, []);

  const handleOpenSecretFinale = useCallback(() => {
    soundEngine.playSecretUnlock();
    setScene('letter');
    setSecretFinaleOpen(true);
  }, []);

  const activeTheme = GIFT_THEMES[selectedGift];
  const allGiftsOpened = openedGifts.size >= GIFT_ORDER.length;

  return (
    <main className="experience-shell">
      <AtmosphereBackdrop scene={scene} theme={activeTheme} />

      <ExperienceCanvas
        introOpen={introOpen}
        scene={scene}
        selectedGift={selectedGift}
        hoveredGift={hoveredGift}
        openingGift={openingGift}
        shakeSignal={shakeSignal}
        replaySignal={replaySignal}
        reducedMotion={reducedMotion}
        onSkyComplete={handleSkyComplete}
        onGiftHitboxes={handleGiftHitboxes}
        onHoverGift={setHoveredGift}
        onOpenGift={handleOpenGift}
        onGiftOpenComplete={handleGiftOpenComplete}
        onGlobeReady={setGlobeReady}
      />

      <div className="cinematic-vignette" aria-hidden="true" />

      <IntroGate
        visible={introOpen}
        recipient={personalization.recipient}
        onStart={handleStartFromIntro}
      />

      {!introOpen && scene === 'sky' && (
        <div className="sky-caption">
          <p className="sky-caption__eyebrow">MERRY CHRISTMAS · 2026</p>
          <p className="sky-caption__script">Merry Christmas</p>
          <p className="sky-caption__line">
            Giữa đêm trăng sao, ông già Noel đang mang theo 4 món quà nhỏ gửi đến {personalization.recipient}…
          </p>
        </div>
      )}

      <GiftOverlay
        visible={!introOpen && scene === 'tree' && giftsInteractive && !openingGift}
        hitboxes={giftHitboxes}
        hoveredGift={hoveredGift}
        openedGifts={openedGifts}
        recipient={personalization.recipient}
        onHoverGift={setHoveredGift}
        onSelectGift={handleOpenGift}
        onOpenSecretFinale={handleOpenSecretFinale}
      />

      <GlobeOverlay
        visible={!introOpen && scene === 'globe' && !secretFinaleOpen}
        ready={globeReady}
        theme={activeTheme}
        recipient={personalization.recipient}
        openedCount={openedGifts.size}
        allGiftsOpened={allGiftsOpened}
        onShake={handleShakeGlobe}
        onOpenLetter={handleOpenLetter}
        onBackToGifts={handleBackToGifts}
        onOpenSecretFinale={handleOpenSecretFinale}
      />

      <LetterModal
        open={!introOpen && scene === 'letter' && !secretFinaleOpen}
        theme={activeTheme}
        personalization={personalization}
        openedCount={openedGifts.size}
        allGiftsOpened={allGiftsOpened}
        onCloseToGlobe={handleCloseToGlobe}
        onChooseAnotherGift={handleBackToGifts}
        onOpenSecretFinale={handleOpenSecretFinale}
      />

      <SecretFinaleModal
        open={secretFinaleOpen}
        personalization={personalization}
        onClose={() => {
          setSecretFinaleOpen(false);
          setScene('globe');
        }}
        onChooseAnotherGift={handleBackToGifts}
      />

      {toastMsg && (
        <div className="cinematic-toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}

      {!introOpen && (
        <CinematicControls
          scene={scene}
          soundOn={soundOn}
          onToggleSound={handleToggleSound}
          onReplay={handleReplay}
          onSelectScene={handleSelectScene}
        />
      )}
    </main>
  );
}

export default App;
