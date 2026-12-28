import {
  CatmullRomCurve3, Color, Group, Mesh, MeshBasicMaterial,
  OrthographicCamera, PlaneGeometry, ShaderMaterial, SphereGeometry, TubeGeometry,
  Vector3, type Scene
} from "three";

// Heights are procedural and illustrate a pass. Both the contours and the
// route use this surface, so the switchbacks stay on the road as it turns.
function elevation(x:number,z:number) {
  const hill = (cx:number,cz:number,w:number,d:number)=>
    Math.exp(-(((x-cx)/w)**2+((z-cz)/d)**2));
  const fold = .3*Math.sin(x*1.6+z*1.5)+.21*Math.cos(z*3.9-.7*x)
    +.14*Math.sin(4.8*x+1.92*z)+.06*Math.sin(7.41*x-3.93*z);
  return (3.48*hill(1.1,-1.94,2.44,3.19)+2.18*hill(-2.5,-3.4,1.43,2.7)
    +1.37*hill(-3,.2,1.74,2.25)+1.8*hill(4.25,1.8,1.65,2.35)
    +.82*hill(-.15,3.63,2.2,1.2))*(1+fold*.18)+.07*fold;
}

export function terrain(stage:Scene) {
  const camera = new OrthographicCamera(-5.55,5.55,5.55,-5.55,.1,65);
  camera.position.set(0,10.8,15.7);
  camera.lookAt(0,.91,0);
  const map = new Group();
  stage.add(map);
  const land = new PlaneGeometry(13,14,222,224);
  land.rotateX(-Math.PI/2);
  const p=land.attributes.position;
  for(let i=0;i<p.count;i++) p.setY(i,elevation(p.getX(i),p.getZ(i)));
  land.computeVertexNormals();
  const rock = new ShaderMaterial({
    vertexShader: `
      varying vec3 vPoint, vNormal;
      void main(){
        vPoint=position;
        vNormal=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 vPoint, vNormal;
      void main(){
        float height=vPoint.y;
        float light=clamp(dot(normalize(vNormal),normalize(vec3(.8,.65,.22))),0.,1.);
        float level=height*15.;
        float spacing=abs(fract(level+.5)-.5);
        float width=max(.004,fwidth(level));
        float contour=1.-smoothstep(.22,1.05,spacing/width);
        float ridge=.38+.62*light;
        vec3 moss=mix(vec3(.006,.009,.006),vec3(.29,.36,.21),light*light*.76+height*.072);
        vec3 ink=vec3(.92,.9,.68)*ridge;
        vec3 fill=mix(moss,ink,contour*(.39+.4*light));
        float edge=smoothstep(0.,.6,height+.06)*(1.-smoothstep(4.1,5.5,length(vPoint.xz)));
        gl_FragColor=vec4(mix(vec3(.00518,.007,.00518),fill,edge),1.);
        #include <colorspace_fragment>
      }`
  });
  map.add(new Mesh(land,rock));
  const hairpins = [
    [-4.1,3.5],[-3.68,3.16],[-2.4,3.25],[-2,2.86],[-2.3,2.35],[-1.85,2.12],[-1.3,2.62],
    [-.6,2.72],[1,2.49],[1.74,2.19],[2.56,2.27],[2.75,1.95],[2.3,1.75],[.74,1.92],
    [-.47,1.88],[-.83,1.69],[-.58,1.49],[.82,1.57],[1.8,1.24],[2.04,1.07],[1.94,.88],
    [.2,1.03],[-.15,.88],[.11,.66],[1.73,.42],[2.24,.12],[2.05,-.12],[.95,.08],
    [.33,-.18],[.47,-.42],[1.61,-.6],[1.95,-.83],[1.86,-1.02],[1.36,-1.04],[.99,-1.29],[1.18,-1.65]
  ];
  const flat = new CatmullRomCurve3(hairpins.map(([x,z])=>new Vector3(x,0,z)));
  const route = new CatmullRomCurve3(flat.getPoints(480).map(v=>v.setY(elevation(v.x,v.z)+.05)));
  const stripe = new TubeGeometry(route,540,.04,7,false);
  const orange = new MeshBasicMaterial({color:0xff5216});
  const paper = new MeshBasicMaterial({color:0xfffae6});
  map.add(new Mesh(stripe,orange));
  const start = new Mesh(new SphereGeometry(.105,14,10),paper);
  const marker = new Mesh(new SphereGeometry(.15,22,15),paper);
  const light = new Mesh(new SphereGeometry(.25,18,12), new MeshBasicMaterial({
    color:new Color(0xff5629), transparent:true, opacity:.55
  }));
  route.getPointAt(0,start.position);
  map.add(start,marker,light);
  return {
    camera,
    pose(t:number) {
      map.rotation.y = (1-t)*.68-.17;
      // The shared animation clock already eases in and out.
      stripe.setDrawRange(0,Math.floor(t*540)*7*6);
      route.getPointAt(t,marker.position);
      light.position.copy(marker.position);
    },
    dispose(){}
  };
}
