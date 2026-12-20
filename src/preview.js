// Keep the source on the GPU while the user draws into a separate alpha texture.
// For browsers without WebGL, use the same image/mask coordinates in Canvas 2D.
function paint(c,image,x,y,w,h,mask,matte,liveImage,liveMask,removed){
  c.clearRect(0,0,c.canvas.width,c.canvas.height);
  if(!image)return;
  c.save();
  c.imageSmoothingEnabled=w/image.width<5;
  if(matte){
    c.fillStyle="white";
    c.fillRect(x,y,w,h);
    c.globalCompositeOperation="destination-in";
    c.drawImage(mask||image,x,y,w,h);
  }else{
    c.drawImage(image,x,y,w,h);
    if(mask){
      c.globalCompositeOperation=removed?"destination-out":"destination-in";
      c.drawImage(mask,x,y,w,h);
    }
  }
  c.restore();
}
function pipeline(gl) {
  const program = gl.createProgram();
  function attach(type, src) {
    const shader = gl.createShader(type);
    try{
      gl.shaderSource(shader, "#version 300 es\n" + src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }finally{gl.deleteShader(shader)}
  }
  try{
    attach(gl.VERTEX_SHADER, `out vec2 uv;
    uniform vec4 rect;
    void main(){
      uv=vec2(gl_VertexID & 1,gl_VertexID >> 1);
      vec2 p=rect.xy+uv*rect.zw;
      gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
    }`);
    attach(gl.FRAGMENT_SHADER, `precision highp float;
    in vec2 uv;
    uniform sampler2D source, selection;
    uniform bool masked, matte, removed;
    out vec4 pixel;
    void main(){
      vec4 color=texture(source,uv);
      float a=texture(selection,uv).a;
      if(removed)a=1.-a;
      pixel=matte?vec4(masked?a:color.a):color*(masked?a:1.);
    }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  }catch(err){gl.deleteProgram(program);throw err}
  gl.useProgram(program);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const uniform = name => gl.getUniformLocation(program, name);
  const textures=[];
  let uploads=0,draws=0;
  function texture(name, unit) {
    const object=gl.createTexture();
    textures.push(object);
    gl.uniform1i(uniform(name), unit);
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, object);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    let last,width=1,height=1,nearest=false;
    return (image,dirty,exact) => {
      if(!image){
        if(last){
          gl.activeTexture(gl.TEXTURE0+unit);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          last=null;width=height=1;
        }
        return;
      }
      if(!dirty&&last===image&&nearest===exact)return;
      gl.activeTexture(gl.TEXTURE0+unit);
      if(nearest!==exact){
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,exact?gl.NEAREST:gl.LINEAR);
        nearest=exact;
      }
      if(last!==image||dirty){
        uploads++;
        if(width===image.width&&height===image.height)
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
        else
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
        last=image;width=image.width;height=image.height;
      }
    };
  }
  const source = texture("source", 0), selection = texture("selection", 1);
  const rect = uniform("rect"), masked = uniform("masked"), matte = uniform("matte"), inverseMask=uniform("removed");
  return {
    stats:()=>({uploads,draws}),
    draw(image,x,y,w,h,mask,showMask,liveImage,liveMask,removed) {
      const canvas=gl.canvas;
      gl.clear(gl.COLOR_BUFFER_BIT);
      const exact=image&&w/image.width>=5;
      source(image,liveImage,exact);
      selection(mask,liveMask,exact);
      if(!image||!canvas.width||!canvas.height)return;
      gl.uniform1i(inverseMask,removed?1:0);
      gl.uniform1i(masked, mask ? 1 : 0);
      gl.uniform1i(matte, showMask ? 1 : 0);
      gl.uniform4f(rect, x / canvas.width, y / canvas.height, w / canvas.width, h / canvas.height);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      draws++;
    },
    dispose(){
      for(const texture of textures)gl.deleteTexture(texture);
      gl.useProgram(null);
      gl.deleteProgram(program);
    }
  };
}
export function previewRenderer(canvas,redraw,useGPU=true) {
  const gl = useGPU&&canvas.getContext("webgl2", { alpha:true, premultipliedAlpha:true, antialias:false });
  if(!gl){
    const c=canvas.getContext("2d");
    return (...args)=>paint(c,...args);
  }
  let gpu=pipeline(gl),limit=gl.getParameter(gl.MAX_TEXTURE_SIZE),small;
  function lost(e){e.preventDefault();gpu=null}
  function restore(){gpu=pipeline(gl);limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);redraw()}
  canvas.addEventListener("webglcontextlost",lost);
  canvas.addEventListener("webglcontextrestored",restore);
  const draw=(image,...args)=>{
    if(!gpu)return;
    if(image&&(image.width>limit||image.height>limit)){
      // Downsample for this viewport only. Full artwork is retained for editing/export.
      if(!small)small=document.createElement("canvas");
      if(small.width!==canvas.width)small.width=canvas.width;
      if(small.height!==canvas.height)small.height=canvas.height;
      paint(small.getContext("2d"),image,...args);
      gpu.draw(small,0,0,small.width,small.height,null,false,true,false);
    }else{
      small=null;
      gpu.draw(image,...args);
    }
  };
  draw.stats=()=>gpu?.stats();
  draw.dispose=()=>{
    canvas.removeEventListener("webglcontextlost",lost);
    canvas.removeEventListener("webglcontextrestored",restore);
    gpu?.dispose();gpu=small=null;
  };
  return draw;
}
