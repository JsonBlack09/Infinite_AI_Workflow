# Xuất, nhập và riêng tư

## Chọn tập tin đúng

| Mục tiêu | Hành động | Không bao gồm |
| --- | --- | --- |
| Di chuyển tài khoản và tùy chọn | Xuất và nhập `.octoai` hoặc JSON | Thảo luận, token, mật khẩu và khóa API |
| Giữ một cuộc nói chuyện có thể đọc được | Xuất trình trò chuyện sang Markdown hoặc JSON | Thông tin liên kết và lịch sử công cụ |
| Bảo tồn đăng nhập trước khi cập nhật | Làm một bản sao lưu riêng và thử phục hồi | Ngay cả khi xuất các thiết lập được bảo vệ bằng mật khẩu cũng không bao gồm dữ liệu đăng nhập |

## Chuyển mục đích

1. Trong một không gian làm việc tin cậy, mở **☰ → Mở cài đặt → Xuất**. Các điều khiển xuất hiện trong đầu trang, như các mũi tên trong các bảng hẹp.
2. Chọn tài khoản, nhà cung cấp và mẫu mặc định, tự động tiếp tục và bất kỳ hồ sơ Autopilot nào bạn muốn. Xem lại nhãn và hướng dẫn cho thông tin riêng tư.
3. Chọn một tập tin `.octoai` được bảo vệ bằng mật khẩu. Giữ mật khẩu riêng biệt. Đọc được JSON chỉ phù hợp khi bạn kiểm soát truy cập vào nội dung.
4. Trên mục đích chọn **Nhập** và xem xét các bổ sung và thay đổi. Các tài khoản hiện có giữ lại thứ tự và cài đặt của chúng. Hồ sơ Autopilot mới xuất hiện bị tắt trong không gian làm việc này.
5. Mở **Kết nối → Đăng nhập** cho mỗi tài khoản mới. Nhập lại giao thức, điểm kết thúc, mô hình và chìa khóa trong thiết lập Mô hình API. Xem lại quyền truy cập và chạy [thử nghiệm](start.md) trong khi cài đặt ban đầu vẫn còn có sẵn.

## Chuyển nhóm tài khoản

Chọn từng thành viên trong mỗi nhóm. Nếu A sử dụng B, bao gồm tất cả B cũng như vậy. Nhóm không hoàn chỉnh và rỗng sẽ bị bỏ qua. Nhập khẩu các cài đặt mô hình riêng biệt loại trừ nhóm. Nhập khẩu bỏ qua nhóm xung đột theo tên, ID hoặc thành viên với nhóm đã lưu. Kiểm tra hành động ở giới hạn và gán lại nhóm cho thư mục trò chuyện.

## Lưu cuộc nói chuyện

Chọn **⋯ → Xuất Thư…** trên hàng chat. Chọn một phần hay toàn bộ chuỗi. Tập tin bao gồm yêu cầu, trả lời, dấu thời gian và tên các file gắn liền. Không thể nhập chat JSON như là thiết lập. Xóa dữ liệu riêng và mã trước khi chia sẻ một tập tin.

## Địa điểm dữ liệu sống

Dịch vụ lưu trữ [Thông điệp mới](rotation.md) và ID của tin nhắn cuối cùng nó bao gồm trong cơ sở dữ liệu chat. Thiết lập xuất khẩu loại trừ cả hai.

Các kết nối văn bản thuộc về hồ sơ VS Code của bạn. Chìa khóa và thông tin truy cập của họ sử dụng SecretStorage. Văn bản và lịch sử ACP phụ thuộc vào không gian làm việc. Dịch vụ lưu trữ các cuộc nói chuyện, hàng đợi và thống kê trong SQLite địa phương. Đăng nhập có thể phụ thuộc vào kho thông tin hệ thống và các hồ sơ riêng biệt CLI. Dự thảo trong bộ nhớ có thể biến mất khi view đóng.

Để bảo tồn đăng nhập trong quá trình nâng cấp, sao lưu riêng danh sách tài khoản, chính sách kết nối và tài liệu xác thực phù hợp với mỗi phương pháp đăng nhập. Bảo vệ bản sao, loại trừ các cuộc nói chuyện và thử phục hồi bên ngoài hồ sơ hoạt động. Giữ nguyên bản cài đặt nếu xác thực thất bại. Các phiên chạy bị hủy có thể yêu cầu đăng nhập mới.
