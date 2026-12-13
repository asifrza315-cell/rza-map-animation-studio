/* RZA Map Animation Studio
   Geographic data:
   World: datasets/geo-countries (Natural Earth-derived)
   India states: datameet/maps
*/
const canvas = document.getElementById("mapCanvas");
const ctx = canvas.getContext("2d");
const $ = id => document.getElementById(id);

const DATA_URLS = {
  world: "https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson",
  india: "https://raw.githubusercontent.com/datameet/maps/master/States/india_states.geojson"
};

const state = {
  mode: "world", features: [], route: null, selected: "", scale: 1,
  offsetX: 0, offsetY: 0, playing: false, progress: 0, duration: 6,
  lastFrame: 0, raf: null, exportMode: false
};

const countryAliases = {
  "United States of America":"United States", "Russian Federation":"Russia",
  "Türkiye":"Turkey", "Republic of India":"India"
};

function featureName(f) {
  const p = f.properties || {};
  return p.ADMIN || p.name || p.NAME_1 || p.st_nm || p.state || p.STATE || p.NAME || "Unknown";
}
function normalized(s){return String(s||"").trim().toLowerCase();}
function color(){return $("highlightColor").value || "#e5a83b";}
function setStatus(msg){$("dataStatus").textContent=msg;}
function setLoading(v){$("loadingOverlay").classList.toggle("hidden",!v);}

