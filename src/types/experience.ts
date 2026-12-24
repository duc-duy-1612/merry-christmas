import { GIFT_CONFIG } from '../config/giftConfig';

export type SceneId = 'sky' | 'tree' | 'globe' | 'letter';

export type GiftId = 'crimson' | 'sapphire' | 'amethyst' | 'emerald';

export interface GiftTheme {
  id: GiftId;
  name: string;
  whisperLabel: string;
  globeTitleTop: string;
  globeTitleBottom: string;
  plaqueText: string;
  snowTint: [number, number, number];
  boxRgb: [number, number, number];
  ribbonRgb: [number, number, number];
  accentHex: string;
  glowHex: string;
  fireworkColors: [number, number, number][];
  globeHighlight: [number, number, number];
  shortTagline: string;
  letterTitle: string;
  paragraphs: string[];
  closing: string;
}

export interface PersonalizationConfig {
  recipient: string;
  sender: string;
  hasCustomRecipient: boolean;
}

export interface ProjectedGiftHitbox {
  id: GiftId;
  x: number;
  y: number;
  radius: number;
  visible: boolean;
}

export const SCENE_ORDER: readonly SceneId[] = ['sky', 'tree', 'globe', 'letter'] as const;

export const SCENE_META: Record<SceneId, { label: string; announcement: string }> = {
  sky: {
    label: 'Đêm trăng',
    announcement: 'Cảnh 1: Ông già Noel cưỡi tuần lộc bay giữa đêm trăng sao và đáp xuống cây thông.',
  },
  tree: {
    label: 'Cây thông',
    announcement:
      'Cảnh 2: Cây thông Giáng sinh phát sáng cùng 4 hộp quà dưới gốc. Hãy chọn một hộp quà để mở.',
  },
  globe: {
    label: 'Cầu tuyết',
    announcement:
      'Cảnh 3: Quả cầu tuyết Giáng sinh tại Thành phố Hồ Chí Minh cùng Landmark 81. Bạn có thể xoay cầu, lắc tuyết hoặc mở lá thư ở chân cầu.',
  },
  letter: {
    label: 'Lá thư',
    announcement: 'Cảnh 4: Lá thư Giáng sinh mở ra trên nền quả cầu tuyết và pháo hoa đêm sao.',
  },
};

