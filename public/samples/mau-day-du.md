---
id: mau-day-du
version: 1
title: "Mẫu đầy đủ: mọi loại câu hỏi"
description: "Ví dụ đủ 6 loại câu hỏi: trắc nghiệm, nhiều đáp án, trả lời ngắn, số, điền khuyết, tự luận"
tags: [toan-10, menh-de]
timeLimit: 30
selfCheck: true
showAnswers: after-check
maxChecks: 3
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
trim: true
caseSensitive: false
```

:::hint
Phủ định của "lớn hơn" là "nhỏ hơn hoặc bằng".
:::
::::

::::question{id=q4 type=number points=1}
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
b2: ["TP. Hồ Chí Minh", "Thành phố Hồ Chí Minh", "Sài Gòn"]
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
