// Keep account access independent of graphics or network support.
export function startPass() {
  const stage = document.querySelector<HTMLElement>(".stage")!;
  const bunch = document.querySelector<HTMLElement>(".bunch")!;
  const button = document.querySelector<HTMLButtonElement>("#motion")!;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  let riders: ReturnType<typeof import("../../../marketing/src/scripts/peloton").peloton> | undefined;
  let frame = 0, last = 0, time = 3, paused = false, loading = false, inView = false;
  const ready = () => inView && !reduce.matches && !document.hidden && !paused;
  function resize() {
    if (!riders || !inView) return;
    const plate = bunch.getBoundingClientRect(), box = stage.getBoundingClientRect();
    riders.resize(plate.width, box.left-plate.left, box.top-plate.top, box.width, box.height);
    riders.render(time);
  }
  function draw(t: number) {
    if (!ready() || !riders) return;
    if (t-last >= 32) {
      if(last) time=(time+Math.min(.08,(t-last)/1000))%20;
      last=t;
      riders.render(time);
    }
    frame = requestAnimationFrame(draw);
  }
  function release() {
    cancelAnimationFrame(frame);
    riders?.dispose();
    riders=undefined;
    bunch.querySelector("canvas")?.remove();
    button.hidden=true;
  }
  async function update() {
    cancelAnimationFrame(frame);
    last=0;
    if (reduce.matches) { release(); return; }
    if (!ready() || loading) return;
    if (!riders) {
      loading=true;
      try {
        const {peloton}=await import("../../../marketing/src/scripts/peloton");
        if (!ready()) return;
        const canvas=document.createElement("canvas");
        const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,stencil:true});
        if (!gl) return;
        riders=peloton(canvas,gl);
        canvas.setAttribute("aria-hidden","true");
        canvas.addEventListener("webglcontextlost",release,{once:true});
        resize();
        bunch.append(canvas);
        button.hidden=false;
      } catch { release(); return; }
      finally { loading=false; }
    }
    frame=requestAnimationFrame(draw);
  }
  button.addEventListener("click",()=>{
    paused=!paused;
    button.textContent=paused ? "Play riders" : "Pause riders";
    button.classList.toggle("still",paused);
    void update();
  });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(([e])=>{inView=e.isIntersecting;void update()}).observe(stage);
  document.addEventListener("visibilitychange",update);
  reduce.addEventListener("change",()=>{paused=false;button.textContent="Pause riders";button.classList.remove("still");void update()});
  window.addEventListener("pagehide",()=>{inView=false;release()});
  window.addEventListener("pageshow",e=>{if(e.persisted){inView=true;paused=false;void update()}});
}
