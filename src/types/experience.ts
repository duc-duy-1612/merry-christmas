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
      'Cảnh 3: Quả cầu tuyết Giáng sinh 3D. Bạn có thể kéo xoay 360 độ, lắc tuyết hoặc mở lá thư ở chân cầu.',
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
    whisperLabel: 'Nụ Hoa Tháng Mười Hai',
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
    shortTagline: 'Một nụ tulip nhỏ cất trong cầu tuyết cho những ngày cuối năm thật trong trẻo',
    letterTitle: 'Cho những ngày cuối năm thật trong trẻo',
    paragraphs: [
      'Tháng mười hai bao giờ cũng có chút gió lạnh làm người ta muốn đi chậm lại một nhịp. Tặng {recipient} một bông tulip nhỏ cất trong cầu tuyết — thứ hoa chẳng sợ trời đông, cứ lặng lẽ nở theo cách dịu dàng nhất của riêng nó.',
      'Một năm đi qua chắc hẳn có những hôm vui thật trọn, cũng có đôi chiều {recipient} thấy hơi chông chênh hay mỏi mệt. Mong những ngày cuối năm này sẽ khẽ khàng bù đắp lại hết, để mắt {recipient} lại sáng và lòng lại nhẹ tênh.',
      'Chúc {recipient} một mùa Giáng sinh thật tươi, luôn giữ được nét hồn nhiên dễ mến và nụ cười rất sáng của mình nhé.',
    ],
    closing: 'Chúc {recipient} một mùa Noel thật tươi.',
  },
  sapphire: {
    id: 'sapphire',
    name: 'Hộp Quà Xanh',
    whisperLabel: 'Đêm Đông Bình Yên',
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
    shortTagline: 'Chút đèn vàng dưới tuyết rơi gửi chút bình yên cho tối Giáng sinh',
    letterTitle: 'Gửi chút bình yên cho tối nay',
    paragraphs: [
      'Có những tối cuối năm chẳng cần phố xá quá ồn ào, chỉ cần một góc đèn vàng ấm, chút nhạc khe khẽ và cảm giác không phải vội vã vì điều gì nữa.',
      'Nếu cả năm qua {recipient} đã cố gắng quá nhiều, thì Giáng sinh này cho phép bản thân thở phào một cái thật sâu nhé. Chuyện gì chưa kịp xong cứ gác lại ngoài hiên tuyết, tối nay chỉ cần ăn ngon, ngủ một giấc thật tròn thôi.',
      'Chúc {recipient} từ giờ về sau luôn có thật nhiều ngày thong thả, bình yên và chẳng phải nặng lòng vì chuyện gì quá lâu.',
    ],
    closing: 'Chúc {recipient} tối nay có một giấc ngủ thật ngon.',
  },
  amethyst: {
    id: 'amethyst',
    name: 'Hộp Quà Tím',
    whisperLabel: 'Ánh Đèn Mùa Đông',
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
    shortTagline: 'Một ngôi nhà gỗ sáng đèn vàng ấm sực giữa đêm tuyết tháng mười hai',
    letterTitle: 'Giữ lấy một góc nhỏ luôn sáng đèn',
    paragraphs: [
      'Thích nhất ở mùa Noel là cảm giác ngoài trời có lành lạnh một chút, còn trong nhà lúc nào cũng có ánh đèn vàng và một ly nước nóng nghi ngút khói.',
      'Mong {recipient} lúc nào cũng có một nơi ấm áp như thế để trở về — nơi có bữa cơm nóng, có gia đình, có vài người bạn hợp cạ để ngồi kể đủ thứ chuyện không đầu không cuối mà cười cả buổi tối.',
      'Đêm Giáng sinh này, chúc {recipient} được vây quanh bởi toàn những người tử tế và những điều khiến lòng mình thấy ấm sực lên.',
    ],
    closing: 'Gửi chút hơi ấm tháng mười hai đến {recipient}.',
  },
  emerald: {
    id: 'emerald',
    name: 'Hộp Quà Ngọc',
    whisperLabel: 'Lời Hẹn Năm 2026',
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
    shortTagline: 'Vòng quay ánh sao khẽ chuyển nhịp sang một năm 2026 thật nhiều điều lành',
    letterTitle: 'Gửi một điều ước cho năm mới',
    paragraphs: [
      'Vòng quay rồi sẽ đi hết một vòng để sang năm 2026. Chẳng biết {recipient} đang ấp ủ điều gì trong đầu, nhưng mong đó đều là những thứ khiến {recipient} thấy háo hức mỗi sáng thức dậy.',
      'Năm mới không cần phải quá hoàn hảo hay gồng mình chạy thật nhanh. Chỉ mong mỗi bước {recipient} đi đều gặp người tốt, việc lành, đi đúng hướng mình muốn và đủ vững vàng trước mọi bất ngờ.',
      'Chúc {recipient} khép lại năm cũ thật đẹp và bước sang 2026 với thật nhiều may mắn, khỏe mạnh và những niềm vui đến bất chợt nhé.',
    ],
    closing: 'Chúc năm mới thật nhiều điều lành.',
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
