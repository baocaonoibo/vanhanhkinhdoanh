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
var doStore=ls("do")||"",comps={},editId="",doSel={},ownSt="";
/* Cửa hàng đang chọn ở từng công việc: mỗi việc độc lập. Mặc định "Chọn cửa hàng" cho cả ASM và QLCH. */
function selFor(t){if(t.store!=="all")return t.store;if(doSel[t.id]!==undefined)return doSel[t.id];return "";}
var DEF_TABS=["tong-quan","cua-hang","nhan-vien","van-hanh","cong-viec"],PERMDEF={tabs:DEF_TABS.slice(),stores:"all",complete:true};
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
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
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
function waivedAt(t,s,k){var m=comps[t.id];return !!(m&&m[s]&&m[s]["w-"+k]);}
function doneLateAt(t,s,k){var m=comps[t.id],v=m&&m[s]&&m[s][k];v=v&&v.at;if(!v||waivedAt(t,s,k))return false;var d=new Date(v);if(isNaN(d))return false;return d>atTime(pdate(isRule(t)?k:t.due),t.dueTime);}
function lateDoneCount(t){var k=compKey(t),n=0;targets(t).forEach(function(s){if(doneLateAt(t,s,k))n++;});return n;}
function lateAny(t){return isLate(t)||lateDoneCount(t)>0;}
function doneCount(t){var k=compKey(t),n=0;targets(t).forEach(function(s){if(isDoneAt(t,s,k))n++;});return n;}
function scopeTargets(t){return targets(t).filter(inScope);}
function visTask(t){return t.store==="all"||inScope(t.store);}
function taskDone(t){var tg=scopeTargets(t);if(!tg.length)return true;var k=compKey(t);return tg.every(function(s){return isDoneAt(t,s,k);});}
/* Việc tuần hoặc tháng mà ngày làm của kỳ này chưa tới */
function pendToday(t){return !taskDone(t)&&(effDue(t)===dstr(new Date())||isLate(t));}
function refreshTasks(){
  if(tab==="cong-viec"){if(sub==="thong-ke")fillStats();else if(sub==="lich-su")fillHist();else if(sub==="rut-gon")fillBrief();else if(sub)fillTasks();else render();}
  else if(tab==="tong-quan")render();
}
function notYet(t){return isRule(t)&&!t.daily&&occDate(t)>dstr(new Date());}
function atLabel(t,sid,key){
  var m=comps[t.id],v=m&&m[sid]&&m[sid][key],d=v&&v.at?new Date(v.at):null;
  if(!d||isNaN(d.getTime()))return "";
  return " lúc "+pad(d.getHours())+":"+pad(d.getMinutes())+" ngày "+pad(d.getDate())+"/"+pad(d.getMonth()+1)+"/"+d.getFullYear();
}
function storeChips(t){
  var tg=targets(t).filter(inScope),k=compKey(t),d=effDue(t),now=new Date(),over=!!d&&(d+"T"+(t.dueTime||"23:59"))<(dstr(now)+"T"+pad(now.getHours())+":"+pad(now.getMinutes()));
  var byId={};STORES.forEach(function(x){byId[x.id]=x;});
  var sel=selFor(t);
  var h='<div class="sc" role="group" aria-label="Tình trạng theo cửa hàng">';
  tg.slice().sort(function(a,b){return +a-+b;}).forEach(function(sid){
    var done=isDoneAt(t,sid,k),lt=done&&doneLateAt(t,sid,k),c,mk,txt;
    if(done){c=lt?"lt":"ok";mk=lt?"✓ trễ":"✓";txt=(lt?"Hoàn thành trễ":"Đã hoàn thành")+atLabel(t,sid,k)+(waivedAt(t,sid,k)?" (đã xóa trễ hạn)":"");}
    else if(over&&waivedAt(t,sid,k)){c="wv";mk="⊘";txt="Chưa hoàn thành, đã xóa trễ hạn";}
    else if(over){c="no";mk="✕";txt="Chưa hoàn thành, đã quá hạn";}
    else{c="wt";mk="–";txt="Chưa hoàn thành, chưa tới hạn";}
    var nm=byId[sid]?byId[sid].n:"";
    h+='<button type="button" class="'+c+(sid===sel?" on":"")+'" data-act="pickstore" data-store="'+esc(sid)+'" data-id="'+esc(t.id)+'" data-info="'+esc(sid+" - "+nm+": "+txt)+'" title="'+esc(sid+" - "+nm+": "+txt)+'" aria-label="'+esc(sid+": "+txt)+'">'+esc(sid)+" "+mk+'</button>';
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
  var kk=compKey(t);if(!scopeTargets(t).some(function(s){return !isDoneAt(t,s,kk)&&!waivedAt(t,s,kk);}))return false;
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
  document.querySelectorAll("#nav a[data-t],#navMenu a[data-t],#navMenuOps a[data-t]").forEach(function(a){a.hidden=!allowedTab(a.dataset.t);});
  document.getElementById("navOps").hidden=!allowedTab("van-hanh");
  document.getElementById("navSales").hidden=!(allowedTab("cua-hang")||allowedTab("nhan-vien"));
  if(typeof closeNavMenu==="function")closeNavMenu();
  document.getElementById("nav").hidden=(tab==="phan-quyen");
  document.getElementById("navPerm").hidden=!canEdit;
  document.getElementById("shell").classList.toggle("norail",!canEdit);
  if(tab!=="phan-quyen"&&tab!=="none")lastTab=tab;
  var hm=document.getElementById("railHome");hm.setAttribute("href","#"+lastTab);
  hm.setAttribute("aria-current",tab==="phan-quyen"?"false":"page");
  document.getElementById("navPerm").setAttribute("aria-current",tab==="phan-quyen"?"page":"false");
}
var TAB_NAMES={"tong-quan":"Tổng quan","cua-hang":"Cửa hàng","nhan-vien":"Nhân viên","van-hanh":"Vận hành","cong-viec":"Công việc"};
function vPerm(){
  return '<h2 class="ptitle">Phân quyền</h2>'
   +'<section class="panel"><h2>Quản lý cửa hàng được xem và làm gì</h2><p class="sub2" style="margin:0">ASM luôn có đủ quyền. Mỗi người được chọn cửa hàng phụ trách, các mục được xem và có được đánh dấu hoàn thành công việc hay không. Người chưa có tên trong danh sách dùng quyền mặc định. Phân quyền này quyết định những gì trang hiển thị cho từng người. Muốn chặn hẳn người nào đó mở trang, anh bỏ họ khỏi mục Chia sẻ của Claude.</p></section>'
   +'<section class="panel"><h2>Quyền mặc định <small>cho người chưa được thêm bên dưới</small></h2><div id="pDef"></div></section>'
   +vPwPanel()
   +'<section class="panel"><h2>Thêm người</h2><div class="filters"><input type="text" id="pQ" placeholder="Tìm theo tên" autocomplete="off" style="flex:1 1 220px"></div><div id="pHits"><div class="empty">Gõ tên người đã được mời vào trang.</div></div></section>'
   +'<section class="panel"><h2>Người đã phân quyền <small id="pCnt"></small></h2><div id="pList"></div></section>';
}
function vPwPanel(){
  return '<section class="panel"><h2>Đổi mật khẩu tài khoản <small>ASM đổi trực tiếp, không cần email hay số điện thoại</small></h2><div class="pwf">'
   +'<label>Tài khoản<select id="pwUser"><option value="">Đang tải danh sách…</option></select></label>'
   +'<label>Mật khẩu mới<input type="password" id="pwNew" autocomplete="new-password" placeholder="Ít nhất 8 ký tự"></label>'
   +'<label>Nhập lại mật khẩu mới<input type="password" id="pwNew2" autocomplete="new-password"></label>'
   +'<label class="chk"><input type="checkbox" id="pwShow"> Hiện mật khẩu</label>'
   +'<div><button type="button" class="btn" id="pwGo">Đổi mật khẩu</button></div><div class="sub2" id="pwMsg" role="status"></div></div></section>';
}
async function fillPwUsers(){
  var sel=document.getElementById("pwUser");if(!sel||sel.dataset.ok)return;
  var sb=window.supabaseClient;
  if(!sb||!sb.functions){sel.innerHTML='<option value="">Chỉ dùng được trên trang chạy với Supabase</option>';return;}
  var r=null;try{r=await sb.from("profiles").select("id, full_name, email, role").order("email");}catch(e){}
  if(!r||r.error||!r.data){sel.innerHTML='<option value="">Chưa tải được danh sách tài khoản</option>';return;}
  sel.innerHTML='<option value="">Chọn tài khoản…</option>'+r.data.map(function(u){return '<option value="'+esc(u.id)+'">'+esc((u.email||u.id)+(u.full_name?" - "+u.full_name:"")+(u.role?" ("+u.role+")":""))+'</option>';}).join("");
  sel.dataset.ok="1";
}
async function pwGo(b){
  if(!canEdit)return;
  var msg=document.getElementById("pwMsg"),sel=document.getElementById("pwUser"),p1=document.getElementById("pwNew"),p2=document.getElementById("pwNew2");
  if(!msg||!sel||!p1||!p2)return;
  function say(t,bad){msg.textContent=t;msg.style.color=bad?"var(--bad)":"var(--good)";}
  function reset(){delete b.dataset.armed;b.textContent="Đổi mật khẩu";b.disabled=false;}
  if(!sel.value){say("Chọn tài khoản cần đổi mật khẩu.",1);return;}
  if(p1.value.length<8){say("Mật khẩu mới cần ít nhất 8 ký tự.",1);return;}
  if(p1.value!==p2.value){say("Hai lần nhập mật khẩu chưa giống nhau.",1);return;}
  if(!b.dataset.armed){
    b.dataset.armed="1";b.textContent="Bấm lại để xác nhận";
    say("Sẽ đổi mật khẩu của: "+sel.options[sel.selectedIndex].text,0);msg.style.color="var(--fg)";
    setTimeout(function(){if(b.isConnected&&b.dataset.armed)reset();},5000);return;
  }
  b.disabled=true;b.textContent="Đang đổi…";
  var sb=window.supabaseClient,who=sel.options[sel.selectedIndex].text;
  try{
    var res=await sb.functions.invoke("admin-set-password",{body:{user_id:sel.value,password:p1.value}});
    if(res.error){say("Chưa kết nối được máy chủ. Kiểm tra hàm admin-set-password đã được triển khai trên Supabase (đúng dự án đang dùng).",1);}
    else if(res.data&&res.data.error){say(res.data.error,1);}
    else if(res.data&&res.data.ok){say("Đã đổi mật khẩu của "+who+". Gửi mật khẩu mới cho người đó.",0);p1.value="";p2.value="";toast("Đã đổi mật khẩu");}
    else say("Máy chủ không trả kết quả rõ ràng. Thử lại sau.",1);
  }catch(e){say("Chưa đổi được mật khẩu. Thử lại sau.",1);}
  reset();
}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#pwGo");if(b)pwGo(b);});
document.addEventListener("change",function(e){if(e.target&&e.target.id==="pwShow"){var t=e.target.checked?"text":"password";["pwNew","pwNew2"].forEach(function(i){var x=document.getElementById(i);if(x)x.type=t;});}});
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
  fillPwUsers();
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
function toast(msg,ms){var t=document.getElementById("toast");t.textContent=msg;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(function(){t.hidden=true;},ms||3000);}

function agg(list){
  var r={tg:0,cy:0,th:0,b0:0,b1:0,i0:0,i1:0};
  list.forEach(function(s){r.tg+=s.tg;r.cy+=s.cy;r.th+=s.th;r.b0+=s.b0;r.b1+=s.b1;r.i0+=s.i0*s.b0;r.i1+=s.i1*s.b1;});
  r.p=r.th/r.tg; r.yoy=r.th/r.cy-1; r.a0=(r.cy/r.b0); r.a1=r.th/r.b1; r.i0/=r.b0; r.i1/=r.b1;
  return r;
}
var ALL=agg(STORES);
function teamStores(t){return STORES.filter(function(s){return s.t===t&&inScope(s.id);});}
/* So sánh team ở Tổng quan: toàn khu vực, cả ASM và quản lý cửa hàng đều xem được */
function teamAll(t){return STORES.filter(function(s){return s.t===t;});}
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
  TEAMS.forEach(function(t){var a=agg(teamAll(t));
    h+='<div class="teamrow"><div class="h"><strong>Team '+t+'</strong><span class="sub2 num">'+money(a.th)+' / '+money(a.tg)+'</span></div>'
     +bar(a.p,stat(a.p))+'<div class="sub2">So với cùng kỳ <span class="num '+cls(a.yoy)+'">'+spct(a.yoy,1)+'</span> · '+teamAll(t).length+' cửa hàng</div></div>';});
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
    var whole=teamAll(t);
    if(!whole.length)return;
    h+=totalRow("Team "+t,agg(whole),"team");
    list.forEach(function(s){h+=row(s);});
  });
  if(!f)h+=totalRow("Tổng khu vực",ALL,"sum");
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
  if(!list.length){el.innerHTML=h+'<div class="empty">Không có báo cáo nào khớp bộ lọc.</div>';return;}
  h+='<div class="tw"><table class="tst" style="min-width:1040px"><thead><tr><th class="r">#</th>';
  STC.forEach(function(c){h+='<th class="sth'+(c[2]?' r':'')+'" data-k="'+c[0]+'"'+(stF.sort===c[0]?' aria-sort="'+(stF.dir>0?"ascending":"descending")+'"':"")+'>'+c[1]+(stF.sort===c[0]?(stF.dir>0?" ▲":" ▼"):"")+'</th>';});
  h+='</tr></thead><tbody>';
  var avgRev=list.length?T.rev/list.length:0,avgRph=T.h>0?T.rev/T.h:0,avgAov=T.bill>0?T.rev/T.bill:0;
  function tone(v,avg){if(!(avg>0)||!(v>0))return v>0?"":"cz";var r=v/avg;return r>=1?"cg":r>=0.8?"cw":"cb";}
  function cell(v,cls,txt){return '<td class="r num '+(cls||"")+'">'+txt+'</td>';}
  function zero(v,txt,bold){return cell(v,v>0?(bold?"":""):"cz",txt);}
  list.forEach(function(e,i){
    h+='<tr><td class="r num rk'+(i<3&&stF.sort==="rev"&&stF.dir<0?" rk1":"")+'">'+(i+1)+'</td><td class="stn"><strong>'+esc(e.name)+'</strong><small>'+esc(e.code)+'</small></td><td>'+esc(e.store)+'</td><td'+(e.role==="Quản lý"?' style="font-weight:700"':"")+'>'+esc(e.role)+'</td>'
     +cell(e.rev,tone(e.rev,avgRev)||"",n0(e.rev))
     +zero(e.h,n1(e.h))
     +cell(e.rph,tone(e.rph,avgRph),n0(e.rph))
     +zero(e.bill,n0(e.bill))
     +cell(e.aov,tone(e.aov,avgAov),n0(e.aov))
     +zero(e.zalo,n0(e.zalo))+zero(e.fash,n0(e.fash))+zero(e.nimo,n0(e.nimo))
     +'<td class="r num">'+e.days+'</td></tr>';
  });
  h+='<tr class="stT"><td></td><td>Tổng cộng</td><td></td><td></td><td class="r num">'+n0(T.rev)+'</td><td class="r num">'+n1(T.h)+'</td><td class="r num">'+n0(avgRph)+'</td><td class="r num">'+n0(T.bill)+'</td><td class="r num">'+n0(avgAov)+'</td><td class="r num">'+n0(T.zalo)+'</td><td class="r num">'+n0(T.fash)+'</td><td class="r num">'+n0(T.nimo)+'</td><td></td></tr>';
  h+='</tbody></table></div><div class="sub2" style="margin-top:10px">'+(missing?missing+' nhân sự trong danh sách chưa có báo cáo trong khoảng này. ':"")
   +'Doanh số cộng tất cả báo cáo của từng mã nhân viên trong khoảng ngày, giống sheet BẢNG CHỈ SỐ. Màu so với mức trung bình của bảng: xanh đạt hoặc vượt, vàng từ 80% đến dưới 100%, đỏ dưới 80% (áp dụng cho Doanh số, DS/giờ công và AOV).'+(ST.info&&ST.info.at?' Cập nhật '+fdt(ST.info.at)+'.':"")+'</div>';
  el.innerHTML=h;
}
function kpi(l,v){return '<div><div class="lbl">'+l+'</div><div class="v num">'+v+'</div></div>';}
function fdmy(s){var p=String(s||"").split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:"";}
function n1(v){return v.toLocaleString("vi-VN",{minimumFractionDigits:0,maximumFractionDigits:1});}