async function loadDataset(mode){
  state.mode=mode; state.selected=""; state.route=null; state.features=[];
  setLoading(true); setStatus("Fetching geographical data…");
  try{
    const response=await fetch(DATA_URLS[mode]);
    if(!response.ok) throw new Error("Dataset request failed: "+response.status);
    const geo=await response.json();
    if(!geo.features) throw new Error("GeoJSON file has no features.");
    state.features=geo.features;
    const names=[...new Set(geo.features.map(featureName))].sort((a,b)=>a.localeCompare(b));
    const select=$("featureSelect");
    select.innerHTML='<option value="">— No highlight —</option>'+names.map(n=>`<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");
    $("mapCaption").textContent=mode==="india"?"INDIA / STATES & UNION TERRITORIES":"WORLD / COUNTRY BOUNDARIES";
    setStatus(`${names.length} geographical features loaded`);
    fitMap(); draw();
  }catch(err){
    console.error(err); setStatus("Could not load map data");
    $("loadingOverlay").textContent="Could not load map data. Check internet connection and reload.";
  }finally{setLoading(false);}
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

function allCoords(geom, arr=[]){
  if(!geom)return arr;
  const walk=c=>{if(typeof c[0]==="number")arr.push(c);else c.forEach(walk);};
  walk(geom.coordinates); return arr;
}
function getBounds(features){
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  features.forEach(f=>allCoords(f.geometry).forEach(([x,y])=>{minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}));
  if(!isFinite(minX))return [-180,-85,180,85];
  return [minX,minY,maxX,maxY];
}
function projection(){
  const [minX,minY,maxX,maxY]=getBounds(state.features);
  const pad=70, w=canvas.width, h=canvas.height;
  const midLat=(minY+maxY)/2;
  const sx=(w-2*pad)/Math.max(1,maxX-minX);
  const sy=(h-2*pad)/Math.max(1,maxY-minY);
  const s=Math.min(sx,sy)*state.scale;
  const cx=(minX+maxX)/2, cy=(minY+maxY)/2;
  return ([lon,lat])=>{
    const x=(lon-cx)*Math.cos(midLat*Math.PI/180)*s+w/2+state.offsetX;
    const y=-(lat-cy)*s+h/2+state.offsetY;
    return [x,y];
  };
}
function pathGeometry(geometry, project){
  if(!geometry)return;
  const line=coords=>{ctx.beginPath();coords.forEach((p,i)=>{const [x,y]=project(p);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.closePath();ctx.fill();ctx.stroke();};
  const polygon=poly=>poly.forEach(line);
  if(geometry.type==="Polygon")polygon(geometry.coordinates);
  else if(geometry.type==="MultiPolygon")geometry.coordinates.forEach(polygon);
}
function draw(){
  const w=canvas.width,h=canvas.height;
  ctx.clearRect(0,0,w,h);
  const bg=ctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,"#14283a");bg.addColorStop(1,"#091522");ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
  // Subtle graticule
  ctx.strokeStyle="rgba(160,190,215,.08)";ctx.lineWidth=1;
  for(let lon=-180;lon<=180;lon+=30){ctx.beginPath();for(let lat=-80;lat<=80;lat+=2){const [x,y]=projectFallback(lon,lat);if(lat===-80)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();}
  const project=projection();
  state.features.forEach(f=>{
    const selected=state.selected && normalized(featureName(f))===normalized(state.selected);
    ctx.fillStyle=selected?color():"#23394d";
    ctx.strokeStyle=selected?"#ffe0a0":"#668096";
    ctx.lineWidth=selected?3:1.2;
    ctx.shadowColor=selected?color():"transparent";ctx.shadowBlur=selected?18:0;
    pathGeometry(f.geometry,project);
    ctx.shadowBlur=0;
  });
  drawRoute(project);
  if(state.selected){
    ctx.fillStyle="#f4d28e";ctx.font="600 23px Manrope";ctx.textAlign="center";
    ctx.fillText(state.selected.toUpperCase(),w/2,h*.84);
  }
}
function projectFallback(lon,lat){
  const s=canvas.width/360;
  return [canvas.width/2+lon*s,canvas.height/2-lat*s];
}
function parseCoord(value){
  const nums=value.split(",").map(Number);
  if(nums.length!==2||!nums.every(Number.isFinite)||Math.abs(nums[0])>180||Math.abs(nums[1])>90)throw new Error("Use valid longitude, latitude coordinates.");
  return nums;
}
function drawRoute(project, progress=1){
  if(!state.route)return;
  const [a,b]=state.route;
  const steps=100, pts=[];
  for(let i=0;i<=steps*progress;i++){
    const t=i/steps, lon=a[0]+(b[0]-a[0])*t, lat=a[1]+(b[1]-a[1])*t;
    // Gentle arc for a more cinematic route
    const arc=Math.sin(Math.PI*t)*Math.min(13,Math.abs(b[0]-a[0])*.08+4);
    pts.push(project([lon,lat+arc]));
  }
  if(pts.length<2)return;
  ctx.save();ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
  ctx.strokeStyle="#f0bd61";ctx.lineWidth=5;ctx.shadowColor="#e9a63a";ctx.shadowBlur=13;ctx.stroke();ctx.shadowBlur=0;
  [a,b].forEach((p,i)=>{const [x,y]=project(p);ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fillStyle=i?"#f5eee1":"#f0bd61";ctx.fill();ctx.strokeStyle="#152536";ctx.lineWidth=3;ctx.stroke();});
  ctx.restore();
}
function fitMap(){state.scale=1;state.offsetX=0;state.offsetY=0;draw();}
function setAspect(){
  const aspect=$("aspect").value;
  const [w,h]=aspect==="16:9"?[1600,900]:aspect==="9:16"?[900,1600]:[1200,1200];
  canvas.width=w;canvas.height=h;
  $("stage").style.aspectRatio=aspect.replace(":"," / ");
  draw();
}
function formatTime(sec){const s=Math.floor(sec);return `00:${String(s).padStart(2,"0")}`;}
function updateOverlay(){
  $("canvasTitle").textContent=$("mainTitle").value;
  $("canvasSubtitle").textContent=$("subTitle").value;
  $("durationValue").textContent=state.duration+" sec";
  $("timeReadout").textContent=formatTime(state.duration);
}
function animateFrame(timestamp){
  if(!state.playing)return;
  if(!state.lastFrame)state.lastFrame=timestamp;
  const dt=(timestamp-state.lastFrame)/1000;state.lastFrame=timestamp;
  state.progress=Math.min(1,state.progress+dt/state.duration);
  // Reveal route progressively; selected region stays visible.
  draw();
  if(state.route){
    const project=projection();
    // Redraw route in progressive form over the static map
    drawRoute(project,state.progress);
  }
  $("timelineFill").style.width=(state.progress*100)+"%";
  if(state.progress>=1){state.playing=false;state.lastFrame=0;return;}
  state.raf=requestAnimationFrame(animateFrame);
}
function play(){state.playing=true;if(state.progress>=1)state.progress=0;state.lastFrame=0;state.raf=requestAnimationFrame(animateFrame);}
function pause(){state.playing=false;if(state.raf)cancelAnimationFrame(state.raf);state.lastFrame=0;}
function restart(){pause();state.progress=0;$("timelineFill").style.width="0%";draw();play();}

async function exportVideo(){
  if(!canvas.captureStream||!window.MediaRecorder){alert("Video recording is not supported in this browser. Try desktop Chrome or Edge.");return;}
  pause();state.progress=0;draw();
  const stream=canvas.captureStream(30);
  const bitrate=Number($("quality").value)*1000000;
  const mime=["video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
  if(!mime){alert("WebM recording is not supported in this browser.");return;}
  const recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bitrate});
  const chunks=[];
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
  recorder.onstop=()=>{
    const blob=new Blob(chunks,{type:mime}),url=URL.createObjectURL(blob);
    const a=document.createElement("a");a.href=url;a.download="rza-map-animation.webm";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),3000);
    stream.getTracks().forEach(t=>t.stop());
    $("exportBtn").textContent="Export animation (WebM)";
  };
  $("exportBtn").textContent="Recording…";
  recorder.start();
  const start=performance.now(), duration=state.duration*1000;
  function frame(now){
    const p=Math.min(1,(now-start)/duration);
    draw();
    if(state.route){drawRoute(projection(),p);}
    $("timelineFill").style.width=(p*100)+"%";
    if(p<1)requestAnimationFrame(frame);else recorder.stop();
  }
  requestAnimationFrame(frame);
}

$("mapMode").addEventListener("change",e=>loadDataset(e.target.value));
$("featureSelect").addEventListener("change",e=>{state.selected=e.target.value;draw();});
$("fitMap").addEventListener("click",fitMap);
$("resetView").addEventListener("click",fitMap);
$("zoomIn").addEventListener("click",()=>{state.scale=Math.min(5,state.scale*1.2);draw();});
$("zoomOut").addEventListener("click",()=>{state.scale=Math.max(.5,state.scale/1.2);draw();});
$("drawRoute").addEventListener("click",()=>{
  try{state.route=[parseCoord($("fromPlace").value),parseCoord($("toPlace").value)];state.progress=0;draw();}
  catch(e){alert(e.message);}
});
$("clearRoute").addEventListener("click",()=>{state.route=null;draw();});
$("mainTitle").addEventListener("input",updateOverlay);
$("subTitle").addEventListener("input",updateOverlay);
$("highlightColor").addEventListener("input",draw);
$("aspect").addEventListener("change",setAspect);
$("duration").addEventListener("input",e=>{state.duration=Number(e.target.value);updateOverlay();});
$("playBtn").addEventListener("click",play);
$("pauseBtn").addEventListener("click",pause);
$("restartBtn").addEventListener("click",restart);
$("exportBtn").addEventListener("click",exportVideo);

updateOverlay();setAspect();loadDataset("world");
