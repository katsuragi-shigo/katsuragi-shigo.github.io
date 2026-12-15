const $=id=>document.getElementById(id);
const DB_NAME="katsuragi-field-map", STORE="records";
let db, map, markers=[], selectedPoint=null;
const colors={"地域の魅力":"#27965b","地域資源":"#3486c8","道路・危険箇所":"#e08a27","森林":"#d64c43"};
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2300)}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE,{keyPath:"id"});req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function allRecords(){return new Promise((resolve,reject)=>{const req=db.transaction(STORE).objectStore(STORE).getAll();req.onsuccess=()=>resolve(req.result.sort((a,b)=>b.updatedAt-a.updatedAt));req.onerror=()=>reject(req.error)})}
function saveRecord(record){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function deleteRecord(id){return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
function initMap(){
  map=L.map("map").setView([34.296,135.506],12);
  const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
  // Hosted over HTTPS, send a normal origin referrer with tile requests.
  const createTile=tiles.createTile;
  tiles.createTile=function(coords,done){
    const tile=createTile.call(this,coords,done);
    tile.referrerPolicy="strict-origin-when-cross-origin";
    return tile;
  };
  let tileErrorShown=false;
  tiles.on("tileerror",()=>{
    if(!tileErrorShown){
      tileErrorShown=true;
      toast("地図画像を読み込めません。HTTPSで公開しているか、ネットワークの制限をご確認ください。");
    }
  });
  tiles.addTo(map);
  map.on("click",e=>{selectedPoint=e.latlng;openForm()});
  setTimeout(()=>map.invalidateSize(),250);
}
function iconFor(cat){return L.divIcon({className:"",html:`<div style="width:22px;height:22px;background:${colors[cat]||"#777"};border:3px solid white;border-radius:50%;box-shadow:0 1px 5px #3338"></div>`,iconSize:[22,22],iconAnchor:[11,11]})}
async function render(){const records=await allRecords();markers.forEach(m=>map.removeLayer(m));markers=[];records.forEach(r=>{if(Number.isFinite(r.lat)&&Number.isFinite(r.lng)){const marker=L.marker([r.lat,r.lng],{icon:iconFor(r.category)}).addTo(map);marker.bindPopup(`<b>${esc(r.title)}</b><br>${esc(r.category)}<br>${esc(r.status)}`);marker.on("click",()=>showDetails(r.id));markers.push(marker)}});const cat=$("categoryFilter").value,status=$("statusFilter").value,q=$("search").value.toLowerCase();const visible=records.filter(r=>(!cat||r.category===cat)&&(!status||r.status===status)&&(!q||(r.title+" "+r.memo+" "+r.area).toLowerCase().includes(q)));$("totalCount").textContent=records.length;$("riskCount").textContent=records.filter(r=>["道路・危険箇所","森林"].includes(r.category)).length;$("openCount").textContent=records.filter(r=>r.status==="未対応").length;$("shownCount").textContent=visible.length+"件";$("recordList").innerHTML=visible.length?visible.map(r=>`<article class="record-card" data-id="${r.id}"><div class="card-top"><span class="card-title">${esc(r.title)}</span><span class="tag ${r.category}">${esc(r.category)}</span></div><div class="card-meta">${esc(r.area)} ・ ${esc(r.status)} ・ ${new Date(r.observedAt).toLocaleDateString("ja-JP")}</div>${r.memo?`<div class="card-memo">${esc(r.memo.slice(0,110))}</div>`:""}${r.photos?.length?`<div class="thumbs">${r.photos.slice(0,4).map(p=>`<img src="${p.data}" alt="現場写真">`).join("")}</div>`:""}<div class="card-actions"><button class="small-btn" data-action="edit">編集</button><button class="small-btn danger" data-action="delete">削除</button></div></article>`).join(""):`<div class="empty">該当する記録はありません。</div>`;document.querySelectorAll(".record-card").forEach(el=>{el.addEventListener("click",e=>{const id=el.dataset.id;if(e.target.dataset.action==="edit"){e.stopPropagation();editRecord(id)}else if(e.target.dataset.action==="delete"){e.stopPropagation();removeRecord(id)}else showDetails(id)})})}
function esc(s=""){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openForm(){resetForm();if(selectedPoint){$("lat").value=selectedPoint.lat.toFixed(6);$("lng").value=selectedPoint.lng.toFixed(6)}$("observedAt").value=new Date().toISOString().slice(0,16);$("recordDialog").showModal()}
function resetForm(){$("recordForm").reset();$("recordId").value="";$("dialogTitle").textContent="現場情報を登録";selectedPoint=null}
async function editRecord(id){const r=(await allRecords()).find(x=>x.id===id);if(!r)return;resetForm();$("dialogTitle").textContent="現場情報を編集";$("recordId").value=r.id;$("title").value=r.title;$("category").value=r.category;$("area").value=r.area;$("status").value=r.status;$("severity").value=r.severity;$("observedAt").value=r.observedAt;$("lat").value=r.lat??"";$("lng").value=r.lng??"";$("memo").value=r.memo||"";$("recordDialog").showModal()}
async function removeRecord(id){if(confirm("この記録を削除しますか？")){await deleteRecord(id);await render();toast("記録を削除しました")}}
async function showDetails(id){const r=(await allRecords()).find(x=>x.id===id);if(!r)return;if(Number.isFinite(r.lat)&&Number.isFinite(r.lng)){map.setView([r.lat,r.lng],16);markers.find(m=>m.getLatLng().lat===r.lat&&m.getLatLng().lng===r.lng)?.openPopup()} }
function locate(){if(!navigator.geolocation){toast("このブラウザではGPSを利用できません");return}navigator.geolocation.getCurrentPosition(p=>{const ll=[p.coords.latitude,p.coords.longitude];map.setView(ll,16);L.circleMarker(ll,{radius:8,color:"#245b45"}).addTo(map).bindPopup("現在地").openPopup();selectedPoint={lat:ll[0],lng:ll[1]};toast("現在地を取得しました")},e=>toast("位置情報を取得できません。ブラウザの権限を確認してください"),{enableHighAccuracy:true,timeout:12000})}
$("newBtn").onclick=()=>{selectedPoint=null;openForm()};$("locateBtn").onclick=locate;$("gpsBtn").onclick=()=>{if(!navigator.geolocation){toast("GPS非対応です");return}navigator.geolocation.getCurrentPosition(p=>{$("lat").value=p.coords.latitude.toFixed(6);$("lng").value=p.coords.longitude.toFixed(6)},()=>toast("GPSを取得できません。位置情報の権限を確認してください"),{enableHighAccuracy:true,timeout:12000})};
$("closeDialog").onclick=$("cancelBtn").onclick=()=> $("recordDialog").close();
["search","categoryFilter","statusFilter"].forEach(id=>$(id).addEventListener(id==="search"?"input":"change",render));
$("recordForm").addEventListener("submit",async e=>{e.preventDefault();const id=$("recordId").value||crypto.randomUUID();const existing=(await allRecords()).find(r=>r.id===id);const photos=[...(existing?.photos||[])];for(const file of $("photos").files){if(!file.type.startsWith("image/"))continue;if(file.size>8*1024*1024){toast("8MBを超える写真は登録できません");continue}const data=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file)});photos.push({name:file.name,data})}const lat=$("lat").value.trim(),lng=$("lng").value.trim();const record={id,title:$("title").value.trim(),category:$("category").value,area:$("area").value,status:$("status").value,severity:$("severity").value,observedAt:$("observedAt").value||new Date().toISOString(),lat:lat?Number(lat):null,lng:lng?Number(lng):null,memo:$("memo").value,photos,updatedAt:Date.now()};await saveRecord(record);$("recordDialog").close();await render();toast("記録を保存しました")});
$("exportBtn").onclick=async()=>{const data=await allRecords();const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="katsuragi-field-records.json";a.click();URL.revokeObjectURL(a.href);toast("データを書き出しました")};
$("importFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const arr=JSON.parse(await f.text());if(!Array.isArray(arr))throw Error();for(const r of arr)if(r.id&&r.title)await saveRecord(r);await render();toast("データを読み込みました")}catch{toast("JSONファイルを読み込めませんでした")}e.target.value=""};
(async()=>{try{db=await openDB();initMap();await render();if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});}catch(e){console.error(e);toast("初期化に失敗しました")}})();