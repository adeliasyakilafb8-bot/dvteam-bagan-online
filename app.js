// DVTEAM MLM Offline Ready (Admin+Member, Import OK, Bus/Bracket)
const STORE_KEY = "dvteam_mlm_members_ready_v1";
const SETTINGS_KEY = "dvteam_mlm_settings_ready_v1";
const AUDIT_KEY = "dvteam_mlm_audit_ready_v1";
const SESSION_KEY = "dvteam_mlm_session_ready_v1";

const ADMIN_USER = "Zhamus";
const ADMIN_PASS = "112233";

const $ = (id)=>document.getElementById(id);
function uid(){ return "m_" + Math.random().toString(16).slice(2) + Date.now().toString(16); }
function defaultPinFromCode(code){
  const digits = String(code||"").replace(/\D/g,"");
  if(digits.length>=4) return digits.slice(-4);
  return (String(code||"0000").padStart(4,"0")).slice(-4);
}

function getSession(){ try{return JSON.parse(localStorage.getItem(SESSION_KEY)||"null");}catch{return null;} }
function canAdmin(){ const s=getSession(); return !!(s && s.role==="admin" && s.ok===true); }

function loadSettings(){
  const def = { branchFactor:6, placementMode:"spillover_bfs", linkStyle:"bus", layoutDir:"LR", nodeW:220, nodeH:36, gapX:60, gapY:12 , memberViewMode:"full", themeNode:"#111827", themeText:"#ffffff", themeLink:"#F59E0B" };
  try{ return { ...def, ...(JSON.parse(localStorage.getItem(SETTINGS_KEY)||"null")||{}) }; }catch{ return def; }
}
function saveSettings(s){ localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); }
function loadMembers(){ try{ return JSON.parse(localStorage.getItem(STORE_KEY)||"[]"); }catch{ return []; } }
function saveMembers(m){ localStorage.setItem(STORE_KEY, JSON.stringify(m)); }
function loadAudit(){ try{return JSON.parse(localStorage.getItem(AUDIT_KEY)||"[]");}catch{return [];} }
function pushAudit(action, detail){
  const sess=getSession();
  const who = sess?.role==="admin" ? (ADMIN_USER) : (sess?.role||"system");
  const log = loadAudit();
  log.push({ at:new Date().toISOString(), who, action, detail });
  localStorage.setItem(AUDIT_KEY, JSON.stringify(log));
}


function byId(members){ return new Map(members.map(m=>[m.id,m])); }
function buildChildrenMap(members){
  const map = new Map();
  for(const m of members){
    if(!m.placementId) continue;
    if(!map.has(m.placementId)) map.set(m.placementId, []);
    map.get(m.placementId).push(m);
  }
  for(const [k, arr] of map.entries()) arr.sort((a,b)=>(a.positionIndex||0)-(b.positionIndex||0));
  return map;
}
function findRoot(members){ return members.find(m=>!m.placementId) || null; }
function getMember(members,id){ return members.find(m=>m.id===id) || null; }

function fmtLabel(m){
  const d = m.join ? new Date(m.join) : null;
  const dd = d ? String(d.getDate()).padStart(2,"0") : "";
  const mm = d ? String(d.getMonth()+1).padStart(2,"0") : "";
  const datePart = d ? `${dd}-${mm}` : "";
  const level = (m.level||"").trim();
  const prefix = level ? `${level} ` : "";
  const code = (m.code||"").trim();
  const name = (m.name||"").trim();
  return `${prefix}${code}/${name}${datePart?"/"+datePart:""}`;
}

function findPlacementBFS(members, sponsorId, B, excludeId=null){
  const childrenMap = buildChildrenMap(members.filter(x=>x.id!==excludeId));
  const q=[sponsorId]; const visited=new Set();
  while(q.length){
    const cur=q.shift();
    if(visited.has(cur)) continue;
    visited.add(cur);
    const kids = childrenMap.get(cur) || [];
    if(kids.length < B) return { placementId: cur, positionIndex: kids.length + 1 };
    for(const k of kids) q.push(k.id);
  }
  return null;
}

function collectDescendants(members, rootId){
  const childrenMap = buildChildrenMap(members);
  const out=[]; const stack=[rootId]; const seen=new Set([rootId]);
  while(stack.length){
    const cur=stack.pop();
    const kids=childrenMap.get(cur)||[];
    for(const k of kids){
      if(seen.has(k.id)) continue;
      seen.add(k.id);
      out.push(k.id);
      stack.push(k.id);
    }
  }
  return out;
}

function togglePlacementRow(){ $("placementRow").style.display = ($("placementMode").value==="manual") ? "flex" : "none"; }

