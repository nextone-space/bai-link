## Tổng quan

Mỗi bài tập là **một file** `.md` (Markdown) hoặc `.html` đặt trong thư mục `content/`. Đường dẫn file chính là địa chỉ bài trên web. Không cần viết code React: thêm file, chạy `npm run build`, deploy.

- Bài **Markdown**: viết đề như tài liệu thường, xen các khối câu hỏi `::::question`. Phù hợp phần lớn bài.
- Bài **HTML**: tự do bố cục, CSS, JavaScript (kéo thả, mô phỏng…). Câu hỏi đánh dấu bằng thuộc tính `data-*`.

## Cấu trúc thư mục

```
content/
├─ _folder.yaml              # thông tin thư mục gốc (tuỳ chọn)
├─ lop-10/                   # cấp 1: lớp
│  ├─ _folder.yaml           # tên hiển thị, thứ tự, mô tả
│  └─ toan/                  # cấp 2: môn học
│     ├─ _folder.yaml
│     └─ chuong-1-menh-de/   # cấp 3: chủ đề / chương / đề ôn tập
│        ├─ 01-menh-de.md
│        ├─ 02-tap-hop.html
│        └─ assets/venn.png  # ảnh dùng trong bài, đường dẫn tương đối
└─ _archive/                 # bản cũ của bài, do npm run bump tạo
```

- Quy ước tổ chức: **lớp → môn học → chủ đề** (ví dụ `lop-4/toan/01-so-tu-nhien/`). Thư mục lồng được nhiều cấp tuỳ ý; cây bên trái và trang nhóm tự theo cấu trúc này.
- Tên file và thư mục chỉ dùng **chữ thường không dấu, số và dấu gạch ngang**: `01-menh-de.md`. Tiền tố số quyết định thứ tự.
- Thư mục `assets/` và file bắt đầu bằng `_` không được coi là bài tập.
- Ảnh, file đính kèm dùng đường dẫn tương đối (`![](assets/venn.png)`); app tự đổi thành đường dẫn đúng.

`_folder.yaml`:

```yaml
title: "Chương 1: Mệnh đề và tập hợp"
description: "Bài tập về mệnh đề, phủ định, tập hợp"
order: 1          # tuỳ chọn, mặc định theo tên thư mục
hidden: false     # true = không hiện trong danh sách, vẫn mở được bằng link
```

## Bài Markdown

### Front matter

Đầu file là khối YAML giữa hai dòng `---`. Ba trường đầu bắt buộc.

````yaml
---
id: toan10-c1-b1          # BẮT BUỘC. Duy nhất toàn site, không bao giờ đổi
version: 1                # BẮT BUỘC. Tăng 1 mỗi khi sửa câu hỏi hoặc đáp án
title: "Mệnh đề"          # BẮT BUỘC
description: "Ôn tập khái niệm mệnh đề, phủ định"
author: "Cô Lan"
timeLimit: 30             # phút; chỉ hiển thị gợi ý, không khoá bài
selfCheck: true           # cho người học tự kiểm tra (cần có đáp án)
showAnswers: after-check  # never | after-check | after-submit
maxChecks: 3              # số lần tự kiểm tra tối đa, 0 = không giới hạn
shuffle: false            # xáo thứ tự phương án trắc nghiệm
studentFields: [name, class]   # thông tin người học phải nhập trước khi nộp
submitTo: giaovien@truong.edu.vn   # tuỳ chọn: hiện nút Gửi email
dueDate: 2026-12-20       # chỉ để hiển thị
answerMode: public        # public | hashed | private (xem phần Bảo mật)
---
````

### Khối câu hỏi

Mỗi câu là một khối `::::question{...}` (4 dấu hai chấm), đóng bằng `::::`. Nội dung ngoài khối câu hỏi hiển thị như tài liệu đọc.

| Thuộc tính | Bắt buộc | Ý nghĩa |
| --- | --- | --- |
| `id` | Có | Mã câu, duy nhất trong file, không đổi giữa các phiên bản: `q1`, `q2`… |
| `type` | Có | `single`, `multi`, `text`, `number`, `fill`, `long`, `code` |
| `points` | Không | Điểm của câu, mặc định 1 |
| `lang` | Không | Ngôn ngữ cho `type=code`, ví dụ `js`, `python` |

Bên trong khối:

- **Đề bài**: Markdown bình thường (ảnh, bảng, công thức `$\sqrt{2}$`).
- **Phương án trắc nghiệm**: danh sách `- [ ]` (sai) và `- [x]` (đúng).
- **Đáp án** cho câu tự luận ngắn: một khối code có ngôn ngữ `answer` chứa YAML.
- `:::hint` … `:::`: gợi ý, người học bấm mới hiện.
- `:::explain` … `:::`: lời giải, hiện theo quy tắc `showAnswers`.

### Các loại câu hỏi

