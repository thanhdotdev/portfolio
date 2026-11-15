---
title: "Component tốt bắt đầu từ một ranh giới rõ ràng"
description: "Vài ghi chép về tính tái sử dụng, khả năng tiếp cận và cách giữ giao diện nhất quán."
date: "2026-10-20"
category: "Frontend"
tags: ["React", "Components", "Accessibility"]
demo: true
draft: false
---

> Bài viết minh họa, dùng để xem trước bố cục và trải nghiệm đọc.

## Đừng bắt đầu từ số dòng code

Một component có thể ngắn nhưng khó sử dụng, hoặc dài hơn một chút nhưng có trách nhiệm rất rõ. Ranh giới nên đến từ hành vi và mục đích của nó.

Ví dụ, một nút bấm cần xử lý trạng thái focus, trạng thái disabled và kiểu hiển thị. Một thẻ dự án lại tập trung vào nội dung, ảnh minh họa và đường dẫn tới case study.

## Dựa trên những nền móng đã có

Thư viện component giúp tiết kiệm công sức cho những tương tác quen thuộc. Điều đó để lại nhiều thời gian hơn cho nội dung và trải nghiệm đặc trưng của sản phẩm.

```tsx
<Button asChild>
  <Link href="/blog">Đọc ghi chép</Link>
</Button>
```

Một API nhỏ, dễ đoán thường có ích hơn một danh sách tùy chọn dài mà ít ai hiểu hết.

## Kiểm tra bằng bàn phím

Thử di chuyển qua giao diện bằng phím Tab. Bạn có biết mình đang ở đâu không? Có mở và đóng được menu không? Sau khi đóng hộp thoại, focus có trở về đúng chỗ không?

Những câu hỏi cụ thể này giúp đánh giá trải nghiệm tốt hơn việc chỉ nhìn ảnh chụp giao diện.