function applySettingsToUI(s){
  $("branchFactor").value = String(s.branchFactor);
  $("placementMode").value = s.placementMode;
  $("linkStyle").value = s.linkStyle || "bus";
  $("layoutDir").value = s.layoutDir;
  if($("memberViewMode")) $("memberViewMode").value = s.memberViewMode || "full";
  if($("themeNode")) $("themeNode").value = s.themeNode || "#111827";
  if($("themeText")) $("themeText").value = s.themeText || "#ffffff";
  if($("themeLink")) $("themeLink").value = s.themeLink || "#F59E0B";
  $("nodeW").value = s.nodeW;
  $("nodeH").value = s.nodeH;
  $("gapX").value = s.gapX;
  $("gapY").value = s.gapY;
  togglePlacementRow();
}
function readSettingsFromUI(){
  return {
    branchFactor: parseInt($("branchFactor").value,10),
    placementMode: $("placementMode").value,
    linkStyle: $("linkStyle").value,
    memberViewMode: $("memberViewMode") ? $("memberViewMode").value : "full",
    themeNode: $("themeNode") ? $("themeNode").value : "#111827",
    themeText: $("themeText") ? $("themeText").value : "#ffffff",
    themeLink: $("themeLink") ? $("themeLink").value : "#F59E0B",
    layoutDir: $("layoutDir").value,
    nodeW: parseInt($("nodeW").value,10),
    nodeH: parseInt($("nodeH").value,10),
    gapX: parseInt($("gapX").value,10),
    gapY: parseInt($("gapY").value,10),
  };
}

function memberLabel(m){ return `${m.code} - ${m.name}`.trim(); }
function setInputFromId(inputEl, members, id){ const m=members.find(x=>x.id===id); inputEl.value = m?memberLabel(m):""; }
function idFromInputVal(val, members){
  const v=String(val||"").toLowerCase().trim(); if(!v) return "";
  let m=members.find(x=>String(x.code||"").toLowerCase().trim()===v); if(m) return m.id;
  m=members.find(x=>memberLabel(x).toLowerCase()===v); if(m) return m.id;
  m=members.find(x=>memberLabel(x).toLowerCase().includes(v)||String(x.code||"").toLowerCase().includes(v)||String(x.name||"").toLowerCase().includes(v));
  return m?m.id:"";
}

function fillSelect(selectEl, members, allowNone=true){
  selectEl.innerHTML="";
  if(allowNone){
    const o=document.createElement("option");
    o.value=""; o.textContent="(tanpa sponsor / root)";
    selectEl.appendChild(o);
  }
  for(const m of members){
    const o=document.createElement("option");
    o.value=m.id; o.textContent=`${m.code} - ${m.name}`;
    selectEl.appendChild(o);
  }
}
function refreshSelects(members){
  fillSelect($("mSponsor"), members, true);
  fillSelect($("mPlacement"), members, false);
  fillSelect($("eSponsor"), members, true);
  fillSelect($("ePlacement"), members, false);
  const dl=$("dlMembers");
  if(dl){ dl.innerHTML=""; members.slice().sort((a,b)=>String(a.code||"").localeCompare(String(b.code||""))).forEach(m=>{ const o=document.createElement("option"); o.value=memberLabel(m); dl.appendChild(o); }); }
  const lf=$("levelFilter");
  if(lf){ const levels=Array.from(new Set(members.map(m=>(m.level||"").trim()).filter(Boolean))).sort(); const cur=lf.value||""; lf.innerHTML = '<option value="">Semua</option>' + levels.map(l=>`<option value="${esc(l)}">${esc(l)}</option>`).join(""); lf.value=cur; }
}


function esc(s){ return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

function renderTable(members){
  const q = ($("tableFilter").value||"").trim().toLowerCase();
  const lvl = ($("levelFilter") ? $("levelFilter").value : "").trim().toLowerCase();
  const tbody=$("memberTbody"); tbody.innerHTML="";
  const idMap=byId(members);
  const filtered = members
    .filter(m=>!q || (m.code||"").toLowerCase().includes(q) || (m.name||"").toLowerCase().includes(q))
    .sort((a,b)=>String(a.code||"").localeCompare(String(b.code||"")));
  for(const m of filtered){
    const sponsor = m.sponsorId ? (idMap.get(m.sponsorId)?.code || "-") : "-";
    const tr=document.createElement("tr");
    tr.innerHTML = `
      <td>${esc(m.code||"")}</td>
      <td>${esc(m.name||"")}</td>
      <td>${esc(m.level||"")}</td>
      <td>${esc(sponsor)}</td>
      <td>
        <div class="actions">
          <button class="pill" data-act="focus" data-id="${m.id}">Lihat</button>
          <button class="pill" data-act="edit" data-id="${m.id}">Edit</button>
          <button class="pill danger" data-act="del" data-id="${m.id}">Hapus</button>
        </div>
      </td>`;
    tbody.appendChild(tr);
  }
  tbody.querySelectorAll("button").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const act=btn.getAttribute("data-act");
      const id=btn.getAttribute("data-id");
      if(act==="focus") renderTree(loadMembers(), id);
      if(act==="edit") openEdit(id);
      if(act==="del") openDelete(id);
    });
  });
}

