import {
  BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight,
  DoubleSide, DynamicDrawUsage, EqualStencilFunc, HemisphereLight, IncrementStencilOp,
  InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera,
  Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3, WebGLRenderer
} from "three";
import { crankAngle, lap, TAU } from "./crank";

// The road was surveyed in pixels on the original 1672 × 941 plate.
// Project the centre line onto the ground before measuring spacing and turns.
const W = 1672, H = 941, pitch = .55, distance = 78, focal = 28.5 * distance;
const cos = Math.cos(pitch), sin = Math.sin(pitch);
const road = new CatmullRomCurve3([
  [645,1080], [678,989], [717,910], [750,868], [796,836], [853,815],
  [936,800], [1042,789], [1156,776], [1224,761], [1276,735],
  [1312,701], [1330,663], [1332,614], [1315,566], [1282,530],
  [1238,503], [1171,476], [1099,461], [985,449], [898,435],
  [821,415], [761,386], [720,351], [698,310], [697,273], [710,238],
  [739,207], [790,178], [853,155], [933,135], [1014,114], [1079,90],
  [1120,65], [1154,32], [1179,-10], [1200,-70], [1210,-135]
].map(([u,v]) => {
  const z = (v-H/2)*distance / (focal*cos + (v-H/2)*sin);
  return new Vector3((u-W/2)*(distance-z*sin)/focal, 0, z);
}));
road.arcLengthDivisions = 1000;
const length = road.getLength();

