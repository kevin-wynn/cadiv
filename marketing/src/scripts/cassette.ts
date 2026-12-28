import {
  AmbientLight, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group,
  MathUtils, Mesh, MeshStandardMaterial, OrthographicCamera, Path, PMREMGenerator, Shape,
  TorusGeometry, type Scene, type WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

const tau = Math.PI*2;
const polar = (radius:number, angle:number) =>
  [radius*Math.cos(angle), radius*Math.sin(angle)] as const;

// The pitch stays constant from one gear to the next. The smaller sprockets
// have just enough space for the hub and the root of each tooth.
function sprocket(teeth:number, radius:number) {
  const outline = new Shape();
  const pitch = tau/teeth;
  const root = radius-.18;
  outline.moveTo(...polar(root,-pitch*.5));
  for (let i=0;i<teeth;i++) {
    const a = pitch*i;
    outline.quadraticCurveTo(...polar(root,a-pitch*.29), ...polar(root+.057,a-pitch*.237));
    outline.lineTo(...polar(radius-.023,a-pitch*.167));
    outline.lineTo(...polar(radius,a-pitch*.1));
    outline.lineTo(...polar(radius,a+pitch*.11));
    outline.lineTo(...polar(radius-.035,a+pitch*.18));
    outline.lineTo(...polar(root+.055,a+pitch*.25));
    outline.quadraticCurveTo(...polar(root,a+pitch*.29),...polar(root,a+pitch*.5));
  }
  const hub = new Path();
  hub.absarc(0,0,1.037,0,tau,false);
  outline.holes.push(hub);
  const outside = root-.235;
  if(outside>1.5) {
    const holes = teeth>21 ? 6 : 9;
    for (let i=0;i<holes;i++) {
      const a = i*tau/holes;
      const span = tau/holes;
      const cut = new Path();
      const inner = 1.267;
      cut.moveTo(...polar(inner,a+.16*span));
      cut.quadraticCurveTo(...polar(inner,a+.1*span),...polar(inner+.08,a+.14*span));
      cut.lineTo(...polar(outside-.14,a+.29*span));
      cut.quadraticCurveTo(...polar(outside,a+.32*span),...polar(outside,a+.42*span));
      cut.absarc(0,0,outside,a+.42*span,a+.972*span,false);
      cut.quadraticCurveTo(...polar(outside,a+1.05*span),...polar(outside-.134,a+.965*span));
      cut.lineTo(...polar(inner+.09,a+.728*span));
      cut.quadraticCurveTo(...polar(inner,a+.69*span),...polar(inner,a+.61*span));
      cut.absarc(0,0,inner,a+.61*span,a+.16*span,true);
      outline.holes.push(cut);
    }
  }
  return new ExtrudeGeometry(outline, {
    depth:.076, steps:1, bevelEnabled:true, bevelSegments:1,
    bevelThickness:.014, bevelSize:.016, curveSegments:5,
  });
}

export function cassette(stage:Scene, renderer:WebGLRenderer) {
  const camera = new OrthographicCamera(-5.6,5.6,5.6,-5.6,.1,60);
  camera.position.z=25;
  const studio = new RoomEnvironment();
  const pmrem = new PMREMGenerator(renderer);
  const reflections = pmrem.fromScene(studio,.018,.1,40,{size:128});
  stage.environment = reflections.texture;
  stage.environmentIntensity = .65;
  studio.dispose();
  pmrem.dispose();
  const wheel = new Group(), assembly = new Group();
  assembly.add(wheel);
  const main = new DirectionalLight(0xfff5dc,1.25);
  main.position.set(1,5,3);
  const edge = new DirectionalLight(0xffddbc,3.15);
  edge.position.set(4,2,-2);
  stage.add(main,edge,new AmbientLight(0xffede5,.27),assembly);

  const black = new MeshStandardMaterial({color:0x211f1c,metalness:.87,roughness:.32,side:DoubleSide});
  const enamel = new MeshStandardMaterial({color:0xfa3f08,metalness:.3,roughness:.29});
  const silver = new MeshStandardMaterial({color:0xece8e2,metalness:.93,roughness:.2});
  const ratios=[32,28,25,22,20,18,16,14,13,12,11];
  const gears = ratios.map((teeth,i)=>{
    const cog = new Group();
    const r=teeth*.151;
    const face = new MeshStandardMaterial({
      color: new Color(0xbec2bf).multiplyScalar(.34 + i*.027),
      metalness:.89,roughness:.29,
    });
    // A lathe leaves concentric tool marks. Ray-like highlights sweep
    // across the machined face as the assembly seats on the hub.
    const spacing = { value: 0 };
    const nextRadius = (ratios[i+1] || 7) * .151;
    face.onBeforeCompile = shader=>{
      shader.uniforms.clearance=spacing;
      shader.vertexShader = "varying vec2 vCog;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\nvCog=position.xy;");
      shader.fragmentShader = "varying vec2 vCog;\nuniform float clearance;\n" + shader.fragmentShader.replace(
        "#include <opaque_fragment>", `
          float r = length(vCog);
          float a = atan(vCog.y,vCog.x);
          float cut = sin(a*2.+1.6 + clearance*.7);
          float polish = .37+.21*cut+1.23*pow(abs(cut),12.);
          float ambient = smoothstep(-.36,.11,r-${nextRadius.toFixed(4)});
          float grain = sin(114.*r)+.5*cos(172.*r);
          outgoingLight *= (polish+.042*grain)*mix(.17+.83*ambient,1.,.63*clearance);
          #include <opaque_fragment>`);
    };
    face.customProgramCacheKey = () => String(teeth);
    cog.userData.spacing=spacing;
    cog.add(new Mesh(sprocket(teeth,r), [face,silver]));
    const ring = new Mesh(new TorusGeometry(r-.273,.012,5,teeth*5),black);
    ring.position.z=.091;
    if(teeth>13)cog.add(ring);
    const spacer = new Mesh(new CylinderGeometry(1.11,1.11,.145,64,1,true),black);
    spacer.rotation.x=Math.PI/2;
    spacer.position.z=-.084;
    cog.add(spacer);
    if(teeth>21) {
      for(let n=0;n<6;n++){
        const pin=new Mesh(new CylinderGeometry(.059,.059,.124,12),black);
        pin.rotation.x=Math.PI/2;
        pin.position.set(...polar(r-.319,n*tau/6+.196),.039);
        cog.add(pin);
      }
    }
    wheel.add(cog);
    return cog;
  });
  const lock = new Group();
  const band=new Shape();
  band.absarc(0,0,1.09,0,tau,false);
  const spline = new Path();
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    if(i===0)spline.moveTo(.71,0);
    else spline.lineTo(...polar(.71,a));
    spline.lineTo(...polar(.71,a+.24));
    spline.lineTo(...polar(.815,a+.24));
    spline.lineTo(...polar(.815,a+.52));
  }
  spline.closePath();
  band.holes.push(spline);
  lock.add(new Mesh(new ExtrudeGeometry(band, {depth:.15,curveSegments:32,bevelSize:.012,bevelThickness:.01,bevelSegments:1}),black));
  const gasket = new Mesh(new TorusGeometry(.973,.078,14,96),enamel);
  gasket.position.z=.165;
  const bore = new Mesh(new CylinderGeometry(.84,.84,1.95,64,1,true),black);
  bore.rotation.x=Math.PI/2;
  bore.position.z=-.935;
  lock.add(gasket,bore);
  wheel.add(lock);
  return {
    camera,
    pose(t:number) {
      // Each cog travels along the axle and settles onto its own spacer.
      assembly.rotation.set(-.44, -.98 + t*.28, -.44,"ZXY");
      assembly.position.x=.08;
      const squeeze = (x:number) => 1-MathUtils.smoothstep(x,0,1);
      for(const [i,cog] of gears.entries()) {
        const space=squeeze((t-i*.035)*1.65);
        cog.userData.spacing.value=space;
        cog.position.z=(i-4)*(.236+.395*space);
        cog.rotation.z=i*.18+space*1.1;
      }
      lock.position.z=gears[10].position.z+.1+.76*squeeze((t-.61)*2.6);
      wheel.rotation.z=2.55*t;
    },
    dispose(){ reflections.dispose(); }
  };
}
