# Lịch sử trò chuyện và bối cảnh

## Tìm cuộc nói chuyện

Tìm kiếm **Trình quản lý phiên chạy** theo tiêu đề hoặc yêu cầu. **Trò chuyện đang hoạt động** cho thấy các nhiệm vụ đang làm và đang chờ. **Dự thảo** tìm thấy các tin nhắn chưa gửi. Tiêu đề đến từ yêu cầu có ý nghĩa đầu tiên ở địa phương. **Đổi tên** thay đổi toàn bộ chuỗi. **Tạo lại tiêu đề** xây dựng lại tên mà không có khối lượng mẫu. Dùng thư mục để tổ chức các cuộc nói chuyện và [nhóm tài khoản](groups.md) để chọn ai làm việc trên chúng.

**Cục bộ** cho thấy nhiệm vụ của nhân viên cài đặt và trò chuyện máy chủ địa phương. **Đám mây** cho thấy API bên ngoài, VS Code mô hình và có sẵn Claude Code lịch sử. Đang chuyển danh sách không tải lên tập tin dự án. Với một phần mở rộng tương thích Claude Code, cập nhật lịch sử đám mây của nó cho truy cập chỉ đọc. Nó ở trong bộ nhớ cho đến khi cửa sổ đóng lại.

## Dùng lại lời mời

Nhấn vào hộp thông điệp của một đại diện hoặc chat mẫu.

1. Nhấn **↑** để nhớ lại lời nhắc cuối cùng của bạn. Nhấn lại để quay lại.
2. Nhấn **↓** để di chuyển tới. Bấm một lần nữa sau khi được yêu cầu sẽ khôi phục bản thảo và vị trí con trỏ.
3. Để gửi lại một yêu cầu, sửa nó nếu cần thiết và nhấn **Enter**. Mũi tên không bao giờ gửi thông điệp. Thứ gốc vẫn còn trong cuộc nói chuyện.

Trong một thông điệp nhiều dòng, **↑** nhắc lại một lời nhắc trên dòng đầu tiên và **↓** di chuyển về phía trước trên dòng cuối cùng. Điều này bao gồm các đường dẫn bao quanh để phù hợp với cửa sổ. Ở những nơi khác, mũi tên di chuyển con trỏ.

Mỗi cuộc nói chuyện có lịch sử riêng. Các lời nhắc lưu giữ vẫn có sẵn sau khi khởi động lại, bao gồm cả những phần trước của cùng một nhiệm vụ. Recall chỉ mang lại lại văn bản. Gắn bất kỳ tập tin nào bạn cần lại. Những bản thảo chưa gửi vẫn còn trong bộ nhớ khi tab mở.

## Đi lại phần trước

![Ví dụ cho thấy phần 4 trên ba cuộc nói chuyện trước](../../../media/marketplace-chat-tree.png)

Sau 3 lần chuyển đổi, phần 4 là trên đỉnh. Ba cuộc trò chuyện trước đây xuất hiện dưới đây, mới nhất trước. Tìm thấy các phần bị sụp đổ. Chọn **Mở cuộc trò chuyện hiện tại** ở dưới cùng của một phần trước đó để trở lại. So sánh [thống kê](usage.md) của họ.

Trong các câu trả lời dài, nhấn vào yêu cầu được ghim ở trên để đọc nó đầy đủ. Các mũi tên bên phải di chuyển giữa các yêu cầu. Bộ đếm mở một danh sách với tìm kiếm từ mười yêu cầu tải lên tiếp theo. Copy một khối mã hoặc bảng riêng biệt, hoặc sử dụng **Sao chép văn bản** dưới câu trả lời cho toàn bộ thông điệp Markdown.

## Cuộc trò chuyện mới có ngữ cảnh

Chọn **⋯ → Cuộc trò chuyện mới có ngữ cảnh** trên hàng mong muốn. Anh có thể chọn một phần trước mà không cần mở nó.

![Menu dòng nói chuyện trong VS Code](../../product/vscode-chat-context.png)

Xem lại ngữ cảnh cuộc nói chuyện trong thẻ mới và bản sao văn bản vẽ từ một cuộc nói chuyện mở. Xoá các chi tiết không cần thiết, kiểm tra thư mục, quyền hạn và tài khoản, và thêm các liên kết lại. Mô hình nhận được tin nhắn khi bạn gửi nó. Chat riêng biệt bắt đầu mà không có hàng đợi và worktrees ban đầu. Sao chép các bản thảo quan trọng trước khi tải lại cửa sổ.

Dự thảo bảo tồn các người nói và thứ tự thông điệp. Nếu bạn thấy "lựa chọn thứ hai", kiểm tra xem câu trả lời trước đó bao gồm danh sách các lựa chọn. Để xem một cuộc thảo luận dài, xem [tổng hợp và giao dịch gần đây](rotation.md).

## Xoá một phần hay chuỗi

[Xuất & cuộc nói chuyện](transfer.md) và lưu các thay đổi cây làm việc hữu ích trước. Trong cuộc trò chuyện hiện tại, **⋯ → Xóa** cho thấy số lượng phần. Xoá tất cả các phần bao gồm các cuộc nói chuyện bị đóng. Xoá một hàng trước đó chỉ ảnh hưởng đến phần đó. Kiểm tra số lượng trước khi xác nhận.
