/*
 * Kết nối window.claude.use("user") và window.claude.use("db") tới Supabase
 * dựa trên phiên đăng nhập đã xác thực trong window.AUTH_CONTEXT & window.supabaseClient.
 * Tích hợp xử lý đổi mật khẩu (PASSWORD_RECOVERY & đổi trực tiếp) + hỗ trợ ngữ cảnh Trợ lý AI.
 */
(function () {
  "use strict";

  var cachedFallbackStoreId = "";
  var __taskResultsClientPatched = false;
  var __authRecoveryBound = false;
  var __recoveryPromptOpen = false;
  var collectionListeners = {};

  function patchTaskResultsFallback(sb) {
    if (!sb || __taskResultsClientPatched || typeof sb.from !== "function") return;
    __taskResultsClientPatched = true;
    var origFrom = sb.from.bind(sb);
    sb.from = function (table) {
      var builder = origFrom(table);
      if (String(table || "").toLowerCase() !== "task_results") {
        return builder;
      }
      var origInsert = builder.insert ? builder.insert.bind(builder) : null;
      var origUpsert = builder.upsert ? builder.upsert.bind(builder) : null;

      function runLogInsert(rows) {
        return (async function () {
          try {
            var arr = Array.isArray(rows) ? rows : [rows];
            for (var i = 0; i < arr.length; i++) {
              var item = arr[i] || {};
              var docKey = String(item.id || item.key || ("tr_" + Date.now() + "_" + i));
              await writeTaskLogFallback(
                origFrom("activity_logs"),
                "completions/" + docKey,
                Object.assign({ _fromTaskResults: true }, item)
              );
            }
            await notifyCollection("completions");
            return { data: arr, error: null };
          } catch (e) {
            return { data: null, error: e };
          }
        })();
      }

      if (origInsert) {
        builder.insert = function (rows) {
          return runLogInsert(rows);
        };
      }
      if (origUpsert) {
        builder.upsert = function (rows) {
          return runLogInsert(rows);
        };
      }
      return builder;
    };
  }

  function getClient() {
    var c = window.supabaseClient || null;
    if (c) {
      patchTaskResultsFallback(c);
      bindPasswordRecoveryListener(c);
    }
    return c;
  }

  function getAuth() {
    return window.AUTH_CONTEXT || { session: null, profile: null };
  }

  function isAsm() {
    var p = getAuth().profile;
    return !!(p && String(p.role || "").toUpperCase() === "ASM");
  }

  function getAssignedStoreCode() {
    var p = getAuth().profile;
    if (!p) return "";
    if (p.stores && p.stores.store_code) return String(p.stores.store_code).trim();
    if (p.store_code) return String(p.store_code).trim();
    if (p.store_id) return String(p.store_id).trim();
    return "";
  }

  // Hàm đổi mật khẩu trực tiếp cho tài khoản đang đăng nhập (hoặc sau khi bấm link recovery)
  async function updateCurrentUserPassword(newPassword) {
    var sb = getClient();
    if (!sb || !sb.auth || typeof sb.auth.updateUser !== "function") {
      return { ok: false, error: "Chưa khởi tạo kết nối Supabase Auth." };
    }
    var pwd = String(newPassword || "");
    if (pwd.length < 6) {
      return { ok: false, error: "Mật khẩu mới phải có ít nhất 6 ký tự." };
    }
    try {
      var res = await sb.auth.updateUser({ password: pwd });
      if (res.error) {
        return { ok: false, error: res.error.message || "Không thể cập nhật mật khẩu." };
      }
      if (window.AUTH_CONTEXT && res.data && res.data.user) {
        if (window.AUTH_CONTEXT.session) {
          window.AUTH_CONTEXT.session.user = res.data.user;
        }
      }
      return { ok: true, user: res.data ? res.data.user : null };
    } catch (e) {
      return { ok: false, error: String((e && e.message) || e) };
    }
  }

  // Mở modal nhập mật khẩu mới đẹp mắt (fallback sang prompt nếu DOM chưa sẵn sàng)
  function openResetPasswordModal() {
    if (__recoveryPromptOpen) return;
    __recoveryPromptOpen = true;

    function finish(val) {
      __recoveryPromptOpen = false;
      if (val === null || val === undefined) return;
      var trimmed = String(val).trim();
      if (!trimmed) return;
      updateCurrentUserPassword(trimmed).then(function (r) {
        if (r.ok) {
          alert("Đổi mật khẩu thành công! Từ lần sau bạn có thể đăng nhập bằng mật khẩu mới.");
        } else {
          alert("Lỗi đổi mật khẩu: " + r.error);
        }
      });
    }

    if (!document.body) {
      finish(window.prompt("Nhập mật khẩu mới (tối thiểu 6 ký tự):"));
      return;
    }

    var existing = document.getElementById("__sb_recovery_modal");
    if (existing) existing.remove();

    var backdrop = document.createElement("div");
    backdrop.id = "__sb_recovery_modal";
    backdrop.style.cssText =
      "position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;";

    var box = document.createElement("div");
    box.style.cssText =
      "background:#fff;color:#0f172a;width:100%;max-width:380px;border-radius:12px;padding:20px;box-shadow:0 20px 40px rgba(0,0,0,0.25);font-family:system-ui,-apple-system,sans-serif;";

    box.innerHTML =
      '<h3 style="margin:0 0 6px;font-size:17px;font-weight:700;">Đặt mật khẩu mới</h3>' +
      '<p style="margin:0 0 14px;font-size:13px;color:#475569;">Nhập mật khẩu mới (tối thiểu 6 ký tự) cho tài khoản của bạn.</p>' +
      '<input id="__sb_new_pwd" type="password" placeholder="Mật khẩu mới..." style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;margin-bottom:10px;" />' +
      '<input id="__sb_confirm_pwd" type="password" placeholder="Nhập lại mật khẩu mới..." style="width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;margin-bottom:10px;" />' +
      '<div id="__sb_pwd_err" style="color:#dc2626;font-size:12px;min-height:16px;margin-bottom:10px;"></div>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
      '<button id="__sb_pwd_cancel" type="button" style="padding:8px 14px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;border-radius:8px;cursor:pointer;font-size:13px;">Đóng</button>' +
      '<button id="__sb_pwd_save" type="button" style="padding:8px 16px;border:none;background:#0f172a;color:#fff;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600;">Lưu mật khẩu</button>' +
      "</div>";

    backdrop.appendChild(box);
    document.body.appendChild(backdrop);

    var inp1 = document.getElementById("__sb_new_pwd");
    var inp2 = document.getElementById("__sb_confirm_pwd");
    var errEl = document.getElementById("__sb_pwd_err");
    var btnCancel = document.getElementById("__sb_pwd_cancel");
    var btnSave = document.getElementById("__sb_pwd_save");

    setTimeout(function () {
      if (inp1) inp1.focus();
    }, 30);

    function closeModal(resultVal) {
      backdrop.remove();
      finish(resultVal);
    }

    btnCancel.addEventListener("click", function () {
      closeModal(null);
    });

    btnSave.addEventListener("click", function () {
      var v1 = (inp1 && inp1.value) || "";
      var v2 = (inp2 && inp2.value) || "";
      if (v1.trim().length < 6) {
        errEl.textContent = "Mật khẩu phải có ít nhất 6 ký tự.";
        return;
      }
      if (v1 !== v2) {
        errEl.textContent = "Hai lần nhập mật khẩu chưa khớp.";
        return;
      }
      closeModal(v1.trim());
    });
  }

  // Lắng nghe sự kiện PASSWORD_RECOVERY khi người dùng bấm link khôi phục từ email
  function bindPasswordRecoveryListener(sb) {
    if (!sb || __authRecoveryBound || !sb.auth || typeof sb.auth.onAuthStateChange !== "function") {
      return;
    }
    __authRecoveryBound = true;

    // Kiểm tra nhanh nếu URL chứa tham số recovery
    var hashOrSearch = String(window.location.href || "");
    var isRecoveryUrl = /type=recovery/i.test(hashOrSearch);

    sb.auth.onAuthStateChange(function (event, session) {
      if (event === "PASSWORD_RECOVERY" || (isRecoveryUrl && session)) {
        isRecoveryUrl = false;
        setTimeout(function () {
          openResetPasswordModal();
        }, 120);
      }
    });
  }

  async function resolveStoreIdForLog() {
    var p = getAuth().profile;
    if (p && p.store_id) return p.store_id;
    if (cachedFallbackStoreId) return cachedFallbackStoreId;
    var sb = getClient();
    if (!sb) return null;
    try {
      var r = await sb.from("stores").select("id").limit(1);
      if (!r.error && r.data && r.data.length && r.data[0].id) {
        cachedFallbackStoreId = r.data[0].id;
        return cachedFallbackStoreId;
      }
    } catch (e) {}
    return null;
  }

  function isUuid(v) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      String(v || "").trim()
    );
  }

  function randomUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function normalizeDueDateIso(rawDue) {
    if (!rawDue) return null;
    var s = String(rawDue).trim();
    if (!s) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      return s + "T00:00:00.000Z";
    }
    var d = new Date(s);
    if (!isNaN(d.getTime())) {
      return d.toISOString();
    }
    return null;
  }

  function parseDetails(raw) {
    if (!raw) return null;
    var cur = raw;
    for (var i = 0; i < 2; i++) {
      if (typeof cur === "string") {
        try {
          cur = JSON.parse(cur);
        } catch (e) {
          return null;
        }
      }
    }
    return cur && typeof cur === "object" ? cur : null;
  }

  function parseTaskMeta(rawDesc) {
    if (!rawDesc) return {};
    if (typeof rawDesc === "object") return rawDesc;
    try {
      var parsed = JSON.parse(rawDesc);
      if (parsed && typeof parsed === "object") return parsed;
    } catch (e) {}
    return { note: String(rawDesc) };
  }

  function normalizeTaskData(rawObj, fallbackId, createdAtVal) {
    var obj = rawObj || {};
    var docId = obj.id || obj.uiId || fallbackId || randomUuid();
    var dailyVal = obj.daily !== undefined ? !!obj.daily : false;
    var weekdayVal = obj.weekday !== undefined ? Number(obj.weekday) : 0;
    var monthdayVal = obj.monthday !== undefined ? Number(obj.monthday) : 0;
    var isPeriodic = !!(dailyVal || weekdayVal || monthdayVal);
    var kindVal = obj.kind || (isPeriodic ? "dinh-ki" : "phat-sinh");
    var storeVal = obj.store || obj.storeCode || "all";
    var dueVal = obj.due || obj.due_date || "";

    return {
      id: docId,
      kind: kindVal,
      type: kindVal,
      category: kindVal,
      title: obj.title || obj.name || "",
      name: obj.title || obj.name || "",
      note: obj.note !== undefined ? obj.note : obj.description || "",
      description: obj.note !== undefined ? obj.note : obj.description || "",
      store: storeVal,
      storeCode: storeVal,
      stores: storeVal === "all" ? [] : [storeVal],
      due: dueVal,
      dueDate: dueVal,
      dueTime: obj.dueTime || "",
      priority: obj.priority || "tb",
      daily: dailyVal,
      weekday: weekdayVal,
      monthday: monthdayVal,
      weekdays: Array.isArray(obj.weekdays) ? obj.weekdays : [],
      monthdays: Array.isArray(obj.monthdays) ? obj.monthdays : [],
      repeat: kindVal === "dinh-ki" ? (dailyVal ? "daily" : monthdayVal ? "monthly" : "weekly") : "none",
      link: obj.link || "",
      status: obj.status || "moi",
      active: obj.active !== undefined ? !!obj.active : true,
      createdAt: obj.createdAt || createdAtVal || Date.now()
    };
  }

  function mapTaskRowToDoc(row) {
    var meta = parseTaskMeta(row.description);
    var docId = meta.uiId || row.id;
    var kindVal = meta.kind || (row.daily || row.weekday || row.monthday ? "dinh-ki" : "phat-sinh");
    var storeVal = meta.storeCode || row.store || "all";
    var dueVal = meta.due || row.due_date || "";
    var dailyVal = meta.daily !== undefined ? !!meta.daily : !!row.daily;
    var weekdayVal = meta.weekday !== undefined ? Number(meta.weekday) : Number(row.weekday || 0);
    var monthdayVal = meta.monthday !== undefined ? Number(meta.monthday) : Number(row.monthday || 0);
    var noteVal =
      meta.note !== undefined
        ? meta.note
        : typeof row.description === "string" && !row.description.startsWith("{")
          ? row.description
          : "";

    return {
      id: docId,
      data: function () {
        return {
          id: docId,
          kind: kindVal,
          type: kindVal,
          category: kindVal,
          title: row.title || "",
          name: row.title || "",
          note: noteVal,
          description: noteVal,
          store: storeVal,
          storeCode: storeVal,
          stores: storeVal === "all" ? [] : [storeVal],
          due: dueVal,
          dueDate: dueVal,
          dueTime: meta.dueTime || "",
          priority: meta.priority || "tb",
          daily: dailyVal,
          weekday: weekdayVal,
          monthday: monthdayVal,
          weekdays: Array.isArray(meta.weekdays) ? meta.weekdays : [],
          monthdays: Array.isArray(meta.monthdays) ? meta.monthdays : [],
          repeat: kindVal === "dinh-ki" ? (dailyVal ? "daily" : monthdayVal ? "monthly" : "weekly") : "none",
          link: meta.link || "",
          status: row.status || "moi",
          active: true,
          createdAt: row.created_at || meta.createdAt || Date.now()
        };
      }
    };
  }

  async function writeTaskLogFallback(sb, fullPath, data) {
    var sidLog = await resolveStoreIdForLog();
    var uidVal = (getAuth().session && getAuth().session.user && getAuth().session.user.id) || null;
    var detailsVal = Object.assign({ _deleted: false }, data || {});
    var baseRow = {
      user_id: uidVal,
      action_type: fullPath,
      details: detailsVal
    };
    if (sidLog) baseRow.store_id = sidLog;
    var rl = await sb.from("activity_logs").insert(baseRow);
    if (rl.error) {
      var retryRow = {
        user_id: uidVal,
        action_type: fullPath,
        details: detailsVal
      };
      var rl2 = await sb.from("activity_logs").insert(retryRow);
      if (rl2.error) throw rl2.error;
    }
  }

  async function fetchCollectionDocs(col) {
    var sb = getClient();
    if (!sb) return { docs: [], error: null };

    if (col === "tasks") {
      var mergedById = {};
      var r = await sb.from("tasks").select("*");
      if (!r.error && Array.isArray(r.data)) {
        r.data.forEach(function (row) {
          var docObj = mapTaskRowToDoc(row);
          mergedById[docObj.id] = docObj;
        });
      }
      var rLog = await sb
        .from("activity_logs")
        .select("action_type, details, created_at")
        .like("action_type", "tasks/%")
        .order("created_at", { ascending: true });
      if (!rLog.error && Array.isArray(rLog.data)) {
        rLog.data.forEach(function (lrow) {
          var p = parseDetails(lrow.details);
          if (!p) return;
          var tid = p.id || String(lrow.action_type || "").slice("tasks/".length);
          if (!tid) return;
          if (p._deleted) {
            delete mergedById[tid];
            return;
          }
          if (p.title) {
            var norm = normalizeTaskData(p, tid, lrow.created_at);
            mergedById[norm.id] = {
              id: norm.id,
              data: function () {
                return norm;
              }
            };
          }
        });
      }
      return {
        docs: Object.keys(mergedById).map(function (k) {
          return mergedById[k];
        }),
        error: r.error || null
      };
    }

    if (col === "completions") {
      var mergedComp = {};
      var rCompLog = await sb
        .from("activity_logs")
        .select("id, action_type, details, created_at")
        .like("action_type", "completions/%")
        .order("created_at", { ascending: true });
      if (!rCompLog.error && Array.isArray(rCompLog.data)) {
        rCompLog.data.forEach(function (lrow) {
          var p = parseDetails(lrow.details);
          if (!p) return;
          var cidLog = p.id || String(lrow.action_type || "").slice("completions/".length) || String(lrow.id);
          if (p._deleted) {
            delete mergedComp[cidLog];
            return;
          }
          var payloadLog = Object.assign({}, p, {
            taskId: p.uiTaskId || p.taskId || "",
            store: p.storeCode || p.store || "",
            key: p.key || "x",
            at: p.at || lrow.created_at || 1
          });
          mergedComp[cidLog] = {
            id: cidLog,
            data: function () {
              return payloadLog;
            }
          };
        });
      }
      return {
        docs: Object.keys(mergedComp).map(function (k) {
          return mergedComp[k];
        }),
        error: null
      };
    }

    if (col === "report") {
      var rl = await sb
        .from("activity_logs")
        .select("action_type, details, created_at")
        .like("action_type", "report/%")
        .order("created_at", { ascending: true });
      if (rl.error || !rl.data) return { docs: [], error: rl.error || null };
      var latestByPath = {};
      rl.data.forEach(function (row) {
        var act = String(row.action_type || "");
        if (!act.startsWith("report/")) return;
        var docId = act.slice("report/".length);
        var parsed = parseDetails(row.details);
        if (parsed) {
          latestByPath[docId] = parsed;
        }
      });
      var rdocs = Object.keys(latestByPath).map(function (docId) {
        var payload = latestByPath[docId];
        return {
          id: docId,
          data: function () {
            return payload;
          }
        };
      });
      return { docs: rdocs, error: null };
    }

    if (col === "perms") {
      var rp = await sb.from("profiles").select("id, full_name, role, store_id, stores(store_code)");
      if (rp.error) return { docs: [], error: rp.error };
      var pdocs = (rp.data || [])
        .filter(function (p) {
          return String(p.role || "").toUpperCase() !== "ASM";
        })
        .map(function (p) {
          var sc = (p.stores && p.stores.store_code) || p.store_id || "";
          return {
            id: p.id,
            data: function () {
              return {
                uid: p.id,
                stores: sc ? [String(sc)] : [],
                tabs: ["tong-quan", "cua-hang", "nhan-vien", "cong-viec"],
                complete: true,
                note: p.full_name || ""
              };
            }
          };
        });
      return { docs: pdocs, error: null };
    }

    return { docs: [], error: null };
  }

  async function notifyCollection(col) {
    var list = collectionListeners[col];
    if (!list || !list.length) return;
    try {
      var snap = await fetchCollectionDocs(col);
      if (!snap.docs.length && snap.error) {
        list.forEach(function (entry) {
          if (entry.errCb) entry.errCb(snap.error);
          else entry.cb({ docs: [] });
        });
        return;
      }
      list.forEach(function (entry) {
        try {
          entry.cb({ docs: snap.docs });
        } catch (e) {}
      });
    } catch (e) {
      list.forEach(function (entry) {
        if (entry.errCb) entry.errCb(e);
      });
    }
  }

  function createUserNs() {
    return {
      id: async function () {
        var auth = getAuth();
        return (
          (auth.profile && auth.profile.id) ||
          (auth.session && auth.session.user && auth.session.user.id) ||
          ""
        );
      },
      canEdit: async function () {
        return isAsm();
      },
      role: function () {
        var p = getAuth().profile;
        return p && p.role ? String(p.role).toUpperCase() : "QLCH";
      },
      assignedStore: function () {
        return getAssignedStoreCode();
      },
      changePassword: async function (newPassword) {
        return updateCurrentUserPassword(newPassword);
      },
      openPasswordModal: function () {
        openResetPasswordModal();
      },
      profiles: async function (ids) {
        var sb = getClient();
        if (!sb || !isAsm() || !Array.isArray(ids) || !ids.length) return {};
        var res = await sb.from("profiles").select("id, full_name, email, role, store_id").in("id", ids);
        if (res.error || !res.data) return {};
        var map = {};
        res.data.forEach(function (r) {
          map[r.id] = {
            name: r.full_name || r.email || r.id,
            role: r.role || "",
            store_id: r.store_id || ""
          };
        });
        return map;
      },
      search: async function (q) {
        var sb = getClient();
        if (!sb || !isAsm()) return [];
        var query = sb.from("profiles").select("id, full_name, email, role");
        var term = String(q || "").trim();
        if (term) {
          query = query.or("full_name.ilike.%" + term + "%,email.ilike.%" + term + "%");
        }
        var res = await query.limit(12);
        if (res.error || !res.data) return [];
        return res.data.map(function (r) {
          return {
            id: r.id,
            name: (r.full_name || r.email || r.id) + (r.role ? " (" + r.role + ")" : "")
          };
        });
      }
    };
  }

  function createDocRef(col, docId) {
    var fullPath = col + "/" + docId;
    return {
      path: fullPath,
      set: async function (data) {
        var sb = getClient();
        if (!sb) throw new Error("Chưa kết nối Supabase");
        if (col === "perms") {
          var payload = Object.assign({ id: docId }, data);
          var r = await sb.from("profiles").upsert(payload, { onConflict: "id" });
          if (r.error) throw r.error;
          await notifyCollection("perms");
          return;
        }
        if (col === "tasks") {
          var sidTask = await resolveStoreIdForLog();
          var uidTask = (getAuth().session && getAuth().session.user && getAuth().session.user.id) || null;
          var rawId = data.id || docId;
          var taskIdVal = isUuid(rawId) ? rawId : randomUuid();
          var dueIso = normalizeDueDateIso(data.due);
          var metaDesc = JSON.stringify({
            kind: data.kind || "phat-sinh",
            storeCode: data.store || "all",
            due: data.due || "",
            dueTime: data.dueTime || "",
            priority: data.priority || "tb",
            daily: !!data.daily,
            weekday: data.weekday || 0,
            monthday: data.monthday || 0,
            weekdays: Array.isArray(data.weekdays) ? data.weekdays : [],
            monthdays: Array.isArray(data.monthdays) ? data.monthdays : [],
            link: data.link || "",
            note: data.note || "",
            uiId: rawId
          });

          var tRow = {
            id: taskIdVal,
            title: String(data.title || "").trim() || "Công việc mới",
            description: metaDesc,
            assigned_by: uidTask,
            due_date: dueIso
          };
          if (sidTask && isUuid(sidTask)) {
            tRow.store_id = sidTask;
          }

          var rt = await sb.from("tasks").upsert(tRow, { onConflict: "id" });
          if (rt.error) {
            var minimalRow = {
              id: taskIdVal,
              title: tRow.title,
              description: metaDesc,
              due_date: dueIso
            };
            var rt2 = await sb.from("tasks").upsert(minimalRow, { onConflict: "id" });
            if (rt2.error) {
              await writeTaskLogFallback(
                sb,
                fullPath,
                Object.assign({}, data, { id: rawId, _dbId: taskIdVal })
              );
              await notifyCollection("tasks");
              return;
            }
          }

          try {
            await writeTaskLogFallback(
              sb,
              fullPath,
              Object.assign({}, data, { id: rawId, _dbId: taskIdVal })
            );
          } catch (e) {}
          await notifyCollection("tasks");
          return;
        }
        if (col === "completions") {
          var rawTaskId = data.taskId || data.id || "";
          var metaPayload = Object.assign({}, data || {}, {
            id: docId,
            uiTaskId: rawTaskId,
            key: data.key || "x",
            storeCode: data.store || data.storeCode || "",
            at: data.at || new Date().toISOString()
          });
          await writeTaskLogFallback(sb, fullPath, metaPayload);
          await notifyCollection("completions");
          return;
        }
        var sidLog = await resolveStoreIdForLog();
        var detailsVal = data && typeof data === "object" ? data : { value: data };
        var uidVal = (getAuth().session && getAuth().session.user && getAuth().session.user.id) || null;
        var baseRow = {
          user_id: uidVal,
          action_type: fullPath,
          details: detailsVal
        };
        if (sidLog) baseRow.store_id = sidLog;
        var rl = await sb.from("activity_logs").insert(baseRow);
        if (rl.error) {
          var retryRow = {
            user_id: uidVal,
            action_type: fullPath,
            details: detailsVal
          };
          var rl2 = await sb.from("activity_logs").insert(retryRow);
          if (rl2.error) throw rl2.error;
        }
        if (col === "report") {
          await notifyCollection("report");
        }
      },
      update: async function (data) {
        if (col === "tasks") {
          try {
            var cur = await fetchCollectionDocs("tasks");
            var found = (cur.docs || []).filter(function (d) {
              return d.id === docId;
            })[0];
            if (found) {
              var old = found.data();
              data = Object.assign({}, old, data || {});
              if (old.kind && !(arguments[0] && arguments[0].kind)) data.kind = old.kind;
            }
          } catch (e) {}
        }
        return this.set(data);
      },
      delete: async function () {
        var sb = getClient();
        if (!sb) throw new Error("Chưa kết nối Supabase");
        if (col === "tasks") {
          try {
            if (isUuid(docId)) {
              await sb.from("tasks").delete().eq("id", docId);
            }
          } catch (e) {}
          try {
            await writeTaskLogFallback(sb, fullPath, { _deleted: true, id: docId });
          } catch (e2) {}
          await notifyCollection("tasks");
        }
      },
      onSnapshot: function (cb) {
        var sb = getClient();
        if (!sb) return function () {};
        (async function () {
          try {
            if (col === "report") {
              var res = await sb
                .from("activity_logs")
                .select("details, created_at")
                .eq("action_type", fullPath)
                .order("created_at", { ascending: false })
                .limit(1);
              if (!res.error && res.data && res.data.length) {
                var parsed = parseDetails(res.data[0].details);
                if (parsed) {
                  cb({
                    exists: true,
                    data: function () {
                      return parsed;
                    }
                  });
                  return;
                }
              }
            }
          } catch (e) {}
          cb({
            exists: false,
            data: function () {
              return null;
            }
          });
        })();
        return function () {};
      }
    };
  }

  function createColRef(col) {
    return {
      doc: function (docId) {
        return createDocRef(col, docId);
      },
      onSnapshot: function (cb, errCb) {
        var sb = getClient();
        if (!sb) {
          cb({ docs: [] });
          return function () {};
        }
        if (!collectionListeners[col]) collectionListeners[col] = [];
        var entry = { cb: cb, errCb: errCb };
        collectionListeners[col].push(entry);
        notifyCollection(col);

        return function () {
          var arr = collectionListeners[col];
          if (!arr) return;
          var idx = arr.indexOf(entry);
          if (idx !== -1) arr.splice(idx, 1);
        };
      }
    };
  }

  var dbAdapter = {
    doc: function (path) {
      var parts = String(path || "").split("/");
      return createDocRef(parts[0], parts.slice(1).join("/"));
    },
    collection: function (col) {
      return createColRef(col);
    }
  };

  // Helper rút gọn ngữ cảnh cho Trợ lý AI (tránh gửi chuỗi thô quá dài gây ngộp model)
  async function buildAssistantContext(rawUiContext) {
    var auth = getAuth();
    var role = isAsm() ? "ASM" : "QLCH";
    var assignedStore = getAssignedStoreCode();

    var tasksSnap = await fetchCollectionDocs("tasks").catch(function () {
      return { docs: [] };
    });
    var compSnap = await fetchCollectionDocs("completions").catch(function () {
      return { docs: [] };
    });

    var tasks = (tasksSnap.docs || []).map(function (d) {
      var item = d.data() || {};
      return {
        id: item.id,
        title: item.title,
        kind: item.kind,
        store: item.store,
        due: item.due,
        status: item.status
      };
    });

    var completions = (compSnap.docs || []).slice(-80).map(function (d) {
      var item = d.data() || {};
      return {
        taskId: item.taskId,
        store: item.store,
        at: item.at,
        by: item.by || item.employee || item.user || ""
      };
    });

    var compactUi =
      typeof rawUiContext === "string"
        ? rawUiContext.slice(0, 12000)
        : rawUiContext
          ? JSON.stringify(rawUiContext).slice(0, 12000)
          : "";

    return {
      role: role,
      assignedStore: assignedStore,
      userId:
        (auth.profile && auth.profile.id) ||
        (auth.session && auth.session.user && auth.session.user.id) ||
        "",
      tasksCount: tasks.length,
      tasks: tasks.slice(0, 60),
      completionsCount: completions.length,
      completions: completions,
      uiContextExcerpt: compactUi
    };
  }

  window.claudeAuth = {
    changePassword: updateCurrentUserPassword,
    openResetPasswordModal: openResetPasswordModal
  };

  window.claudeAssistant = {
    buildContext: buildAssistantContext
  };

  window.claude = {
    use: async function (ns) {
      getClient();
      if (!getClient() || !getAuth().session) return null;
      if (ns === "user") return createUserNs();
      if (ns === "db") return dbAdapter;
      return null;
    }
  };

  // Tự động gắn listener ngay khi load script nếu supabaseClient đã có sẵn
  if (window.supabaseClient) {
    getClient();
  }
})();