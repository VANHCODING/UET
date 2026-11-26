# UET Path

Ứng dụng lập kế hoạch 8 học kỳ cho sinh viên Trí tuệ nhân tạo UET, với ngữ cảnh người dùng là khóa K71. HTML, CSS và JavaScript ES modules thuần; không cần cài thư viện hay build. Font Be Vietnam Pro được lưu cục bộ theo giấy phép SIL OFL trong `assets/`.

## Chạy ứng dụng

Yêu cầu Node.js 20 trở lên:

```powershell
npm run dev
```

Mở `http://localhost:4173`. Đổi cổng nếu cần:

```powershell
$env:PORT = 4174
npm run dev
```

Không mở trực tiếp `index.html` qua `file://`, vì ứng dụng sử dụng ES modules. Có thể phục vụ thư mục bằng bất kỳ static HTTP server nào; không có backend hay tài khoản đăng nhập.

## Tính năng

- Kho 68 học phần, tìm theo tên/mã có hoặc không dấu, lọc theo 4 nhóm kiến thức và trạng thái.
- Lưới 4 năm, 2 kỳ mỗi năm; kéo thả từ kho hoặc giữa các kỳ. Nút `+`, `Chuyển` và bộ chọn kỳ hỗ trợ điện thoại/bàn phím.
- Khóa/mở khóa năm nhất; thêm, di chuyển hoặc gỡ môn không tạo bản sao.
- Giả định miễn Tiếng Anh B1: mặc định bật, cộng 5 TC một lần. Tắt miễn để xếp môn vào kỳ 2.
- Tổng tín chỉ từng kỳ, tải nhẹ dưới 14 TC, tải nặng trên 24 TC và cảnh báo thứ tự học gợi ý.
- Năm định hướng, làm nổi bật môn liên quan và phân tích độ phủ các môn **tự chọn** gợi ý đã xếp trong kỳ 4–8. Đây không phải đánh giá năng lực nghề nghiệp.
- Chi tiết học phần, kiểm tra kế hoạch, lưu `localStorage`, đặt lại có xác nhận và xuất JSON/CSV/in PDF.
- Thiết kế responsive, modal native có quản lý focus, đóng bằng Escape, bản in riêng và hỗ trợ giảm chuyển động.

## Nguồn dữ liệu và giới hạn

Danh mục ban đầu được chép từ ảnh chương trình người dùng cung cấp. Bốn kỳ đầu của lịch mẫu đối chiếu [bảng tiến trình dự kiến UET (20/08/2026)](https://uet.edu.vn/chuong-trinh-dao-tao-nganh-tri-tue-nhan-tao-19/) và [khung chương trình](https://uet.edu.vn/chuong-trinh-dao-tao-nganh-tri-tue-nhan-tao-18/). Nhà nước và pháp luật đại cương nằm ở kỳ 3; Toán học rời rạc ở kỳ 4 là lựa chọn của lịch mẫu, không phải môn bắt buộc. Kế hoạch cũ chưa chỉnh môn tự nhận lịch mẫu mới; kế hoạch đã tùy chỉnh được giữ nguyên.

**Tiến trình dự kiến không phải thời khóa biểu theo lớp K71.** Các kỳ sau, cảnh báo học trước, mô tả và định hướng chỉ để tham khảo. Không dùng ứng dụng để kết luận đủ điều kiện đăng ký học hoặc tốt nghiệp.

- Mục tiêu **135 TC** và **GPA tối thiểu 2.0** xuất hiện trong ảnh. 135 không phải tổng của cả kho, vì kho gồm nhiều lựa chọn thay thế.
- Lịch mẫu xếp 130 TC tích lũy và giả định miễn 5 TC tiếng Anh, tổng 135 TC. Đây là tín chỉ **dự kiến**, không phải đã đạt.
- **Kỹ năng bổ trợ (3 TC), GDTC (4 TC), GDQPAN (8 TC)** là học phần điều kiện: tính tải học, không cộng vào mục tiêu 135 TC.
- **Khóa luận — UET.AI4007 — 10 TC** và **Dự án tốt nghiệp — UET.AI4008 — 4 TC** không được xếp đồng thời. Dự án 4 TC không được coi là toàn bộ khối thay thế 10 TC; ảnh chưa đủ thông tin để kiểm định phương án này.
- Miễn **Tiếng Anh B1 — VNU.FLF1107 — 5 TC** là giả định lập kế hoạch. Cần xác minh điều kiện và việc công nhận tín chỉ với trường.
- Chưa kiểm định chỉ tiêu từng khối/tự chọn, GDTC, GDQPAN và các điều kiện tốt nghiệp khác không có trong ảnh. Không giả định rằng đủ 135 TC là đủ tốt nghiệp.

## Cấu trúc

```text
index.html           Điểm vào ứng dụng
src/courses.js       Danh mục và bộ gợi ý nghề nghiệp
src/planner.js       Logic thuần: xếp môn, tín chỉ, cảnh báo, xuất dữ liệu
src/app.js           Giao diện, tương tác, modal và lưu trình duyệt
src/styles.css       Responsive và bản in
assets/              Font cục bộ, giấy phép và biểu tượng
server.mjs           Static server cục bộ, bind 127.0.0.1
```

`localStorage` dùng khóa `uet-path-k71-v1`. Dữ liệu ở từng trình duyệt/origin, không gửi lên máy chủ; đổi cổng sẽ dùng vùng lưu khác. Trình duyệt chặn lưu trữ sẽ hiện cảnh báo và vẫn cho phép xuất tệp. JSON chứa toàn bộ trạng thái để lưu trữ, nhưng phiên bản này chưa có giao diện nhập lại tệp.

## Kiểm tra

```powershell
npm run check
```

Kiểm tra cú pháp không cần thư viện. Trong quá trình phát triển, logic đã qua 3.102 phép kiểm tra (gồm 1.000 thao tác ngẫu nhiên); Chrome đã qua 40 kiểm tra luồng tương tác, lưu dữ liệu, tải tệp, bản in, giữ focus bàn phím và responsive từ 320 đến 1440 px. Không phát hiện lỗi JavaScript trong các luồng này. Không có phụ thuộc kiểm thử trong ứng dụng.
