const $=id=>document.getElementById(id);
const colors={"地域の魅力":"#27965b","地域資源":"#3486c8","道路・危険箇所":"#e08a27","森林":"#d64c43"};
let sb, session=null, profile=null, map, markers=[], selectedPoint=null, currentRecords=[], existingPhotoPaths=[];
const BUCKET="field-photos";
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),3000)}
function authMsg(msg){$("authMessage").textContent=msg}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function roleLabel(r){return ({admin:"管理者",member:"協力隊メンバー",municipal:"役場担当者"})[r]||"権限未設定"}
function isAdmin(){return profile?.role==="admin"}
function canEdit(r){return isAdmin()||profile?.role==="municipal"||r.created_by===session?.user?.id}
function initMap(){
  map=L.map("map").setView([34.296,135.506],12);
  const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
  const createTile=tiles.createTile;
  tiles.createTile=function(coords,done){const tile=createTile.call(this,coords,done);tile.referrerPolicy="strict-origin-when-cross-origin";return tile};
  tiles.on("tileerror",()=>toast("地図画像を読み込めません。ネットワークをご確認ください。"));
  tiles.addTo(map);map.on("click",e=>{selectedPoint=e.latlng;openForm()});setTimeout(()=>map.invalidateSize(),250);
}
function iconFor(cat){return L.divIcon({className:"",html:`<div style="width:22px;height:22px;background:${colors[cat]||"#777"};border:3px solid white;border-radius:50%;box-shadow:0 1px 5px #3338"></div>`,iconSize:[22,22],iconAnchor:[11,11]})}
async function photoUrls(paths){const out=[];for(const p of (paths||[])){const {data,error}=await sb.storage.from(BUCKET).createSignedUrl(p.path,3600);if(!error&&data?.signedUrl)out.push({...p,url:data.signedUrl})}return out}
async function loadRecords(){
  const {data,error}=await sb.from("field_records").select("*").order("updated_at",{ascending:false});
  if(error)throw error;
  currentRecords=await Promise.all((data||[]).map(async r=>({...r,photos:await photoUrls(r.photos||[])})));
  return currentRecords;
}
function mapRecord(r){return {id:r.id,title:r.title,category:r.category,area:r.area||"",status:r.status,severity:r.severity,observedAt:r.observed_at,lat:r.latitude,lng:r.longitude,memo:r.memo||"",photos:r.photos||[],created_by:r.created_by,updatedAt:new Date(r.updated_at).getTime()}}
async function render(){
  const records=currentRecords.map(mapRecord);
  markers.forEach(m=>map.removeLayer(m));markers=[];
  records.forEach(r=>{if(Number.isFinite(Number(r.lat))&&Number.isFinite(Number(r.lng))){const marker=L.marker([Number(r.lat),Number(r.lng)],{icon:iconFor(r.category)}).addTo(map);marker.bindPopup(`<b>${esc(r.title)}</b><br>${esc(r.category)}<br>${esc(r.status)}`);marker.on("click",()=>showDetails(r.id));markers.push(marker)}});
  const cat=$("categoryFilter").value,status=$("statusFilter").value,q=$("search").value.toLowerCase();
  const visible=records.filter(r=>(!cat||r.category===cat)&&(!status||r.status===status)&&(!q||(r.title+" "+r.memo+" "+r.area).toLowerCase().includes(q)));
  $("totalCount").textContent=records.length;$("riskCount").textContent=records.filter(r=>["道路・危険箇所","森林"].includes(r.category)).length;$("openCount").textContent=records.filter(r=>r.status==="未対応").length;$("shownCount").textContent=visible.length+"件";
  $("recordList").innerHTML=visible.length?visible.map(r=>`<article class="record-card" data-id="${r.id}"><div class="card-top"><span class="card-title">${esc(r.title)}</span><span class="tag ${r.category}">${esc(r.category)}</span></div><div class="card-meta">${esc(r.area)} ・ ${esc(r.status)} ・ ${r.observedAt?new Date(r.observedAt).toLocaleDateString("ja-JP"):""}</div>${r.memo?`<div class="card-memo">${esc(r.memo.slice(0,110))}</div>`:""}${r.photos?.length?`<div class="thumbs">${r.photos.slice(0,4).map(p=>`<img src="${p.url}" alt="現場写真">`).join("")}</div>`:""}<div class="card-actions">${canEdit(r)?`<button class="small-btn" data-action="edit">編集</button>`:""}${isAdmin()?`<button class="small-btn danger" data-action="delete">削除</button>`:""}</div></article>`).join(""):`<div class="empty">共有記録はまだありません。</div>`;
  document.querySelectorAll(".record-card").forEach(el=>el.addEventListener("click",e=>{const r=records.find(x=>x.id===el.dataset.id);if(!r)return;if(e.target.dataset.action==="edit"){e.stopPropagation();editRecord(r.id)}else if(e.target.dataset.action==="delete"){e.stopPropagation();removeRecord(r.id)}else showDetails(r.id)}));
}
function resetForm(){$("recordForm").reset();$("recordId").value="";$("dialogTitle").textContent="現場情報を登録";selectedPoint=null;existingPhotoPaths=[];$("existingPhotos").innerHTML=""}
function openForm(){const point=selectedPoint?{lat:selectedPoint.lat,lng:selectedPoint.lng}:null;resetForm();if(point){selectedPoint=point;$("lat").value=point.lat.toFixed(6);$("lng").value=point.lng.toFixed(6)}$("observedAt").value=new Date().toISOString().slice(0,16);$("recordDialog").showModal()}
function showDetails(id){const r=currentRecords.find(x=>x.id===id);if(!r)return;if(r.latitude!=null&&r.longitude!=null){map.setView([r.latitude,r.longitude],16);markers.find(m=>m.getLatLng().lat===r.latitude&&m.getLatLng().lng===r.longitude)?.openPopup()}}
function editRecord(id){const r=currentRecords.find(x=>x.id===id);if(!r||!canEdit(r))return;resetForm();$("dialogTitle").textContent="現場情報を編集";$("recordId").value=r.id;$("title").value=r.title;$("category").value=r.category;$("area").value=r.area||"かつらぎ町全域";$("status").value=r.status;$("severity").value=r.severity;$("observedAt").value=r.observed_at?new Date(r.observed_at).toISOString().slice(0,16):"";$("lat").value=r.latitude??"";$("lng").value=r.longitude??"";$("memo").value=r.memo||"";existingPhotoPaths=[...(r.photos||[])];$("existingPhotos").innerHTML=r.photos?.map(p=>`<img src="${p.url}" alt="登録済み写真">`).join("")||"";$("recordDialog").showModal()}
async function uploadPhotos(recordId,files){
  const paths=[];for(const file of files){if(!file.type.startsWith("image/"))continue;if(file.size>8*1024*1024){toast("8MBを超える写真はスキップしました");continue}
    const safe=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");const path=`${session.user.id}/${recordId}/${crypto.randomUUID()}-${safe}`;
    const {error}=await sb.storage.from(BUCKET).upload(path,file,{contentType:file.type,upsert:false});if(error)throw error;paths.push({path,name:file.name});
  }return paths;
}
async function saveRecord(e){
  e.preventDefault();const id=$("recordId").value||crypto.randomUUID();const old=currentRecords.find(r=>r.id===id);
  const lat=$("lat").value.trim(),lng=$("lng").value.trim();
  const payload={title:$("title").value.trim(),category:$("category").value,area:$("area").value,status:$("status").value,severity:$("severity").value,observed_at:new Date($("observedAt").value||Date.now()).toISOString(),latitude:lat?Number(lat):null,longitude:lng?Number(lng):null,memo:$("memo").value,photos:existingPhotoPaths,updated_at:new Date().toISOString()};
  try{
    if(old){const {error}=await sb.from("field_records").update(payload).eq("id",id);if(error)throw error}
    else {payload.id=id;payload.created_by=session.user.id;const {error}=await sb.from("field_records").insert(payload);if(error)throw error}
    const files=[...$("photos").files];const added=await uploadPhotos(id,files);
    if(added.length){const {error}=await sb.from("field_records").update({photos:[...existingPhotoPaths,...added],updated_at:new Date().toISOString()}).eq("id",id);if(error)throw error}
    $("recordDialog").close();await refresh();toast("クラウドに保存しました");
  }catch(err){console.error(err);toast("保存できませんでした："+(err.message||"設定・権限を確認してください"))}
}
async function removeRecord(id){if(!isAdmin()||!confirm("この記録を削除しますか？"))return;const r=currentRecords.find(x=>x.id===id);try{const paths=(r?.photos||[]).map(p=>p.path);if(paths.length)await sb.storage.from(BUCKET).remove(paths);const {error}=await sb.from("field_records").delete().eq("id",id);if(error)throw error;await refresh();toast("記録を削除しました")}catch(e){toast("削除できません："+e.message)}}
async function refresh(){await loadRecords();await render()}
function locate(){if(!navigator.geolocation){toast("このブラウザではGPSを利用できません");return}navigator.geolocation.getCurrentPosition(p=>{const ll=[p.coords.latitude,p.coords.longitude];map.setView(ll,16);L.circleMarker(ll,{radius:8,color:"#245b45"}).addTo(map).bindPopup("現在地").openPopup();selectedPoint={lat:ll[0],lng:ll[1]};toast("現在地を取得しました")},()=>toast("位置情報を取得できません。ブラウザの権限を確認してください"),{enableHighAccuracy:true,timeout:12000})}
async function startApp(sess){
  session=sess;
  const {data,error}=await sb.from("user_profiles").select("*").eq("user_id",sess.user.id).maybeSingle();
  if(error)throw error;
  if(!data||!data.active){$("authPanel").hidden=false;$("appShell").hidden=true;authMsg("利用権限が設定されていません。管理者に連絡してください。");return}
  profile=data;$("authPanel").hidden=true;$("appShell").hidden=false;$("userLabel").textContent=`${sess.user.email} / ${roleLabel(profile.role)}`;
  if(!map)initMap();await refresh();
}
async function init(){
  if(!window.supabase?.createClient){authMsg("Supabaseライブラリを読み込めません。ネット接続をご確認ください。");return}
  if(!window.SUPABASE_URL||window.SUPABASE_URL.includes("YOUR_PROJECT")||!window.SUPABASE_ANON_KEY||window.SUPABASE_ANON_KEY.includes("YOUR_SUPABASE")){authMsg("Supabase接続設定が未入力です。supabase-config.js を設定してください。");return}
  sb=window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY);
  $("loginBtn").onclick=async()=>{authMsg("");const {error}=await sb.auth.signInWithPassword({email:$("authEmail").value.trim(),password:$("authPassword").value});if(error)authMsg(error.message)};
  $("signupBtn").onclick=async()=>{authMsg("");const {data,error}=await sb.auth.signUp({email:$("authEmail").value.trim(),password:$("authPassword").value});if(error)authMsg(error.message);else authMsg(data.session?"登録しました。":"登録メールを確認してからログインしてください。")};
  $("logoutBtn").onclick=()=>sb.auth.signOut();
  sb.auth.onAuthStateChange(async(_event,sess)=>{if(sess){try{await startApp(sess)}catch(e){console.error(e);authMsg("初期化エラー："+e.message)}}else{$("appShell").hidden=true;$("authPanel").hidden=false;session=null;profile=null}});
  const {data:{session:sess}}=await sb.auth.getSession();if(sess)await startApp(sess);
  $("newBtn").onclick=()=>{selectedPoint=null;openForm()};$("locateBtn").onclick=locate;
  $("gpsBtn").onclick=()=>{if(!navigator.geolocation)return toast("GPS非対応です");navigator.geolocation.getCurrentPosition(p=>{$("lat").value=p.coords.latitude.toFixed(6);$("lng").value=p.coords.longitude.toFixed(6)},()=>toast("GPSを取得できません"),{enableHighAccuracy:true,timeout:12000})};
  $("closeDialog").onclick=$("cancelBtn").onclick=()=>$("recordDialog").close();
  $("recordForm").addEventListener("submit",saveRecord);
  ["search","categoryFilter","statusFilter"].forEach(id=>$(id).addEventListener(id==="search"?"input":"change",render));
  $("exportBtn").onclick=async()=>{try{const {data,error}=await sb.from("field_records").select("*");if(error)throw error;const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="katsuragi-field-records.json";a.click();URL.revokeObjectURL(a.href)}catch(e){toast("書き出し失敗："+e.message)}};
  $("importFile").onchange=()=>toast("安全性確認のため、JSON一括取り込みは次段階で実装します。");
}
init().catch(e=>{console.error(e);authMsg(e.message)});
