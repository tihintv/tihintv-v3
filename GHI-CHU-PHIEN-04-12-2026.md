# Ghi chú phiên làm việc — TiHinTV (04/12/2026)

Web: https://tihintv-v3.vercel.app — Repo: https://github.com/tihintv/tihintv-v3
Kết quả cuối: commit `f5fdcaf` trên nhánh `main`, Vercel deploy thành công.

---

## 1. Vấn đề ban đầu
- Trình phát video trên điện thoại hiển thị lộn xộn: nút điều khiển của
  Google Drive bị cắt / chen chúc trong khung nhỏ, khung phải nới cao
  thêm 200px nhìn rất xấu.
- Trang chủ live có lỗi React #418 (thẻ `<a>` lồng trong `<a>` ở thẻ phim).
- Giao diện chung: trang chủ không có thanh menu, thẻ phim trên điện
  thoại bị xuống dòng nút, trang /movies chỉ 1 cột thẻ to, tải hết 100+
  ảnh một lúc.

## 2. Đã thử: trình phát riêng phát thẳng từ Google Drive (KHÔNG dùng)
- Dùng lại khóa API có sẵn `tihintv-v3` trong project Google Cloud
  "TiHinTV" (đã giới hạn Google Drive API). Không tạo khóa mới, không
  đổi cài đặt gì trên Google Cloud.
- Lúc đầu chạy được (phim Scarlet 13,7GB phát và tua được), nhưng chỉ
  sau vài lần mở Google trả lỗi 403 `downloadQuotaExceeded` (hết lượt
  tải của file) — bị cả Scarlet và Giji Harem tập 1.
- Phần lớn phim mã hóa HEVC/H.265 (Giji Harem, Mushoku Tensei 3,
  Chainsmoker Cat, Blue Box...), chỉ Scarlet là H.264 → Firefox và một
  số máy cũ không phát được HEVC.
- Kết luận: KHÔNG đặt biến `NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY` lên
  Vercel. Code trình phát riêng vẫn giữ (tự tắt khi không có khóa),
  dùng được nếu sau này chuyển phim sang nơi lưu trữ khác.

## 3. Đã làm và đưa lên web
**Trình phát (`src/components/VideoPlayer.tsx`)**
- Máy tính: khung Drive 16:9 trong trang như cũ.
- Điện thoại: khung là ảnh bìa + nút phát gọn. Bấm phát → khung Drive
  phủ toàn màn hình (Android tự xoay ngang) nên nút của Drive hiện đầy
  đủ. Đóng bằng nút ✕ hoặc nút Quay lại của điện thoại.
- Thanh dưới khung: nút "Mở bằng Drive" và "Tập sau".

**Giao diện**
- Thanh menu dính trên cùng ở mọi trang: Trang chủ / Phim bộ / Phim lẻ /
  Tất cả + ô tìm kiếm (trang admin không hiện).
- Phông chữ Be Vietnam Pro (hiển thị tiếng Việt đẹp hơn).
- Thẻ phim mới: tên dưới ảnh, nút phát tròn ở góc; sửa lỗi React #418.
- Trang xem: tên phim/tập dưới khung phát, nút tập trước/sau, danh sách
  tập dạng ô số.
- Trang /movies: 2 cột trên điện thoại, 20 phim/lần + nút "Xem thêm",
  lọc sẵn bằng `?type=series|movie` và `?q=`.
- Trang chi tiết: ảnh bìa dùng next/image (nhẹ hơn).
- Tiêu đề banner trang chủ gọn lại trên điện thoại.

**Ghi chú kỹ thuật**: chi tiết từng bản sửa ở `FIX-NOTES.md`, mục
"Bản v5" và "Bản v5.1".

## 4. Kiểm tra
- `tsc --noEmit`, `eslint` và `next build` đều qua (build với dữ liệu
  Supabase thật).
- Chạy bản production trên máy, duyệt cỡ điện thoại 375px và máy tính:
  trang chủ, trang xem phim bộ/phim lẻ, chi tiết, danh sách đều đúng;
  mở/đóng khung toàn màn hình đúng; không còn lỗi #418.
- Sửa thêm khi kiểm tra: ảnh bìa trong khung phát bị vỡ (Next 16 chỉ
  nhận chất lượng ảnh `q=75`), tiêu đề banner quá to.
- Sau khi deploy: kiểm tra trên web thật, trang xem và khung toàn màn
  hình chạy đúng, console không có lỗi.
- CHƯA kiểm tra được: video chạy bên trong khung Drive — trình duyệt
  dùng để test không phát được luồng video của Drive (kể cả tập chưa
  hề động tới). Khung Drive bên trong giống hệt bản cũ. → Cần mở thử
  một tập trên điện thoại thật.

## 5. Cách đưa lên GitHub lần này
- Tải repo về thư mục tạm, so sánh với code trên máy (không có thay đổi
  nào trên GitHub bị ghi đè), chỉ chép 19 file đã sửa, giữ đúng kiểu
  xuống dòng của từng file, không đụng thư mục ảnh.
- Đăng nhập Git bằng mã thiết bị (github.com/login/device) với tài
  khoản `tihintv`, đẩy lên `main` → Vercel tự deploy.
- Lưu ý: repo có 2 ảnh trùng tên khác hoa/thường
  (`Akane-banashi.jpg` và `akane-banashi.jpg`), Windows chỉ giữ được 1
  file — nên xóa bớt 1 trong 2 trên GitHub để tránh lỗi về sau.

## 6. Việc còn lại / gợi ý sau này
1. Mở thử 1 tập trên điện thoại thật: chạm phát → toàn màn hình → phát.
2. Không đặt khóa Drive API lên Vercel (lý do ở mục 2).
3. Muốn có trình phát riêng gọn hơn nữa thì phải chuyển phim sang nơi
   lưu trữ video không giới hạn lượt tải (thường tốn phí) và mã hóa lại
   phim sang H.264.
4. File `.env.local` trên máy chỉ chứa địa chỉ Supabase và khóa công
   khai (để chạy web trên máy), không đưa lên GitHub.
5. Máy chưa cài Node.js; phiên này dùng bản Node tạm. Muốn chạy web
   trên máy lâu dài thì cài Node.js LTS từ nodejs.org.
