# TiHinTV v3 — đã sửa player (20/11/2026)

## Lỗi đã sửa
- Khung phim bị hụt / méo trên điện thoại, nút trong player nhảy lung tung.
- Phim lẻ dùng thẳng `movie.video_url` nên link `/view`, `uc` hay `?id=` không
  được chuẩn hoá về `/preview`, Drive hiện nguyên trang web trong khung 16:9.

## Đã đổi (3 file sửa + 1 file mới)
1. `src/components/VideoPlayer.tsx` — khung 16:9 duy nhất bằng
   `aspect-video`, bỏ kiểu `paddingBottom: 56.25%` cũ, bỏ `select-none
   touch-pan-y` trên khung player. Iframe thêm
   `encrypted-media`, `title`, `border-0`.
2. `src/app/watch/[slug]/[episode]/page.tsx` — bỏ khung `aspect-video`
   bọc ngoài VideoPlayer. Trước đây bọc 2 lớp 16:9 lồng nhau, đó là
   nguyên nhân khung bị hụt trên điện thoại. Giờ chỉ còn 1 lớp, nằm
   trong chính VideoPlayer.
3. `src/app/watch/[slug]/page.tsx` (phim lẻ) — dùng chung
   `formatPreviewUrl()` như VideoPlayer, khung 16:9 giữ nguyên.
4. `src/lib/formatPreviewUrl.ts` (mới) — hàm chuẩn hoá link về
   `/preview`, dùng chung cho cả phim bộ và phim lẻ. Đã có sẵn logic
   Streamtape `v/` -> `e/`.

