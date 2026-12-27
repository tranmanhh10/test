# Đối chiếu Warm Science với 10 ảnh tham chiếu

Bộ ảnh đính kèm gồm chín ảnh 941 × 1672 px và một ảnh 1448 × 1086 px có hai màn hình. Chúng mô tả 11 mẫu desktop. Bản cập nhật dựng các mẫu thành HTML tương tác, với bố cục tablet, mobile và 30 URL tiếng Anh và tiếng Trung giản thể.

## Thành phần chung

| Thành phần | Quan sát trên ảnh | Áp dụng |
|---|---|---|
| Nền trang | Nền kem rất sáng, thay đổi nhẹ do ánh sáng và sắc ảnh. Mẫu gần vùng trống trang chủ là RGB 251, 247, 242. | Nền kem `#FBF7F2`, mặt form/thẻ gần trắng `#FFFDFB`. |
| Tiêu đề và văn bản | H1 sans-serif đậm, khoảng chữ hẹp. H2 có tỷ lệ khoảng 0,6–0,8 so với H1 tùy trang. Nội dung mảnh và sát hơn bản trước. | Tiêu đề `#082C25`, nội dung `#101C1B`. H1 theo kích thước màn hình, H2 khoảng 26–38 px, body 16 px, có fallback riêng cho chữ Hán. Ảnh raster không cung cấp tên và trọng lượng font gốc. |
| Xanh và cam | Forest green dùng cho nút chính, icon, chân thẻ, banner. Sage cho dải tin cậy và hộp nội dung. Cam là nét vẽ tay dưới cụm từ và nút xem giá. | Forest `#104B37`, nền banner `#124734`, sage `#E8EFE6` và `#DCE9DE`, cam `#E9AD48`. Nét cam vẽ riêng, co theo tiêu đề. |
| Header | Wordmark và hình nét chó bên trái, menu ngang giữa, gạch mỗi mục đang chọn, chevron của Services/Resources, EN và 中文 trước CTA. | Bố cục tương ứng, hai menu có thể mở bằng bàn phím. Ở mobile dùng drawer, đóng khi chọn mục và trả lại focus khi thoát. |
| Hero | Chiếm toàn chiều rộng, phần nội dung khoảng 40–45% bên trái; ảnh phần phải tràn mép và chuyển mềm sang nền kem. Breadcrumb trên các trang con. | Tách ảnh từ bộ mockup, dùng ảnh theo từng trang, lớp chuyển màu trên desktop và ảnh dưới nội dung trên mobile. Chữ, breadcrumb, CTA là phần tử HTML. |
| Lưới, thẻ và icon | Lề nội dung khoảng 3–5% chiều rộng; ảnh thẻ cắt ngang; góc bo nhẹ; phân nhóm bằng nền sage, viền mảnh và icon nét. | Lưới desktop 3 cột hoặc 4 cột tùy khối, chuyển 2 hoặc 1 cột theo bề rộng. 38 mảnh ảnh và mark được tối ưu WebP từ ảnh tham chiếu, với ảnh dưới nếp gấp tải trễ. |
| CTA và footer | Banner xanh đậm, lời mời ở trái, nút sáng ở giữa-phải, ảnh chó ở mép phải. Footer trở về nền kem, các cột gọn có vạch phân cách. | Banner theo từng trang. Footer có thương hiệu, điều hướng, dịch vụ, liên hệ và trang chính sách. Dùng thông tin liên hệ đã đối chiếu. |

## Từng mẫu trang

