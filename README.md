# Điều hành khu vực

Trang xem chỉ số, giao việc và theo dõi nhân viên cho ASM và quản lý cửa hàng (KV Hoài Vũ).

## Cấu trúc thư mục

```
dieu-hanh-khu-vuc/
├── index.html        Trang chính
├── login.html        Màn hình đăng nhập
├── .nojekyll         Báo GitHub Pages phục vụ file nguyên trạng
├── README.md         File hướng dẫn này
├── css/
│   ├── style.css     Giao diện trang chính
│   └── login.css     Giao diện màn hình đăng nhập
└── js/
    ├── login.js      Xử lý màn hình đăng nhập
    ├── app.js        Toàn bộ chức năng và số liệu doanh số đã nhúng sẵn
    └── backend.js    Điểm nối tới nơi lưu dữ liệu dùng chung (đang để rỗng)
```

Mọi đường dẫn đều là đường dẫn tương đối, nên chạy được cả ở dạng
`https://<tên>.github.io/<tên-repo>/` lẫn khi mở bằng tên miền riêng.

## Đưa lên GitHub Pages

1. Vào github.com, bấm **New repository**, đặt tên (ví dụ `dieu-hanh-khu-vuc`).
2. Giải nén file zip. Trong repo mới bấm **Add file → Upload files**, kéo thả TOÀN BỘ nội dung bên trong
   thư mục (index.html, thư mục css, js, file .nojekyll, README.md) rồi **Commit changes**.
   Nếu máy ẩn file bắt đầu bằng dấu chấm, bật hiển thị file ẩn để thấy `.nojekyll`.
3. Vào **Settings → Pages**. Mục **Build and deployment**, chọn **Deploy from a branch**,
   nhánh `main`, thư mục `/ (root)`, bấm **Save**.
4. Đợi 1 đến 2 phút, địa chỉ hiện ở đầu trang Pages.

## Những phần cần cấu hình thêm

Trên Claude, trang dùng cơ sở dữ liệu và đăng nhập có sẵn của Claude. GitHub Pages chỉ lưu file tĩnh,
nên các chức năng sau KHÔNG hoạt động nếu chưa nối với một dịch vụ bên ngoài:

| Chức năng | Trạng thái trên GitHub Pages |
|---|---|
| Tổng quan, Cửa hàng, biểu đồ Doanh số ngày D-1 | Hoạt động, dùng số liệu đã nhúng trong `js/app.js` |
| Phân quyền ASM và quản lý cửa hàng | Cần đăng nhập, chưa có |
| Giao việc, hoàn thành, sửa, xóa, link công việc, thống kê hiệu suất công việc | Cần cơ sở dữ liệu, chưa có |
| Số thông báo đỏ trên tab Công việc | Phụ thuộc dữ liệu công việc |
| Tab Nhân viên (dữ liệu từ file KẾT QUẢ LÀM VIỆC NGÀY) | Cần cơ sở dữ liệu, chưa có |
| Nút "Cập nhật số liệu" (đọc file Excel) | Cần đăng nhập ASM và cơ sở dữ liệu để lưu |

Để chạy đủ, cần thay `js/backend.js` bằng bản nối tới dịch vụ lưu dữ liệu và đăng nhập. `js/app.js` đang gọi:

- `claude.use("user")` trả về `{ canEdit(): Promise<boolean> }`, cho biết người xem có phải ASM không.
- `claude.use("db")` trả về cơ sở dữ liệu có `collection(tên).onSnapshot(cb)` và
  `doc("bộ-sưu-tập/id").set / update / delete / onSnapshot`.
  Các bộ sưu tập dùng: `tasks`, `completions`, `perms`, `report` (gồm `current`, `staff-list`, `staff-YYYY-MM`).
  Quyền: ai đăng nhập cũng đọc được và ghi được `tasks`, `completions`; chỉ ASM được ghi `report`.

Nếu chỉ cần xem số liệu thì không phải làm gì thêm.

## Lưu ý về dữ liệu nội bộ

`js/app.js` có chứa số liệu doanh số của 11 cửa hàng (thực hiện, target, cùng kỳ, doanh số ngày D-1).
GitHub Pages của repo công khai ai cũng đọc được địa chỉ trang và mã nguồn. Nếu không muốn công khai số liệu này:

- dùng repo Private (GitHub Pages cho repo Private cần gói trả phí, và vẫn chỉ giới hạn người xem
  khi dùng gói Enterprise), hoặc
- không đưa số liệu vào `js/app.js`, mà lưu ở dịch vụ có đăng nhập.

Mã nguồn không chứa mật khẩu, khóa API hay thông tin đăng nhập.

## Thư viện bên ngoài

- Phông chữ Be Vietnam Pro và JetBrains Mono từ Google Fonts.
- SheetJS 0.18.5 từ cdnjs, chỉ tải khi ASM chọn file Excel.

