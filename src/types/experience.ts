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
    whisperLabel: 'Gửi Điều Thương Nhất',
    globeTitleTop: 'Only For You',
    globeTitleBottom: 'Crystal Tulip',
    plaqueText: 'ONLY FOR YOU',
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
    shortTagline: 'Giữa đêm đông rực rỡ, có một nụ tulip pha lê nở riêng dành cho Hiền',
    letterTitle: 'Gửi người làm mùa đông này ấm lên',
    paragraphs: [
      'Người ta hay nói Sài Gòn tháng Mười Hai không đủ lạnh để thấy rõ mùa đông, nhưng từ khi có sự xuất hiện của {recipient}, tui lại thấy từng buổi tối cuối năm bỗng trở nên dịu dàng và đáng mong chờ hơn rất nhiều.',
      'Tui đã gói ghém cả một nụ tulip pha lê lấp lánh vào trong quả cầu tuyết nhỏ này — chỉ để mong khi {recipient} mở ra, trên môi sẽ khẽ có một nụ cười thật nhẹ và cảm nhận được sự trân trọng tui dành riêng cho {recipient}.',
      'Giáng sinh an lành nhé {recipient}. Không cần điều gì quá lớn lao, chỉ mong {recipient} luôn được bình yên, luôn rạng rỡ theo cách riêng của mình… và nếu có thể, cho tui được ở cạnh nghe {recipient} kể chuyện thêm thật nhiều mùa Giáng sinh nữa.',
    ],
    closing: 'Thương gửi từ một người vẫn luôn nghĩ về {recipient},',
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
    shortTagline: 'Hai chú người tuyết nhỏ nắm tay nhau dưới ánh đèn vàng giữ ấm đêm đông bình yên',
    letterTitle: 'Một chút bình yên cho đêm Giáng sinh',
    paragraphs: [
      'Một năm trôi qua chắc hẳn đã có những ngày {recipient} mệt mỏi đến mức chỉ muốn thu mình lại trong một góc thật êm. Nên món quà này là hai chú người tuyết nhỏ nắm tay nhau dưới ánh đèn vàng ấm áp tui gửi đến {recipient}.',
      'Nhìn những bông tuyết rơi chầm chậm quanh hai dáng nhỏ đứng cạnh nhau kia, tui mong mọi muộn phiền của {recipient} cũng sẽ nhẹ nhàng tan đi — chỉ giữ lại cảm giác ấm lòng và những điều tử tế nhất.',
      'Chúc {recipient} một mùa Giáng sinh thật dịu dàng. Bất cứ lúc nào thấy thế giới ngoài kia ồn ào quá, nhớ rằng vẫn luôn có tui ở đây sẵn sàng lắng nghe {recipient} bất kể sớm tối.',
    ],
    closing: 'Mong mọi điều dịu êm nhất luôn tìm đến {recipient},',
  },
  amethyst: {
    id: 'amethyst',
    name: 'Hộp Quà Tím',
    whisperLabel: 'Khoảnh Khắc Lấp Lánh',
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
    shortTagline: 'Ngôi nhà gỗ phủ tuyết tỏa ánh đèn vàng mật ong ấm cúng giữa đêm tháng Mười Hai',
    letterTitle: 'Góc trú đông ấm áp dành riêng cho Hiền',
    paragraphs: [
      'Có những khoảnh khắc tưởng chừng nhỏ bé lắm, nhưng lạ là mỗi lần được trò chuyện hay nhìn thấy {recipient} cười, tui lại thấy ấm lòng hệt như ánh đèn vàng mật ong hắt ra từ ô cửa sổ ngôi nhà gỗ giữa đêm tuyết vậy.',
      'Tui gói vào quả cầu này một căn nhà gỗ mái phủ tuyết dày, có làn khói bụi sao bay lên vòm trời — như một góc trú đông nho nhỏ nơi mọi mệt mỏi đều dừng lại bên ngoài cánh cửa.',
      'Chúc {recipient} một Giáng sinh thật ấm cúng và đáng nhớ. Cảm ơn vì đã bước vào tháng Mười Hai của tui một cách thật đẹp.',
    ],
    closing: 'Gửi trọn những đốm sáng ấm áp nhất đêm nay cho {recipient},',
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
    shortTagline: 'Cùng vòng quay ánh sao bước sang năm 2026 thật dịu dàng cùng Hiền',
    letterTitle: 'Điều ước gửi riêng cho năm 2026',
    paragraphs: [
      'Nếu đêm Giáng sinh thật sự có một điều ước được ông già Noel lắng nghe, tui sẽ không ước điều gì xa xôi — chỉ ước năm 2026 sắp tới sẽ đối xử thật nhẹ nhàng và rực rỡ với {recipient}.',
      'Nhìn vòng quay mặt trời sáng đèn quay chầm chậm giữa trời tuyết kia, tui chỉ mong mọi dự định {recipient} ấp ủ đều nở hoa đúng lúc, còn mỗi buổi tối cuối tuần đều tràn đầy niềm vui và tiếng cười.',
      'Merry Christmas 2026 nhé {recipient}! Hy vọng trong những chuyến đi chơi đêm Giáng sinh và những bức ảnh đẹp nhất của năm mới, tui cũng được phép xuất hiện ở một góc nhỏ cạnh {recipient}.',
    ],
    closing: 'Chờ một năm mới thật đẹp cùng {recipient},',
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