// All dimensions below are metres. Local -Z is forward. A part is baked
// once and reused by every rider, including the articulated leg segments.
type Point = [number, number, number];
const up = new Vector3(0, 1, 0);
const ink = 0x111921, carbon = 0x21222a, skin = 0xc27c54, chalk = 0xfff9ea;
function part(build: (
  oval:(p: Point, radii: Point, color: number, tilt?: number) => void,
  tube:(a: Point, b: Point, r: number, color: number, end?:number) => void,
  hoop:(p: Point, r:number, section:number, color:number) => void,
) => void) {
  const vertices: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
  function add(g: BufferGeometry, c: number) {
    const offset = vertices.length/3, rgb = new Color(c);
    const pos = g.getAttribute("position"), n = g.getAttribute("normal");
    for(let i=0; i<pos.count; i++){
      vertices.push(pos.getX(i),pos.getY(i),pos.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(rgb.r,rgb.g,rgb.b);
    }
    for (const index of g.index!.array) indices.push(index+offset);
    g.dispose();
  }
  build(
    ([x,y,z], [rx,ry,rz], color, angle=0) => {
      add(new SphereGeometry(1,10,7).scale(rx,ry,rz).rotateX(angle).translate(x,y,z),color);
    },
    (a,b,r,color,end=r) => {
      const v = new Vector3(...b).sub(new Vector3(...a));
      const tube = new CylinderGeometry(end,r,v.length(),7);
      tube.applyQuaternion(new Quaternion().setFromUnitVectors(up,v.normalize()));
      add(tube.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),color);
    },
    ([x,y,z],radius,thickness,color) => {
      add(new TorusGeometry(radius,thickness,6,30).rotateY(Math.PI/2).translate(x,y,z),color);
    }
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position",new BufferAttribute(Float32Array.from(vertices),3));
  geometry.setAttribute("normal",new BufferAttribute(Float32Array.from(normals),3));
  geometry.setAttribute("color",new BufferAttribute(Float32Array.from(colors),3));
  geometry.setIndex(indices);
  return geometry;
}

function cycle() {
  return part((oval,tube,hoop)=>{
    const rear:Point = [0,.34,.42], front:Point = [0,.34,-.58];
    const crank:Point = [0,.27,0], saddle:Point = [0,.96,.2], head:Point = [0,.83,-.445];
    for (const centre of [rear,front]) {
      hoop(centre,.322,.022,ink);
      hoop(centre,.298,.014,carbon);
      for(let j=0;j<8;j++){
        const angle = TAU*j/8;
        tube(centre,[0,.34+.29*Math.cos(angle),centre[2]+.29*Math.sin(angle)],.003,0x696962);
      }
    }
    tube(crank,saddle,.023,ink); tube(rear,crank,.018,ink);
    tube(rear,[0,.79,.15],.015,ink); tube(crank,[0,.69,-.47],.034,carbon);
    tube([0,.82,.16],head,.022,carbon); tube(head,front,.023,ink);
    tube(head,[0,.9,-.55],.018,ink); tube([-.209,.9,-.55],[.209,.9,-.55],.019,ink);
    hoop([.07,.27,0],.099,.015,ink);
    oval(saddle,[.08,.036,.145],ink);
    oval([0,1.029,.129],[.183,.136,.18],ink);
    oval([0,1.21,-.373],[.076,.129,.078],skin,.55);
    // Head, wraparounds and the long vents in the helmet.
    oval([0,1.252,-.492],[.102,.141,.121],skin,.55);
    oval([0,1.251,-.557],[.115,.055,.087],ink);
    oval([0,1.358,-.469],[.132,.117,.189],chalk,.18);
    for (const s of [-1,1]) {
      tube([s*.206,.9,-.55],[s*.206,.93,-.664],.022,ink);
      tube([s*.206,.927,-.653],[s*.206,.799,-.61],.018,ink);
      tube([s*.206,.799,-.61],[s*.206,.799,-.54],.018,ink);
      tube([s*.235,1.017,-.326],[s*.201,.944,-.621],.052,skin,.033);
      oval([s*.202,.932,-.621],[.044,.042,.076],ink);
      oval([s*.054,1.453,-.487],[.016,.014,.102],carbon,.16);
      oval([s*.10,1.412,-.477],[.014,.016,.082],carbon,.16);
    }
  });
}
function jersey() {
  return part((oval,tube)=>{
    oval([0,1.113,-.102],[.194,.141,.32],0xffffff,.39);
    oval([0,1.191,-.28],[.237,.147,.155],0xffffff,.38);
    for(const s of [-1,1]){
      tube([s*.163,1.208,-.253],[s*.232,1.018,-.326],.082,0xffffff,.057);
      oval([s*.186,1.204,-.264],[.078,.081,.083],0xffffff);
    }
  });
}
const thigh = () => part((oval,tube)=>{
  tube([0,0,0],[0,.73,0],.098,ink,.071);
  tube([0,.72,0],[0,1,0],.07,skin,.052);
  oval([0,1,0],[.055,.12,.058],skin);
});
const shin = () => part((oval,tube)=>{
  tube([0,0,0],[0,.63,0],.051,skin,.038);
  oval([0,.31,.012],[.061,.23,.059],skin);
  tube([0,.57,0],[0,1,0],.046,chalk,.037);
});
const shoe = () => part((oval,tube)=>{
  oval([0,0,-.068],[.057,.047,.134],chalk,-.09);
  tube([0,0,-.06],[0,-.035,-.068],.05,ink);
});

const jerseys = [0xff4816,0xfff5d8,0x172b33,0xd7ecff,0xff6b32,0x151b24,0xeee7d2,0xce2e14,0xffefe0,0xedac22];
// Stagger the wheels rather than placing the whole field on parallel rails.
const group = [
  [0, .28], [2.4,.42,-.43], [4.8,.59,-.3], [7.2,.8,-.04,-.83],
  [9.7,.62,-.38], [12.1,.72,-.25], [14.7,.33,-.64], [17.4,.25], [20.4,.04],
  [29.1,.38], [31.6,.11,-.78], [34.1,.68,-.34], [36.7,.46,-.43],
  [39.2,.48], [46.9,-.14], [49.3,.29,-.6], [51.9,.49,-.47], [54.4,.22],
  [57.1,.22,-.6], [60,.005], [68.7,.25], [71.1,.48,-.42], [74.1,.13],
];
const cyclists = group.flatMap(([gap,...lanes],row)=>lanes.map((lane,i)=>({
  gap:gap+i*.38, lane, phase:(row*2.19+i*3.9)%TAU,
  color:new Color(jerseys[(row*3+i)%jerseys.length]), turns: (row+i)%4+27,
})));

export function peloton(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
  const renderer = new WebGLRenderer({canvas,context:gl,alpha:true,antialias:true,stencil:true});
  const stage = new Scene();
  const camera = new PerspectiveCamera(360/Math.PI*Math.atan(H/(2*focal)),W/H,1,155);
  camera.position.set(0,distance*cos,distance*sin);
  camera.lookAt(0,0,0);
  const sun = new DirectionalLight(0xfff0d1,2.15);
  sun.position.set(-1,1.45,-.7);
  stage.add(new HemisphereLight(0xf6f9ff,0x877b72,1.62), sun);
  const paint = new MeshStandardMaterial({vertexColors:true, roughness:.83});
  const shade = new MeshBasicMaterial({
    color:0x0c111b, opacity:.51, transparent:true, depthWrite:false, side:DoubleSide,
    stencilWrite:true, stencilRef:0, stencilFunc:EqualStencilFunc, stencilZPass:IncrementStencilOp,
  });
  // Project actual animated silhouettes onto the road. Stencil keeps overlapping
  // spokes, riders and frames from darkening the same asphalt twice.
  const projection = new Matrix4().set(1,.69,0,0, 0,0,0,.001, 0,.483,1,0, 0,0,0,1);
  const batches: InstancedMesh[] = [];
  function batch(geometry:BufferGeometry, count=cyclists.length) {
    const body = new InstancedMesh(geometry,paint,count);
    const shadow = new InstancedMesh(geometry,shade,count);
    shadow.matrixAutoUpdate = false;
    shadow.matrix.copy(projection);
    shadow.instanceMatrix = body.instanceMatrix;
    body.instanceMatrix.setUsage(DynamicDrawUsage);
    for(const mesh of [body,shadow]) {
      mesh.frustumCulled = false;
      stage.add(mesh);
      batches.push(mesh);
    }
    return body;
  }
  const bike=batch(cycle()), kit=batch(jersey());
  const count=cyclists.length*2;
  const upper=batch(thigh(),count), lower=batch(shin(),count), foot=batch(shoe(),count);
  const root = new Object3D(), segment = new Object3D();
  const p = new Vector3(), direction = new Vector3(), ahead = new Vector3();
  const hip = new Vector3(), knee = new Vector3(), ankle = new Vector3();
  const axis = new Vector3(), scratch = new Color();

  function limb(mesh:InstancedMesh, index:number, a:Vector3, b:Vector3) {
    axis.subVectors(b,a);
    segment.position.copy(a);
    segment.scale.set(1,axis.length(),1);
    segment.quaternion.setFromUnitVectors(up,axis.normalize());
    segment.updateMatrix();
    mesh.setMatrixAt(index,segment.matrix.premultiply(root.matrix));
  }
  function render(time:number){
    const progress = time/lap, phase = TAU*progress;
    cyclists.forEach(({gap,lane,phase:offset,color,turns},i)=>{
      const d = (progress*length+40-gap+.26*Math.sin(phase+offset)+length)%length;
      const t = d/length;
      road.getPointAt(t,p);
      road.getTangentAt(t,direction);
      road.getTangentAt(Math.min(1,t+.018),ahead);
      const drift = lane+.085*Math.sin(phase*2+offset);
      root.position.set(p.x-direction.z*drift,0,p.z+direction.x*drift);
      const pedal = crankAngle(phase, turns) + offset;
      const turn = direction.z*ahead.x-direction.x*ahead.z;
      root.rotation.set(0,Math.atan2(-direction.x,-direction.z),-.022*Math.cos(pedal)+turn*.48,"YXZ");
      root.updateMatrix();
      bike.setMatrixAt(i,root.matrix);
      kit.setMatrixAt(i,root.matrix);
      const light = .86+.19*Math.sin(p.x*2.6-p.z*1.65)+.08*Math.sin(p.z*4.5);
      kit.setColorAt(i,scratch.copy(color).multiplyScalar(light));
      bike.setColorAt(i,scratch.setScalar(light));

      // Two-link inverse kinematics. The ankles follow opposite cranks,
      // so the knee flexes rather than scaling or swinging the entire leg.
      for (let j=0;j<2;j++){
        const side=j?1:-1, index=i*2+j;
        hip.set(side*.102,1.015,.146);
        ankle.set(side*.102,.353+side*.172*Math.cos(pedal),.063+side*.172*Math.sin(pedal));
        const dy=ankle.y-hip.y, dz=ankle.z-hip.z;
        const span=Math.hypot(dy,dz);
        const bend=Math.sqrt(Math.max(0,.436**2-(span/2)**2))/span;
        knee.lerpVectors(hip,ankle,.5);
        knee.y-=dz*bend; knee.z+=dy*bend;
        limb(upper,index,hip,knee);
        limb(lower,index,knee,ankle);
        segment.scale.setScalar(1); segment.rotation.set(0,0,0);
        segment.position.copy(ankle); segment.updateMatrix();
        foot.setMatrixAt(index,segment.matrix.premultiply(root.matrix));
      }
    });
    for (const mesh of [bike,kit,upper,lower,foot]) mesh.instanceMatrix.needsUpdate=true;
    kit.instanceColor!.needsUpdate = bike.instanceColor!.needsUpdate = true;
    renderer.render(stage,camera);
  }
  return {
    render,
    // Only draw the visible part of the plate. In portrait that can save
    // three quarters of the framebuffer without moving a single rider.
    resize(width:number, left=0, top=0, visibleWidth=width, visibleHeight=width*H/W) {
      const height = width*H/W;
      const ratio = Math.min(2, window.devicePixelRatio, 2800/width);
      camera.setViewOffset(width, height, left, top, visibleWidth, visibleHeight);
      camera.updateProjectionMatrix();
      Object.assign(canvas.style, {
        left: left+"px", top: top+"px", width: visibleWidth+"px", height: visibleHeight+"px"
      });
      renderer.setSize(Math.round(visibleWidth*ratio), Math.round(visibleHeight*ratio), false);
    },
    dispose() {
      for(const mesh of batches) mesh.dispose();
      for(const mesh of [bike,kit,upper,lower,foot]) mesh.geometry.dispose();
      paint.dispose(); shade.dispose(); renderer.dispose();
    },
  };
}
