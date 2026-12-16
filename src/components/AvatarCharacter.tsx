import React from 'react';
import {
  AVATAR_ACCESSORIES,
  AVATAR_BASES,
  AVATAR_BG_COLORS,
  AVATAR_MOODS,
  AVATAR_OUTFITS,
  AVATAR_SKIN_COLORS,
  type AvatarConfig,
} from '../types/payslim';
import { Shuffle } from 'lucide-react';

interface AvatarCharacterProps {
  config: AvatarConfig;
  size?: number;
  level?: number;
  className?: string;
}

export const AvatarCharacter: React.FC<AvatarCharacterProps> = ({
  config,
  size = 64,
  level,
  className = '',
}) => {
  const { base, skinColor, outfit, accessory, mood, bgColor } = config;

  const renderEars = () => {
    switch (base) {
      case 'cat':
        return (
          <g>
            <polygon points="24,38 30,14 46,28" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="76,38 70,14 54,28" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="28,34 32,20 42,29" fill="#F9B4C4" />
            <polygon points="72,34 68,20 58,29" fill="#F9B4C4" />
          </g>
        );
      case 'bunny':
        return (
          <g>
            <ellipse cx="36" cy="20" rx="8" ry="18" transform="rotate(-12 36 20)" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" />
            <ellipse cx="64" cy="20" rx="8" ry="18" transform="rotate(12 64 20)" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" />
            <ellipse cx="36" cy="21" rx="4" ry="12" transform="rotate(-12 36 21)" fill="#F9B4C4" />
            <ellipse cx="64" cy="21" rx="4" ry="12" transform="rotate(12 64 21)" fill="#F9B4C4" />
          </g>
        );
      case 'bear':
        return (
          <g>
            <circle cx="28" cy="28" r="10" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" />
            <circle cx="72" cy="28" r="10" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" />
            <circle cx="28" cy="28" r="5" fill="#F4A2B5" />
            <circle cx="72" cy="28" r="5" fill="#F4A2B5" />
          </g>
        );
      case 'panda':
        return (
          <g>
            <circle cx="28" cy="28" r="10" fill="#2E294E" />
            <circle cx="72" cy="28" r="10" fill="#2E294E" />
          </g>
        );
      case 'shiba':
      case 'fox':
        return (
          <g>
            <polygon points="22,38 26,12 45,27" fill={base === 'fox' ? '#F4976C' : skinColor} stroke="#2E294E" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="78,38 74,12 55,27" fill={base === 'fox' ? '#F4976C' : skinColor} stroke="#2E294E" strokeWidth="2.4" strokeLinejoin="round" />
            <polygon points="26,34 28,18 40,28" fill="#FFF8F3" />
            <polygon points="74,34 72,18 60,28" fill="#FFF8F3" />
          </g>
        );
      case 'owl':
        return (
          <g>
            <polygon points="23,31 28,18 39,26" fill="#C7B2E2" stroke="#2E294E" strokeWidth="2.2" strokeLinejoin="round" />
            <polygon points="77,31 72,18 61,26" fill="#C7B2E2" stroke="#2E294E" strokeWidth="2.2" strokeLinejoin="round" />
          </g>
        );
      case 'frog':
        return (
          <g>
            <circle cx="34" cy="27" r="9" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" />
            <circle cx="66" cy="27" r="9" fill={skinColor} stroke="#2E294E" strokeWidth="2.4" />
          </g>
        );
    }
  };

  const renderFaceDetails = () => {
    const faceFill = base === 'panda' ? '#FFFFFF' : base === 'fox' ? '#F8AE85' : skinColor;
    return (
      <g>
        {/* Head */}
        <ellipse cx="50" cy="48" rx="28" ry="25" fill={faceFill} stroke="#2E294E" strokeWidth="2.4" />

        {/* Species cheeks / markings */}
        {base === 'panda' && (
          <g>
            <ellipse cx="38" cy="46" rx="6.5" ry="5" transform="rotate(-15 38 46)" fill="#2E294E" />
            <ellipse cx="62" cy="46" rx="6.5" ry="5" transform="rotate(15 62 46)" fill="#2E294E" />
          </g>
        )}
        {(base === 'shiba' || base === 'fox') && (
          <path
            d="M24,52 Q36,46 50,53 Q64,46 76,52 Q74,69 50,72 Q26,69 24,52 Z"
            fill="#FFF8F3"
          />
        )}
        {base === 'owl' && (
          <g>
            <circle cx="39" cy="46" r="8.5" fill="#FFFDF9" stroke="#2E294E" strokeWidth="1.8" />
            <circle cx="61" cy="46" r="8.5" fill="#FFFDF9" stroke="#2E294E" strokeWidth="1.8" />
          </g>
        )}

        {/* Blush */}
        <ellipse cx="31" cy="54" rx="4.5" ry="2.6" fill="#F999B7" opacity="0.7" />
        <ellipse cx="69" cy="54" rx="4.5" ry="2.6" fill="#F999B7" opacity="0.7" />

        {/* Eyes based on mood */}
        {mood === 'cool' ? (
          <g>
            <rect x="31" y="41" width="15" height="9" rx="3" fill="#2E294E" />
            <rect x="54" y="41" width="15" height="9" rx="3" fill="#2E294E" />
            <line x1="46" y1="45" x2="54" y2="45" stroke="#2E294E" strokeWidth="2.4" />
            <line x1="34" y1="43" x2="40" y2="43" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="57" y1="43" x2="63" y2="43" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        ) : mood === 'sparkle' ? (
          <g>
            <circle cx="39" cy="46" r="4" fill={base === 'panda' ? '#FFFFFF' : '#2E294E'} />
            <circle cx="61" cy="46" r="4" fill={base === 'panda' ? '#FFFFFF' : '#2E294E'} />
            <circle cx="40.5" cy="44.5" r="1.6" fill="#FDE047" />
            <circle cx="62.5" cy="44.5" r="1.6" fill="#FDE047" />
            <path d="M27,40 L29,37 L31,40 L29,43 Z" fill="#FACC15" />
            <path d="M69,40 L71,37 L73,40 L71,43 Z" fill="#FACC15" />
          </g>
        ) : mood === 'determined' ? (
          <g>
            <circle cx="39" cy="47" r="3.4" fill={base === 'panda' ? '#FFFFFF' : '#2E294E'} />
            <circle cx="61" cy="47" r="3.4" fill={base === 'panda' ? '#FFFFFF' : '#2E294E'} />
            <line x1="34" y1="40" x2="43" y2="43" stroke="#2E294E" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="66" y1="40" x2="57" y2="43" stroke="#2E294E" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        ) : (
          <g>
            <circle cx="39" cy="46" r="3.6" fill={base === 'panda' ? '#FFFFFF' : '#2E294E'} />
            <circle cx="61" cy="46" r="3.6" fill={base === 'panda' ? '#FFFFFF' : '#2E294E'} />
            <circle cx="40.2" cy="44.8" r="1.2" fill="#FFFFFF" />
            <circle cx="62.2" cy="44.8" r="1.2" fill="#FFFFFF" />
          </g>
        )}

        {/* Nose & Mouth */}
        {base === 'owl' ? (
          <polygon points="47,50 53,50 50,55" fill="#F59E0B" stroke="#2E294E" strokeWidth="1.5" strokeLinejoin="round" />
        ) : (
          <g>
            <ellipse cx="50" cy="52" rx="3" ry="2" fill="#2E294E" />
            <path
              d="M45,56 Q50,60 55,56"
              fill="none"
              stroke="#2E294E"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Whiskers for cat */}
        {base === 'cat' && (
          <g stroke="#2E294E" strokeWidth="1.4" strokeLinecap="round" opacity="0.6">
            <line x1="25" y1="50" x2="32" y2="51" />
            <line x1="24" y1="55" x2="32" y2="55" />
            <line x1="75" y1="50" x2="68" y2="51" />
            <line x1="76" y1="55" x2="68" y2="55" />
          </g>
        )}
      </g>
    );
  };

  const renderOutfit = () => {
    switch (outfit) {
      case 'sport':
        return (
          <g>
            <path d="M26,96 C26,76 35,70 50,70 C65,70 74,76 74,96 Z" fill="#5EEAD4" stroke="#2E294E" strokeWidth="2.4" />
            <path d="M42,71 L50,82 L58,71" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="50" y1="82" x2="50" y2="95" stroke="#0F766E" strokeWidth="2" />
          </g>
        );
      case 'teacher':
        return (
          <g>
            <path d="M26,96 C26,76 35,70 50,70 C65,70 74,76 74,96 Z" fill="#FDE68A" stroke="#2E294E" strokeWidth="2.4" />
            <polygon points="43,70 50,80 57,70" fill="#FFFFFF" stroke="#2E294E" strokeWidth="1.6" />
            <polygon points="48,78 52,78 51,92 49,92" fill="#E85D75" />
          </g>
        );
      case 'hero':
        return (
          <g>
            <path d="M22,96 C24,75 34,70 50,70 C66,70 76,75 78,96 Z" fill="#FCA5A5" stroke="#2E294E" strokeWidth="2.4" />
            <path d="M28,96 C28,77 37,71 50,71 C63,71 72,77 72,96 Z" fill="#93C5FD" stroke="#2E294E" strokeWidth="2.2" />
            <polygon points="50,76 52.5,81 58,81.5 54,85 55,90.5 50,87.5 45,90.5 46,85 42,81.5 47.5,81" fill="#FDE047" stroke="#2E294E" strokeWidth="1.2" />
          </g>
        );
      case 'chef':
        return (
          <g>
            <path d="M26,96 C26,76 35,70 50,70 C65,70 74,76 74,96 Z" fill="#FFFFFF" stroke="#2E294E" strokeWidth="2.4" />
            <path d="M40,70 L50,78 L60,70" fill="none" stroke="#F472B6" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="46" cy="83" r="1.6" fill="#2E294E" />
            <circle cx="46" cy="89" r="1.6" fill="#2E294E" />
          </g>
        );
      case 'hoodie':
        return (
          <g>
            <path d="M26,96 C26,76 35,70 50,70 C65,70 74,76 74,96 Z" fill="#C4B5FD" stroke="#2E294E" strokeWidth="2.4" />
            <path d="M36,72 Q50,80 64,72" fill="none" stroke="#2E294E" strokeWidth="2" />
            <line x1="44" y1="76" x2="44" y2="87" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
            <line x1="56" y1="76" x2="56" y2="87" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'thai':
        return (
          <g>
            <path d="M26,96 C26,76 35,70 50,70 C65,70 74,76 74,96 Z" fill="#93C5FD" stroke="#2E294E" strokeWidth="2.4" />
            <path d="M34,72 L56,95 L66,95 L44,70 Z" fill="#FDE047" stroke="#2E294E" strokeWidth="1.6" />
          </g>
        );
    }
  };

  const renderAccessory = () => {
    switch (accessory) {
      case 'none':
        return null;
      case 'headband':
        return (
          <path
            d="M23,39 Q50,29 77,39 L76,34 Q50,24 24,34 Z"
            fill="#FB7185"
            stroke="#2E294E"
            strokeWidth="1.8"
          />
        );
      case 'glasses':
        return (
          <g stroke="#2E294E" strokeWidth="2.2" fill="rgba(255,255,255,0.35)">
            <circle cx="39" cy="46" r="7.5" />
            <circle cx="61" cy="46" r="7.5" />
            <line x1="46.5" y1="46" x2="53.5" y2="46" />
          </g>
        );
      case 'crown':
        return (
          <polygon
            points="35,27 38,14 45,22 50,12 55,22 62,14 65,27"
            fill="#FACC15"
            stroke="#2E294E"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        );
      case 'cap':
        return (
          <g>
            <path d="M27,34 C27,20 73,20 73,34 Z" fill="#60A5FA" stroke="#2E294E" strokeWidth="2" />
            <path d="M24,34 Q50,29 78,34 Q60,38 24,34 Z" fill="#3B82F6" stroke="#2E294E" strokeWidth="1.8" />
          </g>
        );
      case 'ribbon':
        return (
          <g transform="translate(62, 22)">
            <polygon points="0,6 -8,0 -8,12" fill="#F472B6" stroke="#2E294E" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="0,6 8,0 8,12" fill="#F472B6" stroke="#2E294E" strokeWidth="1.6" strokeLinejoin="round" />
            <circle cx="0" cy="6" r="3" fill="#FBCFE8" stroke="#2E294E" strokeWidth="1.5" />
          </g>
        );
    }
  };

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full rounded-full border-2 border-[#E4DCEB] shadow-xs"
        style={{ backgroundColor: bgColor }}
        aria-label={`ตัวละคร ${base}`}
      >
        <clipPath id={`clip-${base}-${size}`}>
          <circle cx="50" cy="50" r="49" />
        </clipPath>
        <g clipPath={`url(#clip-${base}-${size})`}>
          {renderOutfit()}
          {renderEars()}
          {renderFaceDetails()}
          {renderAccessory()}
        </g>
      </svg>
      {typeof level === 'number' && (
        <span
          className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-lg bg-[#1E1B2E] text-white font-mono text-[10px] font-bold leading-none border-2 border-white tabular-nums"
          title={`เลเวล ${level}`}
        >
          Lv.{level}
        </span>
      )}
    </div>
  );
};

interface AvatarCustomizerProps {
  value: AvatarConfig;
  onChange: (next: AvatarConfig) => void;
  level?: number;
}

export const AvatarCustomizer: React.FC<AvatarCustomizerProps> = ({
  value,
  onChange,
  level = 1,
}) => {
  const randomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    onChange({
      base: pick(AVATAR_BASES).id,
      skinColor: pick(AVATAR_SKIN_COLORS),
      outfit: pick(AVATAR_OUTFITS).id,
      accessory: pick(AVATAR_ACCESSORIES).id,
      mood: pick(AVATAR_MOODS).id,
      bgColor: pick(AVATAR_BG_COLORS),
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row items-center gap-5 p-4 rounded-2xl bg-[#F8F5FA] border border-[#EAE4F0]">
        <AvatarCharacter config={value} size={108} level={level} />
        <div className="flex-1 text-center sm:text-left">
          <h4 className="text-base font-bold text-[#1E1B2E]">สตูดิโอสร้างตัวละครของคุณ</h4>
          <p className="text-xs text-[#6B647E] mt-1">
            เลือกคู่หูประจำตัว ชุดคอสตูม และสีพื้นหลัง ตัวละครจะปรากฏบนบอร์ดอันดับและอัปเกรดเลเวลตามน้ำหนักที่ลดได้
          </p>
          <button
            type="button"
            onClick={randomize}
            className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DFD8E8] text-xs font-semibold text-[#3C3552] hover:bg-[#F3EEF8] transition-colors min-h-[40px]"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>สุ่มตัวละครน่ารักๆ</span>
          </button>
        </div>
      </div>

      {/* Base Mascot */}
      <div>
        <label className="block text-xs font-semibold text-[#4B4460] mb-2">1. เลือกตัวละครหลัก</label>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
          {AVATAR_BASES.map((item) => {
            const active = value.base === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange({ ...value, base: item.id })}
                className={`flex flex-col items-center p-2 rounded-xl border text-[11px] font-medium transition-colors min-h-[44px] ${
                  active
                    ? 'bg-[#FFF0EB] border-[#E85D75] text-[#9D2745]'
                    : 'bg-white border-[#E9E4EE] text-[#4B4460] hover:bg-[#F8F5FA]'
                }`}
              >
                <AvatarCharacter config={{ ...value, base: item.id }} size={34} />
                <span className="mt-1 truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Outfit & Accessory */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#4B4460] mb-2">2. ชุดคอสตูม</label>
          <div className="grid grid-cols-2 gap-2">
            {AVATAR_OUTFITS.map((item) => {
              const active = value.outfit === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChange({ ...value, outfit: item.id })}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors min-h-[42px] truncate ${
                    active
                      ? 'bg-[#E6F7F0] border-[#14967F] text-[#0D5C4E]'
                      : 'bg-white border-[#E9E4EE] text-[#4B4460] hover:bg-[#F8F5FA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B4460] mb-2">3. เครื่องประดับ</label>
          <div className="grid grid-cols-2 gap-2">
            {AVATAR_ACCESSORIES.map((item) => {
              const active = value.accessory === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChange({ ...value, accessory: item.id })}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium text-left transition-colors min-h-[42px] truncate ${
                    active
                      ? 'bg-[#F1EDFF] border-[#7C5CFC] text-[#4527A0]'
                      : 'bg-white border-[#E9E4EE] text-[#4B4460] hover:bg-[#F8F5FA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mood & Colors */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-semibold text-[#4B4460] mb-2">4. อารมณ์สีหน้า</label>
          <div className="grid grid-cols-2 gap-2">
            {AVATAR_MOODS.map((item) => {
              const active = value.mood === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChange({ ...value, mood: item.id })}
                  className={`px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors min-h-[40px] truncate ${
                    active
                      ? 'bg-[#FEF6DF] border-[#D99B26] text-[#7A5103]'
                      : 'bg-white border-[#E9E4EE] text-[#4B4460] hover:bg-[#F8F5FA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B4460] mb-2">5. โทนสีตัวละคร</label>
          <div className="flex flex-wrap gap-2">
            {AVATAR_SKIN_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`เลือกสีตัว ${c}`}
                onClick={() => onChange({ ...value, skinColor: c })}
                className={`w-9 h-9 rounded-xl border-2 transition-transform ${
                  value.skinColor === c ? 'border-[#1E1B2E] scale-105' : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#4B4460] mb-2">6. สีพื้นหลังพาสเทล</label>
          <div className="flex flex-wrap gap-2">
            {AVATAR_BG_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`เลือกสีพื้นหลัง ${c}`}
                onClick={() => onChange({ ...value, bgColor: c })}
                className={`w-9 h-9 rounded-xl border-2 transition-transform ${
                  value.bgColor === c ? 'border-[#1E1B2E] scale-105' : 'border-white shadow-xs'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
