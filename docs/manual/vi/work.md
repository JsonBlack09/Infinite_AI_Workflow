# Làm việc với tập tin dự án

## Chọn thư mục và mô hình

Dùng điều khiển thư mục bên cạnh nút nói chuyện mới. Bắt đầu trong thư mục rỗng, thư mục con hoặc Git checkout. Phần mở rộng giữ thư mục con mà bạn đã chọn và để bạn tạo kho. Chọn một thư mục cho cuộc nói chuyện mới. Sau khi bắt đầu làm việc, thay đổi thư mục mở một tab riêng biệt và để lại nhiệm vụ và bản thảo ban đầu nguyên vẹn.

Chọn một mô hình có sẵn và cấp độ lý luận nếu được hỗ trợ. Các lựa chọn nhà cung cấp có thể khác nhau. Kiểm tra lại lý lẽ sau khi thay đổi mô hình. Trong một cuộc trò chuyện được hỗ trợ, `/status` cho thấy cấu hình chạy.

## Chọn truy cập

| Chế độ | Được dùng cho |
| --- | --- |
| **Chỉ đọc** | Tìm hiểu mã và thay đổi kế hoạch |
| **Không gian làm việc** | Sửa đổi dự án với yêu cầu quyền truy cập để xem xét |
| **Toàn quyền truy cập** | Tác vụ tin cậy yêu cầu lệnh hoặc tập tin bên ngoài dự án. Có thể bỏ qua các yêu cầu thông thường |

Trong một cuộc trò chuyện Codex hoặc Claude Code địa phương, sử dụng điều khiển truy cập bên cạnh người viết hoặc nhập `/permissions read-only`, `/permissions write` hoặc `/permissions full-access`. Thay đổi quyền truy cập trong khi chạy sẽ ngắt bước hiện tại và tiếp tục nhiệm vụ với quyền truy cổ mới. Các hành động trước đó vẫn còn hiệu lực. Tiếp tục có thể dùng hạn mức.

Các thông tin cá nhân API có [quyền truy cập](api.md). Với ACP chương trình cài đặt kiểm soát truy cập. Autopilot chỉ xử lý các yêu cầu thực sự đến cuộc trò chuyện.

## Ví dụ sửa với kết quả có thể kiểm tra

1. Dùng `git status --short` trong một kiểm tra kiểm tra để ghi lại các thay đổi đang chờ. Bắt đầu với **Chỉ đọc**.
2. Hỏi “Tìm hàm xuất khẩu CSV. Giải thích điều gì xảy ra với dấu chấm câu bên trong tên sản phẩm và đề xuất một thử nghiệm tối thiểu. "Kiểm tra đường dẫn và chức năng trong dự án.
3. Xem lại kế hoạch và chuyển sang **Không gian làm việc**. Hỏi về một thử nghiệm hồi quy với `Coffee, whole bean`, một sự tái tạo và một sự sửa chữa. Xem lại lệnh thử nghiệm được đề xuất riêng biệt.
4. Dùng `/diff` hoặc xem Git của trình biên tập. Kiểm tra xem việc phân tích CSV tạo ra một trường chứa dấu chấm phẩy và các thử nghiệm hiện có đã vượt qua. So sánh các tập tin thay đổi với bước 1.

Dùng [hàng đợi tin nhắn](queue.md) cho các bản chỉnh sửa phụ thuộc trong một checkout. Chọn thư mục làm việc riêng cho công việc độc lập. Lưu bất kỳ thay đổi nào của cây công việc trước khi xóa một công việc cũ.