function renderSearch(members){
  const q=($("searchBox").value||"").trim().toLowerCase();
  const box=$("searchResults"); box.innerHTML="";
  if(!q) return;
  const hits = members.filter(m=>(m.code||"").toLowerCase().includes(q) || (m.name||"").toLowerCase().includes(q)).slice(0,12);
  for(const m of hits){
    const div=document.createElement("div");
    div.className="item";
    div.textContent = `${m.code} - ${m.name} ${m.level?("("+m.level+")"):""}`;
    div.onclick=()=>renderTree(members, m.id);
    box.appendChild(div);
  }
}

let zoomBehavior=null;
let gMain=null;
let currentRootId=null;
let topRootId=null;

function buildHierarchy(members, rootId){
  const idm=byId(members);
  const childrenMap=buildChildrenMap(members);
  const root = idm.get(rootId);
  if(!root) return null;
  function rec(node){
    const kids=childrenMap.get(node.id)||[];
    return { id: node.id, data: node, children: kids.map(rec) };
  }
  return rec(root);
}

function renderTree(members, focusId=null){
  const s=readSettingsFromUI();
  saveSettings(s);

  const svg=d3.select("#svg");
  svg.selectAll("*").remove();
  const fullRoot=findRoot(members);
  topRootId = fullRoot ? fullRoot.id : null;

  const rootMember = focusId ? getMember(members, focusId) : fullRoot;
  if(!rootMember){
    svg.append("text").attr("x",20).attr("y",40).attr("fill","rgba(15,23,42,0.65)")
      .text("Belum ada data. Tambah 1 member ROOT dulu (tanpa sponsor).");
    return;
  }
  currentRootId = rootMember.id;

  const hierarchyData=buildHierarchy(members, rootMember.id);
  const root=d3.hierarchy(hierarchyData);

  const nodeW=s.nodeW, nodeH=s.nodeH, gapX=s.gapX, gapY=s.gapY;
  const tree=d3.tree()
    .nodeSize(s.layoutDir==="LR" ? [nodeH+gapY, nodeW+gapX] : [nodeW+gapX, nodeH+gapY])
    .separation((a,b)=>(a.parent===b.parent)?0.85:1.05);

  tree(root);
  root.each(d=>{ d.x=Math.round(d.x); d.y=Math.round(d.y); });

  gMain=svg.append("g").attr("class","main");

  // ---- Link drawing ----
  const style = s.linkStyle || "bus";
  const linkColor = s.themeLink || "#F59E0B";
  const nodeColor = s.themeNode || "#111827";
  const textColor = s.themeText || "#ffffff";
  function curveLR(d){
    const sy=d.source.y + (nodeW/2);
    const sx=d.source.x;
    const ty=d.target.y - (nodeW/2);
    const tx=d.target.x;
    const mid = sy + (ty - sy) * 0.5;
    return `M${sy},${sx} C${mid},${sx} ${mid},${tx} ${ty},${tx}`;
  }
  function curveTB(d){
    const sx=d.source.x;
    const sy=d.source.y + (nodeH/2);
    const tx=d.target.x;
    const ty=d.target.y - (nodeH/2);
    const mid = sy + (ty - sy) * 0.5;
    return `M${sx},${sy} C${sx},${mid} ${tx},${mid} ${tx},${ty}`;
  }
  function drawBusTB(rootD3){
    const stroke=linkColor; const sw=2; const busOffset=24;
    const linksG=gMain.append("g").attr("fill","none").attr("stroke",stroke).attr("stroke-width",sw)
      .attr("stroke-linecap","round").attr("stroke-linejoin","round");
    const paths=[];
    rootD3.descendants().forEach(parent=>{
      if(!parent.children || parent.children.length===0) return;
      const px=parent.x; const py=parent.y + (nodeH/2);
      const busY=py + busOffset;
      const kids=parent.children;
      const kidXs=kids.map(k=>k.x);
      const minX=Math.min(...kidXs), maxX=Math.max(...kidXs);
      paths.push(`M${px},${py} L${px},${busY}`);
      paths.push(`M${minX},${busY} L${maxX},${busY}`);
      kids.forEach(ch=>{ const cx=ch.x; const cy=ch.y - (nodeH/2); paths.push(`M${cx},${busY} L${cx},${cy}`); });
    });
    linksG.selectAll("path").data(paths).join("path").attr("d",d=>d);
  }

function drawBusLR(rootD3){
    const stroke=linkColor;
    const sw=2;
    const busOffset=26;
    const linksG=gMain.append("g")
      .attr("fill","none").attr("stroke",stroke).attr("stroke-width",sw)
      .attr("stroke-linecap","round").attr("stroke-linejoin","round");
    const paths=[];
    rootD3.descendants().forEach(parent=>{
      if(!parent.children || parent.children.length===0) return;
      const px=parent.x;
      const py=parent.y + (nodeW/2);
      const busX=py + busOffset;
      const kids=parent.children;
      const kidXs=kids.map(ch=>ch.x);
      const minX=Math.min(...kidXs);
      const maxX=Math.max(...kidXs);
      paths.push(`M${py},${px} L${busX},${px}`);
      paths.push(`M${busX},${minX} L${busX},${maxX}`);
      kids.forEach(ch=>{
        const cx=ch.x;
        const cy=ch.y - (nodeW/2);
        paths.push(`M${busX},${cx} L${cy},${cx}`);
      });
    });
    linksG.selectAll("path").data(paths).join("path").attr("d",d=>d);
  }
  function drawCurveLinks(rootD3){
    gMain.append("g")
      .attr("fill","none")
      .attr("stroke",linkColor)
      .attr("stroke-width",2)
      .attr("stroke-linecap","round")
      .attr("stroke-linejoin","round")
      .selectAll("path")
      .data(rootD3.links())
      .join("path")
      .attr("d",d=> s.layoutDir==="LR" ? curveLR(d) : curveTB(d));
  }
  if(style==="bus" && s.layoutDir==="LR"){ drawBusLR(root); }
  else if(style==="bus" && s.layoutDir==="TB"){ drawBusTB(root); }
  else { drawCurveLinks(root); }

  const node = gMain.append("g")
    .selectAll("g")
    .data(root.descendants())
    .join("g")
    .attr("transform", d=> s.layoutDir==="LR" ? `translate(${d.y},${d.x})` : `translate(${d.x},${d.y})`)
    .style("cursor","pointer")
    .on("click", (_,d)=>{
      const sess=getSession();
      if(sess && sess.role==="member"){
        const settings = loadSettings();
        if((settings.memberViewMode||"full")==="self") return;
      }
      renderTree(loadMembers(), d.data.id);
    });

  node.append("rect")
    .attr("x",-nodeW/2).attr("y",-nodeH/2)
    .attr("width",nodeW).attr("height",nodeH)
    .attr("rx",12).attr("ry",12)
    .attr("fill",nodeColor)
    .attr("stroke","rgba(255,255,255,0.12)").attr("stroke-width",1);

  node.append("text")
    .attr("text-anchor","middle")
    .attr("dominant-baseline","middle")
    .attr("fill",textColor)
    .attr("font-size", d=>{ const t=fmtLabel(d.data.data); if(t.length<=22) return 12; if(t.length<=30) return 11; if(t.length<=40) return 10; return 9; })
    .text(d=>fmtLabel(d.data.data));

  zoomBehavior=d3.zoom().scaleExtent([0.25,2.8]).on("zoom",(event)=>gMain.attr("transform", event.transform));
  svg.call(zoomBehavior);

  svg.on("dblclick", ()=>{ const ms=loadMembers(); if(topRootId) renderTree(ms, topRootId); });

  fitToView();
}