/* ---------- Công việc ---------- */
var KIND={"dinh-ki":"Công việc định kì","phat-sinh":"Công việc phát sinh","thong-ke":"Thống kê hiệu suất công việc","lich-su":"Lịch sử hoàn thành","rut-gon":"Danh sách công việc rút gọn"};
var KIND_DESC={"dinh-ki":"Việc lặp lại theo chu kỳ của khu vực.","phat-sinh":"Việc giao thêm khi có yêu cầu đột xuất."};
function safeUrl(u){u=String(u||"").trim();return /^https?:\/\/\S+$/i.test(u)?u:"";}
function linkBox(t){
  var u=safeUrl(t.link);
  return u?'<div class="lk"><a class="lkopen" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">Mở link công việc</a></div>':"";
}
function kindOf(t){return t.kind||"phat-sinh";}
function vTasks(){
  if(!sub){
    var c='<div class="cols">';
    ["dinh-ki","phat-sinh"].forEach(function(k){
      var mine=tasks.filter(function(t){return kindOf(t)===k&&visTask(t);}),n=mine.filter(function(t){return !taskDone(t);}).length,pl;
      if(tasksState==="loading")pl='<span class="pill mute">Đang tải…</span>';
      else if(tasksState!=="ready")pl='<span class="pill mute">–</span>';
      else if(!mine.length)pl='<span class="pill mute">Chưa có việc</span>';
      else if(!n)pl='<span class="pill good">Hoàn thành</span>';
      else{var td=dstr(new Date()),nt=mine.filter(pendToday).length;
        pl='<div class="cnt"><span class="pill '+(nt?"acc":"good")+'">'+nt+' công việc chưa xong hôm nay</span><span class="pill mute">'+n+' công việc chưa xong tất cả</span></div>';}
      c+='<a class="choice" href="#cong-viec-'+k+'"><h2>'+KIND[k]+'</h2><p>'+KIND_DESC[k]+'</p>'+pl+'</a>';
    });
    c+='</div><div class="cols" style="margin-top:14px"><a class="choice" href="#cong-viec-lich-su"><h2>Lịch sử hoàn thành</h2><p>Xem lại việc định kì và việc phát sinh của khu vực và từng cửa hàng theo khoảng ngày, kèm tình trạng hoàn thành.</p></a>'
     +'<a class="choice" href="#cong-viec-thong-ke"><h2>Thống kê hiệu suất công việc</h2><p>Hoàn thành, chưa hoàn thành và đã trễ của từng cửa hàng và toàn khu vực, theo ngày hoặc khoảng thời gian.</p></a></div>'
     +(canEdit?'<div style="margin-top:14px"><a class="choice" href="#cong-viec-rut-gon"><h2>Danh sách công việc rút gọn</h2><p>Bảng gọn: tên việc, thời hạn, chu kỳ và cửa hàng thực hiện.</p></a></div>':"");
    return c;
  }
  if(sub==="thong-ke")return vStats();
  if(sub==="lich-su")return vHistory();
  if(sub==="rut-gon")return canEdit?vBrief():'<div style="margin-bottom:6px"><a class="back" href="#cong-viec">← Công việc</a></div><div class="empty">Mục này chỉ dành cho ASM.</div>';
  var et=editId?tasks.filter(function(x){return x.id===editId&&kindOf(x)===sub;})[0]:null;
  var h='<div style="margin-bottom:6px"><a class="back" href="#cong-viec">← Công việc</a></div><h2 class="ptitle">'+KIND[sub]+'</h2>';
  if(canEdit){
    h+='<section class="panel" id="formPanel"><h2>'+(et?"Chỉnh sửa công việc":"Giao việc mới")+'</h2><form class="form'+(sub==="dinh-ki"?" form6":"")+'" id="tf">'
     +'<label class="full">Nội dung<input type="text" id="tTitle" maxlength="140" required placeholder="Ví dụ: Sắp xếp lại khu trưng bày hàng mới"></label>'
     +'<label>Cửa hàng'+storeSel("tStore",false,"all")+'</label>'
     +(sub==="dinh-ki"?'<label>Ngày'+dySelect()+'</label>'+wdSelect()+mdSelect():'<label>Ngày<input type="date" id="tDue" value="'+addDays(3)+'"></label>')
     +'<label>Giờ<input type="time" id="tTime" value="17:00"></label>'
     +'<label>Mức độ<select id="tPri"><option value="tb" selected>Bình thường</option><option value="cao">Ưu tiên cao</option></select></label>'
     +'<label class="full">Link công việc<input type="text" id="tLink" maxlength="500" placeholder="Dán link nếu có (bắt đầu bằng http:// hoặc https://)" autocomplete="off"></label>'
     +'<label class="full">Ghi chú<textarea id="tNote" rows="2" maxlength="400" placeholder="Yêu cầu cụ thể, số liệu cần báo lại"></textarea></label>'
     +'<div class="full"><button class="btn" type="submit">'+(et?"Lưu thay đổi":"Giao việc")+'</button>'+(et?' <button class="btn ghost" type="button" data-act="cancel-edit">Hủy</button>':"")+'</div></form></section>';
  }
  h+='<section class="panel"><h2>'+(sub==="dinh-ki"?"Danh sách việc định kì":"Danh sách việc phát sinh")+'</h2><div class="filters">'
   +'<select id="tfd" aria-label="Chọn công việc theo ngày"><option value="today" selected>Công việc hôm nay</option><option value="all">Tất cả công việc</option></select>'
   +storeSel("tfs",true,myStore)
   +'<select id="tfst"><option value="">Mọi trạng thái</option><option value="open" selected>Chưa xong</option><option value="late">Đã trễ</option><option value="xong">Hoàn thành</option></select>'
   +'</div>'+'<div id="taskList"></div></section>';
  return h;
}
function fillTasks(){
  var el=document.getElementById("taskList"); if(!el)return;
  if(tasksState==="loading"){el.innerHTML='<div class="empty">Đang tải công việc…</div>';return;}
  if(tasksState==="off"){el.innerHTML='<div class="empty">Cần đăng nhập để xem và cập nhật công việc.</div>';return;}
  if(tasksState==="error"){el.innerHTML='<div class="empty">Chưa tải được công việc. Tải lại trang để thử lại.</div>';return;}
  var fs=document.getElementById("tfs").value, fst=document.getElementById("tfst").value, fd=document.getElementById("tfd").value, today=dstr(new Date());
  var list=tasks.filter(function(t){
    if(kindOf(t)!==sub||!visTask(t))return false;
    if(fd==="today"&&effDue(t)!==today&&!isLate(t))return false;
    if(fs&&t.store!==fs&&t.store!=="all")return false;
    if(fst==="late")return lateAny(t);
    if(fst==="open")return !taskDone(t);
    return !fst||(fst==="xong"&&taskDone(t));
  }).sort(function(a,b){return ((effDue(a)||"9")+(a.dueTime||"23:59")).localeCompare((effDue(b)||"9")+(b.dueTime||"23:59"));});
  if(!list.length){el.innerHTML='<div class="empty">'+(canEdit?"Không có công việc nào khớp bộ lọc. Chọn \"Tất cả công việc\" để xem toàn bộ.":"Không có công việc nào khớp bộ lọc. Chọn \"Tất cả công việc\" để xem toàn bộ.")+'</div>';return;}
  var h="";
  list.forEach(function(t){
    var s=byId[t.store],late=isLate(t),tot=targets(t).length,dn=doneCount(t),sel=selFor(t),
        isDone=(sel==="__all"&&canEdit)?taskDone(t):isDoneAt(t,sel,compKey(t));
    h+='<div class="task" data-id="'+esc(t.id)+'"><div class="h"><strong>'+esc(t.title)+'</strong><span class="meta">'
     +'<span class="pill '+(dn>=tot?"good":dn?"warn":"mute")+'">'+dn+'/'+tot+' cửa hàng hoàn thành</span>'
     +'<span class="pill '+(t.priority==="cao"?"bad":t.priority==="thap"?"mute":"acc")+'">'+esc(PRI[t.priority]||"Bình thường")+'</span>'
     +(late?'<span class="pill bad">Quá hạn</span>':(lateDoneCount(t)?'<span class="pill warn">Hoàn thành trễ'+(targets(t).length>1?' ('+lateDoneCount(t)+')':'')+'</span>':""))+'</span></div>'
     +'<div class="meta"><span>'+esc(t.store==="all"?"Toàn bộ cửa hàng":(s?s.n+" · Team "+s.t:""))+'</span><span>Hạn <span class="num">'+(t.dueTime?esc(t.dueTime)+" ":"")+fdate(effDue(t))+'</span></span>'+(ruleLabel(t)?'<span class="pill mute">'+esc(ruleLabel(t))+'</span>':"")+'</div>'
     +(t.note?'<div class="note">'+esc(t.note)+'</div>':"")
     +(canEdit?storeChips(t):"")
     +linkBox(t);
    var pfS=(sel&&sel!=="__all")?sel:"",pfV=pfS?proofOf(t,pfS):"",pfU=safeUrl(pfV);
    if(canDo())h+='<div class="pf"><input type="text" class="pfin" id="pf_'+esc(t.id)+'" data-s="'+esc(sel||"")+'" data-sv="'+esc(pfV)+'" aria-label="Link nghiệm thu (nếu có)" placeholder="Link nghiệm thu (nếu có)" maxlength="500" autocomplete="off" value="'+esc(pfV)+'">'+(pfU?'<a class="lkopen" href="'+esc(pfU)+'" target="_blank" rel="noopener noreferrer">Mở link nghiệm thu</a>':"")+'</div>';
    else if(pfU)h+='<div class="pf"><a class="lkopen" href="'+esc(pfU)+'" target="_blank" rel="noopener noreferrer">Mở link nghiệm thu</a></div>';
    h+='<div class="acts">';
    if(t.store==="all"&&canDo()){
      h+='<select class="csel" aria-label="Cửa hàng hoàn thành"><option value="">Chọn cửa hàng</option>'+(canEdit?'<option value="__all"'+(sel==="__all"?" selected":"")+'>Toàn bộ cửa hàng</option>':"");
      STORES.slice().sort(function(a,b){return +a.id-+b.id;}).filter(function(x){return inScope(x.id);}).forEach(function(x){h+='<option value="'+esc(x.id)+'"'+(x.id===sel?" selected":"")+'>'+esc(x.id+" - "+x.n)+'</option>';});
      h+='</select>';
    }
    if(canDo())h+='<button class="btn ghost" data-act="done" data-id="'+esc(t.id)+'" aria-pressed="'+isDone+'">Hoàn thành</button>';
    if(!canEdit&&sel&&sel!=="__all"&&isDoneAt(t,sel,compKey(t))){var dl=doneLateAt(t,sel,compKey(t)),al=atLabel(t,sel,compKey(t));if(al)h+='<span class="dtime'+(dl?" lt":"")+'">'+(dl?"Hoàn thành trễ":"Đã hoàn thành")+esc(al)+'</span>';}
    else h+='<span class="sub2">Chỉ xem</span>';
    if(canEdit)h+='<button class="btn ghost" data-act="del" data-id="'+esc(t.id)+'">Xóa</button><button class="btn ghost" data-act="edit" data-id="'+esc(t.id)+'">Chỉnh sửa</button>';
    h+='</div></div>';
  });
  var keepPf={};el.querySelectorAll(".pfin").forEach(function(i){if(i.value!==i.getAttribute("data-sv"))keepPf[i.id]={s:i.getAttribute("data-s"),v:i.value};});
  el.innerHTML=h;
  Object.keys(keepPf).forEach(function(k){var i=document.getElementById(k);if(i&&i.getAttribute("data-s")===keepPf[k].s)i.value=keepPf[k].v;});
}
var tlF={from:"",to:""},histRows=[];
/* Xem lại công việc trong khoảng ngày: mỗi lần đến hạn của một việc là một dòng, kèm tình trạng từng cửa hàng */
function fillHistory(el,fs,fst,kind){
  var today=dstr(new Date()),now=new Date();
  if(!tlF.to)tlF.to=today;
  if(!tlF.from)tlF.from=dstr(new Date(now.getFullYear(),now.getMonth(),now.getDate()-1));
  var rows=[];
  tasks.forEach(function(t){
    if((kind&&kindOf(t)!==kind)||!visTask(t))return;
    if(fs&&t.store!=="all"&&t.store!==fs)return;
    occList(t,tlF.from,tlF.to).forEach(function(d){
      var key=isRule(t)?d:"x",over=atTime(pdate(d),t.dueTime)<now;
      var tg=targets(t).filter(inScope).filter(function(sid){return !fs||sid===fs;}).sort(function(a,b){return +a-+b;});
      if(!tg.length)return;
      var sts=tg.map(function(sid){
        if(isDoneAt(t,sid,key)){
          var cv=comps[t.id]&&comps[t.id][sid]&&comps[t.id][sid][key],cd=cv&&cv.at?new Date(cv.at):null,ct2="";
          if(cd&&!isNaN(cd.getTime()))ct2=pad(cd.getHours())+":"+pad(cd.getMinutes())+" "+pad(cd.getDate())+"/"+pad(cd.getMonth()+1);
          return {sid:sid,c:doneLateAt(t,sid,key)?"lt":"ok",at:ct2,w:waivedAt(t,sid,key)};
        }
        return {sid:sid,c:over?(waivedAt(t,sid,key)?"wv":"no"):"wt"};
      });
      var nd=sts.filter(function(x){return x.c==="ok"||x.c==="lt";}).length,nl=sts.filter(function(x){return x.c==="lt"||x.c==="no";}).length;
      if(fst==="open"&&nd===sts.length)return;
      if(fst==="late"&&!nl)return;
      if(fst==="xong"&&nd!==sts.length)return;
      rows.push({t:t,d:d,key:key,sts:sts,nd:nd,nl:nl});
    });
  });
  rows.sort(function(a,b){return (b.d+(b.t.dueTime||"23:59")).localeCompare(a.d+(a.t.dueTime||"23:59"));});
  var span=tlF.from===tlF.to?fdmy(tlF.from):fdmy(tlF.from)+" – "+fdmy(tlF.to);
  histRows=rows;
  if(!rows.length){el.innerHTML='<div class="empty">Không có công việc nào trong khoảng '+esc(span)+' khớp bộ lọc.</div>';return;}
  var tot=0,dn=0,lt=0,no=0;
  rows.forEach(function(r){r.sts.forEach(function(x){tot++;if(x.c==="ok"||x.c==="lt")dn++;if(x.c==="lt")lt++;if(x.c==="no")no++;});});
  var cap=300,shown=rows.slice(0,cap);
  var h='<div class="lbl" style="margin-bottom:8px">'+esc(span)+' · '+rows.length+' lượt việc · '+dn+'/'+tot+' lượt cửa hàng hoàn thành · '+lt+' hoàn thành trễ · '+no+' chưa làm, quá hạn</div>';
  var nLate=0;rows.forEach(function(r){r.sts.forEach(function(x){if(x.c==="lt"||x.c==="no")nLate++;});});
  if(canEdit&&nLate)h+='<div class="wvbar"><button type="button" class="btn ghost" data-act="waiveall">Xóa trễ hạn '+(fs?'cửa hàng '+esc(fs):'cả khu vực')+' ('+nLate+' lượt)</button></div>';
  shown.forEach(function(r){
    var t=r.t,s=byId[t.store],wd=WD[(pdate(r.d).getDay()+6)%7],all=r.sts.length;
    h+='<div class="task"><div class="h"><strong>'+esc(t.title)+'</strong><span class="meta">'
     +'<span class="pill mute">'+(kindOf(t)==="dinh-ki"?"Định kì":"Phát sinh")+'</span><span class="pill '+(r.nd>=all?"good":r.nd?"warn":"mute")+'">'+r.nd+'/'+all+' cửa hàng hoàn thành</span>'
     +(r.nl?'<span class="pill '+(r.sts.some(function(x){return x.c==="no";})?"bad":"warn")+'">'+(r.sts.some(function(x){return x.c==="no";})?"Có cửa hàng chưa làm":"Hoàn thành trễ")+'</span>':"")+'</span></div>'
     +'<div class="meta"><span>'+esc(t.store==="all"?"Toàn bộ cửa hàng":(s?s.n+" · Team "+s.t:""))+'</span><span>'+esc(wd)+', <span class="num">'+fdmy(r.d)+'</span>'+(t.dueTime?' · hạn <span class="num">'+esc(t.dueTime)+'</span>':"")+'</span>'+(ruleLabel(t)?'<span class="pill mute">'+esc(ruleLabel(t))+'</span>':"")+'</div>'
     +(t.note?'<div class="note">'+esc(t.note)+'</div>':"")
     +'<div class="sc" role="group" aria-label="Tình trạng theo cửa hàng">';
    r.sts.forEach(function(x){
      var nm=byId[x.sid]?byId[x.sid].n:"",mk=(x.c==="ok"?(x.w?"✓ ⊘":"✓"):x.c==="lt"?"✓ trễ":x.c==="no"?"✕":x.c==="wv"?"⊘":"–")+"";
      var txt=x.c==="ok"?(x.w?"Hoàn thành, đã xóa trễ hạn":"Đã hoàn thành"):x.c==="lt"?"Hoàn thành trễ":x.c==="no"?"Chưa hoàn thành, đã quá hạn":x.c==="wv"?"Chưa hoàn thành, đã xóa trễ hạn":"Chưa tới hạn";
      var info=x.sid+" - "+nm+": "+txt+(x.c==="ok"||x.c==="lt"?atLabel(t,x.sid,r.key):"");
      if(canEdit){
        var wm=(x.c==="lt"||x.c==="no")?"add":((x.c==="wv"||x.w)?"del":"");
        if(wm)h+='<button type="button" class="'+x.c+' canw" data-act="waive" data-w="'+wm+'" data-id="'+esc(t.id)+'" data-store="'+esc(x.sid)+'" data-key="'+esc(r.key)+'" data-info="'+esc(info)+'" title="'+esc(info+(wm==="add"?" · Bấm để xóa trễ hạn":" · Bấm để hoàn tác xóa trễ hạn"))+'">'+esc(x.sid)+" "+mk+'</button>';
        else h+='<button type="button" class="'+x.c+'" data-act="chipinfo" data-info="'+esc(info)+'" title="'+esc(info)+'">'+esc(x.sid)+" "+mk+'</button>';
      }
      else h+='<span class="'+x.c+'" title="'+esc(info)+'">'+esc(x.sid)+" "+mk+(x.at?" · "+x.at:"")+'</span>';
    });
    h+='</div>';
    if(canEdit&&r.sts.some(function(x){return x.c==="lt"||x.c==="no";}))h+='<button type="button" class="btn ghost wvbtn" data-act="waivecard" data-id="'+esc(t.id)+'" data-key="'+esc(r.key)+'">Xóa trễ hạn cả lượt này</button>';
    var pf=[];
    r.sts.forEach(function(x){var m=comps[t.id],v=m&&m[x.sid]&&m[x.sid][r.key],u=safeUrl(v&&v.p);if(u)pf.push('<a class="lkopen" href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">Link nghiệm thu '+esc(x.sid)+'</a>');});
    if(pf.length)h+='<div class="pf">'+pf.join(" ")+'</div>';
    h+=linkBox(t)+'</div>';
  });
  if(rows.length>cap)h+='<div class="empty">Đang hiện '+cap+' dòng mới nhất trong '+rows.length+'. Thu hẹp khoảng ngày để xem đầy đủ.</div>';
  el.innerHTML=h;
}
function waiveClick(b,act){
  if(!canEdit)return;
  if(!b.dataset.armed){
    b.dataset.armed="1";b.dataset.orig=b.textContent;
    b.textContent=act==="waive"?(b.dataset.w==="del"?"Hoàn tác?":"Xóa trễ?"):"Bấm lại để xác nhận";
    setTimeout(function(){if(b.isConnected&&b.dataset.armed){delete b.dataset.armed;b.textContent=b.dataset.orig||b.textContent;}},3500);
    return;
  }
  delete b.dataset.armed;
  var items=[],del=false;
  if(act==="waive"){del=b.dataset.w==="del";items.push({id:b.dataset.id,store:b.dataset.store,key:b.dataset.key});}
  else histRows.forEach(function(r){
    if(act==="waivecard"&&!(r.t.id===b.dataset.id&&r.key===b.dataset.key))return;
    r.sts.forEach(function(x){if(x.c==="lt"||x.c==="no")items.push({id:r.t.id,store:x.sid,key:r.key});});
  });
  applyWaive(items,del);
}
/* Xóa trễ hạn: ghi một bản ghi "w-<kỳ>" cạnh bản ghi hoàn thành. Chỉ ASM ghi được. */
async function applyWaive(items,del){
  if(!db||!items.length)return;
  var ok=0,fail=0;
  await Promise.all(items.map(function(it){
    var did=it.id+"__"+it.store+"__w-"+it.key;
    var p;
    try{p=del?db.doc("completions/"+did).delete():db.doc("completions/"+did).set({taskId:it.id,store:it.store,key:"w-"+it.key,at:new Date().toISOString(),by:myUid,waive:1});}catch(e){fail++;return Promise.resolve();}
    return Promise.resolve(p).then(function(){ok++;},function(){fail++;});
  }));
  toast(fail?("Đã xử lý "+ok+" lượt, "+fail+" lượt chưa lưu được"):(del?"Đã hoàn tác ":"Đã xóa trễ hạn ")+ok+" lượt",3000);
}
function vHistory(){
  return '<div style="margin-bottom:6px"><a class="back" href="#cong-viec">← Công việc</a></div><h2 class="ptitle">Lịch sử hoàn thành</h2>'
   +'<section class="panel"><div class="filters">'
   +'<label class="drl">Từ ngày<input type="date" id="hfFrom" aria-label="Từ ngày"></label><label class="drl">Đến ngày<input type="date" id="hfTo" aria-label="Đến ngày"></label>'
   +'<select id="hfk" aria-label="Loại công việc"><option value="">Tất cả loại công việc</option><option value="dinh-ki">Công việc định kì</option><option value="phat-sinh">Công việc phát sinh</option></select>'
   +storeSel("hfs",true,myStore)
   +'<select id="hfst" aria-label="Trạng thái"><option value="" selected>Mọi trạng thái</option><option value="open">Chưa xong</option><option value="late">Đã trễ</option><option value="xong">Hoàn thành</option></select>'
   +'</div><div id="histList"></div></section>';
}
function fillHist(){
  var el=document.getElementById("histList");if(!el)return;
  if(tasksState==="loading"){el.innerHTML='<div class="empty">Đang tải công việc…</div>';return;}
  if(tasksState==="off"){el.innerHTML='<div class="empty">Cần đăng nhập để xem công việc.</div>';return;}
  if(tasksState!=="ready"){el.innerHTML='<div class="empty">Chưa tải được công việc. Tải lại trang để thử lại.</div>';return;}
  fillHistory(el,document.getElementById("hfs").value,document.getElementById("hfst").value,document.getElementById("hfk").value);
}
function bindHist(){
  var today=dstr(new Date()),fr=document.getElementById("hfFrom"),to=document.getElementById("hfTo");
  if(!tlF.to)tlF.to=today;
  if(!tlF.from)tlF.from=dstr(new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()-1));
  fr.value=tlF.from;to.value=tlF.to;fr.max=today;to.max=today;
  fr.addEventListener("change",function(){tlF.from=fr.value||today;if(tlF.from>tlF.to){tlF.to=tlF.from;to.value=tlF.to;}fillHist();});
  to.addEventListener("change",function(){tlF.to=to.value||today;if(tlF.to<tlF.from){tlF.from=tlF.to;fr.value=tlF.from;}fillHist();});
  document.getElementById("hfk").addEventListener("change",fillHist);
  document.getElementById("hfst").addEventListener("change",fillHist);
  document.getElementById("hfs").addEventListener("change",function(e){myStore=e.target.value;ls("store",myStore);fillHist();});
  fillHist();
}
/* Danh sách công việc rút gọn: chỉ tên, thời hạn, chu kỳ (việc định kì) và cửa hàng thực hiện */
function vBrief(){
  return '<div style="margin-bottom:6px"><a class="back" href="#cong-viec">← Công việc</a></div><h2 class="ptitle">Danh sách công việc rút gọn</h2>'
   +'<section class="panel"><div class="filters">'
   +'<label class="drl">Từ ngày<input type="date" id="bfFrom" aria-label="Từ ngày"></label><label class="drl">Đến ngày<input type="date" id="bfTo" aria-label="Đến ngày"></label>'
   +'<select id="bfk" aria-label="Loại công việc"><option value="">Tất cả loại công việc</option><option value="dinh-ki">Công việc định kì</option><option value="phat-sinh">Công việc phát sinh</option></select>'
   +storeSel("bfs",true,myStore)
   +'</div><div id="briefList"></div></section>';
}
var tbF={from:"",to:""};
function dueIn(t,from,to){
  if(!isRule(t))return !!t.due&&t.due>=from&&t.due<=to;
  var ct=t.createdAt?new Date(t.createdAt):null,n=0;
  for(var d=pdate(from),end=pdate(to);d<=end&&n<800;d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1),n++){
    var dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(),wl=wdList(t),ml=mdList(t);
    var ok=t.daily||(wl.length&&wl.indexOf(((d.getDay()+6)%7)+1)>=0)||(ml.length&&ml.some(function(x){return d.getDate()===Math.min(x,dim);}));
    if(!ok)continue;
    if(ct&&!isNaN(ct.getTime())&&atTime(d,t.dueTime)<ct)continue;
    return true;
  }
  return false;
}
function fillBrief(){
  var el=document.getElementById("briefList");if(!el)return;
  if(tasksState==="loading"){el.innerHTML='<div class="empty">Đang tải công việc…</div>';return;}
  if(tasksState==="off"){el.innerHTML='<div class="empty">Cần đăng nhập để xem công việc.</div>';return;}
  if(tasksState!=="ready"){el.innerHTML='<div class="empty">Chưa tải được công việc. Tải lại trang để thử lại.</div>';return;}
  var k=document.getElementById("bfk").value,fs=document.getElementById("bfs").value;
  var list=tasks.filter(function(t){
    if(!visTask(t))return false;
    if(k&&kindOf(t)!==k)return false;
    if(fs&&t.store!=="all"&&t.store!==fs)return false;
    return dueIn(t,tbF.from,tbF.to);
  }).sort(function(a,b){
    if(kindOf(a)!==kindOf(b))return kindOf(a)==="dinh-ki"?-1:1;
    return (a.due||"").localeCompare(b.due||"")||(a.dueTime||"").localeCompare(b.dueTime||"")||String(a.title).localeCompare(String(b.title));
  });
  var span=tbF.from===tbF.to?fdmy(tbF.from):fdmy(tbF.from)+" – "+fdmy(tbF.to);
  if(!list.length){el.innerHTML='<div class="empty">Không có công việc nào đến hạn trong '+esc(span)+'.</div>';return;}
  var h='<div class="lbl" style="margin-bottom:8px">'+esc(span)+' · '+list.length+' công việc</div><div class="tw"><table class="t2" style="min-width:680px"><thead><tr><th>Tên công việc</th><th>Thời hạn hoàn thành</th><th>Thời gian (việc định kì)</th><th>Cửa hàng thực hiện</th></tr></thead><tbody>';
  list.forEach(function(t){
    var rule=isRule(t),s=byId[t.store];
    var hn=rule?(t.dueTime?"Trước "+esc(t.dueTime):"–"):(t.due?'<span class="num">'+fdmy(t.due)+'</span>'+(t.dueTime?" · "+esc(t.dueTime):""):"–");
    h+='<tr><td><strong>'+esc(t.title)+'</strong><br><span class="pill mute">'+(rule?"Định kì":"Phát sinh")+'</span></td><td>'+hn+'</td><td>'+(rule?esc(ruleLabel(t)):"–")+'</td><td>'+esc(t.store==="all"?"Toàn bộ cửa hàng":(s?s.id+" - "+s.n+" · Team "+s.t:t.store))+'</td></tr>';
  });
  el.innerHTML=h+'</tbody></table></div>';
}
function bindBrief(){
  if(!document.getElementById("bfFrom"))return;
  var today=dstr(new Date()),fr=document.getElementById("bfFrom"),to=document.getElementById("bfTo");
  if(!tbF.from||!tbF.to){tbF.from=today;tbF.to=today;}
  fr.value=tbF.from;to.value=tbF.to;
  fr.addEventListener("change",function(){tbF.from=fr.value||today;if(tbF.from>tbF.to){tbF.to=tbF.from;to.value=tbF.to;}fillBrief();});
  to.addEventListener("change",function(){tbF.to=to.value||today;if(tbF.to<tbF.from){tbF.from=tbF.to;fr.value=tbF.from;}fillBrief();});
  document.getElementById("bfk").addEventListener("change",fillBrief);
  document.getElementById("bfs").addEventListener("change",function(e){myStore=e.target.value;ls("store",myStore);fillBrief();});
  fillBrief();
}
var tsF={from:"",to:"",kind:"",auto:true};
function pdate(s){var p=s.split("-");return new Date(+p[0],+p[1]-1,+p[2]);}
function occList(t,from,to){
  var out=[],today=dstr(new Date()),hi=to<today?to:today;
  if(from>hi)return out;
  if(!isRule(t)){if(t.due&&t.due>=from&&t.due<=hi)out.push(t.due);return out;}
  var ct=t.createdAt?new Date(t.createdAt):null;
  for(var d=pdate(from),end=pdate(hi);d<=end;d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)){
    var dim=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
    var wl=wdList(t),ml=mdList(t);
    var ok=t.daily||(wl.length&&wl.indexOf(((d.getDay()+6)%7)+1)>=0)||(ml.length&&ml.some(function(x){return d.getDate()===Math.min(x,dim);}));
    if(!ok)continue;
    if(ct&&!isNaN(ct.getTime())&&atTime(d,t.dueTime)<ct)continue;
    out.push(dstr(d));
  }
  return out;
}
function calcStats(){
  var now=new Date(),rows={};
  STORES.forEach(function(x){if(inScope(x.id))rows[x.id]={id:x.id,n:x.n,tot:0,done:0,late:0,dl:0};});
  tasks.forEach(function(t){
    if(tsF.kind&&kindOf(t)!==tsF.kind)return;
    if(!visTask(t))return;
    occList(t,tsF.from,tsF.to).forEach(function(d){
      var key=isRule(t)?d:"x",late=atTime(pdate(d),t.dueTime)<now;
      targets(t).forEach(function(s){
        var r=rows[s];if(!r)return;r.tot++;
        if(isDoneAt(t,s,key)){r.done++;if(doneLateAt(t,s,key)){r.late++;r.dl++;}}else if(waivedAt(t,s,key)){r.done++;}else if(late)r.late++;
      });
    });
  });
  var list=Object.keys(rows).sort(function(a,b){return +a-+b;}).map(function(k){return rows[k];}),all={tot:0,done:0,late:0,dl:0};
  list.forEach(function(r){all.tot+=r.tot;all.done+=r.done;all.late+=r.late;all.dl+=r.dl;});
  return {list:list,all:all};
}
var tsSort={k:"",d:-1};
function vStats(){
  return '<div style="margin-bottom:6px"><a class="back" href="#cong-viec">← Công việc</a></div><h2 class="ptitle">Thống kê hiệu suất công việc</h2>'
   +'<section class="panel"><div class="filters"><label>Từ ngày<input type="date" id="tsFrom"></label><label>Đến ngày<input type="date" id="tsTo"></label>'
   +'<label>Loại công việc<select id="tsKind"><option value="">Tất cả</option><option value="dinh-ki">Công việc định kì</option><option value="phat-sinh">Công việc phát sinh</option></select></label></div>'
   +'<div class="pre" id="tsPre"><button class="btn ghost" type="button" data-p="today">Hôm nay</button><button class="btn ghost" type="button" data-p="7">7 ngày gần nhất</button><button class="btn ghost" type="button" data-p="month">Tháng này</button><button class="btn ghost" type="button" data-p="all">Từ khi giao việc</button></div>'
   +'<div id="tsBody" style="margin-top:14px"></div></section>';
}
function bindStats(){
  var today=dstr(new Date());
  if(!tsF.from||!tsF.to){tsF.from=today;tsF.to=today;}
  $("tsBody").addEventListener("click",function(e){var b=e.target.closest("button[data-sk]");if(!b)return;var k=b.dataset.sk;if(tsSort.k===k)tsSort.d=-tsSort.d;else{tsSort.k=k;tsSort.d=(k==="id")?1:-1;}fillStats();});
  function put(){$("tsFrom").value=tsF.from;$("tsTo").value=tsF.to;$("tsKind").value=tsF.kind;$("tsFrom").max=today;$("tsTo").max=today;fillStats();}
  $("tsFrom").addEventListener("change",function(e){tsF.from=e.target.value||today;if(tsF.from>tsF.to){tsF.to=tsF.from;$("tsTo").value=tsF.to;}fillStats();});
  $("tsTo").addEventListener("change",function(e){tsF.to=e.target.value||today;if(tsF.to<tsF.from){tsF.from=tsF.to;$("tsFrom").value=tsF.from;}fillStats();});
  $("tsKind").addEventListener("change",function(e){tsF.kind=e.target.value;fillStats();});
  $("tsPre").addEventListener("click",function(e){
    var b=e.target.closest("button[data-p]");if(!b)return;var p=b.dataset.p;
    if(p==="today"){tsF.from=today;}
    else if(p==="7"){tsF.from=dstr(new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()-6));}
    else if(p==="month"){tsF.from=today.slice(0,8)+"01";}
    else{var mn=today;tasks.forEach(function(t){var d=isRule(t)?(t.createdAt?dstr(new Date(t.createdAt)):today):(t.due||today);if(d<mn)mn=d;});tsF.from=mn;}
    tsF.to=today;put();
  });
  put();
}
function fillStats(){
  var el=$("tsBody");if(!el)return;
  if(tasksState==="loading"){el.innerHTML='<div class="empty">Đang tải công việc…</div>';return;}
  if(tasksState!=="ready"){el.innerHTML='<div class="empty">Chưa tải được công việc. Tải lại trang để thử lại.</div>';return;}
  var st=calcStats(),a=st.all,span=tsF.from===tsF.to?fdmy(tsF.from):fdmy(tsF.from)+" – "+fdmy(tsF.to);
  function ratePill2(r){if(!r.tot)return '<span class="pill mute">–</span>';var p=(r.done-r.dl)/r.tot;return '<span class="pill '+stat(p)+'">'+pct(p,0)+'</span>';}
  function rate(r){return r.tot?r.done/r.tot:null;}
  function ratePill(r){var p=rate(r);if(p==null)return '<span class="pill mute">–</span>';return '<span class="pill '+stat(p)+'">'+pct(p,0)+'</span>';}
  var h='<div class="lbl" style="margin-bottom:10px">'+esc(span)+'</div><div class="kp">'
   +kpi("Toàn khu vực",ratePill(a))+kpi("Tổng việc",n0(a.tot))+kpi("Hoàn thành",n0(a.done))+kpi("Chưa hoàn thành",n0(a.tot-a.done))+kpi("Đúng hạn",ratePill2(a))+kpi("Đã trễ",'<span class="'+(a.late?"dn":"up")+'">'+n0(a.late)+'</span>')+'</div>';
  if(!a.tot){el.innerHTML=h+'<div class="empty">Không có công việc nào đến hạn trong khoảng thời gian này.</div>';return;}
  function sv(r,k){if(k==="id")return parseInt(r.id,10)||0;if(k==="tot")return r.tot;if(k==="done")return r.done;if(k==="und")return r.tot-r.done;if(k==="late")return r.late;if(k==="rate")return r.tot?r.done/r.tot:-1;if(k==="ot")return r.tot?(r.done-r.dl)/r.tot:-1;return 0;}
  function thS(k,lb,cls){var on=tsSort.k===k;return '<th'+(cls?' class="'+cls+'"':"")+' aria-sort="'+(on?(tsSort.d<0?"descending":"ascending"):"none")+'"><button type="button" class="sbtn" data-sk="'+k+'" title="Bấm để sắp xếp">'+lb+'<i>'+(on?(tsSort.d<0?"▼":"▲"):"↕")+'</i></button></th>';}
  var lst=st.list.slice();if(tsSort.k)lst.sort(function(x,y){var d=(sv(x,tsSort.k)-sv(y,tsSort.k))*tsSort.d;return d||(sv(x,"id")-sv(y,"id"));});
  h+='<div class="tw"><table class="t2" style="min-width:720px"><thead><tr>'+thS("id","Cửa hàng","")+thS("tot","Tổng việc","r")+thS("done","Hoàn thành","r")+thS("und","Chưa hoàn thành","r")+thS("late","Đã trễ","r")+thS("rate","Tỷ lệ hoàn thành","r")+thS("ot","Tỷ lệ đúng hạn","r")+'</tr></thead><tbody>';
  function row(name,r,b){return '<tr'+(b?' style="font-weight:700"':"")+'><td>'+name+'</td><td class="r num">'+n0(r.tot)+'</td><td class="r num">'+n0(r.done)+'</td><td class="r num">'+n0(r.tot-r.done)+'</td><td class="r num '+(r.late?"dn":"")+'">'+n0(r.late)+'</td><td class="r">'+ratePill(r)+'</td><td class="r">'+ratePill2(r)+'</td></tr>';}
  h+=row("Toàn khu vực",a,true);
  lst.forEach(function(r){h+=row(esc(r.id+" - "+r.n),r,false);});
  h+='</tbody></table></div><div class="sub2" style="margin-top:10px">Mỗi lần đến hạn của một công việc tính là một việc cho từng cửa hàng được giao. "Chưa hoàn thành" gồm cả việc đã trễ. "Đã trễ" gồm việc quá hạn chưa xong và việc đã hoàn thành nhưng sau giờ hạn; "Tỷ lệ đúng hạn" chỉ tính việc hoàn thành trước hạn. Việc chưa tới hạn trong ngày vẫn tính là chưa hoàn thành.</div>';
  el.innerHTML=h;
}
async function toggleDone(id,store,proof){
  proof=(proof||"").trim();
  if(proof&&!safeUrl(proof)){toast("Link nghiệm thu cần bắt đầu bằng http:// hoặc https://");return;}
  if(!db)return;
  var t=tasks.filter(function(x){return x.id===id;})[0]; if(!t)return;
  if(!canDo()){toast("Bạn chưa được cấp quyền đánh dấu hoàn thành.");return;}
  if(!store){toast("Chọn cửa hàng hoàn thành công việc.");return;}
  if(store==="__all"){
    if(!canEdit||t.store!=="all"){toast("Chỉ ASM mới hoàn tất cho toàn bộ cửa hàng.");return;}
    var tg=scopeTargets(t),k0=compKey(t),every=tg.every(function(x){return isDoneAt(t,x,k0);});
    try{
      await Promise.all(tg.map(function(x){
        if(every)return Promise.all([db.doc("completions/"+id+"__"+x+"__"+k0).delete(),db.doc("completions/"+id+"__"+x).delete().catch(function(){})]);
        if(isDoneAt(t,x,k0))return null;
        return db.doc("completions/"+id+"__"+x+"__"+k0).set({taskId:id,store:x,key:k0,at:new Date().toISOString(),proof:proof});
      }));
      toast(every?"Đã bỏ hoàn thành toàn bộ cửa hàng":"Đã hoàn tất công việc cho toàn bộ cửa hàng");
    }catch(e5){toast("Chưa lưu được. Bạn có thể không có quyền cập nhật.");}
    return;
  }
  if(!inScope(store)){toast("Cửa hàng này không thuộc phạm vi của bạn.");return;}
  if(targets(t).indexOf(store)<0){toast("Cửa hàng này không thuộc công việc.");return;}
  var key=compKey(t),did=id+"__"+store+"__"+key,old=id+"__"+store,cur=isDoneAt(t,store,key);
  try{
    if(cur){
      await db.doc("completions/"+did).delete();
      try{await db.doc("completions/"+old).delete();}catch(e1){}
    }else await db.doc("completions/"+did).set({taskId:id,store:store,key:key,at:new Date().toISOString(),proof:proof});
  }catch(e){var em=e&&(e.message||e.details||e.hint||e.code)||"";console.error("toggleDone",e);toast("Chưa lưu được"+(em?" ("+em+")":". Bạn có thể không có quyền cập nhật."),6000);}
}
async function saveProof(id,store,proof,quiet){
  if(!db)return;
  var t=tasks.filter(function(x){return x.id===id;})[0];if(!t)return;
  proof=(proof||"").trim();
  if(proof&&!safeUrl(proof)){toast("Link nghiệm thu cần bắt đầu bằng http:// hoặc https://");return;}
  if(!canDo()){toast("Bạn chưa được cấp quyền cập nhật.");return;}
  var key=compKey(t),list=store==="__all"?scopeTargets(t):[store];
  if(!list.length||(store!=="__all"&&!store)){if(!quiet)toast("Chọn cửa hàng trước.");return;}
  list=list.filter(function(x){return inScope(x)&&targets(t).indexOf(x)>=0;});
  var done=list.filter(function(x){return isDoneAt(t,x,key);});
  if(!done.length){if(!quiet)toast("Công việc chưa hoàn thành. Bấm Hoàn thành để lưu kèm link nghiệm thu.");return;}
  try{
    await Promise.all(done.map(function(x){var m=comps[t.id]&&comps[t.id][x]&&comps[t.id][x][key];
      return db.doc("completions/"+id+"__"+x+"__"+key).set({taskId:id,store:x,key:key,at:(m&&m.at)||new Date().toISOString(),proof:proof});}));
    toast(proof?"Đã lưu link nghiệm thu":"Đã xóa link nghiệm thu");
  }catch(e){toast("Chưa lưu được link nghiệm thu.");}
}
async function delTask(id){
  if(!db)return;
  var cm=comps[id]||{};Object.keys(cm).forEach(function(st){
    [id+"__"+st].concat(Object.keys(cm[st]).map(function(k){return id+"__"+st+"__"+k;})).forEach(function(did){try{var pr=db.doc("completions/"+did).delete();if(pr&&pr.catch)pr.catch(function(){});}catch(e2){}});
  });
  try{await db.doc("tasks/"+id).delete();toast("Đã xóa công việc");}catch(e){toast("Chưa xóa được công việc.");}
}
/* ---------- Nhập công việc từ Claude (chỉ ASM, chạy một lần) ---------- */
function setupImport(){
  var panel=$("updPanel");if(!panel||document.getElementById("impBox"))return;
  var box=document.createElement("div");box.id="impBox";box.style.cssText="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)";
  box.innerHTML='<p class="sub2" style="margin:0 0 8px"><strong>Nhập công việc từ Claude.</strong> Chuyển các công việc và lượt hoàn thành đã tạo trên Claude (file data/claude-tasks.json) vào hệ thống. Việc nào đã có thì bỏ qua, nên bấm lại không bị trùng.</p><div id="impMsg" class="sub2" style="margin:0 0 8px" aria-live="polite"></div><div class="acts"><button class="btn ghost" id="impBtn" type="button">Nhập công việc từ Claude</button></div>';
  panel.appendChild(box);
  var armed=null,busy=false,msg=$("impMsg"),btn=$("impBtn");
  btn.addEventListener("click",async function(){
    if(busy)return;
    if(armed){await runImport(armed);return;}
    try{
      var r=await fetch("data/claude-tasks.json",{cache:"no-store"});
      if(!r.ok)throw new Error("http "+r.status);
      var d=await r.json();
      var newT=(d.tasks||[]).filter(function(t){return t&&t.id&&!tasks.some(function(x){return x.id===t.id;});});
      var newC=(d.completions||[]).filter(function(c){return c&&c.taskId&&c.store&&!(comps[c.taskId]&&comps[c.taskId][c.store]&&comps[c.taskId][c.store][c.key]);});
      if(!newT.length&&!newC.length){msg.textContent="Không có gì để nhập. Tất cả công việc từ Claude đã có trong hệ thống.";return;}
      armed={t:newT,c:newC};
      msg.textContent="Sẽ nhập "+newT.length+" công việc và "+newC.length+" lượt hoàn thành. Bấm lần nữa để xác nhận.";
      btn.textContent="Xác nhận nhập "+newT.length+" việc, "+newC.length+" lượt hoàn thành";
    }catch(e){msg.textContent="Không đọc được file data/claude-tasks.json. Kiểm tra file đã được tải lên cùng thư mục data.";}
  });
  async function runImport(a){
    busy=true;btn.disabled=true;var ok=0,fail=0,total=a.t.length+a.c.length;
    function prog(){msg.textContent="Đang nhập "+(ok+fail)+"/"+total+"…";}
    prog();
    for(var i=0;i<a.t.length;i++){
      try{await db.doc("tasks/"+a.t[i].id).set(a.t[i]);ok++;}catch(e){fail++;}prog();
    }
    for(var j=0;j<a.c.length;j++){
      var c=a.c[j];
      try{await db.doc("completions/"+c.taskId+"__"+c.store+"__"+c.key).set({taskId:c.taskId,store:c.store,key:c.key,at:c.at,proof:c.proof||""});ok++;}catch(e){fail++;}prog();
    }
    busy=false;btn.disabled=false;armed=null;btn.textContent="Nhập công việc từ Claude";
    msg.textContent=fail?("Đã nhập "+ok+"/"+total+". Còn "+fail+" mục chưa nhập được, bấm nhập lại để thử tiếp."):("Đã nhập xong "+ok+" mục.");
    toast(fail?"Nhập chưa đủ, xem chi tiết trong bảng Cập nhật số liệu.":"Đã nhập công việc từ Claude");
  }
}
async function addTask(e){
  e.preventDefault();
  if(!db){toast("Cần đăng nhập để giao việc.");return;}
  var title=document.getElementById("tTitle").value.trim(); if(!title)return;
  var due="",wd=[],md=[],dy="";
  if(sub==="dinh-ki"){
    function pick(id){return [].slice.call(document.querySelectorAll("#"+id+" input:checked")).map(function(x){return +x.value;});}
    dy=document.getElementById("tDy").value;wd=pick("tWd");md=pick("tMd");
    if((dy?1:0)+(wd.length?1:0)+(md.length?1:0)!==1){toast("Chọn một trong ba: Ngày (hằng ngày), Thứ (hằng tuần) hoặc Tháng (hằng tháng).");return;}
  }else{
    due=document.getElementById("tDue").value;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(due)){toast("Chọn ngày trong bảng lịch.");return;}
  }
  var linkV=(document.getElementById("tLink").value||"").trim();
  if(linkV&&!safeUrl(linkV)){toast("Link cần bắt đầu bằng http:// hoặc https://");return;}
  var et=editId?tasks.filter(function(x){return x.id===editId;})[0]:null;
  if(et){
    var nowIso=new Date().toISOString();
    var upd={title:title,store:document.getElementById("tStore").value,due:due,daily:!!dy,weekday:wd[0]||0,monthday:md[0]||0,weekdays:wd,monthdays:md,dueTime:document.getElementById("tTime").value||"",priority:document.getElementById("tPri").value,note:document.getElementById("tNote").value.trim(),link:linkV,updatedAt:nowIso};
    var sched=(et.due||"")!==due||!!et.daily!==!!dy||wdList(et).join()!==wd.join()||mdList(et).join()!==md.join()||(et.dueTime||"")!==upd.dueTime;
    if(sched&&kindOf(et)==="dinh-ki"){var d0=new Date();d0.setHours(0,0,0,0);upd.createdAt=d0.toISOString();}
    var full=Object.assign({},et,upd,{id:et.id,kind:kindOf(et),status:et.status||"moi"});
    try{await db.doc("tasks/"+et.id).update(full);editId="";toast("Đã lưu thay đổi");render();}
    catch(err){toast("Chưa lưu được thay đổi. Cần quyền chỉnh sửa trang.");}
    return;
  }
  var id="t"+Date.now().toString(36);
  var obj={id:id,kind:sub||"phat-sinh",title:title,store:document.getElementById("tStore").value,due:due,daily:!!dy,weekday:wd[0]||0,monthday:md[0]||0,weekdays:wd,monthdays:md,dueTime:document.getElementById("tTime").value||"",
    priority:document.getElementById("tPri").value,note:document.getElementById("tNote").value.trim(),link:linkV,status:"moi",
    createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  try{await db.doc("tasks/"+id).set(obj);document.getElementById("tTitle").value="";document.getElementById("tNote").value="";document.getElementById("tLink").value="";toast("Đã giao việc");}
  catch(err){toast("Chưa giao được việc. Thử lại sau.");}
}

