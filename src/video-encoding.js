import {spawn} from "node:child_process";
import {ffmpeg} from "./media.js";

const families=["nvenc","qsv","amf","vaapi","videotoolbox"];
export function videoOptions(encoder,quality,preset="Balanced"){
  const hevc=encoder.startsWith("hevc")||encoder==="libx265";
  const args=["-c:v",encoder,"-threads","4"];
  if(hevc)args.push("-tag:v","hvc1");
  if(encoder==="libx264"||encoder==="libx265"){
    args.push(...(hevc?["-x265-params","pools=2"]:["-x264-params","sync-lookahead=0"]));
    if(preset==="Master"&&encoder==="libx264")
      return [...args,"-preset","medium","-crf","0","-pix_fmt","yuv444p"];
    const speed=preset==="Fast"?"ultrafast":preset==="High Quality"||preset==="Master"?"medium":"veryfast";
    return [...args,"-preset",speed,"-crf",String(quality),"-pix_fmt","yuv420p"];
  }
  const [codec,family]=encoder.split("_");
  if(!["h264","hevc","av1"].includes(codec)||!families.includes(family)||encoder!==codec+"_"+family)
    throw Error("Unsupported encoder");
  // Hardware uses codec-specific controls. CPU CRF never goes to a hardware encoder.
  const high=preset==="High Quality"||preset==="Master";
  if(family==="nvenc")args.push("-preset",preset==="Fast"?"p2":"p4","-rc","vbr","-cq",high?"16":"20","-b:v","0");
  if(family==="qsv")args.push("-preset",preset==="Fast"?"veryfast":"medium","-global_quality",high?"16":"20");
  if(family==="amf")args.push("-quality",high?"quality":preset==="Fast"?"speed":"balanced","-b:v",high?"30M":"16M");
  if(family==="videotoolbox")args.push("-allow_sw","0","-b:v",high?"30M":"16M");
  if(family==="vaapi")return ["-vaapi_device","/dev/dri/renderD128","-vf","format=nv12,hwupload",...args,"-qp",high?"16":"20"];
  return [...args,"-pix_fmt","yuv420p"];
}

export function webmAlphaOptions(quality=16){
  if(!Number.isInteger(quality)||quality<0||quality>40)throw Error("Invalid WebM quality");
  return ["-c:v","libvpx-vp9","-threads","4","-deadline","good","-cpu-used","4",
    "-row-mt","1","-crf",String(quality),"-b:v","0","-pix_fmt","yuva420p","-auto-alt-ref","0"];
}

function trial(args,input){
  return new Promise(resolve=>{
    const child=spawn(ffmpeg(),args,{windowsHide:true,timeout:8000,stdio:["pipe","pipe","pipe"]});
    let text="";
    child.stdout.on("data",chunk=>text+=chunk);
    child.stderr.on("data",chunk=>text+=chunk);
    child.on("error",()=>resolve(null));
    child.on("close",code=>resolve(code===0?text:null));
    child.stdin.on("error",()=>{});
    child.stdin.end(input);
  });
}

// Older minimal builds can still export every frame without hold expansion.
export async function supportsHolds(){
  const filters=await trial(["-hide_banner","-filters"]);
  return !!filters && /\ssetpts\s+V->V/.test(filters) && /\sfps\s+V->V/.test(filters);
}

// Exercise the same raw input, conversion and MP4 muxer as the real export.
export async function probeEncoders(){
  const listing=await trial(["-hide_banner","-encoders"]);
  if(!listing)throw Error("Cannot query FFmpeg");
  const available=[];
  for(const [,name] of listing.matchAll(/^\s*V\S{5}\s+(\w+)\s/gm)){
    if(!/^(libx26[45]|(h264|hevc|av1)_(nvenc|qsv|amf|vaapi|videotoolbox))$/.test(name))continue;
    const options=videoOptions(name,18);
    const device=name.endsWith("_vaapi")?options.splice(0,2):[];
    const test=await trial(["-v","error",...device,"-f","rawvideo","-pix_fmt","rgba","-s","640x360","-r","30","-i","pipe:0",
      ...options,"-f","mp4","-movflags","frag_keyframe+empty_moov","pipe:1"],Buffer.alloc(640*360*4*3));
    if(test!==null)available.push(name);
  }
  return available;
}

// Exercise the exact transparent VP9 encoder and WebM muxer used by export.
export async function supportsWebMAlpha(){
  const listing=await trial(["-hide_banner","-encoders"]);
  if(!listing||!/^\s*V\S{5}\s+libvpx-vp9\s/m.test(listing))return false;
  const options=webmAlphaOptions(24);
  return (await trial(["-v","error","-f","rawvideo","-pix_fmt","rgba","-s","8x8","-r","1","-i","pipe:0",
    ...options,"-frames:v","2","-f","webm","pipe:1"],Buffer.alloc(8*8*4*2)))!==null;
}
