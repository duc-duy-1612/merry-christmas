import { useState } from 'react';
import { GIFT_CONFIG } from '../config/giftConfig';
import { formatLetterText } from '../types/experience';

interface IntroGateProps {
  visible: boolean;
  recipient: string;
  onStart: () => void;
}

const SIX_ARMS = [0, 60, 120, 180, 240, 300] as const;
const SIX_SUB_ARMS = [30, 90, 150, 210, 270, 330] as const;

export function IntroGate({ visible, recipient, onStart }: IntroGateProps) {
  const [opening, setOpening] = useState(false);

  if (!visible) return null;

  const handleOpen = () => {
    if (opening) return;
    setOpening(true);
    window.setTimeout(() => {
      onStart();
      setOpening(false);
    }, 560);
  };

  return (
    <section
      className={`intro-gate ${opening ? 'intro-gate--opening' : ''}`}
      aria-label="Màn hình mở đầu Giáng sinh"
    >
      <div className="intro-gate__content">
        <p className="intro-gate__eyebrow">{GIFT_CONFIG.introEyebrow}</p>

        {/* Sculpted 6-fold Crystal Snowflake Seal spinning gently over the 3D stardust vortex */}
        <button
          type="button"
          className={`intro-snowflake-btn ${opening ? 'intro-snowflake-btn--burst' : ''}`}
          onClick={handleOpen}
          aria-label="Chạm vào bông tuyết pha lê để thắp sáng đêm Giáng sinh"
        >
          <span className="intro-snowflake__halo" aria-hidden="true" />

          {/* Outer counter-rotating celestial frost ring */}
          <svg
            className="intro-snowflake__ring"
            viewBox="0 0 260 260"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <circle
              cx="130"
              cy="130"
              r="116"
              stroke="#bfe6ff"
              strokeOpacity="0.22"
              strokeWidth="1"
              strokeDasharray="2 7"
            />
            <circle
              cx="130"
              cy="130"
              r="102"
              stroke="#f5d380"
              strokeOpacity="0.24"
              strokeWidth="0.9"
            />
            {SIX_ARMS.map((deg) => (
              <g key={`ring-${deg}`} transform={`rotate(${deg} 130 130)`}>
                <path
                  d="M130 10 L132 16 L138 18 L132 20 L130 26 L128 20 L122 18 L128 16 Z"
                  fill="#ffe8ad"
                  fillOpacity="0.88"
                />
              </g>
            ))}
          </svg>

          {/* Intricate 6-point Filigree Crystal Snowflake */}
          <svg
            className="intro-snowflake__svg"
            viewBox="0 0 260 260"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="flakeBlade" x1="130" y1="22" x2="130" y2="238" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="35%" stopColor="#c4ecff" />
                <stop offset="68%" stopColor="#ffe7ae" />
                <stop offset="100%" stopColor="#ffffff" />
              </linearGradient>
              <radialGradient id="flakeCore" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="45%" stopColor="#ffe39c" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#7cc4ff" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* 6 Major Crystal Branches */}
            {SIX_ARMS.map((deg) => (
              <g key={`arm-${deg}`} transform={`rotate(${deg} 130 130)`}>
                {/* Main tapered crystalline spine */}
                <line
                  x1="130"
                  y1="130"
                  x2="130"
                  y2="34"
                  stroke="url(#flakeBlade)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                {/* Diamond spearhead tip */}
                <path
                  d="M130 24 L135.5 35 L130 44 L124.5 35 Z"
                  fill="#eef9ff"
                  fillOpacity="0.85"
                  stroke="#ffe6ab"
                  strokeWidth="1"
                />
                {/* Upper chevron filigree branches */}
                <path
                  d="M113 55 L130 68 L147 55"
                  stroke="url(#flakeBlade)"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="112" cy="54" r="2.2" fill="#fff7e2" />
                <circle cx="148" cy="54" r="2.2" fill="#fff7e2" />
                {/* Mid wider crystalline chevron + delicate side needles */}
                <path
                  d="M107 76 L130 92 L153 76"
                  stroke="url(#flakeBlade)"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M116 68 L120 79 M144 68 L140 79"
                  stroke="#d9f3ff"
                  strokeOpacity="0.82"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                />
                <circle cx="106" cy="75" r="2.6" fill="#d4f2ff" />
                <circle cx="154" cy="75" r="2.6" fill="#d4f2ff" />
                {/* Inner diamond facet near core */}
                <path
                  d="M130 98 L136 108 L130 116 L124 108 Z"
                  fill="#bae6fd"
                  fillOpacity="0.32"
                  stroke="#ffe8b0"
                  strokeOpacity="0.85"
                  strokeWidth="1"
                />
              </g>
            ))}

            {/* 6 Minor Interleaving Starlight Rays (30° offset) */}
            {SIX_SUB_ARMS.map((deg) => (
              <g key={`sub-${deg}`} transform={`rotate(${deg} 130 130)`}>
                <line
                  x1="130"
                  y1="130"
                  x2="130"
                  y2="72"
                  stroke="#ffe4a4"
                  strokeOpacity="0.72"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                />
                <path
                  d="M130 64 L133.5 72 L130 78 L126.5 72 Z"
                  fill="#ffe8ad"
                  fillOpacity="0.82"
                />
              </g>
            ))}

            {/* Inner Hexagonal Crystal Rosette + Luminous Heart */}
            <polygon
              points="130,104 152.5,117 152.5,143 130,156 107.5,143 107.5,117"
              fill="#0c1733"
              fillOpacity="0.58"
              stroke="#ffe7ac"
              strokeWidth="1.35"
            />
            <circle cx="130" cy="130" r="21" fill="url(#flakeCore)" />
            <path
              d="M130 116 L133 127 L144 130 L133 133 L130 144 L127 133 L116 130 L127 127 Z"
              fill="#fffdf5"
            />
          </svg>
        </button>

        <h1 className="intro-gate__script">{GIFT_CONFIG.introTitle}</h1>

        <p className="intro-gate__subtitle">
          {formatLetterText(GIFT_CONFIG.introSubtitle, recipient)}
        </p>

        <p className="intro-gate__audio-hint">
          Bật âm thanh nhẹ để nghe hộp nhạc Giáng sinh trọn vẹn nhất
        </p>
      </div>
    </section>
  );
}
