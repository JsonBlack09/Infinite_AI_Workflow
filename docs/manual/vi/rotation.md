# Quay và tiếp tục nhiệm vụ

Khi một tài khoản đạt đến giới hạn của nó, phần mở rộng tự động chọn tài khoản sẵn có tiếp theo từ cùng một nhà cung cấp hoặc một nhà cung cấp khác và tiếp tục cùng một nhiệm vụ trong cùng một tab. Điều này yêu cầu việc quay được kích hoạt và một mục tiêu phù hợp.

## Bật chuyển đổi tự động

1. Mở **Cài đặt → Kết nối**. Đăng nhập vào ít nhất hai tài khoản có thể. Đối với các hồ sơ API cho phép **Tự động luân phiên** và cấp các công cụ cần thiết cho nhiệm vụ.
2. Mở **Cài đặt → Nhóm** và [thêm tài khoản vào nhóm](groups.md). Dưới **Xoay**, chọn một chiến lược và quyết định điều gì sẽ xảy ra ở giới hạn. Cứu nhóm đi.
3. Trong trình chọn tài khoản, nhấn vào tên nhóm để dùng thành viên của nó trước. Dùng biểu tượng bên cạnh tên để thay đổi chiến lược. **Tắt** tắt chuyển đổi.
4. Kiểm tra [ngân sách](usage.md). Một mục tiêu token cho phép chuyển đổi. Một tỷ lệ phần trăm ngân sách hàng tuần ghim nhiệm vụ vào một tài khoản.

## So sánh chiến lược

Tài khoản đầu tiên đã đến giới hạn. Người thứ hai có 40% hạn ngạch tuần còn lại và người thứ ba có 75%. Cả hai đều nghỉ và hỗ trợ nhiệm vụ.

| Chiến lược | Tài khoản tiếp theo |
| --- | --- |
| **Theo thứ tự danh sách** | Tài khoản thứ hai. Lập vòng chọn ở cuối danh sách |
| **Thứ tự tuần còn lại nhiều nhất** | Tài khoản thứ ba. Đây là mặc định cho các cuộc nói chuyện mới. Đặt theo thứ tự danh sách |

Các tài khoản không có đọc hàng tuần xếp sau những người đo lường. Nếu không có đọc, thì theo thứ tự danh sách. Tiếp theo và thay đổi chiến lược giữ tài khoản hiện tại. Chọn **Tự động** một lần nữa để chọn lại. Với việc chuyển đổi bị tắt, **Tự động** bắt đầu với tài khoản sẵn có đầu tiên và ở lại đó.

## Khi trả lời cuối cùng đã dùng hết hạn mức

Gửi thông báo tiếp theo trong cùng một cuộc nói chuyện. Một tài khoản hợp lệ sẽ tiếp quản. Nếu không, **Đang chờ hạn mức** xuất hiện bên cạnh thông điệp đang chờ. Đừng gửi hai lần. Với việc tự động tiếp tục bật, dịch vụ đợi cho việc khởi động sớm nhất được biết. Nếu không có thời gian khởi động lại, khoảng thời gian thử lại mặc định là 10 phút. Trong VS Code kiểm tra `octoaiInfinite.autoResumeOnLimitReset`.

Mở rộng **Tới giới hạn** cho thời gian khởi động lại. Nếu có hạn mức, kiểm tra [truy cập công cụ](api.md) và [tài khoản bận](queue.md). Các hạn chế và phí vẫn còn áp dụng.

## Điều đặc vụ tiếp theo nhận được

Nếu công việc không bao giờ bắt đầu, yêu cầu đầy đủ có thể được thử lại. Khi tiếp tục công việc mà bạn đã ủy quyền, nhân viên được yêu cầu kiểm tra kết quả của một hành động bị gián đoạn trước khi thử lại. Thư mục làm việc và các thay đổi đã lưu vẫn ở chỗ. Công việc đợi đợi cho công việc hiện tại.

Tài khoản tiếp theo có thể nhận được các tin nhắn gần đây, câu trả lời, quyết định, đường dẫn tập tin, mã và kết quả kiểm tra. Dịch vụ này không bao gồm các bản ghi terminal thô và các trường hình thức được đánh dấu bí mật.

**Trước khi bật quay**, đảm bảo rằng mọi nhà cung cấp tiềm năng có thể nhận được thông tin đó. Người nhận có thể nhận được toàn bộ cuộc trò chuyện, bao gồm mã và dữ liệu dán vào các tin nhắn thông thường. Để xem xét ngữ cảnh trước khi gửi, hãy dùng [Cuộc trò chuyện mới có ngữ cảnh](history.md).

