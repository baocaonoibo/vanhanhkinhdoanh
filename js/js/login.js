/*
 * Màn hình đăng nhập. Không chứa tài khoản hay mật khẩu nào.
 * Việc kiểm tra tài khoản do máy chủ làm, qua đối tượng window.DH_AUTH (khai báo trong js/backend.js):
 *   DH_AUTH.signIn({username, password, remember})  → thành công thì resolve, sai thì reject {code, message}
 *   DH_AUTH.resetPassword({username})               → resolve khi đã gửi yêu cầu
 * Mã lỗi hiểu được: invalid_credentials, locked, network, rate_limited.
 */
(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  var KEY = "dh_login_user";
  var NEXT = "index.html";

  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {}
    return null;
  }
  function show(el, text, cls) { el.textContent = text; el.className = "msg" + (cls ? " " + cls : ""); el.hidden = false; }
  function hide(el) { el.hidden = true; el.textContent = ""; }
  function authReady() { return !!(window.DH_AUTH && typeof window.DH_AUTH.signIn === "function"); }

  var MSG = {
    invalid_credentials: "Tên đăng nhập hoặc mật khẩu không đúng. Kiểm tra lại và thử lại.",
    locked: "Tài khoản đang bị khóa. Liên hệ ASM để được mở khóa.",
    rate_limited: "Bạn đã thử quá nhiều lần. Đợi vài phút rồi thử lại.",
    network: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.",
    unconfigured: "Chưa kết nối máy chủ đăng nhập nên chưa thể đăng nhập. Liên hệ ASM để cấu hình."
  };

  var u = $("username"), p = $("password"), err = $("err"), btn = $("submit");

  var saved = ls(KEY);
  if (saved) { u.value = saved; $("remember").checked = true; p.focus(); } else { u.focus(); }

  $("pwToggle").addEventListener("click", function () {
    var showing = p.type === "text";
    p.type = showing ? "password" : "text";
    this.setAttribute("aria-pressed", String(!showing));
    var label = showing ? "Hiện mật khẩu" : "Ẩn mật khẩu";
    this.setAttribute("aria-label", label); this.title = label;
    $("eyeOn").hidden = !showing; $("eyeOff").hidden = showing;
    p.focus();
  });

  function invalid(el, on) { if (on) el.setAttribute("aria-invalid", "true"); else el.removeAttribute("aria-invalid"); }
  u.addEventListener("input", function () { invalid(u, false); hide(err); });
  p.addEventListener("input", function () { invalid(p, false); hide(err); });

  $("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = u.value.trim(), pass = p.value;
    invalid(u, false); invalid(p, false);
    if (!name) { invalid(u, true); show(err, "Nhập tên đăng nhập.", "err"); u.focus(); return; }
    if (!pass) { invalid(p, true); show(err, "Nhập mật khẩu.", "err"); p.focus(); return; }
    if (!authReady()) { show(err, MSG.unconfigured, "err"); return; }
    hide(err); btn.disabled = true; btn.textContent = "Đang đăng nhập…";
    try {
      await window.DH_AUTH.signIn({ username: name, password: pass, remember: $("remember").checked });
      if ($("remember").checked) ls(KEY, name); else ls(KEY, null);
      window.location.href = NEXT;
    } catch (ex) {
      var code = ex && ex.code;
      if (code === "invalid_credentials") { invalid(u, true); invalid(p, true); p.value = ""; p.focus(); }
      show(err, MSG[code] || (ex && ex.message) || MSG.network, "err");
      btn.disabled = false; btn.textContent = "Đăng nhập";
    }
  });

  /* Quên mật khẩu */
  var fForm = $("forgotForm"), lForm = $("loginForm"), fMsg = $("fMsg");
  $("forgotLink").addEventListener("click", function () {
    lForm.hidden = true; fForm.hidden = false; hide(fMsg); $("fUser").value = u.value.trim(); $("fUser").focus();
  });
  $("backLink").addEventListener("click", function () { fForm.hidden = true; lForm.hidden = false; u.focus(); });
  fForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = $("fUser").value.trim();
    if (!name) { show(fMsg, "Nhập tên đăng nhập để đặt lại mật khẩu.", "err"); $("fUser").focus(); return; }
    if (!window.DH_AUTH || typeof window.DH_AUTH.resetPassword !== "function") { show(fMsg, MSG.unconfigured, "err"); return; }
    $("fSubmit").disabled = true;
    try {
      await window.DH_AUTH.resetPassword({ username: name });
      show(fMsg, "Đã gửi yêu cầu đặt lại mật khẩu. Nếu tên đăng nhập tồn tại, hướng dẫn sẽ được gửi tới bạn.", "ok");
    } catch (ex) {
      show(fMsg, MSG[ex && ex.code] || (ex && ex.message) || MSG.network, "err");
    }
    $("fSubmit").disabled = false;
  });
})();
