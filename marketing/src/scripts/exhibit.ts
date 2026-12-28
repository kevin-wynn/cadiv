import { Mesh, Scene, WebGLRenderer, type OrthographicCamera } from "three";

type Model = {
  camera: OrthographicCamera;
  pose(progress: number): void;
  dispose(): void;
};
type Factory = (stage: Scene, renderer: WebGLRenderer) => Model;

export function exhibit(canvas:HTMLCanvasElement, gl:WebGL2RenderingContext, factory:Factory) {
  const renderer = new WebGLRenderer({canvas,context:gl,antialias:true,alpha:true});
  const stage = new Scene();
  const model = factory(stage,renderer);
  return {
    resize(width:number) {
      const side = Math.min(1720,Math.round(width*Math.min(devicePixelRatio,2)));
      renderer.setSize(side,side,false);
    },
    render(t:number) {
      model.pose(t);
      renderer.render(stage,model.camera);
    },
    dispose() {
      stage.traverse(node=>{
        if(node instanceof Mesh) {
          node.geometry.dispose();
          const materials=Array.isArray(node.material)?node.material:[node.material];
          materials.forEach(mat=>mat.dispose());
        }
      });
      model.dispose();
      renderer.dispose();
    }
  };
}