| Loại | Người học nhập | Khai báo đáp án | Chấm tự động |
| --- | --- | --- | --- |
| `single` | Chọn 1 phương án | Đúng 1 dòng `- [x]` | Có |
| `multi` | Chọn nhiều phương án | Nhiều dòng `- [x]`; `partial: true` để chấm từng phần | Có |
| `text` | Một dòng chữ | `accept: [...]`, `caseSensitive`, `trim`, `regex` | Có |
| `number` | Một số | `value` và `tolerance` | Có |
| `fill` | Nhiều ô trống, đánh dấu `{{b1}}` | Mỗi ô một khoá: `b1: [...]` | Có, từng ô |
| `long` | Đoạn văn dài | Không có, hoặc `rubric` cho người chấm | Không, giáo viên chấm |
| `code` | Ô soạn code | Không có, hoặc `rubric` | Không, giáo viên chấm |

Phương án trắc nghiệm được đặt mã tự động theo thứ tự xuất hiện: `a`, `b`, `c`… Link nộp bài lưu **mã** phương án, không lưu chữ, nên khi sửa chữ phải giữ nguyên thứ tự; thêm hoặc đổi thứ tự phương án thì phải tăng `version`.

Tuỳ chọn trong khối `answer` của `text` và `fill`: `caseSensitive: true`, `ignoreDiacritics: true` (coi "Ha Noi" bằng "Hà Nội"), `ignoreSpaces: true`. Mặc định: bỏ khoảng trắng thừa, không phân biệt hoa thường.

### Ví dụ đầy đủ

`````markdown
---
id: toan10-c1-b1
version: 1
title: "Mệnh đề"
selfCheck: true
showAnswers: after-check
studentFields: [name, class]
---

Đọc kỹ đề, làm hết các câu rồi bấm **Nộp bài**.

::::question{id=q1 type=single points=1}
Câu nào sau đây là một mệnh đề?

- [ ] Hôm nay trời đẹp quá!
- [x] 7 là số nguyên tố.
- [ ] Bạn tên là gì?

:::explain
"7 là số nguyên tố" là câu khẳng định có tính đúng sai xác định.
:::
::::

::::question{id=q2 type=multi points=2}
Chọn tất cả các số nguyên tố.

- [x] 2
- [x] 3
- [ ] 9
- [x] 11

```answer
partial: true
```
::::

::::question{id=q3 type=text}
Phủ định của mệnh đề "x > 2" là gì?

```answer
accept: ["x <= 2", "x ≤ 2"]
```

:::hint
Phủ định của "lớn hơn" là "nhỏ hơn hoặc bằng".
:::
::::

::::question{id=q4 type=number}
Tính $\sqrt{2}$ (làm tròn 2 chữ số thập phân).

```answer
value: 1.41
tolerance: 0.005
```
::::

::::question{id=q5 type=fill points=2}
Thủ đô của Việt Nam là {{b1}}, thành phố lớn nhất là {{b2}}.

```answer
b1: ["Hà Nội", "Ha Noi"]
b2: ["TP. Hồ Chí Minh", "Sài Gòn"]
```
::::

::::question{id=q6 type=long points=4}
Giải thích vì sao "x² ≥ 0 với mọi x thực" là mệnh đề đúng.

```answer
rubric: |
  2 điểm: nêu bình phương số thực không âm
  2 điểm: lập luận cho cả x âm và x dương
```
::::
`````

### Quy tắc kiểm tra lúc build

Build dừng và in lỗi kèm số dòng khi:

- Thiếu `id`, `version` hoặc `title`; hoặc `id` trùng với file khác.
- Hai câu hỏi trùng `id` trong cùng file.
- `single` không có đúng 1 dòng `[x]`; `multi` không có `[x]` nào.
- `fill` có ô `{{bN}}` không có đáp án, hoặc đáp án thừa khoá.
- `selfCheck: true` nhưng có câu chấm tự động thiếu đáp án.

Nội dung đổi nhưng `version` giữ nguyên: chỉ **cảnh báo** (so với `content-lock.json`).

## Bài HTML

Dùng khi cần bố cục tự do hoặc tương tác riêng. App hiển thị file trong một iframe sandbox và gắn sẵn SDK nhỏ để thu đáp án, nên bạn vẫn viết CSS và JavaScript riêng.

- **Thông tin bài**: `<script type="application/json" id="exercise-meta">` chứa đúng các trường như front matter Markdown.
- **Đáp án**: `<script type="application/json" id="exercise-answers">`, khoá là mã câu, giá trị cùng cú pháp với khối `answer` (viết dạng JSON). App gỡ khối này ra trước khi hiển thị.
- **Câu hỏi**: phần tử bao có `data-question="q1"`, `data-type="single"`, `data-points="1"` (tuỳ chọn).
- **Gợi ý**: `<details data-hint>`. **Lời giải**: phần tử có `data-explain`; app gỡ ra và chỉ đưa lại theo `showAnswers`.
- Ảnh, file: đường dẫn tương đối; app tự chèn thẻ `<base>`.

