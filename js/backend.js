/*
 * Kết nối window.claude.use("user") và window.claude.use("db") tới Supabase
 * dựa trên phiên đăng nhập đã xác thực trong window.AUTH_CONTEXT & window.supabaseClient.
 */
(function () {
  "use strict";

  var cachedFallbackStoreId = "";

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
      weekdays: Array.isArray(obj.weekdays) ? obj.weekdays : [],
      monthdays: Array.isArray(obj.monthdays) ? obj.monthdays : [],
      repeat: kindVal === "dinh-ki" ? (dailyVal ? "daily" : (monthdayVal ? "monthly" : "weekly")) : "none",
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
          weekdays: Array.isArray(meta.weekdays) ? meta.weekdays : [],
          monthdays: Array.isArray(meta.monthdays) ? meta.monthdays : [],
          repeat: kindVal === "dinh-ki" ? (dailyVal ? "daily" : (monthdayVal ? "monthly" : "weekly")) : "none",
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
      if (rl2.error) { try{console.error("activity_logs insert",rl2.error,rl2.status);}catch(_e){} var er=new Error((rl2.error.message||"Lỗi ghi dữ liệu")+(rl2.status?" ["+rl2.status+"]":"")); throw er; }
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
      /* Supabase chỉ trả tối đa 1000 dòng/lần: phải đọc từng trang, nếu không các lượt hoàn thành MỚI (xếp cuối) bị cắt mất */
      var compRows = [], compErr = null;
      for (var pg = 0; pg < 40; pg++) {
        var pr = await sb
          .from("activity_logs")
          .select("id, action_type, details, created_at")
          .like("action_type", "completions/%")
          .order("created_at", { ascending: true })
          .order("id", { ascending: true })
          .range(pg * 1000, pg * 1000 + 999);
        if (pr.error) { compErr = pr.error; break; }
        var pd = Array.isArray(pr.data) ? pr.data : [];
        compRows = compRows.concat(pd);
        if (pd.length < 1000) break;
      }
      var rCompLog = { error: compErr, data: compRows };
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

    if (col === "library" || col === "learn" || col === "learnres") {
      var libRows = [], libErr = null;
      for (var lpg = 0; lpg < 10; lpg++) {
        var lr = await sb.from("activity_logs").select("id, action_type, details, created_at").like("action_type", col + "/%").order("created_at", { ascending: true }).order("id", { ascending: true }).range(lpg * 1000, lpg * 1000 + 999);
        if (lr.error) { libErr = lr.error; break; }
        var ld = Array.isArray(lr.data) ? lr.data : [];
        libRows = libRows.concat(ld);
        if (ld.length < 1000) break;
      }
      if (libErr && !libRows.length) return { docs: [], error: libErr };
      var libMap = {};
      libRows.forEach(function (row) {
        var pl = parseDetails(row.details);
        if (!pl) return;
        var lid = pl.id || String(row.action_type || "").slice(col.length + 1);
        if (pl._deleted) { delete libMap[lid]; return; }
        libMap[lid] = pl;
      });
      return { docs: Object.keys(libMap).map(function (k) { var pv = libMap[k]; return { id: k, data: function () { return pv; } }; }), error: null };
    }

    if (col === "orders" || col === "transfer") {
      var opfx = col + "/";
      var oseen = {}, odocs = [], now0 = new Date();
      for (var mi = 0; mi < 3; mi++) {
        var md = new Date(now0.getFullYear(), now0.getMonth() - mi, 1);
        var mk = md.getFullYear() + "-" + ("0" + (md.getMonth() + 1)).slice(-2);
        var oq = await sb.from("activity_logs").select("action_type, details, created_at").like("action_type", opfx + "%-" + mk).order("created_at", { ascending: false }).limit(30);
        if (oq.error) { if (!odocs.length && mi === 2) return { docs: [], error: oq.error }; continue; }
        (oq.data || []).forEach(function (row) {
          var act = String(row.action_type || "");
          if (oseen[act]) return;
          oseen[act] = true;
          var po = parseDetails(row.details);
          if (po) odocs.push({ id: act.slice(opfx.length), data: function () { return po; } });
        });
      }
      return { docs: odocs, error: null };
    }

    if (col === "roster") {
      var rrows = [];
      var rr = await sb.from("activity_logs").select("action_type, details, created_at").like("action_type", "roster/%").gte("created_at", new Date(Date.now() - 45 * 864e5).toISOString()).order("created_at", { ascending: false }).limit(250);
      if (rr.error) return { docs: [], error: rr.error };
      rrows = rr.data || [];
      var rc = await sb.from("activity_logs").select("action_type, details, created_at").eq("action_type", "roster/config").order("created_at", { ascending: false }).limit(1);
      if (!rc.error && rc.data && rc.data.length) rrows = rrows.concat(rc.data);
      var seenR = {}, rdocsR = [];
      rrows.forEach(function (row) {
        var act = String(row.action_type || "");
        if (seenR[act]) return;
        seenR[act] = true;
        var pr = parseDetails(row.details);
        if (!pr) return;
        rdocsR.push({ id: act.slice("roster/".length), data: function () { return pr; } });
      });
      return { docs: rdocsR, error: null };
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
              tabs: ["tong-quan", "cua-hang", "nhan-vien", "van-hanh", "cong-viec"],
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

  var lastSig = {};
  function snapSig(snap) {
    try {
      return JSON.stringify(snap.docs.map(function (d) { return [d.id, d.data()]; }));
    } catch (e) { return String(Math.random()); }
  }

  async function notifyCollection(col, onlyIfChanged) {
    var list = collectionListeners[col];
    if (!list || !list.length) return;
    try {
      var snap = await fetchCollectionDocs(col);
      if (snap.docs.length || !snap.error) {
        var sig = snapSig(snap);
        if (onlyIfChanged && lastSig[col] === sig) return; // không đổi: khỏi vẽ lại màn hình
        lastSig[col] = sig;
      }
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
              await writeTaskLogFallback(sb, fullPath, Object.assign({}, data, { id: rawId, _dbId: taskIdVal }));
              await notifyCollection("tasks");
              return;
            }
          }

          try {
            await writeTaskLogFallback(sb, fullPath, Object.assign({}, data, { id: rawId, _dbId: taskIdVal }));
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
        if (col === "roster") {
          await notifyCollection("roster");
        }
        if (col === "orders" || col === "transfer" || col === "library" || col === "learn" || col === "learnres") {
          await notifyCollection(col);
        }
        if (col === "report") {
          await notifyCollection("report");
          await notifyDoc(fullPath, false);
        }
      },
      update: async function (data) {
        if (col === "tasks") {
          // Gộp với dữ liệu hiện có để không làm mất loại công việc (kind), trạng thái, ngày tạo...
          try {
            var cur = await fetchCollectionDocs("tasks");
            var found = (cur.docs || []).filter(function (d) { return d.id === docId; })[0];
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
        if (col === "library" || col === "learn" || col === "learnres") {
          await writeTaskLogFallback(sb, fullPath, { _deleted: true, id: docId });
          await notifyCollection(col);
        }
      },
      onSnapshot: function (cb) {
        var sb = getClient();
        if (!sb) return function () {};
        if (!docListeners[fullPath]) docListeners[fullPath] = [];
        var entry = { cb: cb, col: col };
        docListeners[fullPath].push(entry);
        notifyDoc(fullPath, false, [entry]);
        return function () {
          var arr = docListeners[fullPath];
          if (!arr) return;
          var idx = arr.indexOf(entry);
          if (idx !== -1) arr.splice(idx, 1);
        };
      }
    };
  }

  /* Tài liệu đơn (vd. report/current): tải lại sau khi lưu và khi làm mới tự động */
  var docListeners = {};
  var docSigs = {};
  async function notifyDoc(fullPath, onlyIfChanged, only) {
    var list = only || docListeners[fullPath];
    if (!list || !list.length) return;
    var sb = getClient();
    if (!sb) return;
    var col = fullPath.split("/")[0];
    var parsed = null;
    try {
      if (col === "report") {
        var res = await sb
          .from("activity_logs")
          .select("details, created_at")
          .eq("action_type", fullPath)
          .order("created_at", { ascending: false })
          .limit(1);
        if (!res.error && res.data && res.data.length) parsed = parseDetails(res.data[0].details);
      }
    } catch (e) { parsed = null; }
    var sig = parsed ? JSON.stringify(parsed) : "";
    if (onlyIfChanged && docSigs[fullPath] === sig) return;
    docSigs[fullPath] = sig;
    list.slice().forEach(function (en) {
      try {
        if (parsed) en.cb({ exists: true, data: function () { return parsed; } });
        else en.cb({ exists: false, data: function () { return null; } });
      } catch (e) {}
    });
  }

  /* Tự làm mới dữ liệu để ASM thấy cập nhật của quản lý cửa hàng mà không cần bấm F5.
     Cứ 60 giây (khi tab đang mở; số liệu nặng 5 phút/lần, để tiết kiệm băng thông Supabase) và mỗi lần quay lại tab, tải lại dữ liệu và chỉ cập nhật màn hình khi có thay đổi. */
  var refreshing = false, lastHeavyPoll = {};
  var lastAll = 0;
  async function refreshAll(force) {
    if (refreshing) return;
    if (!force && Date.now() - lastAll < 45000) return;
    lastAll = Date.now();
    refreshing = true;
    try {
      var cols = Object.keys(collectionListeners);
      for (var i = 0; i < cols.length; i++) {
        if (cols[i] === "orders" || cols[i] === "transfer" || cols[i] === "roster") { if (Date.now() - (lastHeavyPoll[cols[i]] || 0) < 300000) continue; lastHeavyPoll[cols[i]] = Date.now(); }
        await notifyCollection(cols[i], true);
      }
      var dps = Object.keys(docListeners);
      for (var j = 0; j < dps.length; j++) await notifyDoc(dps[j], true);
    } catch (e) {}
    refreshing = false;
  }
  /* Đã tắt tự làm mới để tiết kiệm băng thông Supabase: muốn thấy dữ liệu mới thì bấm F5. */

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
})();
