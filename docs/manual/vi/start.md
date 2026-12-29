# Cài đặt và trò chuyện đầu tiên

## VS Code

1. Trong VS Code 1.99 hoặc sau đó, mở **Phần mở rộng** và tìm [Infinite AI Workflow](https://marketplace.visualstudio.com/items?itemName=Darklight.octoai-infinite) bằng **Darklight**. Tìm kiếm `Darklight.octoai-infinite` và chọn **Cài đặt**.
2. Để cài đặt thủ công, tải xuống **VSIX** từ [Phát hành](https://github.com/JsonBlack09/Infinite_AI_Workflow/releases/latest) cho Windows, Linux hoặc macOS và kiến trúc x64 hoặc ARM64 tương ứng. Chọn **Phần mở rộng → … → Cài đặt từ VSIX...** và chọn tập tin đó.
3. Mở một thư mục tin cậy mà bạn biết. Chọn biểu tượng bạch tuộc trong thanh hoạt động hoặc chạy **Infinite AI Workflow: Mở cuộc trò chuyện** trong bảng lệnh.
4. Giao diện bắt đầu bằng tiếng Anh. Dùng quả cầu bên cạnh ô nhập tin nhắn hoặc **☰ → Open Settings → General → Interface language**. Chọn **Follow VS Code** để phù hợp với trình biên tập. Bộ lọc lệnh luôn luôn theo ngôn ngữ biên tập.

## JetBrains

Trong một phiên bản IDE 2026.1 hoặc sau đó, mở **Settings → Plugins → Marketplace**, tìm [Infinite AI Workflow](https://plugins.jetbrains.com/plugin/37714-infinite-ai-workflow) và chọn **Install**. Để cài đặt thủ công từ 2024.3, tải về plugin ZIP JetBrains cho nền tảng của bạn. Chọn tập tin lưu nguyên vẹn trong **Settings → Plugins → ⚙ → Install Plugin from Disk…**.

Thực hiện lại nếu yêu cầu. Mở một dự án cục bộ đáng tin cậy và chọn **View → Tool Windows → Infinite AI Workflow → New chat**. Dùng các hành động cửa sổ công cụ cho thiết lập và quản lý giấy phép.

## Trước khi anh gửi

Kiểm tra lại. Trong VS Code chạy **Infinite AI Workflow: License** (`octoaiInfinite.license`). Sự lựa chọn được lưu trữ cục bộ. Các cá nhân có thể sử dụng dự án miễn phí, bao gồm cả công việc khách hàng thương mại. Các tổ chức cần một giấy phép trả tiền để làm việc thay mặt cho họ. Xem [Tiêu chuẩn dự án](https://github.com/JsonBlack09/Infinite_AI_Workflow/blob/main/LICENSE) hoặc [yêu cầu giấy phép](https://github.com/JsonBlack09/Infinite_AI_Workflow/issues/new?template=organization_license.yml).

1. Mở **☰ → Mở cài đặt → Kết nối → Thêm kết nối** và [chọn một mẫu hoặc nhân viên](connections.md).
2. Chọn **Cuộc trò chuyện mới** hoặc **Lưu và bắt đầu trò chuyện**. Để chạy đại diện đầu tiên, chọn **Chỉ đọc** và kiểm tra thư mục.
3. Hỏi “Gợi ý hai trường cho báo cáo đơn hàng”. Sau khi trả lời hỏi “Dùng những trường đó trong đầu mục CSV”. Kiểm tra xem cùng tên được trở lại. Thử nghiệm này không cần dữ liệu riêng hay truy cập tập tin.
4. Mở lại cuộc nói chuyện từ danh sách. Kiểm tra hai thông điệp, tên kết nối và mẫu. Nếu câu trả lời thiếu, xem [sửa lỗi](troubleshooting.md).

![Ví dụ công việc, lịch sử trò chuyện và thay đổi để xem xét trong VS Code](../../../media/marketplace-workbench.png)

## Nâng cấp

Kết thúc công việc trước. Khi nâng cấp từ 0.7.x, tắt phần mở rộng cũ, giữ dữ liệu và khởi động lại tất cả các cửa sổ VS Code. Kiểm tra lịch sử và tài khoản trước khi gỡ bỏ cài đặt cũ. [Thiết lập xuất](transfer.md) không bao gồm dữ liệu đăng nhập.
