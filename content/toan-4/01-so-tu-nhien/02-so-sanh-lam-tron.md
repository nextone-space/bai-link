---
id: toan4-so-sanh-lam-tron
version: 1
title: "So sánh và làm tròn số"
description: "So sánh, sắp xếp thứ tự và làm tròn số tự nhiên"
tags: ["toan-4", "hoc-ki-1", "so-tu-nhien"]
timeLimit: 20
selfCheck: true
showAnswers: after-check
maxChecks: 0
studentFields: [name, class]
---

Đọc kỹ đề, làm hết các câu rồi bấm **Kiểm tra** để xem kết quả; xong thì bấm **Nộp bài**.

::::question{id=q1 type=single points=1}
Số nào **lớn nhất** trong các số sau?

- [ ] 98 756
- [x] 98 765
- [ ] 89 765
- [ ] 98 675

:::explain
Cùng 5 chữ số, so sánh từ hàng cao nhất: 98 765 lớn nhất.
:::
::::

::::question{id=q2 type=single points=1}
Chọn dấu thích hợp: 456 789 … 456 798

- [x] <
- [ ] >
- [ ] =

:::explain
Hai số giống nhau đến hàng trăm; hàng chục 8 < 9 nên 456 789 < 456 798.
:::
::::

::::question{id=q3 type=text points=1}
Viết **số bé nhất có sáu chữ số**.

```answer
accept: ["100000", "100.000"]
ignoreSpaces: true
```

:::explain
Chữ số hàng cao nhất phải khác 0 nên số bé nhất là **100 000**.
:::
::::

::::question{id=q4 type=single points=1}
Làm tròn số 48 372 đến hàng nghìn ta được:

- [x] 48 000
- [ ] 49 000
- [ ] 48 400
- [ ] 50 000

:::hint
Nhìn chữ số ở hàng ngay bên phải hàng cần làm tròn: 5 trở lên thì tăng, dưới 5 thì giữ.
:::

:::explain
Chữ số hàng trăm là 3 (< 5) nên làm tròn xuống: **48 000**.
:::
::::

::::question{id=q5 type=text points=1}
Làm tròn số 275 618 đến hàng chục nghìn.

```answer
accept: ["280000", "280.000"]
ignoreSpaces: true
```

:::explain
Hàng chục nghìn là 7; chữ số hàng nghìn là 5 nên làm tròn lên: **280 000**.
:::
::::

::::question{id=q6 type=multi points=2}
Chọn **tất cả** các số khi làm tròn đến hàng trăm được 3 500.

- [ ] 3 449
- [x] 3 450
- [x] 3 500
- [x] 3 549
- [ ] 3 551

```answer
partial: true
```

:::explain
Các số từ 3 450 đến 3 549 làm tròn đến hàng trăm đều là 3 500.
:::
::::

::::question{id=q7 type=fill points=4}
Sắp xếp các số 5 802; 5 280; 5 208; 5 820 theo thứ tự từ bé đến lớn:

{{b1}} < {{b2}} < {{b3}} < {{b4}}

```answer
b1: ["5208", "5.208"]
b2: ["5280", "5.280"]
b3: ["5802", "5.802"]
b4: ["5820", "5.820"]
ignoreSpaces: true
```

:::explain
So sánh từng hàng từ hàng nghìn: 5 208 < 5 280 < 5 802 < 5 820.
:::
::::
