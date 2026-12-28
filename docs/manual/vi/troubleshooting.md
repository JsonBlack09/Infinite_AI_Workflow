# Sửa lỗi

Mở phần hiện tại của cuộc nói chuyện. Kiểm tra trạng thái, tài khoản và hành động hoàn thành cuối cùng. Trong VS Code mở **Xem → Đầu ra → Infinite AI Workflow**. Trước khi thử lại một lệnh, kiểm tra hiệu ứng của nó trong tập tin hoặc bản ghi.

## Lỗi kết nối và trả lời

| Triệu chứng | Kiểm tra và bước tiếp theo |
| --- | --- |
| Không có phần **Nhóm** | Kiểm tra phiên bản và [cập nhật phần mở rộng](start.md) |
| Thiếu lệnh hoặc dịch vụ không khởi động được | Kiểm tra hồ sơ đang hoạt động, thư mục tin cậy, nền VSIX và bản ghi khởi động. Lưu công việc trước khi khởi động lại tất cả cửa sổ |
| Mất mẫu | Kiểm tra trạng thái kết nối, đăng nhập và truy cập mô hình trong hồ sơ này. Để kiểm tra máy chủ cục bộ [Cổng và khám phá](connections.md) |
| Để đăng nhập cần một cửa sổ địa phương | Với SSH, WSL hay container, dùng cửa sổ VS Code cục bộ để đăng nhập trình duyệt |
| Thiếu tập tin thực thi Agent | Kiểm tra [tên chương trình](reference.md) và PATH máy mở rộng. Khởi động lại trình biên tập sau khi cài đặt |
| Mô hình trả lời mà không thấy dự án | Kiểm tra thư mục, chế độ nói chuyện, [quyền hạn](api.md) và hỗ trợ công cụ mô hình |
| HTTP 401 hoặc 403 | Kiểm tra đăng nhập, khóa và truy cập vào mô hình cụ thể |
| HTTP 404 | Kiểm tra cơ sở URL, tiền tố phiên bản và giao thức. Đừng thêm đường dẫn hoạt động hai lần. Enter một ID mô hình thủ công nếu phát hiện thất bại |
| HTTP 429 | Kiểm tra thời gian khởi động lại, các tài khoản khác và giới hạn hành động. Chỉ nói chuyện văn bản đơn giản không cho phép quay |

## Không có giao diện mới

1. Kiểm tra xem chiến lược đã được kích hoạt và không có tỷ lệ ngân sách đang hoạt động. Đối với tài khoản API kiểm tra vòng quay và truy cập vào các công cụ đã được sử dụng trước đó.
2. Kiểm tra tất cả các thành viên nhóm có đủ điều kiện là ở giới hạn. Tài khoản bận rộn và các vấn đề đăng nhập có các giải pháp khác nhau.
3. Kiểm tra [chia sẻ hướng](sharing.md). Xem lại hành động của nhóm yêu cầu, sau đó chiến lược của nhóm sở hữu và cài đặt chia sẻ. Chọn một nguồn cụ thể giữ ranh giới đó.
4. Nếu quota trở lại khi tài khoản khác đang làm việc, để nhiệm vụ hiện tại kết thúc. Kiểm tra tài khoản nào nhận yêu cầu tiếp theo.

## Một cuộc nói chuyện bị ngắt hoặc biến mấtName

Kiểm tra [Hàng đợi](queue.md), mở các bản chỉnh sửa, [câu hỏi](questions.md), quyền truy cập, ngân sách và [điều kiện dừng](autopilot.md). Đối với **Không xác nhận việc giao hàng** đọc lịch sử trước. Để tìm một cuộc nói chuyện bị thiếu, kiểm tra hồ sơ, không gian làm việc, bộ lọc, danh sách **Cục bộ** hoặc **Đám mây** và các phần bị đóng. Để cơ sở dữ liệu nguyên vẹn.

## Báo cáo vấn đề

Trong một [Báo cáo lỗi](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=bug_report.yml), bao gồm hệ điều hành và kiến trúc, IDE và phiên bản mở rộng, phương pháp cài đặt, kiểu kết nối, các bước, kết quả mong đợi và thực tế. Gắn một đoạn ghi chép đã được vệ sinh mà không có chi tiết tài khoản, mã, URL đăng nhập hay chìa khóa.

[Báo cáo một điểm yếu riêng tư](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/.github/SECURITY.md) · [Thảo luận](https://github.com/JsonBlack09/Infinite_AI_Workflow/discussions) · [Hỗ trợ tác giả qua Tribute](https://web.tribute.tg/d/Xmp). Quyên góp là tùy chọn và không cung cấp giấy phép tổ chức.
