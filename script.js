const $ = (id) => document.getElementById(id);

const fileInput = $("fileInput");
const singleSbs  = $("singleSbs");
const swapEyes   = $("swapEyes");
const fitHeight  = $("fitHeight");

const imgL = $("imgL");
const imgR = $("imgR");
const leftPane  = $("leftPane");
const rightPane = $("rightPane");

const scale   = $("scale");
const offsetX = $("offsetX");
const offsetY = $("offsetY");
const gap     = $("gap");

const valScale = $("valScale");
const valHX    = $("valHX");
const valVY    = $("valVY");
const valGap   = $("valGap");

const btnFullscreen = $("btnFullscreen");
const btnReset      = $("btnReset");
const btnVR         = $("btnVR");

const LS_KEY = "sbs_viewer_settings_v1";
let wakeLock = null;

function applyTransforms(){
  const s  = parseFloat(scale.value);
  const ox = parseInt(offsetX.value, 10);
  const oy = parseInt(offsetY.value, 10);
  const g  = parseInt(gap.value, 10);

  valScale.textContent = `${s.toFixed(2)}×`;
  valHX.textContent    = `${ox} px`;
  valVY.textContent    = `${oy} px`;
  valGap.textContent   = `${g} px`;

  const viewer = document.getElementById("viewer");
  viewer.style.columnGap = `${g}px`;
  viewer.style.gap = `${g}px`;

  const objectFit = fitHeight.checked ? "contain" : "cover";
  imgL.style.objectFit = objectFit;
  imgR.style.objectFit = objectFit;

  imgL.style.transform = `translate(${ox}px, ${oy}px) scale(${s})`;
  imgR.style.transform = `translate(${-ox}px, ${oy}px) scale(${s})`;
}

function persistSettings(){
  const data = {
    scale: scale.value,
    offsetX: offsetX.value,
    offsetY: offsetY.value,
    gap: gap.value,
    swap: swapEyes.checked,
    fitH: fitHeight.checked
  };
  localStorage.setItem(LS_KEY, JSON.stringify(data));
}

function loadSettings(){
  const raw = localStorage.getItem(LS_KEY);
  if(!raw) return;
  try{
    const d = JSON.parse(raw);
    if(d.scale)   scale.value   = d.scale;
    if(d.offsetX) offsetX.value = d.offsetX;
    if(d.offsetY) offsetY.value = d.offsetY;
    if(d.gap)     gap.value     = d.gap;
    if(typeof d.swap === "boolean") swapEyes.checked = d.swap;
    if(typeof d.fitH === "boolean") fitHeight.checked = d.fitH;
  }catch(e){}
  applyTransforms();
}

function resetSettings(){
  scale.value = 1.00;
  offsetX.value = 0;
  offsetY.value = 0;
  gap.value = 0;
  swapEyes.checked = false;
  fitHeight.checked = true;
  applyTransforms();
  persistSettings();
}

function setSourcesForTwo(files){
  const urlL = URL.createObjectURL(files[0]);
  const urlR = URL.createObjectURL(files[1]);

  if(swapEyes.checked){
    imgL.src = urlR;
    imgR.src = urlL;
  } else {
    imgL.src = urlL;
    imgR.src = urlR;
  }
}

