# Bài tập — web bài tập tĩnh (Vite + React)

Website tĩnh, không backend: người dạy thêm file `.md` / `.html` vào `content/`, người học làm bài và nhận **link nộp bài** (nén + base64url, nằm sau dấu `#`), người dạy mở link để chấm. Theo tài liệu thiết kế và bản design giao diện.

## Lệnh

| Lệnh | Việc làm |
| --- | --- |
| `npm run dev` | Xem trước tại http://localhost:5173 (tự nạp lại khi sửa `content/`, lỗi validate hiện ngay trên trang) |
| `npm run check` | Chỉ validate `content/` |
| `npm run new -- lop-10/toan/chuong-2/03-ham.md` | Tạo bài mới từ mẫu, tự sinh `id` |
| `npm run bump -- content/<file>` | Lưu bản hiện tại vào `content/_archive/<id>@v<n>`, tăng `version`, cập nhật `content-lock.json` |
| `npm run lock` | Ghi `content-lock.json` theo nội dung hiện tại |
| `npm run build` | Kiểm tra kiểu + validate + `vite build` + xuất `dist/exercises` |
| `npm test` | Test engine (parse, chấm, hashed/private, mã hoá link) |

## Trang

`/` và `/f/<thư-mục>` danh sách bài · `/guide` **hướng dẫn soạn bài** · `/ex/<đường-dẫn-file>` làm bài + nộp · `/r#<mã>` chấm một bài nộp · `/grade` chấm hàng loạt + xuất CSV · `/keys` nạp file đáp án riêng.

## Soạn bài

Hướng dẫn đầy đủ về định dạng bài học nằm ngay trong app tại **`/guide`** (nguồn: [`public/guide.md`](public/guide.md), cũng phục vụ tại `/guide.md` để tải về hoặc đưa cho AI). Sửa file đó để cập nhật trang hướng dẫn. Trang gồm: cấu trúc thư mục, front matter, 7 loại câu hỏi, bài HTML + SDK, tự kiểm tra, các mức bảo mật đáp án, quy trình `new` / `bump` / `build` và định dạng link nộp bài.

Bắt đầu nhanh:

1. `npm run new -- lop-10/toan/chuong-2/01-bai-dau.md` tạo bài từ mẫu (hoặc đuôi `.html` cho bài HTML).
2. `npm run dev`, mở bài và sửa; lỗi validate hiện ngay trên trang kèm số dòng.
3. `npm run build` rồi deploy `dist/`.

Tóm tắt nhanh:

- Markdown: front matter YAML (`id`, `version`, `title` bắt buộc) + khối `::::question{id=q1 type=single points=1}`. Loại câu: `single multi text number fill long code` (`custom` chỉ có ở bài HTML).
- `answerMode`: `public` (mặc định) · `hashed` (đáp án băm SHA-256, lời giải bị gỡ) · `private` (build gỡ đáp án ra `answer-keys/`, không deploy).
- Sửa câu hỏi/đáp án sau khi đã giao bài thì chạy `npm run bump -- content/<file>` *trước khi sửa* để giữ bản cũ cho việc chấm; build cảnh báo nếu nội dung đổi mà `version` giữ nguyên.
- Ví dụ mẫu trong `content/`: `01-menh-de.md` (đủ loại câu), `02-tap-hop.html` (bài HTML + `exercise-sdk.js`), `lop-10/toan/kiem-tra/01-giua-ky.md` (`answerMode: private`).

## Triển khai

Vercel (`vercel.json` có sẵn), Netlify/Cloudflare Pages (`public/_redirects`). Build command `npm run build`, output `dist`. Thư mục `answer-keys/` nằm ngoài `dist/` và đã được gitignore.

## Khác với tài liệu thiết kế

- Build biên dịch mỗi bài thành `exercises/<đường-dẫn>.json` (cùng parser dùng cho dev và build) thay vì copy nguyên file nguồn; nhờ vậy chế độ `hashed`/`private` không để lộ đáp án trong bản deploy.
- Markdown dùng parser khối `::::question` riêng thay vì `remark-directive`; không bật HTML thô nên không cần `dompurify` cho Markdown (chỉ dùng để lọc lời giải của bài HTML).
- Link nộp bài là `/r#v1.<dữ-liệu>.<mã-kiểm>`; GitHub Pages/HashRouter chưa được hỗ trợ.
