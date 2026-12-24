/**
 * TRUNG TÂM TÙY CHỈNH MÓN QUÀ GIÁNG SINH
 * Bạn có thể ghi đè nhanh trực tiếp qua URL:
 *   ?to=TênNgườiNhận&from=TênNgườiGửi
 */
export const GIFT_CONFIG = {
  /** Cách xưng hô / tên người nhận mặc định nếu URL không truyền ?to=... */
  defaultRecipient: 'em',

  /** Chữ ký người gửi mặc định nếu URL không truyền ?from=... */
  defaultSender: 'Gửi tặng em',

  /** Dòng chữ nhỏ trên màn hình mở đầu (Intro Gate) */
  introEyebrow: 'MERRY CHRISTMAS · 2026',
  introTitle: 'Merry Christmas',
  introSubtitle: 'Chạm vào bông tuyết pha lê để mở 4 quả cầu tuyết chúc Giáng sinh dành tặng {recipient}…',

  /** Lời chúc cuối cùng mở khóa khi đã khám phá đủ cả 4/4 hộp quà */
  secretFinale: {
    eyebrow: '4/4 QUẢ CẦU TUYẾT ĐÃ SÁNG ĐÈN',
    title: 'Lời chúc cuối cùng gửi tặng {recipient}',
    paragraphs: [
      'Cảm ơn {recipient} vì đã ghé xem hết cả 4 quả cầu tuyết nhỏ này — từ nụ tulip pha lê, cặp người tuyết vui vẻ, ngôi nhà gỗ ấm đèn cho đến vòng quay lấp lánh của năm 2026.',
      'Nhân dịp Giáng sinh, chúc {recipient} có một mùa lễ hội thật ấm áp, nhiều tiếng cười và những khoảnh khắc thật đáng nhớ bên gia đình cùng bạn bè.',
      'Bước sang năm 2026 sắp tới, chúc {recipient} luôn mạnh khỏe, giữ mãi sự tươi tắn, lạc quan và gặp thật nhiều may mắn để mọi dự định ấp ủ đều thành công rực rỡ nhé!',
    ],
    closing: 'Chúc mọi điều tốt đẹp nhất luôn đến với {recipient},',
  },
} as const;
