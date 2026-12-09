# Merry Christmas 2026 — 3D ASCII Interactive Experience

Trải nghiệm web Giáng sinh **3D Point-Cloud → Luminous ASCII & Dot-Matrix** toàn màn hình điện ảnh, kết nối liền mạch 4 video tham chiếu (`santa claus.mp4`, `christmas tree.mp4`, `christmas tree 2.mp4`, `cầu tuyết.mp4`) thành một câu chuyện 4 hồi dành tặng người thương.

## Hành trình 4 Hồi
1. **Đêm trăng (`santa claus.mp4`):** Trăng tròn có miệng hố, dãy đồi tuyết xanh chàm, ông già Noel vẫy tay cưỡi xe trượt viền vàng cùng 2 tuần lộc phi nước đại (mũi đỏ Rudolph & dây cương catenary vàng), kéo đuôi bụi sao vàng lấp lánh rồi sà xuống quảng trường cây thông.
2. **Cây thông hợp nhất & 4 Hộp quà (`christmas tree.mp4` + `christmas tree 2.mp4`):** Vòng tròn ma pháp vàng đồng + đĩa tuyết bung tỏa, vòng hào quang xoắn ốc dựng cây thông 3D xanh ngọc, ngôi sao vàng 5 cánh bừng sáng, dây xoắn đỏ, 24 quả châu cầu 3D, ánh đèn đa sắc, tuần lộc phát sáng bay vòng quanh, và ông già Noel lướt qua thả **4 hộp quà 3D** xuống gốc cây. Chọn bất kỳ hộp quà nào (Đỏ / Xanh / Tím / Ngọc) để mở ra một sắc thái lời chúc & bảng màu pháo hoa riêng.
3. **Quả cầu tuyết — Christmas in Ho Chi Minh City (`cầu tuyết.mp4`):** Tái hiện chuẩn công thức toán học từ `ascii_christmas_hcmc.py` với **Landmark 81**, cây thông 5 tầng lá và tuyết xoáy bên trong mái vòm kính Fresnel + bảng tên `LANDMARK 81`. Hỗ trợ **kéo xoay 360°** và **lắc cầu tuyết**.
4. **Lá thư Giáng sinh (Phương án C — 2 nhịp cảm xúc):** Mở lá thư kính mờ đêm sao viền vàng đồng với lời chúc sâu lắng ngay trên nền **quả cầu tuyết sống động** và **pháo hoa ASCII đa sắc** bắn trên bầu trời đêm.

## Cá nhân hóa cho Người thương (URL Query Params)
Mở kèm tham số `to` và `from` trên URL để tự động điền tên người nhận & người gửi trong toàn bộ lời chúc:
```text
http://127.0.0.1:5173/?to=Linh&from=Anh
```
Nếu không truyền tham số, ứng dụng mặc định dùng lời xưng hô dịu dàng (`Gửi em,` / `Người thương em`).

## Khởi chạy & Kiểm thử

```powershell
# Cài đặt thư viện
npm install

# Chạy môi trường phát triển
npm run dev

# Kiểm tra TypeScript strict
npm run typecheck

# Chạy unit test (Vitest)
npm test

# Build bản production (tự động loại trừ toàn bộ file .mp4 tham chiếu)
npm run build
```

## Tương tác & Hỗ trợ Tiếp cận (WCAG 2.2 AA)
- **Chuột / Cảm ứng:** Kéo ngang để xoay 360° cây thông hoặc quả cầu tuyết; chạm vào quả cầu tuyết để lắc bão tuyết; bấm chọn 1 trong 4 hộp quà dưới gốc cây.
- **Bàn phím:** `ArrowLeft` / `ArrowRight` chuyển hồi, `Tab` + `Enter`/`Space` thao tác mọi nút & hộp quà, `Escape` đóng lá thư về quả cầu tuyết.
- **Âm thanh:** Nút loa góc trên bên phải bật/tắt tiếng chuông celesta & hộp nhạc Giáng sinh tổng hợp hoàn toàn bằng Web Audio API.
- **Tôn trọng `prefers-reduced-motion`**, thông báo chuyển cảnh qua `aria-live="polite"`, tạm dừng render khi ẩn tab (`document.hidden`).

## Tài liệu Kỹ thuật
- [docs/VIDEO_REVERSE_ENGINEERING_SPEC.md](docs/VIDEO_REVERSE_ENGINEERING_SPEC.md)
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
- [docs/VISUAL_FIDELITY_REPORT.md](docs/VISUAL_FIDELITY_REPORT.md)
