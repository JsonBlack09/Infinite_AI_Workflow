# Nhóm tài khoản

Một nhóm tài khoản xác định ai có thể chạy một nhiệm vụ. Một thư mục chat tổ chức các cuộc trò chuyện. Bạn có thể gán một nhóm cho một thư mục. Xem [hai nhóm với tài khoản 6 và 10](sharing.md) cho một ví dụ đầy đủ.

## Tạo và chọn nhóm

1. Mở **Cài đặt → Kết nối**. Bật các tài khoản, hoàn thành đăng nhập và cho phép [Tự động luân phiên](api.md) trên các hồ sơ tham gia API.
2. Chọn **Cài đặt → Nhóm → Nhóm mới**. Hãy chọn một tên duy nhất có tối đa là 60 ký tự. Tên không phân biệt chữ cái.
3. Thêm thành viên trên thẻ **Tài khoản**. Mỗi tài khoản thuộc về nhiều nhất một nhóm. Dùng **…** trên một thành viên để sắp xếp lại hoặc di chuyển nó giữa các nhóm.
4. Dưới **Xoay**, đặt chiến lược và hành động để thực hiện tại giới hạn. Chọn **Lưu nhóm**.
5. Nhấn vào **Tên nhóm** trong trình chọn tài khoản để chọn nó cho yêu cầu tiếp theo. Biểu tượng bên trái thay đổi chiến lược của nhóm. Kiểm tra tên trước khi gửi. Bạn cũng có thể gán một nhóm khi tạo hoặc đổi tên thư mục trò chuyện. **Không giới hạn nhóm** xóa nhiệm vụ đó.

![Thẻ Tài khoản hiển thị sáu thành viên và một thực đơn trên mỗi hàng](../../product/vscode-groups-members-0928.png)

## Chọn nhóm khác ở giới hạn

![Nhóm phát triển dùng thứ tự danh sách và có thể chuyển sang nhóm dịch](../../product/vscode-groups-simple-0928.png)

Bức ảnh cho thấy một điểm đến cụ thể. Để cho phép tất cả các nhóm chia sẻ, chọn tùy chọn cuối cùng trong mỗi nhóm.

## Cách chọn thành viên

Tài khoản có thể bắt đầu bây giờ được ưu tiên. Trong số đó, dịch vụ thích những người ít bận rộn nhất. Chiến lược phá vỡ mối quan hệ.

| Chiến lược | Kết quả |
| --- | --- |
| **Thứ tự tuần còn lại nhiều nhất** | Người có tỷ lệ tuần còn lại cao nhất sẽ thắng. Đọc bằng nhau theo thứ tự danh sách |
| **Theo thứ tự danh sách** | Theo thứ tự thành viên của nhóm |
| **Tắt** | Tắt chuyển đổi tự động. Nhóm cũng ngừng cung cấp ứng viên cho các nhóm khác |

Trong một cuộc trò chuyện mới, **Tự động** có thể chọn giữa các nhà cung cấp hợp lệ. Một lựa chọn mô hình có thể hạn chế nhà cung cấp. Biểu tượng bên cạnh **Không nhóm** cũng điều khiển **Tự động**. Chọn một nhóm rõ ràng để bắt đầu với các thành viên của nó.

## Đọc số nhóm

![Ví dụ dự đoán hạn mức trong 0.9.31 với bốn nhiệm vụ trên hai tài khoản](../../product/vscode-account-tasks-0931.png)

**2/6** có nghĩa là hai trong số sáu thành viên của nhóm có thể tham gia. **2** bên cạnh biểu tượng người màu tím có nghĩa là cả hai đều bận. Trong bảng, E cho thấy **▶ 3** và F cho thấy **▶ 1** cho tổng cộng bốn nhiệm vụ.

- **Có sẵn** đếm các thành viên nhóm kết nối có thể quay mà không giới hạn hiện tại, bao gồm các thành viên bận rộn. Các tài khoản mượn từ các nhóm khác bị loại trừ.
- **biểu tượng người** đếm mỗi tài khoản bận một lần.
- A **xanh nhạt** cho thấy số lượng nhiệm vụ cho một tài khoản, bao gồm các nhiệm vụ đang chờ được phê duyệt. Biểu tượng và số lượng biến mất khi tài khoản không hoạt động.
- **Tự do** đếm các thành viên có sẵn với không có nhiệm vụ hoạt động.