/* ---------- Khung ---------- */
function fillForm(){
  var et=tasks.filter(function(x){return x.id===editId;})[0]; if(!et)return;
  function set(id,v){var e=document.getElementById(id);if(e)e.value=v;}
  set("tTitle",et.title||"");set("tStore",et.store||"all");set("tPri",et.priority||"tb");set("tNote",et.note||"");set("tLink",et.link||"");set("tTime",et.dueTime||"");
  if(sub==="dinh-ki"){set("tDy",et.daily?"1":"");var w0=wdList(et),m0=mdList(et);[].forEach.call(document.querySelectorAll("#tWd input"),function(x){x.checked=w0.indexOf(+x.value)>=0;});[].forEach.call(document.querySelectorAll("#tMd input"),function(x){x.checked=m0.indexOf(+x.value)>=0;});msUpdate(document.getElementById("tWd"));msUpdate(document.getElementById("tMd"));}
  else set("tDue",et.due||"");
}
function updateBadge(){
  var b=document.getElementById("navBadge"); if(!b)return;
  var n=tasksState==="ready"?tasks.filter(pendToday).length:0;
  b.hidden=!n; b.textContent=n>99?"99+":String(n);
  b.setAttribute("aria-label",n+" việc chưa xong hôm nay");
}
function render(){
  updateBadge();
  var main=document.getElementById("main"),h="";
  applyNav();
  if(!permReady&&!canEdit){main.innerHTML='<div class="empty">Đang kiểm tra quyền truy cập…</div>';return;}
  if(tab==="none"){main.innerHTML='<section class="panel"><h2>Chưa có quyền truy cập</h2><div class="empty">Bạn chưa được cấp quyền xem mục nào. Liên hệ ASM để được phân quyền.</div></section>';return;}
  document.querySelectorAll("#nav a,#navMenu a,#navMenuOps a").forEach(function(a){a.setAttribute("aria-current",(a.dataset.t===tab&&(!a.dataset.sub||a.dataset.sub===sub))?"page":"false");});
  document.getElementById("navOps").setAttribute("aria-current",tab==="van-hanh"?"page":"false");
  document.getElementById("navSales").setAttribute("aria-current",(tab==="cua-hang"||tab==="nhan-vien")?"page":"false");
  if(tab==="cua-hang")h=vStores(); else if(tab==="nhan-vien")h=vStaff(); else if(tab==="van-hanh")h=vVanHanh(); else if(tab==="cong-viec")h=vTasks(); else if(tab==="phan-quyen")h=vPerm(); else h=vOverview();
  main.innerHTML=h;
  var cur=document.querySelector("#nav a[aria-current=\"page\"]");if(cur&&cur.parentNode.scrollWidth>cur.parentNode.clientWidth)cur.parentNode.scrollLeft=cur.offsetLeft;
  if(tab==="van-hanh"&&sub==="lich-lam-viec")fillRoster();
  if(tab==="van-hanh"&&sub==="du-lieu-don-hang")fillOrders();
  if(tab==="van-hanh"&&sub==="bao-cao-dieu-chuyen")fillTransfer();
  if(tab==="nhan-vien")bindStaff();
  if(tab==="phan-quyen")fillPerm();
  if(tab==="cua-hang"){fillStores();document.getElementById("tf0").addEventListener("change",fillStores);}
  if(tab==="cong-viec"&&sub==="thong-ke")bindStats();
  else if(tab==="cong-viec"&&sub==="lich-su")bindHist();
  else if(tab==="cong-viec"&&sub==="rut-gon")bindBrief();
  else if(tab==="cong-viec"&&sub){
    fillTasks();
    document.getElementById("tfs").addEventListener("change",function(e){myStore=e.target.value;ls("store",myStore);fillTasks();});
    document.getElementById("tfst").addEventListener("change",fillTasks);
    document.getElementById("tfd").addEventListener("change",fillTasks);
    var f=document.getElementById("tf"); if(f)f.addEventListener("submit",addTask);
    if(f&&editId)fillForm();
  }
}
/* ===== Vận hành: Lịch làm việc (QLCH đăng ký ca, ASM chỉnh sửa) ===== */
var ROST={cfg:{},cells:{},lock:{},draft:{}},rostWeek="";
var RO_SH=["Sáng","Chiều","Gãy","Full","OFF"],RO_CLS={"Sáng":"sa","Chiều":"ch","Gãy":"ga","Full":"fu","OFF":"of"};
var RO_MGR={"10022":"Thúy Quỳnh","10027":"Lê Quỳnh","10051":"Diệu Linh","10056":"Thu Hà","10068":"Thu Vân","10089":"Hương Trà","10092":"Kiều Ngân","10093":"Trần Huế","10095":"Bảo Ngân","18001":"Bùi Phượng","20001":"Bích Ngọc"};
var RO_DOW=["Thứ 2","Thứ 3","Thứ 4","Thứ 5","Thứ 6","Thứ 7","Chủ Nhật"];
function roYmd(d){return d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2);}
function roParse(s){var p=String(s).split("-");return new Date(+p[0],+p[1]-1,+p[2],12);}
function roMon(d){var x=new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;}
/* Tuần mặc định: thứ 2 kế tiếp so với hôm nay (hôm nay là thứ 2 thì lấy thứ 2 tuần sau) */
function roNext(){var t=new Date(),x=new Date(t.getFullYear(),t.getMonth(),t.getDate(),12);x.setDate(x.getDate()+7-((x.getDay()+6)%7));return roYmd(x);}
function roAdd(ws,n){var d=roParse(ws);d.setDate(d.getDate()+n);return roYmd(d);}
function roDm(d){return ("0"+d.getDate()).slice(-2)+"/"+("0"+(d.getMonth()+1)).slice(-2);}
function roStores(){
  return STORES.slice().sort(function(a,b){return +a.id-+b.id;}).map(function(s){
    var c=ROST.cfg[s.id]||{};
    return {id:s.id,name:(c.name!==undefined&&c.name!=="")?c.name:s.n,mgr:c.mgr!==undefined?c.mgr:(RO_MGR[s.id]||"")};
  });
}
function roLocked(ws,code){return !!(ROST.lock[ws]&&ROST.lock[ws][code]);}
function roDays(ws,code){var a=(ROST.cells[ws]&&ROST.cells[ws][code])||[];if(!canEdit&&!roLocked(ws,code)&&ROST.draft[ws+"|"+code])a=ROST.draft[ws+"|"+code];var o=[];for(var i=0;i<7;i++)o.push(a[i]||"");return o;}
function roMine(code){if(canEdit)return false;if(inScope(code))return true;var o=(typeof ownSt!=="undefined"&&ownSt)||myStore;return !!o&&String(code)===String(o);}
function roCan(code){return canEdit||(roMine(code)&&!roLocked(rostWeek,code));}
function vVanHanh(){
  if(sub==="lich-lam-viec")return vRoster();
  if(sub==="du-lieu-don-hang")return vOrders();
  if(sub==="bao-cao-dieu-chuyen")return vTransfer();
  return '<div class="cols"><a class="choice" href="#van-hanh-du-lieu-don-hang"><h2>Dữ liệu đơn hàng</h2><p>Số đơn, giá trị đơn trung bình và doanh số theo từng khung giờ 7h đến 23h, kèm biểu đồ cột.</p></a><a class="choice" href="#van-hanh-bao-cao-dieu-chuyen"><h2>Báo cáo điều chuyển</h2><p>Số lượng và giá trị hàng yêu cầu, hàng đã điều chuyển của từng cửa hàng theo ngày.</p></a><a class="choice" href="#van-hanh-lich-lam-viec"><h2>Lịch làm việc QLCH</h2><p>Quản lý cửa hàng đăng ký ca làm việc theo tuần. ASM xem toàn khu vực và chỉnh sửa khi cần.</p></a></div>';
}
function vRoster(){
  if(!rostWeek)rostWeek=roNext();
  var h='<div style="margin-bottom:6px"><a class="back" href="#van-hanh">← Vận hành</a></div><h2 class="ptitle">Lịch làm việc QLCH</h2><section class="panel">'
   +'<div class="rtool"><button type="button" class="btn ghost" data-ro="prev">‹ Tuần trước</button><strong id="roLbl"></strong><button type="button" class="btn ghost" data-ro="next">Tuần sau ›</button><button type="button" class="btn ghost" data-ro="auto">Tuần kế tiếp</button>'
   +(canEdit?'<label class="rodate">Ngày phân ca <input type="date" id="roDate"></label>':'')+'</div>'
   +'<p class="rohint">'+(canEdit?'ASM chọn ngày phân ca để chuyển tuần và chỉnh sửa ca của mọi cửa hàng. Dưới mã cửa hàng là số ngày đã đăng ký.':'Chọn ca cho 7 ngày ở cột cửa hàng của bạn, rồi bấm Lưu lịch làm việc. Sau khi lưu chỉ ASM mới chỉnh sửa được.')+'</p>'
   +'<div class="rost" id="roBody"></div><div class="robar" id="roBar"></div></section>';
  return h;
}
function roNar(){return window.innerWidth<=760;}
var RO_SHORT={"Sáng":"S","Chiều":"C","Gãy":"G","Full":"F","OFF":"OFF"};
function roLab(v){return roNar()?RO_SHORT[v]:v;}
function fillRoster(){
  var body=document.getElementById("roBody");if(!body)return;
  var ws=rostWeek,end=roParse(roAdd(ws,6)),st=roStores(),nar=roNar();
  var lb=document.getElementById("roLbl");if(lb)lb.textContent="Tuần "+roDm(roParse(ws))+" – "+roDm(end)+"/"+end.getFullYear();
  var di=document.getElementById("roDate");if(di)di.value=ws;
  var t='<table class="rt"><thead><tr><th>'+(nar?"Ngày":"Thứ")+'</th>';
  st.forEach(function(s){
    t+='<th class="'+(roMine(s.id)?"mine":"")+'"><b>'+(nar?esc(String(s.id).slice(0,2))+'<br>'+esc(String(s.id).slice(2)):esc(s.id))+'</b><span class="roc" id="roc-'+s.id+'"></span></th>';
  });
  t+='</tr></thead><tbody>';
  for(var i=0;i<7;i++){
    var dd=roParse(roAdd(ws,i));
    t+='<tr><th class="rd">'+(nar?(i===6?"CN":"T"+(i+2)):RO_DOW[i])+'<small>'+roDm(dd)+'</small></th>';
    st.forEach(function(s){
      var v=roDays(ws,s.id)[i],mine=roMine(s.id);
      if(roCan(s.id)){
        var o='<option value="">—</option>';RO_SH.forEach(function(x){o+='<option value="'+x+'"'+(x===v?" selected":"")+'>'+roLab(x)+'</option>';});
        t+='<td class="'+(mine?"mine":"")+'"><select class="rosel '+(v?"s-"+RO_CLS[v]:"")+'" data-s="'+s.id+'" data-d="'+i+'" aria-label="'+RO_DOW[i]+' '+s.id+'">'+o+'</select></td>';
      }else{
        t+='<td class="'+(mine?"mine":"")+'">'+(v?'<span class="rochip s-'+RO_CLS[v]+'">'+roLab(v)+'</span>':'<span class="rochip">–</span>')+'</td>';
      }
    });
    t+='</tr>';
  }
  body.innerHTML=t+'</tbody></table><p class="rolg">S = Sáng · C = Chiều · G = Gãy · F = Full · OFF = nghỉ</p>';
  st.forEach(function(s){roCount(s.id);});
  roBar();
}
function roCount(code){var e=document.getElementById("roc-"+code);if(!e)return;var n=roDays(rostWeek,code).filter(function(x){return x;}).length;e.textContent=n+"/7"+(roLocked(rostWeek,code)?" ✓":"");e.className="roc"+(n===7?" full":"");}
function roSaveCell(code,d,val){
  var ws=rostWeek,days=roDays(ws,code);days[d]=val;
  if(!canEdit){
    ROST.draft[ws+"|"+code]=days;
    roCount(code);roBar();return;
  }
  (ROST.cells[ws]=ROST.cells[ws]||{})[code]=days;
  roCount(code);
  if(!db){toast("Chưa kết nối dữ liệu, chưa lưu được");return;}
  db.doc("roster/w-"+ws+"-"+code).set({week:ws,store:code,days:days,locked:roLocked(ws,code),by:myUid,at:new Date().toISOString()})
   .then(function(){toast("Đã lưu lịch làm việc",1500);})
   .catch(function(){toast("Không lưu được, anh/chị thử lại nhé",4000);});
}
function roMyStores(){var o=String((typeof ownSt!=="undefined"&&ownSt)||myStore||""),l=roStores().filter(function(s){return roMine(s.id);});var x=l.filter(function(s){return String(s.id)===o;});return x.length?x:l.slice(0,1);}
function roBar(){
  var el=document.getElementById("roBar");if(!el)return;
  if(canEdit){el.innerHTML="";return;}
  var st=roMyStores();
  if(!st.length){el.innerHTML="";return;}
  var code=st[0].id,ws=rostWeek;
  if(roLocked(ws,code)){el.innerHTML='<p class="rolock">Lịch tuần này đã được lưu. Chỉ ASM mới chỉnh sửa được, liên hệ ASM nếu cần đổi ca.</p>';return;}
  var n=roDays(ws,code).filter(function(x){return x;}).length;
  if(n===7)roErr=false;
  el.innerHTML='<button type="button" class="btn" id="roSave">Lưu lịch làm việc</button>'
    +(roErr&&n<7?'<p class="roerr">Lưu không thành công: chưa xếp đủ lịch làm việc 7 ngày trong tuần (còn '+(7-n)+' ngày).</p>':'<span class="rohint2">Cần xếp đủ 7 ngày mới lưu được. Sau khi lưu, cửa hàng không tự sửa được nữa.</span>');
}
var roErr=false;
function roSaveWeek(btn){
  var st=roMyStores();if(!st.length)return;
  var code=st[0].id,ws=rostWeek,days=roDays(ws,code);
  var thieu=days.filter(function(x){return !x;}).length;
  if(thieu){roErr=true;roBar();toast("Lưu không thành công: chưa xếp đủ lịch làm việc 7 ngày trong tuần (còn "+thieu+" ngày)",4500);return;}
  if(!db){toast("Chưa kết nối dữ liệu, chưa lưu được");return;}
  btn.disabled=true;
  db.doc("roster/w-"+ws+"-"+code).set({week:ws,store:code,days:days,locked:true,by:myUid,at:new Date().toISOString()})
   .then(function(){
     (ROST.cells[ws]=ROST.cells[ws]||{})[code]=days;(ROST.lock[ws]=ROST.lock[ws]||{})[code]=true;
     delete ROST.draft[ws+"|"+code];
     toast("Đã lưu lịch làm việc",2500);fillRoster();
   })
   .catch(function(){btn.disabled=false;toast("Không lưu được, thử lại nhé",4000);});
}
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#roSave");if(b)roSaveWeek(b);});
function roSaveCfg(code,f,val){
  var c=ROST.cfg[code]=Object.assign({},ROST.cfg[code]);c[f]=val;
  if(!db||!canEdit)return;
  db.doc("roster/config").set({stores:ROST.cfg,by:myUid,at:new Date().toISOString()})
   .then(function(){toast("Đã lưu",1500);})
   .catch(function(){toast("Không lưu được, thử lại nhé",4000);});
}
window.addEventListener("resize",function(){if(tab==="van-hanh"&&sub==="lich-lam-viec"&&document.getElementById("roBody")){var a=document.activeElement;if(!(a&&a.classList&&a.classList.contains("rosel"))){var n=roNar();if(roNar._p!==n){roNar._p=n;fillRoster();}}}});
function roGo(ws){rostWeek=ws;fillRoster();}
document.addEventListener("change",function(e){
  var t=e.target;if(!t||!t.classList)return;
  if(t.classList.contains("rosel")){
    t.className="rosel"+(t.value?" s-"+RO_CLS[t.value]:"");
    var c=t.getAttribute("data-s");if(roCan(c))roSaveCell(c,+t.getAttribute("data-d"),t.value);
  }else if(t.classList.contains("roin")&&canEdit){roSaveCfg(t.getAttribute("data-s"),t.getAttribute("data-f"),t.value.trim());}
  else if(t.id==="roDate"&&canEdit&&t.value){roGo(roYmd(roMon(roParse(t.value))));}
});
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("button[data-ro]");if(!b)return;
  var a=b.getAttribute("data-ro");
  if(a==="prev")roGo(roAdd(rostWeek,-7));else if(a==="next")roGo(roAdd(rostWeek,7));else if(a==="auto")roGo(roNext());
});
function roSnap(snap){
  var cfg={},cells={},lock={};
  snap.docs.forEach(function(d){var c=d.data();if(!c)return;
    if(d.id==="config"){cfg=c.stores||{};}
    else if(c.week&&c.store&&Array.isArray(c.days)){(cells[c.week]=cells[c.week]||{})[c.store]=c.days;if(c.locked){(lock[c.week]=lock[c.week]||{})[c.store]=true;delete ROST.draft[c.week+"|"+c.store];}}
  });
  ROST.cfg=cfg;ROST.cells=cells;ROST.lock=lock;
  if(tab==="van-hanh"&&sub==="lich-lam-viec"){var a=document.activeElement;if(!(a&&a.classList&&(a.classList.contains("rosel")||a.classList.contains("roin"))))fillRoster();}
}
/* ===== Vận hành: Dữ liệu đơn hàng theo khung giờ 7h-23h ===== */
var OD={},odF={store:"",from:"",to:"",mode:"sum",init:false};
var OD_H0=7,OD_H1=23,OD_N=OD_H1-OD_H0+1;
var odFmt="mdy";
function odSerialYmd(v){var ms=(Math.floor(v)-25569)*86400000,d=new Date(ms);return d.getUTCFullYear()+"-"+pad(d.getUTCMonth()+1)+"-"+pad(d.getUTCDate());}
function odDate(v){
  if(typeof v==="number"&&v>20000&&v<80000)return odSerialYmd(v);
  if(v instanceof Date&&!isNaN(v.getTime()))return v.getFullYear()+"-"+pad(v.getMonth()+1)+"-"+pad(v.getDate());
  if(typeof v==="string"){
    var s=v.trim(),m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[1]+"-"+m[2]+"-"+m[3];
    m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
    if(m){var a=+m[1],b=+m[2],y=+m[3],mm,dd;if(y<100)y+=2000;if(odFmt==="dmy"||a>12){dd=a;mm=b;}else{mm=a;dd=b;}if(mm<1||mm>12||dd<1||dd>31)return "";return y+"-"+pad(mm)+"-"+pad(dd);}
  }
  return "";
}
function odHour(v){
  if(typeof v==="number"&&v>=0){var f=v-Math.floor(v);return Math.floor(f*24+1e-7);}
  if(v instanceof Date&&!isNaN(v.getTime()))return v.getHours();
  if(typeof v==="string"){
    var m=v.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*(AM|PM)?$/i);
    if(m){var h=+m[1],ap=(m[3]||"").toUpperCase();if(ap==="PM"&&h<12)h+=12;if(ap==="AM"&&h===12)h=0;return h<24?h:-1;}
  }
  return -1;
}
function odNumLike(v){
  if(typeof v==="number")return isFinite(v)?v:null;
  if(typeof v==="string"){var s=v.replace(/,/g,"").trim();if(/^-?\d+(\.\d+)?$/.test(s))return parseFloat(s);}
  return null;
}
/* Đọc file DỮ LIỆU ĐƠN HÀNG. Chỉ lấy: cửa hàng, ngày, giờ, giá trị đơn. Các cột khác bỏ qua, và vị trí cột lệch giữa các sheet cũng không ảnh hưởng
   (mỗi dòng được định vị theo ô "Sales"). Đơn = giao dịch Sales có Gross Amount âm (khách mua), giá trị = Gross Amount (cột Payment bị ### nên không dựa vào). */
