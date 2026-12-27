// Import only static geometry. Never mount an SVG document in the editor.
// Rasterizing once keeps saved projects portable across the browser and CLI.
const ns="http://www.w3.org/2000/svg";
const shapes=new Set("svg g path rect circle ellipse line polyline polygon title desc defs linearGradient radialGradient stop".split(" "));
const attrs=new Set(("id width height viewBox preserveAspectRatio x y x1 x2 y1 y2 cx cy r rx ry fx fy d points transform "+
  "fill fill-opacity fill-rule stroke stroke-width stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity "+
  "stroke-dasharray stroke-dashoffset opacity color offset stop-opacity stop-color gradientUnits gradientTransform spreadMethod").split(" "));

export async function svgFrame(file){
 if(file.size>2*1024*1024)throw Error("SVG exceeds 2 MiB");
 const text=await file.text();
 if(/<!DOCTYPE|<!ENTITY|<\?(?!xml\s)/i.test(text))throw Error("Unsupported SVG declaration");
 const doc=new DOMParser().parseFromString(text,"image/svg+xml"),root=doc.documentElement;
 if(root.localName!=="svg"||root.namespaceURI!==ns)throw Error("Invalid SVG");
 const nodes=doc.getElementsByTagName("*");
 if(nodes.length>4096)throw Error("SVG exceeds 4096 elements");
 for(const node of nodes){
   if(node.namespaceURI!==ns||!shapes.has(node.localName)||node!==root&&node.localName==="svg")
     throw Error("Unsupported SVG element "+node.localName);
   for(const {name,value} of node.attributes){
     if(node===root){
       if(name==="xmlns"&&value===ns)continue;
       if(name==="xmlns:xlink"&&value==="http://www.w3.org/1999/xlink")continue;
       if(name==="version"&&["1.0","1.1","2.0"].includes(value))continue;
     }
     if(!attrs.has(name)||/[\\]|\/\*/.test(value)||/url\s*\(/i.test(value)&&!/^url\(#[\w.-]+\)$/.test(value))
       throw Error("Unsupported SVG attribute "+name);
   }
 }
 const view=root.getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number);
 if(view&&(view.length!==4||!view.every(Number.isFinite)||view[2]<=0||view[3]<=0))throw Error("Invalid SVG viewBox");
 function size(k,fallback){
   const value=root.getAttribute(k);
   if(value==null||value==="100%")return Math.ceil(fallback);
   return /^\d+(?:\.\d+)?(?:px)?$/.test(value)?Math.ceil(parseFloat(value)):NaN;
 }
 const w=size("width",view?.[2]),h=size("height",view?.[3]);
 if(!w||!h||w>16384||h>16384||w*h>16777216)throw Error("SVG needs pixel dimensions or viewBox up to 16 MP");
 root.setAttribute("width",w);root.setAttribute("height",h);
 const blob=new Blob([new XMLSerializer().serializeToString(root)],{type:"image/svg+xml"});
 const url=URL.createObjectURL(blob),image=new Image(),canvas=document.createElement("canvas");
 try{
   image.src=url;
   await image.decode();
   canvas.width=w;canvas.height=h;
   canvas.getContext("2d").drawImage(image,0,0,w,h);
   return canvas.toDataURL();
 }finally{URL.revokeObjectURL(url);canvas.width=0}
}
