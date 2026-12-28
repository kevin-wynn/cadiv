// Both pieces use a finite movement. Keep the final composition in the HTML
// and skip the WebGL bundle altogether when the reader wants less motion.
export function mountModel(root:HTMLElement) {
  const holder=root.querySelector<HTMLElement>(".model-view")!;
  const button=root.querySelector("button")!;
  const isMap=root.dataset.model==="terrain";
  const reduce=matchMedia("(prefers-reduced-motion: reduce), print");
  const events=new AbortController();
  const options={signal:events.signal};
  let model: ReturnType<typeof import("./exhibit").exhibit> | undefined;
  let visible=false, loading=false, failed=false;
  let frame=0, last=0, progress=0, goal=1;
  const enabled = ()=>visible && !failed && !document.hidden && !reduce.matches && !events.signal.aborted;
  const draw = ()=>model?.render(progress*progress*(3-2*progress));

  function animate(now:number) {
    frame=0;
    if(!enabled() || !model) return;
    const step=last ? Math.min(95,now-last)/(isMap ? 4500 : 2150) : 0;
    last=now;
    progress += Math.sign(goal-progress)*Math.min(Math.abs(goal-progress),step);
    draw();
    if(progress!==goal) frame=requestAnimationFrame(animate);
  }
  function resize(){
    if(!enabled() || !model) return;
    model.resize(holder.clientWidth);
    draw();
  }
  function reset() {
    cancelAnimationFrame(frame);
    model?.dispose();
    model=undefined;
    holder.querySelector("canvas")?.remove();
    button.hidden=true;
    progress=last=frame=0;
    goal=1;
    if(!isMap) button.querySelector("span")!.textContent="Split cassette";
  }
  async function update(){
    cancelAnimationFrame(frame);
    last=frame=0;
    if(!enabled() || loading) return;
    if(!model){
      loading=true;
      try{
        const canvas=document.createElement("canvas");
        const gl=canvas.getContext("webgl2",{alpha:true,antialias:true});
        if(!gl) { failed=true; return; }
        const [{exhibit},factory] = await Promise.all([
          import("./exhibit"),
          isMap ? import("./terrain").then(m=>m.terrain) : import("./cassette").then(m=>m.cassette)
        ]);
        if(!enabled()) return;
        model=exhibit(canvas,gl,factory);
        canvas.setAttribute("aria-hidden","true");
        canvas.addEventListener("webglcontextlost",()=>{failed=true;reset();},{once:true});
        resize();
        holder.append(canvas);
        button.hidden=false;
      }catch{
        failed=true;
        reset();
        return;
      }finally{loading=false;}
    }else resize();
    if(progress!==goal) frame=requestAnimationFrame(animate);
  }
  const sight=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    void update();
  });
  const size=new ResizeObserver(resize);
  size.observe(holder);
  sight.observe(root);
  button.addEventListener("click",()=>{
    if(isMap) {
      // The map has some empty space above the summit and below the start.
      // Recenter only when scrolling has taken the route out of view.
      const {top,bottom,height}=holder.getBoundingClientRect();
      if(top < -.15*height || bottom > innerHeight+.15*height) {
        holder.scrollIntoView({block:"center",inline:"nearest"});
      }
      progress=0;
    }else{
      goal=goal ? 0 : 1;
      button.querySelector("span")!.textContent=goal ? "Split cassette" : "Assemble cassette";
    }
    void update();
  },options);
  reduce.addEventListener("change",()=>{reset(); void update();},options);
  document.addEventListener("visibilitychange",update,options);
  window.addEventListener("pageshow",update,options);
  const dispose=()=>{events.abort(); sight.disconnect(); size.disconnect(); reset();};
  document.addEventListener("astro:before-swap",dispose,options);
  window.addEventListener("pagehide",event=>{if(!event.persisted)dispose();},options);
}
