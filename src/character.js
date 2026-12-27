import { uid, key, val, movePivot, reparent } from "./engine.js";
import { validName, checkJoints } from "./character-data.js";
import { copyState } from "./raster-data.js";

export const members=(p,c)=>p.layers.filter(n=>n.characterId===c.id&&n.src);
export const byId=(p,id)=>p.layers.find(n=>n.id===id);
export function createCharacter(p,sourceId,name){
  if(!byId(p,sourceId)?.src||byId(p,sourceId).characterId)throw Error("Choose a source image");
  if(!validName(name))throw Error("Enter a character name");
  const c={id:uid(),sourceId,name:name.trim(),parts:[]};
  (p.characters??=[]).push(c);
  return c;
}
// Only milestones that cannot be inferred from the artwork need metadata.
// Proposals and previews must never look like committed edits.
export function setupProgress(p,c,preview=false){
  const nodes=members(p,c),source=byId(p,c.sourceId),setup=c.setup??{};
  const pending=c.parts.length>0,accepted=nodes.length>0,stale=pending&&source?.src!==c.src;
  const links=new Map(nodes.map(n=>[n.id,n.parent??null]));
  const matches=rig=>rig?.length===nodes.length&&rig.every(j=>links.has(j.id));
  const bound=accepted&&matches(setup.rig)&&setup.rig.every(j=>links.get(j.id)===j.parent);
  const mesh=nodes.filter(n=>n.mesh).length;
  const motion=setup.motion,track=motion&&nodes.find(n=>n.id===motion.id)?.tracks.rotation;
  const applied=motion&&[0,Math.round(motion.duration/2),motion.duration].every(dt=>
    track?.some(k=>k.time===motion.start+dt));
  return {
    analyze:setup.analyzed?"done":"pending",
    select:source?.src?"done":"error",
    separate:pending||accepted?"done":"pending",
    review:stale?"error":pending?"review":accepted?"done":"pending",
    fill:!source?.src?"error":!accepted?"pending":setup.fillReviewed?"done":"review",
    generate:c.rig?(matches(c.rig)?"done":"error"):bound?"done":"pending",
    edit:c.rig||setup.rig&&!bound?"review":bound?"done":"pending",
    mesh:mesh===0?"pending":mesh===nodes.length?"done":"review",
    test:preview?"review":applied&&motion.tested?"done":"pending",
    apply:preview?"review":applied?"done":motion?"review":"pending"
  };
}
export function inspectCharacter(p,c,preview=false){
  const src=byId(p,c.sourceId);
  const layers=members(p,c).map(({id,name,role,box,px,py,parent,pin,mesh,tracks})=>
    ({id,name,role,box,px,py,parent,pin,mesh:!!mesh,tracks}));
  return {id:c.id,name:c.name,sourceId:c.sourceId,box:src?.box,width:p.w,height:p.h,
    progress:setupProgress(p,c,preview),
    stale:!!c.parts.length&&src?.src!==c.src,layers,rig:c.rig,
    parts:c.parts.map(({mask,...a},order)=>({...a,order,characterId:c.id,sourceId:c.sourceId,status:"review"}))};
}
function parentRoles(role){
  const side=role.endsWith("Left")?"Left":"Right";
  if(role.startsWith("Hand "))return ["Forearm "+side,"Upper Arm "+side,"Chest","Torso"];
  if(role.startsWith("Forearm "))return ["Upper Arm "+side,"Chest","Torso"];
  if(role.startsWith("Upper Arm "))return ["Chest","Torso"];
  if(role.startsWith("Lower Leg "))return ["Thigh "+side,"Pelvis","Torso"];
  if(role.startsWith("Thigh "))return ["Pelvis","Torso"];
  if(role==="Head")return ["Neck","Chest","Torso"];
  if(role==="Neck")return ["Chest","Torso"];
  if(role==="Chest")return ["Torso","Pelvis"];
  if(role==="Torso")return ["Pelvis"];
  if(role==="Face"||role.includes("Hair"))return ["Head","Neck","Torso"];
  if(/Eye|Iris|Jaw|Mouth/.test(role))return ["Face","Head"];
  return [];
}
export function suggestParent(role,layers){
  return parentRoles(role).map(r=>layers.find(n=>n.role===r)).find(Boolean)?.id??null;
}
export function proposeRig(p,c,overrides=[]){
  const nodes=members(p,c);
  if(!Array.isArray(overrides)||overrides.some(j=>!nodes.some(n=>n.id===j.id))||
    new Set(overrides.map(j=>j.id)).size!==overrides.length)throw Error("Choose joints of this character");
  const joints=nodes.map(n=>{
    const j=overrides.find(x=>x.id===n.id);
    const existing=nodes.find(x=>x.id===n.parent||!n.parent&&x.id===n.partParent);
    const parent=j&&Object.hasOwn(j,"parent")?j.parent:existing?.id??suggestParent(n.role,nodes);
    return {id:n.id,pivot:j?.pivot??[n.px,n.py],parent};
  });
  checkJoints(joints);
  return joints;
}
export function applyJoints(p,c,t){
  checkJoints(c.rig);
  const nodes=members(p,c);
  if(nodes.length!==c.rig.length||nodes.some(n=>!c.rig.some(j=>j.id===n.id)))
    throw Error("Layers changed. Generate the rig again.");
  const pending=new Map(c.rig.map(j=>[j.id,j]));
  // Parents first, including when reversing an existing chain.
  function bind(j){
    if(pending.has(j.parent))bind(pending.get(j.parent));
    const n=byId(p,j.id);
    movePivot(n,...j.pivot,t);
    reparent(p,n,j.parent,t);
    pending.delete(j.id);
  }
  for(const j of pending.values())bind(j);
  (c.setup??={}).rig=nodes.map(n=>({id:n.id,parent:n.parent??null}));
  delete c.rig;
}
export function animatePart(p,c,options,t,tested=false){
  const n=members(p,c).find(n=>n.id===options.id);
  if(!n||n.locked)throw Error("Choose an unlocked character layer");
  const {angle=8,duration=Math.min(800,p.duration-t)}=options;
  if(!Number.isFinite(angle)||!Number.isInteger(duration)||duration<2||t+duration>p.duration)
    throw Error("Check the angle and remaining timeline duration");
  if(n.tracks.rotation?.some(k=>k.time>=t&&k.time<=t+duration))
    throw Error("Rotation keys overlap. Choose another range.");
  const start=val(n,t,"rotation");
  for(const [ms,v] of [[0,start],[Math.round(duration/2),start+angle],[duration,start]])
    key(n,t+ms,"rotation",v);
  (c.setup??={}).motion={id:n.id,start:t,duration,tested};
  return {id:n.id,angle,duration,start:t};
}
export function trial(p,c,options,t){
  const copy=copyState(p),actor=copy.characters.find(x=>x.id===c.id);
  if(actor.rig)applyJoints(copy,actor,t);
  const motion=animatePart(copy,actor,options,t);
  return {copy,motion};
}

// Use the same single-pin tracks and displacement limit as Rigging.
export function editPin(p,c,n,cmd,values,t){
  if(!members(p,c).includes(n)||n.locked||n.shapeLock)throw Error("Choose an unlocked character part");
  const [x,y,radius]=values.map(Number);
  if(cmd==="remove-pin"){
    if(!n.pin)throw Error("No pin");
    delete n.pin;delete n.tracks.pinX;delete n.tracks.pinY;
    return;
  }
  if(![x,y].every(Number.isFinite))throw Error("Provide source coordinates");
  if(cmd==="add-pin"){
    if(n.pin)throw Error("This part already has a pin");
    if(x<0||y<0||x>=p.w||y>=p.h||!Number.isFinite(radius)||radius<2||radius>8192)
      throw Error("Check pin position and radius");
    n.pin={x,y,radius};
  }else if(!n.pin)throw Error("Add a pin first");
  const dx=x-n.pin.x,dy=y-n.pin.y;
  const f=Math.min(1,n.pin.radius*.32/(Math.hypot(dx,dy)||1));
  key(n,t,"pinX",dx*f);key(n,t,"pinY",dy*f);
}
