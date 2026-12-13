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
function sgn(v,f){return (v>0?"+":v<0?"-":"")+f