# Tùy chỉnh API và quyền hạn

Mở **Cài đặt → Kết nối → Thêm kết nối → Đặc biệt API**. Đối với một dịch vụ đã biết, sử dụng **Nhà cung cấp đám mây** và kiểm tra [thư mục](catalog.md). Kiểm tra người điều khiển và miền trước khi nhập một chìa khóa. Nhà cung cấp có thể thu phí cho các yêu cầu.

## Điền vào đường kết nối

1. Chọn một nhãn dễ nhận biết. Đặt định dạng API để phù hợp với máy chủ.
2. Enter cơ sở URL với tiền tố phiên bản của nó. Phần mở rộng thêm đường dẫn hoạt động. Bảng sử dụng một miền ví dụ.
3. Enter ID mô hình hoặc chọn **Tải mô hình nhà cung cấp**. Đặt chìa khóa vào ô chìa khóa API. Giữ các thông tin và tham số truy vấn ra khỏi URL. Máy chủ từ xa cần HTTPS. Localhost có thể sử dụng HTTP mà không cần khóa.
4. Lưu kết nối và gửi một tin nhắn ngắn không có dữ liệu riêng. Yêu cầu đầu tiên kiểm tra quyền truy cập mô hình. Nếu phát hiện mô hình thất bại, thử mã hóa chính xác bằng tay.

Cho phép quay hoặc quyền truy cập của nhân viên tiết lộ **Cửa sổ ngữ cảnh tính bằng token (tùy chọn)**. Dùng cửa sổ đầy đủ được ghi chép bởi nhà cung cấp mô hình, từ token 1,024 đến token 10,000,000. Để trống nếu không biết. Thiết lập này giúp dịch vụ [ước tính lượng lịch sử trò chuyện có thể chứa](rotation.md).

| Định dạng | Cơ bản | Đường dẫn kết quả |
| --- | --- | --- |
| OpenAI Thảo luận hoàn thành | `https://example.com/v1` | `/v1/chat/completions` |
| OpenAI Trả lời | `https://example.com/v1` | `/v1/responses` |
| Thông điệp Anthropic | `https://example.com/v1` | `/v1/messages` |

## Chỉ cho phép truy cập khi bạn cần

Kết nối mới bắt đầu như trò chuyện văn bản. Xem lại **… → Quyền** trên kết nối. Các hồ sơ cũ có thể giữ lại các khoản tài trợ trước đó.

![Một hồ sơ trình diễn cho phép xoay và dự án tập tin với lệnh bị tắt](../../product/connections/vscode-permissions.png)

| Quyền | Điều gì thay đổi |
| --- | --- |
| **Tự động luân phiên** | Hồ sơ này có thể tiếp tục nhiệm vụ của tài khoản khác. Bật [chuyển đổi](rotation.md) trong cuộc nói chuyện hay nhóm |
| **Tập tin dự án** | Một mô hình hỗ trợ công cụ có thể làm việc với tập tin trong cấp truy cập của cuộc nói chuyện |
| **Chạy lệnh** | Nhà cung cấp có thể nhận lệnh xuất sau khi chấp thuận cá nhân. Lệnh có thể truy cập trực tiếp vào tập tin |

Bắt đầu trong chế độ chỉ đọc. Hỏi nhân viên liệt kê các tập tin trong một thư mục mẫu và xác định tiêu đề README. So sánh câu trả lời với biên tập viên. Với quyền truy cập ghi trong không gian làm việc, nó có thể tạo file hoặc thay thế một đoạn duy nhất trong một file nó đã đọc.

Công cụ file yêu cầu đường dẫn tương đối, thư mục hiện có và UTF-8 file lên đến 128 KiB. Đường dẫn ẩn và liên kết biểu tượng bị loại trừ. Lệnh chạy ở gốc dự án trong thời gian lên đến 60 giây với kết quả giới hạn. Một vòng cho phép đến 40 yêu cầu mô hình và 80 gọi công cụ. Mỗi lệnh cần xác nhận ngay cả với quyền truy cập đầy đủ.

Sau HTTP 429 dịch vụ sử dụng thời gian thử lại nếu được cung cấp. Chuyển đổi bỏ qua các hồ sơ API thiếu các công cụ mà nhiệm vụ đã sử dụng. Nhà cung cấp có thể nhận nội dung tập tin, xuất lệnh và [Tên người dùng:](rotation.md#điều-đặc-vụ-tiếp-theo-nhận-được). Nội dung của các liên kết thô bị loại trừ khỏi việc chuyển giao API này. [Lỗi API](troubleshooting.md).
