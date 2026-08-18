# Việt Phát Store — Ứng dụng Quản lý Bán hàng

Ứng dụng web quản lý bán hàng tiếng Việt: theo dõi **kho hàng**, **bán hàng tại quầy**, **đơn hàng**, và **công nợ khách hàng** cho chuỗi cửa hàng nhiều chi nhánh. Toàn bộ menu, dữ liệu mẫu và giao diện đều bằng tiếng Việt, thiết kế theo phong cách ứng dụng quản lý bán hàng chuyên nghiệp (dashboard, biểu đồ, badge trạng thái, bottom-nav trên di động / sidebar trên desktop).

## Đặc điểm kỹ thuật

- **Không cần build, không phụ thuộc gói ngoài**: HTML/CSS/JavaScript thuần (ES Modules), chạy thẳng trên trình duyệt.
- **Responsive**: bottom-nav + giao diện dạng app trên di động, sidebar + dashboard trên desktop.
- **PWA**: có `manifest.json`, có thể "Thêm vào màn hình chính".
- **Lưu trữ**: dữ liệu lưu trong `localStorage` của trình duyệt (`banhang_app_v2`), có sẵn bộ dữ liệu mẫu (4 cửa hàng, 24 sản phẩm, 11 khách hàng, ~96 đơn hàng, lịch sử kho & công nợ) được sinh tự động ở lần chạy đầu tiên.

## Các module chính

| Module | Mô tả |
|---|---|
| **Tổng quan** | Dashboard: doanh thu, đơn hàng, biểu đồ doanh thu theo kỳ, tình trạng đơn hàng, doanh thu theo cửa hàng, cảnh báo sắp hết hàng |
| **Sản phẩm** | Danh sách, tìm kiếm, lọc theo danh mục, thêm/sửa/xóa sản phẩm, giá vốn/giá bán, tồn kho tối thiểu |
| **Kho hàng** | Tồn kho theo từng cửa hàng, Nhập kho / Xuất kho / Chuyển kho giữa các chi nhánh, lịch sử giao dịch kho |
| **Bán hàng** | Màn hình bán hàng (POS): chọn khách hàng, thêm sản phẩm vào giỏ, giảm giá, thanh toán tiền mặt / ghi nợ / một phần |
| **Đơn hàng** | Danh sách đơn hàng theo trạng thái (Mới, Xác nhận, Đóng gói, Đang chuyển, Hoàn thành, Đã hủy), chi tiết đơn, cập nhật trạng thái, hủy đơn (tự hoàn kho & xóa công nợ liên quan) |
| **Khách hàng & Công nợ** | Hồ sơ khách hàng, hạn mức nợ, ghi nợ / thu nợ, lịch sử công nợ và đơn hàng theo từng khách |
| **Báo cáo** | Doanh thu & lợi nhuận theo cửa hàng (biểu đồ tròn), sản phẩm bán chạy, khách hàng mua nhiều nhất, phân bổ đơn hàng theo trạng thái |
| **Cửa hàng** | Danh sách chi nhánh, doanh thu theo cửa hàng, thêm chi nhánh mới |
| **Cài đặt** | Quản lý danh mục sản phẩm, tạo lại dữ liệu mẫu |

## Chạy ứng dụng cục bộ

Không cần cài đặt gói nào — chỉ cần Node.js (dùng máy chủ tĩnh có sẵn) hoặc bất kỳ máy chủ tĩnh nào khác:

```bash
node server.js 8080
# hoặc: npm start
```

Sau đó mở `http://localhost:8080` trong trình duyệt.

Có thể triển khai (deploy) thư mục này lên bất kỳ dịch vụ static hosting nào (GitHub Pages, Netlify, Vercel static, Nginx...) vì không có bước build.

## Đưa lên mạng ngay từ máy của bạn (Cloudflare Tunnel)

Nếu muốn dùng chính máy tính của bạn làm "hosting" để người khác truy cập được qua Internet, không cần thuê server, không cần mở cổng router:

1. **Cài `cloudflared`** (chỉ cần làm 1 lần):
   - macOS: `brew install cloudflare/cloudflare/cloudflared`
   - Windows: `winget install --id Cloudflare.cloudflared`
   - Linux: xem hướng dẫn theo bản phân phối tại https://pkg.cloudflare.com/

2. **Chạy script có sẵn trong repo** (vừa tự khởi động server, vừa mở tunnel):
   - macOS/Linux: `./scripts/start-online.sh 8080`
   - Windows (PowerShell): `.\scripts\start-online.ps1 -Port 8080`

3. Script sẽ in ra một đường link dạng `https://xxxx-xxxx.trycloudflare.com` — gửi link này cho bất kỳ ai, họ mở lên là dùng được app, có sẵn HTTPS, không cần cấu hình thêm gì trên router.

   > Đây là "quick tunnel" miễn phí, không cần tài khoản Cloudflare — chỉ hoạt động khi máy bạn đang bật và cửa sổ lệnh này còn chạy. Đóng cửa sổ = tắt link. Nếu muốn có **đường link cố định + gắn tên miền riêng**, cần thêm bước đăng nhập Cloudflare và tạo "named tunnel" — báo tôi nếu bạn có tên miền và muốn làm bước này.

## Cấu trúc thư mục

```
index.html            Trang gốc
manifest.json          Khai báo PWA
css/styles.css         Toàn bộ design system & giao diện
js/state.js             Lớp dữ liệu & nghiệp vụ trung tâm (localStorage), sinh dữ liệu mẫu
js/app.js               Router (hash-based) & khởi tạo ứng dụng
js/icons.js              Bộ icon SVG inline
js/utils.js              Định dạng tiền tệ, ngày tháng, id, màu sắc...
js/components/           Thành phần dùng chung: shell (header/nav), modal, toast, biểu đồ, UI
js/views/                Từng màn hình: dashboard, products, inventory, sales, orders, orderDetail,
                          customers, customerDetail, reports, stores, settings
scripts/                 Script tự động chạy server + Cloudflare Tunnel để đưa app lên mạng
```

## Ghi chú

Đây là phiên bản dùng dữ liệu cục bộ (không có backend/API thật) — phù hợp để dùng thử, demo giao diện và luồng nghiệp vụ. Khi cần nhiều người dùng cùng thao tác / đồng bộ dữ liệu thật, có thể thay lớp `js/state.js` bằng các lời gọi API tới backend mà không cần đổi giao diện.
