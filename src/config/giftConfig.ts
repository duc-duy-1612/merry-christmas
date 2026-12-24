/**
 * TRUNG TÂM TÙY CHỈNH MÓN QUÀ GIÁNG SINH
 * Bạn có thể ghi đè nhanh trực tiếp qua URL:
 *   ?to=TênNgườiNhận&from=TênNgườiGửi
 */
export const GIFT_CONFIG = {
  /** Cách xưng hô / tên người nhận mặc định nếu URL không truyền ?to=... */
  defaultRecipient: 'em',

  /** Chữ ký người gửi mặc định (để trống nếu không muốn hiện dòng ký tên; vẫn hỗ trợ ?from=...) */
  defaultSender: '',

  /** Dòng chữ nhỏ trên màn hình mở đầu (Intro Gate) */
  introEyebrow: 'MERRY CHRISTMAS · 2026',
  introTitle: 'Merry Christmas',
  introSubtitle: 'Chạm vào bông tuyết pha lê để mở 4 món quà nhỏ gửi {recipient} đêm Noel…',

  /** Lời chúc cuối cùng mở khóa khi đã khám phá đủ cả 4/4 hộp quà */
  secretFinale: {
    eyebrow: '4/4 MÓN QUÀ NHỎ ĐÃ MỞ',
    title: 'Một lời nhắn nhỏ sau cùng cho {recipient}',
    paragraphs: [
      'Cảm ơn {recipient} đã chịu khó bấm mở hết cả bốn quả cầu tuyết nhỏ xíu này. Không có gì quá cầu kỳ, chỉ là vài khung cảnh mùa đông nhỏ nhắn gói kèm ít lời chúc thật lòng gửi {recipient} dịp cuối năm.',
      'Giữa một năm ai cũng bận rộn với guồng quay riêng, mong rằng vài phút ngắm tuyết rơi và nghe nhạc hộp tối nay có thể làm {recipient} mỉm cười một chút.',
      'Chúc {recipient} một Giáng sinh thật an lành, ấm áp, và mong những ngày sắp tới của 2026 sẽ luôn dịu dàng với {recipient} nhé.',
    ],
    closing: 'Giáng sinh an lành nhé {recipient}.',
  },
} as const;