function parseOrders(X,buf){
  var wb=X.read(buf,{type:"array"}),out={kind:"orders",stores:{},rows:0,skip:0,hrOut:0,ret:0,dup:0,min:"",max:"",total:0,pay:0},sheets=[],seen={};
  odFmt="mdy";
  wb.SheetNames.forEach(function(sn){sheets.push(X.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:null}));});
  sheets.forEach(function(r){r.forEach(function(q){(q||[]).forEach(function(v){if(typeof v==="string"){var m=v.match(/^(\d{1,2})\/(\d{1,2})\/\d{2,4}$/);if(m&&+m[1]>12)odFmt="dmy";}});});});
  sheets.forEach(function(r){
    var hx=-1;
    for(var i=0;i<r.length;i++){
      var q=r[i]||[];
      if(q.indexOf("Transaction No.")>=0){hx=q.indexOf("Transaction Type");if(hx<0)hx=4;continue;}
      if(hx<0||!q.some(function(v){return v!==null&&v!==undefined;}))continue;
      var a=-1;
      for(var k=Math.max(0,hx-1);k<=hx+2;k++){if(typeof q[k]==="string"&&/^[A-Za-z ]+$/.test(q[k])&&odNumLike(q[k+1])!==null){a=k;break;}}
      if(a<0){out.skip++;continue;}
      if(q[a].trim().toLowerCase()!=="sales"){out.skip++;continue;}
      var st=String(Math.round(odNumLike(q[a+1]))),dt=odDate(q[a+4]),h=odHour(q[a+5]);
      if(h<0)h=odHour(q[a+6]);
      if(!dt||h<0){out.skip++;continue;}
      var g=null;
      for(var j=a+6;j<=a+12;j++){
        var n=odNumLike(q[j]),gg=odNumLike(q[j+1]),t=q[j+2],p=odNumLike(t);
        if(n!==null&&gg!==null&&Math.abs(gg)>=1&&n*gg>=0&&(p!==null?Math.abs(p+gg)<=1:(typeof t==="string"&&/^#+$/.test(t.trim())))){g=gg;break;}
      }
      if(g===null){out.skip++;continue;}
      if(g>=0){out.ret++;continue;}
      var tn=q[0];if(typeof tn==="number"){var key=st+"|"+tn;if(seen[key]){out.dup++;continue;}seen[key]=1;}
      if(h<OD_H0||h>OD_H1){out.hrOut++;continue;}
      var s=out.stores[st]=out.stores[st]||{},arr=s[dt];
      if(!arr){arr=s[dt]=[];for(var z=0;z<OD_N*2;z++)arr.push(0);}
      arr[(h-OD_H0)*2]+=1;arr[(h-OD_H0)*2+1]+=Math.round(-g);
      out.rows++;out.pay+=-g;if(!out.min||dt<out.min)out.min=dt;if(dt>out.max)out.max=dt;
    }
  });
  return out;
}
async function saveOrders(od){
  /* Làm việc trên bản sao dữ liệu hiện có, vì mỗi lần lưu xong hệ thống tải lại OD từ máy chủ. */
  var base=JSON.parse(JSON.stringify(OD)),by={};
  Object.keys(od.stores).forEach(function(st){
    base[st]=base[st]||{};
    Object.keys(od.stores[st]).forEach(function(dt){base[st][dt]=od.stores[st][dt];by[st+"|"+dt.slice(0,7)]=[st,dt.slice(0,7)];});
  });
  var keys=Object.keys(by);
  for(var i=0;i<keys.length;i++){
    var st=by[keys[i]][0],mo=by[keys[i]][1],days={};
    Object.keys(base[st]).forEach(function(dt){if(dt.slice(0,7)===mo)days[dt]=base[st][dt];});
    await db.doc("orders/s"+st+"-"+mo).set({s:st,m:mo,days:days,at:new Date().toISOString()});
  }
}
function odSnap(snap){
  var o={};
  snap.docs.forEach(function(d){var c=d.data();if(!c||!c.s||!c.days)return;var s=o[c.s]=o[c.s]||{};Object.keys(c.days).forEach(function(k){if(Array.isArray(c.days[k]))s[k]=c.days[k];});});
  OD=o;odF.init=false;
  if(tab==="van-hanh"&&sub==="du-lieu-don-hang"){var a=document.activeElement;if(!(a&&a.id&&a.id.indexOf("od")===0))render();}
}
function odStores(){
  var all=STORES.slice().sort(function(a,b){return +a.id-+b.id;});
  return canEdit?all:all.filter(function(s){return inScope(s.id);});
}
function odMax(){var m="";Object.keys(OD).forEach(function(s){Object.keys(OD[s]).forEach(function(d){if(d>m)m=d;});});return m;}
function odMin(){var m="9";Object.keys(OD).forEach(function(s){Object.keys(OD[s]).forEach(function(d){if(d<m)m=d;});});return m==="9"?"":m;}
function odAddDays(ds,n){var p=ds.split("-"),d=new Date(+p[0],+p[1]-1,+p[2]+n,12);return dstr(d);}
function vOrders(){
  var st=odStores();
  if(!odF.init){
    var mx=odMax();
    odF.to=mx||dstr(new Date());odF.from=mx?odAddDays(mx,-6):odF.to;
    var mn=odMin();if(mn&&odF.from<mn)odF.from=mn;
    odF.init=true;
  }
  if(!canEdit&&st.length&&!st.some(function(s){return s.id===odF.store}))odF.store=st[0].id;
  var o='<option value=""'+(odF.store===""?" selected":"")+'>Cả khu vực</option>';
  if(!canEdit&&st.length<=1)o="";
  st.forEach(function(s){o+='<option value="'+esc(s.id)+'"'+(s.id===odF.store?" selected":"")+'>'+esc(s.id+" - "+s.n)+'</option>';});
  return '<div style="margin-bottom:6px"><a class="back" href="#van-hanh">← Vận hành</a></div><h2 class="ptitle">Dữ liệu đơn hàng</h2><section class="panel">'
   +'<div class="odf"><label>Phạm vi<select id="odS">'+o+'</select></label>'
   +'<label>Từ ngày<input type="date" id="odF" value="'+esc(odF.from)+'"></label>'
   +'<label>Đến ngày<input type="date" id="odT" value="'+esc(odF.to)+'"></label>'
   +'<label>Hiển thị<select id="odM"><option value="sum"'+(odF.mode==="sum"?" selected":"")+'>Tổng cộng</option><option value="avg"'+(odF.mode==="avg"?" selected":"")+'>Trung bình mỗi ngày</option></select></label></div>'
   +'<p class="rohint">Mỗi cột là một giờ (7h gồm 7:00 đến 7:59). Giá trị đơn hàng là số tiền khách thanh toán.</p>'
   +'<div id="odBody"></div></section>';
}
function odCalc(){
  var H=[],i;for(i=0;i<OD_N;i++)H.push({n:0,p:0});
  var ss=odF.store?[odF.store]:odStores().map(function(s){return s.id;}),days={};
  ss.forEach(function(s){var m=OD[s];if(!m)return;Object.keys(m).forEach(function(d){
    if(d<odF.from||d>odF.to)return;days[d]=1;var a=m[d];
    for(var k=0;k<OD_N;k++){H[k].n+=a[k*2]||0;H[k].p+=a[k*2+1]||0;}
  });});
  var nd=Object.keys(days).length,div=(odF.mode==="avg"&&nd>0)?nd:1;
  var r=H.map(function(x){return {n:x.n/div,p:x.p/div,aov:x.n?x.p/x.n:0,rawN:x.n};});
  var tn=0,tp=0,rn=0;r.forEach(function(x){tn+=x.n;tp+=x.p;rn+=x.rawN;});
  return {h:r,tn:tn,tp:tp,aov:rn?(tp*div)/rn:0,days:nd,div:div};
}
function odK(v){return Math.round(v/1000)+"k";}
function odTr(v){return v>=1e6?(v/1e6).toLocaleString("vi-VN",{maximumFractionDigits:1})+"tr":Math.round(v/1000)+"k";}
function odNum(v){return odF.mode==="avg"?(Math.round(v*10)/10).toLocaleString("vi-VN"):n0(v);}
function odChart(vals,fmt,label){
  var W=OD_N*26,H=190,top=16,bot=20,max=Math.max.apply(null,vals.concat([1])),pk=vals.indexOf(Math.max.apply(null,vals)),s='<svg viewBox="0 0 '+W+' '+H+'" class="odsvg" role="img" aria-label="'+esc(label)+'">';
  s+='<line x1="0" y1="'+(H-bot)+'" x2="'+W+'" y2="'+(H-bot)+'" class="odax"/>';
  vals.forEach(function(v,i){
    var bh=v>0?Math.max(2,(H-bot-top)*v/max):0,x=i*26+3,y=H-bot-bh;
    s+='<rect x="'+x+'" y="'+y+'" width="20" height="'+bh+'" rx="2" class="odb'+(i===pk&&v>0?" pk":"")+'"><title>'+(OD_H0+i)+'h: '+esc(fmt(v))+'</title></rect>';
    if(v>0)s+='<text x="'+(x+10)+'" y="'+(y-3)+'" text-anchor="middle" class="odv">'+esc(fmt(v))+'</text>';
    s+='<text x="'+(x+10)+'" y="'+(H-6)+'" text-anchor="middle" class="odh">'+(OD_H0+i)+'</text>';
  });
  return s+'</svg>';
}
function fillOrders(){
  var el=document.getElementById("odBody");if(!el)return;
  if(!Object.keys(OD).length){el.innerHTML='<div class="empty">Chưa có dữ liệu đơn hàng.'+(canEdit?' Bấm "Cập nhật số liệu" ở đầu trang, chọn file DỮ LIỆU ĐƠN HÀNG (.xlsx) rồi lưu.':'')+'</div>';return;}
  if(odF.from>odF.to){el.innerHTML='<div class="empty">Ngày bắt đầu đang sau ngày kết thúc.</div>';return;}
  var c=odCalc(),nar=window.innerWidth<=760;
  if(!c.days){el.innerHTML='<div class="empty">Không có đơn hàng trong khoảng ngày này. Dữ liệu hiện có từ '+esc(fdmy(odMin()))+' đến '+esc(fdmy(odMax()))+'.</div>';return;}
  var pk=0;c.h.forEach(function(x,i){if(x.n>c.h[pk].n)pk=i;});
  var h='<p class="odsum"><b>'+odNum(c.tn)+'</b> đơn'+(odF.mode==="avg"?" mỗi ngày":"")+' · giá trị trung bình <b>'+n0(c.aov)+'</b> · doanh số <b>'+money(c.tp)+'</b> · '+c.days+' ngày có dữ liệu · cao điểm <b>'+(OD_H0+pk)+'h</b> ('+odNum(c.h[pk].n)+' đơn)</p>';
  h+='<div class="rost"><table class="odt">';
  if(!nar){
    h+='<thead><tr><th>Khung giờ</th>';c.h.forEach(function(x,i){h+='<th>'+(OD_H0+i)+'h</th>';});h+='<th>Cả ngày</th></tr></thead><tbody>';
    h+='<tr><th>Số đơn</th>';c.h.forEach(function(x){h+='<td>'+(x.n?odNum(x.n):"–")+'</td>';});h+='<td><b>'+odNum(c.tn)+'</b></td></tr>';
    h+='<tr><th>Giá trị TB</th>';c.h.forEach(function(x){h+='<td>'+(x.n?odK(x.aov):"–")+'</td>';});h+='<td><b>'+odK(c.aov)+'</b></td></tr>';
    h+='<tr><th>Doanh số</th>';c.h.forEach(function(x){h+='<td>'+(x.n?odTr(x.p):"–")+'</td>';});h+='<td><b>'+odTr(c.tp)+'</b></td></tr>';
  }else{
    h+='<thead><tr><th>Giờ</th><th>Số đơn</th><th>Giá trị TB</th><th>Doanh số</th></tr></thead><tbody>';
    c.h.forEach(function(x,i){h+='<tr><th>'+(OD_H0+i)+'h</th><td>'+(x.n?odNum(x.n):"–")+'</td><td>'+(x.n?n0(x.aov):"–")+'</td><td>'+(x.n?n0(x.p):"–")+'</td></tr>';});
    h+='<tr class="odtot"><th>Cả ngày</th><td>'+odNum(c.tn)+'</td><td>'+n0(c.aov)+'</td><td>'+n0(c.tp)+'</td></tr>';
  }
  h+='</tbody></table></div><div class="odcs"><div><h3 class="odh3">Số đơn hàng theo giờ</h3>'+odChart(c.h.map(function(x){return x.n;}),function(v){return odNum(v);},"Số đơn hàng theo giờ")+'</div>'
    +'<div><h3 class="odh3">Doanh thu theo giờ</h3>'+odChart(c.h.map(function(x){return x.p;}),odTr,"Doanh thu theo giờ")+'</div></div>';
  el.innerHTML=h;
}
document.addEventListener("change",function(e){
  var t=e.target;if(!t||!t.id||t.id.indexOf("od")!==0)return;
  if(t.id==="odS")odF.store=t.value;else if(t.id==="odF"&&t.value)odF.from=t.value;else if(t.id==="odT"&&t.value)odF.to=t.value;else if(t.id==="odM")odF.mode=t.value;
  fillOrders();
});
window.addEventListener("resize",function(){if(tab==="van-hanh"&&sub==="du-lieu-don-hang"&&document.getElementById("odBody")){var n=window.innerWidth<=760;if(fillOrders._n!==n){fillOrders._n=n;fillOrders();}}});
/* ===== Vận hành: Báo cáo điều chuyển (sheet "Điều chuyển hàng hóa" trong file doanh số) ===== */
var TR=[],trF={store:"",from:"",to:"",view:"day",init:false},trSort={k:"",d:1};
function parseTransfer(X,buf){
  var wb=X.read(buf,{type:"array"}),sn=null;
  wb.SheetNames.forEach(function(n){if(!sn&&String(n).normalize("NFC").toLowerCase().indexOf("điều chuyển")>=0)sn=n;});
  if(!sn)return null;
  var r=X.utils.sheet_to_json(wb.Sheets[sn],{header:1,raw:true,defval:null}),c=null,out={rows:[],skip:0,min:"",max:""};
  for(var i=0;i<r.length;i++){
    var q=r[i]||[];
    if(q.indexOf("Ngày")>=0&&q.indexOf("CH đi")>=0){c={d:q.indexOf("Ngày"),s:q.indexOf("CH đi"),a:q.indexOf("Số lượng YC"),b:q.indexOf("Giá trị YC"),c:q.indexOf("Số lượng ĐC"),e:q.indexOf("Giá trị ĐC")};continue;}
    if(!c||c.a<0||c.b<0||c.c<0||c.e<0)continue;
    var dt=odDate(q[c.d]);if(!dt)continue;
    var id=String(q[c.s]===null?"":q[c.s]).split(" - ")[0].trim();
    var a=q[c.a],b=q[c.b],cc=q[c.c],e=q[c.e];
    if(!id||[a,b,cc,e].some(function(v){return typeof v!=="number"||isNaN(v);})){out.skip++;continue;}
    out.rows.push([dt,id,Math.round(a),Math.round(b),Math.round(cc),Math.round(e)]);
    if(!out.min||dt<out.min)out.min=dt;if(dt>out.max)out.max=dt;
  }
  return out;
}
async function saveTransfer(tr){
  var by={};tr.rows.forEach(function(x){var m=x[0].slice(0,7);(by[m]=by[m]||[]).push(x);});
  var ks=Object.keys(by);
  for(var i=0;i<ks.length;i++)await db.doc("transfer/m-"+ks[i]).set({m:ks[i],rows:by[ks[i]],at:new Date().toISOString()});
}
function trSnap(snap){
  var o=[];snap.docs.forEach(function(d){var c=d.data();if(c&&Array.isArray(c.rows))o=o.concat(c.rows);});
  TR=o;trF.init=false;
  if(tab==="van-hanh"&&sub==="bao-cao-dieu-chuyen"){var a=document.activeElement;if(!(a&&a.id&&a.id.indexOf("tr")===0))render();}
}
function trMax(){var m="";TR.forEach(function(x){if(x[0]>m)m=x[0];});return m;}
function trName(id){var s=STORES.filter(function(x){return String(x.id)===String(id);})[0];return s?id+" - "+s.n:id;}
function vTransfer(){
  var st=odStores();
  if(!trF.init){
    var mx=trMax();trF.to=mx||dstr(new Date());trF.from=mx?mx.slice(0,8)+"01":trF.to;trF.init=true;
  }
  if(!canEdit&&st.length&&!st.some(function(s){return s.id===trF.store}))trF.store=st[0].id;
  var o=(!canEdit&&st.length<=1)?"":'<option value=""'+(trF.store===""?" selected":"")+'>Cả khu vực</option>';
  st.forEach(function(s){o+='<option value="'+esc(s.id)+'"'+(s.id===trF.store?" selected":"")+'>'+esc(s.id+" - "+s.n)+'</option>';});
  return '<div style="margin-bottom:6px"><a class="back" href="#van-hanh">← Vận hành</a></div><h2 class="ptitle">Báo cáo điều chuyển</h2><section class="panel">'
   +'<div class="odf"><label>Phạm vi<select id="trS">'+o+'</select></label>'
   +'<label>Từ ngày<input type="date" id="trF" value="'+esc(trF.from)+'"></label>'
   +'<label>Đến ngày<input type="date" id="trT" value="'+esc(trF.to)+'"></label>'
   +'<label>Xem theo<select id="trV"><option value="day"'+(trF.view==="day"?" selected":"")+'>Từng ngày</option><option value="store"'+(trF.view==="store"?" selected":"")+'>Gộp theo cửa hàng</option></select></label></div>'
   +'<p class="rohint">Bấm vào tên cột để sắp xếp. Tỉ lệ hoàn thành = giá trị điều chuyển chia giá trị yêu cầu.</p>'
   +'<div id="trBody"></div></section>';
}
function fillTransfer(){
  var el=document.getElementById("trBody");if(!el)return;
  if(!TR.length){el.innerHTML='<div class="empty">Chưa có dữ liệu điều chuyển.'+(canEdit?' Bấm "Cập nhật số liệu" ở đầu trang, chọn file doanh số có sheet "Điều chuyển hàng hóa" rồi lưu.':'')+'</div>';return;}
  if(trF.from>trF.to){el.innerHTML='<div class="empty">Ngày bắt đầu đang sau ngày kết thúc.</div>';return;}
  var nar=window.innerWidth<=760,rows=[],tot={a:0,b:0,c:0,e:0};
  TR.forEach(function(x){
    if(x[0]<trF.from||x[0]>trF.to)return;
    if(trF.store?String(x[1])!==String(trF.store):!(canEdit||inScope(x[1])))return;
    if(!canEdit&&!inScope(x[1]))return;
    rows.push({d:x[0],id:x[1],a:x[2],b:x[3],c:x[4],e:x[5],n:1});
  });
  if(!rows.length){el.innerHTML='<div class="empty">Không có phiếu điều chuyển trong khoảng ngày này. Dữ liệu hiện có đến ngày '+esc(fdmy(trMax()))+'.</div>';return;}
  if(trF.view==="store"){
    var g={};rows.forEach(function(r){var o=g[r.id]=g[r.id]||{d:"",id:r.id,a:0,b:0,c:0,e:0,n:0,days:{}};o.a+=r.a;o.b+=r.b;o.c+=r.c;o.e+=r.e;o.days[r.d]=1;});
    rows=Object.keys(g).map(function(k){g[k].n=Object.keys(g[k].days).length;return g[k];});
  }
  rows.forEach(function(r){tot.a+=r.a;tot.b+=r.b;tot.c+=r.c;tot.e+=r.e;});
  function rt(r){return r.b?r.e/r.b:-1;}
  function sv(r,k){if(k==="d")return r.d;if(k==="id")return parseInt(r.id,10)||0;if(k==="n")return r.n;if(k==="r")return rt(r);return r[k];}
  var def=trF.view==="store"?"id":"d";
  var sk=trSort.k||def,sd=trSort.k?trSort.d:1;
  rows.sort(function(x,y){var u=sv(x,sk),v=sv(y,sk),c=(u<v?-1:u>v?1:0)*sd;return c||(x.d<y.d?-1:x.d>y.d?1:0)||((parseInt(x.id,10)||0)-(parseInt(y.id,10)||0));});
  function th(k,lb,cls){var on=trSort.k===k;return '<th'+(cls?' class="'+cls+'"':"")+' aria-sort="'+(on?(trSort.d<0?"descending":"ascending"):"none")+'"><button type="button" class="sbtn" data-tk="'+k+'">'+lb+'<i>'+(on?(trSort.d<0?"▼":"▲"):"↕")+'</i></button></th>';}
  function M(v){return nar?odTr(v):n0(v);}
  function pill(p){return p<0?'<span class="pill mute">–</span>':'<span class="pill '+stat(p)+'">'+pct(p,nar?0:1)+'</span>';}
  var L=nar?{yc:"SL YC",gy:"GT YC",dc:"SL ĐC",gd:"GT ĐC",r:"Tỉ lệ"}:{yc:"SL yêu cầu",gy:"Giá trị yêu cầu",dc:"SL điều chuyển",gd:"Giá trị điều chuyển",r:"Tỉ lệ hoàn thành"};
  var h='<p class="odsum">'+(trF.view==="store"?rows.length+' cửa hàng':rows.length+' dòng')+' · SL yêu cầu <b>'+n0(tot.a)+'</b> · GT yêu cầu <b>'+money(tot.b)+'</b> · SL điều chuyển <b>'+n0(tot.c)+'</b> · GT điều chuyển <b>'+money(tot.e)+'</b> · tỉ lệ <b>'+(tot.b?pct(tot.e/tot.b,1):"–")+'</b></p>';
  h+='<div class="tw"><table class="t2 trt"><thead><tr>'+(trF.view==="store"?th("id",nar?"CH":"Cửa hàng","")+(nar?"":th("n","Số ngày","r")):th("d","Ngày","")+th("id",nar?"CH":"Cửa hàng đi",""))
    +th("a",L.yc,"r")+th("b",L.gy,"r")+th("c",L.dc,"r")+th("e",L.gd,"r")+th("r",L.r,"r")+'</tr></thead><tbody>';
  var span=(trF.view==="store"&&nar)?1:2;
  h+='<tr style="font-weight:700"><td colspan="'+span+'">Tổng</td><td class="r num">'+n0(tot.a)+'</td><td class="r num">'+M(tot.b)+'</td><td class="r num">'+n0(tot.c)+'</td><td class="r num">'+M(tot.e)+'</td><td class="r">'+pill(tot.b?tot.e/tot.b:-1)+'</td></tr>';
  rows.forEach(function(r){
    var first=trF.view==="store"?'<td>'+esc(nar?r.id:trName(r.id))+'</td>'+(nar?'':'<td class="r num">'+r.n+'</td>'):'<td>'+esc(fdmy(r.d).slice(0,5))+'</td><td>'+esc(nar?r.id:trName(r.id))+'</td>';
    h+='<tr>'+first+'<td class="r num">'+n0(r.a)+'</td><td class="r num">'+M(r.b)+'</td><td class="r num">'+n0(r.c)+'</td><td class="r num">'+M(r.e)+'</td><td class="r">'+pill(rt(r))+'</td></tr>';
  });
  el.innerHTML=h+'</tbody></table></div>';
}
document.addEventListener("change",function(e){
  var t=e.target;if(!t||!t.id||t.id.indexOf("tr")!==0||t.id.length!==3)return;
  if(t.id==="trS")trF.store=t.value;else if(t.id==="trF"&&t.value)trF.from=t.value;else if(t.id==="trT"&&t.value)trF.to=t.value;else if(t.id==="trV"){trF.view=t.value;trSort.k="";}
  fillTransfer();
});
document.addEventListener("click",function(e){
  var b=e.target.closest&&e.target.closest("button[data-tk]");if(!b)return;
  var k=b.getAttribute("data-tk");
  if(trSort.k===k)trSort.d=-trSort.d;else{trSort.k=k;trSort.d=(k==="id"||k==="d")?1:-1;}
  fillTransfer();
});
window.addEventListener("resize",function(){if(tab==="van-hanh"&&sub==="bao-cao-dieu-chuyen"&&document.getElementById("trBody")){var n=window.innerWidth<=760;if(fillTransfer._n!==n){fillTransfer._n=n;fillTransfer();}}});
function route(){
  var t=(location.hash||"").slice(1);sub="";editId="";
  if(t==="van-hanh-lich-lam-viec"){tab="van-hanh";sub="lich-lam-viec";}
  else if(t==="van-hanh-du-lieu-don-hang"){tab="van-hanh";sub="du-lieu-don-hang";}
  else if(t==="van-hanh-bao-cao-dieu-chuyen"){tab="van-hanh";sub="bao-cao-dieu-chuyen";}
  else if(t==="cong-viec-dinh-ki"||t==="cong-viec-phat-sinh"||t==="cong-viec-thong-ke"||t==="cong-viec-lich-su"||t==="cong-viec-rut-gon"){tab="cong-viec";sub=t.slice(10);}
  else tab=["tong-quan","cua-hang","nhan-vien","van-hanh","cong-viec","phan-quyen"].indexOf(t)>=0?t:"tong-quan";
  if(permReady&&!allowedTab(tab)){tab=firstAllowed()||"none";sub="";}
  render();
}
document.getElementById("main").addEventListener("input",function(e){
  if(e.target.id==="pQ"){clearTimeout(pSearchT);pSearchT=setTimeout(permSearch,250);return;}
});
document.getElementById("main").addEventListener("change",function(e){
  if(e.target.classList&&e.target.classList.contains("pfin")){saveProof(e.target.id.slice(3),e.target.getAttribute("data-s")||"",e.target.value,true);return;}
  var msx=e.target.closest&&e.target.closest(".msel");if(msx){msUpdate(msx);return;}
  var pe=e.target.closest&&e.target.closest(".pe");
  if(pe&&canEdit){savePerm(pe.dataset.pid,collectPerm(pe));return;}
  if(e.target.classList&&e.target.classList.contains("csel")){var ctk=e.target.closest(".task");var cid=ctk&&ctk.getAttribute("data-id");if(cid){doSel[cid]=e.target.value;fillTasks();}}
});
document.getElementById("main").addEventListener("focusin",function(e){if(e.target.id==="pQ"&&!e.target.value)permSearch();});
document.addEventListener("click",function(e){
  var mb=e.target.closest&&e.target.closest(".ms-btn");
  if(mb){var box=mb.parentNode,pop=box.querySelector(".ms-pop"),open=pop.hidden;msCloseAll(box);pop.hidden=!open;mb.setAttribute("aria-expanded",String(open));return;}
  if(!(e.target.closest&&e.target.closest(".msel")))msCloseAll();
});
document.addEventListener("keydown",function(e){if(e.key==="Escape")msCloseAll();});
document.getElementById("main").addEventListener("click",function(e){
  var b=e.target.closest("button[data-act]"); if(!b)return;
  var act=b.dataset.act,id=b.dataset.id;
  if(act==="done"){var cs=b.closest(".acts").querySelector(".csel"),t0=tasks.filter(function(x){return x.id===id;})[0];var pin=document.getElementById("pf_"+id);toggleDone(id,cs?cs.value:(t0?t0.store:""),pin?pin.value:"");}
  else if(act==="pickstore"){doSel[id]=b.dataset.store;fillTasks();if(b.dataset.info)toast(b.dataset.info,4500);}
  else if(act==="chipinfo"){toast(b.dataset.info,4500);}
  else if(act==="waive"||act==="waivecard"||act==="waiveall"){waiveClick(b,act);}
  else if(act==="del"){
    if(b.dataset.armed){delTask(id);}
    else{b.dataset.armed="1";b.textContent="Bấm lại để xóa";setTimeout(function(){if(b.isConnected){delete b.dataset.armed;b.textContent="Xóa";}},3000);}
  }
  else if(act==="perm-add"){addPerm(id);}
  else if(act==="perm-del"){
    if(b.dataset.armed){try{db.doc("perms/"+id).delete();toast("Đã xóa. Người này về quyền mặc định.");}catch(e){toast("Chưa xóa được.");}}
    else{b.dataset.armed="1";b.textContent="Bấm lại để xóa";setTimeout(function(){if(b.isConnected){delete b.dataset.armed;b.textContent="Xóa";}},3000);}
  }
  else if(act==="edit"){editId=id;render();var fp=document.getElementById("formPanel");if(fp&&fp.scrollIntoView)fp.scrollIntoView({block:"start"});}
  else if(act==="cancel-edit"){editId="";render();}
});
var UPD="", updPending=null;
function $(id){return document.getElementById(id);}
function fdt(iso){var d=new Date(iso);if(isNaN(d.getTime()))return "";return pad(d.getDate())+"/"+pad(d.getMonth()+1)+" "+pad(d.getHours())+":"+pad(d.getMinutes());}
function setSub(){$("sub").textContent=AREA+" · "+STORES.length+" cửa hàng · "+TEAMS.length+" team · "+MONTH+", lũy kế đến hết "+ASOF+(UPD?" · cập nhật "+UPD:"");}
function applyData(d){
  STORES=d.stores;TEAMS=d.teams;D1=d.d1||D1;AREA=d.area||AREA;MONTH=d.month||MONTH;ASOF=d.asof||ASOF;UPD=d.updatedAt?fdt(d.updatedAt):"";
  byId={};STORES.forEach(function(s){byId[s.id]=s;});ALL=agg(STORES);setSub();
}
function titleCase(s){return s.toLowerCase().split(/\s+/).map(function(w){return w==="kv"?"KV":w.charAt(0).toUpperCase()+w.slice(1);}).join(" ");}
function loadXlsx(){return new Promise(function(res,rej){
  if(window.XLSX)return res(window.XLSX);
  var s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
  s.onload=function(){res(window.XLSX);};s.onerror=function(){rej(new Error("xlsx"));};document.body.appendChild(s);
});}
function num(x){return typeof x==="number"&&isFinite(x)?x:null;}
function sdate(v){if(typeof v!=="number"||!isFinite(v)||v<20000||v>80000)return null;return new Date(Math.floor(v-25569)*86400000).toISOString().slice(0,10);}
function parseStaff(X,buf){
  var wb=X.read(buf,{type:"array"}),ws=wb.Sheets["Data"];
  if(!ws)return null;
  var rows=X.utils.sheet_to_json(ws,{header:1,raw:true,defval:null}),agg={},emps={},stores={},total=0,bad=0,dup=0,fix=0,mn="9",mx="";
  function N(v){return typeof v==="number"&&isFinite(v)?v:0;}
  function sid(v){return typeof v==="number"?String(Math.round(v)):String(v==null?"":v).trim();}
  var nv=wb.Sheets["Danh sách nhân sự"];
  if(nv)X.utils.sheet_to_json(nv,{header:1,raw:true,defval:null}).forEach(function(r){
    if(r&&r[1]!=null&&r[2]!=null){emps[String(r[1]).trim().toUpperCase()]=[String(r[2]).trim(),sid(r[0]),""];}
  });
  var cs=wb.Sheets["Danh sách cửa hàng"];
  if(cs)X.utils.sheet_to_json(cs,{header:1,raw:true,defval:null}).forEach(function(r){if(r&&r[0]!=null&&r[1]!=null)stores[sid(r[0])]=String(r[1]).trim();});
  for(var i=1;i<rows.length;i++){
    var r=rows[i];if(!r||r[0]==null)continue;total++;
    var ts=sdate(r[0]),dt=sdate(r[1]),code=String(r[3]==null?"":r[3]).trim().toUpperCase(),st=sid(r[2]);
    if(!ts||!dt||!/^B\d{3,6}$/.test(code)||!st){bad++;continue;}
    var gap=(Date.parse(ts)-Date.parse(dt))/86400000;
    if(gap<-1||gap>14){bad++;continue;}
    var key=code+"|"+dt+"|"+st,a=agg[key];
    if(!a)a=agg[key]=[dt,st,code,0,0,0,0,0,0];else dup++;
    var rv=N(r[7]),bl=N(r[8]),fs=N(r[10]),nm=N(r[11]);
    if(bl>300){bl=0;fix++;} if(fs>rv){fs=0;fix++;} if(nm>rv){nm=0;fix++;}
    a[3]+=N(r[6]);a[4]+=rv;a[5]+=bl;a[6]+=N(r[9]);a[7]+=fs;a[8]+=nm;
    var role=r[5]==null?"":String(r[5]).trim();
    if(!emps[code])emps[code]=[String(r[4]==null?code:r[4]).trim(),st,role];else if(role)emps[code][2]=role;
    if(dt<mn)mn=dt;if(dt>mx)mx=dt;
  }
  var out=Object.keys(agg).map(function(k){return agg[k];});
  out.sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:0;});
  return {kind:"staff",rows:out,emps:emps,stores:stores,total:total,bad:bad,dup:dup,fix:fix,min:mn,max:mx};
}
function parseSheet(X,buf){
  var wb=X.read(buf,{type:"array"});
  var name=wb.SheetNames.indexOf("BẢNG CHÍNH")>=0?"BẢNG CHÍNH":wb.SheetNames[0];
  var rows=X.utils.sheet_to_json(wb.Sheets[name],{header:1,raw:true,defval:null});
  var title=String((rows[0]&&rows[0][0])||""), m=title.match(/TH[ÁA]NG\s+(\d{1,2})\/(\d{4})\s*(.*)$/i);
  var stores=[],pending=[],teams=[],fileTotal=null;
  for(var i=2;i<rows.length;i++){
    var r=rows[i]||[],a=r[0],b=r[1];
    if(typeof a==="string"&&a.trim().toUpperCase()==="TỔNG"){fileTotal=num(r[7]);break;}
    if(typeof b==="string"&&/^team\s/i.test(b.trim())){
      var t=b.trim().replace(/^team\s+/i,"");
      if(pending.length){pending.forEach(function(s){s.t=t;stores.push(s);});teams.push(t);}
      pending=[];continue;
    }
    if(a!=null&&b!=null&&num(r[7])!=null&&num(r[4])!=null){
      pending.push({id:String(a),n:String(b),cy:num(r[6])||0,th:num(r[7]),tg:num(r[4]),a0:num(r[10])||0,a1:num(r[11])||0,b0:num(r[13])||0,b1:num(r[14])||0,i0:num(r[16])||0,i1:num(r[17])||0});
    }
  }
  if(pending.length){pending.forEach(function(s){s.t="Khác";stores.push(s);});teams.push("Khác");}
  var d1={},d1Total=null,s1=wb.Sheets["D-1"];
  if(s1){
    var r1=X.utils.sheet_to_json(s1,{header:1,raw:true,defval:null});
    for(var j=2;j<r1.length;j++){
      var q=r1[j]||[],nm=q[0];
      if(typeof nm!=="string")continue;
      if(/^T[ỔO]NG/i.test(nm.trim())){d1Total=num(q[2]);continue;}
      var mm=nm.match(/^\s*(\d+)\s*-/);
      if(mm&&num(q[1])!=null&&num(q[2])!=null)d1[mm[1]]=[Math.round(q[2]),Math.round(q[1])];
    }
  }
  return {d1:d1,d1Total:d1Total,d1Found:!!s1,stores:stores,teams:teams,month:m?"Tháng "+m[1]+"/"+m[2]:MONTH,area:(m&&m[3].trim())?titleCase(m[3].trim()):AREA,fileTotal:fileTotal};
}
setSub();
$("updDate").value=TODAY;
$("updBtn").addEventListener("click",function(){var p=$("updPanel");p.hidden=!p.hidden;if(!p.hidden)updMemShow();});
$("updCancel").addEventListener("click",function(){$("updPanel").hidden=true;});
$("updFile").addEventListener("change",function(e){updProcess(e.target.files[0]);});
async function updProcess(f){
  updPending=null;$("updGo").disabled=true;
  var m=$("updMsg");
  if(!f){m.textContent="";return;}
  m.textContent="Đang đọc file…";
  try{
    var X=await loadXlsx(),buf=await f.arrayBuffer();
    var sn=X.read(buf,{type:"array",bookSheets:true}).SheetNames||[];
    try{
      var w0=X.read(buf,{type:"array",sheetRows:3}),h0=(X.utils.sheet_to_json(w0.Sheets[w0.SheetNames[0]],{header:1,defval:null})[0])||[];
      if(h0.indexOf("Transaction No.")>=0&&h0.indexOf("Payment")>=0){
        var od=parseOrders(X,buf);
        if(!od.rows){m.textContent="Không đọc được đơn hàng nào. Kiểm tra file có các cột Transaction No., Store No., Date, Time, Payment.";return;}
        od.fileName=f.name;updPending=od;var nst=Object.keys(od.stores).length;
        m.textContent="Số liệu đơn hàng: đọc "+n0(od.rows)+" đơn, "+nst+" cửa hàng, từ "+fdmy(od.min)+" đến "+fdmy(od.max)+", tổng giá trị "+money(od.pay)+"."
          +(od.ret?" Bỏ qua "+n0(od.ret)+" giao dịch hoàn trả hoặc giá trị không dương.":"")
          +(od.hrOut?" Bỏ qua "+n0(od.hrOut)+" đơn ngoài khung 7h đến 23h.":"")
          +(od.skip?" Bỏ qua "+n0(od.skip)+" dòng thiếu ngày, giờ hoặc giá trị.":"")
          +" Ngày nào đã có dữ liệu sẽ được thay bằng dữ liệu trong file.";
        $("updGo").disabled=false;return;
      }
    }catch(eo){}
    if(sn.indexOf("Data")>=0&&sn.indexOf("BẢNG CHÍNH")<0){
      var sd=parseStaff(X,buf);
      if(!sd||!sd.rows.length){m.textContent="Không đọc được báo cáo nhân viên nào. Kiểm tra file có sheet Data đúng thứ tự cột như file KẾT QUẢ LÀM VIỆC NGÀY.";return;}
      var nE={};sd.rows.forEach(function(r){nE[r[2]]=1;});
      sd.fileName=f.name;updPending=sd;
      m.textContent="Số liệu nhân viên: đọc "+n0(sd.total)+" dòng báo cáo, "+n0(Object.keys(nE).length)+" nhân viên, từ "+fdmy(sd.min)+" đến "+fdmy(sd.max)+"."
        +(sd.dup?" "+n0(sd.dup)+" dòng trùng mã và ngày được cộng gộp, giống sheet BẢNG CHỈ SỐ.":"")
        +(sd.bad?" Bỏ qua "+n0(sd.bad)+" dòng sai ngày báo cáo hoặc sai mã nhân viên.":"")
        +(sd.fix?" Có "+n0(sd.fix)+" ô nhập bất thường (bill trên 300, hoặc doanh số thời trang/Nimo lớn hơn doanh số) được tính bằng 0.":"");
      $("updGo").disabled=false;return;
    }
    var d=parseSheet(X,buf);
    if(!d.stores.length){m.textContent="Không đọc được cửa hàng nào. Kiểm tra file có sheet BẢNG CHÍNH và đúng thứ tự cột như file cũ.";return;}
    var bad=d.stores.filter(function(s){return !(s.tg>0&&s.cy>0&&s.a0>0&&s.b0>0&&s.b1>0);});
    if(bad.length){m.textContent="Thiếu số liệu ở "+bad.length+" cửa hàng (target, cùng kỳ, AOV hoặc bill đang trống), ví dụ: "+bad[0].n+". Sửa file rồi chọn lại.";return;}
    var a=agg(d.stores),msg="Đọc được "+d.stores.length+" cửa hàng, "+d.teams.length+" team ("+d.teams.join(", ")+"). Thực hiện "+money(a.th)+", target "+money(a.tg)+", đạt "+pct(a.p,1)+".";
    if(d.fileTotal!=null&&Math.abs(d.fileTotal-a.th)>1)msg+=" Lưu ý: tổng thực hiện khác dòng TỔNG của file ("+money(d.fileTotal)+"), anh kiểm tra lại.";
    var d1n=Object.keys(d.d1).length,d1miss=d.stores.filter(function(s){return !d.d1[s.id];}).length,d1sum=0;
    Object.keys(d.d1).forEach(function(k){d1sum+=d.d1[k][0];});
    if(!d.d1Found)msg+=" Không thấy sheet D-1, mục Doanh số ngày D-1 sẽ để trống.";
    else if(d1miss)msg+=" Sheet D-1 thiếu "+d1miss+" cửa hàng.";
    else msg+=" Đã đọc sheet D-1 ("+d1n+" cửa hàng, doanh số "+money(d1sum)+").";
    if(d.d1Found&&d.d1Total!=null&&Math.abs(d.d1Total-d1sum)>1)msg+=" Lưu ý: tổng D-1 khác dòng TỔNG KHU VỰC của sheet ("+money(d.d1Total)+"), anh kiểm tra lại.";
    try{d.transfer=parseTransfer(X,buf);}catch(et){d.transfer=null;}
    if(d.transfer&&d.transfer.rows.length)msg+=" Sheet Điều chuyển hàng hóa: "+n0(d.transfer.rows.length)+" dòng, từ "+fdmy(d.transfer.min)+" đến "+fdmy(d.transfer.max)+(d.transfer.skip?", bỏ qua "+d.transfer.skip+" dòng thiếu số liệu":"")+".";
    else msg+=" Không thấy sheet Điều chuyển hàng hóa, báo cáo điều chuyển giữ nguyên.";
    d.fileName=f.name;updPending=d;m.textContent=msg;$("updGo").disabled=false;
  }catch(err){m.textContent="Không đọc được file. Kiểm tra mạng, dùng file .xlsx rồi thử lại.";}
}
async function updSave(){
  if(!updPending||!db){toast("Chưa lưu được. Cần đăng nhập.");return;}
  if(updPending.kind==="orders"){
    var odp=updPending;$("updGo").disabled=true;
    try{
      await saveOrders(odp);
      toast("Đã cập nhật dữ liệu đơn hàng");$("updPanel").hidden=true;$("updFile").value="";$("updMsg").textContent="";updPending=null;
      if(tab==="van-hanh"&&sub==="du-lieu-don-hang")render();
    }catch(err){toast("Chưa lưu được dữ liệu đơn hàng. Cần quyền chỉnh sửa trang.");$("updGo").disabled=false;}
    return;
  }
  if(updPending.kind==="staff"){
    var sd=updPending,by={};$("updGo").disabled=true;
    sd.rows.forEach(function(r){var k=r[0].slice(0,7);(by[k]=by[k]||[]).push(r);});
    try{
      var ks=Object.keys(by);
      for(var i=0;i<ks.length;i++)await db.doc("report/staff-"+ks[i]).set({m:ks[i],rows:by[ks[i]]});
      await db.doc("report/staff-list").set({emps:sd.emps,stores:sd.stores,info:{at:new Date().toISOString(),file:sd.fileName,total:sd.total,bad:sd.bad,dup:sd.dup,fix:sd.fix}});
      toast("Đã cập nhật số liệu nhân viên");$("updPanel").hidden=true;$("updFile").value="";$("updMsg").textContent="";updPending=null;
    }catch(err){toast("Chưa lưu được số liệu. Cần quyền chỉnh sửa trang.");$("updGo").disabled=false;}
    return;
  }
  var p=$("updDate").value.split("-"),asof=p.length===3?p[2]+"/"+p[1]:ASOF,d=updPending;
  var obj={d1:d.d1,stores:d.stores,teams:d.teams,month:d.month,area:d.area,asof:asof,fileName:d.fileName,updatedAt:new Date().toISOString()};
  $("updGo").disabled=true;
  try{
    await db.doc("report/current").set(obj);
    if(d.transfer&&d.transfer.rows.length)await saveTransfer(d.transfer);
    toast("Đã cập nhật số liệu");$("updPanel").hidden=true;$("updFile").value="";$("updMsg").textContent="";updPending=null;
  }catch(err){toast("Chưa lưu được số liệu. Cần quyền chỉnh sửa trang.");$("updGo").disabled=false;}
}
$("updGo").addEventListener("click",updSave);
/* ===== Nhớ file đã chọn để "Làm mới dữ liệu cũ" (Chrome/Edge trên máy tính) ===== */
var UPD_LB={report:"Doanh số",staff:"Nhân viên",orders:"Đơn hàng"},updNoPicker=false;
function idbOpen(){return new Promise(function(res,rej){var r=indexedDB.open("dh-files",1);r.onupgradeneeded=function(){r.result.createObjectStore("h");};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};});}
function idbPut(k,v){return idbOpen().then(function(d){return new Promise(function(res,rej){var t=d.transaction("h","readwrite");t.objectStore("h").put(v,k);t.oncomplete=function(){res();};t.onerror=function(){rej(t.error);};});});}
function idbAll(){return idbOpen().then(function(d){return new Promise(function(res,rej){var o={},q=d.transaction("h","readonly").objectStore("h").openCursor();q.onsuccess=function(){var c=q.result;if(c){o[c.key]=c.value;c.continue();}else res(o);};q.onerror=function(){rej(q.error);};});});}
function updCanPick(){return !!(window.showOpenFilePicker&&window.indexedDB)&&!updNoPicker;}
async function updMemShow(){
  var el=$("updMem");if(!el)return;
  if(!updCanPick()){el.textContent="";return;}
  try{
    var all=await idbAll(),t=[];
    ["report","staff","orders"].forEach(function(k){if(all[k])t.push(UPD_LB[k]+": "+all[k].name);});
    el.textContent=t.length?"Đã nhớ file: "+t.join(" · ")+".":"Chưa nhớ file nào. Chọn file một lần bằng Chrome hoặc Edge trên máy tính, lần sau bấm Làm mới dữ liệu cũ.";
  }catch(e){el.textContent="";}
}
function updDt(ms){var d=new Date(ms);return pad(d.getDate())+"/"+pad(d.getMonth()+1)+" "+pad(d.getHours())+":"+pad(d.getMinutes());}
$("updFile").addEventListener("click",async function(e){
  if(!updCanPick())return;
  e.preventDefault();
  var h=null,f=null;
  try{
    var hs=await window.showOpenFilePicker({multiple:false,types:[{description:"File Excel",accept:{"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":[".xlsx",".xlsm"]}}]});
    h=hs[0];f=await h.getFile();
  }catch(er){
    if(er&&er.name==="AbortError")return;
    updNoPicker=true;$("updFile").click();return;
  }
  await updProcess(f);
  if(updPending){
    try{await idbPut(updPending.kind||"report",{handle:h,name:f.name,at:Date.now()});updMemShow();}catch(e2){}
  }
});
$("updRefresh").addEventListener("click",async function(){
  var m=$("updMsg"),b=this;
  if(!updCanPick()){m.textContent="Trình duyệt này không cho đọc lại file theo đường dẫn cũ. Dùng Chrome hoặc Edge trên máy tính: chọn file một lần bằng ô File Excel, những lần sau bấm Làm mới dữ liệu cũ.";return;}
  b.disabled=true;$("updGo").disabled=true;
  var ok=[],fail=[];
  try{
    var all=await idbAll(),keys=["report","staff","orders"].filter(function(k){return all[k];});
    if(!keys.length){m.textContent="Chưa nhớ file nào. Chọn file một lần bằng ô File Excel (Chrome hoặc Edge), những lần sau bấm Làm mới dữ liệu cũ.";return;}
    var granted={};
    for(var i=0;i<keys.length;i++){
      var h=all[keys[i]].handle;
      try{
        var pm=await h.queryPermission({mode:"read"});
        if(pm!=="granted")pm=await h.requestPermission({mode:"read"});
        granted[keys[i]]=(pm==="granted");
      }catch(e1){granted[keys[i]]=false;}
    }
    for(var j=0;j<keys.length;j++){
      var k=keys[j],lb=UPD_LB[k];
      if(!granted[k]){fail.push(lb+": chưa được cấp quyền đọc file");continue;}
      try{
        var f=await all[k].handle.getFile();
        m.textContent="Đang đọc "+lb+": "+f.name+"…";
        await updProcess(f);
        if(!updPending||((updPending.kind||"report")!==k)){fail.push(lb+": file không đọc được hoặc không đúng loại");updPending=null;continue;}
        await updSave();
        if(updPending){fail.push(lb+": chưa lưu được");updPending=null;continue;}
        ok.push(lb+" ("+f.name+", sửa lúc "+updDt(f.lastModified)+")");
      }catch(e2){fail.push(lb+": không tìm thấy file (đã đổi tên, di chuyển hoặc xóa). Chọn lại file.");}
    }
  }catch(e){fail.push("Không đọc được danh sách file đã nhớ");}
  finally{b.disabled=false;}
  $("updPanel").hidden=false;
  m.textContent=(ok.length?"Đã làm mới: "+ok.join("; ")+". ":"")+(fail.length?"Chưa làm mới được: "+fail.join("; ")+".":"");
  toast(fail.length?(ok.length?"Làm mới một phần, xem chi tiết trong khung cập nhật":"Chưa làm mới được dữ liệu"):"Đã làm mới dữ liệu từ file gần nhất",4500);
  updMemShow();
});
function closeNavMenu(){["navMenu","navMenuOps"].forEach(function(id){var m=document.getElementById(id);if(m)m.hidden=true;});["navSales","navOps"].forEach(function(id){var b=document.getElementById(id);if(b)b.setAttribute("aria-expanded","false");});}
(function(){
  [["navSales","navMenu"],["navOps","navMenuOps"]].forEach(function(p){
    var b=document.getElementById(p[0]),m=document.getElementById(p[1]);
    if(!b||!m)return;
    b.addEventListener("click",function(e){
      e.stopPropagation();
      var was=!m.hidden;closeNavMenu();
      if(was)return;
      var r=b.getBoundingClientRect();
      m.hidden=false;
      m.style.top=(r.bottom+4)+"px";
      m.style.left=Math.max(8,Math.min(r.left,window.innerWidth-m.offsetWidth-8))+"px";
      b.setAttribute("aria-expanded","true");
    });
    m.addEventListener("click",function(e){e.stopPropagation();if(e.target.closest("a"))closeNavMenu();});
  });
  document.addEventListener("click",closeNavMenu);
  document.addEventListener("keydown",function(e){if(e.key==="Escape"){closeNavMenu();}});
  window.addEventListener("resize",closeNavMenu);
})();
window.addEventListener("hashchange",route);
route();

