// Lấy ID file Google Drive từ mọi dạng link admin hay dán:
//   https://drive.google.com/file/d/<ID>/view?usp=sharing
//   https://drive.google.com/file/d/<ID>/preview
//   https://drive.google.com/uc?id=<ID>&export=download
//   https://drive.google.com/open?id=<ID>
// Trả về null nếu không phải link Drive.
export function getDriveFileId(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed.includes("drive.google.com") && !trimmed.includes("docs.google.com")) {
    return null;
  }
  const byPath = trimmed.match(/\/d\/([a-zA-Z0-9_-]{10,})/);
  if (byPath) return byPath[1];
  const byQuery = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  if (byQuery) return byQuery[1];
  return null;
}

// Link phát trực tiếp file Drive cho thẻ <video>, đi THẲNG từ trình
// duyệt người xem tới máy chủ Google (không qua Vercel nên không tốn
// băng thông / thời gian chạy function của Vercel, tua thoải mái).
// Cần khóa API "Google Drive API" (biến NEXT_PUBLIC_GOOGLE_DRIVE_API_KEY),
// khóa phải giới hạn theo trang web (HTTP referrer) — xem .env.example.
// Không dùng uc?export=download vì file >100MB bị trang cảnh báo virus.
export function getDriveStreamUrl(url: string, apiKey?: string): string | null {
  if (!apiKey) return null;
  const id = getDriveFileId(url);
  if (!id) return null;
  return `https://www.googleapis.com/drive/v3/files/${id}?alt=media&key=${encodeURIComponent(apiKey)}`;
}

// Chuẩn hoá link video về dạng nhúng /preview của Google Drive
// (dùng cho khung iframe dự phòng khi không phát trực tiếp được).
export function formatPreviewUrl(url: string): string {
  if (!url) return "";
  const trimmed = url.trim();

  if (trimmed.includes("streamtape.com/v/")) {
    return trimmed.replace("streamtape.com/v/", "streamtape.com/e/");
  }

  const driveId = getDriveFileId(trimmed);
  if (driveId) {
    return `https://drive.google.com/file/d/${driveId}/preview`;
  }

  const matchWorker = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (matchWorker && matchWorker[1]) {
    return `https://drive.google.com/file/d/${matchWorker[1]}/preview`;
  }

  return trimmed;
}

export function isDirectVideo(url: string) {
  return /\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(url.trim());
}
