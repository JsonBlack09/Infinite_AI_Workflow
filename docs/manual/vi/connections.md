# Kết nối và mô hình

Mở **☰ → Mở cài đặt → Kết nối → Thêm kết nối**. Đặt những gì người mẫu nên thấy.

| Mục tiêu | Kết nối | Kiểm tra |
| --- | --- | --- |
| Giải thích mã dán | Truyền thông | Gửi cuộc nói chuyện mà không có công cụ dự án |
| Tìm và sửa lỗi | Cài đặt đại diện hoặc [Thông tin cá nhân API](api.md) với công cụ | Thư mục làm việc, mô hình và quyền hạn |
| Tiếp tục vượt quá giới hạn | Hai hoặc nhiều tài khoản phù hợp | Quyền xoay và công cụ tương thích trên mỗi |
| Làm việc qua chương trình ACP cục bộ | Đặc vụ ACP | Tập tin thực thi có thể nhìn thấy bởi trình biên tập và đã đăng nhập |

![Bốn loại kết nối trong VS Code](../../product/connections/vscode-add.png)

## Mô hình cục bộ

1. Bắt đầu Ollama hoặc LM Studio, tải một mô hình và kích hoạt máy chủ API.
2. Mở **Mô hình cục bộ**. Phần mở rộng kiểm tra `http://127.0.0.1:11434/v1` cho Ollama và `http://127.0.0.1:1234/v1` cho LM Studio.
3. Đối với một cổng khác, chọn **Máy phục vụ cục bộ khác** và nhập cơ sở URL. Chọn một mô hình đã tìm thấy hoặc nhập ID chính xác của nó.
4. Đối với danh sách trống, thử khám phá từ máy mở rộng. Đối với Ollama trong PowerShell, chạy lệnh sau.

```powershell
(Invoke-RestMethod 'http://127.0.0.1:11434/v1/models').data | Select-Object id
```

Một danh sách các ID xác nhận truy cập danh mục. Gửi một tin nhắn chat ngắn để kiểm tra suy luận. Thay thế cổng `1234` cho LM Studio.

## Bộ biên tập mô hình và dịch vụ đám mây

- **Tìm kiếm VS Code mẫu** cho thấy các mô hình mà nhà biên tập cung cấp. Kiểm tra phần mở rộng của nhà cung cấp và đăng nhập bằng cùng một hồ sơ.
- Đối với **OpenRouter** hoặc **Mặt ôm**, đăng nhập qua trình duyệt từ cửa sổ VS Code địa phương. Nếu cần thiết, nhập ID ứng dụng công cộng dưới **Hugging Face · Tiến bộ**.
- Dưới **Nhà cung cấp đám mây**, tìm kiếm theo tên hoặc miền. Đối với địa chỉ khác, thiết lập một [tùy chỉnh API](api.md).

## Cài đặt đại diện

Đối với Codex hoặc Claude Code, cài đặt chương trình tương ứng. Chọn **Tác nhân đã cài đặt → Đăng nhập**, hoàn thành đăng nhập và kiểm tra trạng thái tài khoản. Trong VS Code, **Sao chép liên kết đăng nhập** bên cạnh Codex đăng nhập cho phép bạn chọn một trình duyệt trên cùng một máy. Để phần biên tập mở. Sao chép lại trả lại liên kết tương tự cho đến khi hoàn thành, hủy hoặc hết hạn. Giữ liên kết này riêng tư.

ACP kết nối chat với một chương trình đại diện. Nhập vào qua trình biên tập. Google Antigravity sử dụng `agy acp --login`, Mistral Vibe sử dụng `vibe` và Kimi Code sử dụng `kimi login`. [chương trình thực thi cho trò chuyện](reference.md) có thể khác với các lệnh đăng nhập. Khởi động lại trình biên tập sau khi thay đổi PATH. Chương trình đại diện kiểm soát các công cụ và quyền hạn của nó.

## Quản lý kết nối

Trò chuyện cho thấy kết nối đã được kích hoạt. Star thường xuyên sử dụng các mẫu. Bạn có thể lưu mô hình và cấp độ lý luận riêng biệt cho mỗi nhân viên được hỗ trợ. Để các ô này trống cho các nhà cung cấp mặc định.

Ngưng ẩn kết nối và giữ lại thông tin và lịch sử của nó. Kiểm tra tên trước khi chọn **… → Xoá tài khoản**. Đối với một kết nối văn bản liên kết, bạn có thể trở lại chế độ chỉ nói chuyện trong khi giữ kết nối văn phiên bản. Xem lại [truy cập dự án](work.md) trước khi làm việc với tập tin.