function splitSbsAndSet(file){
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const halfW = Math.floor(img.width / 2);
      const h = img.height;

      const cL = document.createElement("canvas");
      const cR = document.createElement("canvas");
      cL.width = halfW; cL.height = h;
      cR.width = halfW; cR.height = h;

      const ctxL = cL.getContext("2d");
      const ctxR = cR.getContext("2d");
      ctxL.drawImage(img, 0, 0, halfW, h, 0, 0, halfW, h);
      ctxR.drawImage(img, halfW, 0, halfW, h, 0, 0, halfW, h);

      const urlL = cL.toDataURL("image/png");
      const urlR = cR.toDataURL("image/png");

      if(swapEyes.checked){
        imgL.src = urlR;
        imgR.src = urlL;
      } else {
        imgL.src = urlL;
        imgR.src = urlR;
      }
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

fileInput.addEventListener("change", (e) => {
  const files = Array.from(e.target.files || []);
  if(files.length === 0) return;

  if(singleSbs.checked){
    splitSbsAndSet(files[0]);
  } else {
    if(files.length < 2){
      alert("Selecciona 2 imágenes (L y R) o marca 'La imagen es SBS'.");
      return;
    }
    setSourcesForTwo(files);
  }
});

[scale, offsetX, offsetY, gap, swapEyes, fitHeight].forEach(el=>{
  el.addEventListener("input", ()=>{ applyTransforms(); persistSettings(); });
  el.addEventListener("change", ()=>{ applyTransforms(); persistSettings(); });
});

btnReset.addEventListener("click", resetSettings);

btnFullscreen.addEventListener("click", async ()=>{
  const el = document.documentElement;
  try{
    if(!document.fullscreenElement){
      await el.requestFullscreen();
      if(screen.orientation && screen.orientation.lock){
        try{ await screen.orientation.lock('landscape'); }catch(_){}
      }
    } else {
      await document.exitFullscreen();
    }
  }catch(e){}
});

function swapIfNeeded(){
  if(imgL.src && imgR.src){
    const l = imgL.src, r = imgR.src;
    if(swapEyes.checked){ imgL.src = r; imgR.src = l; }
    else { imgL.src = l; imgR.src = r; }
  }
}
swapEyes.addEventListener("change", swapIfNeeded);

// Gestos de arrastre para microajustes
let dragging = false, lastX=0, lastY=0;
const viewer = document.getElementById("viewer");
viewer.addEventListener("pointerdown",(ev)=>{
  dragging = true; lastX = ev.clientX; lastY = ev.clientY; ev.target.setPointerCapture?.(ev.pointerId);
});
viewer.addEventListener("pointermove",(ev)=>{
  if(!dragging) return;
  const dx = ev.clientX - lastX;
  const dy = ev.clientY - lastY;
  lastX = ev.clientX; lastY = ev.clientY;
  offsetX.value = clamp(parseInt(offsetX.value,10) + dx, parseInt(offsetX.min,10), parseInt(offsetX.max,10));
  offsetY.value = clamp(parseInt(offsetY.value,10) + dy, parseInt(offsetY.min,10), parseInt(offsetY.max,10));
  applyTransforms(); persistSettings();
});
window.addEventListener("pointerup", ()=> dragging=false);

window.addEventListener("keydown",(e)=>{
  const stepX=2, stepY=2, stepS=0.02;
  if(e.key==="+"){ scale.value = Math.min(2, (parseFloat(scale.value)+stepS)); }
  if(e.key==="-"){ scale.value = Math.max(0.5, (parseFloat(scale.value)-stepS)); }
  if(e.key==="ArrowLeft"){ offsetX.value = parseInt(offsetX.value)-stepX; }
  if(e.key==="ArrowRight"){ offsetX.value = parseInt(offsetX.value)+stepX; }
  if(e.key==="ArrowUp"){ offsetY.value = parseInt(offsetY.value)-stepY; }
  if(e.key==="ArrowDown"){ offsetY.value = parseInt(offsetY.value)+stepY; }
  applyTransforms(); persistSettings();
});

function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }

// ================== MODO VR ==================
async function requestWakeLock(){
  try{
    if('wakeLock' in navigator && !wakeLock){
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener?.('release', ()=>{ wakeLock=null; });
    }
  }catch(_){}
}
async function releaseWakeLock(){
  try{ await wakeLock?.release(); }catch(_){}
  wakeLock = null;
}

async function enterVR(){
  document.body.classList.add('vr');

  // Fullscreen + landscape si es posible
  try{
    if(!document.fullscreenElement){
      await document.documentElement.requestFullscreen();
    }
    if(screen.orientation && screen.orientation.lock){
      try{ await screen.orientation.lock('landscape'); }catch(_){}
    }
  }catch(_){}

  // Mantener pantalla encendida
  await requestWakeLock();

  // Deshabilitar scroll y zoom gestual accidental
  document.documentElement.style.overscrollBehavior = 'contain';
}

async function exitVR(){
  document.body.classList.remove('vr');
  await releaseWakeLock();
  try{
    if(document.fullscreenElement){ await document.exitFullscreen(); }
  }catch(_){}
  document.documentElement.style.overscrollBehavior = '';
}

btnVR.addEventListener('click', async ()=>{
  if(document.body.classList.contains('vr')) await exitVR();
  else await enterVR();
});

// Reintentar wake lock al volver a la pestaña
document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState === 'visible' && document.body.classList.contains('vr')){
    requestWakeLock();
  }else{
    // No liberar aquí para no cortar sesiones activas al cambiar de app rápidamente
  }
});

function loadAndInit(){
  loadSettings();
  applyTransforms();
}
loadAndInit();