| Ảnh | Mẫu | Đối chiếu thành phần |
|---|---|---|
| 1 | Trang chủ | Cụm tiêu đề ba dòng và nét cam ở cuối; hero ảnh người–chó; dải ba yếu tố tin cậy có đường chia; sáu thẻ ảnh theo lưới 3×2 với chân sage; bốn bước tròn; khối lý do chọn dịch vụ có ma trận 2×2 và ảnh bên phải; hai giá cạnh ảnh và nút cam; FAQ ngắn hai cột; banner và footer. |
| 2 | Services | Hero riêng ảnh Golden Retriever; sáu thẻ cao có ảnh, đối tượng, mô tả, dấu tích và thanh hành động; hướng dẫn chọn dịch vụ có ảnh bên trái và sáu lựa chọn bên phải; quy trình ba bước có icon; banner tư vấn. |
| 3 | Chi tiết dịch vụ | Puppy Foundation dùng đúng ảnh hero; bốn thẻ đối tượng, sáu ô mục tiêu, ba ô phương pháp cạnh ảnh thực hành, bốn bước đào tạo, khung giá có ảnh và danh sách, ba FAQ, ba thẻ liên quan và CTA. Năm dịch vụ còn lại dùng chung cấu trúc lõi với nội dung, ảnh và phí phù hợp từng dịch vụ. |
| 4 | About | Hero với Border Collie; ảnh minh họa cạnh giới thiệu June; bốn thẻ triết lý; ba khung trình bày nền sáng viền vàng và cột thông tin chuyên môn; bốn ô giá trị cạnh ảnh; dải biên tập nền kem đậm; CTA. Khung chuyên môn dùng dữ liệu AVS, IAABC và LLA từng được liệt kê, có ghi trạng thái xác nhận. |
| 5 | Pricing | Hero có nét cam dưới H1; hai thẻ giá đối xứng, ảnh trái và giá đậm, dải thời lượng cho buổi lẻ; bốn bước trên nền sage; bốn thẻ chọn chương trình; FAQ ba mục; CTA. |
| 6 | FAQ | Hero Golden Retriever; bảy câu theo thứ tự ảnh; câu 1, 3 và 4 mở mặc định, viền và nền đổi theo trạng thái; cột phải gồm liên hệ, phương pháp và ảnh. Các liên kết neo FAQ vẫn hoạt động. |
| 7 | Resources | Hero riêng; hai nhóm website và video dọc trang; bốn hàng mỗi nhóm với ảnh bên trái, mô tả giữa, nhãn và mở ngoài bên phải; khối lưu ý có icon. Video mở nguồn ngoài, với Facebook ghi nhãn truy cập ngoài. |
| 8 | Contact | Hero kèm hai CTA; cột trái gồm ba thẻ sage và ảnh chó, cột phải là form nền sáng có icon trong trường và nút toàn chiều rộng; ba bước tiếp theo; CTA dẫn sang FAQ. Bố cục mobile xếp thành một cột. |
| 9 | Privacy | Hero với breadcrumb; mục lục sage ở trái và nội dung bảy mục bên phải, có icon, vạch chia, ô thông tin và thẻ lựa chọn. Mục lục đổi đánh dấu khi chọn neo. Phần cuối có hộp hỏi về quyền riêng tư. |
| 10 trái | Thank You | Icon tròn, tiêu đề và hai nút căn giữa; ảnh người–chó trong dải cong; hộp liên hệ và CTA. Trạng thái xác nhận chỉ hiện khi máy chủ có kết quả nhận hợp lệ. Mở URL trực tiếp hiển thị trạng thái trung tính với cùng bố cục. |
| 10 phải | 404 | Ảnh chó và biển 404 ở trên, đáy bo cong; tiêu đề, nút về trang chủ và xem dịch vụ căn giữa; banner và footer. Phản hồi HTTP 404 ở cả hai ngôn ngữ. |

## Phân biệt thiết kế và dữ liệu

Các mockup có nhiều số điện thoại, biến thể email, tuổi học viên, dấu chứng nhận và chi tiết thời lượng không nhất quán. Bản triển khai giữ dữ liệu liên hệ và mức giá đã đối chiếu từ nguồn của dự án. Giá là mức từng được niêm yết. Hình người trong mockup có chú thích minh họa. Nội dung giới thiệu và chính sách dùng thông tin xác nhận được. Tư vấn miễn phí, giờ hoạt động, tốc độ phản hồi, chứng nhận bổ sung, trích dẫn gán tên riêng, số phút video và liên kết mạng xã hội trong ảnh cần nguồn xác thực trước khi được đưa lên như thông tin doanh nghiệp.

Bản Sites là bản xem trước riêng tư. Form hiện kiểm tra đầu vào nhưng đang tắt gửi thật. Liên kết email và điện thoại là đường liên hệ trực tiếp.

## Kiểm chứng

- So sánh trực quan 11 mẫu tiếng Anh và tiếng Trung trên Chrome ở 390, 768 và 1.280 px. Với màn hình xác nhận, bản trình duyệt kiểm tra trạng thái truy cập trực tiếp; trạng thái nhận thành công được kiểm tra bằng Worker với đầu nhận giả lập.
- Kiểm tra 374 lượt bố cục trên 32 trang và trạng thái, gồm các cỡ 320–1.920 px, khung ngang và chữ 200% ở 320 px. Đã sửa hai lỗi tràn hàng ở Privacy và chạy lại, 374/374 lượt đạt.
- Kiểm tra chuyển dịch vụ đã chọn đến form, lỗi trường bắt buộc, giữ bản nhập khi đổi ngôn ngữ, accordion FAQ, mục lục Privacy, menu Resources và đóng drawer ở mobile.
- Build thành công, sáu nhóm kiểm thử tự động đạt. Trang chủ EN cùng toàn bộ tài nguyên tham chiếu khoảng 149 KB trước nén. Con số là dung lượng tài nguyên, không phải thời gian tải thực địa.
