// Build a separate alpha matte for the animated wordmark. The road photograph
// stays untouched. Each ellipse marks the crown of a tree in plate coordinates.
// An irregular boundary follows the highlights along the outermost branches.
import sharp from "sharp";
const {data,info:{width,height}}=await sharp("assets/bends.png").removeAlpha().raw().toBuffer({resolveWithObject:true});
const crowns=[
  // The near pines left of the upper hairpin
  [123,480,39,70,34],[143,545,69,70,30],[191,500,33,44,29],[331,596,41,46,44],
  [413,367,20,45,56],[430,404,37,34,43],
  [640,539,41,37,40],[675,572,44,49,45],
  // Crowns on either side of the central bend
  [729,452,21,22,43],[861,578,48,52,58],
  [955,208,42,32,64],
  [1073,551,45,50,60],[1123,602,50,53,57],
  // Upper road and right slope
  [1258,76,45,54,47],[1495,189,33,33,49],[1543,181,52,52,45],
  [1350,312,32,41,54],[1565,351,55,56,38],
  [339,190,25,44,44],[303,177,26,44,40],[607,82,47,72,52],
];
const matte=Buffer.alloc(width*height,255);
const limit=x=>Math.max(0,Math.min(1,x));
for(const [cx,cy,rx,ry,green] of crowns) {
  for (let y=Math.max(0,cy-2*ry);y<Math.min(height,cy+2*ry);y++){
    for(let x=Math.max(0,cx-2*rx);x<Math.min(width,cx+2*rx);x++) {
      const k=y*width+x;
      const d=Math.hypot((x-cx)/rx,(y-cy)/ry);
      const g=data[k*3+1],b=data[k*3+2];
      const leaf=(g-b)/green;
      const core=limit((.76-d)*12);
      const branches=limit((leaf - .35 - (d-.8)*2.2)*5)*limit((1.39-d)*12);
      matte[k]=Math.min(matte[k],Math.round(255*(1-Math.max(core,branches))));
    }
  }
}
await sharp({create:{width,height,channels:3,background:"white"}}).joinChannel(matte,{raw:{width,height,channels:1}}).png({palette:true,colours:48}).toFile("public/images/crowns.png");
