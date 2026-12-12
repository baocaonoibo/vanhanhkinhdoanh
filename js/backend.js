/*
 * Kết nối window.claude.use("user") và window.claude.use("db") tới Supabase
 * dựa trên phiên đăng nhập đã xác thực trong window.AUTH_CONTEXT & window.supabaseClient.
 */
(function () {
  "use strict";

  var cachedFallbackStoreId = "";

  function getClient() {
    return window.supabaseClient || null;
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
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(String(v || "").trim());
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

  function parseDetails(raw) {
    if (!raw) return null;
    if (typeof raw === "object") return raw;
    if (typeof raw === "string") {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      } catch (e) {}
    }
    return null;
  }

  function createUserNs() {
    return {
      id: async function () {
        var auth = getAuth();
        return (auth.profile && auth.profile.id) || (auth.session && auth.session.user && auth.session.user.id) || "";
      },
      canEdit: async function () {
        return isAsm();
      },
      role: function () {
        var p = getAuth().profile;
        return (p && p.role) ? String(p.role).toUpperCase() : "QLCH";
      },
      assignedStore: function () {
        return getAssignedStoreCode();
      },
      profiles: async function (ids) {
        var sb = getClient();
        if (!sb || !isAsm() || !Array.isArray(ids) || !ids.length) return {};
        var res = await sb.from("profiles").select("id, full_name, email, role, store_id").in("id", ids);
        if (res.error || !res.data) return {};
        var map = {};
        res.data.forEach(function (r) {
          map[r.id] = { name: r.full_name || r.email || r.id, role: r.role || "", store_id: r.store_id || "" };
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
          return { id: r.id, name: (r.full_name || r.email || r.id) + (r.role ? " (" + r.role + ")" : "") };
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
          return;
        }
        if (col === "tasks") {
          var sidTask = await resolveStoreIdForLog();
          var uidTask = (getAuth().session && getAuth().session.user && getAuth().session.user.id) || null;
          var rawId = data.id || docId;
          var taskIdVal = isUuid(rawId) ? rawId : randomUuid();
          var metaDesc = JSON.stringify({
            kind: data.kind || "phat-sinh",
            storeCode: data.store || "all",
            dueTime: data.dueTime || "",
            priority: data.priority || "tb",
            daily: !!data.daily,
            weekday: data.weekday || 0,
            monthday: data.monthday || 0,
            link: data.link || "",
            note: data.note || "",
            uiId: rawId
          });
          var tRow = {
            id: taskIdVal,
            title: data.title || "",
            description: metaDesc,
            assigned_by: uidTask,
            due_date: data.due || null,
            status: data.status || "moi"
          };
          if (sidTask) tRow.store_id = sidTask;
          var rt = await sb.from("tasks").upsert(tRow, { onConflict: "id" });
          if (rt.error) {
            var fallbackTask = {
              id: taskIdVal,
              title: data.title || "",
              description: metaDesc,
              status: data.status || "moi"
            };
            var rt2 = await sb.from("tasks").upsert(fallbackTask, { onConflict: "id" });
            if (rt2.error) throw rt2.error;
          }
          return;
        }
        if (col === "completions") {
          var sidComp = await resolveStoreIdForLog();
          var uidComp = (getAuth().session && getAuth().session.user && getAuth().session.user.id) || null;
          var cRow = {
            task_id: isUuid(data.taskId) ? data.taskId : null,
            completed_by: uidComp,
            result_note: JSON.stringify({
              uiTaskId: data.taskId || "",
              key: data.key || "x",
              storeCode: data.store || "",
              at: data.at || new Date().toISOString()
            })
          };
          if (sidComp) cRow.store_id = sidComp;
          var rc = await sb.from("task_results").insert(cRow);
          if (rc.error) throw rc.error;
          return;
        }
        var sidLog = await resolveStoreIdForLog();
        var detailsVal = (data && typeof data === "object") ? data : { value: data };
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
      },
      update: async function (data) {
        return this.set(data);
      },
      delete: async function () {
        var sb = getClient();
        if (!sb) throw new Error("Chưa kết nối Supabase");
        if (col === "tasks") {
          var r = await sb.from("tasks").delete().eq("id", docId);
          if (r.error) throw r.error;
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
                  cb({ exists: true, data: function () { return parsed; } });
                  return;
                }
              }
            }
          } catch (e) {}
          cb({ exists: false, data: function () { return null; } });
        })();
        return function () {};
      }
    };
  }

  function parseTaskMeta(rawDesc) {
    if (!rawDesc) return { note: "" };
    try {
      var parsed = JSON.parse(rawDesc);
      if (parsed && typeof parsed === "object") return parsed;
    } catch (e) {}
    return { note: String(rawDesc) };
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
        (async function () {
          try {
            if (col === "tasks") {
              var r = await sb.from("tasks").select("*");
              if (r.error) {
                if (errCb) errCb(r.error);
                else cb({ docs: [] });
                return;
              }
              var docs = (r.data || []).map(function (row) {
                var meta = parseTaskMeta(row.description);
                return {
                  id: row.id,
                  data: function () {
                    return {
                      id: row.id,
                      kind: meta.kind || "phat-sinh",
                      title: row.title || "",
                      note: meta.note !== undefined ? meta.note : (row.description || ""),
                      store: meta.storeCode || "all",
                      due: row.due_date || "",
                      dueTime: meta.dueTime || "",
                      priority: meta.priority || "tb",
                      daily: !!meta.daily,
                      weekday: meta.weekday || 0,
                      monthday: meta.monthday || 0,
                      link: meta.link || "",
                      status: row.status || "moi"
                    };
                  }
                };
              });
              cb({ docs: docs });
              return;
            }
            if (col === "completions") {
              var rc = await sb.from("task_results").select("*");
              if (rc.error) {
                cb({ docs: [] });
                return;
              }
              var cdocs = (rc.data || []).map(function (row) {
                var meta = {};
                try { meta = JSON.parse(row.result_note || "{}"); } catch (e) {}
                return {
                  id: String(row.id),
                  data: function () {
                    return {
                      taskId: meta.uiTaskId || row.task_id,
                      store: meta.storeCode || "",
                      key: meta.key || "x",
                      at: meta.at || row.completed_at || 1
                    };
                  }
                };
              });
              cb({ docs: cdocs });
              return;
            }
            if (col === "report") {
              // Đọc toàn bộ bản ghi báo cáo (report/current, report/staff-list, report/staff-YYYY-MM) từ activity_logs
              var rl = await sb
                .from("activity_logs")
                .select("action_type, details, created_at")
                .like("action_type", "report/%")
                .order("created_at", { ascending: true });
              if (rl.error || !rl.data) {
                cb({ docs: [] });
                return;
              }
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
                  data: function () { return payload; }
                };
              });
              cb({ docs: rdocs });
              return;
            }
            if (col === "perms") {
              var rp = await sb.from("profiles").select("id, full_name, role, store_id, stores(store_code)");
              if (rp.error) {
                cb({ docs: [] });
                return;
              }
              var pdocs = (rp.data || []).filter(function (p) {
                return String(p.role || "").toUpperCase() !== "ASM";
              }).map(function (p) {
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
              cb({ docs: pdocs });
              return;
            }
            cb({ docs: [] });
          } catch (e) {
            if (errCb) errCb(e);
            else cb({ docs: [] });
          }
        })();
        return function () {};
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

  window.claude = {
    use: async function (ns) {
      if (!getClient() || !getAuth().session) return null;
      if (ns === "user") return createUserNs();
      if (ns === "db") return dbAdapter;
      return null;
    }
  };
})();
