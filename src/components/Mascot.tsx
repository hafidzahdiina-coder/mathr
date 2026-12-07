import React from 'react';

export type MascotMood = 'happy' | 'excited' | 'panic' | 'crying' | 'party';

export const Mascot: React.FC<{
  mood: MascotMood;
  caption?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ mood, caption, size = 'md' }) => {
  const sizeClass =
    size === 'sm' ? 'w-16 h-16' : size === 'lg' ? 'w-32 h-32' : 'w-24 h-24';

  const animClass =
    mood === 'panic'
      ? 'animate-panic'
      : mood === 'party'
      ? 'animate-party'
      : 'animate-float';

  const bgRing =
    mood === 'panic'
      ? 'bg-rose-100 border-rose-300'
      : mood === 'crying'
      ? 'bg-sky-100 border-sky-300'
      : mood === 'party'
      ? 'bg-emerald-100 border-emerald-300'
      : 'bg-amber-100 border-amber-300';

  return (
    <div className="flex flex-col items-center gap-2 select-none">
      <div
        className={`relative rounded-full border-4 p-2 shadow-sm transition-colors duration-200 ${bgRing} ${animClass}`}
      >
        <svg
          viewBox="0 0 120 120"
          className={sizeClass}
          role="img"
          aria-label={`Maskot Kucing Mochi ekspresi ${mood}`}
        >
          {/* Party hat */}
          {mood === 'party' && (
            <g>
              <polygon points="60,2 44,30 76,30" fill="#EC4899" stroke="#831843" strokeWidth="2.5" />
              <circle cx="60" cy="4" r="5" fill="#FDE047" />
              <line x1="50" y1="22" x2="70" y2="16" stroke="#FDE047" strokeWidth="3" />
            </g>
          )}

          {/* Cat Ears */}
          <polygon points="24,45 18,14 48,32" fill="#FDBA74" stroke="#7C2D12" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="96,45 102,14 72,32" fill="#FDBA74" stroke="#7C2D12" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="27,40 23,22 42,33" fill="#FDA4AF" />
          <polygon points="93,40 97,22 78,33" fill="#FDA4AF" />

          {/* Cat Head */}
          <ellipse cx="60" cy="66" rx="42" ry="37" fill="#FED7AA" stroke="#7C2D12" strokeWidth="3.5" />

          {/* Forehead stripes */}
          <path d="M54 32 L54 41 M60 30 L60 42 M66 32 L66 41" stroke="#C2410C" strokeWidth="3" strokeLinecap="round" />

          {/* Cheeks */}
          <ellipse cx="32" cy="73" rx="7" ry="4.5" fill="#FDA4AF" opacity="0.85" />
          <ellipse cx="88" cy="73" rx="7" ry="4.5" fill="#FDA4AF" opacity="0.85" />

          {/* Eyes based on mood */}
          {mood === 'happy' && (
            <g>
              <circle cx="43" cy="60" r="6" fill="#1E293B" />
              <circle cx="77" cy="60" r="6" fill="#1E293B" />
              <circle cx="45" cy="58" r="2.2" fill="#FFFFFF" />
              <circle cx="79" cy="58" r="2.2" fill="#FFFFFF" />
            </g>
          )}

          {mood === 'excited' && (
            <g>
              <circle cx="43" cy="60" r="7" fill="#1E293B" />
              <circle cx="77" cy="60" r="7" fill="#1E293B" />
              <circle cx="45" cy="57" r="2.8" fill="#FFFFFF" />
              <circle cx="79" cy="57" r="2.8" fill="#FFFFFF" />
              <circle cx="41" cy="62" r="1.4" fill="#FDE047" />
              <circle cx="75" cy="62" r="1.4" fill="#FDE047" />
            </g>
          )}

          {mood === 'panic' && (
            <g>
              <circle cx="43" cy="58" r="9.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
              <circle cx="77" cy="58" r="9.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
              <circle cx="43" cy="58" r="3" fill="#1E293B" />
              <circle cx="77" cy="58" r="3" fill="#1E293B" />
              {/* Sweat drop */}
              <path d="M97 44 C102 52 102 58 97 58 C92 58 92 52 97 44 Z" fill="#38BDF8" stroke="#0284C7" strokeWidth="1.5" />
            </g>
          )}

          {mood === 'crying' && (
            <g>
              {/* Waterfall tears */}
              <rect x="37" y="64" width="11" height="28" rx="4" fill="#60A5FA" opacity="0.85" />
              <rect x="72" y="64" width="11" height="28" rx="4" fill="#60A5FA" opacity="0.85" />
              {/* Closed squeezed eyes */}
              <path d="M35 60 L48 56 L36 53" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M85 60 L72 56 L84 53" fill="none" stroke="#1E293B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          )}

          {mood === 'party' && (
            <g>
              {/* Cool sunglasses */}
              <rect x="29" y="51" width="26" height="16" rx="5" fill="#0F172A" />
              <rect x="65" y="51" width="26" height="16" rx="5" fill="#0F172A" />
              <line x1="55" y1="57" x2="65" y2="57" stroke="#0F172A" strokeWidth="3" />
              <line x1="33" y1="55" x2="41" y2="62" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="69" y1="55" x2="77" y2="62" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
            </g>
          )}

          {/* Nose */}
          <polygon points="56,69 64,69 60,74" fill="#F43F5E" />

          {/* Mouth */}
          {mood === 'panic' ? (
            <ellipse cx="60" cy="83" rx="7" ry="8" fill="#991B1B" stroke="#7C2D12" strokeWidth="2" />
          ) : mood === 'crying' ? (
            <path d="M49 85 Q54 78 60 84 Q66 78 71 85" fill="none" stroke="#7C2D12" strokeWidth="3" strokeLinecap="round" />
          ) : mood === 'party' ? (
            <path d="M48 76 Q60 90 72 76 Z" fill="#F43F5E" stroke="#7C2D12" strokeWidth="2.5" />
          ) : (
            <path d="M51 77 Q55.5 83 60 77 Q64.5 83 69 77" fill="none" stroke="#7C2D12" strokeWidth="3" strokeLinecap="round" />
          )}

          {/* Whiskers */}
          <g stroke="#7C2D12" strokeWidth="2" strokeLinecap="round" opacity="0.65">
            <line x1="16" y1="64" x2="29" y2="67" />
            <line x1="15" y1="73" x2="28" y2="73" />
            <line x1="104" y1="64" x2="91" y2="67" />
            <line x1="105" y1="73" x2="92" y2="73" />
          </g>
        </svg>
      </div>
      {caption && (
        <div className="bg-white border-2 border-slate-200 rounded-2xl px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 text-center max-w-xs shadow-xs">
          {caption}
        </div>
      )}
    </div>
  );
};
