import { byId, members, setupProgress, createCharacter, inspectCharacter, proposeRig, applyJoints, animatePart, trial, editPin } from "./character.js";
import { jointCheck } from "./studio.js";
import { roles, commands, validName } from "./character-data.js";
import { fromPaths, fromSelection, prepareCut, decodePart, mergeParts, palette, analyze, splitPart } from "./part-proposals.js";


const steps={
  analyze:"Analyze character",select:"Select character",separate:"Separate parts",review:"Review layers",
  fill:"Fill missing areas",generate:"Generate rig",edit:"Edit rig",mesh:"Generate mesh",
  test:"Test animation",apply:"Apply animation"
};
const labels={pending:"Not started",busy:"Processing…",review:"Needs review",done:"Complete",error:"Error"};
const actions={
  "analyze-character":"analyze","accept-parts":"review","reject-parts":"review",
  "propose-rig":"generate","apply-rig":"edit","generate-mesh":"mesh","test-rig":"test","apply-motion":"apply"
};
export function characterPanel(api){
  let expanded=false,display;
  function progress(box,p,c,testing,version,state){
    const details=element(box,"details","","setupProgress");
    details.open=expanded;
    details.ontoggle=()=>{if(details.isConnected)expanded=details.open};
    element(details,"summary","Setup progress");
    const values=setupProgress(p,c,testing),rows={};
    function show(k,value){
      rows[k].className="step-"+value;
      rows[k].textContent=api.tr(labels[value]);
    }
    for(const [k,title] of Object.entries(steps)){
      const line=element(details,"div","","step-"+k);
      element(line,"span",api.tr(title));
      rows[k]=element(line,"span");
      show(k,values[k]);
    }
    display=(id,v,k,value,message)=>{
      if(id!==c.id||v!==version||!details.isConnected)return;
      if(k)show(k,value);
      state.textContent=api.tr(message);
    };
  }
  const {element,row,button,field,change,refresh,focus}=api;
  let active,selected,editing,splitting,preview,detail="Standard",working=false,role="Head",angle=8;
  const actor=p=>p.characters?.find(n=>n.id===active)??p.characters?.[0];
  function reset(){active=selected=editing=splitting=preview=display=undefined}
  function selectMember(layer){
    if(layer?.characterId&&layer.characterId!==active){reset();active=layer.characterId}
  }
  function scene(p){
    if(preview?.p===p&&preview.version===api.state().version)return preview.copy;
    preview=undefined;
    return p;
  }
  function overlay(ctx,p,matrix,pose,renderer,imageFor,live){
    const c=actor(p);
    if(!c||preview)return;
    const src=byId(p,c.sourceId);
    if(src&&src.src===c.src)c.parts.forEach((a,i)=>{
      if(!a.enabled)return;
      live.add(a.mask);
      const mask=imageFor(a.mask);
      if(mask)renderer.overlay(ctx,matrix,pose(src).m,mask,palette[i%palette.length],a.id===selected ? .58 : .32);
    });
    if(c.rig){
      ctx.save();
      ctx.lineWidth=2;
      ctx.strokeStyle="#78baf7";ctx.fillStyle="#191a1c";
      const screen=j=>{
        const n=byId(p,j.id);
        if(!n)return;
        const [a,b,d,e,x,y]=pose(n).m,[u,v]=j.pivot;
        return [matrix[0]*(u*a+v*d+x)+matrix[4],matrix[3]*(u*b+v*e+y)+matrix[5]];
      };
      for(const j of c.rig){
        const pt=screen(j),parent=c.rig.find(x=>x.id===j.parent);
        if(!pt)continue;
        const end=parent&&screen(parent);
        if(end){ctx.beginPath();ctx.moveTo(...pt);ctx.lineTo(...end);ctx.stroke()}
        ctx.beginPath();ctx.arc(...pt,5,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }
  }
  async function run(cmd,args=[],payload){
    const {p,t,l,version}=api.state();
    const [id,...rest]=args;
    if(cmd==="character-list")return (p.characters||[]).map(c=>({id:c.id,name:c.name,sourceId:c.sourceId,count:members(p,c).length}));
    if(cmd==="character-create"){
      let c;
      change(()=>{c=createCharacter(p,id??l?.id,rest[0]??"Character "+((p.characters?.length||0)+1));active=c.id});
      reset();active=c.id;focus(c.sourceId);
      return inspectCharacter(p,c);
    }
    const c=p.characters?.find(x=>x.id===id);
    if(!c)throw Error("Unknown character");
    const source=byId(p,c.sourceId),layers=members(p,c);
    const inspect=()=>inspectCharacter(p,c,preview?.actor===c.id&&preview.version===api.state().version);
    if(["character-inspect","review-parts","inspect-rig"].includes(cmd))return inspect();
    if(cmd==="inspect-motion")return {preview:preview?.actor===c.id?preview.motion:null,layers:inspect().layers};
    if(cmd==="inspect-coverage"||cmd==="detect-gaps"){
      const results=[];
      for(const n of layers){
        const parent=layers.find(a=>a.id===n.parent);
        if(!parent)continue;
        const status=jointCheck(p,n,t,api.imageFor);
        if(cmd==="inspect-coverage"||status!=="Masks touch near pivot")
          results.push({id:n.id,parent:n.parent,time:t,status});
      }
      return results;
    }
    if(cmd==="inspect-mesh")return inspect().layers.map(({id,mesh})=>({id,mesh}));
    if(cmd==="character-select"){reset();active=id;focus(source?.id??layers[0]?.id);return inspect()}
    if(working)throw Error("Character setup busy");
    function commit(fn,target=source?.id){
      if(!api.ready(version)||api.state().p!==p)throw Error("Scene changed. Read status and retry.");
      change(()=>{fn();active=c.id;preview=undefined});
      active=c.id;focus(target);
    }
    working=true;
    try{
      if(cmd==="propose-parts"||cmd==="analyze-character"){
        const proposals=cmd==="analyze-character"?await analyze(p,c,detail):await fromPaths(p,c,payload);
        commit(()=>{
          c.parts.push(...proposals);c.src=source.src;selected=proposals[0].id;
          if(cmd==="analyze-character")(c.setup??={}).analyzed=true;
        });
      }else if(cmd==="accept-parts"||cmd==="reject-parts"){
        const ids=rest.length?rest:c.parts.filter(a=>cmd==="reject-parts"||a.enabled).map(a=>a.id);
        if(!ids.length||ids.some(k=>!c.parts.some(a=>a.id===k)))throw Error("Choose proposed parts");
        if(cmd==="accept-parts"){
          const cut=await prepareCut(p,c,ids,t);
          commit(cut,ids[0]);
        }else commit(()=>{
          c.parts=c.parts.filter(a=>!ids.includes(a.id));
          if(!c.parts.length)delete c.src;
        });
      }else if(cmd==="propose-rig"){
        const rig=proposeRig(p,c,payload);
        commit(()=>c.rig=rig,rig[0].id);
      }else if(cmd==="apply-rig"){
        commit(()=>applyJoints(p,c,t),layers[0]?.id);
      }else if(["add-pin","move-pin","remove-pin"].includes(cmd)){
        const n=layers.find(a=>a.id===rest[0]);
        commit(()=>editPin(p,c,n,cmd,rest.slice(1),t),rest[0]);
      }else if(cmd==="generate-mesh"){
        const n=layers.find(a=>a.id===rest[0]);
        if(!n||n.locked||n.shapeLock||n.pin)throw Error("Choose an unlocked part without a pin");
        commit(()=>n.mesh=true,n.id);
      }else if(cmd==="test-rig"){
        const options=payload??{id:rest[0]??layers[0]?.id};
        const test=trial(p,c,options,t);
        active=c.id;preview={...test,p,actor:c.id,version};
        focus(options.id);
        api.play(t);
        return test.motion;
      }else if(cmd==="apply-motion"){
        const options=payload??(preview?.actor===c.id&&preview.version===version?preview.motion:null);
        if(!options)throw Error("Test animation first");
        commit(()=>{
          if(c.rig)applyJoints(p,c,payload?t:options.start);
          animatePart(p,c,options,payload?t:options.start,!payload);
        },options.id);
      }else throw Error("Unsupported character action");
      return inspect();
    }finally{working=false}
  }
  function maskActions(right){
    const {p,l}=api.state(),c=actor(p);
    if(!c||l?.id!==c.sourceId)return;
    const old=c.parts.find(a=>a.id===editing);
    const r=row(right);
    button(r,splitting&&old?"Split region":old?"Update part":"Add to character",async()=>{
      const {version}=api.state();
      const mask=api.selection(l);
      if(!mask)throw Error("Wait for the image and mask");
      const items=splitting&&old?await splitPart(old,mask.canvas):[fromSelection(p,c,mask,old?.role??role,old)];
      if(api.state().version!==version)throw Error("Scene changed");
      const a=items[0];
      change(()=>{
        if(old)c.parts.splice(c.parts.indexOf(old),1,...items);
        else c.parts.push(a);
        c.src=l.src;
        delete l.selection;delete l.draftCurve;
        editing=splitting=undefined;selected=a.id;
        api.clear();
      });
      focus(l.id);
    });
    button(r,"Review layers",()=>{if(api.state().drawing)throw Error("Finish the open path first");focus(l.id)});
  }
  function panel(right){
    const {p,l,version}=api.state();
    const c=actor(p);
    display=undefined;
    const box=element(right,"section","","characterSetup");
    element(box,"h3","Character Setup");
    const tools=row(box);
    if(l?.src&&!l.characterId)button(tools,"New character",()=>run("character-create",[l.id]));
    if(!c){element(box,"p",api.tr(l?.src?"Create a character from this layer.":"Select an image layer."));return}
    field(box,"Character",c.id,id=>run("character-select",[id]),p.characters.map(a=>[a.id,a.name]));
    field(box,"Name",c.name,v=>change(()=>{if(!validName(v))throw Error("Enter a name");c.name=v}));
    const source=byId(p,c.sourceId),nodes=members(p,c);
    const state=element(box,"p","","setupStatus");
    state.setAttribute?.("role","status");
    state.textContent=api.tr(preview?.version===version&&preview.actor===c.id?"Preview · unsaved":
      c.parts.length?"Review masks":c.rig?"Review joints":nodes.length?"Layers ready":"Choose regions");
    progress(box,p,c,preview?.actor===c.id&&preview.version===version,version,state);
    const action=(r,text,cmd,...args)=>button(r,text,async e=>{
      const b=e?.currentTarget;
      if(b){b.disabled=true;b.textContent="…"}
      const step=actions[cmd];
      display?.(c.id,version,step,"busy","Processing…");
      try{
        if(cmd==="test-rig")await run(cmd,[c.id],{id:args[0],angle});
        else await run(cmd,[c.id,...args]);
      }catch(error){display?.(c.id,version,step,"error",error.message);throw error}
      finally{if(b){b.disabled=false;b.textContent=api.tr(text)}}
    });
    if(source){
      button(tools,"Source",()=>focus(source.id),source===l);
      element(box,"p",source.name+" · "+p.w+" × "+p.h);
      if(!c.parts.length&&!nodes.length){
        field(box,"Detail",detail,v=>detail=v,["Basic","Standard","Advanced"]);
        action(row(box),"Analyze character","analyze-character").title="Find separate ink or alpha regions. Review and label each region.";
      }
      field(box,"Part",role,v=>role=v,roles);
      const r=row(box);
      button(r,"Separate parts",()=>{editing=splitting=undefined;focus(source.id,"Masking")});
      button(r,"Fill missing areas",()=>api.paint(source));
      if(nodes.length)button(r,c.setup?.fillReviewed?"Reopen fill review":"Mark fill reviewed",()=>change(()=>{
        c.setup??={};c.setup.fillReviewed=!c.setup.fillReviewed;
      }));
    }
    if(c.parts.length){
      const review=element(box,"h3","Review layers");
      review.textContent+=" · "+c.parts.filter(a=>a.enabled).length+"/"+c.parts.length;
      if(source?.src!==c.src)element(box,"p",api.tr("Source changed. Reset proposals."));
      const a=c.parts.find(x=>x.id===selected)??c.parts[0];
      const original=decodePart(c.src);
      c.parts.forEach((part,i)=>{
        const line=row(box);
        line.className+=" proposalRow";
        const toggle=button(line,part.enabled?"●":"○",()=>change(()=>part.enabled=!part.enabled));
        toggle.style.color=palette[i%palette.length];
        toggle.title=part.enabled?"Hide":"Show";
        const thumb=element(line,"canvas");
        thumb.width=32;thumb.height=32;
        const {x,y,width,height}=part.box;
        const size=Math.max(width,height);
        Promise.all([original,decodePart(part.mask)]).then(images=>{
          const ctx=thumb.getContext("2d");
          for(const im of images){
            ctx.drawImage(im,x+(width-size)/2,y+(height-size)/2,size,size,0,0,32,32);
            ctx.globalCompositeOperation="destination-in";
          }
        }).catch(()=>thumb.title="Image unavailable");
        const pick=button(line,part.name,()=>{selected=part.id;refresh()},part===a);
        pick.textContent=part.name;
      });
      field(box,"Part name",a.name,v=>change(()=>a.name=v));
      field(box,"Role",a.role,v=>change(()=>a.role=v),roles);
      const r=row(box),i=c.parts.indexOf(a);
      for(const [title,d] of [["↑",-1],["↓",1]])if(c.parts[i+d])
        button(r,title,()=>change(()=>{c.parts.splice(i,1);c.parts.splice(i+d,0,a);selected=a.id}));
      if(c.parts[i+1])button(r,"Merge down",async()=>{
        const merged=await mergeParts(a,c.parts[i+1]);
        if(!api.ready(version))throw Error("Scene changed");
        change(()=>c.parts.splice(i,2,merged));
      });
      button(r,"Split",()=>{
        if(!source||source.src!==c.src||source.selection)throw Error("Check source and clear selection first");
        editing=a.id;splitting=true;focus(source.id,"Masking");
      });
      button(r,"Refine mask",()=>{
        if(!source||source.src!==c.src)throw Error("Source changed");
        if(source.selection)throw Error("Finish the current mask first");
        change(()=>{source.selection=a.mask;editing=a.id;splitting=false});
        focus(source.id,"Masking");
      });
      const decisions=row(box);
      action(decisions,"Accept","accept-parts",a.id);
      action(decisions,"Reject","reject-parts",a.id);
      action(decisions,c.parts.every(a=>a.enabled)?"Accept all":"Accept visible","accept-parts");
      action(decisions,"Reset","reject-parts");
    }
    if(!nodes.length)return;
    element(box,"p",nodes.length+" "+api.tr("Layers")+" · "+nodes.filter(n=>n.mesh).length+" "+api.tr("Mesh"));
    element(box,"h3","Rigging");
    const n=nodes.includes(l)?l:nodes[0];
    field(box,"Layer",n.id,v=>focus(v),nodes.map(a=>[a.id,a.name]));
    const r=row(box);
    action(r,"Generate rig","propose-rig");
    if(c.rig){
      const j=c.rig.find(x=>x.id===n.id);
      if(j){
        for(const [i,label] of ["Pivot X","Pivot Y"].entries())
          field(box,label,j.pivot[i],v=>change(()=>j.pivot[i]=v));
        field(box,"Parent",j.parent||"",v=>change(()=>j.parent=v||null),
          [["","None"],...nodes.filter(a=>a!==n).map(a=>[a.id,a.name])]);
      }
      action(row(box),"Apply rig","apply-rig");
      button(r,"Reject",()=>change(()=>delete c.rig));
    }else{
      button(r,"Edit rig",()=>focus(n.id,"Rigging"));
      if(nodes.some(a=>nodes.some(b=>b.id===a.parent)))button(r,"Check gaps",async()=>{
        const report=await run("inspect-coverage",[c.id]);
        alert(report.map(a=>byId(p,a.id).name+" · "+a.status).join("\n"));
      });
      if(!n.mesh)action(r,"Generate mesh","generate-mesh",n.id);
    }
    element(box,"h3","Animation");
    if(preview?.version===version&&preview.actor===c.id){
      const buttons=row(box);
      action(buttons,"Apply animation","apply-motion");
      button(buttons,"Cancel",()=>{const t=preview.motion.start;preview=undefined;api.stop(t);refresh()});
    }else{
      field(box,"Rotation °",angle,v=>angle=v);
      action(row(box),"Test animation","test-rig",n.id);
    }
  }
  function reference(p){
    const c=actor(p);
    if(!c)return;
    const source=byId(p,c.sourceId);
    return source?.original?.src||source?.src;
  }
  return {panel,overlay,selectMember,maskActions,reset,scene,run,reference,handles:cmd=>commands.includes(cmd)};
}
