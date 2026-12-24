/* ===== CHỌN DỰ ÁN SUPABASE =====
   Chỉ cần sửa DUY NHẤT dòng "DANG_DUNG" bên dưới:
     "cu"  = dự án Supabase cũ (dùng lâu dài)
     "tam" = dự án Supabase tạm (dùng khi dự án cũ bị khóa băng thông)
   Sửa xong lưu file, chép lên GitHub, rồi mở web bấm Ctrl+Shift+R.
   Địa chỉ và khóa "publishable" là khóa công khai, không phải mật khẩu.
   KHÔNG dán khóa service_role hay khóa bí mật vào file này. */
var DANG_DUNG = "tam";   /* "tam" = dự án tạm, "cu" = dự án cũ */

var DU_AN = {
  cu: {
    url: "https://rynjaqzammaeoscmpccv.supabase.co",
    key: "sb_publishable_DCBwuUdv2Pv4pGij-drjHA_9psd2rWL"
  },
  tam: {
    url: "https://evrrfyxiusjfjizfuykh.supabase.co",   /* ví dụ https://abcdxyz.supabase.co */
    key: "sb_publishable_Khr7KsmO92cfiTb39dKO0w_QJ4cADqF"
  }
};

window.DH_SUPABASE = DU_AN[DANG_DUNG];