function fitToView(){
  if(!gMain || !zoomBehavior) return;
  const svg=d3.select("#svg");
  const w=svg.node().clientWidth;
  const h=svg.node().clientHeight;
  const bbox=gMain.node().getBBox();
  const margin=40;
  const scale=Math.min((w-margin)/bbox.width, (h-margin)/bbox.height);
  const s=Math.max(0.25, Math.min(2.3, scale));
  const tx=(w - bbox.width*s)/2 - bbox.x*s;
  const ty=(h - bbox.height*s)/2 - bbox.y*s;
  svg.transition().duration(250).call(zoomBehavior.transform, d3.zoomIdentity.translate(tx,ty).scale(s));
}

async function exportPNG(){
  const area=$("baganArea");
  const canvas=await html2canvas(area, {backgroundColor:"#ffffff", scale:2});
  const a=document.createElement("a");
  a.download=`dvteam-bagan-${new Date().toISOString().slice(0,10)}.png`;
  a.href=canvas.toDataURL("image/png");
  a.click();
}
async function exportPDF(){
  const area=$("baganArea");
  const canvas=await html2canvas(area, {backgroundColor:"#ffffff", scale:2});
  const imgData=canvas.toDataURL("image/png");
  const { jsPDF } = window.jspdf;
  const size = $("pdfSize") ? $("pdfSize").value : "a4";
  const pdf=new jsPDF({orientation:"landscape", unit:"pt", format:size});
  const pageW=pdf.internal.pageSize.getWidth();
  const pageH=pdf.internal.pageSize.getHeight();
  const ratio=Math.min(pageW/canvas.width, pageH/canvas.height);
  const w=canvas.width*ratio, h=canvas.height*ratio;
  pdf.setFontSize(12);
  pdf.text("DVTEAM HERI JUHAERI - Bagan Jaringan", 32, 28);
  pdf.addImage(imgData,"PNG",(pageW-w)/2,40+(pageH-40-h)/2,w,h,undefined,"FAST");
  pdf.save(`dvteam-bagan-${new Date().toISOString().slice(0,10)}.pdf`);
}
function printNow(){ window.print(); }

function updateLoginRoleUI(){
  const role=$("loginRole").value;
  $("adminLoginFields").style.display = role==="admin" ? "block" : "none";
  $("memberLoginFields").style.display = role==="member" ? "block" : "none";
  $("loginErr").textContent="";
}

