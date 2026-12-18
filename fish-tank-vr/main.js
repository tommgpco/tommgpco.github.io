import { openAquarium } from './aquarium.js?v=2';
import { HeadTracking } from './head-tracking.js';

const get=id=>document.getElementById(id);
const tank=get('tank');
const cameraButton=get('camera');
const cameraPreview=get('camera-preview');
const pauseButton=get('pause');
const fullscreenButton=get('fullscreen');
const tracker=new HeadTracking(get('webcam'),(state,message)=>{
  const status=get('tracking-state');
  status.dataset.state=state;
  status.textContent={
    off:'Mouse or touch',loading:'Opening camera',waiting:'Finding your face',tracked:'Head tracking active',error:'Camera unavailable'
  }[state];
  get('instructions').textContent=message;
  cameraButton.setAttribute('aria-pressed',String(tracker.enabled));
  get('camera-label').textContent=tracker.starting?'Cancel camera':tracker.enabled?'Disable camera':'Enable camera';
  cameraPreview.hidden=!tracker.stream;
  tank.dataset.tracking=String(tracker.enabled);
});

const center=()=>({x:0,y:0,distance:1});
const bounded=(value,min,max)=>Math.min(max,Math.max(min,value));
const heldKeys=new Set();
const arrowKeys=new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
const view=center();
let manual=center(), drag=null;
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches;

function recenter(){
  manual=center();
  tracker.recenter();
}

function showPause(){
  pauseButton.textContent=paused?'Resume':'Pause';
  pauseButton.setAttribute('aria-pressed',String(paused));
}

function installControls(){
  cameraButton.disabled=get('center').disabled=pauseButton.disabled=false;
  cameraButton.setAttribute('aria-pressed','false');
  cameraButton.addEventListener('click',()=>{
    heldKeys.clear();
    drag=null;
    tank.dataset.dragging='false';
    if(tracker.enabled)tracker.stop();
    else {
      manual=center();
      void tracker.start();
    }
  });
  get('center').addEventListener('click',recenter);
  pauseButton.addEventListener('click',()=>{paused=!paused;showPause();});
  showPause();

  fullscreenButton.hidden=!document.fullscreenEnabled;
  fullscreenButton.addEventListener('click',async()=>{
    try {
      if(document.fullscreenElement)await document.exitFullscreen();
      else await get('aquarium').requestFullscreen();
    } catch {
      get('instructions').textContent='Full screen is unavailable in this browser window.';
    }
  });
  document.addEventListener('fullscreenchange',()=>{
    fullscreenButton.textContent=document.fullscreenElement?'Exit full screen':'Full screen';
  });

  tank.addEventListener('pointerdown',event=>{
    if(tracker.enabled||drag||event.button!==0)return;
    tank.focus({preventScroll:true});
    tank.setPointerCapture(event.pointerId);
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,start:{...manual}};
    tank.dataset.dragging='true';
  });
  tank.addEventListener('pointermove',event=>{
    if(!drag||event.pointerId!==drag.id)return;
    const perPixel=7.4/Math.min(tank.clientWidth,tank.clientHeight*1.5);
    manual.x=bounded(drag.start.x+(event.clientX-drag.x)*perPixel,-3.38,3.38);
    manual.y=bounded(drag.start.y-(event.clientY-drag.y)*perPixel,-1.50,1.65);
  });
  function endDrag(event){
    if(drag?.id!==event.pointerId)return;
    drag=null;
    tank.dataset.dragging='false';
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])tank.addEventListener(name,endDrag);

  window.addEventListener('keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey)return;
    if(arrowKeys.has(event.code)&&!tracker.enabled){
      event.preventDefault();
      heldKeys.add(event.code);
    } else if(event.code==='KeyR'&&!event.repeat){
      recenter();
    } else if(event.code==='Space'&&!event.repeat&&!event.target.closest('button')){
      event.preventDefault();
      paused=!paused;
      showPause();
    }
  });
  window.addEventListener('keyup',event=>heldKeys.delete(event.code));
  window.addEventListener('blur',()=>heldKeys.clear());
  window.addEventListener('pagehide',()=>tracker.stop());
}

function run(){
  let draw;
  try {
    draw=openAquarium(tank);
  } catch(error) {
    console.error(error);
    get('tank-message').textContent='The aquarium needs WebGL. Turn on browser hardware acceleration and reload.';
    fullscreenButton.disabled=true;
    return;
  }
  installControls();
  get('tank-message').hidden=true;
  let last=performance.now(),time=0;
  function frame(now){
    const elapsed=Math.max(0,(now-last)/1000);
    const dt=Math.min(elapsed,.085);
    last=now;
    if(!paused)time+=Math.min(elapsed,.25);
    manual.x=bounded(manual.x+(Number(heldKeys.has('ArrowRight'))-Number(heldKeys.has('ArrowLeft')))*dt*4.5,-3.38,3.38);
    manual.y=bounded(manual.y+(Number(heldKeys.has('ArrowUp'))-Number(heldKeys.has('ArrowDown')))*dt*2.7,-1.50,1.65);
    const target=tracker.enabled?tracker.update(now):manual;
    const follow=1-Math.exp(-dt*(tracker.enabled?9.0:14.0));
    view.x+=(target.x-view.x)*follow;
    view.y+=(target.y-view.y)*follow;
    view.distance+=(target.distance-view.distance)*follow;
    draw(view,time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

run();
