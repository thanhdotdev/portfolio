---
title: "Một website có thực sự cần backend riêng?"
description: "Bắt đầu từ nhu cầu, chọn kiến trúc vừa đủ và dành độ phức tạp cho đúng chỗ."
date: "2026-10-22"
category: "Kiến trúc"
tags: ["Next.js", "Go", "Architecture"]
demo: true
draft: false
---

> Bài viết minh họa cho giao diện Blog, chưa phải bài viết hay quan điểm cá nhân của chủ portfolio.

## Bắt đầu bằng một câu hỏi nhỏ

Dữ liệu của website thay đổi khi nào, và ai là người thay đổi nó? Với portfolio và blog cá nhân, câu trả lời thường là: khi tác giả cập nhật nội dung.

Trong trường hợp đó, một file Markdown được lưu cùng mã nguồn có thể đáp ứng nhu cầu ban đầu. Nội dung có lịch sử thay đổi, dễ sao lưu và không cần vận hành thêm cơ sở dữ liệu.

## Chọn kiến trúc vừa đủ

Một cách chia trách nhiệm có thể là:

- **Next.js** hiển thị nội dung, điều hướng và tối ưu trải nghiệm đọc.
- **Markdown** chứa bài viết và thông tin xuất bản.
- **Go**, khi cần, xử lý nghiệp vụ, xác thực và lưu dữ liệu.

```go
type Article struct {
    Slug  string `json:"slug"`
    Title string `json:"title"`
}
```

Đây là ví dụ về hợp đồng dữ liệu, không phải yêu cầu phải thêm một API ngay từ đầu.

## Khi nào nên thêm Go?

Khi cần đăng bài trực tiếp từ trình duyệt, quản lý nhiều tác giả, lưu bình luận hoặc xử lý công việc nền, một backend riêng có thể có giá trị rõ ràng hơn.

Điều quan trọng là đánh đổi có chủ đích: mỗi dịch vụ mới đều kéo theo triển khai, giám sát và bảo trì.

## Điều cần giữ lại

Kiến trúc tốt hỗ trợ công việc hiện tại và để lại đường mở cho nhu cầu tiếp theo. Hãy bắt đầu bằng phiên bản nhỏ, đo vấn đề thực tế rồi mới mở rộng.