export const GIFT_THEMES: Record<GiftId, GiftTheme> = {
  crimson: {
    id: 'crimson',
    name: 'Hộp Quà Đỏ',
    whisperLabel: 'Rực Rỡ & Tươi Vui',
    globeTitleTop: 'Winter Bloom',
    globeTitleBottom: 'Crystal Tulip',
    plaqueText: 'CRYSTAL TULIP',
    snowTint: [255, 224, 236],
    boxRgb: [232, 54, 72],
    ribbonRgb: [255, 217, 125],
    accentHex: '#ff6b8b',
    glowHex: 'rgba(255, 107, 139, 0.45)',
    fireworkColors: [
      [255, 92, 132],
      [255, 217, 125],
      [255, 168, 208],
      [255, 118, 128],
    ],
    globeHighlight: [255, 142, 172],
    shortTagline: 'Giữa đêm đông lung linh, chúc em luôn tươi tắn và rạng rỡ như nụ tulip pha lê',
    letterTitle: 'Chúc một mùa Giáng sinh rạng rỡ',
    paragraphs: [
      'Giáng sinh lại về mang theo không khí se lạnh dịu nhẹ của những ngày cuối năm. Gửi tặng {recipient} nụ tulip pha lê lấp lánh này như một lời chúc thật tươi vui cho đêm Noel.',
      'Chúc {recipient} lúc nào cũng giữ được nguồn năng lượng tích cực, luôn rạng rỡ, tự tin và tỏa sáng theo cách riêng của mình.',
      'Mong rằng mùa lễ hội năm nay sẽ mang đến cho {recipient} thật nhiều niềm vui bất ngờ và những kỷ niệm thật đẹp!',
    ],
    closing: 'Chúc {recipient} một Giáng sinh thật rực rỡ,',
  },
  sapphire: {
    id: 'sapphire',
    name: 'Hộp Quà Xanh',
    whisperLabel: 'Đêm Đông Bình An',
    globeTitleTop: 'Peaceful Winter',
    globeTitleBottom: 'Snowman Night',
    plaqueText: 'SNOWMAN NIGHT',
    snowTint: [224, 244, 255],
    boxRgb: [52, 128, 245],
    ribbonRgb: [255, 224, 140],
    accentHex: '#7cc4ff',
    glowHex: 'rgba(124, 196, 255, 0.45)',
    fireworkColors: [
      [108, 192, 255],
      [255, 224, 140],
      [175, 232, 255],
      [255, 130, 165],
    ],
    globeHighlight: [120, 210, 255],
    shortTagline: 'Hai chú người tuyết nhỏ dưới ánh đèn vàng gửi lời chúc bình an đêm Giáng sinh',
    letterTitle: 'Chúc một đêm Giáng sinh thật bình an',
    paragraphs: [
      'Sau một năm bận rộn với biết bao công việc và học tập, hy vọng những ngày Giáng sinh này sẽ là khoảng lặng thật êm để {recipient} được nghỉ ngơi và nạp lại năng lượng.',
      'Nhìn những bông tuyết rơi nhẹ quanh hai chú người tuyết nhỏ kia, chúc mọi mệt mỏi hay áp lực của năm cũ đều tan biến thật nhanh, chỉ giữ lại sự nhẹ nhõm và vui vẻ.',
      'Chúc {recipient} luôn mạnh khỏe, bình an và luôn có những ngày thật thư thái, dễ chịu nhé.',
    ],
    closing: 'Chúc mọi điều bình yên luôn đến với {recipient},',
  },
  amethyst: {
    id: 'amethyst',
    name: 'Hộp Quà Tím',
    whisperLabel: 'Ấm Áp Tháng 12',
    globeTitleTop: 'Warmth In December',
    globeTitleBottom: 'Winter Cabin',
    plaqueText: 'WINTER CABIN',
    snowTint: [238, 228, 255],
    boxRgb: [168, 88, 246],
    ribbonRgb: [255, 219, 135],
    accentHex: '#d896ff',
    glowHex: 'rgba(216, 150, 255, 0.45)',
    fireworkColors: [
      [216, 132, 255],
      [255, 214, 118],
      [255, 146, 206],
      [232, 238, 255],
    ],
    globeHighlight: [255, 218, 124],
    shortTagline: 'Ngôi nhà gỗ phủ tuyết tỏa ánh đèn vàng ấm áp gửi lời chúc Giáng sinh an lành',
    letterTitle: 'Chút ấm áp cho những ngày cuối năm',
    paragraphs: [
      'Gửi vào quả cầu tuyết nhỏ này một ngôi nhà gỗ mái phủ đầy tuyết với ô cửa sổ sáng đèn vàng ấm áp — mong rằng mùa đông của {recipient} lúc nào cũng ấm cúng và dễ chịu như thế.',
      'Chúc {recipient} có thật nhiều buổi tối quây quần vui vẻ, thưởng thức những món ăn ngon và lưu lại nhiều khoảnh khắc đáng nhớ bên người thân và bạn bè.',
      'Giáng sinh an lành nhé {recipient}, mong những điều tử tế và ấm áp nhất luôn vây quanh {recipient} mỗi ngày.',
    ],
    closing: 'Gửi thật nhiều hơi ấm Giáng sinh đến {recipient},',
  },
  emerald: {
    id: 'emerald',
    name: 'Hộp Quà Ngọc',
    whisperLabel: 'Điều Ước Năm 2026',
    globeTitleTop: 'Wish Upon 2026',
    globeTitleBottom: 'Starlit Ferris Wheel',
    plaqueText: 'FERRIS WHEEL 2026',
    snowTint: [220, 252, 240],
    boxRgb: [36, 184, 114],
    ribbonRgb: [255, 222, 132],
    accentHex: '#6ee7b7',
    glowHex: 'rgba(110, 231, 183, 0.45)',
    fireworkColors: [
      [88, 238, 164],
      [255, 220, 128],
      [126, 224, 255],
      [255, 118, 138],
    ],
    globeHighlight: [110, 242, 178],
    shortTagline: 'Vòng quay ánh sao rực rỡ chúc em một năm mới 2026 thật nhiều may mắn',
    letterTitle: 'Chúc mọi điều ước năm 2026 thành hiện thực',
    paragraphs: [
      'Chỉ còn vài ngày nữa là khép lại năm cũ để chào đón năm 2026. Vòng quay lấp lánh trong quả cầu tuyết này tượng trưng cho một khởi đầu mới đầy hứng khởi và thuận lợi.',
      'Chúc tất cả những kế hoạch, mục tiêu và điều ước mà {recipient} đang ấp ủ cho năm 2026 đều diễn ra suôn sẻ, hanh thông và gặt hái thật nhiều thành quả xứng đáng.',
      'Merry Christmas & Happy New Year 2026 nhé {recipient}! Chúc {recipient} một năm mới rực rỡ, hạnh phúc và gặp toàn chuyện vui!',
    ],
    closing: 'Chúc {recipient} một năm 2026 thật tuyệt vời,',
  },
};

export const GIFT_ORDER: readonly GiftId[] = [
  'crimson',
  'sapphire',
  'amethyst',
  'emerald',
] as const;

export function parsePersonalization(search: string): PersonalizationConfig {
  const params = new URLSearchParams(search);
  const rawTo = (params.get('to') ?? '').trim().slice(0, 32);
  const rawFrom = (params.get('from') ?? '').trim().slice(0, 32);
  const safeTo = rawTo.replace(/[<>"'`]/g, '');
  const safeFrom = rawFrom.replace(/[<>"'`]/g, '');
  return {
    recipient: safeTo || GIFT_CONFIG.defaultRecipient,
    sender: safeFrom || GIFT_CONFIG.defaultSender,
    hasCustomRecipient: Boolean(safeTo),
  };
}

export function formatLetterText(template: string, recipient: string): string {
  return template.replace(/\{recipient\}/g, recipient);
}
