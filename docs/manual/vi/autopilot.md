# Điều khiển tự động

Pilot tự động gửi lệnh cho mô hình đã chọn theo quy tắc của bạn. Nó không sử dụng mô hình bổ sung. Chạy tự động tiêu thụ hạn mức nhà cung cấp.

## Thử chạy một lần theo dõi

1. Mở thanh công cụ bên cạnh **Tự động** trong một cuộc trò chuyện địa phương mới. Nó bắt đầu. Dùng **?** cho ví dụ.
2. Chọn một hồ sơ trước khi được yêu cầu chỉnh sửa. **Chỉ hỏi thôi** trả lời các mẫu. **Tự trị** cũng tiếp tục nhiệm vụ. **Đêm** dừng chạy mới tại 08:00 thời gian địa phương tiếp theo.
3. Giữ yêu cầu quyền cho đến khi bạn yêu cầu. Đối với một thử nghiệm đầu tiên, cho phép hai chạy tự động và chọn đợi khi cần giúp đỡ. Xem lại lệnh gửi thay vì câu trả lời của anh. Ví dụ, "Dùng định dạng đã có trong dự án này. Dừng lại nếu cần truy cập vào hệ thống bên ngoài."
4. **Lưu** để lại vị trí của công tắc hiện tại không thay đổi. **Lưu và bật** bật nó cho cuộc nói chuyện này. Nếu câu trả lời đã hoàn thành, chọn **Tiếp tục đi.**. Một con số **1 / 2** có nghĩa là một chạy tự động được sử dụng trong hai.

## Ba quyết định độc lập

| Thiết lập | Hiệu ứng |
| --- | --- |
| Trả lời tự động | Gửi lệnh của bạn cho các mẫu mở và mới. Câu hỏi văn bản bình thường vẫn ở trong trò chuyện |
| Yêu cầu quyền | Đợi bạn, cho phép các thao tác có thể kiểm tra hoặc từ chối yêu cầu |
| Tự động tiếp tục | Gửi một tin nhắn khác sau khi trả lời khi điều kiện đã chọn đúng |

Các hành động được chọn có thể bao gồm đọc hoặc sửa đổi một lần các tập tin dự án hiện có với đường dẫn có thể kiểm tra. Lệnh, đường dẫn ẩn, liên kết và quyền lợi bổ sung cần sự quyết định của bạn. Quy tắc này cũng áp dụng cho các yêu cầu đang chờ. Đặc vụ giữ lại các hành động đã được cho phép bởi cuộc trò chuyện.

## Khi một vòng mới bắt đầu

- **Thông minh** xem xét `CONTINUE` và các bước kế hoạch chưa hoàn thành.
- **Cho đến khi xong** tiếp tục cho đến `DONE`. Thiếu tín hiệu có thể kích hoạt các yêu cầu khác.
- **Sau mỗi lần trả lời** có thể tiếp tục ngay cả sau `DONE`. Một nhiệm vụ xếp hàng sẽ được ưu tiên khi nhiệm vụ hiện tại kết thúc.
- Đối với `BLOCKED`, chọn liệu nên gửi lệnh để thử một cách tiếp cận khác hay đợi câu trả lời của bạn. Trong khi chờ đợi, Enter gửi trả lời ngay lập tức.

Thời gian trì hoãn tiếp tục mặc định là 10 giây. Các câu trả lời của mẫu bỏ qua sự trì hoãn. Bảo vệ lặp lại kiểm tra các thay đổi tập tin, kết quả lệnh, các bước kế hoạch và văn bản trả lời. Nó có thể yêu cầu một cách tiếp cận khác và ngừng các nỗ lực liên tiếp mà không có tiến triển.

## Dừng chạy

Đặt giới hạn chạy tổng, thời gian dừng hoặc [ngân sách](usage.md). Một câu trả lời đang tiến hành có thể kết thúc sau thời hạn. Giữ trình biên tập và dịch vụ chạy. Windows có thể ngăn ngừa giấc ngủ tự động trong khi làm việc. Ngủ thủ công hoặc đóng nắp có thể làm gián đoạn công việc. Khởi động lại VS Code dừng chạy tự động ACP.

Tắt công tắc để cho phép câu trả lời hiện tại kết thúc. **Dừng** ngắt kết nối, tắt Autopilot và tạm dừng hàng đợi. Các hồ sơ đã lưu có thể được sử dụng lại trong các cuộc trò chuyện khác trong không gian làm việc này. Giữ bí mật khỏi các yêu cầu vì chúng được gửi đến nhà cung cấp khi một quy tắc được kích hoạt.
