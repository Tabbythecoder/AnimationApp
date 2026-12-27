// Optional v1 extension. All coordinates are source pixels, never viewport pixels.
export const roles = [
  "Head","Face","Front Hair","Back Hair","Side Hair Left","Side Hair Right",
  "Left Eye","Right Eye","Iris Left","Iris Right","Eyelids","Eyebrows","Mouth",
  "Jaw","Neck","Chest","Torso","Pelvis","Upper Arm Left","Upper Arm Right",
  "Forearm Left","Forearm Right","Hand Left","Hand Right","Thigh Left","Thigh Right",
  "Lower Leg Left","Lower Leg Right","Feet","Clothing","Accessories","Background",
  "Foreground","Speech Bubble","Text","Speed Lines","Impact Effects","Shadows",
  "Screen Tones","Particles","Custom"
];
export const commands = [
  "character-list","character-create","character-select","character-inspect",
  "propose-parts","review-parts","accept-parts","reject-parts","propose-rig",
  "apply-rig","inspect-rig","test-rig","apply-motion","inspect-motion",
  "generate-mesh","inspect-mesh","detect-gaps","inspect-coverage",
  "add-pin","move-pin","remove-pin"
];
export const validName = v=>typeof v==="string"&&v.trim().length>0&&v.length<=128;
export const pair = v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite);
export function checkOutline(points){
  if(!Array.isArray(points)||points.length<3||points.length>8192||
    points.some(v=>!Array.isArray(v)||![2,4].includes(v.length)||!v.every(Number.isFinite)))
    throw Error("Expected 3–8192 source points [x,y] or [x,y,dx,dy]");
}
export function checkJoints(joints){
  if(!Array.isArray(joints)||!joints.length)throw Error("No joints");
  const links=new Map();
  for(const j of joints){
    if(!validName(j.id)||links.has(j.id)||!pair(j.pivot)||j.parent!=null&&!validName(j.parent))
      throw Error("Invalid joint");
    links.set(j.id,j.parent);
  }
  for(const start of links.keys()){
    const seen=new Set();
    for(let id=start;id;id=links.get(id)){
      if(!links.has(id)||seen.has(id))throw Error("Invalid rig parent or cycle");
      seen.add(id);
    }
  }
}
export function validateCharacters(p,validImages){
  if(p.characters==null)return;
  if(!Array.isArray(p.characters))throw Error("Invalid characters");
  const ids=new Set(p.layers.map(n=>n.id));
  for(const n of p.layers)if(n.characterId!=null&&(!validName(n.characterId)||!roles.includes(n.role)))
    throw Error("Invalid layer role");
  for(const c of p.characters){
    if(!validName(c.id)||ids.has(c.id)||!validName(c.name)||!validName(c.sourceId)||
      !Array.isArray(c.parts)||!validImages(c)||c.parts.length&&!c.src)
      throw Error("Invalid character");
    ids.add(c.id);
    for(const a of c.parts){
      if(!validName(a.id)||ids.has(a.id)||!validName(a.name)||!roles.includes(a.role)||
        !pair(a.pivot)||!a.mask||!validImages(a)||typeof a.enabled!=="boolean"||
        !a.box||![a.box.x,a.box.y,a.box.width,a.box.height].every(Number.isInteger)||
        a.box.width<1||a.box.height<1||a.parent!=null&&!validName(a.parent))
        throw Error("Invalid character part");
      if(a.points)checkOutline(a.points);
      ids.add(a.id);
    }
    if(c.rig)checkJoints(c.rig);
    if(c.setup!==undefined){
      const s=c.setup;
      if(!s||typeof s!=="object"||Array.isArray(s)||
        [s.analyzed,s.fillReviewed].some(v=>v!==undefined&&typeof v!=="boolean"))
        throw Error("Invalid character progress");
      if(s.rig!==undefined&&(!Array.isArray(s.rig)||!s.rig.length||
        s.rig.some(j=>!validName(j?.id)||j.parent!==null&&!validName(j.parent))||
        new Set(s.rig.map(j=>j.id)).size!==s.rig.length))throw Error("Invalid rig progress");
      const m=s.motion;
      if(m!==undefined&&(!validName(m?.id)||typeof m.tested!=="boolean"||
        !Number.isInteger(m.start)||m.start<0||!Number.isInteger(m.duration)||m.duration<2))
        throw Error("Invalid animation progress");
    }
  }
}
