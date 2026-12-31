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
function cls(v){return v>0?"stu":v<0?"dn":"";}
function sc(v){return v<0?"dn":"stu";}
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
   +'<div><div class="lbl">Việc quá hạn</div><div class="v num '+(tasksState==="ready"?(late.length?"dn":"stu"):"")+'">'+(tasksState==="ready"?late.length:"–")+'</div></div>'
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
   +kpi("Toàn khu vực",ratePill(a))+kpi("Tổng việc",n0(a.tot))+kpi("Hoàn thành",n0(a.done))+kpi("Chưa hoàn thành",n0(a.tot-a.done))+kpi("Đúng hạn",ratePill2(a))+kpi("Đã trễ",'<span class="'+(a.late?"dn":"stu")+'">'+n0(a.late)+'</span>')+'</div>';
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
  if(tab==="van-hanh"&&sub==="in-sticker")fillSticker();
  if(tab==="van-hanh"&&sub==="thu-vien")fillLib();
  if(tab==="van-hanh"&&sub==="hoc-tap")fillLearn();
  if(tab==="van-hanh"&&sub==="tag-gia")fillTag();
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

/* ===== In Sticker (Vận hành): chọn mẫu → trang in, sửa trực tiếp trên tem ===== */
var STK_L1="data:image/png;base64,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",STK_PILL="data:image/png;base64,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";
var STK={type:"",size:"",cat:"",cells:[],sync:true};
var STK_T={pct:{head:"PHẦN TRĂM GIẢM",sub:"- - -"},lt:{head:"GẠCH GIÁ",sub:"SẢN PHẨM DƯỚI 1 TRIỆU"},gt:{head:"GẠCH GIÁ",sub:"SẢN PHẨM TRÊN 1 TRIỆU"},qt:{head:"QUÀ TẶNG",sub:"CHO ĐƠN HÀNG"},km:{head:"KHUYẾN MÃI",sub:"GIẢM CÒN"},km2:{head:"KHUYẾN MÃI",sub:"QUÀ TẶNG CHO ĐƠN"},mt:{head:"MUA TẶNG",sub:"MUA 3 LON TẶNG 1 BÌNH SỮA"},km3:{head:"KHUYẾN MÃI",sub:"MUA 3 LON TẶNG 1 BÌNH SỮA"}};
var STK_S={tam:{n:8,w:72,c:2,label:"SIZE TRUNG",cls:"b"},mini:{n:15,w:58,c:3,label:"SIZE MINI",cls:"d"},nho:{n:6,w:96,c:2,label:"SIZE NHỎ",cls:"g"},vua:{n:2,w:145,c:1,label:"SIZE VỪA",cls:"o"},lon:{n:1,w:190,c:1,label:"SIZE LỚN",cls:"r"}};
var STK_SR={mot:{n:1,w:270,c:1,land:1,label:"1 STICKER",cls:"r"},vua:{n:2,w:144,c:1,label:"MẶC ĐỊNH",cls:"o"},bon:{n:4,w:140,c:2,land:1,label:"4 STICKER",cls:"g"}};
function stkIsR(t){return t==="km"||t==="km2"||t==="km3";}
function stkSz(t,s){return (stkIsR(t)?STK_SR:STK_S)[s]||null;}
function stkDef(t){
  if(t==="km3")return {title:"KHUYẾN MÃI",name:"MUA 3 LON",gift:"TẶNG 1 BÌNH SỮA",foot:"CHI TIẾT VUI LÒNG LIÊN HỆ NHÂN VIÊN TƯ VẤN HỖ TRỢ"};
  if(t==="mt")return {title:"KHUYẾN MÃI",name:"MUA 3 LON",gift:"TẶNG 1 BÌNH SỮA",time:"00.00 - 00.00"};
  if(t==="km2")return {title:"KHUYẾN MÃI",name:"QUÀ TẶNG CHO ĐƠN",price:"000.000đ",foot:"CHI TIẾT VUI LÒNG LIÊN HỆ NHÂN VIÊN TƯ VẤN HỖ TRỢ"};
  if(t==="km")return {title:"KHUYẾN MÃI",name:"TÊN SẢN PHẨM",pre:"giảm còn",price:"000.000đ",foot:"CHI TIẾT VUI LÒNG LIÊN HỆ NHÂN VIÊN TƯ VẤN HỖ TRỢ"};
  var p=(t==="gt"||t==="qt")?"00.000.000đ":"000.000đ";return {title:t==="qt"?"QUÀ TẶNG":"GIẢM SỐC",name:t==="qt"?"CHO ĐƠN HÀNG":"TÊN SẢN PHẨM",old:p,price:p,pct:"00",time:"00.00 - 00.00"};
}
function stkInit(){STK.cells=[];for(var i=0;i<stkSz(STK.type,STK.size).n;i++)STK.cells.push(stkDef(STK.type));}
function stkFmt(n){return n>0?String(n).replace(/\B(?=(\d{3})+(?!\d))/g,"."):"";}
function stkKm(t,v,ce,i){
  function r(y,inner){return '<div class="stk-r" style="top:'+y+'%">'+inner+'</div>';}
  function f(k,y,size,max,cls){return r(y,'<span class="stk-f fit '+cls+'" data-f="'+k+'" data-size="'+size+'" data-max="'+max+'"'+ce+'>'+esc(v[k])+'</span>');}
  return '<div class="stk stk-km" data-i="'+(i||0)+'"><div class="km-hl"></div><div class="km-ft"></div><div class="km-bd"></div>'
   +f("title",13.5,83,820,"stu stw9")
   +(t==="km3"?f("name",41,105,860,"stu stw9")+f("gift",65,82,860,"stu stw9"):f("name",t==="km2"?42:39,55,860,"stu stw8"))
   +(t==="km3"?"":t==="km2"?f("price",68,128,860,"stw9"):r(64,'<span class="km-pg fit" data-size="111" data-max="860"><span class="stk-f km-pre" data-f="pre"'+ce+'>'+esc(v.pre)+'</span><span class="stk-f stw9" data-f="price"'+ce+'>'+esc(v.price)+'</span></span>'))
   +f("foot",94.2,28,880,"stw8 km-fw")+'</div>';
}
function stkOct(R,fill){var pts=[],k,g;for(k=0;k<8;k++){g=k*Math.PI/4;pts.push((528+R*Math.sin(g)).toFixed(1)+","+(491-R*Math.cos(g)).toFixed(1));}return '<polygon points="'+pts.join(" ")+'" fill="'+fill+'"/>';}
function stkHtml(t,v,edit,i){
  var ce=edit?' contenteditable="true" spellcheck="false"':'';
  if(stkIsR(t))return stkKm(t,v,ce,i);
  function r(y,inner){return '<div class="stk-r" style="top:'+((y-21)/9.4).toFixed(2)+'%">'+inner+'</div>';}
  function f(k,y,size,max,cls){return r(y,'<span class="stk-f fit '+(cls||"")+'" data-f="'+k+'" data-size="'+size+'" data-max="'+max+'"'+ce+'>'+esc(v[k])+'</span>');}
  var bg='<svg class="stk-bg" viewBox="58 21 940 940" aria-hidden="true">'+stkOct(462,"#000")+stkOct(455,"#fff")+stkOct(439,"#000")+stkOct(415,"#fff")+'<polygon points="528,60 385,135.5 528,196 671,135.5" fill="#000"/></svg>';
  var h='<div class="stk" data-i="'+(i||0)+'">'+bg+'<img class="stk-l1" src="'+STK_L1+'" alt="">';
  h+=f("title",256,66,400,"stu stw8");
  if(t==="mt"){h+=f("name",405,125,640,"stu stw9")+f("gift",545,92,700,"stu stw9");}else h+=f("name",337,54,520,"stu stk-cd stw7");
  if(t==="mt"){}else if(t==="pct"){
    h+=r(515,'<span class="stk-pc fit" data-size="250" data-max="640"><span class="stk-mi">-</span><span class="stk-f" data-f="pct"'+ce+'>'+esc(v.pct)+'</span><span class="stk-pcs">%</span></span>');
  }else if(t==="qt"){
    h+=f("price",520,150,650,"stw9");
  }else{
    h+=f("old",437,100,540,"old stw5");
    h+=f("price",581,133,650,"stw9");
  }
  h+='<img class="stk-pill" src="'+STK_PILL+'" alt="BIBO MART">';
  h+=r(781,'<span class="stk-lb fit stk-cd stw7" data-size="43" data-max="263">THỜI GIAN ÁP DỤNG:</span>');
  h+=f("time",838,40,260,"stu stk-cd stw6");
  return h+'</div>';
}
function stkFit(el){
  var st=el.closest(".stk");if(!st||!st.offsetWidth)return;
  var size=+el.getAttribute("data-size"),max=+el.getAttribute("data-max");
  el.style.fontSize=(size/9.4)+"cqw";
  var need=el.offsetWidth/st.offsetWidth*940;
  if(need>max)el.style.fontSize=(size/9.4*max/need).toFixed(3)+"cqw";
}
function stkFitAll(root){if(!root)return;var a=root.querySelectorAll(".fit");for(var i=0;i<a.length;i++)stkFit(a[i]);}
function stkZoom(){var w=$("stkWrap"),z=$("stkZoom");if(!w||!z)return;var av=w.clientWidth-24;z.style.zoom=Math.max(.2,Math.min(1,av/(($("stkSheet")&&$("stkSheet").classList.contains("land"))?1123:794))).toFixed(3);}
function stkCard(t){
  var h='<div class="skcard"><div class="skpv">'+stkHtml(t,stkDef(t),false,0)+'</div><div class="skhead">'+STK_T[t].head+'<small>'+STK_T[t].sub+'</small></div>';
  if(stkIsR(t)){["mot","vua","bon"].forEach(function(s){var z=stkSz(t,s);h+='<a class="skb '+z.cls+'" href="#van-hanh-in-sticker-'+t+'-'+s+'">IN '+z.n+' STICKER</a>';});return h+'</div>';}
  ["mini","tam","nho","vua","lon"].forEach(function(s){var z=stkSz(t,s);h+='<a class="skb '+z.cls+'" href="#van-hanh-in-sticker-'+t+'-'+s+'">'+z.label+': '+z.n+' STICKER</a>';});
  return h+'</div>';
}
function stkTabs(cat){
  return '<nav class="sktabs" aria-label="Phân loại sticker"><a href="#van-hanh-in-sticker-tron"'+(cat==="tron"?' aria-current="page"':'')+'>Sticker tròn</a><a href="#van-hanh-in-sticker-chunhat"'+(cat==="chunhat"?' aria-current="page"':'')+'>Sticker chữ nhật</a></nav>';
}
function vSticker(){
  if(!STK.type||!stkSz(STK.type,STK.size)){
    var cat=STK.cat==="chunhat"?"chunhat":"tron";
    var h='<div style="margin-bottom:6px"><a class="back" href="#van-hanh">← Vận hành</a></div><h2 class="ptitle">In Sticker</h2>'+stkTabs(cat)+'<div class="skcards'+(cat==="tron"?"":" skr2")+'">';
    (cat==="tron"?["pct","lt","gt","qt","mt"]:["km","km2","km3"]).forEach(function(t){h+=stkCard(t);});
    return h+'</div>';
  }
  var S=stkSz(STK.type,STK.size),st="",km=stkIsR(STK.type);
  for(var i=0;i<S.n;i++)st+=stkHtml(STK.type,STK.cells[i]||stkDef(STK.type),true,i);
  return '<div style="margin-bottom:6px"><a class="back" href="#van-hanh-in-sticker-'+(km?"chunhat":"tron")+'">← Chọn mẫu khác</a></div><h2 class="ptitle">In Sticker · '+STK_T[STK.type].head+' · '+S.label+' ('+S.n+' tem)</h2>'
   +'<div class="skgrid"><div class="stkwrap" id="stkWrap"><div id="stkZoom"><div class="stksheet c'+S.c+(km?" km":"")+(S.land?" land":"")+'" id="stkSheet" style="--w:'+S.w+'mm">'+st+'</div></div></div>'
   +'<aside class="panel skside"><button type="button" class="btn skprint" data-sk="print">🖨 In ngay</button>'
   +'<p class="rohint" style="margin:12px 0 0">Bấm vào chữ trên tem để sửa. Tem sẽ in đúng như đang hiển thị.</p>'
   +'<label class="skchk"><input type="checkbox" id="skSync"'+(STK.sync?" checked":"")+'> Sửa một tem, tất cả tem cùng đổi</label>'
   +'<button type="button" class="btn ghost" data-sk="reset" style="margin-top:12px">Đặt lại nội dung mẫu</button>'
   +'<h3 class="skh3">Hướng dẫn in</h3><ul class="skguide"><li>Dùng trình duyệt Chrome hoặc Cốc Cốc để in.</li><li>Trong hộp thoại in, bấm <b>Cài đặt khác</b>.</li><li>Khổ giấy: chọn <b>A4</b>'+(S.land?', hướng giấy: <b>Ngang</b> (trang tự chọn ngang)':'')+'.</li><li>Lề: chọn <b>Không</b>.</li><li>Tùy chọn: tick <b>Đồ họa nền</b>.</li></ul><h3 class="skh3">Print guide (English)</h3><ul class="skguide"><li>Use Chrome or Cốc Cốc to print.</li><li>In the print dialog, click <b>More settings</b>.</li><li>Paper size: choose <b>A4</b>'+(S.land?', orientation: <b>Landscape</b> (selected automatically)':'')+'.</li><li>Margins: choose <b>None</b>.</li><li>Options: tick <b>Background graphics</b>.</li></ul></aside></div>';
}
function fillSticker(){
  var ed=STK.type&&stkSz(STK.type,STK.size);
  function go(){if(ed){stkZoom();stkFitAll($("stkSheet"));}else stkFitAll($("main"));}
  go();requestAnimationFrame(go);
}
function stkRefit(){if(tab==="van-hanh"&&sub==="in-sticker")fillSticker();}
try{if(document.fonts){document.fonts.addEventListener("loadingdone",stkRefit);if(document.fonts.ready)document.fonts.ready.then(stkRefit);}}catch(e){}
function stkRoute(t){
  var m=/^van-hanh-in-sticker-(pct|lt|gt|qt|mt|km3|km2|km)-(mini|tam|nho|vua|lon|mot|bon)$/.exec(t),c=/^van-hanh-in-sticker-(tron|chunhat)$/.exec(t);
  if(m&&!stkSz(m[1],m[2]))m=null;
  if(m){STK.cat=stkIsR(m[1])?"chunhat":"tron";if(STK.type!==m[1]||STK.size!==m[2]||!STK.cells.length){STK.type=m[1];STK.size=m[2];stkInit();}}
  else{STK.type="";STK.size="";STK.cat=c?c[1]:"";}
}
function stkRead(el,i){var d=STK.cells[i];if(!d)return;var f=el.getAttribute("data-f");d[f]=el.textContent;}
function stkOnInput(t){
  var st=t.closest(".stk"),i=+st.getAttribute("data-i"),f=t.getAttribute("data-f"),val=t.textContent;
  if(STK.cells[i])STK.cells[i][f]=val;
  if(STK.sync){var all=$("stkSheet").querySelectorAll(".stk");for(var j=0;j<all.length;j++){if(j===i)continue;var o=all[j].querySelector('[data-f="'+f+'"]');if(o){o.textContent=val;if(STK.cells[j])STK.cells[j][f]=val;stkFit(o.closest(".fit")||o);}}}
  stkFit(t.closest(".fit")||t);
}
function stkPrint(){
  var sh=$("stkSheet");if(!sh)return;
  var c=sh.cloneNode(true);c.removeAttribute("id");
  c.querySelectorAll("[contenteditable]").forEach(function(e){e.removeAttribute("contenteditable");});
  var old=$("stkPrint");if(old)old.remove();
  var pw=document.createElement("div");pw.id="stkPrint";pw.appendChild(c);document.body.appendChild(pw);
  var ps=$("stkPage");if(ps)ps.remove();
  ps=document.createElement("style");ps.id="stkPage";ps.textContent="@page{size:A4 "+(sh.classList.contains("land")?"landscape":"portrait")+";margin:0}";document.head.appendChild(ps);
  setTimeout(function(){try{window.print();}catch(e){toast("Trình duyệt này không cho in trực tiếp.");}},80);
}
window.addEventListener("afterprint",function(){var p=$("stkPrint");if(p)p.remove();});
window.addEventListener("resize",function(){if(tab==="van-hanh"&&sub==="in-sticker"&&STK.type)stkZoom();});
(function(){
  var m=document.getElementById("main");
  function on(){return tab==="van-hanh"&&sub==="in-sticker"&&STK.type;}
  function isF(t){return t&&t.classList&&t.classList.contains("stk-f")&&t.isContentEditable;}
  m.addEventListener("input",function(e){if(on()&&isF(e.target))stkOnInput(e.target);});
  m.addEventListener("focusin",function(e){var t=e.target;if(!on()||!isF(t))return;setTimeout(function(){try{var r=document.createRange();r.selectNodeContents(t);var s=window.getSelection();s.removeAllRanges();s.addRange(r);}catch(x){}},0);});
  m.addEventListener("focusout",function(e){
    var t=e.target;if(!on()||!isF(t))return;var f=t.getAttribute("data-f"),v=t.textContent.trim();
    if(f==="old"||f==="price"){var d=v.replace(/\D/g,"");if(d){t.textContent=stkFmt(parseInt(d,10))+"đ";}}
    else if(f==="pct"){var d2=v.replace(/\D/g,"").slice(0,3);if(d2)t.textContent=d2;}
    else t.textContent=v;
    stkOnInput(t);
  });
  m.addEventListener("paste",function(e){var t=e.target;if(!on()||!isF(t))return;e.preventDefault();var x=((e.clipboardData||window.clipboardData).getData("text")||"").replace(/\s+/g," ");document.execCommand("insertText",false,x);});
  m.addEventListener("keydown",function(e){var t=e.target;if(!on()||!isF(t))return;if(e.key==="Enter"){e.preventDefault();t.blur();}});
  m.addEventListener("change",function(e){if(on()&&e.target.id==="skSync")STK.sync=!!e.target.checked;});
  m.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-sk]");if(!b||!on())return;
    var a=b.getAttribute("data-sk");
    if(a==="print"){try{var ae=document.activeElement;if(ae&&ae.blur)ae.blur();}catch(x){}stkPrint();}
    else if(a==="reset"){stkInit();try{var ae2=document.activeElement;if(ae2&&ae2.blur)ae2.blur();}catch(x){}render();}
  });
})();
/* ===== Thư viện tài liệu (Vận hành): danh sách đường dẫn, ASM thêm/sửa/xóa, mọi người mở hoặc tải về ===== */
var LIB_BUCKET="tai-lieu",LIB_MAX=25*1024*1024;
function libDate(t){var d=new Date(t);if(!t||isNaN(d))return "—";return ("0"+d.getDate()).slice(-2)+"/"+("0"+(d.getMonth()+1)).slice(-2)+"/"+d.getFullYear();}
function libSize(n){n=+n||0;return n>=1048576?(n/1048576).toFixed(1).replace(".",",")+" MB":Math.max(1,Math.round(n/1024))+" KB";}
var LIB={sort:"at",dir:-1,c:"",g:"",docs:[],ready:false,q:"",g:"",edit:"",form:false};
function libKind(u){
  var h="";try{h=new URL(u).hostname.replace(/^www\./,"");}catch(e){}
  var p="";try{p=new URL(u).pathname.toLowerCase();}catch(e2){}
  if(/docs\.google\.com$/.test(h)){if(p.indexOf("/spreadsheets")===0)return {k:"SHEET",c:"#1e8e3e"};if(p.indexOf("/presentation")===0)return {k:"SLIDE",c:"#f29900"};if(p.indexOf("/forms")===0)return {k:"FORM",c:"#7248b9"};return {k:"DOC",c:"#1a73e8"};}
  if(/drive\.google\.com$/.test(h))return {k:"DRIVE",c:"#188038"};
  if(/youtube\.com$|youtu\.be$/.test(h))return {k:"VIDEO",c:"#d3121f"};
  if(/\.pdf$/.test(p))return {k:"PDF",c:"#d3121f"};
  if(/\.(docx?|rtf)$/.test(p))return {k:"WORD",c:"#1a73e8"};
  if(/\.(xlsx?|csv)$/.test(p))return {k:"EXCEL",c:"#1e8e3e"};
  if(/\.(pptx?)$/.test(p))return {k:"PPT",c:"#f29900"};
  if(/\.(zip|rar|7z)$/.test(p))return {k:"ZIP",c:"#5f6368"};
  return {k:"LINK",c:"#5f6368"};
}
function libHost(u){try{return new URL(u).hostname.replace(/^www\./,"");}catch(e){return "";}}
function libDl(u){
  var m;
  if((m=/^https?:\/\/drive\.google\.com\/file\/d\/([\w-]+)/i.exec(u)))return "https://drive.google.com/uc?export=download&id="+m[1];
  if((m=/^https?:\/\/drive\.google\.com\/(?:open|uc)\?[^#]*\bid=([\w-]+)/i.exec(u)))return "https://drive.google.com/uc?export=download&id="+m[1];
  if((m=/^https?:\/\/docs\.google\.com\/document\/d\/([\w-]+)/i.exec(u)))return "https://docs.google.com/document/d/"+m[1]+"/export?format=pdf";
  if((m=/^https?:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/i.exec(u)))return "https://docs.google.com/spreadsheets/d/"+m[1]+"/export?format=xlsx";
  if((m=/^https?:\/\/docs\.google\.com\/presentation\/d\/([\w-]+)/i.exec(u)))return "https://docs.google.com/presentation/d/"+m[1]+"/export/pptx";
  return u;
}
function libSnap(snap){
  var a=[];snap.docs.forEach(function(d){var c=d.data();if(c&&(c.url||c.path)&&c.title&&!c._deleted)a.push({id:d.id,title:String(c.title),url:String(c.url||""),path:String(c.path||""),fname:String(c.fname||""),size:+c.size||0,group:String(c.group||""),cat:String(c.cat||""),desc:String(c.desc||""),at:c.at||"",by:c.by||""});});
  var tc=null;snap.docs.forEach(function(d){if(d.id==="__tagcat"){var c=d.data();if(c&&c.path&&!c._deleted)tc=c;}});LIB.tc=tc;
  LIB.docs=a;LIB.ready=true;
  if(tab==="van-hanh"&&sub==="thu-vien")fillLib();
  if(tab==="van-hanh"&&sub==="tag-gia"&&TG.catTried)tgSync();
}
function vLibrary(){
  var h='<div style="margin-bottom:6px"><a class="back" href="#van-hanh">← Vận hành</a></div><h2 class="ptitle">Thư viện tài liệu</h2><section class="panel">'
   +'<div class="lbbar"><input type="text" id="lbQ" placeholder="Tìm tài liệu theo tên hoặc mô tả" value="'+esc(LIB.q)+'" autocomplete="off">'+(canEdit?'<button type="button" class="btn" data-lb="add">+ Thêm tài liệu</button>':'')+'</div>'
   +'<div class="lbfilt" id="lbG"></div><div class="lbsort" id="lbS"></div>'
   +(canEdit?'<div id="lbForm"></div>':'')
   +'<div id="lbList"></div></section>';
  return h;
}
function libFormHtml(){
  if(!canEdit||!LIB.form)return "";
  var d=LIB.edit?LIB.docs.filter(function(x){return x.id===LIB.edit;})[0]:null,v=d||{title:"",url:"",group:"",cat:"",desc:""};
  var gs={},cs={};LIB.docs.forEach(function(x){if(x.group)gs[x.group]=1;if(x.cat)cs[x.cat]=1;});
  var dl="",dc="";Object.keys(gs).sort().forEach(function(g){dl+='<option value="'+esc(g)+'">';});Object.keys(cs).sort().forEach(function(g){dc+='<option value="'+esc(g)+'">';});
  return '<div class="lbform"><h3 class="skh3" style="margin-top:0">'+(d?"Sửa tài liệu":"Thêm tài liệu")+'</h3>'
   +'<div class="lbfg"><label>Tên tài liệu<input type="text" id="lbT" maxlength="120" value="'+esc(v.title)+'"></label>'
   +'<label>Loại tài liệu<input type="text" id="lbCt" list="lbCl" maxlength="40" placeholder="VD: Quy trình, Biểu mẫu, Chính sách" value="'+esc(v.cat)+'"><datalist id="lbCl">'+dc+'</datalist></label>'
   +'<label>Nhóm tài liệu<input type="text" id="lbGp" list="lbGl" maxlength="40" placeholder="VD: Bán hàng, Kho, Nhân sự" value="'+esc(v.group)+'"><datalist id="lbGl">'+dl+'</datalist></label></div>'
   +'<label class="lbfl">'+(d&&d.path?'Tệp hiện tại: '+esc(d.fname)+' ('+libSize(d.size)+'). Chọn tệp khác nếu muốn thay':'Chọn tệp để tải lên (tối đa 25 MB)')+'<input type="file" id="lbF"></label>'
   +(d&&d.path?'':'<label class="lbfl">Hoặc dán đường dẫn (không bắt buộc, dùng khi không có tệp)<input type="text" id="lbU" maxlength="600" placeholder="https://" value="'+esc(v.url)+'"></label>')
   +'<label class="lbfl">Mô tả ngắn (không bắt buộc)<input type="text" id="lbD" maxlength="200" value="'+esc(v.desc)+'"></label>'
   +'<p class="rohint" id="lbMsg" style="margin:0"></p>'
   +'<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-lb="save">'+(d?"Lưu thay đổi":"Thêm vào thư viện")+'</button><button type="button" class="btn ghost" data-lb="cancel">Hủy</button></div></div>';
}
function fillLib(){
  var gEl=$("lbG"),lEl=$("lbList");if(!gEl||!lEl)return;
  var q=LIB.q.trim().toLowerCase(),NC="Chưa phân loại",NG="Chưa phân nhóm";
  var cs={},gs={};
  LIB.docs.forEach(function(x){var c=x.cat||NC;cs[c]=(cs[c]||0)+1;if(!LIB.c||LIB.c===c){var g=x.group||NG;gs[g]=(gs[g]||0)+1;}});
  function srt(o,last){return Object.keys(o).sort(function(a,b){return a===last?1:b===last?-1:a.localeCompare(b,"vi");});}
  var cn=srt(cs,NC),gn=srt(gs,NG);
  if(LIB.c&&!cs[LIB.c])LIB.c="";
  if(LIB.g&&!gs[LIB.g])LIB.g="";
  var fh='<label>Loại tài liệu<select id="lbSc"><option value="">Tất cả loại tài liệu ('+LIB.docs.length+')</option>'+cn.map(function(c){return '<option value="'+esc(c)+'"'+(LIB.c===c?" selected":"")+'>'+esc(c)+' ('+cs[c]+')</option>';}).join("")+'</select></label>'
   +'<label>Nhóm tài liệu<select id="lbSg"><option value="">Tất cả nhóm tài liệu</option>'+gn.map(function(g){return '<option value="'+esc(g)+'"'+(LIB.g===g?" selected":"")+'>'+esc(g)+' ('+gs[g]+')</option>';}).join("")+'</select></label>';
  gEl.innerHTML=LIB.docs.length?fh:"";
  var sEl=$("lbS");
  if(sEl)sEl.innerHTML=LIB.docs.length?'Sắp xếp:'+[["name","Tên"],["at","Ngày cập nhật"],["size","Kích thước"]].map(function(o){var on2=LIB.sort===o[0];return '<button type="button" class="btn ghost" data-lb="sort" data-k="'+o[0]+'" aria-pressed="'+on2+'">'+o[1]+(on2?(LIB.dir>0?" ▲":" ▼"):"")+'</button>';}).join(""):"";
  var fe=$("lbForm");if(fe&&!(fe.firstChild&&LIB.form&&fe.getAttribute("data-k")===(LIB.edit||"new"))){fe.innerHTML=libFormHtml();fe.setAttribute("data-k",LIB.form?(LIB.edit||"new"):"");}
  var items=LIB.docs.filter(function(x){return (!LIB.c||(x.cat||NC)===LIB.c)&&(!LIB.g||(x.group||NG)===LIB.g)&&(!q||(x.title+" "+x.desc+" "+x.group+" "+x.cat+" "+(x.fname||"")).toLowerCase().indexOf(q)>=0);});
  var h="";
  if(!LIB.ready)h='<p class="rohint">Đang tải thư viện…</p>';
  else if(!LIB.docs.length)h='<p class="rohint">Thư viện chưa có tài liệu nào.'+(canEdit?' Bấm "+ Thêm tài liệu" để dán đường dẫn đầu tiên.':' ASM sẽ cập nhật tài liệu tại đây.')+'</p>';
  else if(!items.length)h='<p class="rohint">Không tìm thấy tài liệu phù hợp.</p>';
  else{
    var by={};items.forEach(function(x){var c=x.cat||NC,g=x.group||NG;(by[c]=by[c]||{});(by[c][g]=by[c][g]||[]).push(x);});
    cn.filter(function(c){return by[c];}).forEach(function(c){
     h+='<h3 class="lbcat">'+esc(c)+'</h3>';
     srt(by[c],NG).forEach(function(g){
      h+='<h4 class="lbsub">'+esc(g)+'</h4><div class="lbgrid">';
      by[c][g].sort(function(a,b){var r=LIB.sort==="name"?a.title.localeCompare(b.title,"vi"):LIB.sort==="size"?(a.size||0)-(b.size||0):String(a.at||"").localeCompare(String(b.at||""));return (r||a.title.localeCompare(b.title,"vi"))*(LIB.sort==="name"||r?LIB.dir:1);}).forEach(function(x){
        var isF=!!x.path,k=libKind(isF?"https://x.local/"+encodeURIComponent(x.fname||x.title):x.url),dl=isF?"":libDl(x.url);
        h+='<div class="lbitem"><div class="lbic" style="background:'+k.c+'">'+k.k+'</div>'
         +(isF?'<a class="lbt" href="#" data-lb="open" data-id="'+esc(x.id)+'"'+(x.desc?' title="'+esc(x.desc)+'"':'')+'>'+esc(x.title)+'</a>':'<a class="lbt" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer"'+(x.desc?' title="'+esc(x.desc)+'"':'')+'>'+esc(x.title)+'</a>')
         +'<span class="lbdt">'+libDate(x.at)+'</span><span class="lbm">'+(isF?libSize(x.size):esc(libHost(x.url)))+'</span>'
         +'<div class="lbact">'+(isF?'<button type="button" class="btn ghost" data-lb="open" data-id="'+esc(x.id)+'">Mở</button><button type="button" class="btn" data-lb="get" data-id="'+esc(x.id)+'">Tải về</button>':'<a class="btn ghost" href="'+esc(x.url)+'" target="_blank" rel="noopener noreferrer">Mở</a><a class="btn" href="'+esc(dl)+'" target="_blank" rel="noopener noreferrer">Tải về</a>')
         +(canEdit?'<button type="button" class="btn ghost" data-lb="edit" data-id="'+esc(x.id)+'">Sửa</button><button type="button" class="btn ghost" data-lb="del" data-id="'+esc(x.id)+'">Xóa</button>':'')+'</div></div>';
      });
      h+='</div>';
     });
    });
  }
  lEl.innerHTML=h;
}
function libSave(){
  var t=($("lbT").value||"").trim(),ue=$("lbU"),u=ue?safeUrl(ue.value):"",g=($("lbGp").value||"").trim(),ct=($("lbCt").value||"").trim(),d=($("lbD").value||"").trim(),ms=$("lbMsg"),fi=$("lbF"),f=fi&&fi.files&&fi.files[0]||null;
  var id=LIB.edit||("l"+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  var old=LIB.docs.filter(function(x){return x.id===id;})[0];
  function bad(m){if(ms){ms.textContent=m;ms.style.color="var(--accent)";}}
  if(!t)return bad("Nhập tên tài liệu.");
  if(!f&&!(old&&old.path)&&!u)return bad("Chọn một tệp để tải lên (hoặc dán đường dẫn).");
  if(f&&f.size>LIB_MAX)return bad("Tệp lớn hơn 25 MB. Hãy nén hoặc chia nhỏ tệp.");
  var sb=window.supabaseClient;
  if(f&&!(sb&&sb.storage))return bad("Chức năng tải tệp chỉ dùng được trên trang web chính thức (đã kết nối Supabase).");
  var btn=document.querySelector('[data-lb=save]');if(btn){btn.disabled=true;btn.textContent=f?"Đang tải lên…":"Đang lưu…";}
  function fin(){if(btn){btn.disabled=false;btn.textContent=old?"Lưu thay đổi":"Thêm vào thư viện";}}
  var doc={id:id,title:t,group:g,cat:ct,desc:d,at:new Date().toISOString(),by:myUid||""};
  var step;
  if(f){
    var ext=(/\.[A-Za-z0-9]{1,8}$/.exec(f.name)||[""])[0].toLowerCase(),path=id+"/"+Date.now().toString(36)+ext;
    step=sb.storage.from(LIB_BUCKET).upload(path,f,{contentType:f.type||"application/octet-stream",upsert:false}).then(function(r){
      if(r&&r.error)throw r.error;
      doc.path=path;doc.fname=f.name;doc.size=f.size;doc.mime=f.type||"";
      if(old&&old.path&&old.path!==path){try{sb.storage.from(LIB_BUCKET).remove([old.path]);}catch(e){}}
    });
  }else{
    step=Promise.resolve();
    if(old&&old.path){doc.path=old.path;doc.fname=old.fname;doc.size=old.size;}else doc.url=u;
  }
  step.then(function(){return db.doc("library/"+id).set(doc);}).then(function(){LIB.form=false;LIB.edit="";var fe=$("lbForm");if(fe){fe.innerHTML="";fe.setAttribute("data-k","");}toast("Đã lưu tài liệu");fillLib();}).catch(function(e){fin();var m=e&&(e.message||e.error||e.code)||"";bad("Chưa lưu được"+(m?": "+m:"."));toast("Chưa lưu được tài liệu"+(m?" ("+m+")":""),6000);});
}
function libFile(id,mode){
  var x=LIB.docs.filter(function(d){return d.id===id;})[0],sb=window.supabaseClient;if(!x||!x.path)return;
  if(!(sb&&sb.storage)){toast("Chưa kết nối được kho tệp.");return;}
  var w=null;if(mode==="open"){try{w=window.open("","_blank");}catch(e){}}
  var opt=mode==="get"?{download:x.fname||true}:undefined;
  sb.storage.from(LIB_BUCKET).createSignedUrl(x.path,600,opt).then(function(r){
    if(r.error||!r.data||!r.data.signedUrl)throw (r.error||new Error("Không tạo được liên kết"));
    var u=r.data.signedUrl;
    if(mode==="open"&&w){w.location.href=u;}
    else{var a=document.createElement("a");a.href=u;if(mode!=="open")a.setAttribute("download",x.fname||"");a.rel="noopener";if(mode==="open")a.target="_blank";document.body.appendChild(a);a.click();a.remove();}
  }).catch(function(e){if(w)try{w.close();}catch(e2){}toast("Không mở được tệp"+(e&&e.message?" ("+e.message+")":""),6000);});
}
(function(){
  var m=document.getElementById("main");
  function on(){return tab==="van-hanh"&&sub==="thu-vien";}
  m.addEventListener("change",function(e){if(!on())return;if(e.target.id==="lbSc"){LIB.c=e.target.value;LIB.g="";fillLib();}else if(e.target.id==="lbSg"){LIB.g=e.target.value;fillLib();}});
  m.addEventListener("input",function(e){if(on()&&e.target.id==="lbQ"){LIB.q=e.target.value;fillLib();}});
  m.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-lb]");if(!b||!on())return;
    var a=b.getAttribute("data-lb"),id=b.getAttribute("data-id");
    if(a==="sort"){var k=b.getAttribute("data-k");if(LIB.sort===k)LIB.dir*=-1;else{LIB.sort=k;LIB.dir=k==="name"?1:-1;}fillLib();}
    else if(a==="add"&&canEdit){LIB.form=true;LIB.edit="";fillLib();var t=$("lbT");if(t)t.focus();}
    else if(a==="edit"&&canEdit){LIB.form=true;LIB.edit=id;fillLib();var fe=$("lbForm");if(fe&&fe.scrollIntoView)fe.scrollIntoView({block:"center"});}
    else if(a==="cancel"){LIB.form=false;LIB.edit="";fillLib();}
    else if(a==="save"&&canEdit)libSave();
    else if(a==="open"||a==="get"){e.preventDefault();libFile(id,a);}
    else if(a==="del"&&canEdit){
      if(b.getAttribute("data-c")!=="1"){b.setAttribute("data-c","1");b.textContent="Bấm lần nữa để xóa";setTimeout(function(){if(b.isConnected){b.setAttribute("data-c","");b.textContent="Xóa";}},3000);return;}
      var dx=LIB.docs.filter(function(d){return d.id===id;})[0],sbx=window.supabaseClient;
      if(dx&&dx.path&&sbx&&sbx.storage){try{sbx.storage.from(LIB_BUCKET).remove([dx.path]);}catch(er0){}}
      var p;try{p=db.doc("library/"+id).delete();}catch(er){toast("Chưa xóa được.");return;}
      Promise.resolve(p).then(function(){toast("Đã xóa khỏi thư viện");}).catch(function(){toast("Chưa xóa được.");});
    }
    else if(a==="copy"){
      var x=LIB.docs.filter(function(d){return d.id===id;})[0];if(!x)return;
      var ok=function(){toast("Đã sao chép đường dẫn");};
      try{navigator.clipboard.writeText(x.url).then(ok,function(){toast("Không sao chép được. Hãy bấm Mở rồi copy từ thanh địa chỉ.");});}catch(er2){toast("Không sao chép được. Hãy bấm Mở rồi copy từ thanh địa chỉ.");}
    }
  });
})();
/* ===== In tag giá (Vận hành): bảng mã, tên, số lượng, giá. Tag 5,5 x 3,5 cm xếp 3 cột x 8 hàng trên A4, kèm mã vạch Code 128 ===== */
var TG_TAB="212222,222122,222221,121223,121322,131222,122213,122312,132212,221213,221312,231212,112232,122132,122231,113222,123122,123221,223211,221132,221231,213212,223112,312131,311222,321122,321221,312212,322112,322211,212123,212321,232121,111323,131123,131321,112313,132113,132311,211313,231113,231311,112133,112331,132131,113123,113321,133121,313121,211331,231131,213113,213311,213131,311123,311321,331121,312113,312311,332111,314111,221411,431111,111224,111422,121124,121421,141122,141221,112214,112412,122114,122411,142112,142211,241211,221114,413111,241112,134111,111242,121142,121241,114212,124112,124211,411212,421112,421211,212141,214121,412121,111143,111341,131141,114113,114311,411113,411311,113141,114131,311141,411131,211412,211214,211232,2331112".split(",");
var TG={rows:[],cat:null,catN:0,catAt:"",catTried:false,ready:false,t:0};
function tgNoAcc(s){return String(s==null?"":s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D");}
function tgCode(v){if(typeof v==="number")return isFinite(v)?String(Math.round(v)):"";return String(v==null?"":v).trim();}
function tgNum(x){if(typeof x==="number")return isFinite(x)?Math.max(0,Math.round(x)):0;var d=String(x==null?"":x).replace(/[^\d]/g,"");return d?+d:0;}
function tgMoney(n){n=+n||0;return n?String(n).replace(/\B(?=(\d{3})+(?!\d))/g,".")+" đ":"";}
function tgSyms(s){
  s=tgNoAcc(s).replace(/[^\x20-\x7e]/g,"");if(!s)return null;
  var v=[],i;
  if(/^\d{4,}$/.test(s)){
    if(s.length%2===0){v.push(105);for(i=0;i<s.length;i+=2)v.push(+s.substr(i,2));}
    else{v.push(104,s.charCodeAt(0)-32,99);for(i=1;i<s.length;i+=2)v.push(+s.substr(i,2));}
  }else{v.push(104);for(i=0;i<s.length;i++)v.push(s.charCodeAt(i)-32);}
  var sum=v[0];for(i=1;i<v.length;i++)sum+=v[i]*i;
  v.push(sum%103,106);return v;
}
var TG_BC={};
function tgBar(code){
  if(TG_BC[code]!==undefined)return TG_BC[code];
  var v=tgSyms(code),out="";
  if(v){var x=10,d="";v.forEach(function(sym){var p=TG_TAB[sym];for(var k=0;k<p.length;k++){var w=+p[k];if(k%2===0)d+="M"+x+" 0h"+w+"v1h-"+w+"z";x+=w;}});
    out='<svg class="tgsvg" viewBox="0 0 '+(x+10)+' 1" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'" fill="#000"/></svg>';}
  TG_BC[code]=out;return out;
}
function tgSave(){try{localStorage.setItem("tg_rows",JSON.stringify(TG.rows));}catch(e){}}
function tgInit(){
  if(TG.ready)return;TG.ready=true;
  try{var a=JSON.parse(localStorage.getItem("tg_rows")||"[]");if(Array.isArray(a))TG.rows=a.slice(0,1500).map(function(r){return {c:String(r.c||""),n:String(r.n||""),q:Math.max(1,Math.min(999,+r.q||1)),p:tgNum(r.p)};});}catch(e){}
  if(!TG.rows.length)TG.rows=[{c:"",n:"",q:1,p:0}];
}
function tgIdb(){return new Promise(function(res,rej){try{var r=indexedDB.open("dh_tag",1);r.onupgradeneeded=function(){r.result.createObjectStore("kv");};r.onsuccess=function(){res(r.result);};r.onerror=function(){rej(r.error);};}catch(e){rej(e);}});}
function tgCatLoad(){return tgIdb().then(function(db){return new Promise(function(res){var q=db.transaction("kv").objectStore("kv").get("cat");q.onsuccess=function(){res(q.result||null);};q.onerror=function(){res(null);};});}).catch(function(){return null;});}
function tgCatSave(o){return tgIdb().then(function(db){return new Promise(function(res){var t=db.transaction("kv","readwrite");t.objectStore("kv").put(o,"cat");t.oncomplete=function(){res(true);};t.onerror=function(){res(false);};});}).catch(function(){return false;});}
function tgCatSet(o){var m=new Map();(o.data||[]).forEach(function(r){m.set(r[0],r);});TG.cat=m;TG.catN=m.size;TG.catAt=o.at||"";}
function tgXlsx(){return new Promise(function(res,rej){if(window.XLSX)return res(window.XLSX);var s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";s.onload=function(){res(window.XLSX);};s.onerror=function(){rej(new Error("xlsx"));};document.body.appendChild(s);});}
function tgHead(h){
  h=tgNoAcc(h).toLowerCase().replace(/[^a-z0-9 ]/g," ").trim().replace(/\s+/g," ");if(!h)return "";
  if(/^(so luong|sl|qty|quantity|so tem|so tag)/.test(h))return "q";
  if(/^(ma|ma sp|ma san pham|ma hang|ma hang hoa|code|sku|ma vach|barcode|product code|item code)$/.test(h)||/^ma (sp|san pham|hang)/.test(h))return "c";
  if(/^(ten|ten san pham|ten hang|ten hang hoa|ten sp|name|product name|mo ta)/.test(h))return "n";
  if(/^(gia|gia ban|gia le|gia ban le|don gia|price|gia niem yet|gia tien)/.test(h))return "p";
  return "";
}
function tgRead(file,list){
  return tgXlsx().then(function(X){return file.arrayBuffer().then(function(buf){
    var wb=X.read(buf,{type:"array"}),ws=wb.Sheets[wb.SheetNames[0]];
    var a=X.utils.sheet_to_json(ws,{header:1,raw:true,defval:""}),hr=-1,col={},i;
    for(i=0;i<Math.min(a.length,15)&&hr<0;i++){var t={};a[i].forEach(function(c,j){var k=tgHead(c);if(k&&t[k]===undefined)t[k]=j;});if(t.c!==undefined&&(t.n!==undefined||t.p!==undefined)){hr=i;col=t;}}
    if(hr<0){col=list?{c:0,n:1,q:2,p:3}:{c:0,n:1,p:2};}
    var out=[];
    for(i=hr+1;i<a.length;i++){var r=a[i],c=tgCode(r[col.c]);if(!c)continue;
      out.push([c,col.n===undefined?"":String(r[col.n]==null?"":r[col.n]).trim(),col.q===undefined?1:Math.max(1,Math.min(999,tgNum(r[col.q])||1)),col.p===undefined?0:tgNum(r[col.p])]);}
    return {rows:out,header:hr>=0};
  });});
}
function tgMsg(t,bad){var e=$("tgMsg");if(e){e.textContent=t||"";e.style.color=bad?"var(--accent)":"";}}
function tgInfo(){
  var e=$("tgCatInfo");if(!e)return;
  e.textContent=TG.cat?"Danh mục sản phẩm: "+TG.catN.toLocaleString("vi-VN")+" mã"+(TG.catAt?" (cập nhật ngày "+libDate(TG.catAt)+")":"")+". Gõ mã sản phẩm sẽ tự điền tên và giá.":(canEdit?"Chưa nạp danh mục sản phẩm. Bấm Nạp danh mục sản phẩm và chọn file Excel có các cột Mã, Tên, Giá. Danh mục sẽ được chia sẻ cho tất cả cửa hàng.":"Chưa có danh mục sản phẩm. ASM sẽ nạp danh mục, trong lúc chờ anh/chị có thể nhập tay.");
}
function tgFillRows(){
  TG.rows.forEach(function(r){if(r.c&&!r.n&&TG.cat){var h=TG.cat.get(r.c);if(h){r.n=h[1];if(!r.p)r.p=h[2];}}});
  tgSave();var b=$("tgBody");if(b&&tab==="van-hanh"&&sub==="tag-gia"){b.innerHTML=tgBodyHtml();tgRefresh();}
}
function tgSync(){
  var m=LIB.tc;if(!m||!m.path||TG.syncing)return;
  if(TG.cat&&TG.catAt===m.at)return;
  var sb=window.supabaseClient;if(!(sb&&sb.storage))return;
  TG.syncing=true;tgMsg("Đang tải danh mục sản phẩm…");
  sb.storage.from(LIB_BUCKET).createSignedUrl(m.path,300).then(function(r){
    if(r.error||!r.data||!r.data.signedUrl)throw (r.error||new Error("Không tạo được liên kết"));
    return fetch(r.data.signedUrl);
  }).then(function(res){if(!res.ok)throw new Error("HTTP "+res.status);return res.json();})
  .then(function(arr){
    var o={at:m.at,n:arr.length,data:arr};tgCatSet(o);tgCatSave(o);TG.syncing=false;tgMsg("");tgInfo();tgFillRows();
  }).catch(function(e){TG.syncing=false;tgMsg("Không tải được danh mục sản phẩm"+(e&&e.message?" ("+e.message+")":"")+". Tải lại trang để thử lại.",true);});
}
function tgShare(o){
  var sb=window.supabaseClient;
  if(!(sb&&sb.storage)){tgMsg("Đã nạp "+TG.catN.toLocaleString("vi-VN")+" sản phẩm. Bản xem thử không có kho tệp nên danh mục chỉ dùng trên máy này.");return;}
  tgMsg("Đang chia sẻ danh mục cho các cửa hàng…");
  var path="catalog/dm-"+Date.now().toString(36)+".json",old=LIB.tc&&LIB.tc.path;
  sb.storage.from(LIB_BUCKET).upload(path,new Blob([JSON.stringify(o.data)],{type:"application/json"}),{contentType:"application/json",upsert:false}).then(function(r){
    if(r&&r.error)throw r.error;
    return db.doc("library/__tagcat").set({id:"__tagcat",path:path,n:o.n,at:o.at,by:myUid||""});
  }).then(function(){
    LIB.tc={id:"__tagcat",path:path,n:o.n,at:o.at};
    if(old&&old!==path){try{sb.storage.from(LIB_BUCKET).remove([old]);}catch(e){}}
    tgMsg("Đã nạp "+TG.catN.toLocaleString("vi-VN")+" sản phẩm và chia sẻ cho tất cả cửa hàng.");
  }).catch(function(e){var m=e&&(e.message||e.error)||"";tgMsg("Đã nạp trên máy này nhưng chưa chia sẻ được cho cửa hàng"+(m?" ("+m+")":"")+".",true);});
}
function tgBodyHtml(){
  return TG.rows.map(function(r,i){
    return '<tr data-i="'+i+'"><td class="tgi">'+(i+1)+'</td><td><input data-f="c" value="'+esc(r.c)+'" placeholder="Mã sản phẩm" autocomplete="off"></td><td><input data-f="n" value="'+esc(r.n)+'" placeholder="Tên sản phẩm" autocomplete="off"></td><td><input data-f="q" type="number" min="1" max="999" value="'+r.q+'"></td><td><input data-f="p" value="'+esc(tgMoney(r.p))+'" placeholder="0 đ" inputmode="numeric" autocomplete="off"></td><td><button type="button" class="btn ghost" data-tg="del" aria-label="Xóa dòng">✕</button></td></tr>';
  }).join("");
}
function tgExpand(){
  var a=[];TG.rows.forEach(function(r){if(!(r.c||r.n))return;for(var k=0;k<r.q&&a.length<3000;k++)a.push(r);});return a;
}
function tgTag(r){
  var n=String(r.n||""),l=n.length,fs=l<=44?3.7:l<=58?3.2:l<=76?2.8:2.4;
  return '<div class="tgtag"><div class="tgn"><span style="font-size:'+fs+'mm" data-l="'+l+'">'+esc(n)+'</span></div><div class="tgp">'+esc(tgMoney(r.p))+'</div><div class="tgb">'+tgBar(r.c)+'</div><div class="tgc">'+esc(r.c)+'</div></div>';
}
function tgPagesHtml(tags,maxPages){
  var per=24,h="",np=Math.ceil(tags.length/per);if(maxPages)np=Math.min(np,maxPages);
  for(var p=0;p<np;p++){h+='<div class="tgpage">'+tags.slice(p*per,p*per+per).map(tgTag).join("")+'</div>';}
  return h;
}
function tgFit(root){
  root.querySelectorAll(".tgn span").forEach(function(sp){
    if(+sp.getAttribute("data-l")<=44)return;
    var box=sp.parentNode,fs=parseFloat(sp.style.fontSize)||3;
    while(sp.offsetHeight>box.clientHeight+1&&fs>1.9){fs-=.12;sp.style.fontSize=fs.toFixed(2)+"mm";}
  });
}
function tgRefresh(){
  var tags=tgExpand(),np=Math.ceil(tags.length/24),s=$("tgSum"),pv=$("tgPrevZ"),w=$("tgPrevW");
  if(s)s.textContent=tags.length?"Tổng "+tags.length.toLocaleString("vi-VN")+" tag · "+np+" trang A4"+(tags.length>=3000?" (tối đa 3.000 tag mỗi lần in)":""):"Chưa có tag nào. Nhập mã hoặc tên sản phẩm ở bảng trên.";
  if(pv){pv.innerHTML=tags.length?tgPagesHtml(tags,1):'<div class="empty" style="width:794px">Tag giá sẽ hiện ở đây.</div>';tgFit(pv);
    var z=Math.max(.2,Math.min(1,(((w&&w.clientWidth)||794)-20)/794));pv.style.zoom=z.toFixed(3);}
}
function tgLater(){clearTimeout(TG.t);TG.t=setTimeout(tgRefresh,250);}
function vTag(){
  tgInit();
  return '<div style="margin-bottom:6px"><a class="back" href="#van-hanh">← Vận hành</a></div><h2 class="ptitle">In tag giá</h2><section class="panel">'
   +'<div class="tgtool"><button type="button" class="btn" data-tg="add">+ Thêm dòng</button>'
   +'<label class="btn ghost">Nhập danh sách từ Excel<input type="file" id="tgList" accept=".xlsx,.xlsm,.xls,.csv" hidden></label>'
   +(canEdit?'<label class="btn ghost">Nạp danh mục sản phẩm<input type="file" id="tgCat" accept=".xlsx,.xlsm,.xls,.csv" hidden></label>':'')
   +'<button type="button" class="btn ghost" data-tg="clear">Xóa hết</button></div>'
   +'<p class="rohint" id="tgCatInfo"></p><p class="rohint" id="tgMsg"></p>'
   +'<div class="tgwrap"><table class="tgtbl"><thead><tr><th>#</th><th>Mã sản phẩm</th><th>Tên sản phẩm</th><th>Số lượng</th><th>Giá</th><th></th></tr></thead><tbody id="tgBody"></tbody></table></div>'
   +'<div class="tgbar"><span id="tgSum"></span><button type="button" class="btn" data-tg="print">In tag giá</button></div>'
   +'<h3 class="skh3">Xem trước (trang đầu tiên)</h3><div class="tgprevw" id="tgPrevW"><div id="tgPrevZ"></div></div>'
   +'<h3 class="skh3">Hướng dẫn in</h3><ul class="skguide"><li>Dùng trình duyệt Chrome hoặc Cốc Cốc để in.</li><li>Khổ giấy: chọn <b>A4</b>. Lề: chọn <b>Không</b>. Tick <b>Đồ họa nền</b>.</li><li>Mỗi tag 5,5 × 3,5 cm, xếp liền nhau 3 cột × 8 hàng = 24 tag mỗi trang. Cắt theo đường viền.</li><li>Mã vạch tự tạo từ mã sản phẩm (Code 128).</li></ul>'
   +'<h3 class="skh3">Print guide (English)</h3><ul class="skguide"><li>Use Chrome or Cốc Cốc to print.</li><li>Paper size: <b>A4</b>. Margins: <b>None</b>. Tick <b>Background graphics</b>.</li><li>Each tag is 5.5 × 3.5 cm, laid out 3 columns × 8 rows = 24 tags per page. Cut along the borders.</li></ul></section>';
}
function fillTag(){
  var b=$("tgBody");if(!b)return;
  b.innerHTML=tgBodyHtml();tgInfo();tgRefresh();
  if(!TG.catTried){TG.catTried=true;tgCatLoad().then(function(o){if(o&&o.data){tgCatSet(o);if(tab==="van-hanh"&&sub==="tag-gia"){tgInfo();tgFillRows();}}tgSync();});}else tgSync();
}
function tgLookup(i,tr){
  var r=TG.rows[i];if(!r)return;var inp=tr&&tr.querySelector('[data-f="c"]');
  if(!TG.cat||!r.c){if(inp)inp.classList.remove("tgmiss");return;}
  var h=TG.cat.get(r.c);
  if(h){r.n=h[1]||r.n;if(h[2])r.p=h[2];if(tr){tr.querySelector('[data-f="n"]').value=r.n;tr.querySelector('[data-f="p"]').value=tgMoney(r.p);}if(inp)inp.classList.remove("tgmiss");}
  else if(inp){inp.classList.add("tgmiss");inp.title="Không tìm thấy mã này trong danh mục";}
  tgSave();tgLater();
}
function tgPrint(){
  var tags=tgExpand();if(!tags.length){toast("Chưa có tag nào để in. Nhập mã hoặc tên sản phẩm.");return;}
  var old=$("tgPrint");if(old)old.remove();
  var pw=document.createElement("div");pw.id="tgPrint";pw.innerHTML=tgPagesHtml(tags,0);
  pw.style.cssText="display:block;position:absolute;left:-99999px;top:0";document.body.appendChild(pw);tgFit(pw);pw.style.cssText="";
  var ps=$("stkPage");if(ps)ps.remove();
  ps=document.createElement("style");ps.id="stkPage";ps.textContent="@page{size:A4 portrait;margin:0}";document.head.appendChild(ps);
  setTimeout(function(){try{window.print();}catch(e){toast("Trình duyệt này không cho in trực tiếp.");}},200);
}
window.addEventListener("afterprint",function(){var p=$("tgPrint");if(p)p.remove();});
(function(){
  var m=document.getElementById("main");
  function on(){return tab==="van-hanh"&&sub==="tag-gia";}
  function rowOf(t){return t.closest&&t.closest("tr[data-i]");}
  m.addEventListener("input",function(e){
    if(!on())return;var t=e.target,tr=rowOf(t),f=t.getAttribute&&t.getAttribute("data-f");if(!tr||!f)return;
    var r=TG.rows[+tr.getAttribute("data-i")];if(!r)return;
    if(f==="q"){r.q=Math.max(1,Math.min(999,Math.round(+t.value)||1));}
    else if(f==="p"){r.p=tgNum(t.value);}
    else r[f]=t.value;
    tgSave();tgLater();
  });
  m.addEventListener("change",function(e){
    if(!on())return;var t=e.target;
    if(t.getAttribute&&t.getAttribute("data-f")==="c"){var tr=rowOf(t);if(tr){var r=TG.rows[+tr.getAttribute("data-i")];if(r){r.c=t.value.trim();t.value=r.c;tgLookup(+tr.getAttribute("data-i"),tr);}}}
    else if(t.id==="tgList"||(t.id==="tgCat"&&canEdit)){
      var f=t.files&&t.files[0];t.value="";if(!f)return;var isCat=t.id==="tgCat";
      tgMsg("Đang đọc file…");
      tgRead(f,!isCat).then(function(res){
        if(!res.rows.length){tgMsg("Không tìm thấy dòng dữ liệu nào. Kiểm tra file có cột Mã sản phẩm (và Tên, Giá).",true);return;}
        if(isCat){
          var o={at:new Date().toISOString(),n:res.rows.length,data:res.rows.map(function(r){return [r[0],r[1],r[3]];})};
          tgCatSet(o);tgInfo();tgFillRows();
          tgCatSave(o);tgShare(o);
          }else{
          var add=res.rows.slice(0,1500).map(function(r){var h=TG.cat&&TG.cat.get(r[0]);return {c:r[0],n:r[1]||(h?h[1]:""),q:r[2],p:r[3]||(h?h[2]:0)};});
          TG.rows=TG.rows.filter(function(r){return r.c||r.n;});
          TG.rows=TG.rows.concat(add).slice(0,1500);tgSave();fillTag();
          tgMsg("Đã nhập "+add.length.toLocaleString("vi-VN")+" dòng"+(res.rows.length>1500?" (chỉ lấy 1.500 dòng đầu)":"")+".");
        }
      }).catch(function(){tgMsg("Không đọc được file. Kiểm tra mạng, dùng file .xlsx rồi thử lại.",true);});
    }
  });
  m.addEventListener("focusout",function(e){
    if(!on())return;var t=e.target;
    if(t.getAttribute&&t.getAttribute("data-f")==="p"){var tr=rowOf(t),r=tr&&TG.rows[+tr.getAttribute("data-i")];if(r)t.value=tgMoney(r.p);}
  });
  m.addEventListener("keydown",function(e){
    if(!on()||e.key!=="Enter")return;var t=e.target,f=t.getAttribute&&t.getAttribute("data-f"),tr=rowOf(t);if(!tr||!f)return;
    e.preventDefault();var i=+tr.getAttribute("data-i");
    if(f==="c"){var r=TG.rows[i];r.c=t.value.trim();t.value=r.c;tgLookup(i,tr);tr.querySelector('[data-f="q"]').focus();tr.querySelector('[data-f="q"]').select();}
    else{
      if(i>=TG.rows.length-1&&TG.rows.length<1500){TG.rows.push({c:"",n:"",q:1,p:0});tgSave();$("tgBody").innerHTML=tgBodyHtml();}
      var nx=$("tgBody").querySelectorAll("tr")[i+1];if(nx)nx.querySelector('[data-f="c"]').focus();
    }
  });
  m.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-tg]");if(!b||!on())return;var a=b.getAttribute("data-tg");
    if(a==="add"){if(TG.rows.length>=1500){toast("Tối đa 1.500 dòng.");return;}TG.rows.push({c:"",n:"",q:1,p:0});tgSave();$("tgBody").innerHTML=tgBodyHtml();var tr=$("tgBody").lastChild;if(tr)tr.querySelector('[data-f="c"]').focus();tgRefresh();}
    else if(a==="del"){var tr2=rowOf(b);if(!tr2)return;TG.rows.splice(+tr2.getAttribute("data-i"),1);if(!TG.rows.length)TG.rows=[{c:"",n:"",q:1,p:0}];tgSave();$("tgBody").innerHTML=tgBodyHtml();tgRefresh();}
    else if(a==="clear"){
      if(b.getAttribute("data-c")!=="1"){b.setAttribute("data-c","1");b.textContent="Bấm lần nữa để xóa hết";setTimeout(function(){if(b.isConnected){b.setAttribute("data-c","");b.textContent="Xóa hết";}},3000);return;}
      TG.rows=[{c:"",n:"",q:1,p:0}];tgSave();tgMsg("");b.setAttribute("data-c","");b.textContent="Xóa hết";$("tgBody").innerHTML=tgBodyHtml();tgRefresh();
    }
    else if(a==="print")tgPrint();
  });
  window.addEventListener("resize",function(){if(on())tgRefresh();});
})();
/* ===== Thế giới học tập (Vận hành): ASM soạn khóa học + bài trắc nghiệm, nhân viên học và làm bài ===== */
var LN={fs:false,ei:0,ask:"",askErr:"",rst:"",asm:false,tk:{},tmr:0,pqOpen:-1,loc:{},me:{ma:"",name:"",store:""},v:"list",cid:"",li:0,q:"",docs:[],rs:[],ready:false,rready:false,subd:false,draft:null,qz:null,res:null,rc:"",rq:"",urls:{},pend:{},name:"",live:false,busy:false};
try{LN.name=localStorage.getItem("ln_name")||"";}catch(e){}
function lnOn(){return tab==="van-hanh"&&sub==="hoc-tap";}
function lnId(p){return p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function lnClone(o){return JSON.parse(JSON.stringify(o));}
function lnDt(s){var d=new Date(s);if(isNaN(d.getTime()))return "";function z(n){return (n<10?"0":"")+n;}return z(d.getDate())+"/"+z(d.getMonth()+1)+"/"+d.getFullYear()+" "+z(d.getHours())+":"+z(d.getMinutes());}
function lnQN(a){var r=[];(Array.isArray(a)?a:[]).forEach(function(q){if(!q||!Array.isArray(q.o))return;r.push({id:String(q.id||lnId("q")),q:String(q.q||""),o:q.o.map(String),a:+q.a||0,exp:String(q.exp||""),img:q.img||null});});return r;}
function lnNQA(c){return c.lessons.reduce(function(s,l){return s+(l.qs.length?(c.nq>0&&c.nq<l.qs.length?c.nq:l.qs.length):0);},0);}
function lnNQ(c){return c.lessons.reduce(function(s,l){return s+l.qs.length;},0);}
function lnNorm(id,c){
  var o={id:id,title:String(c.title||""),group:String(c.group||""),desc:String(c.desc||""),pass:+c.pass>0?Math.min(100,+c.pass):80,time:+c.time>0?Math.min(180,Math.round(+c.time)):0,nq:+c.nq>0?Math.min(500,Math.round(+c.nq)):0,aud:["all","mgr","staff","codes"].indexOf(c.aud)>=0?c.aud:"all",codes:String(c.codes||""),draft:!!c.draft,at:String(c.at||""),by:String(c.by||""),lessons:[]};
  (Array.isArray(c.lessons)?c.lessons:[]).forEach(function(l){if(!l)return;o.lessons.push({id:String(l.id||lnId("l")),title:String(l.title||""),html:(typeof l.html==="string")?l.html:lnBlocksToHtml((Array.isArray(l.blocks)?l.blocks:[]).filter(function(b){return b&&(b.k==="t"||b.k==="i");})),qs:lnQN(l.qs)});});
  var cq=lnQN(c.qs);
  if(cq.length&&o.lessons.length&&!o.lessons.some(function(l){return l.qs.length;}))o.lessons[o.lessons.length-1].qs=cq;
  return o;
}
function lnPKey(c){return c.id+"|"+LN.me.ma.trim().toLowerCase();}
function lnDone(c){
  var m={},k=LN.me.ma.trim().toLowerCase();if(!k)return m;
  LN.rs.forEach(function(r){if(r.cid===c.id&&r.ok&&r.lid&&r.ma.trim().toLowerCase()===k)m[r.lid]=1;});
  var lc=LN.loc[lnPKey(c)];if(lc)Object.keys(lc).forEach(function(x){m[x]=1;});
  return m;
}
function lnNormTxt(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/\s+/g," ").trim();}
function lnCodes(t){return String(t||"").toUpperCase().split(/[^A-Z0-9]+/).filter(function(x){return x;});}
function lnAudTxt(c){return c.aud==="mgr"?"Quản lý":(c.aud==="staff"?"Nhân viên":(c.aud==="codes"?"Một số nhân viên được chọn":"Tất cả"));}
function lnAudCheck(c,chk){
  var a=c.aud||"all";if(a==="all")return "";
  var role=lnNormTxt((ST.emps[chk.ma]||["","",""])[2]),mgr=role.indexOf("quan ly")>=0;
  if(a==="mgr")return mgr?"":"Khóa học này chỉ dành cho Quản lý, tài khoản của bạn không thuộc đối tượng được làm bài.";
  if(a==="staff")return mgr?"Khóa học này chỉ dành cho Nhân viên, tài khoản của bạn không thuộc đối tượng được làm bài.":"";
  return lnCodes(c.codes).indexOf(String(chk.ma).toUpperCase())>=0?"":"Mã nhân viên của bạn không nằm trong danh sách được làm khóa học này.";
}
function lnCheckEmp(ma,nm,st){
  var emps=ST.emps||{},codes=Object.keys(emps);
  if(!codes.length)return tasksState==="loading"?"Đang tải danh sách nhân viên, hãy thử lại sau vài giây.":"Chưa có danh sách nhân viên để đối chiếu, hãy liên hệ quản lý khu vực.";
  var key=lnNormTxt(ma).replace(/ /g,""),code="";
  codes.forEach(function(c){if(!code&&lnNormTxt(c).replace(/ /g,"")===key)code=c;});
  if(!code)return "Mã nhân viên không có trong danh sách nhân viên. Hãy kiểm tra lại.";
  var info=emps[code]||[code,"",""];
  if(lnNormTxt(info[0])!==lnNormTxt(nm))return "Họ tên không khớp với mã nhân viên này. Hãy nhập đúng họ tên.";
  var ok=String(info[1])===String(st);
  if(!ok)(ST.rows||[]).forEach(function(r){if(!ok&&r[2]===code&&String(r[1])===String(st))ok=true;});
  if(!ok)return "Cửa hàng không khớp với mã nhân viên này. Hãy chọn đúng cửa hàng đang làm việc.";
  return {ma:code,name:info[0]||nm,store:String(st)};
}
function lnTaken(c,l){
  if(LN.asm)return null;
  var k=LN.me.ma.trim().toLowerCase(),best=null;
  LN.rs.forEach(function(r){if(r.cid===c.id&&r.lid===l.id&&r.t>0&&String(r.ma).trim().toLowerCase()===k&&(!best||String(r.at)>String(best.at)))best=r;});
  var lc=LN.tk[lnPKey(c)+"|"+l.id]||null;
  if(best&&lc&&lc.rid&&String(best.id).slice(c.id.length+1)===lc.rid)return lc;
  return best||lc;
}
function lnStopTimer(){if(LN.tmr){clearInterval(LN.tmr);LN.tmr=0;}}
function lnFmt(s){function z(n){return (n<10?"0":"")+n;}return z(Math.floor(s/60))+":"+z(s%60);}
function lnTick(){
  if(!lnOn()||LN.v!=="quiz"||!LN.qz||!LN.qz.end){lnStopTimer();return;}
  var s=Math.max(0,Math.ceil((LN.qz.end-Date.now())/1000)),e=$("lnTm");
  if(e){e.textContent=lnFmt(s);if(e.parentNode)e.parentNode.classList.toggle("low",s<=60);}
  if(s<=0){lnStopTimer();lnSubmit(true);}
}
function lnCnt(c){
  var d=lnDone(c),a=0,p=0;
  c.lessons.forEach(function(l){var ok=!!d[l.id],tk=l.qs.length?lnTaken(c,l):null;if(ok)p++;if(ok||tk)a++;});
  return '<div class="lncnt">Số bài đã làm <b>'+a+'/'+c.lessons.length+'</b></div><div class="lncnt">Số bài đã đạt <b>'+p+'/'+c.lessons.length+'</b></div>';
}
function lnAllDone(c){var d=lnDone(c);return c.lessons.length>0&&c.lessons.every(function(l){return d[l.id];});}
function lnSubscribe(){
  if(LN.subd)return;LN.subd=true;
  try{db.collection("learn").onSnapshot(function(s){var a=[];s.docs.forEach(function(d){var c=d.data();if(c&&c.title&&!c._deleted)a.push(lnNorm(d.id,c));});LN.docs=a;LN.ready=true;if(lnOn()&&LN.v==="list")fillLearn();},function(){LN.ready=true;if(lnOn()&&LN.v==="list")fillLearn();});}catch(e){LN.ready=true;}
  try{db.collection("learnres").onSnapshot(function(s){var a=[];s.docs.forEach(function(d){var c=d.data();if(c&&c.cid&&!c._deleted)a.push({id:d.id,cid:String(c.cid),ct:String(c.ct||""),lid:String(c.lid||""),lt:String(c.lt||""),name:String(c.name||""),ma:String(c.ma||""),store:String(c.store||""),n:+c.n||0,t:+c.t||0,pct:+c.pct||0,ok:!!c.ok,at:String(c.at||""),st:String(c.st||""),left:String(c.left||""),det:Array.isArray(c.det)?c.det:null,z:(c.z&&typeof c.z==="object")?c.z:null});});LN.rs=a;LN.rready=true;if(lnOn()&&(LN.v==="list"||LN.v==="results"))fillLearn();},function(){LN.rready=true;});}catch(e2){LN.rready=true;}
}
function lnB(s){return esc(s).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>");}
function lnTxt(s){
  var o="",ul=false;
  function cl(){if(ul){o+="</ul>";ul=false;}}
  String(s||"").split("\n").forEach(function(l){var t=l.trim();
    if(!t){cl();o+='<div class="lnbr"></div>';return;}
    if(/^##\s+/.test(t)){cl();o+="<h3>"+lnB(t.replace(/^##\s+/,""))+"</h3>";}
    else if(/^[-•]\s+/.test(t)){if(!ul){o+="<ul>";ul=true;}o+="<li>"+lnB(t.replace(/^[-•]\s+/,""))+"</li>";}
    else{cl();o+="<p>"+lnB(t)+"</p>";}
  });
  cl();return o;
}
function lnImg(b,cls){
  if(!b)return "";
  if(b.d&&/^data:image\//.test(b.d))return '<img class="'+(cls||"lnimg")+'" src="'+esc(b.d)+'" alt="">';
  if(b.p)return '<img class="'+(cls||"lnimg")+' lnph" data-sp="'+esc(b.p)+'"'+(LN.urls[b.p]?' src="'+esc(LN.urls[b.p])+'"':"")+' alt="">';
  return "";
}
function lnSignAll(){
  var sb=window.supabaseClient;if(!(sb&&sb.storage))return;
  var need=[];
  [].slice.call(document.querySelectorAll("img[data-sp]")).forEach(function(im){var p=im.getAttribute("data-sp"),u=LN.urls[p];if(u){if(im.getAttribute("src")!==u)im.setAttribute("src",u);}else if(!LN.pend[p]&&need.indexOf(p)<0)need.push(p);});
  if(!need.length)return;
  need.forEach(function(p){LN.pend[p]=1;});
  sb.storage.from(LIB_BUCKET).createSignedUrls(need,3600).then(function(r){
    (r&&r.data||[]).forEach(function(x){if(x&&x.path){if(x.signedUrl){LN.urls[x.path]=x.signedUrl;LN.pend[x.path]=0;}else LN.pend[x.path]=2;}});
    need.forEach(function(p){if(!LN.urls[p])LN.pend[p]=2;});
    lnSignAll();
  }).catch(function(){need.forEach(function(p){LN.pend[p]=2;});});
}
function lnShrink(f,m,q){return new Promise(function(ok,no){
  var im=new Image(),u=URL.createObjectURL(f);
  im.onload=function(){var w=im.naturalWidth,h=im.naturalHeight,s=Math.min(1,m/Math.max(w,h)),c=document.createElement("canvas");c.width=Math.max(1,Math.round(w*s));c.height=Math.max(1,Math.round(h*s));var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(function(b){b?ok(b):no(new Error("Không đọc được ảnh"));},"image/jpeg",q);};
  im.onerror=function(){URL.revokeObjectURL(u);no(new Error("Không đọc được ảnh (chọn tệp JPG hoặc PNG)"));};
  im.src=u;});}
function lnUpload(f){
  var sb=window.supabaseClient,real=!!(sb&&sb.storage);
  return lnShrink(f,real?1200:700,real?.8:.7).then(function(b){
    if(real){
      var path="hoc-tap/"+(LN.draft&&LN.draft.id||"x")+"/"+Date.now().toString(36)+Math.random().toString(36).slice(2,5)+".jpg";
      return sb.storage.from(LIB_BUCKET).upload(path,b,{contentType:"image/jpeg",upsert:false}).then(function(r){if(r&&r.error)throw r.error;LN.urls[path]=URL.createObjectURL(b);return {p:path};});
    }
    return new Promise(function(ok,no){var fr=new FileReader();fr.onload=function(){ok({d:String(fr.result)});};fr.onerror=function(){no(new Error("Không đọc được ảnh"));};fr.readAsDataURL(b);});
  });
}
function lnBest(cid){
  var n=LN.name.trim().toLowerCase();if(!n)return null;
  var a=LN.rs.filter(function(r){return r.cid===cid&&r.name.trim().toLowerCase()===n;});
  if(!a.length)return null;
  var b=a.reduce(function(m,r){return r.pct>m.pct?r:m;},a[0]);
  return {pct:b.pct,ok:a.some(function(r){return r.ok;}),n:a.length};
}
function vLearn(){
  if(!LN.live){LN.v="list";LN.draft=null;LN.qz=null;LN.res=null;LN.cid="";LN.li=0;}
  LN.live=true;
  return '<div style="margin-bottom:6px"><a class="back" href="#van-hanh">← Vận hành</a></div><h2 class="ptitle">Thế giới học tập</h2><section class="panel" id="lnMain"></section>';
}
function lnCards(){
  var q=LN.q.trim().toLowerCase(),NG="Chưa phân nhóm",by={},names=[];
  LN.docs.filter(function(c){return (canEdit||!c.draft)&&(!q||(c.title+" "+c.desc+" "+c.group).toLowerCase().indexOf(q)>=0);}).forEach(function(c){var g=c.group||NG;if(!by[g]){by[g]=[];names.push(g);}by[g].push(c);});
  if(!LN.ready)return '<p class="rohint">Đang tải khóa học…</p>';
  if(!names.length)return '<p class="rohint">'+(LN.docs.length?"Không có khóa học phù hợp.":"Chưa có khóa học nào."+(canEdit?' Bấm "+ Tạo khóa học" để soạn bài đầu tiên.':" ASM sẽ đăng bài học tại đây."))+'</p>';
  names.sort(function(a,b){return a===NG?1:b===NG?-1:a.localeCompare(b,"vi");});
  return names.map(function(g){
    by[g].sort(function(a,b){return String(b.at).localeCompare(String(a.at));});
    return '<div class="lbcat">'+esc(g)+'</div><div class="lncards">'+by[g].map(function(c){
      var nq=lnNQ(c);
      return '<div class="lncard2"><div class="lnct">'+esc(c.title)+(c.draft?' <span class="lnchip dr">Đang ẩn với cửa hàng</span>':'')+(canEdit&&c.aud&&c.aud!=="all"?' <span class="lnchip">Dành cho: '+esc(lnAudTxt(c))+'</span>':'')+'</div>'
       +lnCnt(c)
       +(c.desc?'<div class="lncd">'+esc(c.desc)+'</div>':'')
       +'<div class="lnbt"><button type="button" class="btn" data-ln="open" data-id="'+esc(c.id)+'">Vào học</button>'+(canEdit?'<button type="button" class="btn" data-ln="hide" data-id="'+esc(c.id)+'" title="'+(c.draft?'Hiện khóa học cho cửa hàng':'Ẩn khóa học, cửa hàng không nhìn thấy')+'">'+(c.draft?'Hiện':'Ẩn')+'</button><button type="button" class="btn" data-ln="edit" data-id="'+esc(c.id)+'">Sửa</button><button type="button" class="btn" data-ln="del" data-id="'+esc(c.id)+'">Xóa</button>':'')+'</div></div>';
    }).join("")+'</div>';
  }).join("");
}
function lnListHtml(){
  return '<div class="lbbar"><input type="text" id="lnQ" placeholder="Tìm khóa học" value="'+esc(LN.q)+'" autocomplete="off">'
   +(canEdit?'<button type="button" class="btn" data-ln="results">Kết quả học tập</button><button type="button" class="btn" data-ln="new">+ Tạo khóa học</button>':'')+'</div>'
   +'<div id="lnCards">'+lnCards()+'</div>';
}
function lnCourse(){return LN.docs.filter(function(c){return c.id===LN.cid;})[0];}
function lnGateHtml(){
  var c=lnCourse();if(!c)return '<p class="rohint">Không tìm thấy khóa học.</p><button type="button" class="btn" data-ln="list">← Danh sách khóa học</button>';
  var def=String((typeof ownSt!=="undefined"&&ownSt)||myStore||""),sel=LN.me.store||def;
  var opts='<option value="">Chọn cửa hàng</option>'+STORES.slice().sort(function(a,b){return +a.id-+b.id;}).map(function(s){return '<option value="'+esc(s.id)+'"'+(String(s.id)===sel?" selected":"")+'>'+esc(s.id+" - "+s.n)+'</option>';}).join("");
  return '<div class="lntop"><button type="button" class="btn" data-ln="list">← Danh sách khóa học</button></div><div class="lngate"><h2>'+esc(c.title)+'</h2>'
   +'<p class="lnhint">Nhập thông tin người học để lưu kết quả. Mã nhân viên, họ tên và cửa hàng phải trùng khớp với danh sách nhân viên trên hệ thống, nếu không sẽ không vào học được.</p>'
   +'<label class="lnname">Mã nhân viên<span class="lnex">VD: B14623</span><input type="text" id="lnMa" value="'+esc(LN.me.ma)+'" placeholder="VD: B14623" autocomplete="off"></label>'
   +'<label class="lnname">Họ tên<span class="lnex">VD: Trần Thị Linh</span><input type="text" id="lnNm" value="'+esc(LN.me.name)+'" placeholder="VD: Trần Thị Linh" autocomplete="off"></label>'
   +'<label class="lnname">Cửa hàng<select id="lnSt" style="font-size:14px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--fg)">'+opts+'</select></label>'
   +'<div class="lnsave" style="justify-content:flex-start"><button type="button" class="btn lnprim" data-ln="start">Bắt đầu học</button><span id="lnMsg" class="lnmsg"></span></div></div>';
}
function lnStepsHtml(c){
  var d=lnDone(c);
  return '<div class="lnsteps">'+c.lessons.map(function(l,i){return '<button type="button" class="lnstep'+(i===LN.li?' on':'')+(d[l.id]?' done':'')+'" data-ln="go" data-i="'+i+'" title="'+esc(l.title||"")+'">'+(d[l.id]?'<span class="lnck2">✓</span> ':'')+'Bài '+(i+1)+'</button>';}).join("")+'</div>';
}
function lnLearnHtml(){
  var c=lnCourse();if(!c)return '<p class="rohint">Không tìm thấy khóa học.</p><button type="button" class="btn" data-ln="list">← Danh sách khóa học</button>';
  var l=c.lessons[LN.li]||c.lessons[0],n=c.lessons.length,last=LN.li>=n-1,d=lnDone(c),all=lnAllDone(c),nd=c.lessons.filter(function(x){return d[x.id];}).length;
  var h='<div class="lntop"><button type="button" class="btn" data-ln="list">← Danh sách khóa học</button><div class="lncn">'+esc(c.title)+'</div></div>'
   +'<div class="lnprog"><div class="lnbar2"><i style="width:'+Math.round(nd*100/n)+'%"></i></div><span>Đã hoàn thành '+nd+'/'+n+' bài</span></div>'
   +(LN.asm?'<div class="lnhint" style="max-width:760px">Chế độ ASM: không cần nhập thông tin người học. Bài kiểm tra làm thử không được lưu vào báo cáo và có thể làm lại.</div>':'')
   +(all?'<div class="lnscore ok"><div class="lnbig">✓</div><div><b>Chúc mừng '+esc(LN.me.name)+'!</b><div>Bạn đã hoàn thành tất cả các bài của khóa học này.</div></div></div>':'')
   +lnStepsHtml(c);
  if(!l)return h+'<p class="rohint">Khóa học chưa có bài học.</p>';
  h+='<article class="lnbody"><div class="lnmeta">Bài '+(LN.li+1)+'/'+n+(d[l.id]?' · <span class="lnck2">✓ Đã hoàn thành</span>':'')+'</div><h2>'+esc(l.title)+'</h2>';
  h+='<div class="lnrich">'+lnSan(l.html)+'</div>';
  var right="",tk=l.qs.length?lnTaken(c,l):null;
  if(!d[l.id]){
    if(l.qs.length)right=tk?(tk.st==="open"&&!lnExp(tk)?'<button type="button" class="btn lnprim" data-ln="qresume">Tiếp tục làm bài'+lnRemain(tk)+' →</button>':''):'<button type="button" class="btn lnprim" data-ln="quiz">Làm bài kiểm tra bài này'+(c.time?' ('+c.time+' phút)':'')+' →</button>';
    else right='<button type="button" class="btn lnprim" data-ln="mark">Hoàn thành bài này</button>';
  }else{
    right+=last?'<button type="button" class="btn lnprim" data-ln="list">Về danh sách khóa học</button>':'<button type="button" class="btn lnprim" data-ln="next">Bài tiếp →</button>';
  }
  if(tk)h+='</article><div class="lnscore '+(tk.ok?"ok":"no")+'" style="margin-top:14px"><div class="lnbig">'+(tk.st==="open"?"…":tk.pct+"%")+'</div><div><b>'+lnTkText(tk)+'</b><div>'+lnTkSub(tk)+'</div></div></div><div class="lnnav">'+(LN.li>0?'<button type="button" class="btn" data-ln="prev">← Bài trước</button>':'<span></span>')+'<span class="lnrt">'+right+'</span></div>';
  else   h+='</article><div class="lnnav">'+(LN.li>0?'<button type="button" class="btn" data-ln="prev">← Bài trước</button>':'<span></span>')+'<span class="lnrt">'+right+'</span></div>';
  return h;
}
function lnShuffle(n){var a=[],i,j,t;for(i=0;i<n;i++)a.push(i);for(i=n-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=a[i];a[i]=a[j];a[j]=t;}return a;}
function lnNPick(c,l){var n=l.qs.length;return c.nq>0&&c.nq<n?c.nq:n;}
function lnStartQuiz(){
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!l||!l.qs.length)return;
  if(!LN.rready){toast("Đang tải dữ liệu, hãy thử lại sau vài giây.");return;}
  var tk0=lnTaken(c,l);if(tk0){if(tk0.st==="open"&&!lnExp(tk0)){lnResume();return;}toast("Bạn đã làm bài kiểm tra này rồi, không thể làm lại.",5000);fillLearn();return;}
  LN.v="qintro";fillLearn();window.scrollTo(0,0);
}
function lnIntroHtml(){
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!c||!l)return "";
  return '<div class="lntop"><button type="button" class="btn" data-ln="review">← Về bài học</button><div class="lncn">'+esc(c.title)+'</div></div>'
   +'<article class="lnbody"><div class="lnmeta">Bài '+(LN.li+1)+': '+esc(l.title)+'</div><h2>Bài kiểm tra</h2>'
   +'<ul class="lnrules"><li><b>'+lnNPick(c,l)+' câu hỏi</b> trắc nghiệm, cần đạt <b>'+c.pass+'%</b> để hoàn thành bài.</li>'
   +'<li>Thời gian làm bài: <b>'+(c.time?c.time+' phút':'không giới hạn')+'</b>'+(c.time?'. Thời gian tính từ lúc bấm Bắt đầu và vẫn chạy khi bạn thoát ra. Còn thời gian thì vào lại để làm tiếp, hết giờ hệ thống tự nộp bài.':'.')+'</li>'
   +'<li>'+(LN.asm?'Chế độ ASM: làm thử, <b>không lưu kết quả</b> và được làm nhiều lần.':'Mỗi người chỉ được làm <b>một lần</b>. Sau khi nộp bài sẽ <b>không làm lại</b> được.')+'</li></ul>'
   
   +'<div class="lnnav"><span></span><span class="lnrt"><button type="button" class="btn" data-ln="review">Quay lại bài học</button> <button type="button" class="btn lnprim" data-ln="qgo">Bắt đầu làm bài</button></span></div></article>';
}
var LNF={tm:0};
function lnCrs(id){return LN.docs.filter(function(x){return x.id===id;})[0];}
function lnLes(c,id){return c&&c.lessons.filter(function(x){return x.id===id;})[0];}
function lnZ(c,l){
  var qz=LN.qz,z={q:[],o:{},a:{},s:qz.start,e:qz.end};
  qz.qo.forEach(function(qi){var id=l.qs[qi].id;z.q.push(id);z.o[id]=qz.ord[qi];if(qz.ans[qi]!==undefined)z.a[id]=qz.ans[qi];});
  return z;
}
function lnFlushClear(){if(LNF.tm){clearTimeout(LNF.tm);LNF.tm=0;}}
function lnFlush(){
  lnFlushClear();
  if(LN.asm||LN.v!=="quiz"||!LN.qz||LN.busy)return;
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!l)return;
  var z=lnZ(c,l),at=new Date(LN.qz.start).toISOString();
  LN.tk[lnPKey(c)+"|"+l.id]={n:0,t:z.q.length,pct:0,ok:false,st:"open",rid:LN.qz.rid,z:z,at:at};
  lnRec(c,l,0,z.q.length,0,false,{rid:LN.qz.rid,st:"open",z:z,at:at}).catch(function(){});
}
function lnFlushSoon(){if(LN.asm||LNF.tm)return;LNF.tm=setTimeout(lnFlush,45000);}
document.addEventListener("visibilitychange",function(){if(document.hidden)lnFlush();});
window.addEventListener("pagehide",lnFlush);
function lnExp(tk){return !!(tk&&tk.z&&tk.z.e>0&&tk.z.e<Date.now());}
function lnRemain(tk){if(tk&&tk.z&&tk.z.e>0){return " (còn "+lnFmt(Math.max(0,Math.ceil((tk.z.e-Date.now())/1000)))+")";}return "";}
function lnScoreZ(l,z){var n=0,t=0;(z.q||[]).forEach(function(id){var q=l.qs.filter(function(x){return x.id===id;})[0];if(!q)return;t++;if(z.a&&z.a[id]===q.a)n++;});return {n:n,t:t,pct:t?Math.round(n*100/t):0};}
function lnTkText(tk){
  if(tk.st==="open")return lnExp(tk)?"Đã hết thời gian làm bài, hệ thống đang nộp bài…":"Bạn đang làm dở bài kiểm tra này";
  if(tk.st==="time")return "Đã hết thời gian làm bài, bài được nộp tự động: đúng "+tk.n+"/"+tk.t+" câu"+(tk.ok?" · Đạt":" · Chưa đạt");
  if(tk.st==="left")return "Bạn đã thoát khỏi màn hình làm bài giữa chừng, kết quả đã được ghi nhận: đúng "+tk.n+"/"+tk.t+" câu";
  return "Bạn đã làm bài kiểm tra này: đúng "+tk.n+"/"+tk.t+" câu"+(tk.ok?" · Đạt":" · Chưa đạt");
}
function lnTkSub(tk){
  if(tk.st==="open")return lnExp(tk)?"":"Thời gian vẫn đang chạy. Bấm Tiếp tục làm bài để làm tiếp.";
  return "Mỗi bài kiểm tra chỉ làm một lần, không thể làm lại."+(tk.ok?"":" Hãy liên hệ quản lý khu vực nếu cần được làm lại.");
}
function lnFinalize(c,l,tk){
  var rid=tk.rid||String(tk.id||"").slice(c.id.length+1);
  if(!rid||LNF["f"+rid])return;LNF["f"+rid]=1;
  var sc=lnScoreZ(l,tk.z),pass=sc.pct>=c.pass;
  LN.tk[lnPKey(c)+"|"+l.id]={n:sc.n,t:sc.t,pct:sc.pct,ok:pass,st:"time",rid:rid,z:tk.z,at:new Date().toISOString()};
  lnRec(c,l,sc.n,sc.t,sc.pct,pass,{rid:rid,st:"time",z:tk.z}).then(function(){fillLearn();}).catch(function(){LNF["f"+rid]=0;toast("Chưa lưu được kết quả lên hệ thống.",5000);});
  fillLearn();
}
function lnCheckOpen(){
  if(LN.asm||LN.v!=="learn")return;
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!l||!l.qs.length)return;
  var tk=lnTaken(c,l);if(tk&&tk.st==="open"&&tk.z&&lnExp(tk))lnFinalize(c,l,tk);
}
function lnResume(){
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!l)return;
  var tk=lnTaken(c,l);if(!tk||tk.st!=="open"||!tk.z)return;
  if(lnExp(tk)){lnFinalize(c,l,tk);return;}
  var z=tk.z,qo=[],ord=l.qs.map(function(q){return q.o.map(function(x,i){return i;});}),ans={};
  (z.q||[]).forEach(function(id){var qi=-1;l.qs.forEach(function(q,ix){if(q.id===id)qi=ix;});if(qi<0)return;qo.push(qi);if(z.o&&z.o[id]&&z.o[id].length===l.qs[qi].o.length)ord[qi]=z.o[id];if(z.a&&z.a[id]!==undefined)ans[qi]=z.a[id];});
  if(!qo.length){toast("Bài kiểm tra này không còn câu hỏi để làm tiếp.");return;}
  var rid=tk.rid||String(tk.id||"").slice(c.id.length+1);
  LN.qz={ord:ord,qo:qo,ans:ans,miss:"",end:z.e||0,start:z.s||Date.now(),t0:Date.now(),rid:rid};
  LN.v="quiz";fillLearn();window.scrollTo(0,0);
  lnStopTimer();if(LN.qz.end){lnTick();LN.tmr=setInterval(lnTick,1000);}
}
function lnEff(r){
  if(!(r&&r.st==="open"&&r.z))return r;
  var l=lnLes(lnCrs(r.cid),r.lid);if(!l)return r;
  var sc=lnScoreZ(l,r.z);return Object.assign({},r,{n:sc.n,t:sc.t||r.t,pct:sc.pct});
}
function lnDetFromZ(r){
  var l=lnLes(lnCrs(r.cid),r.lid);if(!l||!r.z)return null;
  return (r.z.q||[]).map(function(id){
    var q=l.qs.filter(function(x){return x.id===id;})[0];
    if(!q)return {q:"(Câu hỏi này đã bị xóa khỏi bài)",o:[],a:-1,c:-1};
    var od=(r.z.o&&r.z.o[id])||q.o.map(function(x,i){return i;}),an=r.z.a&&r.z.a[id];
    return {q:q.q,o:od.map(function(oi){return q.o[oi]||"";}),a:od.indexOf(q.a),c:an===undefined?-1:od.indexOf(an)};
  });
}
function lnDtl(r){
  if(r.st==="open")return lnExp(r)?"Hết giờ":"Đang làm";
  if(r.st==="time")return (r.ok?"Đạt":"Chưa đạt")+" (hết giờ)";
  return r.left?"Thoát giữa chừng":(r.ok?"Đạt":"Chưa đạt");
}
function lnView(id){
  var r=lnEff(LN.rs.filter(function(x){return x.id===id;})[0]);if(!r)return;
  var old=document.getElementById("lnVw");if(old)old.remove();
  var h='<div class="lnmbox lnvbox"><div class="lnvh"><h3>Lịch sử làm bài</h3><button type="button" class="btn lnsm" data-vc="1">Đóng</button></div>'
   +'<div class="lnvi"><div><b>'+esc(r.name)+'</b> · '+esc(r.ma)+' · cửa hàng '+esc(r.store)+'</div><div>'+esc(r.ct)+' › '+esc(r.lt)+'</div><div>'+esc(lnDt(r.at))+(r.t?' · đúng '+r.n+'/'+r.t+' câu ('+r.pct+'%)':'')+' · <b>'+esc(lnDtl(r))+'</b></div>'+(r.left?'<div class="lnmsg" style="color:var(--accent)">'+esc(r.left)+'</div>':'')+'</div>';
  var dt=(r.det&&r.det.length)?r.det:lnDetFromZ(r);
  if(dt&&dt.length){
    dt.forEach(function(q,k){
      h+='<div class="lnq '+(q.c===q.a?"good":"bad")+'"><div class="lnqt"><span>Câu '+(k+1)+'.</span> '+esc(q.q)+'</div>'
       +q.o.map(function(o,oi){var cl=oi===q.a?"right":(oi===q.c?"wrong":"");return '<div class="lnopt r '+cl+'"><span>'+esc(o)+(oi===q.a?" ✓ đáp án đúng":"")+(oi===q.c?" ← nhân viên chọn":"")+'</span></div>';}).join("")
       +(q.c<0?'<div class="lnexp">Nhân viên không chọn đáp án cho câu này.</div>':'')+'</div>';
    });
  }else h+='<p class="rohint">'+(r.st==="open"?"Nhân viên đã bắt đầu làm bài, chưa có câu trả lời nào được ghi nhận.":"Lượt làm bài này không lưu chi tiết câu trả lời (làm trước khi có tính năng xem lại).")+'</p>';
  var m=document.createElement("div");m.id="lnVw";m.className="lnmodal";m.innerHTML=h+'</div>';
  m.addEventListener("click",function(e){if(e.target===m||(e.target.closest&&e.target.closest("[data-vc]")))m.remove();});
  document.body.appendChild(m);
}
function lnBeginQuiz(){
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!l||!l.qs.length)return;
  if(lnTaken(c,l)){toast("Bạn đã làm bài kiểm tra này rồi, không thể làm lại.",5000);LN.v="learn";fillLearn();return;}
  var qz={ord:l.qs.map(function(q){return lnShuffle(q.o.length);}),qo:lnShuffle(l.qs.length).slice(0,lnNPick(c,l)),ans:{},miss:"",end:0,start:Date.now(),t0:0,rid:lnId("r")};
  qz.end=c.time?qz.start+c.time*60000:0;
  function go(){
    LN.qz=qz;qz.t0=Date.now();
    LN.v="quiz";fillLearn();window.scrollTo(0,0);
    lnStopTimer();if(qz.end){lnTick();LN.tmr=setInterval(lnTick,1000);}
  }
  if(LN.asm){go();return;}
  /* ghi nhận ngay lúc bắt đầu để đồng hồ chạy theo giờ thật và có thể vào lại làm tiếp */
  var z0={q:qz.qo.map(function(qi){return l.qs[qi].id;}),o:{},a:{},s:qz.start,e:qz.end},at=new Date(qz.start).toISOString();
  qz.qo.forEach(function(qi){z0.o[l.qs[qi].id]=qz.ord[qi];});
  LN.busy=true;
  lnRec(c,l,0,qz.qo.length,0,false,{rid:qz.rid,st:"open",z:z0,at:at}).then(function(){
    LN.busy=false;LN.tk[lnPKey(c)+"|"+l.id]={n:0,t:qz.qo.length,pct:0,ok:false,st:"open",rid:qz.rid,z:z0,at:at};go();
  }).catch(function(){LN.busy=false;toast("Không kết nối được hệ thống nên chưa thể bắt đầu bài kiểm tra. Hãy thử lại.",6000);});
}
function lnQuizHtml(){
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!c||!l||!LN.qz)return "";
  var h='<div class="lntop"><button type="button" class="btn" data-ln="review">← Thoát (có thể vào lại làm tiếp)</button><div class="lncn">'+esc(c.title)+'</div></div>'
   +'<article class="lnbody"><div class="lnmeta">Bài '+(LN.li+1)+': '+esc(l.title)+'</div><h2>Bài kiểm tra</h2><div class="lnmeta">'+LN.qz.qo.length+' câu hỏi · cần đạt '+c.pass+'% để hoàn thành bài · chọn một đáp án cho mỗi câu</div>'
   +(LN.qz.end?'<div class="lntimer">Thời gian còn lại <b id="lnTm">'+lnFmt(Math.max(0,Math.ceil((LN.qz.end-Date.now())/1000)))+'</b></div>':'');
  LN.qz.qo.forEach(function(qi,k){
    var q=l.qs[qi];
    h+='<div class="lnq'+(LN.qz.miss===String(qi)?' miss':'')+'" id="lnq'+qi+'"><div class="lnqt"><span>Câu '+(k+1)+'.</span> '+esc(q.q)+'</div>'+(q.img?'<figure class="lnfig">'+lnImg(q.img)+'</figure>':'')
     +LN.qz.ord[qi].map(function(oi){return '<label class="lnopt"><input type="radio" name="lq'+qi+'" data-lq="'+qi+'" value="'+oi+'"'+(LN.qz.ans[qi]===oi?" checked":"")+'><span>'+esc(q.o[oi])+'</span></label>';}).join("")+'</div>';
  });
  return h+'</article><div class="lnnav"><span id="lnQm" class="lnmsg"></span><button type="button" class="btn lnprim" data-ln="submit">Nộp bài</button></div>';
}
function lnRec(c,l,n,t,pct,ok,x){
  x=x||{};var id=x.rid||lnId("r"),doc={id:id,cid:c.id,ct:c.title,lid:l.id,lt:l.title,name:LN.me.name,ma:LN.me.ma,store:LN.me.store,n:n,t:t,pct:pct,ok:ok,at:new Date().toISOString(),by:myUid||""};
  if(x.st)doc.st=x.st;if(x.det)doc.det=x.det;if(x.left)doc.left=x.left;if(x.z)doc.z=x.z;if(x.at)doc.at=x.at;
  if(ok){var k=lnPKey(c);(LN.loc[k]=LN.loc[k]||{})[l.id]=1;}
  if(LN.asm)return Promise.resolve();
  return Promise.resolve().then(function(){return db.doc("learnres/"+c.id+"_"+id).set(doc);});
}
function lnSubmit(force,reason){
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!l||!LN.qz||LN.busy)return;
  var first="";if(!force)for(var i=0;i<LN.qz.qo.length;i++){var qi=LN.qz.qo[i];if(LN.qz.ans[qi]===undefined){first=String(qi);break;}}
  if(first!==""){LN.qz.miss=first;var m=$("lnQm");if(m){m.textContent="Còn câu chưa chọn đáp án.";}[].slice.call(document.querySelectorAll(".lnq.miss")).forEach(function(e){e.classList.remove("miss");});var el=$("lnq"+first);if(el){el.classList.add("miss");el.scrollIntoView({block:"center"});}return;}
  var ok=0;LN.qz.qo.forEach(function(qi){if(LN.qz.ans[qi]===l.qs[qi].a)ok++;});
  var t=LN.qz.qo.length,pct=Math.round(ok*100/t),pass=pct>=c.pass;
  lnStopTimer();lnFlushClear();
  var z=lnZ(c,l);
  var stt=force?"time":"done";
  if(!LN.asm)LN.tk[lnPKey(c)+"|"+l.id]={n:ok,t:t,pct:pct,ok:pass,st:stt,rid:LN.qz.rid,z:z,at:new Date().toISOString()};
  LN.res={n:ok,t:t,pct:pct,ok:pass,ans:Object.assign({},LN.qz.ans),qo:LN.qz.qo.slice(),saved:false,timeout:!!force,left:""};
  LN.busy=true;
  lnRec(c,l,ok,t,pct,pass,{rid:LN.qz.rid,st:stt,z:z}).then(function(){LN.res.saved=true;LN.busy=false;var e=$("lnSv");if(e)e.textContent=LN.asm?"Chế độ ASM: kết quả làm thử không lưu vào báo cáo.":"Đã lưu kết quả.";}).catch(function(){LN.busy=false;var e=$("lnSv");if(e)e.textContent="Chưa lưu được kết quả lên hệ thống.";});
  LN.v="result";fillLearn();window.scrollTo(0,0);
}
function lnMark(){
  var c=lnCourse(),l=c&&c.lessons[LN.li];if(!l||LN.busy)return;
  LN.busy=true;
  lnRec(c,l,0,0,100,true).then(function(){LN.busy=false;toast("Đã hoàn thành bài này");if(LN.v==="learn")fillLearn();}).catch(function(){LN.busy=false;toast("Chưa lưu được kết quả lên hệ thống.",5000);});
  if(LN.v==="learn")fillLearn();
}
function lnResultHtml(){
  var c=lnCourse(),l=c&&c.lessons[LN.li],r=LN.res;if(!c||!l||!r)return "";
  var last=LN.li>=c.lessons.length-1,all=lnAllDone(c);
  var h='<div class="lntop"><button type="button" class="btn" data-ln="list">← Danh sách khóa học</button><div class="lncn">'+esc(c.title)+'</div></div>'
   +'<div class="lnscore '+(r.ok?"ok":"no")+'"><div class="lnbig">'+r.pct+'%</div><div><b>'+(r.ok?"Đạt yêu cầu: bài "+(LN.li+1)+" đã hoàn thành":"Chưa đạt. Mỗi bài chỉ làm một lần, hãy liên hệ quản lý khu vực nếu cần được làm lại")+'</b><div>Bài '+(LN.li+1)+': '+esc(l.title)+'</div><div>Đúng '+r.n+'/'+r.t+' câu · cần đạt '+c.pass+'%</div><div class="lnmeta" id="lnSv">'+(r.saved?(LN.asm?"Chế độ ASM: kết quả làm thử không lưu vào báo cáo.":"Đã lưu kết quả."):"Đang lưu kết quả…")+'</div></div></div>'
   +(all&&r.ok?'<div class="lnscore ok"><div class="lnbig">✓</div><div><b>Chúc mừng '+esc(LN.me.name)+'!</b><div>Bạn đã hoàn thành tất cả các bài của khóa học.</div></div></div>':'')
   +(r.left?'<p class="lnmsg" style="color:var(--accent);margin:0 0 8px"><b>Bạn đã thoát khỏi màn hình làm bài khi chưa nộp bài ('+esc(r.left)+').</b> Hệ thống đã tự động nộp và ghi nhận kết quả. Câu chưa chọn đáp án tính là sai.</p>':'')
   +(r.timeout?'<p class="lnmsg" style="color:var(--accent);margin:0 0 8px">Đã hết thời gian làm bài, hệ thống tự nộp bài. Câu chưa chọn đáp án tính là sai.</p>':'')+'<div class="lnnav"><span><button type="button" class="btn" data-ln="review">Xem lại bài học</button></span>'
   +(r.ok?(last?'<button type="button" class="btn lnprim" data-ln="list">Về danh sách khóa học</button>':'<button type="button" class="btn lnprim" data-ln="next">Bài tiếp →</button>'):'')+'</div><h3 class="lnrh">Đáp án chi tiết</h3>';
  (r.qo||l.qs.map(function(x,ix){return ix;})).forEach(function(qi,kk){
    var q=l.qs[qi],mine=r.ans[qi],good=mine===q.a;
    h+='<div class="lnq '+(good?"good":"bad")+'"><div class="lnqt"><span>Câu '+(kk+1)+'.</span> '+esc(q.q)+'</div>'+(q.img?'<figure class="lnfig">'+lnImg(q.img)+'</figure>':'')
     +q.o.map(function(o,oi){var cl=oi===q.a?"right":(oi===mine?"wrong":"");return '<div class="lnopt r '+cl+'"><span>'+esc(o)+(oi===q.a?" ✓":oi===mine?" ✗":"")+'</span></div>';}).join("")
     +(q.exp?'<div class="lnexp"><b>Giải thích:</b> '+esc(q.exp)+'</div>':'')+'</div>';
  });
  return h;
}
function lnResultsHtml(){
  var opts='<option value="">Tất cả khóa học</option>'+LN.docs.map(function(c){return '<option value="'+esc(c.id)+'"'+(LN.rc===c.id?" selected":"")+'>'+esc(c.title)+'</option>';}).join("");
  return '<div class="lntop"><button type="button" class="btn" data-ln="list">← Danh sách khóa học</button><div class="lncn">Kết quả học tập</div></div>'
   +'<h3 class="lnrh" style="margin-top:6px">Tiến độ cửa hàng</h3><div class="lbfilt"><label>Chọn khóa học<select id="lnPc">'+LN.docs.map(function(c){return '<option value="'+esc(c.id)+'"'+(c.id===lnPcCur()?" selected":"")+'>'+esc(c.title)+'</option>';}).join("")+'</select></label></div><div id="lnPt">'+lnStoreProg()+'</div>'
   +'<h3 class="lnrh">Chi tiết từng người</h3><div class="lbfilt"><label>Khóa học<select id="lnRc">'+opts+'</select></label><label>Cửa hàng<select id="lnRs"><option value="">Tất cả cửa hàng</option>'+lnRsStores().map(function(s){return '<option value="'+esc(s.id)+'"'+(String(s.id)===LN.rst?" selected":"")+'>'+esc(s.id+" - "+s.n)+'</option>';}).join("")+'</select></label><label>Tìm theo mã NV, tên hoặc cửa hàng<input type="text" id="lnRq" value="'+esc(LN.rq)+'" autocomplete="off" style="font-size:14px;padding:8px 10px;border:1px solid var(--line);border-radius:8px"></label></div><div id="lnRt">'+lnResRows()+'</div>';
}
function lnDelRecs(b,recs,txt,done){
  if(b.getAttribute("data-c")!=="1"){b.setAttribute("data-c","1");b.textContent="Bấm lần nữa để xóa";setTimeout(function(){if(b.isConnected){b.setAttribute("data-c","");b.textContent=txt;}},3000);return;}
  if(!recs.length)return;
  b.disabled=true;
  Promise.all(recs.map(function(r){return Promise.resolve(db.doc("learnres/"+r.id).delete());})).then(function(){
    recs.forEach(function(r){var k=r.cid+"|"+r.ma.trim().toLowerCase();Object.keys(LN.tk).forEach(function(x){if(x.indexOf(k+"|")===0)delete LN.tk[x];});delete LN.loc[k];});
    toast(done);
  }).catch(function(){b.disabled=false;toast("Chưa xóa được.",4000);});
}
function lnPcCur(){
  if(LN.pc&&LN.docs.some(function(c){return c.id===LN.pc;}))return LN.pc;
  return LN.docs.length?LN.docs[0].id:"";
}
function lnInAud(c,code,role){
  var a=c.aud||"all";if(a==="all")return true;
  var mgr=lnNormTxt(role).indexOf("quan ly")>=0;
  if(a==="mgr")return mgr;if(a==="staff")return !mgr;
  return lnCodes(c.codes).indexOf(String(code).toUpperCase())>=0;
}
function lnStoreProg(){
  var c=LN.docs.filter(function(x){return x.id===lnPcCur();})[0];
  if(!c)return '<p class="rohint">Chưa có khóa học nào.</p>';
  if(!LN.rready)return '<p class="rohint">Đang tải kết quả…</p>';
  var tot=c.lessons.length,emps=ST.emps||{},S={},up=[];
  function st(id){id=String(id||"");return S[id]||(S[id]={hc:0,did:0,fin:0,bad:0,sum:0,cnt:0});}
  lnRsStores().forEach(function(s){st(s.id);});
  var codeSt={};
  Object.keys(emps).forEach(function(code){var i=emps[code];if(!lnInAud(c,code,i[2]))return;codeSt[code.toUpperCase()]=String(i[1]);st(i[1]).hc++;});
  var P={};
  LN.rs.forEach(function(r){
    if(r.cid!==c.id||!r.ma)return;
    var k=r.ma.trim().toUpperCase(),p=P[k]||(P[k]={store:r.store,ok:{},tried:{},sum:0,cnt:0});
    if(r.lid){if(r.st!=="open")p.tried[r.lid]=1;if(r.ok)p.ok[r.lid]=1;}
    if(r.t>0&&r.st!=="open"){p.sum+=r.pct;p.cnt++;}
  });
  Object.keys(P).forEach(function(k){
    var p=P[k],sid=codeSt[k]||(emps[k]?String(emps[k][1]):String(p.store)),o=st(sid),n=Object.keys(p.ok).length;
    if(!codeSt[k]&&emps[k]&&!lnInAud(c,k,emps[k][2]))o.hc++;
    o.did++;
    if(tot>0&&n>=tot)o.fin++;else if(Object.keys(p.tried).some(function(l){return !p.ok[l];}))o.bad++;
    o.sum+=p.sum;o.cnt+=p.cnt;
  });
  var names={};STORES.forEach(function(s){names[String(s.id)]=s.n;});
  var ids=Object.keys(S).filter(function(id){return S[id].hc||S[id].did;}).sort(function(a,b){return +a-+b;});
  var T={hc:0,did:0,fin:0,bad:0,sum:0,cnt:0};
  function row(id,o,bold){
    var chua=Math.max(0,o.hc-o.did),pc=o.hc?Math.round(o.did*100/o.hc):0,avg=o.cnt?Math.round(o.sum/o.cnt)+"%":"—";
    return '<tr'+(bold?' class="lntot"':'')+'><td class="lne" style="max-width:190px" title="'+esc(id==="Tổng"?"Tổng":id+" - "+(names[id]||""))+'">'+(bold?'<b>Tổng cộng</b>':esc(id+(names[id]?" - "+names[id]:"")))+'</td><td>'+o.hc+'</td><td>'+o.did+(o.hc?' <small>('+pc+'%)</small>':'')+'</td><td>'+o.fin+'</td><td>'+o.bad+'</td><td>'+Math.max(0,o.did-o.fin-o.bad)+'</td><td>'+chua+'</td><td>'+avg+'</td></tr>';
  }
  var body=ids.map(function(id){var o=S[id];["hc","did","fin","bad","sum","cnt"].forEach(function(k){T[k]+=o[k];});return row(id,o,false);}).join("");
  if(!ids.length)return '<p class="rohint">Chưa có dữ liệu nhân sự hoặc kết quả cho khóa học này.</p>';
  return '<div class="tgwrap"><table class="lntbl"><thead><tr><th>Cửa hàng</th><th>Nhân sự</th><th>Đã làm bài</th><th>Hoàn thành</th><th>Có bài chưa đạt</th><th>Đang học</th><th>Chưa làm</th><th>Điểm TB</th></tr></thead><tbody>'+body+row("Tổng",T,true)+'</tbody></table></div>'
   +'<p class="rohint">"Nhân sự" là số người thuộc đối tượng của khóa học theo dữ liệu Nhân viên. "Đã làm bài" gồm cả người đang làm dở. "Hoàn thành" là người đã đạt tất cả '+tot+' bài. "Có bài chưa đạt" là người có bài đã làm nhưng chưa đạt. Điểm TB tính trên các lượt đã nộp.</p>';
}
function lnRsStores(){return STORES.slice().sort(function(a,b){return +a.id-+b.id;});}
function lnResRows(){
  var q=LN.rq.trim().toLowerCase();
  var a=LN.rs.map(lnEff).filter(function(r){return (!LN.rc||r.cid===LN.rc)&&(!LN.rst||String(r.store)===LN.rst)&&(!q||(r.name+" "+r.ma+" "+r.store).toLowerCase().indexOf(q)>=0);}).sort(function(x,y){return String(y.at).localeCompare(String(x.at));});
  if(!LN.rready)return '<p class="rohint">Đang tải kết quả…</p>';
  if(!a.length)return '<p class="rohint">Chưa có kết quả nào.</p>';
  var pg={},keys=[];
  a.forEach(function(r){var k=r.cid+"|"+r.ma.trim().toLowerCase();if(!pg[k]){pg[k]={cid:r.cid,ct:r.ct,ma:r.ma,name:r.name,store:r.store,d:{},at:r.at};keys.push(k);}if(r.ok&&r.lid)pg[k].d[r.lid]=1;});
  function tc(t,w){return '<td class="lne" style="max-width:'+(w||180)+'px" title="'+esc(t)+'">'+esc(t)+'</td>';}
  var h='<h3 class="lnrh">Tiến độ từng người ('+keys.length+')</h3><div class="tgwrap"><table class="lntbl"><thead><tr><th>Mã NV</th><th>Họ tên</th><th>Cửa hàng</th><th>Khóa học</th><th>Đã xong</th><th>Trạng thái</th><th></th></tr></thead><tbody>';
  keys.forEach(function(k){var p=pg[k],c=LN.docs.filter(function(x){return x.id===p.cid;})[0],tot=c?c.lessons.length:0,dn=c?c.lessons.filter(function(l){return p.d[l.id];}).length:Object.keys(p.d).length,fin=tot>0&&dn>=tot;
    h+='<tr><td>'+esc(p.ma||"—")+'</td>'+tc(p.name,160)+'<td>'+esc(p.store||"—")+'</td>'+tc(p.ct,200)+'<td>'+dn+(tot?'/'+tot:'')+' bài</td><td><span class="lnchip '+(fin?"ok":"")+'">'+(fin?"Hoàn thành":"Đang học")+'</span></td><td class="lnact"><button type="button" class="btn lnsm" data-ln="rdelp" data-k="'+esc(k)+'" title="Xóa toàn bộ kết quả của người này trong khóa học, làm lại như mới">Xóa kết quả</button></td></tr>';});
  h+='</tbody></table></div><h3 class="lnrh">Các lượt làm bài</h3>';
  var ok=a.filter(function(r){return r.ok;}).length,avg=Math.round(a.reduce(function(s,r){return s+r.pct;},0)/a.length);
  h+='<div class="lnsum"><div><b>'+a.length+'</b><span>lượt làm bài</span></div><div><b>'+Math.round(ok*100/a.length)+'%</b><span>lượt đạt</span></div><div><b>'+avg+'%</b><span>điểm trung bình</span></div></div>'
   +'<div class="tgwrap"><table class="lntbl"><thead><tr><th>Thời gian</th><th>Mã NV</th><th>Họ tên</th><th>Cửa hàng</th><th>Khóa học</th><th>Bài</th><th>Điểm</th><th>Kết quả</th><th></th></tr></thead><tbody>';
  a.slice(0,300).forEach(function(r){h+='<tr><td>'+esc(lnDt(r.at))+'</td><td>'+esc(r.ma||"—")+'</td>'+tc(r.name,120)+'<td>'+esc(r.store||"—")+'</td>'+tc(r.ct,130)+tc(r.lt||"—",140)+'<td>'+(r.t?r.n+'/'+r.t+' ('+r.pct+'%)':'—')+'</td><td><span class="lnchip '+(r.ok?"ok":"no")+'">'+esc(lnDtl(r))+'</span></td><td class="lnact">'+(r.t>0?'<button type="button" class="btn lnsm" data-ln="rview" data-id="'+esc(r.id)+'" title="Xem lại chi tiết lượt làm bài">Xem</button> ':'')+'<button type="button" class="btn lnsm" data-ln="rdel" data-id="'+esc(r.id)+'" title="Xóa lượt làm bài này">Xóa</button></td></tr>';});
  return h+'</tbody></table></div>'+(a.length>300?'<p class="rohint">Hiển thị 300 lượt mới nhất.</p>':'');
}
/* ---- dán câu hỏi trắc nghiệm từ ChatGPT / Gemini ---- */
var LN_PQ_PROMPT='Hãy soạn [SỐ] câu hỏi trắc nghiệm về nội dung bài học sau: [DÁN NỘI DUNG BÀI HỌC]. Mỗi câu có 4 đáp án A, B, C, D, chỉ có 1 đáp án đúng, đáp án đúng phân bố đều giữa A, B, C, D. Trình bày:\n\nCâu 1: Nội dung câu hỏi?\nA. Đáp án A\nB. Đáp án B\nC. Đáp án C\nD. Đáp án D\n\nCâu 2: ...\n\nCuối cùng ghi bảng đáp án dạng: ĐÁP ÁN: 1-B, 2-A, 3-D, ...';
function lnPqClean(l){
  l=String(l).replace(/\u00a0/g," ");
  var bold=/^\s*(?:[-*•●▪]\s*)?\*\*\s*\(?[A-Fa-f]\s*[\.\)\:\-–]/.test(l)&&/\*\*\s*$/.test(l)&&!/\*\*[^*]*\*\*[^*]*\*\*/.test(l);
  l=l.replace(/\*\*|__|`/g,"").replace(/^\s*#{1,6}\s*/,"").replace(/^\s*>\s*/,"").replace(/^\s*[-*•●▪]\s+(?=(?:[A-Fa-f][\.\)\:]|câu|\d))/i,"").trim();
  if(/^\|/.test(l)){l=l.replace(/\|/g," ").replace(/\s+/g," ").trim();if(/^[\s\-:]*$/.test(l))return "";}
  if(/^(?:✓|✔|✅)\s*/.test(l))l=l.replace(/^(?:✓|✔|✅)\s*/,"")+" ✅";
  if(bold)l+=" \u0001";
  return l;
}
function lnParseQs(txt){
  var lines=String(txt||"").replace(/\r/g,"").split("\n").map(lnPqClean);
  var qs=[],cur=null,warn=[],keyLines=[],mode="",inKey=false,i;
  var reQ=/^(?:câu(?:\s*hỏi)?|question|q)?\s*(\d{1,3})\s*[\.\:\)\-–—]\s*(.+)$/i;
  var reQ2=/^(?:câu(?:\s*hỏi)?|question|q)\s*(\d{1,3})\s*$/i;
  var reO=/^\(?([A-Fa-f])\s*[\.\)\:\-–]\s*(.+)$/;
  var reA=/^(?:đáp\s*án(?:\s*đúng)?|dap\s*an(?:\s*dung)?|answer|correct(?:\s*answer)?|key)(?:\s*là)?\s*[:：\-–]?\s*(.*)$/i;
  var reE=/^(?:giải\s*thích|giai\s*thich|giải\s*đáp|lý\s*giải|lý\s*do|vì\s*sao(?:\s*đúng)?|tại\s*sao(?:\s*đúng)?|mô\s*tả|chi\s*tiết|ghi\s*chú|gợi\s*ý|explanation|rationale|reason|why|note)\s*(?:[:：\-–].*)?$/i;
  var reKeyHead=/^(?:bảng\s*)?(?:đáp\s*án|answer\s*key|key)(?:\s*(?:chi\s*tiết|(?:và|&)\s*giải\s*thích))?\s*[:：]?\s*$/i;
  var reKeyLine=/^(?:đáp\s*án|answer\s*key|key)\s*[:：]?\s*(\d{1,3}\s*[\.\-–:\)]?\s*\(?[A-Fa-f](?![\p{L}\d]).*)$/iu;
  var reSeq=/^(?:đáp\s*án|answer\s*key|key)\s*[:：]?\s*((?:[A-Fa-f]\s*[,;\s\-–\.]\s*){2,}[A-Fa-f]|[A-Fa-f]{3,})\s*\.?\s*$/i;
  var reRow=/^(?:câu\s*)?(\d{1,3})\s*[\.\-–:\)]?\s*\(?([A-Fa-f])\)?(?=\s*$|\s*[\.\-–:,;\)])/iu;
  function mark(o){return /(?:✓|✔|✅|\(đúng\)|\(correct\))/i.test(o);}
  function stripMark(o){return o.replace(/\s*(?:✓|✔|✅|\(đúng\)|\(correct\)|\u0001)\s*/ig," ").trim();}
  function push(){
    if(!cur)return;
    if(cur.o.length<2){warn.push("Câu "+cur.n+": không đủ đáp án nên đã bỏ qua.");}
    else qs.push(cur);
    cur=null;
  }
  function ansLine(c,v){
    var lm=/^\(?([A-Fa-f])(?=$|[\s\.\)\:,;\-–—])/.exec(v),k;
    if(lm){c.a=lm[1].toUpperCase().charCodeAt(0)-65;return;}
    if(v){var best=-1,bl=0,vl=v.toLowerCase();
      for(k=0;k<c.o.length;k++){var ol=c.o[k].toLowerCase().replace(/[\s\.]+$/,"");if(ol.length>1&&vl.indexOf(ol)===0&&ol.length>bl){best=k;bl=ol.length;}}
      if(best>=0)c.a=best;}
  }
  for(i=0;i<lines.length;i++){
    var t=lines[i];if(!t)continue;
    var km=reKeyLine.exec(t),sm=reSeq.exec(t);
    var top=!cur&&!qs.length;
    if(km){push();inKey=!top;keyLines.push(km[1]);continue;}
    if(sm){push();inKey=!top;keyLines.push("SEQ "+sm[1]);continue;}
    if(reKeyHead.test(t)&&!top){push();inKey=true;continue;}
    if(inKey){keyLines.push(t);continue;}
    var m;
    if((m=reA.exec(t))&&cur&&cur.o.length){ansLine(cur,m[1].trim());mode="a";continue;}
    if(reE.test(t)&&cur){mode="e";continue;}
    var rm=reRow.exec(t);
    if(rm&&cur&&cur.o.length>=2&&!/\?/.test(t)&&t.length<=120){push();inKey=true;keyLines.push(t);continue;}
    if(rm&&!cur&&!qs.length&&!/\?/.test(t)&&t.length<=120){keyLines.push(t);continue;}
    var qm=reQ.exec(t)||null,q2=reQ2.exec(t);
    var isOpt=reO.exec(t);
    if(isOpt&&cur&&(cur.o.length>0||cur.q)&&!(qm&&/^(?:câu|question|q)\b/i.test(t))){
      var ot=isOpt[2].trim(),ok=mark(ot),bd=/\u0001/.test(ot);
      cur.o.push(stripMark(ot));if(ok)cur.a=cur.o.length-1;else if(bd)cur.bd.push(cur.o.length-1);
      mode="o";continue;
    }
    var pref=/^(?:câu|question|q)\b/i.test(t);
    if(qm&&!pref&&cur&&!(cur.o.length>=2&&+qm[1]===cur.n+1))qm=null;
    if(qm||q2){
      push();
      var num=+(qm?qm[1]:q2[1]),body=qm?qm[2]:"";
      cur={n:num,q:body.trim(),o:[],a:-1,bd:[]};mode="q";continue;
    }
    if(cur){
      if(mode==="q")cur.q+=(cur.q?" ":"")+t;
      else if(mode==="o"&&cur.o.length)cur.o[cur.o.length-1]=stripMark(cur.o[cur.o.length-1]+" "+t);
    }
  }
  push();
  /* gom bảng đáp án ở bất kỳ vị trí nào */
  var map={},seq=[];
  keyLines.forEach(function(l){
    if(/^SEQ /.test(l)){var s2=l.slice(4).replace(/[^A-Fa-f]/g,"");for(var z=0;z<s2.length;z++)seq.push(s2[z].toUpperCase().charCodeAt(0)-65);return;}
    var re=/(\d{1,3})\s*[\.\-–:\)]?\s*\(?([A-Fa-f])(?![\p{L}\d])/gu,mm,first=true;
    var head=/^(?:câu\s*)?(\d{1,3})\s*[\.\-–:\)]?\s*\(?([A-Fa-f])(?![\p{L}\d])/iu.exec(l);
    if(head){
      var after=l.slice(head[0].length);
      var multi=/^\s*[,;]?\s*(?:câu\s*)?\d{1,3}\s*[\.\-–:\)]?\s*\(?[A-Fa-f](?![\p{L}\d])/iu.test(after);
      if(!multi){map[+head[1]]=head[2].toUpperCase().charCodeAt(0)-65;return;}
    }
    while((mm=re.exec(l)))map[+mm[1]]=mm[2].toUpperCase().charCodeAt(0)-65;
  });
  if(!Object.keys(map).length&&!seq.length){
    var all=keyLines.join(" ").match(/(?:^|[\s,;\-–.])[A-Fa-f](?=$|[\s,;\-–.])/g)||[];
    all.forEach(function(x){seq.push(x.replace(/[^A-Fa-f]/g,"").toUpperCase().charCodeAt(0)-65);});
  }
  var res=[];
  qs.forEach(function(q,ix){
    var kn=map[q.n]!==undefined?q.n:(map[ix+1]!==undefined?ix+1:0);
    if(kn)q.a=map[kn];
    else if(q.a<0&&seq.length>=qs.length&&seq[ix]!==undefined)q.a=seq[ix];
    if(q.a<0&&q.bd.length===1)q.a=q.bd[0];
    if(!q.q){warn.push("Câu "+q.n+": thiếu nội dung câu hỏi.");}
    if(q.a<0||q.a>=q.o.length){warn.push("Câu "+q.n+": chưa tìm thấy đáp án đúng, tạm chọn A. Hãy kiểm tra lại.");q.a=0;}
    res.push({id:lnId("q"),q:q.q,o:q.o.slice(0,6),a:q.a,exp:"",img:null});
  });
  return {qs:res,warn:warn};
}
function lnPqHtml(i){
  return '<div class="lnpq"><div class="lnhint"><b>Cách làm:</b> nhờ ChatGPT hoặc Gemini soạn câu hỏi (bấm "Sao chép lời nhắc" để có câu lệnh chuẩn), rồi <b>copy toàn bộ và dán vào ô dưới</b>. Web tự nhận các câu hỏi (Câu 1…, đáp án A. B. C. D.) và <b>tự tìm đáp án đúng ở bất kỳ chỗ nào trong nội dung</b>: dòng "Đáp án: B" ngay dưới câu, bảng đáp án ở cuối ("1-B, 2-C…", "Câu 1: B", bảng 2 cột), dãy "B, A, D, C…", dấu ✅ hoặc đáp án in đậm.</div>'
   +'<div class="lnadd"><button type="button" class="btn" data-ln="pqprompt">Sao chép lời nhắc cho ChatGPT / Gemini</button></div>'
   +'<textarea id="lnPq" rows="10" placeholder="Dán câu hỏi vào đây…"></textarea>'
   +'<label class="lnck"><input type="checkbox" id="lnPqRep"> Thay thế các câu hỏi đang có của bài này</label>'
   +'<div class="lnsave"><span id="lnPqMsg" class="lnmsg"></span><button type="button" class="btn" data-ln="pq" data-i="'+i+'">Đóng</button><button type="button" class="btn lnprim" data-ln="pqgo" data-i="'+i+'">Thêm vào bài</button></div></div>';
}
function lnPqGo(i){
  var d=LN.draft,m=$("lnPqMsg"),t=$("lnPq");if(!d||!t)return;
  var r=lnParseQs(t.value);
  if(!r.qs.length){if(m){m.style.color="var(--accent)";m.textContent="Chưa nhận ra câu hỏi nào. Mỗi câu cần dòng Câu 1: … và các dòng đáp án A. B. C. D."+(r.warn.length?" "+r.warn[0]:"");}return;}
  if($("lnPqRep")&&$("lnPqRep").checked)d.lessons[i].qs=[];
  r.qs.forEach(function(q){d.lessons[i].qs.push(q);});
  LN.pqOpen=-1;fillLearn();
  toast("Đã thêm "+r.qs.length+" câu hỏi vào bài "+(i+1)+", tự nhận đáp án đúng."+(r.warn.length?" Lưu ý: "+r.warn.slice(0,3).join(" ")+(r.warn.length>3?" (còn "+(r.warn.length-3)+" lưu ý khác)":""):""),r.warn.length?10000:5000);
}

/* ---- soạn khóa học (ASM) ---- */
function lnNew(){return {id:lnId("c"),title:"",group:"",desc:"",pass:80,time:0,nq:0,draft:false,at:"",by:"",lessons:[{id:lnId("l"),title:"",html:"",qs:[]}]};}
function lnP(p){return 'data-p="'+p+'"';}
function lnEditHtml(){
  var d=LN.draft;if(!d)return "";
  var gs={};LN.docs.forEach(function(c){if(c.group)gs[c.group]=1;});
  var h='<div class="lntop"><button type="button" class="btn" data-ln="cancel">← Hủy, về danh sách</button><div class="lncn">'+(LN.docs.some(function(c){return c.id===d.id;})?"Sửa khóa học":"Tạo khóa học")+'</div></div><div class="lnedit">'
   +'<div class="lbfg"><label>Tên khóa học<input type="text" '+lnP("title")+' value="'+esc(d.title)+'" placeholder="Ví dụ: Quy trình đón khách"></label>'
   +'<label>Nhóm khóa học<input type="text" '+lnP("group")+' list="lnGs" value="'+esc(d.group)+'" placeholder="Ví dụ: Bán hàng, Vận hành"><datalist id="lnGs">'+Object.keys(gs).map(function(g){return '<option value="'+esc(g)+'">';}).join("")+'</datalist></label>'
   +'<label>Điểm đạt mỗi bài (%)<input type="number" min="1" max="100" '+lnP("pass")+' value="'+esc(d.pass)+'"></label>'
   +'<label>Thời gian mỗi bài (phút)<input type="number" min="0" max="180" '+lnP("time")+' value="'+esc(d.time||0)+'" placeholder="0 = không giới hạn"></label>'
   +'<label>Số câu mỗi lượt làm<input type="number" min="0" max="500" '+lnP("nq")+' value="'+esc(d.nq||0)+'" placeholder="0 = làm tất cả"></label></div>'
   +'<div class="lbfg"><label>Khóa học dành cho<select '+lnP("aud")+' style="font-size:14px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:#fff;color:var(--fg)">'+[["all","Tất cả (mặc định)"],["mgr","Quản lý"],["staff","Nhân viên"],["codes","Chọn riêng mã nhân viên"]].map(function(o){return '<option value="'+o[0]+'"'+((d.aud||"all")===o[0]?" selected":"")+'>'+o[1]+'</option>';}).join("")+'</select></label></div>'
   +(d.aud==="codes"?'<label class="lnl">Mã nhân viên được làm bài (cách nhau bằng dấu phẩy, dấu cách hoặc xuống dòng)<textarea rows="3" '+lnP("codes")+' placeholder="VD: B14623, B20511, B30877">'+esc(d.codes||"")+'</textarea></label>':'')
   +'<div class="lnhint">Chỉ người thuộc đối tượng được chọn mới vào học và làm bài được (đối chiếu theo mã nhân viên và vị trí trong dữ liệu Nhân viên). Để mặc định thì tất cả đều làm được. Vị trí "Quản lý" lấy theo cột Vị trí trong dữ liệu Doanh số nhân viên.</div>'
   +'<div class="lnhint">Số câu hỏi mỗi lượt: hệ thống <b>rút ngẫu nhiên</b> đúng số câu này từ kho câu hỏi của bài cho mỗi lần làm bài, nên mỗi nhân viên nhận bộ đề khác nhau. Thứ tự câu và thứ tự đáp án cũng được xáo trộn. Đặt 0 hoặc để trống để làm tất cả câu. Nếu kho có ít câu hơn số đã đặt thì làm hết kho.</div>'
   +'<div class="lnhint">Thời gian làm bài tính cho từng bài kiểm tra, đặt 0 nếu không giới hạn. Hết giờ hệ thống tự nộp bài. Mỗi nhân viên (theo mã NV) chỉ được làm mỗi bài kiểm tra một lần; muốn cho làm lại, vào "Kết quả học tập" bấm "Cho làm lại" ở lượt làm bài đó.</div>'
   +'<label class="lnl">Mô tả ngắn<textarea rows="2" '+lnP("desc")+' placeholder="Khóa học này giúp nhân viên…">'+esc(d.desc)+'</textarea></label>'
   +'<label class="lnck"><input type="checkbox" '+lnP("draft")+(d.draft?" checked":"")+'> Ẩn khóa học với nhân viên (đang soạn)</label>'
   +'<h3 class="lnh">Các bài học</h3><div class="lnhint">Mỗi bài có nội dung và bài trắc nghiệm riêng. Nhân viên làm đạt bài trắc nghiệm thì bài đó hoàn thành; hoàn thành tất cả các bài thì khóa học hoàn thành. Bài không có câu hỏi thì nhân viên tự bấm "Hoàn thành bài này". Soạn nội dung ngay trong khung bên dưới bằng thanh công cụ như Word: chữ đậm, nghiêng, gạch chân, nhạt, cỡ chữ, màu chữ, căn lề, danh sách, chèn ảnh tại con trỏ, chèn bảng. Có thể dán trực tiếp nội dung (kể cả bảng) từ ChatGPT hoặc Word vào khung.</div>';
  if(LN.ei>=d.lessons.length)LN.ei=d.lessons.length-1;if(LN.ei<0)LN.ei=0;
  h+='<div class="lnsteps lnetabs">'+d.lessons.map(function(x,ix){return '<button type="button" class="lnstep'+(ix===LN.ei?' on':'')+'" data-ln="lsel" data-i="'+ix+'" title="'+esc(x.title||"Chưa đặt tên")+'">'+(ix+1)+'. '+esc((x.title||"Chưa đặt tên").slice(0,28))+'</button>';}).join("")+'<button type="button" class="lnstep q" data-ln="addl">+ Thêm bài học</button></div>';
  d.lessons.forEach(function(l,i){
    if(i!==LN.ei)return;
    h+='<div class="lnlc"><div class="lnlh"><b>Bài '+(i+1)+'/'+d.lessons.length+'</b><input type="text" '+lnP("lessons."+i+".title")+' value="'+esc(l.title)+'" placeholder="Tên bài học"><span class="lnmv"><button type="button" class="btn" data-ln="lup" data-i="'+i+'" title="Lên">↑</button><button type="button" class="btn" data-ln="ldn" data-i="'+i+'" title="Xuống">↓</button><button type="button" class="btn" data-ln="ldel" data-i="'+i+'">Xóa bài</button></span></div>';
    h+=lnRteHtml(i,l.html)
     +'<div class="lnqh">Kho câu hỏi của bài '+(i+1)+' ('+l.qs.length+' câu'+(d.nq>0&&d.nq<l.qs.length?', mỗi lượt rút '+d.nq:'')+')</div><div class="lnhint">Đây là kho câu hỏi của bài: có thể dán nhiều câu hơn số cần làm, mỗi lượt hệ thống rút ngẫu nhiên theo "Số câu mỗi lượt làm" ở đầu trang. Chọn đáp án đúng bằng nút tròn bên trái mỗi đáp án. Thứ tự câu và đáp án được xáo trộn mỗi lần làm bài.</div><div class="lnadd"><button type="button" class="btn" data-ln="pq" data-i="'+i+'">Dán câu hỏi từ ChatGPT / Gemini</button></div>'+(LN.pqOpen===i?lnPqHtml(i):'');
    l.qs.forEach(function(q,k){
      var pq="lessons."+i+".qs."+k;
      h+='<div class="lnqc"><div class="lnlh"><b>Câu '+(k+1)+'</b><span class="lnmv"><button type="button" class="btn" data-ln="qup" data-i="'+i+'" data-k="'+k+'">↑</button><button type="button" class="btn" data-ln="qdn" data-i="'+i+'" data-k="'+k+'">↓</button><button type="button" class="btn" data-ln="qdel" data-i="'+i+'" data-k="'+k+'">Xóa câu</button></span></div>'
       +'<textarea rows="2" '+lnP(pq+".q")+' placeholder="Nội dung câu hỏi">'+esc(q.q)+'</textarea>'
       +(q.img?'<div class="lnbc">'+lnImg(q.img,"lnimg lnsm")+'<button type="button" class="btn" data-ln="qimgdel" data-i="'+i+'" data-k="'+k+'">Bỏ ảnh</button></div>':'<div class="lnadd"><label class="btn lnfile">+ Ảnh cho câu hỏi<input type="file" accept="image/*" data-lnimg="q:'+i+'.'+k+'"></label></div>');
      q.o.forEach(function(o,j){h+='<div class="lnor"><input type="radio" name="lqa'+i+'_'+k+'" '+lnP(pq+".a")+' value="'+j+'"'+(q.a===j?" checked":"")+' title="Đáp án đúng"><input type="text" '+lnP(pq+".o."+j)+' value="'+esc(o)+'" placeholder="Đáp án '+String.fromCharCode(65+j)+'">'+(q.o.length>2?'<button type="button" class="btn" data-ln="odel" data-i="'+i+'" data-k="'+k+'" data-j="'+j+'">✕</button>':'')+'</div>';});
      h+=(q.o.length<6?'<div class="lnadd"><button type="button" class="btn" data-ln="oadd" data-i="'+i+'" data-k="'+k+'">+ Thêm đáp án</button></div>':'')+'<label class="lnl">Giải thích đáp án đúng (không bắt buộc)<input type="text" '+lnP(pq+".exp")+' value="'+esc(q.exp||"")+'"></label></div>';
    });
    h+='<div class="lnadd"><button type="button" class="btn" data-ln="addq" data-i="'+i+'">+ Thêm câu hỏi cho bài '+(i+1)+'</button></div></div>';
  });
  h+='<button type="button" class="btn" data-ln="addl">+ Thêm bài học</button><div class="lnsave"><span id="lnMsg" class="lnmsg"></span><button type="button" class="btn" data-ln="cancel">Hủy</button><button type="button" class="btn lnprim" data-ln="save">Lưu khóa học</button></div></div>';
  if(LN.ask==="addl"){var cl=d.lessons[LN.ei]||{};h+='<div class="lnmodal"><div class="lnmbox"><h3>Thêm bài học mới</h3><p>Bạn đang soạn <b>Bài '+(LN.ei+1)+(cl.title?': '+esc(cl.title):'')+'</b>. Có lưu khóa học (gồm các thay đổi ở bài này) trước khi chuyển sang bài mới không?</p><p class="lnhint">Nếu chọn "Không lưu", nội dung đang soạn vẫn được giữ trên màn hình, nhưng chỉ lưu chính thức khi bạn bấm "Lưu khóa học".</p>'+(LN.askErr?'<p class="lnmsg">'+esc(LN.askErr)+'</p>':'')+'<div class="lnmbt"><button type="button" class="btn lnprim" data-ln="askyes">Lưu rồi thêm bài mới</button><button type="button" class="btn" data-ln="asknot">Không lưu, thêm bài mới</button><button type="button" class="btn" data-ln="askno">Hủy</button></div></div></div>';}
  return h;
}
function lnSet(o,p,v){var k=p.split("."),i;for(i=0;i<k.length-1;i++)o=o[k[i]];o[k[k.length-1]]=v;}
function lnPaths(c){var a=[];if(!c)return a;(c.lessons||[]).forEach(function(l){var re=/data-sp="([^"]+)"/g,m;while((m=re.exec(l.html||"")))a.push(m[1].replace(/&amp;/g,"&"));(l.blocks||[]).forEach(function(b){if(b.p)a.push(b.p);});(l.qs||[]).forEach(function(q){if(q.img&&q.img.p)a.push(q.img.p);});});return a;}
function lnSave(stay,cb){
  var d=LN.draft,m=$("lnMsg"),sb=window.supabaseClient;
  function bad(t){if(stay){LN.askErr=t;fillLearn();return;}if(m){m.textContent=t;m.style.color="var(--accent)";}}
  if(!d)return;
  d.title=String(d.title||"").trim();if(!d.title)return bad("Nhập tên khóa học.");
  d.pass=Math.max(1,Math.min(100,Math.round(+d.pass||80)));d.time=Math.max(0,Math.min(180,Math.round(+d.time||0)));d.nq=Math.max(0,Math.min(500,Math.round(+d.nq||0)));d.aud=["all","mgr","staff","codes"].indexOf(d.aud)>=0?d.aud:"all";d.codes=lnCodes(d.codes).join(", ");
  if(d.aud==="codes"&&!d.codes)return bad("Hãy nhập ít nhất một mã nhân viên được làm khóa học này.");
  d.lessons=d.lessons.filter(function(l){return (l.title||"").trim()||lnHasContent(l.html||"")||(l.qs||[]).length;});
  if(!d.lessons.length)return bad("Khóa học cần ít nhất một bài học.");
  for(var i=0;i<d.lessons.length;i++){
    var l=d.lessons[i];if(!(l.title||"").trim())return bad("Bài "+(i+1)+" chưa có tên.");
    l.html=lnSan(l.html||"");if(!lnHasContent(l.html))return bad("Bài "+(i+1)+" chưa có nội dung.");delete l.blocks;
    l.qs=(l.qs||[]).filter(function(q){return (q.q||"").trim()||q.o.some(function(o){return (o||"").trim();});});
    for(var k=0;k<l.qs.length;k++){var q=l.qs[k];if(!(q.q||"").trim())return bad("Bài "+(i+1)+", câu "+(k+1)+" chưa có nội dung câu hỏi.");if(q.o.some(function(o){return !(o||"").trim();}))return bad("Bài "+(i+1)+", câu "+(k+1)+" có đáp án để trống. Hãy nhập hoặc xóa đáp án đó.");if(!(q.a>=0&&q.a<q.o.length))q.a=0;}
  }
  var doc={id:d.id,title:d.title,group:(d.group||"").trim(),desc:(d.desc||"").trim(),pass:d.pass,time:d.time,nq:d.nq,aud:d.aud,codes:d.aud==="codes"?d.codes:"",draft:!!d.draft,at:new Date().toISOString(),by:myUid||"",lessons:d.lessons};
  var old=LN.docs.filter(function(c){return c.id===d.id;})[0],btn=document.querySelector('[data-ln=save]');
  if(stay){[].slice.call(document.querySelectorAll(".lnmbt .btn")).forEach(function(x){x.disabled=true;});}
  else if(btn){btn.disabled=true;btn.textContent="Đang lưu…";}
  Promise.resolve().then(function(){return db.doc("learn/"+d.id).set(doc);}).then(function(){
    if(old&&sb&&sb.storage){var keep=lnPaths(doc),gone=lnPaths(old).filter(function(p){return keep.indexOf(p)<0;});if(gone.length){try{sb.storage.from(LIB_BUCKET).remove(gone);}catch(e){}}}
    if(stay){toast("Đã lưu khóa học");if(LN.ei>=d.lessons.length)LN.ei=d.lessons.length-1;if(cb)cb();return;}
    LN.draft=null;LN.v="list";toast("Đã lưu khóa học");fillLearn();window.scrollTo(0,0);
  }).catch(function(e){if(btn){btn.disabled=false;btn.textContent="Lưu khóa học";}var t=e&&(e.message||e.code)||"";bad("Chưa lưu được"+(t?": "+t:"."));toast("Chưa lưu được khóa học",5000);});
}
function fillLearn(){
  var el=$("lnMain");if(!el)return;
  lnSubscribe();
  var h="";
  if(LN.v==="edit"&&canEdit)h=lnEditHtml();
  else if(LN.v==="gate")h=lnGateHtml();
  else if(LN.v==="learn")h=(LN.me.name&&LN.me.ma&&LN.me.store)?lnLearnHtml():lnGateHtml();
  else if(LN.v==="qintro")h=lnIntroHtml();
  else if(LN.v==="quiz")h=lnQuizHtml();
  else if(LN.v==="result")h=lnResultHtml();
  else if(LN.v==="results"&&canEdit)h=lnResultsHtml();
  else{LN.v="list";h=lnListHtml();}
  el.innerHTML=h;lnSignAll();lnCheckOpen();
}
(function(){
  var m=document.getElementById("main");
  function moveArr(a,i,dx){var j=i+dx;if(j<0||j>=a.length)return;var t=a[i];a[i]=a[j];a[j]=t;}
  function recCur(e){var t=e.target;if(!t||t.tagName!=="TEXTAREA"||!t.getAttribute)return;var p=t.getAttribute("data-p")||"",mm=/^lessons\.(\d+)\.blocks\.(\d+)\.v$/.exec(p);if(mm)LN.cur={i:+mm[1],j:+mm[2],pos:t.selectionStart||0};}
  ["click","keyup","focusin","select"].forEach(function(ev){m.addEventListener(ev,function(e){if(lnOn())recCur(e);});});
  m.addEventListener("input",function(e){if(lnOn())recCur(e);});
  m.addEventListener("input",function(e){
    if(!lnOn())return;var t=e.target;
    if(t.id==="lnQ"){LN.q=t.value;var c=$("lnCards");if(c)c.innerHTML=lnCards();lnSignAll();return;}
    if(t.id==="lnRq"){LN.rq=t.value;var r=$("lnRt");if(r)r.innerHTML=lnResRows();return;}
    if(LN.draft&&t.getAttribute&&t.getAttribute("data-p")&&t.type!=="radio"&&t.type!=="checkbox"){lnSet(LN.draft,t.getAttribute("data-p"),t.type==="number"?(+t.value||0):t.value);if(t.getAttribute("data-p")==="aud")fillLearn();}
  });
  m.addEventListener("change",function(e){
    if(!lnOn())return;var t=e.target;
    if(t.id==="lnRs"){LN.rst=t.value;var r2=$("lnRt");if(r2)r2.innerHTML=lnResRows();return;}
    if(t.id==="lnPc"){LN.pc=t.value;var pt=$("lnPt");if(pt)pt.innerHTML=lnStoreProg();return;}
    if(t.id==="lnRc"){LN.rc=t.value;var r=$("lnRt");if(r)r.innerHTML=lnResRows();return;}
    if(t.getAttribute&&t.getAttribute("data-lq")!==null&&LN.qz){LN.qz.ans[+t.getAttribute("data-lq")]=+t.value;lnFlushSoon();var q=t.closest(".lnq");if(q)q.classList.remove("miss");var mm=$("lnQm");if(mm)mm.textContent="";return;}
    if(LN.draft&&t.getAttribute&&t.getAttribute("data-p")&&(t.type==="radio"||t.type==="checkbox")){lnSet(LN.draft,t.getAttribute("data-p"),t.type==="checkbox"?t.checked:+t.value);return;}
    var im=t.getAttribute&&t.getAttribute("data-lnimg");
    if(im&&LN.draft&&t.files&&t.files[0]){
      var f=t.files[0],mm2=im.split(":"),kind=mm2[0],ref=mm2[1],lbl=t.parentNode;
      if(lbl&&lbl.firstChild)lbl.firstChild.textContent="Đang tải ảnh…";
      lnUpload(f).then(function(img){
        var d=LN.draft;if(!d)return;
        if(kind==="add"){
          var L=d.lessons[+ref],nb=Object.assign({k:"i",cap:""},img),cu=LN.cur,b0=cu&&cu.i===+ref?L.blocks[cu.j]:null;
          if(b0&&b0.k==="t"){
            var tx=b0.v||"",ps=Math.min(cu.pos,tx.length),bf=tx.slice(0,ps).replace(/\s+$/,""),af=tx.slice(ps).replace(/^\s+/,""),arr=[];
            if(bf)arr.push({k:"t",v:bf});arr.push(nb);arr.push({k:"t",v:af});
            L.blocks.splice.apply(L.blocks,[cu.j,1].concat(arr));LN.cur=null;
          }else L.blocks.push(nb);
        }
        else if(kind==="rep"){var p=ref.split("."),b=d.lessons[+p[0]].blocks[+p[1]];delete b.p;delete b.d;Object.assign(b,img);}
        else if(kind==="q"){var pq2=ref.split(".");d.lessons[+pq2[0]].qs[+pq2[1]].img=img;}
        fillLearn();
      }).catch(function(er){toast("Chưa tải được ảnh"+(er&&er.message?" ("+er.message+")":""),6000);fillLearn();});
    }
  });
  m.addEventListener("click",function(e){
    var b=e.target.closest&&e.target.closest("[data-ln]");if(!b||!lnOn())return;
    var a=b.getAttribute("data-ln"),id=b.getAttribute("data-id"),i=+b.getAttribute("data-i"),j=+b.getAttribute("data-j"),d=LN.draft;
    if(LN.v==="quiz"&&LN.qz&&(a==="review"||a==="list"||a==="cancel"||a==="prev"||a==="next"))lnFlush();
    if(a==="list"||a==="cancel"){lnStopTimer();LN.me={ma:"",name:"",store:""};LN.v="list";LN.draft=null;LN.qz=null;fillLearn();window.scrollTo(0,0);}
    else if(a==="open"){var c=LN.docs.filter(function(x){return x.id===id;})[0];if(!c)return;LN.cid=id;LN.li=0;LN.asm=!!canEdit;LN.loc={};LN.me=LN.asm?{ma:"ASM",name:"ASM",store:"ASM"}:{ma:"",name:"",store:""};LN.name=LN.me.name;LN.v=LN.asm?"learn":"gate";fillLearn();window.scrollTo(0,0);}
    else if(a==="start"){var ma=($("lnMa").value||"").trim(),nm2=($("lnNm").value||"").trim(),st=$("lnSt").value,ms=$("lnMsg");LN.me={ma:ma,name:nm2,store:st};if(!ma||!nm2||!st){if(ms)ms.textContent="Hãy nhập mã nhân viên, họ tên và chọn cửa hàng.";return;}var chk=lnCheckEmp(ma,nm2,st);if(typeof chk==="string"){if(ms){ms.style.color="var(--accent)";ms.textContent=chk;}return;}var cc=lnCourse(),am=cc?lnAudCheck(cc,chk):"";if(am){LN.me={ma:"",name:"",store:""};if(ms){ms.style.color="var(--accent)";ms.textContent=am;}return;}LN.me=chk;LN.name=chk.name;LN.v="learn";fillLearn();window.scrollTo(0,0);}
    else if(a==="go"){LN.v="learn";LN.li=i;LN.qz=null;fillLearn();window.scrollTo(0,0);}
    else if(a==="next"){LN.li++;LN.v="learn";fillLearn();window.scrollTo(0,0);}
    else if(a==="mark"){lnMark();}
    else if(a==="prev"){LN.li=Math.max(0,LN.li-1);fillLearn();window.scrollTo(0,0);}
    else if(a==="quiz"){lnStartQuiz();}
    else if(a==="qgo"){lnBeginQuiz();}
    else if(a==="qresume"){lnResume();}
    else if(a==="rview"&&canEdit){lnView(id);}
    else if(a==="rdel"&&canEdit){var rr=LN.rs.filter(function(x){return x.id===id;})[0];if(rr)lnDelRecs(b,[rr],"Xóa","Đã xóa lượt làm bài, nhân viên có thể làm lại bài này.");}
    else if(a==="rdelp"&&canEdit){var kk=b.getAttribute("data-k"),rs2=LN.rs.filter(function(x){return x.cid+"|"+x.ma.trim().toLowerCase()===kk;});lnDelRecs(b,rs2,"Xóa kết quả","Đã xóa toàn bộ kết quả, nhân viên làm lại khóa học như mới.");}
    else if(a==="review"){LN.v="learn";fillLearn();window.scrollTo(0,0);}
    else if(a==="submit"){lnSubmit();}
    else if(a==="results"&&canEdit){LN.v="results";fillLearn();}
    else if(a==="pq"&&canEdit){LN.pqOpen=(LN.pqOpen===i)?-1:i;fillLearn();}
    else if(a==="pqgo"&&canEdit){lnPqGo(i);}
    else if(a==="pqprompt"){var okq=function(){toast("Đã sao chép lời nhắc. Dán vào ChatGPT hoặc Gemini.");},fbq=function(){var tq=$("lnPq");if(tq){tq.value=LN_PQ_PROMPT;tq.select();}toast("Lời nhắc đã hiện trong ô bên dưới, hãy sao chép thủ công rồi xóa đi.",6000);};try{navigator.clipboard.writeText(LN_PQ_PROMPT).then(okq,fbq);}catch(erq){fbq();}}
    else if(a==="new"&&canEdit){LN.ei=0;LN.ask="";LN.askErr="";LN.draft=lnNew();LN.pqOpen=-1;LN.cur=null;LN.v="edit";fillLearn();window.scrollTo(0,0);}
    else if(a==="edit"&&canEdit){LN.ei=0;LN.ask="";LN.askErr="";var c2=LN.docs.filter(function(x){return x.id===id;})[0];if(!c2)return;LN.draft=lnClone(c2);LN.pqOpen=-1;LN.cur=null;LN.v="edit";fillLearn();window.scrollTo(0,0);}
    else if(a==="hide"&&canEdit){
      var ch=LN.docs.filter(function(x){return x.id===id;})[0];if(!ch)return;
      var hd=lnClone(ch);hd.draft=!ch.draft;b.disabled=true;
      Promise.resolve().then(function(){return db.doc("learn/"+id).set(hd);}).then(function(){toast(hd.draft?"Đã ẩn khóa học, cửa hàng sẽ không nhìn thấy.":"Đã hiện khóa học cho cửa hàng.");}).catch(function(){b.disabled=false;toast("Chưa thực hiện được.",4000);});
    }
    else if(a==="del"&&canEdit){
      if(b.getAttribute("data-c")!=="1"){b.setAttribute("data-c","1");b.textContent="Bấm lần nữa để xóa";setTimeout(function(){if(b.isConnected){b.setAttribute("data-c","");b.textContent="Xóa";}},3000);return;}
      var dx=LN.docs.filter(function(x){return x.id===id;})[0],sb=window.supabaseClient;
      if(dx&&sb&&sb.storage){var ps=lnPaths(dx);if(ps.length){try{sb.storage.from(LIB_BUCKET).remove(ps);}catch(er){}}}
      var p;try{p=db.doc("learn/"+id).delete();}catch(er2){toast("Chưa xóa được.");return;}
      Promise.resolve(p).then(function(){toast("Đã xóa khóa học");}).catch(function(){toast("Chưa xóa được.");});
    }
    else if(a==="save"&&canEdit){lnSave();}
    else if(d&&canEdit&&a==="lsel"){lnSync(LN.ei);LN.ei=i;fillLearn();window.scrollTo(0,0);}
    else if(d&&canEdit&&a==="addl"){lnSync(LN.ei);LN.ask="addl";LN.askErr="";fillLearn();}
    else if(d&&canEdit&&a==="askno"){LN.ask="";LN.askErr="";fillLearn();}
    else if(d&&canEdit&&(a==="asknot"||a==="askyes")){
      var addNew=function(){d.lessons.push({id:lnId("l"),title:"",html:"",qs:[]});LN.ei=d.lessons.length-1;LN.ask="";LN.askErr="";fillLearn();window.scrollTo(0,0);};
      if(a==="asknot")addNew();else lnSave(true,addNew);
    }
    else if(d&&canEdit){
      if(a==="addl")d.lessons.push({id:lnId("l"),title:"",html:"",qs:[]});
      else if(a==="ldel"){if(d.lessons.length>1){d.lessons.splice(i,1);if(i<LN.ei)LN.ei--;if(LN.ei>=d.lessons.length)LN.ei=d.lessons.length-1;}else{toast("Cần giữ ít nhất một bài học.");return;}}
      else if(a==="lup"){moveArr(d.lessons,i,-1);if(i>0)LN.ei=i-1;}
      else if(a==="ldn"){moveArr(d.lessons,i,1);if(i<d.lessons.length-1)LN.ei=i+1;}
      else if(a==="addt")d.lessons[i].blocks.push({k:"t",v:""});
      else if(a==="bdel")d.lessons[i].blocks.splice(j,1);
      else if(a==="bup")moveArr(d.lessons[i].blocks,j,-1);
      else if(a==="bdn")moveArr(d.lessons[i].blocks,j,1);
      else if(a==="addq")d.lessons[i].qs.push({id:lnId("q"),q:"",o:["","","",""],a:0,exp:"",img:null});
      else if(a==="qdel")d.lessons[i].qs.splice(+b.getAttribute("data-k"),1);
      else if(a==="qup")moveArr(d.lessons[i].qs,+b.getAttribute("data-k"),-1);
      else if(a==="qdn")moveArr(d.lessons[i].qs,+b.getAttribute("data-k"),1);
      else if(a==="qimgdel")d.lessons[i].qs[+b.getAttribute("data-k")].img=null;
      else if(a==="oadd"){var qa=d.lessons[i].qs[+b.getAttribute("data-k")];if(qa.o.length<6)qa.o.push("");}
      else if(a==="odel"){var q=d.lessons[i].qs[+b.getAttribute("data-k")];if(q.o.length>2){q.o.splice(j,1);if(q.a===j)q.a=0;else if(q.a>j)q.a--;}}
      else return;
      fillLearn();
    }
  });
})();

/* ---- trình soạn thảo nội dung bài học giống Word (contenteditable) ---- */
var LN_OK={P:1,DIV:1,BR:1,B:1,STRONG:1,I:1,EM:1,U:1,S:1,STRIKE:1,SPAN:1,H1:1,H2:1,H3:1,H4:1,UL:1,OL:1,LI:1,TABLE:1,THEAD:1,TBODY:1,TFOOT:1,TR:1,TD:1,TH:1,IMG:1,BLOCKQUOTE:1,HR:1,SUB:1,SUP:1,FONT:1,COLGROUP:1,COL:1};
var LN_DROP={SCRIPT:1,STYLE:1,IFRAME:1,OBJECT:1,EMBED:1,NOSCRIPT:1,TEMPLATE:1,HEAD:1,TITLE:1,META:1,LINK:1,SVG:1,MATH:1,FORM:1,INPUT:1,BUTTON:1,SELECT:1,TEXTAREA:1};
function lnStyle(st,paste){
  var out=[],okp={"color":1,"background-color":1,"font-size":1,"font-weight":1,"font-style":1,"text-decoration":1,"text-decoration-line":1,"text-align":1,"width":1,"height":1};
  String(st||"").split(";").forEach(function(d){
    var k=d.indexOf(":");if(k<0)return;
    var p=d.slice(0,k).trim().toLowerCase(),v=d.slice(k+1).trim();
    if(!okp[p]||!v||!/^[#a-z0-9%.,()\s\-]+$/i.test(v)||/url|expression|script/i.test(v))return;
    if(paste&&(p==="color"||p==="background-color"||p==="font-size"||p==="width"||p==="height"))return;
    out.push(p+":"+v);
  });
  return out.join(";");
}
function lnSanNode(src,dst,paste){
  Array.prototype.forEach.call(src.childNodes,function(n){
    if(n.nodeType===3){dst.appendChild(document.createTextNode(n.nodeValue));return;}
    if(n.nodeType!==1)return;
    var t=n.tagName.toUpperCase();
    if(LN_DROP[t])return;
    if(!LN_OK[t]){lnSanNode(n,dst,paste);return;}
    var el=document.createElement(t==="FONT"?"span":t.toLowerCase());
    if(t==="IMG"){
      var sp=n.getAttribute("data-sp")||"",sr=n.getAttribute("src")||"";
      if(sp&&/^[\w\-\/\.]+$/.test(sp))el.setAttribute("data-sp",sp);
      else if(/^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/.test(sr))el.setAttribute("src",sr);
      else return;
    }
    var st=lnStyle(n.getAttribute("style"),paste);
    if(t==="FONT"&&!paste){var fc=n.getAttribute("color");if(fc&&/^#?[0-9a-z]+$/i.test(fc))st="color:"+fc+(st?";"+st:"");}
    if(st)el.setAttribute("style",st);
    if(t==="TD"||t==="TH"){["colspan","rowspan"].forEach(function(a){var v=n.getAttribute(a);if(v&&/^\d{1,2}$/.test(v))el.setAttribute(a,v);});}
    if(t!=="IMG"&&t!=="BR"&&t!=="HR")lnSanNode(n,el,paste);
    dst.appendChild(el);
  });
}
function lnSan(html,paste){
  var doc;try{doc=new DOMParser().parseFromString("<body>"+String(html||"")+"</body>","text/html");}catch(e){return "";}
  var box=document.createElement("div");lnSanNode(doc.body,box,!!paste);return box.innerHTML;
}
function lnHasContent(html){
  var doc;try{doc=new DOMParser().parseFromString("<body>"+String(html||"")+"</body>","text/html");}catch(e){return false;}
  return !!(doc.body.textContent.trim()||doc.body.querySelector("img,table"));
}
function lnImgTag(b,withSrc){
  if(!b)return "";
  if(b.d&&/^data:image\//.test(b.d))return '<img src="'+esc(b.d)+'">';
  if(b.p)return '<img data-sp="'+esc(b.p)+'"'+(withSrc&&LN.urls[b.p]?' src="'+esc(LN.urls[b.p])+'"':"")+'>';
  return "";
}
function lnBlocksToHtml(bs){
  return (bs||[]).map(function(b){
    if(b.k==="t")return lnTxt(b.v).replace(/<div class="lnbr"><\/div>/g,"<p><br></p>");
    return '<p style="text-align:center">'+lnImgTag(b)+'</p>'+(b.cap?'<p style="text-align:center;font-style:italic">'+esc(b.cap)+'</p>':'');
  }).join("");
}
function lnToolbar(i){
  var sw=[["#000000","Đen"],["#d3121f","Đỏ"],["#1a56db","Xanh dương"],["#1e8e3e","Xanh lá"],["#e07b00","Cam"],["#777777","Xám"]];
  function bt(c,label,title,extra){return '<button type="button" data-rt="'+c+'" title="'+title+'"'+(extra||"")+'>'+label+'</button>';}
  return '<div class="lntb" data-tb="'+i+'">'
   +bt("bold","<b>B</b>","Chữ đậm")+bt("italic","<i>I</i>","Chữ nghiêng")+bt("underline","<u>U</u>","Gạch chân")+bt("light",'<span style="font-weight:300">Nhạt</span>',"Chữ nhạt (nét mảnh), bôi đen chữ rồi bấm")
   +'<select data-rts title="Cỡ chữ"><option value="">Cỡ chữ</option>'+[12,14,15,17,20,24,28,32].map(function(px){return '<option value="'+px+'">'+px+'</option>';}).join("")+'</select>'
   +'<span class="lnsw" title="Màu chữ">'+sw.map(function(c){return '<button type="button" class="lnsb" data-rt="color" data-v="'+c[0]+'" title="Màu chữ: '+c[1]+'" style="background:'+c[0]+'"></button>';}).join("")+'<input type="color" data-rtc title="Chọn màu khác" value="#d3121f"></span>'
   +bt("justifyLeft","Trái","Căn trái")+bt("justifyCenter","Giữa","Căn giữa")+bt("justifyRight","Phải","Căn phải")+bt("justifyFull","Đều","Căn đều hai bên")
   +bt("insertUnorderedList","• Gạch đầu","Danh sách gạch đầu dòng")+bt("insertOrderedList","1. Đánh số","Danh sách đánh số")
   +'<label class="lntbl2" title="Chèn ảnh tại vị trí con trỏ">Chèn ảnh<input type="file" accept="image/*" data-rteimg="'+i+'"></label>'
   +bt("tbl","Chèn bảng","Chèn bảng")+bt("undo","↶","Hoàn tác")+bt("redo","↷","Làm lại")+bt("removeFormat","Xóa định dạng","Xóa định dạng của chữ đã chọn")
   +'<span class="lntp" hidden>Số hàng <input type="number" min="1" max="20" value="3" data-tr> Số cột <input type="number" min="1" max="8" value="3" data-tc> <button type="button" data-rt="tblgo">Chèn</button></span>'
   +'<div class="lntb2"><span>Bảng:</span>'+bt("tr+","+ Hàng","Thêm hàng dưới ô đang chọn")+bt("tc+","+ Cột","Thêm cột bên phải ô đang chọn")+bt("tr-","− Hàng","Xóa hàng")+bt("tc-","− Cột","Xóa cột")+bt("tdel","Xóa bảng","Xóa cả bảng")
   +'<span>Ảnh (bấm vào ảnh để chọn):</span>'+[25,50,75,100].map(function(p){return bt("isz",p+"%","Cỡ ảnh "+p+"% chiều rộng",' data-v="'+p+'"');}).join("")+bt("idel","Xóa ảnh","Xóa ảnh đã chọn")+'</div></div>';
}
function lnRteHtml(i,html){
  return lnToolbar(i)+'<div class="lnrte" contenteditable="true" data-rte="'+i+'" spellcheck="false" data-ph="Nhập nội dung bài học. Dùng thanh công cụ phía trên để định dạng.">'+lnSan(html||"")+'</div>';
}
function lnEd(i){return document.querySelector('.lnrte[data-rte="'+i+'"]');}
function lnSync(i){var ed=lnEd(i);if(ed&&LN.draft&&LN.draft.lessons[i])LN.draft.lessons[i].html=ed.innerHTML;}
function lnRestore(i){
  var ed=lnEd(i);if(!ed)return null;
  ed.focus();var s=window.getSelection();
  if(LN.rng&&LN.rteI===i&&ed.contains(LN.rng.commonAncestorContainer)){s.removeAllRanges();s.addRange(LN.rng);}
  else if(!s.rangeCount||!ed.contains(s.anchorNode)){var r=document.createRange();r.selectNodeContents(ed);r.collapse(false);s.removeAllRanges();s.addRange(r);}
  return ed;
}
function lnCmd(i,cmd,val){
  var ed=lnRestore(i);if(!ed)return;
  try{document.execCommand("styleWithCSS",false,true);}catch(e){}
  document.execCommand(cmd,false,val==null?null:val);
  lnSync(i);
}
function lnSize(i,px){
  var ed=lnRestore(i);if(!ed)return;
  var s=window.getSelection();if(s.isCollapsed){toast("Hãy bôi đen chữ cần đổi cỡ.");return;}
  try{document.execCommand("styleWithCSS",false,false);}catch(e){}
  document.execCommand("fontSize",false,"7");
  [].slice.call(ed.querySelectorAll('font[size="7"]')).forEach(function(f){var sp=document.createElement("span");sp.style.fontSize=px+"px";while(f.firstChild)sp.appendChild(f.firstChild);f.parentNode.replaceChild(sp,f);});
  [].slice.call(ed.querySelectorAll("span[style]")).forEach(function(sp){if(/xxx-large/.test(sp.style.fontSize))sp.style.fontSize=px+"px";});
  lnSync(i);
}
function lnLight(i){
  var ed=lnRestore(i);if(!ed)return;
  var s=window.getSelection();if(s.isCollapsed){toast("Hãy bôi đen chữ cần chuyển sang chữ nhạt.");return;}
  var rg=s.getRangeAt(0),root=rg.commonAncestorContainer,job=[],n;
  if(root.nodeType===3){job.push({n:root,st:rg.startOffset,en:rg.endOffset});}
  else{
    var tw=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    while((n=tw.nextNode())){if(!rg.intersectsNode(n)||!n.nodeValue.trim())continue;job.push({n:n,st:n===rg.startContainer?rg.startOffset:0,en:n===rg.endContainer?rg.endOffset:n.nodeValue.length});}
  }
  job.forEach(function(x){
    if(x.en<=x.st)return;
    var mid=x.n;if(x.st>0)mid=x.n.splitText(x.st);
    if(x.en-x.st<mid.nodeValue.length)mid.splitText(x.en-x.st);
    var sp=document.createElement("span");sp.style.fontWeight="300";mid.parentNode.insertBefore(sp,mid);sp.appendChild(mid);
  });
  s.removeAllRanges();lnSync(i);
}
function lnCell(i){
  var ed=lnRestore(i);if(!ed)return null;
  var n=window.getSelection().anchorNode;if(n&&n.nodeType===3)n=n.parentNode;
  var c=n&&n.closest?n.closest("td,th"):null;return c&&ed.contains(c)?c:null;
}
function lnTable(i,op){
  var c=lnCell(i);if(!c){toast("Hãy bấm vào một ô trong bảng trước.");return;}
  var tr=c.parentNode,tb=tr.closest("table"),idx=c.cellIndex,rows=[].slice.call(tb.rows),k;
  if(op==="tr+"){var nr=document.createElement("tr");[].slice.call(tr.cells).forEach(function(){var td=document.createElement("td");td.innerHTML="<br>";nr.appendChild(td);});tr.parentNode.insertBefore(nr,tr.nextSibling);}
  else if(op==="tc+"){rows.forEach(function(r){var ce=r.cells[idx],nc=document.createElement(ce&&ce.tagName==="TH"?"th":"td");nc.innerHTML="<br>";if(ce)r.insertBefore(nc,ce.nextSibling);else r.appendChild(nc);});}
  else if(op==="tr-"){if(rows.length<=1)tb.remove();else tr.remove();}
  else if(op==="tc-"){if(tr.cells.length<=1)tb.remove();else rows.forEach(function(r){if(r.cells[idx])r.deleteCell(idx);});}
  else if(op==="tdel"){tb.remove();}
  lnSync(i);
}
function lnInsertTable(i,r,c){
  r=Math.max(1,Math.min(20,+r||3));c=Math.max(1,Math.min(8,+c||3));
  var h='<table><tbody>',a,b;
  for(a=0;a<r;a++){h+="<tr>";for(b=0;b<c;b++)h+=(a===0?"<th>":"<td>")+"<br>"+(a===0?"</th>":"</td>");h+="</tr>";}
  h+="</tbody></table><p><br></p>";
  var ed=lnRestore(i);if(!ed)return;document.execCommand("insertHTML",false,h);lnSync(i);
}
function lnSelImg(img){
  [].slice.call(document.querySelectorAll(".lnrte img.lnsel")).forEach(function(x){x.classList.remove("lnsel");});
  LN.selImg=img;img.classList.add("lnsel");
}
function lnImgSize(i,p){
  var im=LN.selImg;if(!im||!im.isConnected){toast("Hãy bấm vào ảnh cần đổi cỡ trước.");return;}
  im.style.width=p+"%";im.style.height="auto";lnSync(i);
}
(function(){
  var m=document.getElementById("main");
  document.addEventListener("selectionchange",function(){
    if(!lnOn())return;var s=window.getSelection();if(!s||!s.rangeCount)return;
    var r=s.getRangeAt(0),n=r.commonAncestorContainer;if(n.nodeType===3)n=n.parentNode;
    var ed=n&&n.closest?n.closest(".lnrte"):null;
    if(ed){LN.rng=r.cloneRange();LN.rteI=+ed.getAttribute("data-rte");}
  });
  m.addEventListener("mousedown",function(e){
    var b=e.target.closest&&e.target.closest(".lntb button");
    if(b)e.preventDefault();
  });
  m.addEventListener("click",function(e){
    if(!lnOn()||!LN.draft)return;var t=e.target;
    if(t.tagName==="IMG"&&t.closest&&t.closest(".lnrte")){lnSelImg(t);return;}
    var b=t.closest&&t.closest("[data-rt]");if(!b)return;
    var tb=b.closest(".lntb"),i=+tb.getAttribute("data-tb"),c=b.getAttribute("data-rt");
    if(c==="light")lnLight(i);
    else if(c==="color")lnCmd(i,"foreColor",b.getAttribute("data-v"));
    else if(c==="tbl"){var p=tb.querySelector(".lntp");p.hidden=!p.hidden;}
    else if(c==="tblgo"){lnInsertTable(i,tb.querySelector("[data-tr]").value,tb.querySelector("[data-tc]").value);tb.querySelector(".lntp").hidden=true;}
    else if(c==="tr+"||c==="tr-"||c==="tc+"||c==="tc-"||c==="tdel")lnTable(i,c);
    else if(c==="isz")lnImgSize(i,+b.getAttribute("data-v"));
    else if(c==="idel"){var im=LN.selImg;if(im&&im.isConnected){im.remove();LN.selImg=null;lnSync(i);}else toast("Hãy bấm vào ảnh cần xóa trước.");}
    else lnCmd(i,c);
  });
  m.addEventListener("input",function(e){
    if(!lnOn()||!LN.draft)return;var t=e.target;
    if(t.classList&&t.classList.contains("lnrte"))lnSync(+t.getAttribute("data-rte"));
  });
  m.addEventListener("change",function(e){
    if(!lnOn()||!LN.draft)return;var t=e.target,a;
    if(t.hasAttribute&&t.hasAttribute("data-rts")){var i0=+t.closest(".lntb").getAttribute("data-tb");if(t.value)lnSize(i0,+t.value);t.value="";return;}
    if(t.hasAttribute&&t.hasAttribute("data-rtc")){lnCmd(+t.closest(".lntb").getAttribute("data-tb"),"foreColor",t.value);return;}
    a=t.getAttribute&&t.getAttribute("data-rteimg");
    if(a!==null&&a!==undefined&&t.files&&t.files[0]){
      var i=+a,f=t.files[0],lbl=t.parentNode;
      lnRestore(i);
      if(lbl&&lbl.firstChild)lbl.firstChild.textContent="Đang tải…";
      lnUpload(f).then(function(img){
        var ed=lnRestore(i);if(!ed)return;
        document.execCommand("insertHTML",false,lnImgTag(img,true)+"&nbsp;");
        lnSync(i);var tbb=document.querySelector('.lntb[data-tb="'+i+'"] .lntbl2');if(tbb&&tbb.firstChild)tbb.firstChild.textContent="Chèn ảnh";lnSignAll();
      }).catch(function(er){toast("Chưa tải được ảnh"+(er&&er.message?" ("+er.message+")":""),6000);if(lbl&&lbl.firstChild)lbl.firstChild.textContent="Chèn ảnh";});
      t.value="";
    }
  });
  m.addEventListener("paste",function(e){
    var ed=e.target.closest&&e.target.closest(".lnrte");if(!ed||!lnOn())return;
    e.preventDefault();
    var cd=e.clipboardData||window.clipboardData,h=cd.getData("text/html"),tx=cd.getData("text/plain");
    if(h)document.execCommand("insertHTML",false,lnSan(h,true));
    else document.execCommand("insertText",false,tx);
    lnSync(+ed.getAttribute("data-rte"));
  });
  m.addEventListener("focusin",function(e){
    var ed=e.target.closest&&e.target.closest(".lnrte");
    if(ed){try{document.execCommand("defaultParagraphSeparator",false,"p");}catch(er){}}
  });
})();

function vVanHanh(){
  if(sub==="lich-lam-viec")return vRoster();
  if(sub==="du-lieu-don-hang")return vOrders();
  if(sub==="bao-cao-dieu-chuyen")return vTransfer();
  if(sub==="in-sticker")return vSticker();
  if(sub==="thu-vien")return vLibrary();
  if(sub==="hoc-tap")return vLearn();
  if(sub==="tag-gia")return vTag();
  return '<div class="cols"><a class="choice" href="#van-hanh-du-lieu-don-hang"><h2>Dữ liệu đơn hàng</h2><p>Số đơn, giá trị đơn trung bình và doanh số theo từng khung giờ 7h đến 23h, kèm biểu đồ cột.</p></a><a class="choice" href="#van-hanh-bao-cao-dieu-chuyen"><h2>Báo cáo điều chuyển</h2><p>Số lượng và giá trị hàng yêu cầu, hàng đã điều chuyển của từng cửa hàng theo ngày.</p></a><a class="choice" href="#van-hanh-lich-lam-viec"><h2>Lịch làm việc QLCH</h2><p>Quản lý cửa hàng đăng ký ca làm việc theo tuần. ASM xem toàn khu vực và chỉnh sửa khi cần.</p></a><a class="choice" href="#van-hanh-thu-vien"><h2>Thư viện tài liệu</h2><p>Các đường dẫn tài liệu, biểu mẫu, quy trình. Mở hoặc tải về ngay.</p></a><a class="choice" href="#van-hanh-hoc-tap"><h2>Thế giới học tập</h2><p>Bài học có hình ảnh và bài kiểm tra trắc nghiệm để đào tạo nhân viên. ASM soạn nội dung, xem điểm từng người.</p></a><a class="choice" href="#van-hanh-in-tag-gia"><h2>In tag giá</h2><p>Nhập mã, tên, số lượng, giá. In tag 5,5 × 3,5 cm kèm mã vạch trên khổ A4.</p></a><a class="choice" href="#van-hanh-in-sticker"><h2>In Sticker</h2><p>Soạn và in tem phần trăm giảm, gạch giá dưới 1 triệu, gạch giá trên 1 triệu ngay trên trình duyệt.</p></a></div>';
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
  var t=(location.hash||"").slice(1);sub="";editId="";if(t!=="van-hanh-hoc-tap"&&typeof LN!=="undefined"){if(LN.v==="quiz")lnFlush();LN.live=false;}
  if(t==="van-hanh-lich-lam-viec"){tab="van-hanh";sub="lich-lam-viec";}
  else if(t==="van-hanh-du-lieu-don-hang"){tab="van-hanh";sub="du-lieu-don-hang";}
  else if(t==="van-hanh-bao-cao-dieu-chuyen"){tab="van-hanh";sub="bao-cao-dieu-chuyen";}
  else if(t==="van-hanh-thu-vien"){tab="van-hanh";sub="thu-vien";}
  else if(t==="van-hanh-hoc-tap"){tab="van-hanh";sub="hoc-tap";}
  else if(t==="van-hanh-in-tag-gia"){tab="van-hanh";sub="tag-gia";}
  else if(t==="van-hanh-in-sticker"||/^van-hanh-in-sticker-(tron|chunhat|(pct|lt|gt|qt|mt|km3|km2|km)-(mini|tam|nho|vua|lon|mot|bon))$/.test(t)){tab="van-hanh";sub="in-sticker";stkRoute(t);}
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
    try{db.collection("library").onSnapshot(libSnap,function(){LIB.ready=true;if(tab==="van-hanh"&&sub==="thu-vien")fillLib();});}catch(er){LIB.ready=true;}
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
