// Reuse tiny cropped previews across inspector rebuilds. Decode off-screen
// artwork one at a time, without retaining full-page images for hidden layers.
export function thumbnailCache(cache) {
  const items=new Map();
  let loading=false;
  function paint(entry,image) {
    const {canvas,box}=entry;
    const c=canvas.getContext("2d");
    const {x,y,width,height}=box||{x:0,y:0,width:image.width,height:image.height};
    const s=Math.min(canvas.width/width,canvas.height/height);
    c.imageSmoothingQuality="high";
    c.drawImage(image,x,y,width,height,(canvas.width-width*s)/2,(canvas.height-height*s)/2,width*s,height*s);
    entry.pending=false;
  }
  async function pump(){
    if(loading)return;
    loading=true;
    try{
      for(const [id,entry] of items){
        if(!entry.pending)continue;
        let im=cache.get(entry.src);
        if(!im){im=new Image();im.src=entry.src}
        try{
          if(!im.naturalWidth&&!im.getContext)await im.decode();
          if(items.get(id)===entry)paint(entry,im);
        }catch{entry.pending=false}
      }
    }finally{loading=false}
  }
  return {
    get(layer){
      const {id,src,box}=layer;
      let entry=items.get(id);
      if(entry?.src!==src){
        const canvas=document.createElement("canvas");
        canvas.width=80;canvas.height=64;
        entry={src,box,canvas,pending:true};
        items.set(id,entry);
        const im=cache.get(src);
        if(im&&(im.naturalWidth||im.getContext))paint(entry,im);
      }
      return entry.canvas;
    },
    prune(layers){
      const ids=new Set(layers.map(l=>l.id));
      for(const id of items.keys())if(!ids.has(id))items.delete(id);
      pump();
    }
  };
}
