import { gauge, lap } from "./crank";

// Only import the 3D scene while this cover is in view. The first frame is
// server-rendered and remains visible if JS, motion or the context is lost.
export function rideAscent(root: HTMLElement) {
  const still = matchMedia("(prefers-reduced-motion: reduce), print");
  const events = new AbortController();
  const opts = { signal: events.signal };
  const pack = root.querySelector<HTMLElement>(".pack")!;
  const dial = root.querySelector<HTMLButtonElement>(".cadence")!;
  const crank = dial.querySelector<SVGGElement>(".crank")!;
  const value = dial.querySelector("b")!;
  const title = root.querySelector<HTMLElement>("h1")!;
  const fallback = root.querySelector<HTMLVideoElement>(".film")!;
  const link = root.querySelector<HTMLAnchorElement>(".film-link")!;
  const dialog = document.querySelector<HTMLDialogElement>(".cinema")!;
  const movie = dialog.querySelector("video")!;
  let scene: ReturnType<typeof import("./peloton").peloton> | undefined;
  const viewport = root.querySelector<HTMLElement>(".window")!;
  let visible = false, pending = false, paused = false, stopped = false;
  let frame = 0, last = 0, t = 3;
  const moving = () => visible && !still.matches && !document.hidden && !paused && !dialog.open;

  function resize() {
    if (!scene) return;
    const box = viewport.getBoundingClientRect();
    const plate = pack.getBoundingClientRect();
    scene.resize(plate.width, box.left - plate.left, box.top - plate.top, box.width, box.height);
    scene.render(t);
  }

  function draw(now:number) {
    frame = 0;
    if (!moving()) return;
    frame = requestAnimationFrame(draw);
    if (now-last < 1000/32) return;
    const dt = last ? Math.min(.075, (now-last)/1000) : 0;
    last = now;
    t = scene ? (t+dt)%lap : fallback.currentTime;
    scene?.render(t);
    const { rpm, degrees } = gauge(t);
    crank.setAttribute("transform", `rotate(${degrees} 70 70)`);
    const n = String(rpm);
    if(value.textContent !== n) value.textContent = n;
  }
  function update() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    dial.classList.toggle("stopped",paused);
    dial.setAttribute("aria-label",paused ? "Play the peloton" : "Pause the peloton");
    if (!moving()) { fallback.pause(); return; }
    if(!scene && !fallback.src) { void init(); return; }
    if(!scene) void fallback.play().catch(()=>{ if (moving()) {paused=true;update();} });
    frame = requestAnimationFrame(draw);
  }
  function reset(){
    cancelAnimationFrame(frame);
    frame=last=0; t=3;
    scene?.dispose(); scene=undefined;
    pack.querySelector("canvas")?.remove();
    fallback.pause();
    fallback.hidden=true;
    if (fallback.src) { fallback.removeAttribute("src"); fallback.load(); }
    pack.classList.remove("live");
    dial.hidden = true;
    title.style.removeProperty("--climb");
  }
  async function init(){
    if (stopped || pending || !moving() || scene || fallback.src) return;
    pending=true;
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2",{alpha:true,antialias:true,stencil:true});
      if (!gl) {
        // A pre-render of the same riders for browsers without WebGL2.
        fallback.src=link.href;
        fallback.currentTime=t;
        fallback.hidden=false;
      } else {
        const module = await import("./peloton");
        if (events.signal.aborted || !moving()) return;
        scene=module.peloton(canvas,gl);
        resize();
        canvas.addEventListener("webglcontextlost",()=>{stopped=true;reset();},{once:true});
        pack.append(canvas);
        pack.classList.add("live");
      }
      dial.hidden=false;
      update();
    } catch { stopped=true; reset(); }
    finally { pending=false; }
  }
  function climb(){
    if(!visible || still.matches) return;
    const y = Math.max(0,Math.min(1,-root.getBoundingClientRect().top/root.clientHeight));
    title.style.setProperty("--climb",String(y));
  }
  const sight=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    climb();
    update();
  });
  sight.observe(root);
  const size = new ResizeObserver(resize);
  size.observe(viewport);
  dial.addEventListener("click",()=>{paused=!paused;update();},opts);
  fallback.addEventListener("playing",()=>pack.classList.add("live"),opts);
  fallback.addEventListener("error",()=>{stopped=true;reset();},opts);
  if (typeof dialog.showModal === "function") {
    link.addEventListener("click",event=>{
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      dialog.showModal();
      update();
      movie.currentTime=t;
      void movie.play().catch(()=>{});
    },opts);
    dialog.querySelector("button")!.addEventListener("click",()=>dialog.close(),opts);
    dialog.addEventListener("click",e=>{if(e.target===dialog)dialog.close();},opts);
    dialog.addEventListener("close",()=>{movie.pause();update();},opts);
  }
  still.addEventListener("change",()=>{paused=false;reset();update();},opts);
  document.addEventListener("visibilitychange",update,opts);
  window.addEventListener("scroll",climb,{...opts,passive:true});
  window.addEventListener("pageshow",update,opts);
  const dispose=()=>{events.abort();sight.disconnect();size.disconnect();reset();};
  window.addEventListener("pagehide",e=>{if(!e.persisted)dispose();},opts);
  return dispose;
}
