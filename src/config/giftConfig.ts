/**
 * TRUNG TÂM TÙY CHỈNH MÓN QUÀ GIÁNG SINH (chỉnh tại đây trước khi gửi link!)
 * Bạn cũng có thể ghi đè nhanh trực tiếp qua URL:
 *   ?to=TênNgườiNhận&from=TênBạn
 */
export const GIFT_CONFIG = {
  /** Tên người nhận mặc định nếu URL không truyền ?to=... */
  defaultRecipient: 'Hiền',

  /** Tên người gửi mặc định nếu URL không truyền ?from=... */
  defaultSender: 'Người luôn nghĩ về Hiền',

  /** Dòng chữ nhỏ trên màn hình mở đầu (Intro Gate) */
  introEyebrow: 'ONLY FOR YOU · CHRISTMAS 2026',
  introTitle: 'Merry Christmas',
  introSubtitle: 'Chạm vào bông tuyết pha lê để thắp sáng đêm Giáng sinh dành riêng cho {recipient}…',

  /** Lời nhắn bí mật mở khóa khi đã khám phá đủ cả 4/4 hộp quà */
  secretFinale: {
    eyebrow: '4/4 ĐIỀU BÍ MẬT ĐÃ MỞ KHÓA',
    title: 'Điều cuối cùng tui muốn gửi riêng cho {recipient}',
    paragraphs: [
      'Cảm ơn {recipient} vì đã kiên nhẫn mở hết cả 4 quả cầu tuyết nhỏ này — từ nụ tulip pha lê, cặp người tuyết nắm tay nhau, ngôi nhà gỗ ấm đèn cho đến vòng quay lấp lánh của năm 2026.',
      'Thật ra món quà Giáng sinh đẹp nhất với tui không chỉ nằm trên màn hình này, mà chính là khoảnh khắc được ở bên cạnh {recipient} trong buổi tối Noel hôm nay — nhìn thấy nụ cười của {recipient} thật gần và cảm nhận mùa đông này ấm áp đến lạ.',
      'Chúc {recipient} một mùa Giáng sinh thật an lành, ấm áp và ngập tràn niềm vui. Mong mọi điều dịu dàng, bình yên và tốt đẹp nhất sẽ luôn đồng hành cùng {recipient} trong năm 2026 sắp tới — và mong tụi mình sẽ còn cùng nhau đón thêm thật nhiều mùa Giáng sinh đẹp như hôm nay nữa nhé.',
    ],
    closing: 'Thương chúc mọi điều dịu êm nhất luôn bên {recipient},',
  },
} as const;