function showLogin(){
  document.body.classList.remove("role-admin","role-member");
  document.body.classList.add("role-unknown");
  $("loginOverlay").style.display="flex";
  $("loginUser").value=""; $("loginPass").value="";
  $("loginMemberCode").value=""; $("loginMemberPin").value="";
  $("loginErr").textContent="";
  updateLoginRoleUI();
}
function hideLogin(){ $("loginOverlay").style.display="none"; }
function doLogin(){
  const role=$("loginRole").value;

  if(role==="admin"){
    const u=$("loginUser").value.trim();
    const p=$("loginPass").value;
    if(u===ADMIN_USER && p===ADMIN_PASS){
      localStorage.setItem(SESSION_KEY, JSON.stringify({role:"admin", ok:true, at:new Date().toISOString()}));
      document.body.classList.remove("role-unknown","role-member");
      document.body.classList.add("role-admin");
      hideLogin();
    }else{
      $("loginErr").textContent="Username atau password salah.";
    }
    return;
  }

  const code=($("loginMemberCode").value||"").trim();
  const pin=($("loginMemberPin").value||"").trim();
  const members=loadMembers();
  const member = members.find(m=>String(m.code||"").trim()===code);
  if(!member){ $("loginErr").textContent="Kode member tidak ditemukan."; return; }
  const expected = (member.pin && String(member.pin).trim()) ? String(member.pin).trim() : defaultPinFromCode(member.code);
  if(pin!==expected){ $("loginErr").textContent="PIN salah."; return; }

  localStorage.setItem(SESSION_KEY, JSON.stringify({role:"member", ok:true, memberId:member.id, at:new Date().toISOString()}));
  document.body.classList.remove("role-unknown","role-admin");
  document.body.classList.add("role-member");
  hideLogin();

  const settings = loadSettings();
  if((settings.memberViewMode||"full")==="self"){
    renderTree(members, member.id);
  }else{
    const r=findRoot(members);
    if(r) renderTree(members, r.id);
  }
}

function logout(){ localStorage.removeItem(SESSION_KEY); showLogin(); }

function handleCreate(e){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  e.preventDefault();
  const members=loadMembers();
  const s=readSettingsFromUI(); saveSettings(s);

  const code=$("mCode").value.trim();
  const name=$("mName").value.trim();
  const join=$("mJoin").value||"";
  const level=$("mLevel").value.trim();
  const pinInput=$("mPin").value.trim();
  const sponsorId = $("mSponsorInput") ? idFromInputVal($("mSponsorInput").value, members) : ($("mSponsor").value || "");

  if(!code || !name){ alert("Kode dan nama wajib."); return; }
  if(members.some(x=>String(x.code||"").trim()===code)){ alert("Kode/ID sudah ada."); return; }

  let placementId=null, positionIndex=null;
  if(!sponsorId){
    placementId=null; positionIndex=null;
  }else{
    if(s.placementMode==="manual"){
      placementId = $("mPlacementInput") ? (idFromInputVal($("mPlacementInput").value, members) || sponsorId) : ($("mPlacement").value || sponsorId);
      const placementKids = members.filter(x=>x.placementId===placementId);
      if(placementKids.length >= s.branchFactor){ alert("Placement penuh."); return; }
      positionIndex = placementKids.length + 1;
    }else{
      const res=findPlacementBFS(members, sponsorId, s.branchFactor);
      if(!res){ alert("Tidak ditemukan slot kosong."); return; }
      placementId=res.placementId; positionIndex=res.positionIndex;
    }
  }

  members.push({ id: uid(), code, name, join, level, pin:(pinInput||defaultPinFromCode(code)),
    sponsorId: sponsorId||null, placementId, positionIndex, createdAt:new Date().toISOString() });
  saveMembers(members);
  pushAudit("CREATE_MEMBER", {code,name,sponsorId});

  $("mCode").value=""; $("mName").value=""; $("mJoin").value=""; $("mLevel").value=""; $("mPin").value="";
  refreshSelects(members); renderTable(members); renderTree(members);
}