| Loại | Ô nhập | `name` | Giá trị lưu |
| --- | --- | --- | --- |
| `single` | `<input type="radio">` | `q1` | `value` của ô được chọn, ví dụ `"b"` |
| `multi` | `<input type="checkbox">` | `q2` | Mảng `value`, ví dụ `["a","c"]` |
| `text`, `number` | `<input>` | `q3` | Chuỗi người học nhập |
| `fill` | Nhiều `<input>` | `q5.b1`, `q5.b2` | Object `{ "b1": "…", "b2": "…" }` |
| `long`, `code` | `<textarea>` | `q6` | Chuỗi |
| `custom` | Tự làm bằng JS | Không dùng | Giá trị JSON bất kỳ, gửi qua `Exercise.setAnswer` |

### SDK trong iframe

App tự chèn SDK vào mọi bài HTML. Khi mở file trực tiếp để xem thử, thêm `<script src="/exercise-sdk.js" defer></script>`.

```ts
interface ExerciseSDK {
  setAnswer(questionId: string, value: unknown): void;       // cho câu custom
  getAnswers(): Record<string, unknown>;
  onRestore(cb: (answers: Record<string, unknown>) => void): void; // nạp lại bài đã lưu
  onResult(cb: (result: { id: string; status: string }[]) => void): void; // khi tự kiểm tra
  readonly mode: "work" | "review";                          // review = chỉ đọc
}
```

SDK tự gắn class `ex-correct`, `ex-wrong` (và `ex-partial`) lên phần tử câu hỏi khi chấm, nên chỉ cần viết CSS cho các class đó. Câu `custom` dùng `equals` (so sánh JSON chính xác) hoặc để trống để giáo viên chấm tay. Ví dụ đầy đủ: `content/lop-10/toan/chuong-1-menh-de/02-tap-hop.html`.

## Tự kiểm tra và hiển thị đáp án

- Nút **Kiểm tra** chỉ hiện khi `selfCheck: true` và bài có đáp án.
- `showAnswers: never` chỉ báo đúng/sai; `after-check` hiện lời giải ngay sau khi kiểm tra; `after-submit` chỉ hiện sau khi nộp bài.
- `maxChecks` giới hạn số lần kiểm tra; số lần được ghi vào link nộp bài để giáo viên biết.
- Bài làm tự lưu trên trình duyệt (`localStorage`), tải lại trang không mất.

## Bảo mật: ba mức đáp án

Không có backend nên mọi thứ được deploy đều công khai. Chọn `answerMode` theo mục đích bài:

| Mức | Khai báo | Tự kiểm tra | Dùng cho |
| --- | --- | --- | --- |
| Công khai | mặc định | Có | Bài luyện tập |
| Băm | `answerMode: hashed` | Có (trừ `number` và `regex`) | Bài về nhà có tự kiểm tra |
| Riêng tư | `answerMode: private` | Không | Kiểm tra, thi |

- **hashed**: đáp án được thay bằng SHA-256 lúc build, lời giải bị gỡ. Khó đọc với câu `text`, `fill`; dễ đoán với trắc nghiệm vì ít phương án.
- **private**: build gỡ toàn bộ đáp án và lời giải khỏi bản deploy, ghi ra `answer-keys/<id>@v<n>.json` (ngoài `dist/`, không commit). Giáo viên nạp file ở trang *File đáp án riêng* một lần.

## Quy trình làm việc

| Lệnh | Việc làm |
| --- | --- |
| `npm run dev` | Xem trước, tự nạp lại; lỗi validate hiện ngay trên trang |
| `npm run new -- lop-10/toan/chuong-2/03-ham.md` | Tạo bài mới từ mẫu, tự sinh `id` |
| `npm run check` | Chỉ validate `content/` |
| `npm run bump -- content/<file>` | Lưu bản hiện tại vào `content/_archive/`, tăng `version` |
| `npm run build` | Build đầy đủ vào `dist/` |

**Khi nào tăng version?** Mỗi khi sửa câu hỏi, đáp án hoặc thứ tự phương án sau khi đã giao bài. Chạy `npm run bump` *trước khi* sửa: bản cũ được lưu lại để giáo viên vẫn chấm đúng các bài đã nộp theo phiên bản cũ.

## Link nộp bài

Dạng `https://<site>/r#v1.<dữ-liệu>.<mã-kiểm>`. Toàn bộ nằm sau dấu `#` nên không gửi lên server hosting. Link **không chứa điểm**: điểm luôn được tính lại phía giáo viên từ đáp án và file bài tập. Tên, thời điểm làm bài và số lần kiểm tra do máy người học tạo ra nên chỉ để tham khảo.