## Màn hình đăng nhập (login.html)

Có: tên đăng nhập, mật khẩu, nút hiện/ẩn mật khẩu, ô "Ghi nhớ", "Quên mật khẩu?", nút Đăng nhập và thông báo lỗi rõ ràng
(thiếu thông tin, sai tên hoặc mật khẩu, tài khoản bị khóa, thử quá nhiều lần, mất kết nối).

- Trang không chứa tài khoản hay mật khẩu. Việc kiểm tra do máy chủ làm, qua `window.DH_AUTH` khai báo trong `js/backend.js`:
  - `DH_AUTH.signIn({username, password, remember})`: thành công thì resolve; sai thì reject `{code}` với code là
    `invalid_credentials`, `locked`, `rate_limited` hoặc `network`.
  - `DH_AUTH.resetPassword({username})`: gửi yêu cầu đặt lại mật khẩu.
- "Ghi nhớ" chỉ lưu tên đăng nhập trên máy, không lưu mật khẩu, và báo cho máy chủ giữ phiên lâu hơn.
- Chưa khai báo `DH_AUTH` thì nút Đăng nhập báo "Chưa kết nối máy chủ đăng nhập".
- Trang chính (`index.html`) hiện chưa tự chuyển sang màn hình đăng nhập. Việc chặn người chưa đăng nhập phải do máy chủ làm.
  Nếu chỉ chặn bằng JavaScript phía trình duyệt thì ai cũng bỏ qua được và đọc được số liệu trong `js/app.js`.

## Nếu trang chỉ hiện tiêu đề mà phần dưới trắng
1. Mở trang, nhấn F12, chọn tab **Console** và **Network**, tải lại (Ctrl+F5). Dòng đỏ 404 cho biết file nào chưa được tải lên (thường là thư mục `js` hoặc `css`).
2. Phải tải lên cả thư mục `css`, `js` và `index.html` ở gốc repo, không để trong một thư mục con.
3. Nếu có lỗi JavaScript, trang sẽ hiện dòng báo lỗi màu đỏ ngay trong khung nội dung, kèm tên file và số dòng.
4. Sau khi cập nhật file, đợi 1 đến 2 phút rồi tải lại bằng Ctrl+F5 để bỏ bản lưu tạm của trình duyệt.
## Chế độ xem ASM trên GitHub Pages

Khi chạy trên GitHub Pages (không có môi trường Claude và chưa kết nối backend), trang tự mở giao diện ASM để xem trước các mục điều hành. Đây chỉ là chế độ xem giao diện: đăng nhập, phân quyền thật, cập nhật Excel, dữ liệu nhân viên và dữ liệu công việc vẫn cần kết nối backend dùng chung. Nút cập nhật số liệu được ẩn khi chưa có backend để tránh thao tác không lưu được.

## Nhập công việc từ Claude (làm một lần)
File `data/claude-tasks.json` chứa 15 công việc và 24 lượt hoàn thành đã tạo trên Claude (xuất 13/12/2026).
Đăng nhập bằng tài khoản ASM, bấm **Cập nhật số liệu**, kéo xuống mục **Nhập công việc từ Claude**, bấm 2 lần (lần 2 để xác nhận).
Việc nào đã có trong hệ thống sẽ được bỏ qua nên bấm lại không bị trùng. Sau khi nhập xong có thể xóa thư mục `data`.

## Trợ lý AI (Gemini)

Nút nổi "Trợ lý AI" gọi Edge Function `ask-assistant` trên Supabase; khóa Gemini chỉ nằm trong Secrets, không có trong mã web.

1. Secret: `GEMINI_API_KEY` (tùy chọn `GEMINI_MODEL`, mặc định `gemini-2.5-flash`).
2. Mã hàm: `supabase/functions/ask-assistant/index.ts` — dán vào function `ask-assistant` (hoặc `supabase functions deploy ask-assistant`).
3. Giữ bật "Verify JWT" để chỉ người đã đăng nhập mới dùng được.
4. Trang gửi kèm số liệu trong phạm vi quyền của người hỏi (cửa hàng, nhân viên, công việc); AI chỉ trả lời từ số liệu đó.

## Quên mật khẩu và đặt mật khẩu mới

- Màn hình đăng nhập → "Quên mật khẩu?" → nhập email → hệ thống gửi thư.
- Bấm đường dẫn trong thư: trang mở màn hình "Đặt mật khẩu mới" (nhập 2 lần, tối thiểu 8 ký tự), lưu xong quay về đăng nhập.
- Cần thiết lập trên Supabase: Authentication → URL Configuration → thêm địa chỉ trang GitHub Pages (ví dụ `https://<tên>.github.io/<repo>/`) vào **Redirect URLs** (và đặt **Site URL** đúng địa chỉ đó).
- Email mặc định của Supabase có giới hạn số thư mỗi giờ; dùng SMTP riêng nếu nhiều người cùng đặt lại.
