# Hai nhóm với tài khoản 6 và 10

Hai nhóm có thể giúp đỡ nhau mà không cần thêm bước cho phép. Khi tắt **Thiết lập cao cấp**, chia sẻ đã được cho phép.

## Cấu hình truy cập tương tự

Mở mỗi nhóm dưới **Cài đặt → Nhóm**. Kiểm tra các thiết lập này trên thẻ **Xoay** và lưu mỗi nhóm.

| Thiết lập | Nhóm A | Nhóm B |
| --- | --- | --- |
| Thành viên | A1…A6 | B1…B10 |
| Tự động chuyển | Thứ tự tuần còn lại nhiều nhất | Thứ tự tuần còn lại nhiều nhất |
| Khi nhóm đã đến giới hạn | Dùng bất kỳ tài khoản nào có sẵn | Dùng bất kỳ tài khoản nào có sẵn |
| Thiết lập cao cấp | Tắt | Tắt |

Chọn **A** trong cuộc trò chuyện. Giả sử tất cả các thành viên đã đăng nhập, hỗ trợ các công cụ mà nhiệm vụ cần và là các tài khoản duy nhất có sẵn. Để ngân sách tuần lễ không được tính.

1. Miễn là A có một thành viên đủ điều kiện với hạn mức, A sử dụng các tài khoản của riêng mình. Chỉ cần tăng số lượng ở B là không đủ.
2. Khi tất cả sáu tài khoản đạt đến giới hạn, B cung cấp một thành viên. Trong số các tài khoản bận rộn tương tự với các đọc, B chọn tỷ lệ cao nhất của hạn ngạch tuần còn lại.
3. Ngay cả nếu tất cả mười thành viên đều bận rộn, một thành viên phù hợp của B với hạn mức có thể bắt đầu một nhiệm vụ khác song song, tùy thuộc vào khả năng phục vụ.
4. Nếu hạn mức của A được khởi động lại giữa nhiệm vụ, nhiệm vụ đang chạy vẫn ở với B. Điều kiện tiếp theo có thể trở lại A. Nó hoạt động theo cả hai hướng.

**Ví dụ tốt.** Với tải trọng bằng nhau và không có đọc hàng tuần, một máy chủ thử nghiệm trả về HTTP 429 cho mỗi thành viên của nhóm ban đầu. A1 → … → A6 → B1 · B1 → … → B10 → A1. Số lượng thực tế thay đổi tùy theo khả năng, tải và số lượng đọc.

## Thay đổi một hướng

Hành động ở giới hạn kiểm soát việc làm của nhóm này có thể đi đâu. Sử dụng chia sẻ kiểm soát liệu các nhóm khác có thể sử dụng thành viên của nhóm này.

| Thay đổi từ thiết lập ban đầu | A có thể dùng B không? | B có thể dùng A không? |
| --- | --- | --- |
| Giữ thiết lập ban đầu | Có | Có |
| Đặt B là **Đợi để khởi động lại** | Có | Không |
| Bật thiết lập cao cấp trong B và tắt chia sẻ ở đó | Không | Có |
| Đặt cả hai lên **Đợi để khởi động lại** | Không | Không |

Bảng này giả định một chiến lược tích cực trong cả hai nhóm. Việc chọn **Tắt** dưới **Tự động chuyển** trong B ngăn chặn B từ việc cung cấp một ứng cử viên và từ việc tự động chuyển sang A.

## Giới hạn phạm vi

- **Chỉ A và B thôi.** Lựa chọn rộng có thể bao gồm một nhóm thứ ba tương lai hoặc các tài khoản không nhóm. Đặt **Dùng nhóm khác** trong mỗi và chọn tên của người khác.
- **Chỉ có công việc của nhóm này.** Chọn **Đợi để khởi động lại** và tắt chia sẻ trong thiết lập cao cấp. Đặt nhóm đặc biệt này vào cuộc nói chuyện. **Tự động** có phạm vi rộng hơn.
- **Hãy chia sẻ, từng công việc một.** Trong nhóm sở hữu, cho phép nhiều nhiệm vụ và xóa tùy chọn lồng song song. Bỏ chọn cả hai nếu bạn cũng muốn tránh việc gán một công việc đang chờ đến một tài khoản nhất định.

## Nếu trò chuyện đang chờ

Kiểm tra [chọn tài khoản](groups.md) và [Đang chờ](queue.md). Một tài khoản bận rộn, một đăng nhập thất bại và thiếu quyền truy cập công cụ là các vấn đề riêng biệt. Nếu tất cả các hạng mục hợp lệ đã hết, kiểm tra [tự động tiếp tục](rotation.md). Một bản tóm tắt công việc của anh có thể đến với một nhà cung cấp khác.
