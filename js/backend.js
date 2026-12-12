/*
 * Kết nối window.claude.use("user") và window.claude.use("db") tới Supabase
 * dựa trên phiên đăng nhập đã xác thực trong window.AUTH_CONTEXT & window.supabaseClient.
 */
(function () {
  "use strict";

  var cachedFallbackStoreId = "";

  function ensureTaskLinkFieldVisible() {
    if (typeof document === "undefined" || !document.body) return;

    function enhanceContainer(root) {
      if (!root || !root.querySelectorAll) return;
      var inputs = root.querySelectorAll("input, textarea");
      for (var i = 0; i < inputs.length; i++) {
        var el = inputs[i];
        var ph = String(el.getAttribute("placeholder") || "").toLowerCase();
        var nm = String(el.getAttribute("name") || "").toLowerCase();
        var idAttr = String(el.id || "").toLowerCase();
        if (ph.indexOf("link") !== -1 || nm.indexOf("link") !== -1 || idAttr.indexOf("link") !== -1 || el.type === "url") {
          var wrap = el.closest(".form-group, .field, .input-group, .row, .mb-3, .mb-2, div") || el;
          wrap.style.display = "";
          wrap.style.visibility = "visible";
          el.style.display = "";
          el.style.visibility = "visible";
          if (!el.placeholder) {
            el.placeholder = "https://...";
          }
        }
      }

      var forms = root.querySelectorAll("form, [role='dialog'], .modal, .drawer, .panel, .card");
      for (var fIdx = 0; fIdx < forms.length; fIdx++) {
        var box = forms[fIdx];
        var txt = String(box.textContent || "").toLowerCase();
        var hasTaskCreateContext =
          (txt.indexOf("giao việc") !== -1 || txt.indexOf("tạo việc") !== -1 || txt.indexOf("công việc") !== -1) &&
          (txt.indexOf("tiêu đề") !== -1 || txt.indexOf("hạn") !== -1 || txt.indexOf("cửa hàng") !== -1 || txt.indexOf("mức độ") !== -1);
        if (!hasTaskCreateContext) continue;

        var alreadyHasLink = false;
        var existing = box.querySelectorAll("input[type='url'], input[name*='link' i], input[id*='link' i], input[placeholder*='link' i], [data-task-link-row='1']");
        for (var eIdx = 0; eIdx < existing.length; eIdx++) {
          var exWrap = existing[eIdx].closest(".form-group, .field, .input-group, .row, .mb-3, .mb-2, div") || existing[eIdx];
          exWrap.style.display = "";
          exWrap.style.visibility = "visible";
          existing[eIdx].style.display = "";
          existing[eIdx].style.visibility = "visible";
          alreadyHasLink = true;
        }

        if (!alreadyHasLink) {
          var anchorInput = box.querySelector("input[type='date'], input[type='time'], input[type='datetime-local'], input[name*='due' i], input[id*='due' i], textarea");
          var targetParent = (anchorInput && anchorInput.parentElement) || box;
          var rowDiv = document.createElement("div");
          rowDiv.setAttribute("data-task-link-row", "1");
          rowDiv.style.cssText = "display:flex;flex-direction:column;gap:4px;margin:8px 0;";

          var lbl = document.createElement("label");
          lbl.textContent = "Link công việc (tùy chọn)";
          lbl.style.cssText = "font-size:12px;font-weight:600;color:inherit;opacity:0.9;";

          var inp = document.createElement("input");
          inp.type = "url";
          inp.name = "task_link";
          inp.id = "task-link-input";
          inp.placeholder = "Dán link tài liệu / biểu mẫu / drive...";
          inp.style.cssText = "width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;background:#fff;color:#0f172a;box-sizing:border-box;";

          rowDiv.appendChild(lbl);
          rowDiv.appendChild(inp);

          if (anchorInput && anchorInput.parentElement === targetParent && anchorInput.nextSibling) {
            targetParent.insertBefore(rowDiv, anchorInput.nextSibling);
          } else {
            targetParent.appendChild(rowDiv);
          }
        }
      }
    }

    enhanceContainer(document.body);

    if (!window.__vhkdLinkObserverAttached && typeof MutationObserver !== "undefined") {
      window.__vhkdLinkObserverAttached = true;
      var obs = new MutationObserver(function (mutations) {
        for (var m = 0; m < mutations.length; m++) {
          var added = mutations[m].addedNodes;
          for (var n = 0; n < added.length; n++) {
            var node = added[n];
            if (node && node.nodeType === 1) {
              enhanceContainer(node);
            }
          }
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });

      document.addEventListener("click", function () {
        setTimeout(function () {
          enhanceContainer(document.body);
        }, 50);
      }, true);
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", ensureTaskLinkFieldVisible);
    } else {
      ensureTaskLinkFieldVisible();
    }
  }

  var __taskResultsClientPatched = false;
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
              await writeTaskLogFallback(origFrom("activity_logs"), "completions/" + docKey, Object.assign({ _fromTaskResults: true }, item));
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

  var collectionListeners = {};

  function getClient() {
    var c = window.supabaseClient || null;
    if (c) patchTaskResultsFallback(c);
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
    return (cur && typeof cur === "object") ? cur : null;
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
    var kindVal = obj.kind || (isPeriodic ? "dinh-ky" : "phat-sinh");
    var storeVal = obj.store || obj.storeCode || "all";
    var dueVal = obj.due || obj.due_date || "";

    return {
      id: docId,
      kind: kindVal,
      type: kindVal,
      category: kindVal,
      title: obj.title || obj.name || "",
      name: obj.title || obj.name || "",
      note: obj.note !== undefined ? obj.note : (obj.description || ""),
      description: obj.note !== undefined ? obj.note : (obj.description || ""),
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
      repeat: kindVal === "dinh-ky" ? (dailyVal ? "daily" : (monthdayVal ? "monthly" : "weekly")) : "none",
      link: obj.link || "",
      status: obj.status || "moi",
      active: obj.active !== undefined ? !!obj.active : true,
      createdAt: obj.createdAt || createdAtVal || Date.now()
    };
  }

  function mapTaskRowToDoc(row) {
    var meta = parseTaskMeta(row.description);
    var docId = meta.uiId || row.id;
    var kindVal = meta.kind || (row.daily || row.weekday || row.monthday ? "dinh-ky" : "phat-sinh");
    var storeVal = meta.storeCode || row.store || "all";
    var dueVal = meta.due || row.due_date || "";
    var dailyVal = meta.daily !== undefined ? !!meta.daily : !!row.daily;
    var weekdayVal = meta.weekday !== undefined ? Number(meta.weekday) : Number(row.weekday || 0);
    var monthdayVal = meta.monthday !== undefined ? Number(meta.monthday) : Number(row.monthday || 0);
    var noteVal = meta.note !== undefined ? meta.note : (typeof row.description === "string" && !row.description.startsWith("{") ? row.description : "");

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
          repeat: kindVal === "dinh-ky" ? (dailyVal ? "daily" : (monthdayVal ? "monthly" : "weekly")) : "none",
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
              data: function () { return norm; }
            };
          }
        });
      }
      return { docs: Object.keys(mergedById).map(function (k) { return mergedById[k]; }), error: r.error || null };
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
            data: function () { return payloadLog; }
          };
        });
      }
      return { docs: Object.keys(mergedComp).map(function (k) { return mergedComp[k]; }), error: null };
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
          data: function () { return payload; }
        };
      });
      return { docs: rdocs, error: null };
    }

    if (col === "perms") {
      var rp = await sb.from("profiles").select("id, full_name, role, store_id, stores(store_code)");
      if (rp.error) return { docs: [], error: rp.error };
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
        try { entry.cb({ docs: snap.docs }); } catch (e) {}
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
            link: (function () {
              if (data.link && String(data.link).trim()) return String(data.link).trim();
              if (data.url && String(data.url).trim()) return String(data.url).trim();
              if (typeof document === "undefined" || !document.body) {
                return window.__vhkdLastTaskLink ? String(window.__vhkdLastTaskLink).trim() : "";
              }
              var allFields = document.querySelectorAll("input, textarea, select");
              for (var i = 0; i < allFields.length; i++) {
                var el = allFields[i];
                var idAttr = String(el.id || "").toLowerCase();
                var nmAttr = String(el.name || "").toLowerCase();
                var phAttr = String(el.placeholder || "").toLowerCase();
                var lblText = "";
                if (el.labels && el.labels.length) {
                  for (var l = 0; l < el.labels.length; l++) {
                    lblText += " " + String(el.labels[l].textContent || "").toLowerCase();
                  }
                }
                var parentWrap = el.closest("label, .form-group, .field, .input-group, .row, .mb-3, .mb-2, .card, div");
                var wrapText = parentWrap ? String(parentWrap.textContent || "").toLowerCase() : "";
                var isLinkField =
                  el.type === "url" ||
                  idAttr.indexOf("link") !== -1 ||
                  nmAttr.indexOf("link") !== -1 ||
                  phAttr.indexOf("link") !== -1 ||
                  lblText.indexOf("link") !== -1 ||
                  (wrapText.indexOf("lưu link") !== -1 && (el.tagName === "INPUT" || el.tagName === "TEXTAREA"));
                if (!isLinkField) continue;
                if (el.type === "checkbox" || el.type === "radio") {
                  if (el.checked && el.value && el.value !== "on") return String(el.value).trim();
                  continue;
                }
                var val = String(el.value || "").trim();
                if (val) return val;
              }
              var activeLinkSaveBtn = document.querySelector("[data-save-link], [data-task-link-value]");
              if (activeLinkSaveBtn) {
                var attrVal = activeLinkSaveBtn.getAttribute("data-task-link-value") || activeLinkSaveBtn.getAttribute("data-save-link") || "";
                if (String(attrVal).trim()) return String(attrVal).trim();
              }
              return window.__vhkdLastTaskLink ? String(window.__vhkdLastTaskLink).trim() : "";
            })(),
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
              await writeTaskLogFallback(sb, fullPath, Object.assign({}, data, { id: rawId, _dbId: taskIdVal }));
              await notifyCollection("tasks");
              return;
            }
          }

          var resolvedLink = (function () {
            try {
              var parsedMeta = JSON.parse(metaDesc);
              return parsedMeta.link || "";
            } catch (eMeta) {
              return data.link || data.url || "";
            }
          })();
          try {
            await writeTaskLogFallback(sb, fullPath, Object.assign({}, data, { id: rawId, _dbId: taskIdVal, link: resolvedLink }));
          } catch (e) {}
          try { window.__vhkdLastTaskLink = ""; } catch (eClear) {}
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
        if (col === "report") {
          await notifyCollection("report");
        }
      },
      update: async function (data) {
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

  window.claude = {
    use: async function (ns) {
      if (!getClient() || !getAuth().session) return null;
      if (ns === "user") return createUserNs();
      if (ns === "db") return dbAdapter;
      return null;
    }
  };
  if (typeof document !== "undefined") {
    document.addEventListener("input", function (e) {
      var t = e.target;
      if (!t || !t.tagName) return;
      var tag = t.tagName.toUpperCase();
      if (tag !== "INPUT" && tag !== "TEXTAREA") return;
      var info = (String(t.id || "") + " " + String(t.name || "") + " " + String(t.placeholder || "")).toLowerCase();
      var wrap = t.closest("label, .form-group, .field, div");
      var wtxt = wrap ? String(wrap.textContent || "").toLowerCase() : "";
      if (t.type === "url" || info.indexOf("link") !== -1 || wtxt.indexOf("link") !== -1) {
        window.__vhkdLastTaskLink = String(t.value || "").trim();
      }
    }, true);

    document.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("button, [role='button'], input[type='button'], input[type='submit'], label") : null;
      if (!btn) return;
      var btxt = String(btn.textContent || btn.value || "").toLowerCase();
      if (btxt.indexOf("lưu link") !== -1 || btxt.indexOf("thêm link") !== -1) {
        var box = btn.closest("form, [role='dialog'], .modal, .drawer, .panel, .card, div") || document.body;
        var inp = box.querySelector("input[type='url'], input[name*='link' i], input[id*='link' i], input[placeholder*='link' i], textarea");
        if (inp && String(inp.value || "").trim()) {
          window.__vhkdLastTaskLink = String(inp.value || "").trim();
        }
      }
    }, true);
  }

})();