## KHÔNG đổi — quan trọng
- Vẫn giữ link `/preview` của Drive, KHÔNG đổi sang
  `uc?export=download`. File phim thường >100MB, Google chặn uc bằng
  trang cảnh báo virus-scan ("too large for Google to scan for
  viruses"), thẻ `<video>` sẽ đen. Đã kiểm tra với Triage X ep10
  (1,6 GB) ngày 20/11/2026.
- Không dán Drive API key vào code web công khai.
- Admin vẫn dán link `/preview` như cũ, không cần nhập lại các tập cũ.

## Kiểm tra
- `npx tsc --noEmit`: pass, không lỗi.
- `npm run build`: biên dịch thành công (Compiled successfully),
  chỉ dừng ở bước thu thập dữ liệu trang vì thiếu biến môi trường
  Supabase (`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
  trên máy kiểm tra — các biến này đã có sẵn trên Vercel, không phải
  lỗi do bản sửa này.

## Cách đưa lên GitHub / Vercel
1. Giải nén file zip này, thay toàn bộ code cũ bằng code trong này
   (hoặc chỉ chép 4 file đã đổi ở trên vào repo).
2. Commit + push lên nhánh `main` trên GitHub.
3. Vercel tự deploy lại `tihintv-v3.vercel.app` trong 1-2 phút.
4. Kiểm tra trên điện thoại bằng tập Triage X ep10: khung phải lấp
   đầy chiều ngang, không bị cắt 2 bên, bấm fullscreen được.


---

# Bản sửa v2 — khung cao hơn trên điện thoại (chưa gửi, chờ test A/B)

## Bằng chứng
- Mở thẳng link Drive /preview trên điện thoại (22:09): video + thanh
  tua + 2 hàng nút hiện đầy đủ, không bị cắt.
- Nhúng trong khung 16:9 trên điện thoại: nút bị tràn ra ngoài khung
  và bị overflow-hidden cắt mất (đã test trên iPhone XS, 11 Pro,
  17 Pro Max, POCO X3 Pro và F12 426x832).
- Máy tính vẫn đúng vì khung cao 623px, nút nhỏ nên vừa.

## Đã đổi (v2)
- `src/components/VideoPlayer.tsx` và `src/app/watch/[slug]/page.tsx`
  (phim lẻ): trên điện thoại (<640px) chiều cao khung =
  chiều cao video 16:9 + 200px, tối đa 460px; từ 640px trở lên vẫn
  `aspect-video` như cũ. Không đổi link, vẫn giữ /preview, không dùng uc.
- Trang test A/B: khung A đỏ 16:9 cũ vs khung B xanh cao hơn 200px,
  cùng file Triage X ep10 — cần người dùng mở trên điện thoại và xác
  nhận khung B hiện đủ nút trước khi coi v2 là xong.


---

# Bản v3 — trình phát riêng, nút tự ẩn (chưa gửi, chờ test)

## Vấn đề
- Bản v2 đã sửa được nút bị cắt trên điện thoại, nhưng nút của iframe
  Drive KHÔNG tự ẩn khi đang phát (kiểm chứng 22:34-22:36: để yên
  10-15 giây nút vẫn hiện nguyên; chạm giữa video chỉ tạm dừng).
  Nút là của Drive, code web không can thiệp được từ ngoài.

## Đã đổi (v3)
- `src/app/api/stream/route.ts` (mới): proxy stream video. Trình
  duyệt gọi /api/stream?fileId=... (cùng origin), route chuyển tiếp
  header Range sang Drive API (alt=media) với khóa ở biến môi trường
  phía máy chủ GOOGLE_DRIVE_API_KEY, trả về 206 + Content-Range để
  tua được. `fileId=demo` phát video mẫu Sintel trailer để test
  không cần khóa. Không dùng uc (file >100MB bị chặn virus-scan).
- `src/components/VideoPlayer.tsx` (viết lại): thẻ <video> + nút
  điều khiển của web — Play/Tạm dừng, tua ±10s, thanh tua (kéo/chạm
  để tua, hiện cả phần đã đệm), thời gian, âm lượng, tốc độ phát
  (0.5x-2x), toàn màn hình. Nút tự ẩn sau 3 giây khi đang phát,
  chạm/di chuột vào thì hiện lại; tạm dừng thì nút luôn hiện.
  Khung trở lại 16:9 trên mọi màn hình (nút nổi trên video).
  Stream lỗi (chưa có khóa, file chưa công khai...) thì tự rơi về
  iframe /preview như bản v2, web không bao giờ đen màn hình.
- `src/app/watch/[slug]/page.tsx` (phim lẻ): dùng chung VideoPlayer.
- `src/app/test-player/page.tsx` (mới): trang test trình phát bằng
  video mẫu, mở /test-player là xem được, không cần khóa API.
- `.env.example` (mới): hướng dẫn lấy khóa Drive API và dán vào
  Vercel (Settings > Environment Variables > GOOGLE_DRIVE_API_KEY),
  rồi Redeploy. Không commit khóa vào GitHub.

## Cách test
- Chưa có khóa: mở /test-player — phải phát được video mẫu, nút tự
  ẩn sau 3 giây, tua được. Phim thật sẽ rơi về iframe /preview.
- Có khóa: thêm GOOGLE_DRIVE_API_KEY trên Vercel, redeploy, mở một
  tập phim thật — phải phát bằng trình phát riêng, nút tự ẩn.


---

# Bản v3.1 — chẩn đoán lỗi 403 của Google (chỉ đổi route stream)

## Vấn đề
- Trang /test-player chạy tốt (demo 206), code v3 đã deploy, khóa
  GOOGLE_DRIVE_API_KEY đã có trên Vercel, nhưng tập phim thật vẫn
  rơi về iframe Drive cũ. Kiểm tra trực tiếp đường stream với file
  Triage X ep10: Google trả 403 Forbidden, rỗng — tức là khóa đã có
  trong môi trường nhưng Google từ chối. Nguyên nhân thường gặp:
  Drive API chưa bật trong project của khóa, khóa bị giới hạn chỉ
  cho API khác, khóa bị giới hạn theo app/referrer (ví dụ khóa tạo
  cho app Android), hoặc khóa sai.

## Đã đổi (v3.1, chỉ 1 file)
- `src/app/api/stream/route.ts`: khi upstream lỗi thì không trả về
  body rỗng nữa mà trả JSON gồm upstreamStatus + reason + message
  gốc của Google (đã ẩn số project dài) để đọc được lý do chính
  xác, ví dụ accessNotConfigured (chưa bật Drive API),
  ipRefererBlocked (khóa bị giới hạn referrer), keyInvalid (khóa
  sai), forbidden (file không có quyền). Trình phát vẫn tự rơi về
  iframe như trước khi stream lỗi.


---

# Bản v3.2 — giới hạn mỗi đoạn stream 8MB (chỉ đổi route stream)

## Vấn đề (người dùng test kỹ và báo lại 00:17)
- Lúc đầu trình phát riêng CÓ chạy, nhưng web rất LAG, video tải
  rất chậm; sau 1-2 lần refresh thì trang quay lại khung Drive cũ.
- Nguyên nhân: trình phát <video> xin cả file 1.6GB trong MỘT yêu
  cầu (Range: bytes=0-), route phải giữ function chạy suốt để
  truyền hết file, Vercel cắt function giữa chừng vì quá giới hạn
  thời gian chạy, video nhận lỗi rồi tự rơi về iframe /preview.
  Đó cũng là lý do video tải chậm: dữ liệu đi vòng qua Vercel mà
  còn bị cắt giữa chừng rồi tải lại.

## Đã đổi (v3.2, chỉ 1 file)
- `src/app/api/stream/route.ts`: mỗi yêu cầu chỉ lấy tối đa 8MB.
  Yêu cầu không giới hạn (bytes=0-) hay dài hơn 8MB đều được viết
  lại thành đoạn 8MB, trả về 206 + Content-Range đúng đoạn đó;
  trình phát hết đoạn này thì tự xin đoạn tiếp theo. Không đổi
  khóa API, không cần cấu hình thêm gì trên Vercel.


---

# Bản v4 — sửa lỗi build thất bại + tối ưu tốc độ tải trang (21/11)

## 1. Lỗi build: 4 lần deploy liên tiếp thất bại trên Vercel

### Nguyên nhân (đã kiểm chứng bằng `tsc` trên code GitHub hiện tại)
Khi quay lại v2, file `VideoPlayer.tsx` được thay bằng bản v2
(không còn prop `title`), nhưng trang test trình phát riêng
`src/app/test-player/page.tsx` (còn sót lại từ v3) vẫn truyền
prop `title` vào VideoPlayer:

```
src/app/test-player/page.tsx(30,11): error TS2322:
Property 'title' does not exist on type 'IntrinsicAttributes & Props'.
```

`next build` kiểm tra TypeScript nên Vercel build thất bại cả 4
lần "Add files via upload" (21:24-21:33). Hai lần deploy xóa
thư mục `src/app/api` trước đó vẫn thành công vì lúc đó
VideoPlayer còn là bản v3 (có prop `title`).

### Đã sửa
- Xóa `src/app/test-player/page.tsx` (trang test của v3, không
  còn dùng được vì route `/api/stream` đã bị xóa).
- Xóa `src/lib/driveStream.ts` (code phụ của v3, không còn file
  nào import nó).
- Kiểm chứng: `tsc --noEmit` PASS, `npm run build` PASS trên máy
  test (build hoàn tất, đủ 8 route; lỗi TLS trong log build chỉ
  là Supabase giả lập không truy cập được, code đã bắt lỗi và
  trả về danh sách rỗng — trên Vercel dùng khóa thật nên không
  gặp lỗi này).

## 2. Mục "Tập mới cập nhật" trên trang chủ luôn trống

### Nguyên nhân
`src/lib/getLatestEpisodes.ts` join bảng `movies (title, poster)`
nhưng Supabase không có khóa ngoại giữa `episodes.movie_slug` và
`movies.slug` nên câu query luôn lỗi, thử lại 1 lần rồi trả về []
→ mục này không bao giờ hiện (trang chủ chỉ còn mục
"Mới cập nhật" lấy từ danh sách phim).

### Đã sửa
- Bỏ join `movies`: lấy 12 tập mới nhất từ bảng `episodes`
  trước, rồi lấy tên + poster phim bằng 1 câu query riêng theo
  slug (`.in("slug", slugs)`). Kiểu dữ liệu trả về giữ nguyên,
  trang hiển thị không đổi.

## 3. Tối ưu tốc độ tải trang chủ

- `src/components/HeroBanner.tsx`: ảnh nền slide trước đây là
  CSS `background-image` tải nguyên file gốc (2000-3000px,
  ~400KB/ảnh, cả 5 slide đều tải ngay). Đổi sang `next/image`
  (`fill`, slide đầu `priority`, `sizes="100vw"`): ảnh được nén
  đúng cỡ khung hiển thị.
- `src/components/LatestEpisodesSection.tsx`: thumbnail tập mới
  trước đây là thẻ `<img>` thường, tải nguyên file poster gốc.
  Đổi sang `next/image` (`fill`, `sizes` theo lưới): chỉ tải
  đúng cỡ cần hiển thị.
- `src/components/MovieCard.tsx`: đã có `sizes` đúng từ trước
  nên không đổi (trình duyệt đã tự chọn cỡ ảnh phù hợp, không
  phải tải bản 3840px).
- Poster phim "Đám Cưới Đom Đóm - Firefly Wedding"
  (`public/images/firefly-wedding.jpg`, 443KB, JPEG 2000x3000)
  đã có trong repo (bạn upload lên GitHub 21:33) nên sau lần
  deploy thành công này ảnh sẽ hiện lại. Phim này vẫn chưa có
  tập nào trong database — cần thêm tập 1 qua Admin Episode Form
  thì nút "Xem ngay" mới hết 404.

## Lưu ý khác
- Thư mục `public/images/` hiện có 116 ảnh, tổng ~53MB — không
  ảnh hưởng tốc độ tải trang nhưng làm mỗi lần clone/deploy phải
  tải 53MB. Về lâu dài có thể chuyển poster sang host ảnh riêng,
  hiện tại cứ để nguyên.
- Route `/api/stream` và trang `/test-player` của v3 đã được dọn
  sạch; biến `GOOGLE_DRIVE_API_KEY` trên Vercel không còn dùng
  nữa, muốn thì xóa.


---

# Bản v4.1 — bỏ mục "Tập mới cập nhật" khỏi trang chủ (21/11)

## Lý do
Mục "Tập mới cập nhật" (12 ô tập phim) làm trang chủ nhìn rườm
rà. Người dùng yêu cầu bỏ hẳn mục này.

## Đã đổi
- `src/app/page.tsx`: trang chủ chỉ lấy danh sách phim, không
  lấy danh sách tập mới nữa (bớt 1 truy vấn Supabase mỗi lần tải
  trang, trang chủ nhẹ hơn).
- `src/components/HomeClient.tsx`: bỏ import, type, state,
  effect và khối hiển thị của mục "Tập mới cập nhật".
- Xóa 3 file chỉ phục vụ mục này:
  `src/components/LatestEpisodesSection.tsx`,
  `src/lib/getLatestEpisodes.ts`,
  `src/lib/latestEpisodeCache.ts`.
- Không đổi gì khác: mục "Mới cập nhật", "Phim bộ", "Phim lẻ",
  banner, tìm kiếm và nút "Xem ngay" giữ nguyên. Trang xem phim
  lẻ vẫn tự chuyển tới tập mới nhất như trước (logic đó nằm ở
  trang watch, không liên quan mục này).
- Kiểm chứng: `tsc --noEmit` PASS, `npm run build` PASS (8 route).


---

# Bản v4.2 — tập/phim mới thêm ở Admin không hiện lên web (22/11)

## Triệu chứng
Thêm tập mới (hoặc phim mới) ở trang Admin, dữ liệu đã vào
Supabase (trang chi tiết phim vẫn hiện đủ tập vì trang đó là
trang động), nhưng trang chủ không đổi: thẻ phim không hiện số
tập mới, phim mới không lên đầu mục "Mới cập nhật". Tất cả phim
đều bị như vậy.

## Nguyên nhân (2 lỗi chồng nhau)
1. Sau mỗi lần Admin lưu, code gọi `revalidateSiteData("all")`
   để làm mới web (xem `src/lib/revalidateSiteData.ts`), hàm này
   gọi API `/api/revalidate` bằng **POST**. Nhưng route
   `src/app/api/revalidate/route.ts` trước đây **chỉ có GET**
   nên POST luôn trả về 405 — việc làm mới không bao giờ chạy.
2. Dù có gọi được thì route cũng chỉ `revalidateTag("movies")`
   và `revalidateTag("episodes")` mà không có chỗ nào dùng 2 tag
   đó, nên trang chủ (trang tĩnh) vẫn giữ bản cũ. Kiểm tra thật
   trên web live: trang chủ được Vercel cache
   (`X-Vercel-Cache: HIT`, `Age: 46932` giây ≈ 13 tiếng) nên tập
   mới thêm vào không bao giờ hiện cho tới khi deploy lại.
   Từ bản v4.1, trang chủ cũng mất luôn chu kỳ tự làm mới 60
   giây (trước đây có nhờ `getLatestEpisodes`), nên càng không
   tự cập nhật.

## Đã sửa
- `src/app/api/revalidate/route.ts`: thêm handler **POST**
  (GET giữ nguyên), cả hai đều gọi `revalidatePath("/")` và
  `revalidatePath("/movies")` để trang chủ + trang danh sách
  phim được tạo lại từ dữ liệu mới ngay lần truy cập tiếp theo
  sau mỗi lần Admin lưu. Vẫn giữ `revalidateTag` như trước.
- `src/app/page.tsx`: thêm `export const revalidate = 60`
  (lưới an toàn): dù API làm mới có lỗi thì trang chủ vẫn tự
  cập nhật tối đa mỗi 60 giây.
- Trang chi tiết phim và trang xem là trang động nên luôn lấy
  dữ liệu mới, không cần sửa.
- Kiểm chứng: `tsc --noEmit` PASS, `npm run build` PASS
  (trang chủ hiện `Revalidate 1m` trở lại trong bảng route).


---

# Bản v4.3 — mỗi mục trang chủ chỉ hiện 2 hàng, Phim bộ / Phim lẻ xáo trộn (22/11)

## Yêu cầu
Trang chủ quá dài (mỗi mục hiện toàn bộ ~115 phim, cả 4 mục
lặp lại nhau, tổng ~345 thẻ), cuộn trên điện thoại tìm phim rất
lâu. Cần: mỗi mục chỉ hiện 2 hàng; riêng "Phim bộ" và "Phim lẻ"
hiển thị ngẫu nhiên, mỗi lần tải lại trang hoặc truy cập lại thì
thấy các phim khác.

## Đã đổi
- `src/components/SectionGrid.tsx`: thêm prop `compact`.
  Khi compact, mỗi mục chỉ lấy tối đa 10 phim và dùng CSS
  `nth-child` để ẩn bớt thẻ vượt quá 2 hàng theo từng cỡ màn
  hình (điện thoại 2 cột = 4 phim, sm 3 cột = 6 phim, lg 4 cột
  = 8 phim, xl 5 cột = 10 phim). Thẻ bị ẩn không tải ảnh nên
  trang nhẹ hơn. Thêm nút "Xem tất cả →" dẫn tới trang
  /movies khi mục có nhiều phim hơn số đang hiện.
- `src/components/HomeClient.tsx`:
  - Truyền `compact={!isSearching}` cho cả 4 mục ("Mới cập
    nhật", "Phim bộ", "Phim lẻ", "Tất cả phim"). Khi đang tìm
    kiếm/lọc thì hiện đủ kết quả để tìm được phim cần tìm.
  - "Mới cập nhật" vẫn xếp theo mới cập nhật trước, chỉ lấy
    2 hàng đầu.
  - "Phim bộ" / "Phim lẻ": xáo trộn thứ tự 1 lần mỗi lần mở
    trang (trong `useEffect` sau khi render lần đầu nên không
    lệch với HTML máy chủ). Mỗi lần tải lại trang hoặc truy
    cập lại sẽ thấy các phim khác. Khi đang tìm kiếm thì dùng
    danh sách đã lọc như thường để kết quả luôn đúng.
- Không đổi: banner, ô tìm kiếm, trang /movies, trang chi
  tiết, trang xem.
- Kiểm chứng: `tsc --noEmit` PASS, `npm run build` PASS;
  kiểm tra file CSS sau build thấy đủ 7 luật `nth-child`
  (n+5, n+7, n+9, n+11) để giới hạn đúng 2 hàng ở mọi cỡ màn
  hình.


---

# Bản v4.4 — phim/tập mới thêm ở Admin không nhảy lên đầu trang chủ (22/11)

## Triệu chứng
Thêm phim mới hoặc thêm/sửa tập mới ở Admin, dữ liệu đã vào
Supabase (trang Admin thấy đủ, trang chi tiết phim cũng thấy
đủ tập), nhưng trên trang chủ phim đó không hiện lên đầu mục
"Mới cập nhật" — thường nằm ngoài top 10 nên với giới hạn 2
hàng (bản v4.3) thì gần như không nhìn thấy. Admin vẫn báo
"Phim đã được đẩy lên Top!" nhưng thực tế không phải vậy.

## Nguyên nhân (đã kiểm tra kỹ trên web live)
- Cơ chế làm mới trang chủ (bản v4.2) ĐÃ chạy đúng: kiểm tra
  thật trên web live, cả GET và POST /api/revalidate đều trả
  `{"revalidated":true}`, trang chủ về `Age: 39`,
  `X-Vercel-Cache: REVALIDATED`, và file trên GitHub đã có đủ
  POST handler + `export const revalidate = 60`. Lỗi không nằm
  ở cache nữa.
- Lỗi nằm ở thứ tự xếp hạng: mục "Mới cập nhật" xếp phim theo
  `updated_at` của bảng movies. Khi thêm/sửa/xóa tập phim,
  code chỉ thay đổi bảng episodes mà KHÔNG chạm vào bảng
  movies, nên `updated_at` của phim giữ nguyên giá trị cũ và
  phim vẫn nằm ở vị trí cũ. Thêm phim mới thì đã có
  `updated_at = now` nên phim mới vẫn lên đầu bình thường.

## Đã sửa
- Mới: `src/lib/touchMovieUpdatedAt.ts` — hàm dùng chung, cập
  nhật `updated_at` của một phim thành thời điểm hiện tại để
  đẩy phim đó lên đầu mục "Mới cập nhật". Hàm này không bao
  giờ throw (chỉ ghi log khi lỗi) để tập phim đã lưu không bị
  báo lỗi giả.
- `src/lib/addEpisodeToSupabase.ts`: sau khi thêm tập xong thì
  đẩy phim lên top, rồi mới làm mới trang chủ.
- `src/lib/updateEpisodeInSupabase.ts`: sau khi sửa tập xong
  thì đẩy phim lên top (nếu tập được chuyển sang phim khác thì
  đẩy cả 2 phim), rồi mới làm mới trang chủ.
- `src/lib/deleteEpisodeFromSupabase.ts`: sau khi xóa tập xong
  thì đẩy phim lên top (lấy movie_slug từ tập vừa xóa), rồi mới
  làm mới trang chủ.
- `src/lib/revalidateSiteData.ts`: nếu gọi POST /api/revalidate
  lỗi thì tự thử lại bằng GET (route nhận cả 2 cách) để việc
  làm mới trang chủ chắc chắn chạy sau mỗi lần Admin lưu.
- Không đổi: thứ tự "Mới cập nhật" vẫn xếp theo updated_at
  (giờ đã đúng nghĩa "mới cập nhật" nhất, kể cả khi chỉ thêm
  tập); Admin không cần sửa vì thông báo "Phim đã được đẩy lên
  Top!" giờ đã đúng sự thật.
- Kiểm chứng: `tsc --noEmit` PASS, `npm run build` PASS.


---

# Bản v4.5 — phim mới thêm lúc hiện lúc mất khỏi các mục trang chủ (22/11)

## Triệu chứng
Phim "Hậu Cung Giả Tạo - Giji Harem" mới thêm: lúc mới thêm
(chưa có tập) thì hiện ở "Mới cập nhật", thêm tập vào thì hiện
kèm tập mới, rồi sau đó chỉ còn thấy ở "Tất cả phim", không thấy
ở "Mới cập nhật" và "Phim bộ" nữa (dù dữ liệu đã có đủ trong
Supabase và trang chi tiết vẫn hiện đủ tập).

## Nguyên nhân (đã kiểm chứng bằng dữ liệu thật trên web live)
Kiểm tra HTML trang chủ live thấy 2 mục xếp thứ tự khác nhau
một cách vô lý: 5 phim cuối của "Mới cập nhật" và "Phim bộ" là
cùng 5 phim nhưng theo thứ tự NGƯỢC nhau, còn Giji Harem đứng
thứ 2 ở "Phim bộ" nhưng hoàn toàn vắng mặt ở "Mới cập nhật".
- Lỗi nằm ở hàm so sánh khi xếp phim theo updated_at, viết ở
  4 chỗ: `(a.updated_at || "") < (b.updated_at || "") ? 1 : -1`.
  Khi 2 phim có cùng updated_at (phim cũ chưa có updated_at,
  hoặc nhiều phim cập nhật cùng lúc) thì hàm trả về -1 thay vì
  0, tức là vừa bảo "a trước b" vừa bảo "b trước a" — vi phạm
  quy tắc của Array.sort. Kết quả: cùng một dữ liệu mà sort 2
  lần cho ra 2 thứ tự khác nhau, phim lúc hiện lúc mất khỏi
  top 10 một cách ngẫu nhiên. Đã chứng minh bằng script Node:
  sort cũ cho 2 kết quả khác nhau, sort mới cho 2 kết quả
  giống hệt nhau.
- Lỗi thứ 2 (do bản v4.3): mục "Phim bộ" / "Phim lẻ" xáo trộn
  toàn bộ nên một phim cụ thể chỉ có ~10/108 cơ hội lọt vào
  10 phim đang hiện — phim vừa thêm thường không thấy ở đó.

## Đã sửa
- Mới: `src/lib/compareUpdatedDesc.ts` — hàm so sánh dùng
  chung, trả về 0 khi bằng nhau + tie-breaker theo slug để thứ
  tự luôn ổn định và giống nhau ở mọi mục, mọi lần tải. Phim
  chưa có updated_at xếp cuối cùng.
- `src/components/HomeClient.tsx`: dùng hàm so sánh chung cho
  cả 2 chỗ sort (filteredMovies và latestMovies) nên "Mới cập
  nhật", "Phim bộ", "Phim lẻ", "Tất cả phim" giờ cùng một thứ
  tự. Mục "Phim bộ" / "Phim lẻ" đổi sang ghim 3 phim mới cập
  nhật nhất lên đầu rồi mới xáo trộn 7 phim còn lại — phim vừa
  thêm/cập nhật luôn nhìn thấy trong mục của nó, mỗi lần tải
  lại trang vẫn thấy các phim khác.
- `src/components/MoviesClient.tsx` (trang /movies) và
  `src/hooks/useAllMovies.ts`: sửa cùng một lỗi so sánh.
- Không đổi: giới hạn 2 hàng mỗi mục, thứ tự "Mới cập nhật"
  vẫn là mới cập nhật nhất trước, cơ chế làm mới cache v4.2.
- Kiểm chứng: script Node chứng minh sort cũ cho thứ tự khác
  nhau khi sort lại, sort mới cho thứ tự giống hệt nhau;
  `tsc --noEmit` PASS, `npm run build` PASS.


---

# Bản v4.6 — trang xem trên điện thoại: video bị dồn xuống nửa dưới, đen ở trên (26/11)

## Triệu chứng
Mở trang xem (/watch/...) trên điện thoại: lúc chưa bấm phát thì
ảnh bìa hiện đầy khung, nhìn bình thường; bấm phát thì video bị
dồn xuống nửa dưới của khung, phía trên là một khoảng đen lớn,
thanh tua và nút bấm bị che/cắt mất một phần. Thấy trên cả 2 phim
(Reincarnated Aristocrat tập 11, Battle Spirits tập 4).

## Nguyên nhân
Trang xem bọc VideoPlayer trong một khung `aspect-video` có
`overflow-hidden` (cùng một lớp `absolute ... h-full` bên trong).
VideoPlayer trên điện thoại vốn cao hơn video 200px (bản sửa v2)
để vừa hàng nút điều khiển của Drive, nhưng khung ngoài ép nó về
đúng 16:9 rồi cắt mất phần cao thêm — chỉ còn thấy lát cắt trên
cùng của khung phát Drive, tức là khoảng đen ở trên và một phần
video ở dưới. Khung này là phần còn sót lại từ thời làm trình
phát tự chế (v3), lúc revert về v2 chỉ khôi phục VideoPlayer mà
không gỡ khung bọc ở trang xem. Trang chi tiết phim không có
trình phát nên không bị lỗi này.

## Đã sửa
- `src/app/watch/[slug]/[episode]/page.tsx`: bỏ khung
  `aspect-video` + lớp `absolute h-full` bên trong, chỉ giữ khung
  ngoài làm viền/bo góc, để VideoPlayer tự quyết chiều cao (điện
  thoại cao hơn video 200px, máy tính 16:9 như bản v2).
- `src/app/watch/[slug]/[episode]/loading.tsx`: khung chờ lúc
  tải trang cũng đổi sang cùng chiều cao với khung phát thật để
  lúc tải xong trang không bị nhảy hình.
- Không đổi: VideoPlayer, link Drive /preview, nút chuyển tập,
  danh sách tập.
- Kiểm chứng: `tsc --noEmit` PASS, `npm run build` PASS.
  Cần kiểm tra lại trên điện thoại thật sau khi deploy (bấm phát
  và xem video có nằm gọn trong khung, nút điều khiển có hiện đủ
  không), vì máy ảo ở đây không mô phỏng được trình phát Drive
  trên điện thoại.


---

# Bản v5 — trình phát riêng phát THẲNG từ Google + làm mới giao diện (04/12)

## Vì sao làm lại trình phát
- Nút điều khiển trong khung Drive /preview là của Google, web không
  chỉnh được: trên điện thoại nút to, không tự ẩn, phải nới khung cao
  thêm 200px nên nhìn lộn xộn.
- Bản v3 từng làm trình phát riêng nhưng video đi VÒNG qua Vercel
  (/api/stream) nên lag và bị Vercel cắt giữa chừng. Lỗi 403 ở v3.1
  nhiều khả năng do khóa giới hạn theo trang web (referrer) mà máy
  chủ Vercel gọi thì không có referrer.

## Cách mới
- `<video>` lấy file trực tiếp từ
  `https://www.googleapis.com/drive/v3/files/<ID>?alt=media&key=...`
  ngay trên trình duyệt người xem → không qua Vercel, tua được, trình
  duyệt gửi referrer nên khóa giới hạn theo trang web vẫn chạy.
- Khóa: biến `NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY` (xem `.env.example`).
  Chưa có khóa hoặc phát lỗi (file chưa công khai, Google giới hạn
  lượt tải, quá 25s không tải được) → tự dùng khung Drive /preview
  như cũ, kèm nút "Mở bằng Drive" và "Tập sau".
- Link .mp4/.webm trực tiếp cũng phát bằng trình phát riêng.

## Trình phát mới (`src/components/VideoPlayer.tsx`)
- Khung 16:9 gọn trên mọi màn hình, điện thoại tràn sát 2 mép.
- Nút tự ẩn sau 3 giây khi đang phát; chạm 1 lần để hiện/ẩn, chạm
  2 lần bên trái/phải để tua ±10 giây; nút lùi/tới 10s ở giữa.
- Thanh tua vùng chạm cao 28px, kéo được, hiện giờ khi kéo, hiện
  phần đã tải.
- Tốc độ 0.5x-2x, âm lượng, toàn màn hình (Android tự xoay ngang,
  iPhone dùng toàn màn hình của Safari), phím tắt trên máy tính
  (Space/K, ←/→, J/L, F, M), nhấp đúp = toàn màn hình.
- Nhớ vị trí đang xem từng tập (localStorage), mở lại sẽ "Tiếp tục
  từ mm:ss". Xem hết → đếm ngược 5s tự chuyển tập (thay cho mẹo
  cũ "sau 19 phút").

## Giao diện
- Đầu trang mới dính trên cùng (cả trang chủ, trước đây trang chủ
  không có): Trang chủ / Phim bộ / Phim lẻ / Tất cả + ô tìm kiếm.
  Đặt trong `layout.tsx`, trang admin không hiện.
- Phông Be Vietnam Pro (tự host qua next/font, hiển thị tiếng Việt
  đẹp hơn Arial).
- Thẻ phim: sửa lỗi `<a>` lồng trong `<a>` (nguyên nhân lỗi React
  #418 trên trang chủ live), tên phim nằm dưới ảnh, nút phát tròn ở
  góc ảnh, bỏ 2 nút "Xem ngay/Chi tiết" bị xuống dòng trên điện thoại.
- Trang xem: tên phim/tập dưới khung phát, nút tập trước/sau chia
  đôi màn hình, danh sách tập dạng ô số gọn, cuộn được khi nhiều tập.
- Trang /movies: lưới 2 cột trên điện thoại (trước là 1 cột thẻ to),
  hiện 20 phim/lần + nút "Xem thêm", lọc sẵn qua `?type=` và `?q=`.
- Trang chi tiết: ảnh bìa dùng next/image (trước tải file gốc).

## Kiểm tra
- `tsc --noEmit` PASS, `next build` PASS (8 route).
- Trình phát đã test trên máy với video mẫu mp4 (chế độ điện thoại
  375px và máy tính): phát, tự ẩn nút, thời lượng, tự chuyển tập,
  rơi về iframe khi link lỗi 403.
- CHƯA test được với file Drive thật vì cần khóa API của bạn.


---

# Bản v5.1 — thử khóa Drive API với phim thật, đổi cách phát trên điện thoại (04/12)

## Kết quả thử khóa Drive API (project Google Cloud "TiHinTV", khóa "tihintv-v3")
- Khóa hợp lệ, Drive API đã bật, file công khai: lúc đầu trả 206 và
  phim Scarlet (H.264, 13,7GB) phát được bằng trình phát riêng, tua được.
- NHƯNG chỉ sau vài lần mở, Google trả 403 `downloadQuotaExceeded`
  ("The download quota for this file has been exceeded") cho các yêu cầu
  xin cả file (`Range: bytes=0-`, đúng kiểu thẻ <video> luôn gửi). Bị cả
  Scarlet và Giji Harem tập 1 (1,9GB). Với nhiều người xem thì trình
  phát riêng gần như luôn bị chặn → KHÔNG đặt khóa lên Vercel.
- Phần lớn phim mã hóa HEVC/H.265 (Giji Harem, Mushoku Tensei 3,
  Chainsmoker Cat, Blue Box...), chỉ Scarlet là H.264. HEVC không phát
  được trên Firefox và một số máy cũ.
- Khung Drive /preview dùng luồng phát đã chuyển mã của Google nên
  không bị các vấn đề trên → giữ làm cách phát chính.

## Đã đổi
- `VideoPlayer.tsx` — khung Drive:
  - Máy tính: khung 16:9 trong trang như cũ.
  - Điện thoại: khung chỉ là ảnh bìa + nút phát 16:9 gọn gàng. Bấm phát
    → khung Drive phủ TOÀN MÀN HÌNH (Android vào fullscreen và xoay
    ngang), nút điều khiển của Drive có đủ chỗ nên hiện đầy đủ, không bị
    cắt. Nút ✕ góc trái hoặc nút Quay lại của điện thoại để đóng.
  - Bỏ kiểu khung cao thêm 180-200px cũ.
- Trình phát riêng (nếu sau này có khóa / link mp4): mọi lỗi kể cả khi
  đang xem dở đều chuyển sang khung Drive; video không có hình (HEVC
  không giải mã được) cũng chuyển.
- `.env.example`: ghi rõ không nên đặt khóa.

## Kiểm tra
- `tsc --noEmit` PASS, `next build` PASS.
- Thử trên máy: điện thoại 375px (ảnh bìa → toàn màn hình → đóng) và
  máy tính (khung 16:9) với phim Giji Harem tập 1 thật.