/* ---------- Dữ liệu chung ---------- */
(async function(){
  try{
    var u=await claude.use("user");
    userNs=u;
    canEdit=(u?await u.canEdit():false)||false;
    try{myUid=(u?await u.id():"")||"";}catch(e0){}
    var authProf=(window.AUTH_CONTEXT&&window.AUTH_CONTEXT.profile)||null;
    var isAsmRole=!!(authProf&&String(authProf.role||"").toUpperCase()==="ASM");
    if(authProf){
      realAdmin=isAsmRole;
      canEdit=isAsmRole;
      viewAs=isAsmRole?"":"default";
      if(!isAsmRole){
        var sc=(authProf.stores&&authProf.stores.store_code)||authProf.store_code||"";
        if(sc){myStore=String(sc);doStore=String(sc);ownSt=String(sc);}
      }
    }else{
      realAdmin=canEdit;
      if(!u){canEdit=true;realAdmin=true;viewAs="";}
    }
    var r=document.getElementById("role");
    updRole();
    if(realAdmin){
      r.classList.add("sw");r.setAttribute("role","button");r.tabIndex=0;r.setAttribute("aria-haspopup","menu");r.setAttribute("aria-expanded","false");
      var tg=function(){if(document.getElementById("roleMenu").hidden)openRoleMenu();else closeRoleMenu();};
      r.addEventListener("click",tg);
      r.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();tg();}});
      document.getElementById("roleMenu").addEventListener("click",function(e){var b=e.target.closest("button[data-mode]");if(b)setMode(b.dataset.mode);});
      document.addEventListener("click",function(e){if(!e.target.closest("#role")&&!e.target.closest("#roleMenu"))closeRoleMenu();});
      document.addEventListener("keydown",function(e){if(e.key==="Escape")closeRoleMenu();});
    }else{
      r.classList.remove("sw");r.removeAttribute("role");r.removeAttribute("tabindex");
      var rm=document.getElementById("roleMenu");if(rm)rm.hidden=true;
    }
    $("updBtn").hidden=!canEdit;
    db=await claude.use("db");
    if(!db){
      /* Static preview only: keep ASM navigation visible but do not offer a non-working upload action. */
      $("updBtn").hidden=true;
      tasksState="off";permReady=true;route();return;
    }
    if(canEdit&&realAdmin)setupImport();
    try{db.doc("report/current").onSnapshot(function(s){
      if(s&&s.exists){var d=s.data();if(d&&d.stores&&d.stores.length){applyData(d);if(tab==="tong-quan"||tab==="cua-hang")route();}}
    });}catch(e){}
    try{db.collection("roster").onSnapshot(roSnap,function(){});}catch(er){}
    try{db.collection("orders").onSnapshot(odSnap,function(){});}catch(er){}
    try{db.collection("transfer").onSnapshot(trSnap,function(){});}catch(er){}
    try{db.collection("perms").onSnapshot(function(snap){
      var m={},df=null;
      snap.docs.forEach(function(d){var c=d.data();if(!c)return;if(d.id==="default")df=c;else m[d.id]=c;});
      permDocs=m;permDefault=df;var first=!permReady;permReady=true;if(!first&&canEdit&&tab==="phan-quyen")fillPerm();else route();
    },function(){permReady=true;route();});}catch(ep){permReady=true;}
    try{db.collection("report").onSnapshot(function(snap){
      var mo={},ls2=null;
      snap.docs.forEach(function(d){var c=d.data();if(!c)return;
        if(d.id==="staff-list")ls2=c;else if(/^staff-\d{4}-\d{2}$/.test(d.id)&&c.rows)mo[d.id]=c.rows;});
      var rows=[];Object.keys(mo).sort().forEach(function(k){rows=rows.concat(mo[k]);});
      ST.rows=rows;ST.emps=(ls2&&ls2.emps)||{};ST.stores=(ls2&&ls2.stores)||{};ST.info=ls2&&ls2.info||null;
      ST.min="9";ST.max="";rows.forEach(function(r){if(r[0]<ST.min)ST.min=r[0];if(r[0]>ST.max)ST.max=r[0];});
      if(!rows.length)ST.min="";
      if(stF.auto||(stF.from&&(stF.from<ST.min||stF.from>ST.max))){stF.from="";stF.to="";stF.auto=true;}
      if(tab==="nhan-vien")render();
    },function(){});}catch(e4){}
    var timer=setTimeout(function(){if(tasksState==="loading"){tasksState="error";if(tab==="cong-viec")fillTasks();}},10000);
    db.collection("tasks").onSnapshot(function(snap){
      clearTimeout(timer);
      tasks=snap.docs.map(function(d){return d.data();}).filter(function(t){return t&&t.id;});
      tasksState="ready";updateBadge();
      refreshTasks();
    },function(){clearTimeout(timer);tasksState="error";if(tab==="cong-viec")fillTasks();});
    try{db.collection("completions").onSnapshot(function(snap){
      var m={};
      snap.docs.forEach(function(d){var c=d.data();if(c&&c.taskId&&c.store){var a=(m[c.taskId]=m[c.taskId]||{});(a[c.store]=a[c.store]||{})[c.key]={at:c.at||"",p:c.proof||""};}});
      comps=m;updateBadge();
      refreshTasks();
    },function(){});}catch(e3){}
    route();
  }catch(e){tasksState="off";permReady=true;route();}
})();