let editingId=null;
function openEdit(id){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const members=loadMembers();
  const m=getMember(members,id);
  if(!m){ alert("Member tidak ditemukan."); return; }
  editingId=id;
  refreshSelects(members);
  $("eCode").value=m.code||"";
  $("eName").value=m.name||"";
  $("eJoin").value=m.join||"";
  $("eLevel").value=m.level||"";
  $("ePin").value = (m.pin ? String(m.pin) : defaultPinFromCode(m.code));
  $("eSponsor").value=m.sponsorId||"";
  $("ePlacement").value=m.placementId || (m.sponsorId||"");
  if($("eSponsorInput")) setInputFromId($("eSponsorInput"), members, m.sponsorId||"");
  if($("ePlacementInput")) setInputFromId($("ePlacementInput"), members, m.placementId || (m.sponsorId||""));
  $("ePolicy").value="keep";
  $("editSub").textContent=`Sedang edit: ${m.code} - ${m.name}`;
  $("editOverlay").style.display="flex";
}
function closeEdit(){ editingId=null; $("editOverlay").style.display="none"; }
function saveEdit(){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const members=loadMembers();
  const s=readSettingsFromUI(); saveSettings(s);
  const idx=members.findIndex(x=>x.id===editingId);
  if(idx===-1){ alert("Data tidak ditemukan."); closeEdit(); return; }
  const old=members[idx];

  const code=$("eCode").value.trim();
  const name=$("eName").value.trim();
  const join=$("eJoin").value||"";
  const level=$("eLevel").value.trim();
  const pin=$("ePin").value.trim();
  const sponsorId = $("eSponsorInput") ? idFromInputVal($("eSponsorInput").value, members) : ($("eSponsor").value || "");
  const policy=$("ePolicy").value;

  if(!code || !name){ alert("Kode dan nama wajib."); return; }
  const dup=members.find(x=>String(x.code||"").trim()===code && x.id!==editingId);
  if(dup){ alert("Kode sudah dipakai member lain."); return; }

  let placementId=old.placementId, positionIndex=old.positionIndex;
  if(!sponsorId){
    placementId=null; positionIndex=null;
  }else if(policy==="recalc"){
    if(s.placementMode==="manual"){
      placementId = $("ePlacementInput") ? (idFromInputVal($("ePlacementInput").value, members) || sponsorId) : ($("ePlacement").value || sponsorId);
      const placementKids = members.filter(x=>x.placementId===placementId && x.id!==editingId);
      if(placementKids.length >= s.branchFactor){ alert("Placement penuh."); return; }
      positionIndex = placementKids.length + 1;
    }else{
      const res=findPlacementBFS(members, sponsorId, s.branchFactor, editingId);
      if(!res){ alert("Tidak ditemukan slot kosong."); return; }
      placementId=res.placementId; positionIndex=res.positionIndex;
    }
  }

  members[idx] = { ...old, code, name, join, level, pin:(pin||defaultPinFromCode(code)),
    sponsorId: sponsorId||null, placementId, positionIndex, updatedAt:new Date().toISOString() };
  saveMembers(members);
  pushAudit("EDIT_MEMBER", {id:editingId, code, name});
  refreshSelects(members); renderTable(members); renderTree(members);
  closeEdit();
}

let deletingId=null;
function openDelete(id){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const members=loadMembers();
  const m=getMember(members,id);
  if(!m){ alert("Member tidak ditemukan."); return; }
  deletingId=id;
  $("delSub").textContent=`Akan hapus: ${m.code} - ${m.name}`;
  $("delMode").value="block";
  $("delConfirm").value="";
  $("delOverlay").style.display="flex";
}
function closeDelete(){ deletingId=null; $("delOverlay").style.display="none"; }
function doDelete(){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const members=loadMembers();
  const m=getMember(members,deletingId);
  if(!m){ alert("Member tidak ditemukan."); closeDelete(); return; }
  if(($("delConfirm").value||"").trim().toUpperCase()!=="HAPUS"){ alert('Ketik "HAPUS" untuk konfirmasi.'); return; }
  const mode=$("delMode").value;
  const childrenMap=buildChildrenMap(members);
  const kids=childrenMap.get(m.id)||[];
  if(mode==="block" && kids.length>0){ alert("Tidak bisa hapus karena punya downline."); return; }

  const removeIds=new Set([m.id]);
  if(mode==="cascade"){ for(const id of collectDescendants(members,m.id)) removeIds.add(id); }
  const remaining=members.filter(x=>!removeIds.has(x.id));
  saveMembers(remaining);
  pushAudit("DELETE_MEMBER", {id:deletingId, mode});
  refreshSelects(remaining); renderTable(remaining); renderTree(remaining);
  closeDelete();
}

