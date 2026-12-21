// Progress is out of band. The original IPC promise still resolves after rename.
export function watchExports(desktop,tr){
  const rows=new Map();
  let panel;
  desktop.onExport(job=>{
    if(!panel){
      panel=document.createElement("section");
      panel.id="exportQueue";
      panel.setAttribute("aria-label",tr("Render queue"));
      document.body.append(panel);
    }
    let row=rows.get(job.id);
    if(!row){
      const item=document.createElement("div"),label=document.createElement("span");
      const cancel=document.createElement("button");
      cancel.textContent=tr("Cancel");
      cancel.onclick=async()=>{
        cancel.disabled=true;
        try{await desktop.action("cancel-export",job.id)}
        catch(err){cancel.disabled=false;alert(err.message)}
      };
      item.append(label,cancel);panel.append(item);
      row={item,label};rows.set(job.id,row);
    }
    if(["done","cancelled","failed"].includes(job.state)){
      row.item.remove();rows.delete(job.id);return;
    }
    const {frame,total,elapsed,encoder,w,h}=job;
    const seconds=elapsed/1000;
    const text=frame
      ? frame+"/"+total+" · "+Math.floor(100*frame/total)+"% · "+(frame/seconds).toFixed(1)+" fps\n"+
        w+"×"+h+" · CPU → "+encoder+" · "+Math.floor(seconds)+" s · ETA "+Math.ceil(seconds*(total-frame)/frame)+" s"
      : tr(job.state==="queued"?"Queued":"Rendering");
    row.label.textContent=job.name+"\n"+text;
  });
}