/* ===== Trợ lý AI (nút nổi + khung chat) ===== */
(function(){
  var hist=[],busy=false,built=false,fab,panel,msgs,inp,sendB;
  function fm(n){return Math.round(n).toLocaleString("vi-VN");}
  function formatReply(t){
    return String(t||"")
      .replace(/\r\n/g,"\n")
      .replace(/^\s*#{1,6}\s*/gm,"")
      .replace(/^(\s*)[*+]\s+/gm,"$1- ")
      .replace(/\*\*([^*]+)\*\*/g,"$1")
      .replace(/__([^_]+)__/g,"$1")
      .replace(/\*([^*\n]+)\*/g,"$1")
      .replace(/[*#]/g,"")
      .replace(/\n{3,}/g,"\n\n")
      .trim();
  }
  function buildContext(){
    var L=[],now=new Date();
    L.push("Khu vực: "+AREA+" | "+MONTH+" | đến "+ASOF+" | hiện tại "+dstr(now)+" "+("0"+now.getHours()).slice(-2)+":"+("0"+now.getMinutes()).slice(-2));
    L.push("Quyền: "+(canEdit?"ASM (toàn khu vực)":"QLCH (cửa hàng được phân quyền)"));
    L.push("\nCỬA HÀNG (mã | tên | team | TH tháng | target | %HT | cùng kỳ | %CK | AOV | bill | item/bill | D-1 TH/TG | %D-1):");
    var tt={},ta={th:0,tg:0,cy:0};
    STORES.forEach(function(s){
      if(!inScope(s.id))return;
      var d=D1[s.id]||[0,0];
      L.push(s.id+" | "+s.n+" | "+s.t+" | "+fm(s.th)+" | "+fm(s.tg)+" | "+(s.tg?(s.th/s.tg*100).toFixed(1):"0")+"% | "+fm(s.cy)+" | "+(s.cy?(s.th/s.cy*100-100).toFixed(1):"0")+"% | "+fm(s.a0)+"->"+fm(s.a1)+" | "+s.b0+"->"+s.b1+" | "+s.i0+"->"+s.i1+" | "+fm(d[0])+"/"+fm(d[1])+" | "+(d[1]?(d[0]/d[1]*100).toFixed(1):"0")+"%");
      var x=tt[s.t]||(tt[s.t]={th:0,tg:0,cy:0,n:0});x.th+=s.th;x.tg+=s.tg;x.cy+=s.cy;x.n++;ta.th+=s.th;ta.tg+=s.tg;ta.cy+=s.cy;
    });
    Object.keys(tt).forEach(function(k){var x=tt[k];L.push("TEAM "+k+" ("+x.n+" CH): TH "+fm(x.th)+", TG "+fm(x.tg)+", %HT "+(x.tg?(x.th/x.tg*100).toFixed(1):"0")+"%, CK "+fm(x.cy)+", %CK "+(x.cy?(x.th/x.cy*100-100).toFixed(1):"0")+"%");});
    L.push("TỔNG KHU VỰC: TH "+fm(ta.th)+", TG "+fm(ta.tg)+", %HT "+(ta.tg?(ta.th/ta.tg*100).toFixed(1):"0")+"%, CK "+fm(ta.cy)+", %CK "+(ta.cy?(ta.th/ta.cy*100-100).toFixed(1):"0")+"%");
    try{
      var st=calcStats();
      L.push("\nCÔNG VIỆC: tổng "+st.all.tot+", xong "+st.all.done+", trễ "+st.all.late+" (xong trễ "+st.all.dl+")");
      st.list.forEach(function(r){L.push(r.id+" "+r.n+": tổng "+r.tot+", xong "+r.done+", trễ "+r.late);});
    }catch(e){}
    try{
      if(!ST.rows.length){L.push("\nNHÂN VIÊN: chưa có số liệu.");}
      else{
        var mx=ST.max,m0=mx.slice(0,7)+"-01",d7=shiftDay(mx,-6),agg={},sd={};
        ST.rows.forEach(function(r){
          if(!inScope(r[1]))return;
          var e=agg[r[2]];if(!e)e=agg[r[2]]={c:r[2],st:{},m:[0,0,0,0,0,0],w:[0,0,0,0,0,0],l:[0,0,0,0,0,0],days:{}};
          var v=[r[4],r[3],r[5],r[6],r[7],r[8]];e.st[r[1]]=1;
          for(var q=0;q<6;q++){if(r[0]>=m0)e.m[q]+=v[q];if(r[0]>=d7)e.w[q]+=v[q];if(r[0]===mx)e.l[q]+=v[q];}
          if(r[0]>=m0)e.days[r[0]]=1;
          var k=r[1]+"|"+r[0],z=sd[k]||(sd[k]={s:r[1],d:r[0],v:[0,0,0,0,0,0],n:0});for(var q2=0;q2<6;q2++)z.v[q2]+=v[q2];z.n++;
        });
        function fv(a){return "DS "+fm(a[0])+", giờ "+a[1].toFixed(1)+", bill "+a[2]+", AOV "+(a[2]>0?fm(a[0]/a[2]):0)+", DS/h "+(a[1]>0?fm(a[0]/a[1]):0)+", zalo "+a[3]+", fash "+a[4]+", nimo "+a[5];}
        var arr=Object.keys(agg).map(function(k){return agg[k];}).sort(function(a,b){return b.m[0]-a.m[0];}).slice(0,120);
        L.push("\nNHÂN VIÊN ("+ST.min+" đến "+mx+") - tên | mã | CH | vị trí | THÁNG | 7 NGÀY | NGÀY CUỐI:");
        arr.forEach(function(e){
          var i=ST.emps[e.c]||[e.c,"",""];
          L.push((i[0]||e.c)+" | "+e.c+" | "+Object.keys(e.st).join(",")+" | "+(i[2]||"")+" | "+Object.keys(e.days).length+"ng: "+fv(e.m)+" | 7ng: "+fv(e.w)+" | cuối: "+fv(e.l));
        });
        L.push("\nTHEO CH TỪNG NGÀY (CH | ngày | số NV BC | chỉ số):");
        Object.keys(sd).sort().slice(-80).forEach(function(k){var z=sd[k];L.push(z.s+" | "+z.d+" | "+z.n+" NV | "+fv(z.v));});
      }
    }catch(e){}
    L.push("\nVIỆC (loại | tên | CH | hạn | xong | hôm nay | trễ):");
    tasks.filter(visTask).slice(0,80).forEach(function(t){
      var tg=t.store==="all"?"toàn CH":(byId[t.store]?byId[t.store].n:t.store),r="";
      try{r=(kindOf(t)==="dinh-ki"?"định kì":"phát sinh")+" | "+t.title+" | "+tg+" | "+effDue(t)+(t.dueTime?" "+t.dueTime:"")+" | "+(taskDone(t)?"xong":"chưa")+" | "+(pendToday(t)?"có":"không")+" | "+(lateAny(t)?"có":"không");}catch(e){r=t.title;}
      L.push(r);
    });
    return L.join("\n");
  }
  var SYS="Bạn là Trợ lý AI của hệ thống Điều hành khu vực. Trả lời tiếng Việt ngắn gọn, rõ bố cục, xưng 'em' và gọi 'anh/chị'. Chỉ dùng số liệu trong DỮ LIỆU, không tự bịa. TUYỆT ĐỐI KHÔNG dùng ký tự * hoặc #. Dùng gạch đầu dòng (- ) hoặc số (1., 2.), viết hoa đầu mục, mỗi ý xuống dòng rõ ràng.";
  async function ask(){
    var ctx=buildContext(),turns=hist.slice(-6);
    var sample=null;
    try{sample=await window.claude.use("sample");}catch(e){}
    if(sample){
      var arr=turns.map(function(m,i){return {role:m.role,content:i===0?SYS+"\n\nDỮ LIỆU:\n"+ctx+"\n\nCÂU HỎI:\n"+m.content:m.content};});
      if(arr[0].role!=="user")arr.shift();
      var r=await sample(arr);return formatReply(r.text);
    }
    var sb=window.supabaseClient;
    if(sb&&sb.functions){
      var res=await sb.functions.invoke("ask-assistant",{body:{messages:turns,context:ctx,system:SYS}});
      if(res.error){
        var fd="";
        try{var cx=res.error.context;if(cx&&cx.status){fd=String(cx.status);try{var tx=await cx.clone().text();if(tx)fd+=" "+tx.slice(0,160);}catch(e1){}}else if(res.error.message){fd=String(res.error.message).slice(0,160);}}catch(e2){}
        throw new Error("fn:"+fd);
      }
      var raw=(res.data&&(res.data.reply||res.data.answer||res.data.text))||"";
      if(raw)return formatReply(raw);
      if(res.data&&res.data.error)throw new Error("srv:"+res.data.error);
      throw new Error("fn");
    }
    throw new Error("none");
  }
  function add(role,text,cls){
    var d=document.createElement("div");
    d.className="aim "+(role==="user"?"u":"b")+(cls?" "+cls:"");
    d.style.whiteSpace="pre-line";
    d.textContent=role==="bot"&&!cls?formatReply(text):text;
    msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight;return d;
  }
  async function send(text){
    text=(text||"").trim();if(!text||busy)return;
    busy=true;sendB.disabled=true;inp.value="";
    add("user",text);hist.push({role:"user",content:text});
    var w=add("bot","Đang soạn câu trả lời…","wait");
    try{
      var a=await ask();w.className="aim b";w.textContent=a||"Em chưa có câu trả lời.";hist.push({role:"assistant",content:w.textContent});
    }catch(e){
      hist.pop();w.className="aim b err";
      w.textContent=String(e.message).indexOf("fn")===0?"Trợ lý AI chưa kết nối được máy chủ"+(e.message.length>3?" (chi tiết: "+e.message.slice(3)+")":"")+". Kiểm tra hàm ask-assistant đã được triển khai trên Supabase (đúng dự án đang dùng) và anh/chị đã đăng nhập.":(String(e.message).indexOf("srv:")===0?"Trợ lý AI báo lỗi: "+e.message.slice(4):"Em chưa trả lời được lúc này, anh/chị thử lại sau nhé.");
    }
    busy=false;sendB.disabled=false;inp.focus();
  }
  function open(o){
    if(!built)build();
    panel.hidden=!o;fab.setAttribute("aria-expanded",o?"true":"false");
    if(o)setTimeout(function(){inp.focus();},50);
  }
  function build(){
    built=true;
    panel=document.createElement("section");panel.className="aipanel";panel.hidden=true;panel.setAttribute("aria-label","Trợ lý AI");
    panel.innerHTML='<header><b>Trợ lý AI</b><span class="sub2">Hỏi về doanh số, cửa hàng, nhân viên, công việc</span><button type="button" class="aic" data-x="clr" title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới">Làm mới</button><button type="button" class="aic" data-x="cls" aria-label="Đóng">✕</button></header>'
     +'<div class="aimsgs" aria-live="polite"></div>'
     +'<form class="aif"><input type="text" id="aiInp" placeholder="Nhập câu hỏi…" autocomplete="off" aria-label="Câu hỏi cho Trợ lý AI"><button type="submit" class="btn">Gửi</button></form>';
    document.body.appendChild(panel);
    msgs=panel.querySelector(".aimsgs");inp=panel.querySelector("#aiInp");sendB=panel.querySelector(".aif button");
    add("bot","Em là Trợ lý AI. Anh/chị có thể hỏi về doanh số, cửa hàng, nhân viên và công việc trong phạm vi được xem.");
    panel.querySelector(".aif").addEventListener("submit",function(e){e.preventDefault();send(inp.value);});
    panel.addEventListener("click",function(e){
      var x=e.target.getAttribute&&e.target.getAttribute("data-x");
      if(x==="cls")open(false);
      if(x==="clr"){hist=[];msgs.innerHTML="";add("bot","Đã bắt đầu cuộc trò chuyện mới.");}
    });
    panel.addEventListener("keydown",function(e){if(e.key==="Escape")open(false);});
  }
  function init(){
    fab=document.createElement("button");fab.type="button";fab.className="aifab";fab.setAttribute("aria-label","Trợ lý AI");fab.setAttribute("aria-expanded","false");
    fab.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h.01M12 11h.01M15 11h.01"/></svg><span>Trợ lý AI</span>';
    fab.addEventListener("click",function(){open(!panel||panel.hidden);});
    document.body.appendChild(fab);
  }
  if(document.body)init();else document.addEventListener("DOMContentLoaded",init);
})();

})();
