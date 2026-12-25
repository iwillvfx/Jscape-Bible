import * as T from 'three';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from './vendor/jsm/controls/OrbitControls.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], canvas = $('#c'), quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' }); R.setPixelRatio(Math.min(devicePixelRatio, 1.75)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping;
const S = new T.Scene(); S.background = new T.Color('#2b323b'); S.fog = new T.Fog('#2b323b', 12, 30);
const cam = new T.PerspectiveCamera(28, 1, .05, 80), orb = new OrbitControls(cam, canvas); orb.enableDamping = true; orb.dampingFactor = .09; orb.minDistance = .5; orb.maxDistance = 16; orb.maxPolarAngle = 1.62; orb.autoRotateSpeed = 1.6;
orb.mouseButtons = { LEFT: T.MOUSE.ROTATE, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.PAN }; orb.zoomToCursor = true; orb.maxPolarAngle = 3; canvas.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); }); // Will, 25 Dec 2026: middle mouse button pans
S.add(new T.HemisphereLight('#e9f1fb', '#8f897f', 2.75));
const key = new T.DirectionalLight('#fff0dc', 1.95); key.position.set(-2.6, 4.4, 4.2); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -1.8, right: 1.8, top: 2.6, bottom: -1.2, near: .5, far: 13 }); key.shadow.bias = -.0004; key.shadow.normalBias = .018; key.shadow.radius = 4; S.add(key, key.target);
const rim = new T.DirectionalLight('#a9cdf2', 1.15); rim.position.set(3, 3.2, -4); S.add(rim);
const floor = new T.Mesh(new T.CircleGeometry(30, 64), new T.MeshLambertMaterial({ color: '#39424c' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; S.add(floor);
const load = new GLTFLoader(), kept = new Map(), clayMat = new T.MeshStandardMaterial({ color: '#b9b4ab', roughness: .85 });
let list = [], made = [], notes = {}, cur = null, shown = [], clip = 'Idle', clay = false, bones = false, everyone = false, token = 0;

/* Soft bones: hair, coat tails and hoses swing after the body. Fixed small steps, so it looks the same on every screen. */
const v1 = new T.Vector3, v2 = new T.Vector3, v3 = new T.Vector3, q1 = new T.Quaternion, q2 = new T.Quaternion;
class Soft {
  constructor(root, info) {
    this.root = root; const g = n => root.getObjectByName(n), J = info.joints, H = info.height;
    this.chains = (info.soft || []).map(c => ({ ...c, links: c.bones.map((n, i) => { const b = g(n), end = i + 1 < c.bones.length ? g(c.bones[i + 1]).position.clone() : new T.Vector3(...c.end).sub(this.rest(b)); return { b, axis: end.clone().normalize(), len: end.length(), p: new T.Vector3, o: new T.Vector3 }; }) }));
    const cap = (a, b, r) => ({ a: g(a), b: g(b), r: r * H }); this.caps = g('neck') ? [cap('neck', 'head', .034)] : []; for (const s of 'LR') if (g('thigh' + s)) this.caps.push(cap('thigh' + s, 'shin' + s, .043), cap('shin' + s, 'foot' + s, .036));
    this.reset();
  }
  rest(b) { const p = new T.Vector3; for (let n = b; n && n.isBone; n = n.parent) p.add(n.position); return p; }
  reset() { for (const c of this.chains) for (const l of c.links) l.b.quaternion.identity(); this.root.updateMatrixWorld(true); for (const c of this.chains) for (const l of c.links) { l.p.copy(l.axis).multiplyScalar(l.len).applyMatrix4(l.b.matrixWorld); l.o.copy(l.p); } }
  step(dt) {
    const caps = this.caps.map(c => [c.a.getWorldPosition(new T.Vector3), c.b.getWorldPosition(new T.Vector3), c.r]);
    for (const c of this.chains) for (const l of c.links) {
      const par = l.b.parent; l.b.quaternion.identity(); l.b.updateWorldMatrix(false, false); const from = v1.setFromMatrixPosition(l.b.matrixWorld); par.getWorldQuaternion(q1); const want = v2.copy(l.axis).applyQuaternion(q1);
      const n = v3.copy(l.p).sub(l.o).multiplyScalar(Math.pow(1 - c.drag, dt * 60)).add(l.p); n.addScaledVector(want, c.stiff * l.len * dt * 9); n.y -= .55 * dt * l.len * (1 - c.stiff * .5);
      n.sub(from).setLength(l.len).add(from);
      if (c.hit) for (const [a, b, r] of caps) { const ab = b.clone().sub(a), t = T.MathUtils.clamp(n.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1), q = a.clone().addScaledVector(ab, t), d = n.distanceTo(q); if (d < r) { n.sub(q).setLength(r).add(q); n.sub(from).setLength(l.len).add(from); } }
      const ang = want.angleTo(q.dir = n.clone().sub(from).normalize()), max = c.max || .9; if (ang > max) { n.copy(want).lerp(q.dir, max / ang).setLength(l.len).add(from); }
      l.o.copy(l.p); l.p.copy(n); q2.setFromUnitVectors(want, n.clone().sub(from).normalize()); l.b.quaternion.copy(q1).invert().multiply(q2).multiply(q1); l.b.updateWorldMatrix(false, false);
    }
  }
}
const q = {};
let live,request=0,paused=quiet,visible=false,prev=0,elapsed=0;
const motion=$('#motion'), pause=$('#pause');
/* Double-click: big view with all movements (Will, 25 Dec 2026). Esc, or double-click again, goes back. */
const box=canvas.closest('.viewport').parentElement, bar=document.createElement('div'), hint=document.createElement('div');
box.classList.add('viewer');bar.className='moves';hint.className='hint';box.append(bar,hint);
const isBig=()=>box.classList.contains('big');
function words(){hint.textContent=isBig()?'Drag turns \u00b7 middle mouse moves \u00b7 wheel zooms \u00b7 Esc goes back':'Double-click for full screen'}
function big(on){if(on===isBig())return;box.classList.toggle('big',on);words();if(on)box.requestFullscreen?.().catch(()=>{});else if(document.fullscreenElement)document.exitFullscreen()}
canvas.addEventListener('dblclick',()=>big(!isBig()));
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)big(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isBig())big(false)});
function mark(){for(const b of bar.children)b.setAttribute('aria-pressed',b.textContent===motion.value)}
words();
function reset(){
 if(!live)return;
 const h=live.height, y=live.base+h*.51, d=h*2.45*Math.max(1,.88/cam.aspect);
 orb.target.set(0,y,0);cam.position.set(.19*d,y+.07*h,d);orb.minDistance=h*.06;orb.maxDistance=6*d;orb.update();
}
function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h)return;
 R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();reset();
}
new ResizeObserver(resize).observe(canvas);resize();
function dispose(g){
 g.scene.traverse(o=>{if(o.isMesh){o.skeleton?.dispose();o.geometry.dispose();for(const mat of [].concat(o.material)){mat.map?.dispose();mat.dispose()}}});
}
function play(){
 if(!live)return;
 live.mix.stopAllAction();live.acts[motion.value].reset().play();live.mix.update(0);live.soft.reset();
}
function label(){pause.textContent=paused?'Play':'Pause'}
pause.onclick=()=>{paused=!paused;label()};
motion.onchange=()=>{paused=false;label();play();mark()};
$('#reset').onclick=reset;
export async function select(person){
 const ticket=++request;
 if(live){S.remove(live.g.scene);live.mix.stopAllAction();dispose(live.g);live=null;R.clear()}
 const g=await load.loadAsync('characters3d/m/'+person.id+'.glb?v='+person.hash.slice(0,12));
 if(ticket!==request){dispose(g);return}
 const info=g.parser.json.extras;
 g.scene.traverse(o=>{if(!o.isMesh)return;o.frustumCulled=false;o.castShadow=true;
 const map=o.material.map;if(map)map.anisotropy=4;
 o.material=new T.MeshLambertMaterial({map});
 });
 const mix=new T.AnimationMixer(g.scene);
 const acts=Object.fromEntries(g.animations.map(a=>[a.name,mix.clipAction(a)]));
 live={g,mix,acts,height:info.height||person.cm/100,base:info.base||0,soft:new Soft(g.scene,info)};
 S.add(g.scene);
 motion.replaceChildren(...Object.keys(acts).map(n=>new Option(n,n)));
 if(acts.Idle)motion.value='Idle';
 bar.replaceChildren(...Object.keys(acts).map(n=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>{motion.value=n;motion.onchange()};return b}));mark();
 reset();label();play();
}
function frame(t){
 if(!visible)return;
 requestAnimationFrame(frame);
 if(!live||t-prev<32)return;
 const dt=Math.min(.08,(t-prev)/1000);prev=t;
 if(!paused){
 live.mix.update(dt);S.updateMatrixWorld(true);elapsed+=dt;
 while(elapsed>=1/90){live.soft.step(1/90);elapsed-=1/90}
 }
 orb.update();R.render(S,cam);
}
new IntersectionObserver(([e])=>{if(e.isIntersecting&&!visible){visible=true;requestAnimationFrame(frame)}else if(!e.isIntersecting)visible=false}).observe(canvas);
