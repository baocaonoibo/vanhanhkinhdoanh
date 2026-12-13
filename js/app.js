/* Phòng khi backend.js không tải được: vẫn có đối tượng claude rỗng, trang không bị trắng. */
window.claude=window.claude||{use:async function(){return null;}};
/* Nếu có lỗi JavaScript, hiện ngay trên trang để dễ tìm nguyên nhân (thay vì trắng im lặng). */
window.addEventListener("error",function(e){
  var m=document.getElementById("main");
  if(m&&!m.children.length){m.innerHTML='<div style="padding:16px;border:1px solid #d3121f;border-radius:8px;color:#a3141c">Trang gặp lỗi khi chạy: '+String(e.message||"").replace(/[<>&]/g,"")+' ('+String(e.filename||"").split("/").pop()+':'+e.lineno+')</div>';}
});
(function(){
"use strict";
var AREA="KV Hoài Vũ", MONTH="Tháng 12/2026", ASOF="10/12";
/* id=mã CH, n=tên, t=team, tg=target, cy=cùng kỳ, th=thực hiện, a0/a1=AOV kỳ trước/kỳ này, b0/b1=bill, i0/i1=item mỗi bill */
var STORES=[
{id:"10056",n:"170 Nguyễn Văn Cừ 2, HN",cy:617118903,th:596813615,tg:650470307,a0:571936,a1:556418,b0:1079,b1:1073,i0:3.11,i1:3.03,t:"Supper"},
{id:"10092",n:"Bibomart Mbland 2",cy:614359723,th:560867280,tg:653249708,a0:500701,a1:505377,b0:1227,b1:1110,i0:3.45,i1:3.49,t:"Supper"},
{id:"10089",n:"198 Khương Đình, HN",cy:548138678,th:521605129,tg:607997125,a0:491164,a1:468690,b0:1116,b1:1113,i0:3.36,i1:3.21,t:"Supper"},
{id:"10022",n:"76 Ngô Gia Tự, HN",cy:831256644,th:693598991,tg:804806615,a0:644385,a1:621504,b0:1290,b1:1116,i0:3.81,i1:3.48,t:"Supper"},
{id:"10068",n:"BBM Nguyễn Sơn",cy:1043076685,th:846068526,tg:1063212873,a0:484701,a1:454119,b0:2152,b1:1863,i0:3.47,i1:3.33,t:"Supper"},
{id:"10095",n:"Bibomart Vinsmart 2",cy:673145266,th:561291022,tg:782884429,a0:478086,a1:427032,b0:1408,b1:1314,i0:2.88,i1:2.72,t:"Supper"},
{id:"10051",n:"38 Nguyễn Hoàng, HN",cy:532487659,th:527644955,tg:556062051,a0:562883,a1:525333,b0:946,b1:1004,i0:3.6,i1:3.35,t:"Hero"},
{id:"10093",n:"Smartcity Tây Mỗ",cy:428644436,th:446858236,tg:449689868,a0:446040,a1:502257,b0:961,b1:890,i0:3,i1:2.87,t:"Hero"},
{id:"10027",n:"114 Vũ Trọng Phụng, HN",cy:471446044,th:428347305,tg:512722453,a0:488039,a1:476471,b0:966,b1:899,i0:3.04,i1:3.06,t:"Hero"},
{id:"20001",n:"515 Quang Trung, QN",cy:503351662,th:434664454,tg:487040713,a0:492516,a1:464286,b0:1022,b1:936,i0:3.59,i1:3.45,t:"Hero"},
{id:"18001",n:"260 Trần Nguyên Hãn, HP",cy:387906696,th:297969830,tg:386447816,a0:559750,a1:522388,b0:693,b1:570,i0:3.53,i1:3.7,t:"Hero"}
];
var TEAMS=["Supper","Hero"];
/* Doanh số ngày D-1 theo mã cửa hàng: [thực hiện, target], lấy từ sheet D-1 */
var D1={"10056":[18993850,20982913],"10092":[16887050,21072571],"10089":[12905000,19612810],"10022":[19892450,25961504],"10068":[23755000,34297189],"10095":[19531650,25254336],"10051":[18172400,17937486],"10093":[16088100,14506125],"10027":[12413500,16539434],"20001":[23728250,15710991],"18001":[5597450,12466059]};
var byId={}; STORES.forEach(function(s){byId[s.id]=s;});

var STATUS={moi:"Mới",dang:"Đang làm",xong:"Hoàn thành"};
var PRI={cao:"Ưu tiên cao",tb:"Bình thường",thap:"Thấp"};
var tasks=[], tasksState="loading", db=null, canEdit=false, tab="tong-quan", sub="";
var myStore=ls("store")||"";
var doStore=ls("do")||"",comps={},editId="";
var DEF_TABS=["tong-quan","cua-hang","nhan-vien","cong-viec"],PERMDEF={tabs:DEF_TABS.slice(),stores:"all",complete:true};
var permDocs={},permDefault=null,myUid="",permReady=false,userNs=null,realAdmin=false,viewAs="",modeNames={};
function myPerm(){if(canEdit)return {tabs:DEF_TABS,stores:"all",complete:true};var id=viewAs==="default"?"":(viewAs||myUid);return (id&&permDocs[id])||permDefault||PERMDEF;}
function allowedTab(t){if(t==="phan-quyen")return canEdit;var p=myPerm();return (p.tabs||[]).indexOf(t)>=0;}
function inScope(id){
  if(!realAdmin){
    var p0=window.AUTH_CONTEXT&&window.AUTH_CONTEXT.profile;
    var assigned=(p0&&((p0.stores&&p0.stores.store_code)||p0.store_code||p0.store_id))||"";
    if(assigned)return String(id)===String(assigned);
    return false;
  }
  var p=myPerm();
  return p.stores==="all"||(p.stores||[]).indexOf(String(id))>=0;
}
function canDo(){return myPerm().complete!==false;}
function firstAllowed(){var a=DEF_TABS.concat(["phan-quyen"]);for(var i=0;i<a.length;i++)if(allowedTab(a[i]))return a[i];return "";}
var ST={rows:[],emps:{},stores:{},info:null,months:{},list:null,min:"",max:""};
var stF={from:"",to:"",store:"",role:"",q:"",sort:"rev",dir:-1,auto:true};

function ls(k,v){try{if(v===undefined)return localStorage.getItem("dh_"+k);localStorage.setItem("dh_"+k,v);}catch(e){return null;}}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&","<":"<",">":">",'"':""","'":"'"}[c];});}
function n0(x){return Math.round(x).toLocaleString("vi-VN");}
function money(v){ var a=Math.abs(v); if(a>=1e9)return (v/1e9).toLocaleString("vi-VN",{minimumFractionDigits:2,maximumFractionDigits:2})+" tỷ"; return Math.round(v/1e6).toLocaleString("vi-VN")+" tr"; }
function pct(x,d){return (x*100).toLocaleString("vi-VN",{minimumFractionDigits:d||0,maximumFractionDigits:d||0})+"%";}
function spct(x,d){return (x>0?"+":"")+pct(x,d);}
function sgn(v,f){return (v>0?"+":v<0?"-":"")+f(Math.abs(v));}
function cls(v){return v>0?"up":v<0?"dn":"";}
function sc(v){return v<0?"dn":"up";}
function stat(p){ if(p>=.95)return "good"; if(p>=.85)return "warn"; return "bad"; }
var STAT_TXT={good:"Sát target",warn:"Cần đẩy",bad:"Chậm"};
function pad(n){return n<10?"0"+n:""+n;}
function dstr(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());}
var TODAY=dstr(new Date());
function vnDate(s){var p=String(s).split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:"";}
function isoDate(v){
  var m=String(v).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if(!m)return null;
  var d=+m[1],mo=+m[2],y=+m[3],dt=new Date(y,mo-1,d);
  if(dt.getFullYear()!==y||dt.getMonth()!==mo-1||dt.getDate()!==d)return null;
  return y+"-"+pad(mo)+"-"+pad(d);
}
var WD=["Thứ 2","Thứ 3","Thứ 4","Thứ 5","Thứ 6","Thứ 7","Chủ nhật"];
function numList(a,one,max){var o=[];(Array.isArray(a)&&a.length?a:(one?[one]:[])).forEach(function(v){v=+v;if(v>=1&&v<=max&&o.indexOf(v)<0)o.push(v);});return o.sort(function(x,y){return x-y;});}
function wdList(t){return numList(t&&t.weekdays,t&&t.weekday,7);}
function mdList(t){return numList(t&&t.monthdays,t&&t.monthday,31);}
function isRule(t){return !!(t&&t.kind==="dinh-ki"&&(t.daily||wdList(t).length||mdList(t).length));}
/* Việc định kì: hạn của kỳ hiện tại (tuần này hoặc tháng này). Sang kỳ mới, trạng thái tự về "Mới". */
function atTime(d,tm){var p=String(tm||"23:59").split(":");return new Date(d.getFullYear(),d.getMonth(),d.getDate(),+p[0]||0,+p[1]||0);}
/* Nếu lần lặp của kỳ hiện tại đã qua trước lúc việc được tạo thì tính từ lần lặp kế tiếp. */
function ruleDates(t,from,days){
  /* các ngày đến hạn của việc tuần/tháng trong khoảng [from, from+days) */
  var out=[],w=wdList(t),m=mdList(t);
  for(var k=0;k<days;k++){
    var d=new Date(from.getFullYear(),from.getMonth(),from.getDate()+k),dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    if((w.length&&w.indexOf(((d.getDay()+6)%7)+1)>=0)||(m.length&&m.some(function(x){return d.getDate()===Math.min(x,dim);})))out.push(d);
  }
  return out;
}
function occDate(t){
  if(!isRule(t))return t.due||"";
  var n=new Date(),y=n.getFullYear(),mo=n.getMonth(),td=dstr(n),c;
  if(t.daily)c=new Date(y,mo,n.getDate());
  else{
    var weekly=wdList(t).length>0,start,len,start2,len2;
    if(weekly){var off=(n.getDay()+6)%7;start=new Date(y,mo,n.getDate()-off);len=7;start2=new Date(y,mo,n.getDate()-off+7);len2=7;}
    else{start=new Date(y,mo,1);len=new Date(y,mo+1,0).getDate();start2=new Date(y,mo+1,1);len2=new Date(y,mo+2,0).getDate();}
    var cur=ruleDates(t,start,len),all=cur.concat(ruleDates(t,start2,len2)),idx=-1;
    for(var q=0;q<cur.length;q++)if(dstr(cur[q])<=td)idx=q;
    if(idx<0)idx=0;
    c=all[idx];
    var ct=t.createdAt?new Date(t.createdAt):null;
    if(ct&&!isNaN(ct.getTime())){while(atTime(c,t.dueTime)<ct&&idx+1<all.length){idx++;c=all[idx];}}
  }
  return dstr(c);
}
function effDue(t){return occDate(t);}
/* Hoàn thành tính theo từng cửa hàng: mỗi cửa hàng một bản ghi trong "completions". Việc định kì tự về chưa xong khi sang kỳ mới. */
function targets(t){return t.store==="all"?STORES.map(function(s){return s.id;}):[t.store];}
function compKey(t){return isRule(t)?occDate(t):"x";}
function isDoneAt(t,s,k){var m=comps[t.id];return !!(m&&m[s]&&m[s][k]);}
function proofOf(t,s){var m=comps[t.id],v=m&&m[s]&&m[s][compKey(t)];return (v&&v.p)||"";}
function doneLateAt(t,s,k){var m=comps[t.id],v=m&&m[s]&&m[s][k];v=v&&v.at;if(!v)return false;var d=new Date(v);if(isNaN(d))return false;return d>atTime(pdate(isRule(t)?k:t.due),t.dueTime);}
function lateDoneCount(t){var k=compKey(t),n=0;targets(t).forEach(function(s){if(doneLateAt(t,s,k))n++;});return n;}
function lateAny(t){return isLate(t)||lateDoneCount(t)>0;}
function doneCount(t){var k=compKey(t),n=0;targets(t).forEach(function(s){if(isDoneAt(t,s,k))n++;});return n;}
function scopeTargets(t){return targets(t).filter(inScope);}
function visTask(t){return t.store==="all"||inScope(t.store);}
function taskDone(t){var tg=scopeTargets(t);if(!tg.length)return true;var k=compKey(t);return tg.every(function(s){return isDoneAt(t,s,k);});}
/* Việc tuần hoặc tháng mà ngày làm của kỳ này chưa tới */
function pendToday(t){return !taskDone(t)&&(effDue(t)===dstr(new Date())||isLate(t));}
function refreshTasks(){
  if(tab==="cong-viec"){if(sub==="thong-ke")fillStats();else if(sub)fillTasks();else render();}
  else if(tab==="tong-quan")render();
}
function notYet(t){return isRule(t)&&!t.daily&&occDate(t)>dstr(new Date());}
function storeChips(t){
  var tg=targets(t).filter(inScope),k=compKey(t),d=effDue(t),now=new Date(),over=!!d&&(d+"T"+(t.dueTime||"23:59"))<(dstr(now)+"T"+pad(now.getHours())+":"+pad(now.getMinutes()));
  var byId={};STORES.forEach(function(x){byId[x.id]=x;});
  var sel=(t.store==="all")?(doStore||myStore):t.store;
  var h='<div class="sc" role="group" aria-label="Tình trạng theo cửa hàng">';
  tg.slice().sort(function(a,b){return +a-+b;}).forEach(function(sid){
    var done=isDoneAt(t,sid,k),lt=done&&doneLateAt(t,sid,k),c,mk,txt;
    if(done){c=lt?"lt":"ok";mk=lt?"✓ trễ":"✓";txt=lt?"Hoàn thành trễ":"Đã hoàn thành";}
    else if(over){c="no";mk="✕";txt="Chưa hoàn thành, đã quá hạn";}
    else{c="wt";mk="–";txt="Chưa hoàn thành, chưa tới hạn";}
    var nm=byId[sid]?byId[sid].n:"";
    h+='<button type="button" class="'+c+(sid===sel?" on":"")+'" data-act="pickstore" data-store="'+esc(sid)+'" data-id="'+esc(t.id)+'" title="'+esc(sid+" - "+nm+": "+txt)+'" aria-label="'+esc(sid+": "+txt)+'">'+esc(sid)+" "+mk+'</button>';
  });
  return h+'</div>';
}
function ruleLabel(t){
  if(!isRule(t))return "";
  if(t.daily)return "Hằng ngày";
  var w=wdList(t);
  return w.length?"Mỗi "+w.map(function(x){return WD[x-1];}).join(", ")+" hằng tuần":"Ngày "+mdList(t).join(", ")+" hằng tháng";
}
function msBox(id,label,items,cls){
  var h='<div class="mfld"><span class="cl">'+label+'</span><div class="msel" id="'+id+'"><button type="button" class="ms-btn" aria-haspopup="true" aria-expanded="false"><span class="ms-t">Không chọn</span><span class="ms-ar" aria-hidden="true">▾</span></button><div class="ms-pop '+(cls||"")+'" hidden>';
  items.forEach(function(x){h+='<label class="ms-o"><input type="checkbox" value="'+x[0]+'"><span>'+x[1]+'</span></label>';});
  return h+'</div></div></div>';
}
function msUpdate(box){
  if(!box)return;
  var on=[].slice.call(box.querySelectorAll("input:checked")).map(function(x){return x.nextElementSibling.textContent;});
  box.querySelector(".ms-t").textContent=on.length?on.join(", "):"Không chọn";
}
function msCloseAll(except){[].forEach.call(document.querySelectorAll(".msel"),function(b){if(b===except)return;var pp=b.querySelector(".ms-pop");if(pp&&!pp.hidden){pp.hidden=true;b.querySelector(".ms-btn").setAttribute("aria-expanded","false");}});}
function wdSelect(){return msBox("tWd","Thứ",WD.map(function(n,i){return [i+1,n];}),"ms-col");}
function dySelect(){return '<select id="tDy"><option value="">Không chọn</option><option value="1">Hằng ngày</option></select>';}
function mdSelect(){var a=[];for(var i=1;i<=31;i++)a.push([i,"Ngày "+i]);return msBox("tMd","Tháng",a,"ms-col ms-tall");}
function isLate(t){
  if(!t||taskDone(t)||!effDue(t))return false;
  var d=new Date();
  return (effDue(t)+"T"+(t.dueTime||"23:59"))<(dstr(d)+"T"+pad(d.getHours())+":"+pad(d.getMinutes()));
}
function fdate(s){var p=String(s||"").split("-");return p.length===3?p[2]+"/"+p[1]:"";}
function addDays(n){var d=new Date();d.setDate(d.getDate()+n);return dstr(d);}
function storeSel(id,withAll,val){
  var o=withAll?'<option value="">Tất cả cửa hàng</option>':(id==="tStore"?'<option value="all"'+(val==="all"?" selected":"")+'>Toàn bộ cửa hàng</option>':"");
  STORES.slice().sort(function(a,b){return +a.id-+b.id;}).filter(function(s){return inScope(s.id);}).forEach(function(s){o+='<option value="'+s.id+'"'+(s.id===val?" selected":"")+'>'+esc(s.id+" - "+s.n)+'</option>';});
  return '<select id="'+id+'">'+o+'</select>';
}
var lastTab="tong-quan";
function roleText(){
  if(!realAdmin)return canEdit?"Chế độ ASM":"Chế độ quản lý cửa hàng";
  if(!viewAs)return "Chế độ ASM";
  if(viewAs==="default")return "Chế độ quản lý cửa hàng";
  return "Chế độ quản lý cửa hàng · "+(modeNames[viewAs]||(permDocs[viewAs]&&permDocs[viewAs].note)||"người đã chọn");
}
function updRole(){var r=document.getElementById("role");r.textContent=roleText();r.hidden=false;}
function setMode(v){
  viewAs=v;canEdit=realAdmin&&v==="";
  $("updBtn").hidden=!canEdit;if(!canEdit)$("updPanel").hidden=true;
  closeRoleMenu();updRole();editId="";route();
}
function closeRoleMenu(){var m=document.getElementById("roleMenu");if(m)m.hidden=true;var r=document.getElementById("role");if(r)r.setAttribute("aria-expanded","false");}
async function openRoleMenu(){
  var m=document.getElementById("roleMenu"),ids=Object.keys(permDocs);
  if(userNs&&ids.length){try{var p=await userNs.profiles(ids);ids.forEach(function(i){if(p[i]&&p[i].name)modeNames[i]=p[i].name;});}catch(e){}}
  function item(v,label){return '<button type="button" role="menuitemradio" aria-checked="'+(viewAs===v)+'" data-mode="'+esc(v)+'">'+esc(label)+'</button>';}
  var h=item("","Chế độ ASM")+item("default","Chế độ quản lý cửa hàng");
  if(ids.length){
    h+='<div class="rl">Xem như quản lý cụ thể</div>';
    ids.forEach(function(i){h+=item(i,(modeNames[i]||"Người dùng chưa rõ tên")+(permDocs[i].note?" · "+permDocs[i].note:""));});
  }
  h+='<div class="rn">Chế độ quản lý dùng đúng quyền đã phân. Thao tác hoàn thành công việc vẫn được lưu thật.</div>';
  m.innerHTML=h;m.hidden=false;document.getElementById("role").setAttribute("aria-expanded","true");
}
function applyNav(){
  document.querySelectorAll("#nav a[data-t]").forEach(function(a){a.hidden=!allowedTab(a.dataset.t);});
  document.getElementById("nav").hidden=(tab==="phan-quyen");
  document.getElementById("navPerm").hidden=!canEdit;
  document.getElementById("shell").classList.toggle("norail",!canEdit);
  if(tab!=="phan-quyen"&&tab!=="none")lastTab=tab;
  var hm=document.getElementById("railHome");hm.setAttribute("href","#"+lastTab);
  hm.setAttribute("aria-current",tab==="phan-quyen"?"false":"page");
  document.getElementById("navPerm").setAttribute("aria-current",tab==="phan-quyen"?"page":"false");
}
var TAB_NAMES={"tong-quan":"Tổng quan","cua-hang":"Cửa hàng","nhan-vien":"Nhân viên","cong-viec":"Công việc"};
function vPerm(){
  return '<h2 class="ptitle">Phân quyền</h2>'
   +'<section class="panel"><h2>Quản lý cửa hàng được xem và làm gì</h2><p class="sub2" style="margin:0">ASM luôn có đủ quyền. Mỗi người được chọn cửa hàng phụ trách, các mục được xem và có được đánh dấu hoàn thành công việc hay không. Người chưa có tên trong danh sách dùng quyền mặc định. Phân quyền này quyết định những gì trang hiển thị cho từng người. Muốn chặn hẳn người nào đó mở trang, anh bỏ họ khỏi mục Chia sẻ của Claude.</p></section>'
   +'<section class="panel"><h2>Quyền mặc định <small>cho người chưa được thêm bên dưới</small></h2><div id="pDef"></div></section>'
   +'<section class="panel"><h2>Thêm người</h2><div class="filters"><input type="text" id="pQ" placeholder="Tìm theo tên" autocomplete="off" style="flex:1 1 220px"></div><div id="pHits"><div class="empty">Gõ tên người đã được mời vào trang.</div></div></section>'
   +'<section class="panel"><h2>Người đã phân quyền <small id="pCnt"></small></h2><div id="pList"></div></section>';
}
function permEditor(pid,p,note){
  var all=p.stores==="all",sel=all?[]:(p.stores||[]),tabs=p.tabs||[];
  var h='<div class="pe" data-pid="'+esc(pid)+'">';
  if(pid!=="default")h+='<label>Ghi chú (ví dụ: QLCH 10022)<input type="text" data-f="note" value="'+esc(note||"")+'" maxlength="80"></label>';
  h+='<fieldset><legend>Cửa hàng được xem</legend><label class="chk"><input type="checkbox" data-f="all"'+(all?" checked":"")+'> Tất cả cửa hàng</label><div class="pst">';
  STORES.slice().sort(function(a,b){return +a.id-+b.id;}).forEach(function(x){
    h+='<label class="chk"><input type="checkbox" data-f="st" value="'+esc(x.id)+'"'+(all||sel.indexOf(x.id)>=0?" checked":"")+(all?" disabled":"")+'> '+esc(x.id+" - "+x.n)+'</label>';
  });
  h+='</div></fieldset><fieldset><legend>Mục được xem</legend><div class="tabs">';
  DEF_TABS.forEach(function(t){h+='<label class="chk"><input type="checkbox" data-f="tab" value="'+t+'"'+(tabs.indexOf(t)>=0?" checked":"")+'> '+TAB_NAMES[t]+'</label>';});
  h+='</div></fieldset><fieldset><legend>Thao tác</legend><label class="chk"><input type="checkbox" data-f="complete"'+(p.complete!==false?" checked":"")+'> Đánh dấu hoàn thành công việc</label></fieldset></div>';
  return h;
}
function collectPerm(pe){
  var q=function(sel){return [].slice.call(pe.querySelectorAll(sel));};
  var all=pe.querySelector('[data-f="all"]').checked,note=pe.querySelector('[data-f="note"]');
  return {stores:all?"all":q('[data-f="st"]:checked').map(function(i){return i.value;}),
    tabs:q('[data-f="tab"]:checked').map(function(i){return i.value;}),
    complete:pe.querySelector('[data-f="complete"]').checked,note:note?note.value.trim():""};
}
async function savePerm(pid,o){
  if(!db||!canEdit)return;
  o.updatedAt=new Date().toISOString();
  try{
    if(pid==="default"){delete o.note;await db.doc("perms/default").set(o);}
    else await db.doc("perms/"+pid).update(o);
    toast("Đã lưu phân quyền");
  }catch(e){toast("Chưa lưu được phân quyền. Cần quyền chỉnh sửa trang.");}
}
async function fillPerm(){
  var d=document.getElementById("pDef");if(!d)return;
  d.innerHTML=permEditor("default",permDefault||PERMDEF,"");
  var ids=Object.keys(permDocs),names={};
  if(userNs&&ids.length){try{names=await userNs.profiles(ids);}catch(e){}}
  var pl=document.getElementById("pList");if(!pl)return;
  function nm(id){return (names[id]&&names[id].name)||permDocs[id].note||"Người dùng chưa rõ tên";}
  ids.sort(function(a,b){return nm(a).localeCompare(nm(b),"vi");});
  document.getElementById("pCnt").textContent=ids.length?"("+ids.length+")":"";
  var h="";
  ids.forEach(function(id){var p=permDocs[id];
    h+='<div class="pcard"><div class="ph"><strong>'+esc((names[id]&&names[id].name)||"Người dùng chưa rõ tên")+(id===myUid?" (bạn)":"")+'</strong><button class="btn ghost" data-act="perm-del" data-id="'+esc(id)+'">Xóa</button></div>'
     +((p.stores!=="all"&&!(p.stores||[]).length)?'<div class="sub2" style="margin-bottom:10px;color:var(--bad)">Chưa chọn cửa hàng nào, người này chưa xem được dữ liệu cửa hàng.</div>':"")
     +permEditor(id,p,p.note)+'</div>';});
  pl.innerHTML=h||'<div class="empty">Chưa có ai. Tìm tên ở mục "Thêm người".</div>';
}
var pSearchT=null;
async function permSearch(){
  var el=document.getElementById("pHits"),q=document.getElementById("pQ");if(!el||!q)return;
  if(!userNs||typeof userNs.search!=="function"){el.innerHTML='<div class="empty">Chưa tìm được người trong tổ chức ở phiên này.</div>';return;}
  var r=[];try{r=await userNs.search(q.value.trim());}catch(e){}
  r=(r||[]).filter(function(h){return h&&h.id&&!permDocs[h.id]&&h.id!==myUid;}).slice(0,8);
  if(!r.length){el.innerHTML='<div class="empty">'+(q.value.trim()?"Không tìm thấy. Người đó cần được mời vào trang trước, bằng nút Chia sẻ của Claude.":"Gõ tên người đã được mời vào trang.")+'</div>';return;}
  el.innerHTML=r.map(function(h){return '<div class="hit"><span>'+esc(h.name||"Người dùng")+'</span><button class="btn ghost" data-act="perm-add" data-id="'+esc(h.id)+'">Thêm</button></div>';}).join("");
}
async function addPerm(id){
  if(!db||!canEdit||permDocs[id])return;
  var now=new Date().toISOString();
  try{await db.doc("perms/"+id).set({uid:id,stores:[],tabs:(permDefault&&permDefault.tabs?permDefault.tabs:DEF_TABS).slice(),complete:true,note:"",createdAt:now,updatedAt:now});toast("Đã thêm người. Chọn cửa hàng phụ trách cho họ.");}
  catch(e){toast("Chưa thêm được. Cần quyền chỉnh sửa trang.");}
}
function toast(msg){var t=document.getElementById("toast");t.textContent=msg;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(function(){t.hidden=true;},3000);}

function agg(list){
  var r={tg:0,cy:0,th:0,b0:0,b1:0,i0:0,i1:0};
  list.forEach(function(s){r.tg+=s.tg;r.cy+=s.cy;r.th+=s.th;r.b0+=s.b0;r.b1+=s.b1;r.i0+=s.i0*s.b0;r.i1+=s.i1*s.b1;});
  r.p=r.th/r.tg; r.yoy=r.th/r.cy-1; r.a0=(r.cy/r.b0); r.a1=r.th/r.b1; r.i0/=r.b0; r.i1/=r.b1;
  return r;
}
var ALL=agg(STORES);
function teamStores(t){return STORES.filter(function(s){return s.t===t&&inScope(s.id);});}
function bar(p,c){return '<div class="bar"><div class="t"><i class="'+c+'" style="width:'+Math.min(100,p*100)+'%"></i></div><span class="p num">'+pct(p,0)+'</span></div>';}

/* ---------- Tổng quan ---------- */
function d1Panel(){
  var h='<section class="panel"><h2>Doanh số ngày D-1</h2>';
  var ids=Object.keys(D1);
  if(!ids.length)return h+'<div class="empty">Chưa có dữ liệu. ASM bấm "Cập nhật số liệu" và chọn file có sheet D-1 để hiện ở đây.</div></section>';
  function mil(v){return (v/1e6).toLocaleString("vi-VN",{minimumFractionDigits:2,maximumFractionDigits:2})+" tr";}
  var rows=ids.map(function(k){return {id:k,th:D1[k][0],tg:D1[k][1],p:D1[k][0]/D1[k][1]};}).sort(function(a,b){return b.p-a.p;});
  var sumTh=0,sumTg=0;rows.forEach(function(r){sumTh+=r.th;sumTg+=r.tg;});
  var maxP=Math.max(1.1,rows[0].p*1.12),H=240,col={good:"var(--good)",warn:"var(--warn)",bad:"var(--bad)"};
  h+='<div class="sub2" style="margin:-4px 0 14px">Tổng khu vực <strong class="num">'+mil(sumTh)+'</strong> <span class="pill '+stat(sumTh/sumTg)+'">'+pct(sumTh/sumTg,1)+'</span></div>';
  h+='<div class="vplot" role="img" aria-label="Biểu đồ cột tỉ lệ hoàn thành doanh số ngày D-1 theo mã cửa hàng, xếp từ cao đến thấp"><div class="vline" style="top:'+(H*(1-1/maxP)).toFixed(1)+'px"><span>100%</span></div><div class="vcols">';
  rows.forEach(function(r){
    var hp=r.p/maxP*100;
    h+='<div class="vc" title="'+esc(r.id)+': '+mil(r.th)+' · '+pct(r.p,1)+' (target '+mil(r.tg)+')"><div class="vtop"><span class="vp num" style="bottom:calc('+hp.toFixed(2)+'% + 3px)">'+pct(r.p,0)+'</span><div class="vbar" style="height:'+hp.toFixed(2)+'%;background:'+col[stat(r.p)]+'"><span class="vv num">'+mil(r.th).replace(" tr","")+'</span></div></div><span class="cn num">'+esc(r.id)+'</span></div>';
  });
  h+='</div></div><div class="sub2" style="margin-top:10px">Chiều cao cột là tỉ lệ hoàn thành so với target ngày, xếp từ cao đến thấp. Số trong cột là doanh số đạt, tính bằng triệu đồng. Vạch đứt là 100% target. Cột xanh từ 95%, vàng từ 85% đến dưới 95%, đỏ dưới 85%.</div></section>';
  return h;
}
function vOverview(){
  var late=tasks.filter(isLate);
  var h='<section class="panel hero"><div class="herol"><div class="sq" role="img" aria-label="Đạt '+pct(ALL.p,1)+' target"><i style="height:'+Math.min(100,ALL.p*100)+'%"></i><b class="num">'+pct(ALL.p,1)+'</b><small>target</small></div><div>'
   +'<div class="lbl">Dự kiến doanh số tháng</div>'
   +'<div class="big num">'+money(ALL.th)+'<span>/ '+money(ALL.tg)+'</span></div>'
   +'<div class="sub2">Đạt <span class="num">'+pct(ALL.p,1)+'</span> target. So với cùng kỳ <span class="num '+cls(ALL.yoy)+'">'+spct(ALL.yoy,1)+'</span> ('+sgn(ALL.th-ALL.cy,money)+').</div>'
   +'</div></div><div class="mini">'
   +'<div><div class="lbl">AOV</div><div class="v num">'+n0(ALL.a1/1000)+'k</div><div class="sub2 num"><span class="'+sc(ALL.a1-ALL.a0)+'">'+spct(ALL.a1/ALL.a0-1,1)+'</span> so với cùng kỳ</div></div>'
   +'<div><div class="lbl">Số bill</div><div class="v num">'+n0(ALL.b1)+'</div><div class="sub2 num"><span class="'+sc(ALL.b1-ALL.b0)+'">'+spct(ALL.b1/ALL.b0-1,1)+' ('+sgn(ALL.b1-ALL.b0,n0)+')</span></div></div>'
   +'<div><div class="lbl">Item mỗi bill</div><div class="v num">'+ALL.i1.toLocaleString("vi-VN",{minimumFractionDigits:2,maximumFractionDigits:2})+'</div><div class="sub2 num"><span class="'+sc(ALL.i1-ALL.i0)+'">'+sgn(ALL.i1-ALL.i0,function(x){return x.toLocaleString("vi-VN",{minimumFractionDigits:2,maximumFractionDigits:2});})+'</span> so với cùng kỳ</div></div>'
   +'<div><div class="lbl">Việc quá hạn</div><div class="v num '+(tasksState==="ready"?(late.length?"dn":"up"):"")+'">'+(tasksState==="ready"?late.length:"–")+'</div></div>'
   +'</div></section>';
  h+='<div class="cols"><section class="panel"><h2>So sánh team</h2>';
  TEAMS.forEach(function(t){var a=agg(teamStores(t));
    h+='<div class="teamrow"><div class="h"><strong>Team '+t+'</strong><span class="sub2 num">'+money(a.th)+' / '+money(a.tg)+'</span></div>'
     +bar(a.p,stat(a.p))+'<div class="sub2">So với cùng kỳ <span class="num '+cls(a.yoy)+'">'+spct(a.yoy,1)+'</span> · '+teamStores(t).length+' cửa hàng</div></div>';});
  h+='</section>';
  var watch=STORES.slice().sort(function(a,b){return a.th/a.tg-b.th/b.tg;}).filter(function(s){return stat(s.th/s.tg)==="bad";}).slice(0,4);
  h+='<section class="panel"><h2>Cần chú ý</h2><ul class="alerts">';
  watch.forEach(function(s){var q=s.th/s.tg;
    h+='<li><div><strong>'+esc(s.n)+'</strong><div class="sub2">Team '+s.t+' · thiếu '+money(s.tg-s.th)+' so với target · cùng kỳ '+spct(s.th/s.cy-1,1)+'</div></div><span class="pill bad">'+pct(q,1)+'</span></li>';});
  late.slice(0,4).forEach(function(t){var s=byId[t.store];
    h+='<li><div><strong>'+esc(t.title)+'</strong><div class="sub2">'+esc(t.store==="all"?"Toàn bộ cửa hàng":(s?s.n:""))+' · hạn '+(t.dueTime?esc(t.dueTime)+" ":"")+fdate(effDue(t))+'</div></div><span class="pill bad">Quá hạn</span></li>';});
  if(!watch.length&&!late.length)h+='<li class="empty">Chưa có mục nào cần chú ý.</li>';
  h+='</ul></section></div>';
  h+=d1Panel();
  return h;
}

/* ---------- Cửa hàng ---------- */
function row(s){
  var q=s.th/s.tg,c=stat(q),y=s.th/s.cy-1,a=s.a1/s.a0-1;
  return '<tr><td><strong>'+esc(s.n)+'</strong><div class="sub2 num">'+s.id+'</div></td>'
   +'<td class="r num">'+money(s.th)+'</td><td class="r num">'+money(s.tg)+'</td>'
   +'<td>'+bar(q,c)+'<span class="pill '+c+'">'+STAT_TXT[c]+'</span></td>'
   +'<td class="r num">'+money(s.cy)+'</td>'
   +'<td class="r num '+cls(y)+'">'+spct(y,1)+'<div class="sub2">'+sgn(s.th-s.cy,money)+'</div></td>'
   +'<td class="r num">'+n0(s.b1)+'<div class="sub2 '+cls(s.b1-s.b0)+'">'+sgn(s.b1-s.b0,n0)+'</div></td>'
   +'<td class="r num">'+n0(s.a1/1000)+'k<div class="sub2 '+cls(a)+'">'+spct(a,1)+'</div></td>'
   +'<td class="r num">'+s.i1.toLocaleString("vi-VN",{minimumFractionDigits:2,maximumFractionDigits:2})+'<div class="sub2 '+cls(s.i1-s.i0)+'">'+sgn(s.i1-s.i0,function(x){return x.toLocaleString("vi-VN",{minimumFractionDigits:2,maximumFractionDigits:2});})+'</div></td></tr>';
}
function totalRow(label,a,c){
  var cc=stat(a.p);
  return '<tr class="'+c+'"><td>'+label+'</td><td class="r num">'+money(a.th)+'</td><td class="r num">'+money(a.tg)+'</td><td>'+bar(a.p,cc)+'</td><td class="r num">'+money(a.cy)+'</td>'
   +'<td class="r num '+cls(a.yoy)+'">'+spct(a.yoy,1)+'</td><td class="r num">'+n0(a.b1)+'</td><td class="r num">'+n0(a.a1/1000)+'k</td>'
   +'<td class="r num">'+a.i1.toLocaleString("vi-VN",{minimumFractionDigits:2,maximumFractionDigits:2})+'</td></tr>';
}
function vStores(){
  return '<section class="panel"><h2>Cửa hàng <small>thực hiện so với target và cùng kỳ</small></h2>'
   +'<div class="filters"><select id="tf0"><option value="">Cả hai team</option><option value="Supper">Team Supper</option><option value="Hero">Team Hero</option></select></div>'
   +'<div class="tw" id="storeT"></div></section>';
}
function fillStores(){
  var f=document.getElementById("tf0").value;
  var h='<table class="tsto"><thead><tr><th>Cửa hàng</th><th class="r">Thực hiện</th><th class="r">Target</th><th>% target</th><th class="r">Cùng kỳ</th><th class="r">Tăng/giảm</th><th class="r">Bill</th><th class="r">AOV</th><th class="r">Item/bill</th></tr></thead><tbody>';
  TEAMS.forEach(function(t){ if(f&&f!==t)return;
    var list=teamStores(t).sort(function(a,b){return b.th/b.tg-a.th/a.tg;});
    if(!list.length)return;
    h+=totalRow("Team "+t,agg(list),"team");
    list.forEach(function(s){h+=row(s);});
  });
  if(!f&&myPerm().stores==="all")h+=totalRow("Tổng khu vực",ALL,"sum");
  document.getElementById("storeT").innerHTML=h+'</tbody></table>';
}

/* ---------- Nhân viên ---------- */
function vStaff(){
  if(!ST.rows.length){
    return '<section class="panel"><h2>Nhân viên bán hàng</h2><div class="empty">'+(tasksState==="loading"?"Đang tải số liệu…":"Chưa có số liệu nhân viên."+(canEdit?" Bấm \"Cập nhật số liệu\" rồi chọn file KẾT QUẢ LÀM VIỆC NGÀY (.xlsx).":""))+'</div></section>';
  }
  var ids={};STORES.forEach(function(x){ids[x.id]=x.n;});Object.keys(ST.stores).forEach(function(k){if(!ids[k])ids[k]=ST.stores[k];});Object.keys(ids).forEach(function(k){if(!inScope(k))delete ids[k];});
  var so='<option value="">Tất cả cửa hàng</option>';
  Object.keys(ids).sort(function(a,b){return +a-+b;}).forEach(function(k){so+='<option value="'+esc(k)+'">'+esc(k+" - "+ids[k])+'</option>';});
  return '<section class="panel"><h2>Nhân viên bán hàng <small>kết quả làm việc theo ngày</small></h2>'
   +'<div class="filters"><label>Từ ngày<input type="date" id="stFrom" min="'+ST.min+'" max="'+ST.max+'"></label>'
   +'<label>Đến ngày<input type="date" id="stTo" min="'+ST.min+'" max="'+ST.max+'"></label>'
   +'<label>Cửa hàng<select id="stStore">'+so+'</select></label>'
   +'<label>Vị trí<select id="stRole"><option value="">Tất cả</option><option value="Nhân viên">Nhân viên</option><option value="Quản lý">Quản lý</option></select></label>'
   +'<label>Tìm nhân viên<input type="text" id="stQ" placeholder="Tên hoặc mã" autocomplete="off"></label></div>'
   +'<div class="pre" id="stPre"><button class="btn ghost" type="button" data-p="last">Ngày gần nhất</button><button class="btn ghost" type="button" data-p="7">7 ngày gần nhất</button><button class="btn ghost" type="button" data-p="month">Tháng gần nhất</button><button class="btn ghost" type="button" data-p="all">Tất cả</button></div>'
   +'<div id="stBody" style="margin-top:14px"></div></section>';
}
function shiftDay(s,n){var d=new Date(s+"T00:00:00Z");d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
function bindStaff(){
  if(!ST.rows.length)return;
  if(!stF.from||!stF.to){stF.from=ST.max;stF.to=ST.max;}
  function put(){$("stFrom").value=stF.from;$("stTo").value=stF.to;$("stStore").value=stF.store;$("stRole").value=stF.role;$("stQ").value=stF.q;}
  put();fillStaff();
  $("stFrom").addEventListener("change",function(e){stF.auto=false;stF.from=e.target.value||ST.min;if(stF.from>stF.to){stF.to=stF.from;$("stTo").value=stF.to;}fillStaff();});
  $("stTo").addEventListener("change",function(e){stF.auto=false;stF.to=e.target.value||ST.max;if(stF.to<stF.from){stF.from=stF.to;$("stFrom").value=stF.from;}fillStaff();});
  $("stStore").addEventListener("change",function(e){stF.store=e.target.value;fillStaff();});
  $("stRole").addEventListener("change",function(e){stF.role=e.target.value;fillStaff();});
  $("stQ").addEventListener("input",function(e){stF.q=e.target.value;fillStaff();});
  $("stPre").addEventListener("click",function(e){
    var b=e.target.closest("button[data-p]");if(!b)return;var p=b.dataset.p;stF.auto=(p==="last");
    if(p==="last"){stF.from=ST.max;stF.to=ST.max;}
    else if(p==="7"){stF.from=shiftDay(ST.max,-6);stF.to=ST.max;}
    else if(p==="month"){stF.from=ST.max.slice(0,8)+"01";stF.to=ST.max;}
    else{stF.from=ST.min;stF.to=ST.max;}
    put();fillStaff();
  });
  $("stBody").addEventListener("click",function(e){
    var th=e.target.closest("th[data-k]");if(!th)return;
    var k=th.dataset.k;if(stF.sort===k)stF.dir=-stF.dir;else{stF.sort=k;stF.dir=(k==="name"||k==="store"||k==="role")?1:-1;}
    fillStaff();
  });
}
var STC=[["name","Nhân viên",0],["store","Cửa hàng",0],["role","Vị trí",0],["rev","Doanh số",1],["h","Giờ công",1],["rph","DS/giờ công",1],["bill","Bill",1],["aov","AOV",1],["zalo","Zalo",1],["fash","Thời trang",1],["nimo","Nimo",1],["days","Ngày BC",1]];
function staffAgg(){
  var by={};
  ST.rows.forEach(function(r){
    if(r[0]<stF.from||r[0]>stF.to)return;
    if(stF.store&&r[1]!==stF.store)return;
    if(!inScope(r[1]))return;
    var e=by[r[2]];if(!e)e=by[r[2]]={code:r[2],rev:0,h:0,bill:0,zalo:0,fash:0,nimo:0,dates:{},stores:{}};
    e.h+=r[3];e.rev+=r[4];e.bill+=r[5];e.zalo+=r[6];e.fash+=r[7];e.nimo+=r[8];e.dates[r[0]]=1;e.stores[r[1]]=1;
  });
  var q=(stF.q||"").trim().toLowerCase(),out=[];
  Object.keys(by).forEach(function(c){
    var e=by[c],i=ST.emps[c]||[c,Object.keys(e.stores)[0]||"",""];
    e.name=i[0]||c;e.store=Object.keys(e.stores).sort().join(", ");e.role=i[2]||"";
    if(stF.role&&e.role!==stF.role)return;
    if(q&&e.name.toLowerCase().indexOf(q)<0&&c.toLowerCase().indexOf(q)<0)return;
    e.days=Object.keys(e.dates).length;e.rph=e.h>0?e.rev/e.h:0;e.aov=e.bill>0?e.rev/e.bill:0;out.push(e);
  });
  return out;
}
function fillStaff(){
  var el=$("stBody");if(!el)return;
  var list=staffAgg(),k=stF.sort,d=stF.dir;
  list.sort(function(a,b){
    var x=a[k],y=b[k],c=(typeof x==="string")?x.localeCompare(y,"vi"):(x-y);
    return c?c*d:a.name.localeCompare(b.name,"vi");
  });
  var T={rev:0,h:0,bill:0,zalo:0,fash:0,nimo:0};list.forEach(function(e){for(var z in T)T[z]+=e[z];});
  var have={};list.forEach(function(e){have[e.code]=1;});
  var missing=0;Object.keys(ST.emps).forEach(function(c){var i=ST.emps[c];if(have[c])return;if(!inScope(i[1]))return;if(stF.store&&i[1]!==stF.store)return;if(stF.role&&i[2]!==stF.role)return;missing++;});
  var span=stF.from===stF.to?fdmy(stF.from):fdmy(stF.from)+" – "+fdmy(stF.to);
  var h='<div class="lbl" style="margin-bottom:10px">'+esc(span)+'</div><div class="kp">'
   +kpi("Nhân viên có báo cáo",n0(list.length))+kpi("Doanh số",n0(T.rev))+kpi("Giờ công",n1(T.h))+kpi("DS / giờ công",n0(T.h>0?T.rev/T.h:0))
   +kpi("Số bill",n0(T.bill))+kpi("AOV",n0(T.bill>0?T.rev/T.bill:0))+kpi("Zalo",n0(T.zalo))+'</div>';