function exportJSON(){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const data={ exportedAt:new Date().toISOString(), settings: readSettingsFromUI(), members: loadMembers() };
  const blob=new Blob([JSON.stringify(data,null,2)], {type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=`dvteam-data-${new Date().toISOString().slice(0,10)}.json`;
  a.click(); URL.revokeObjectURL(url);
}
function importJSON(file){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  file.text().then(text=>{
    try{
      const data=JSON.parse(text);
      if(!Array.isArray(data.members)) throw new Error("Format JSON tidak sesuai.");
      saveMembers(data.members);
      if(data.settings) saveSettings({ ...loadSettings(), ...data.settings });
      pushAudit("IMPORT_JSON", {count:data.members.length});
      alert("Import JSON berhasil. Halaman akan reload.");
      window.location.reload();
    }catch(err){ alert("Gagal import JSON: " + (err?.message||err)); }
  });
}

// CSV simple (export/import sponsor_code)
function csvEscape(v){ const s=String(v??""); return /[,"\n]/.test(s) ? '"'+s.replace(/"/g,'""')+'"' : s; }
function exportXLSX(){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const members=loadMembers(); const idm=byId(members);
  const rows = members.map(m=>({
    code:m.code||"", name:m.name||"", join:m.join||"", level:m.level||"", pin:m.pin||"",
    sponsor_code: m.sponsorId ? (idm.get(m.sponsorId)?.code||"") : "",
    placement_code: m.placementId ? (idm.get(m.placementId)?.code||"") : "",
    position: m.positionIndex||""
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Members");
  XLSX.writeFile(wb, `dvteam-data-${new Date().toISOString().slice(0,10)}.xlsx`);
}

function exportCSV(){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const members=loadMembers(); const idm=byId(members);
  const lines=[]; lines.push(["code","name","join","level","pin","sponsor_code"].join(","));
  for(const m of members){
    const sponsor_code = m.sponsorId ? (idm.get(m.sponsorId)?.code || "") : "";
    lines.push([m.code||"",m.name||"",m.join||"",m.level||"",m.pin||"",sponsor_code].map(csvEscape).join(","));
  }
  const blob=new Blob([lines.join("\n")], {type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");
  a.href=url; a.download=`dvteam-data-${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); URL.revokeObjectURL(url);
}
function parseCSV(text){
  const rows=[]; let i=0, cur="", inQ=false, row=[];
  while(i<text.length){
    const ch=text[i];
    if(inQ){
      if(ch==='"'){
        if(text[i+1]==='"'){ cur+='"'; i+=2; continue; }
        inQ=false; i++; continue;
      }
      cur+=ch; i++; continue;
    }else{
      if(ch==='"'){ inQ=true; i++; continue; }
      if(ch===','){ row.push(cur); cur=""; i++; continue; }
      if(ch==='\r'){ i++; continue; }
      if(ch==='\n'){ row.push(cur); rows.push(row); row=[]; cur=""; i++; continue; }
      cur+=ch; i++;
    }
  }
  row.push(cur); rows.push(row);
  return rows.filter(r=>r.some(x=>String(x).trim()!==""));
}
function resetPinFlow(){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  const code = prompt("Masukkan KODE/ID member yang mau di-reset PIN:");
  if(!code) return;
  const members=loadMembers();
  const m=members.find(x=>String(x.code||"").trim()===String(code).trim());
  if(!m){ alert("Kode tidak ditemukan."); return; }
  m.pin = defaultPinFromCode(m.code);
  m.updatedAt = new Date().toISOString();
  saveMembers(members);
  pushAudit("RESET_PIN", {code:m.code});
  alert("PIN direset menjadi: "+m.pin);
}

function importCSV(file){
  if(!canAdmin()){ alert("Akses ditolak. Login Admin."); return; }
  file.text().then(text=>{
    try{
      const rows=parseCSV(text);
      const header=rows.shift().map(h=>h.trim().toLowerCase());
      const idx=(n)=>header.indexOf(n);
      if(idx("code")<0 || idx("name")<0) throw new Error("CSV harus punya kolom: code,name");

      const existing=loadMembers();
      const byCode=new Map(existing.map(m=>[String(m.code).trim(), m]));
      const temp=[...existing];

      function ensureMember(code,name){
        const c=String(code).trim();
        if(!c) throw new Error("Ada baris code kosong.");
        if(byCode.has(c)) return byCode.get(c);
        const m={ id: uid(), code:c, name:String(name||"").trim(), join:"", level:"", pin:defaultPinFromCode(c),
          sponsorId:null, placementId:null, positionIndex:null, createdAt:new Date().toISOString() };
        temp.push(m); byCode.set(c,m); return m;
      }

      for(const r of rows){
        const code=r[idx("code")]??""; const name=r[idx("name")]??"";
        const join= idx("join")>=0 ? (r[idx("join")]??"") : "";
        const level= idx("level")>=0 ? (r[idx("level")]??"") : "";
        const pin= idx("pin")>=0 ? (r[idx("pin")]??"") : "";
        const m=ensureMember(code,name);
        m.name=String(name||"").trim() || m.name;
        m.join=String(join||"").trim();
        m.level=String(level||"").trim();
        if(String(pin||"").trim()) m.pin=String(pin).trim();
      }

      const B=loadSettings().branchFactor;
      for(const m of temp){ m.placementId=null; m.positionIndex=null; }

      for(const r of rows){
        const code=String(r[idx("code")]??"").trim();
        const sponsor_code= idx("sponsor_code")>=0 ? String(r[idx("sponsor_code")]??"").trim() : "";
        const m=byCode.get(code); if(!m) continue;
        m.sponsorId = sponsor_code ? (byCode.get(sponsor_code)?.id || null) : null;
      }

      const root=temp.find(m=>!m.sponsorId);
      if(!root) throw new Error("Tidak ditemukan ROOT (baris tanpa sponsor_code).");
      root.placementId=null; root.positionIndex=null;

      for(const r of rows){
        const code=String(r[idx("code")]??"").trim();
        const m=byCode.get(code);
        if(!m || m.id===root.id) continue;
        const sponsorId=m.sponsorId || root.id;
        const res=findPlacementBFS(temp, sponsorId, B, null);
        m.placementId=res.placementId; m.positionIndex=res.positionIndex;
      }

      saveMembers(temp);
      alert("Import CSV berhasil. Halaman akan reload.");
      window.location.reload();
    }catch(err){ alert("Gagal import CSV: " + (err?.message||err)); }
  });
}

async function init(){
  // Mode publik: hanya lihat bagan (read-only)
  document.body.classList.remove("role-admin","role-unknown");
  document.body.classList.add("role-member");
  if($("loginOverlay")) $("loginOverlay").style.display="none";
  if($("btnLogout")) $("btnLogout").style.display="none";

  // Ambil data awal dari data.json (sekali saja) jika localStorage masih kosong
  await initFromOnlineJSONOnce();

  const settings=loadSettings();
  applySettingsToUI(settings);

  let members=loadMembers();
  refreshSelects(members);
  renderTable(members);

  const r=findRoot(members);
  if(r) renderTree(members, r.id);
  else renderTree(members);

  // Listener (boleh tetap ada; panel admin disembunyikan oleh CSS role-member)
  if($("placementMode")) $("placementMode").addEventListener("change", ()=>{ togglePlacementRow(); renderTree(loadMembers(), currentRootId); });
  if($("branchFactor")) $("branchFactor").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));
  if($("linkStyle")) $("linkStyle").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));
  if($("layoutDir")) $("layoutDir").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));

  if($("nodeW")) $("nodeW").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));
  if($("nodeH")) $("nodeH").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));
  if($("gapX")) $("gapX").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));
  if($("gapY")) $("gapY").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));

  if($("nodeColor")) $("nodeColor").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));
  if($("textColor")) $("textColor").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));
  if($("linkColor")) $("linkColor").addEventListener("change", ()=> renderTree(loadMembers(), currentRootId));

  if($("memberViewMode")) $("memberViewMode").addEventListener("change", ()=>{ const s=readSettingsFromUI(); saveSettings(s); renderTree(loadMembers(), currentRootId); });
  if($("btnReset")) $("btnReset").addEventListener("click", resetData);
  if($("btnRebuild")) $("btnRebuild").addEventListener("click", rebuildTree);

  if($("formCreate")) $("formCreate").addEventListener("submit", handleCreate);
  if($("btnToRoot")) $("btnToRoot").addEventListener("click", ()=>{ const m=loadMembers(); const rr=findRoot(m); if(rr) renderTree(m, rr.id); });

  if($("btnFit")) $("btnFit").addEventListener("click", fitToView);
  if($("btnExportPNG")) $("btnExportPNG").addEventListener("click", exportPNG);
  if($("btnExportPDF")) $("btnExportPDF").addEventListener("click", exportPDF);
  if($("btnExportXLSX")) $("btnExportXLSX").addEventListener("click", exportXLSX);
  if($("btnResetPIN")) $("btnResetPIN").addEventListener("click", resetPinFlow);

  if($("btnExportJSON")) $("btnExportJSON").addEventListener("click", exportJSON);
  if($("fileImport")) $("fileImport").addEventListener("change", (e)=>{ const f=e.target.files?.[0]; if(f) importJSON(f); });

  if($("btnExportCSV")) $("btnExportCSV").addEventListener("click", exportCSV);
  if($("fileImportCSV")) $("fileImportCSV").addEventListener("change", (e)=>{ const f=e.target.files?.[0]; if(f) importCSV(f); });

  if($("searchBox")) $("searchBox").addEventListener("input", ()=> renderSearch(loadMembers()));
  if($("tableFilter")) $("tableFilter").addEventListener("input", ()=> renderTable(loadMembers()));
  if($("levelFilter")) $("levelFilter").addEventListener("change", ()=> renderTable(loadMembers()));

  if($("btnEditCancel")) $("btnEditCancel").addEventListener("click", closeEdit);
  if($("btnEditSave")) $("btnEditSave").addEventListener("click", saveEdit);

  if($("btnDelCancel")) $("btnDelCancel").addEventListener("click", closeDelete);
  if($("btnDelDo")) $("btnDelDo").addEventListener("click", doDelete);

  ["editOverlay","delOverlay"].forEach(id=>{
    if($(id)) $(id).addEventListener("click",(e)=>{ if(e.target.id===id) $(id).style.display="none"; });
  });
}
document.addEventListener("DOMContentLoaded", init);
async function initFromOnlineJSONOnce(){
  // Jika sudah ada data di localStorage, jangan timpa
  const hasMembers = (localStorage.getItem(STORE_KEY) || "").length > 2;
  const hasSettings = (localStorage.getItem(SETTINGS_KEY) || "").length > 2;
  if (hasMembers && hasSettings) return;

  try{
    const res = await fetch("data.json", { cache: "no-store" });
    if(!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.members)) {
      localStorage.setItem(STORE_KEY, JSON.stringify(data.members));
    }
    if (data.settings) {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(data.settings));
    }
  }catch(e){
    // Abaikan jika offline / gagal fetch
  }
}


