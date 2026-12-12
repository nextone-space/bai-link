---
id: toan4-gt-loi-van
version: 1
title: "Bài toán có lời văn"
description: "Giải bài toán nhiều bước"
tags: ["toan-4", "hoc-ki-1", "giai-toan"]
timeLimit: 30
selfCheck: true
showAnswers: after-check
maxChecks: 0
studentFields: [name, class]
---

Đọc kỹ đề, làm hết các câu rồi bấm **Kiểm tra** để xem kết quả; xong thì bấm **Nộp bài**.

::::question{id=q1 type=number points=2}
Trường có 1 245 học sinh nam và 1 380 học sinh nữ. Mỗi lớp có 35 học sinh. Hỏi trường có bao nhiêu lớp?

```answer
value: 75
tolerance: 0
```

:::explain
Tổng: 1 245 + 1 380 = 2 625 học sinh. Số lớp: 2 625 : 35 = **75**.
:::
::::

::::question{id=q2 type=text points=2}
Ngày đầu cửa hàng bán 345 kg gạo; ngày hai bán nhiều hơn ngày đầu 55 kg; ngày ba bán ít hơn ngày hai 70 kg. Cả ba ngày bán được bao nhiêu ki-lô-gam gạo?

```answer
accept: ["1075", "1.075"]
ignoreSpaces: true
```

:::explain
Ngày hai: 400 kg. Ngày ba: 330 kg. Tổng: 345 + 400 + 330 = **1 075** kg.
:::
::::

::::question{id=q3 type=text points=2}
Mua 6 quyển vở, mỗi quyển giá 8 500 đồng. Đưa người bán 100 000 đồng, được thối lại bao nhiêu đồng?

```answer
accept: ["49000", "49.000"]
ignoreSpaces: true
```

:::explain
Tiền vở: 6 × 8 500 = 51 000 đồng. Thối lại: 100 000 − 51 000 = **49 000** đồng.
:::
::::

::::question{id=q4 type=number points=2}
Một mảnh vườn hình chữ nhật có chu vi 56 m, chiều dài hơn chiều rộng 6 m. Chiều rộng mảnh vườn là bao nhiêu mét?

```answer
value: 11
tolerance: 0
```

:::hint
Nửa chu vi chính là tổng của chiều dài và chiều rộng.
:::

:::explain
Nửa chu vi: 28 m. Chiều rộng: (28 − 6) : 2 = **11** m (chiều dài 17 m).
:::
::::

::::question{id=q5 type=number points=2}
Mỗi bao gạo nặng 50 kg. 18 bao gạo nặng bao nhiêu tạ?

```answer
value: 9
tolerance: 0
```

:::explain
18 × 50 = 900 kg = **9** tạ.
:::
::::

::::question{id=q6 type=long points=3}
Đội công nhân ngày đầu sửa được 125 m đường, ngày thứ hai sửa gấp đôi ngày đầu, ngày thứ ba sửa ít hơn ngày thứ hai 40 m. Hỏi cả ba ngày đội sửa được bao nhiêu mét đường? (Trình bày bài giải)

```answer
rubric: |
  1 điểm: tìm ngày thứ hai = 125 × 2 = 250 m
  1 điểm: tìm ngày thứ ba = 250 − 40 = 210 m
  1 điểm: tổng = 125 + 250 + 210 = 585 m, có đáp số
```
::::
