/*
 * Điểm nối với nơi lưu dữ liệu dùng chung (đăng nhập, công việc, số liệu cập nhật).
 *
 * Trên Claude, trang tự được cấp đối tượng window.claude. Khi chạy trên GitHub Pages
 * không có đối tượng này, nên file này chỉ khai báo một bản "rỗng": không có đăng nhập,
 * không có cơ sở dữ liệu. Không có dữ liệu giả nào được tạo ra.
 *
 * Kết quả khi chạy rỗng:
 *  - Tổng quan, Cửa hàng: hiển thị số liệu doanh số đã có sẵn trong js/app.js.
 *  - Công việc: hiện "Cần đăng nhập để xem và cập nhật công việc."
 *  - Nhân viên: hiện "Chưa có số liệu nhân viên."
 *  - Nút "Cập nhật số liệu" và các nút giao việc, sửa, xóa không hiện.
 *
 * Đăng nhập: login.html gọi window.DH_AUTH (xem js/login.js). Chưa khai báo thì màn hình đăng nhập
 * báo "Chưa kết nối máy chủ đăng nhập". Mật khẩu luôn do máy chủ kiểm tra, không viết vào mã nguồn.
 *
 * Muốn các tính năng trên chạy được, thay file này bằng bản nối tới dịch vụ của anh
 * (ví dụ Firebase, Supabase) theo đúng giao diện app.js đang gọi, xem README.md.
 */
(function () {
  if (window.claude) return;
  window.claude = {
    use: async function () { return null; }
  };
})();