Tên dài kết thúc bằng chữ ellipse. Đưa chuột lên nhóm để xem tên đầy đủ, số lượng, thời gian khởi động lại và các cuộc nói chuyện đang hoạt động. Khi mọi người bận rộn, [Thiết lập cao cấp](#thiết-lập-cao-cấp) xác định khi nào nhiệm vụ tiếp theo có thể bắt đầu.

## Xác định và chuyển tài khoản

Mở trình chọn tài khoản và **kéo lên trên tên nhóm**. Nhấn vào tên sẽ chọn nhóm để nói chuyện. Với bàn phím, tập trung vào nhóm và nhấn **Tab** để đến đầu cột.

Bảng mở ra bên phải danh sách nhóm, hoặc bên trái trong một bảng sắp xếp từ phải sang trái. Các bảng hẹp giữ bảng trên hoặc dưới menu. Đi giữa các tên để so sánh nhóm. Để sắp xếp hoặc di chuyển một tài khoản, di chuyển trực tiếp đến bảng. Bạn có thể gặp tên của các nhóm khác trên đường.

![Mô hình dự đoán hạn mức trong 0.9.32 với bảng tài khoản bên phải danh sách nhóm](../../product/vscode-group-side-0932.png)

- **Đặt lại** liệt kê các reset sớm nhất được biết đến trước tiên. Một tài khoản đã đạt đến hai giới hạn có thể phải chờ cả hai. Ngày trong tuần xuất hiện trước giờ địa phương. Đưa chuột lên thời gian để xem ngày đầy đủ.
- Nhấn vào **Tài khoản**, **Phương án**, **5h**, **Tuần** hoặc **Đặt lại**. Nhấn lại để đảo ngược sắp xếp. Các giá trị thiếu xuất hiện như dấu gạch ngang và ở lại cuối.
- Sắp xếp chỉ ảnh hưởng đến view. Thay đổi thứ tự quay dưới **Cài đặt → Nhóm → Tài khoản**.

Nhấn vào **thư mục bên trái biểu tượng nhà cung cấp** để xem địa chỉ đầy đủ và số lượng có sẵn cho các nhóm khác. Chọn mục tiêu, **Không nhóm** hoặc **Tạo nhóm...**. Sự thay đổi được lưu ngay lập tức và tài khoản tham gia vào cuối danh sách mục tiêu. Một nhiệm vụ đang chạy tiếp tục và cuộc trò chuyện giữ nhóm đã chọn.

Bảng vẫn mở để tiến hành các bước tiếp theo. Trong khi chọn mở, **Hủy** khôi phục tài khoản chuyển đổi cuối cùng về vị trí ban đầu. Nhấn **Esc** để đóng danh sách mục tiêu, sau đó là bảng, sau đó chọn.

![Ví dụ về việc chuyển tài khoản sang nhóm khác](../../product/vscode-group-move-0929.png)

Trong ví dụ dự báo này, kết nối demo chỉ báo cáo thời gian khởi động lại. Kế hoạch và tỷ lệ phần trăm không rõ. Sau khi di chuyển, nút hủy xuất hiện bên cạnh địa chỉ.

![Hủy phục hồi vị trí trước](../../product/vscode-group-undo-0929.png)

## Khi nhóm đã đến giới hạn

Với việc chuyển đổi được kích hoạt, hành động được chọn áp dụng khi tất cả các thành viên hợp lệ đã đạt đến giới hạn. Một nhóm trống, lỗi đăng nhập hoặc tất cả các thành viên đang bận rộn một mình sẽ không kích hoạt một chuyển đổi.

| Hành động | Đâu là nơi phục vụ |
| --- | --- |
| **Đợi để khởi động lại** | Nhóm ban đầu sau khi khởi động lại |
| **Dùng tài khoản không nhóm** | Một tài khoản đã chọn hoặc lựa chọn chiến lược Không nhóm |
| **Dùng nhóm khác** | Một nhóm cụ thể hoặc tất cả các nhóm cho phép chia sẻ |
| **Dùng bất kỳ tài khoản nào có sẵn** | Chia sẻ nhóm và tài khoản không nhóm |

Mỗi nguồn cung cấp một ứng cử viên sử dụng chiến lược riêng của mình. Nếu một số ứng viên đủ điều kiện, nhóm ban đầu so sánh chúng theo tải và chiến lược của riêng mình. Nếu bạn đặt tên một nguồn duy nhất, tìm kiếm sẽ ở trong lựa chọn đó ngay cả khi nó không có sẵn. Xem lại [cái gì có thể đi đến nhà cung cấp khác](rotation.md) trước khi cho phép chia sẻ.

## Thiết lập cao cấp

Nhóm mới bắt đầu với **Thiết lập cao cấp** tắt. Chia sẻ, nhiều nhiệm vụ và thực hiện song song được cho phép. Công việc của nhóm không có ưu tiên. Các nhóm được lưu trước khi chuyển đổi này tồn tại vẫn giữ các hạn chế của chúng với các thiết lập cao cấp bật. Tắt nó thì áp dụng luật bình thường. Bật lại sẽ phục hồi các lựa chọn đã lưu.

![Nhóm dịch thuật cho phép chia sẻ và các nhiệm vụ song song và ưu tiên yêu cầu của riêng nó](../../product/vscode-groups-advanced-0928.png)

Kiểm tra nhóm **người sở hữu tài khoản**. Xoá **Cho phép nhóm khác sử dụng tài khoản của nhóm này** để ngừng cung cấp thành viên cho các nhóm khác. Khi chia sẻ được kích hoạt, **Đặt ưu tiên cho các nhiệm vụ của nhóm này** cho phép công việc đang chờ từ chủ sở hữu ưu tiên. Các nhiệm vụ đang chạy tiếp tục.

| Cho phép nhiều nhiệm vụ trên một tài khoản | Cho phép các tác vụ chạy song song | Khi tất cả thành viên đủ điều kiện đều bận |
| --- | --- | --- |
| Tắt | Ẩn | Đợi một tài khoản rảnh mà không gán |
| Bật | Tắt | Đang xếp hàng trên một tài khoản cụ thể cho đến khi nó rảnh |
| Bật | Bật | Khởi động công việc khác nếu hạn mức và khả năng dịch vụ cho phép |

Các cuộc trò chuyện song song có thể chỉnh sửa cùng một tập tin. Dùng thư mục làm việc riêng hoặc chạy các thay đổi liên quan theo thứ tự. [Thông điệp đang đợi](queue.md) điều khiển các yêu cầu trong một cuộc trò chuyện.

## Sửa hoặc xóa

Tắt liên kết các cuộc nói chuyện và thư mục trước khi xóa một nhóm. Kiểm tra xóa để lại các thay đổi chưa lưu cho các nhóm khác trong mẫu. Xóa một kết nối cũng sẽ xóa tài khoản của nó khỏi nhóm. Nhóm rỗng giữ lại các thiết lập của họ và bị bỏ qua trong [xuất](transfer.md).