## Bộ nhớ trò chuyện hoạt động như thế nào

Sửa đổi tài khoản giữ thảo luận trước khi bạn giao bất kỳ công việc nào. Ví dụ, trợ lý đề xuất hai phương pháp nhóm. Bạn trả lời "người thứ hai" và hỏi tại sao. Cả hai lựa chọn, câu trả lời của anh và câu hỏi đều đi cùng nhau. Người trợ lý được yêu cầu trả lời câu hỏi. Để hành động theo đề nghị cần sự đồng ý của anh.

- **Giao dịch gần đây.** Phần mở rộng đọc các thông điệp công cộng theo thứ tự dọc theo nhánh được chọn, bao gồm các câu trả lời của trợ lý và các câu trả lời công cộng cho các mẫu. Một cuộc nói chuyện ngắn ngủi sẽ đi đến hết. Một sự tạm dừng sớm hơn có thể xuất hiện ở vị trí ban đầu trước khi yêu cầu tiếp tục sau đó.
- **Lịch sử** Sau một câu trả lời trong một cuộc trò chuyện dài, cùng một kết nối có thể tóm tắt các lựa chọn, lý do, quyết định và sửa chữa. Yêu cầu nền riêng biệt này tiêu thụ token. Phần mở rộng lưu trữ tóm tắt và thông điệp được bao phủ cuối cùng của nó ở địa phương. Cập nhật tiếp theo sử dụng tóm tắt và trao đổi sau đó.
- **Tình trạng làm việc.** Khi công cụ chạy, các cuộc gọi gần đây bao gồm tên của chúng và liệu chúng có thành công, thất bại hoặc có kết quả không rõ. Các thay đổi tập tin và các bước chưa hoàn thành xuất hiện riêng biệt. Một cuộc thảo luận không có hành động không có phần làm việc.

**Điều gì xảy ra ở một cái nút**

Câu hỏi vẫn là câu hỏi. Một "do it" ngắn theo sau đề xuất nó đề cập đến. Các câu hỏi hình thức công khai giữ các lựa chọn của họ theo thứ tự. Phần mở rộng đang chờ anh trả lời một mẫu mở. Nếu giới hạn đến sau khi một câu trả lời cuối cùng được xác nhận, dịch vụ đợi cho thông điệp tiếp theo. Công việc tạm dừng vẫn tạm dừng. Dùng nút dừng để dừng công việc một cách an toàn. Mô hình giải thích các lệnh dạng tự do.

Nếu giới hạn ngắt kết nối, nhân viên tiếp theo nhận được thông tin về các hoạt động trước đó. Kiểm tra kết quả không chắc chắn trước khi lặp lại thao tác. Thông điệp lịch sử và tóm tắt đơn lẻ không cho phép hành động.

**Bao nhiêu?**

Dịch vụ ước tính kích thước văn bản và cho phép lên đến 60% của cửa sổ ngữ cảnh của người nhận cho lịch sử và yêu cầu. Điều này để lại không gian cho các hướng dẫn, công cụ và câu trả lời. Bạn có thể chỉ ra cửa sổ cho [tùy chỉnh API](api.md). Cửa sổ Unknown mặc định là ước tính token 8,192 cho API và mô hình địa phương hoặc 32,768 cho các kết nối khác. Thay đổi mô hình sau khi mở một bản thảo có thể rút ngắn văn bản cũ một lần nữa. Yêu cầu cuối cùng vẫn còn nguyên vẹn.

Ở một giới hạn đột ngột, dịch vụ sử dụng tóm tắt được lưu và nhiều giao dịch tiếp theo như phù hợp. Không có tóm tắt, nó ủng hộ các giao dịch gần đây. Một thông điệp rất dài có thể được rút ngắn đến cuối. Xem chi tiết quan trọng trong [Tập tin mới](history.md). Mở nó không gọi mô hình.

Dịch vụ yêu cầu một tóm tắt giữa các câu trả lời trong một phiên chạy máy chủ địa phương. Với ngân sách token, nó kiểm tra khoản chi trả còn lại và ghi lại việc sử dụng được báo cáo bởi nhà cung cấp. Giới hạn tỷ lệ phần trăm hàng tuần, giới hạn tiền tệ và thời gian chạy cô lập vô hiệu hóa yêu cầu nền này. Dịch vụ không chuyển tài khoản để chuẩn bị một bản tóm tắt.
