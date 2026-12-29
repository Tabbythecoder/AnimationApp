import {library,prefs,applyPrefs} from "./library.js";
import {project,validate,easings} from "./engine.js";
import {lessons,practiceCanvas,lessonHint} from "./lessons.js";
import {icon} from "./icons.js";

const vi={
  "Cache Work Area":"Dựng trước vùng làm việc","Cache selected keys":"Dựng trước đoạn chọn",
  "Clear RAM preview":"Xóa bộ nhớ xem trước",
  "Work Area transparent WebM":"Xuất WebM trong suốt vùng làm việc",
  "Work Area MP4":"Xuất MP4 vùng làm việc","Render transparent WebM":"Xuất WebM nền trong suốt","Mask workers":"Luồng xử lý mặt nạ",
  "Performance overlay":"Hiện hiệu năng","RAM preview (MiB)":"Bộ nhớ xem trước (MiB)",
  "Render queue":"Hàng đợi xuất","Rendering":"Đang xuất","Queued":"Đang chờ",
  "Encoding preset":"Chế độ mã hóa","Check encoders":"Kiểm tra bộ mã hóa",
  "Graphics status":"Trạng thái đồ họa","Encoder":"Bộ mã hóa",
  "Quick access":"Truy cập nhanh","Continue last project":"Tiếp tục dự án","Pinned projects":"Dự án đã ghim","Project templates":"Mẫu dự án",
  "Keyboard shortcuts":"Phím tắt","Practice project":"Dự án thực hành","Export settings":"Cài đặt xuất","Reduce motion":"Giảm chuyển động",
  "Project template":"Mẫu dự án","Custom":"Tùy chỉnh","Save location":"Vị trí lưu","Browse":"Chọn thư mục","Choose on Create":"Chọn khi tạo",
  "Drop images or a project here":"Thả ảnh hoặc dự án vào đây","or browse files":"hoặc chọn tệp","No matches":"Không tìm thấy dự án",
  "Collapse sidebar":"Thu gọn thanh bên","Expand sidebar":"Mở thanh bên","Pin":"Ghim","Unpin":"Bỏ ghim","Grid":"Lưới","List":"Danh sách",
  "Local workspace":"Không gian cục bộ","Ready":"Sẵn sàng","Opening project…":"Đang mở dự án…","Creating project…":"Đang tạo dự án…",
  "free":"trống","available":"khả dụng","More actions":"Thao tác khác","Enter a project name":"Nhập tên dự án",
  "Use one project or PNG, JPEG, WebP images":"Chọn một dự án hoặc ảnh PNG, JPEG, WebP","System":"Hệ thống","Off":"Tắt","Autosave":"Tự lưu",
  "Up to 64 million pixels":"Tối đa 64 triệu điểm ảnh","Project storage":"Bộ nhớ dự án","Preview":"Xem trước","Resolution":"Độ phân giải",
  "Canvas preview":"Xem trước khung hình","Continue":"Tiếp tục","Close":"Đóng","Choose files":"Chọn tệp",
  "Check gaps":"Kiểm tra khe hở","Review masks":"Chờ duyệt vùng","Review joints":"Chờ duyệt khớp",
  "Layers ready":"Đã tách lớp","Choose regions":"Chọn vùng cần tách","Processing…":"Đang xử lý…",
  "Preview · unsaved":"Đang chạy thử, chưa áp dụng","Original":"Ảnh gốc",
  "Setup progress":"Tiến độ thiết lập","Select character":"Chọn nhân vật",
  "Not started":"Chưa thực hiện","Needs review":"Cần kiểm tra","Complete":"Hoàn thành","Error":"Có lỗi",
  "Mark fill reviewed":"Đã kiểm tra vùng vẽ bù","Reopen fill review":"Kiểm tra lại vùng vẽ bù",
  "Create a character from this layer.":"Tạo nhân vật từ lớp này.","Select an image layer.":"Chọn một lớp ảnh.",
  "Source changed. Reset proposals.":"Ảnh nguồn đã đổi. Hãy đặt lại đề xuất.",
  "Analyze character":"Phân tích vùng","Detail":"Chi tiết","Split":"Chia vùng","Split region":"Chia vùng",
  "Accept all":"Duyệt tất cả","Accept":"Duyệt","Reject":"Từ chối","Merge down":"Gộp xuống","Source":"Ảnh nguồn",
  "Character":"Nhân vật","Character Setup":"Thiết lập nhân vật","New character":"Tạo nhân vật",
  "Part":"Bộ phận","Separate parts":"Tách bộ phận","Review layers":"Duyệt lớp",
  "Add to character":"Thêm vào nhân vật","Update part":"Cập nhật vùng","Fill missing areas":"Vẽ bù",
  "Part name":"Tên vùng","Role":"Vai trò","Refine mask":"Sửa vùng","Accept visible":"Duyệt vùng hiện",
  "Generate rig":"Đề xuất khớp","Apply rig":"Gắn khớp","Edit rig":"Chỉnh khớp","Generate mesh":"Tạo lưới",
  "Test animation":"Chạy thử","Apply animation":"Áp chuyển động","Rotation °":"Góc xoay °",
  "Composition":"Bố cục","Project":"Dự án","File":"Tệp","Edit":"Sửa","View":"Xem","Animation":"Chuyển động",
  "Compositing":"Ghép cảnh","Masking":"Tách lớp","Rigging":"Gắn khớp","Layers":"Lớp","Inspector":"Thuộc tính","Transform":"Biến đổi",
  "Import":"Nhập","Fit":"Vừa khung","Move":"Di chuyển","Pan":"Dịch","Layer Preview":"Xem lớp","Background":"Nền","Recovery":"Khôi phục",
  "Saved":"Đã lưu","Unsaved":"Chưa lưu","Saving…":"Đang lưu…","Timeline":"Dòng thời gian","Graph":"Đồ thị","Preview":"Xem trước",
  "Keyframe":"Khung khóa","Parent":"Lớp cha","Split mask":"Tách mask","Apply mask":"Áp mask","Finish path":"Khép nét","Edit mask":"Sửa mask",
  "Open project":"Mở dự án","Save   Ctrl+S":"Lưu   Ctrl+S","Save As…":"Lưu thành…","Save as folder…":"Lưu thư mục…","Import audio":"Nhập âm thanh",
  "Render MP4":"Xuất MP4","New composition":"Bố cục mới","Composition settings":"Thiết lập bố cục","Back to Home":"Về trang chủ",
  "Timing & compositing":"Thời gian và ghép lớp","Keys & range":"Khóa và phạm vi","Output":"Đầu ra","Motion presets":"Chuyển động mẫu",
  "Seconds":"Số giây","Open composition":"Mở bố cục","Volume %":"Âm lượng %","Notes":"Ghi chú","Channel":"Kênh",

  Home:"Trang chủ",Projects:"Dự án",Learn:"Học",Settings:"Cài đặt","New Project":"Tạo dự án","Open Project":"Mở dự án",
  "Recent projects":"Gần đây",Recover:"Khôi phục",Search:"Tìm kiếm",Modified:"Mới sửa",Name:"Tên",Practice:"Thực hành",
  Duplicate:"Nhân bản",Delete:"Xóa",Rename:"Đổi tên",Folder:"Mở thư mục",General:"Chung",Performance:"Hiệu năng",Editing:"Chỉnh sửa",Export:"Xuất",
  Theme:"Giao diện",Language:"Ngôn ngữ",Create:"Tạo",Cancel:"Hủy","Project folder":"Thư mục dự án","Export folder":"Thư mục xuất",
  "Location":"Nơi lưu","Shortcuts":"Phím tắt","No projects yet":"Chưa có dự án","Duration (s)":"Thời lượng (giây)",
  "Background":"Màu nền","Width":"Rộng","Height":"Cao","Aspect ratio":"Tỷ lệ","Clear cache":"Xóa bộ nhớ đệm",
  "Save as folder":"Lưu dạng thư mục","Autosave (s, 0 = off)":"Tự lưu (giây, 0 = tắt)","Preview size":"Kích thước xem","Auto":"Tự động",
  "Preview FPS":"FPS xem","Texture cache":"Bộ nhớ texture","Undo cache (MiB)":"Bộ nhớ hoàn tác (MiB)",
  "WebGL 2 preview":"Xem bằng WebGL 2","Edge snapping":"Bắt nét","Timeline snapping":"Bắt mốc","Snap distance":"Khoảng bắt nét",
  "Sensitivity":"Độ nhạy","Default tool":"Công cụ","Interpolation":"Nội suy","Quality (CRF)":"Chất lượng (CRF)",
  "Browser storage":"Bộ nhớ trình duyệt","Project name":"Tên dự án","Clear":"Xóa"
};
export const tr=s=>prefs.language==="Tiếng Việt"?vi[s]||s:s;
function add(parent,tag,label,cls=""){
  const el=document.createElement(tag);el.className=cls;
  if(label)el.textContent=tr(label);
  parent.append(el);return el;
}
function btn(parent,text,fn,cls=""){
  const b=add(parent,"button",text,cls);b.type="button";
  let pending=false;
  b.onclick=async e=>{
    if(b.disabled||pending)return;
    pending=true;
    try{await fn(e)}catch(err){alert(err.message)}finally{pending=false}
  };
  return b;
}
function input(parent,key,value,choices,onchange){
  const label=add(parent,"label",key);
  const el=add(label,Array.isArray(choices)?"select":"input");
  if(Array.isArray(choices))for(const s of choices)add(el,"option",String(s)).value=s;
  else el.type=choices||typeof value==="number"&&"number"||typeof value==="boolean"&&"checkbox"||"text";
  if(el.type==="checkbox")el.checked=value;else el.value=value;
  if(el.type==="number")el.step="any";
  el.onchange=()=>onchange?.(el.type==="checkbox"?el.checked:typeof value==="number"?Number(el.value):el.value);
  return el;
}
export function createHome(api){
  const home=document.getElementById("home"),native=!!window.desktop?.storage;
  let tab="Home",ticket=0,sort="Modified",search="";
  function settings(body){
    const columns=add(body,"div","","preferences");
    let group;
    const title=text=>{group=add(columns,"section");group.dataset.section=text;add(group,"h2",text)};
    function setting(k,label,choices,min,max){
      const el=input(group,label,prefs[k],choices,v=>{
        if(min!=null){v=Math.min(max,Math.max(min,Math.round(v)));el.value=v}
        prefs[k]=v;applyPrefs(true);api.settings();
        if(k==="language")show(tab);
        else if(["autosave","limit","resolution"].includes(k))updateSystem();
      });
      if(k==="resolution"||k==="maskWorkers")el.options[0].textContent=tr("Auto");
      if(min!=null){el.min=min;el.max=max}
    }
    function path(k,label){
      if(!native)return;
      const line=add(group,"div","","pathChoice");
      add(line,"span",label);
      const b=btn(line,prefs[k]||"…",async()=>{
        const dir=await library("directory");
        if(dir){prefs[k]=dir;applyPrefs(true);show(tab)}
      });
      b.title=prefs[k];
      btn(line,"×",()=>{prefs[k]="";applyPrefs(true);show(tab)}).title=tr("Clear");
    }
    title("General");setting("theme","Theme",["Graphite","Midnight","Slate"]);
    setting("language","Language",["English","Tiếng Việt"]);path("dir","Project folder");
    setting("autosave","Autosave (s, 0 = off)",null,0,3600);
    setting("reduceMotion","Reduce motion");
    title("Performance");setting("resolution","Preview size",[0,100,75,50,33,25,12.5]);
    setting("limit","Preview FPS",[60,48,30,24,15]);setting("texture","Texture cache");
    setting("memory","Undo cache (MiB)",[32,64,128,256,512]);
    setting("gpu","WebGL 2 preview");
    setting("maskWorkers","Mask workers",[0,1,2]);
    setting("monitor","Performance overlay");
    setting("frameCache","RAM preview (MiB)",[0,64,128,256,512,1024]);
    if(native)btn(group,"Graphics status",async()=>{
      const status=await window.desktop.action("graphics");
      alert(["gpu_compositing","webgl2","canvas","video_encode"].map(k=>k+" · "+(status[k]||"—")).join("\n"));
    });
    btn(group,"Clear cache",e=>{api.clear();e.target.textContent="✓ "+tr("Clear cache")});
    title("Editing");setting("snap","Edge snapping");setting("timelineSnap","Timeline snapping");
    setting("radius","Snap distance",null,1,40);setting("sensitivity","Sensitivity",null,0,100);
    setting("tool","Default tool",api.tools);setting("ease","Interpolation",easings);
    btn(group,"Shortcuts",api.shortcuts);
    title("Export");setting("height","Height",[720,1080,1440,2160]);
    setting("fps","FPS",[24,25,30,48,50,60]);setting("codec","Codec",["H.264","H.265"]);
    setting("quality","Quality (CRF)",null,0,40);
    if(native){
      setting("exportPreset","Encoding preset",["Fast","Balanced","High Quality","Master"]);
      const target=group;
      const controls=add(group,"div");
      function choices(names){
        controls.replaceChildren();
        input(controls,"Encoder",prefs.exportEncoder,["CPU",...names],v=>{
          prefs.exportEncoder=v;applyPrefs(true);
        });
      }
      choices(prefs.exportEncoder==="CPU"?[]:[prefs.exportEncoder]);
      btn(target,"Check encoders",async()=>{
        const all=await window.desktop.action("encoders");
        if(!all.includes(prefs.exportEncoder)){prefs.exportEncoder="CPU";applyPrefs(true)}
        choices(all.filter(name=>!name.startsWith("libx")));
        alert(all.join(" · ")||"—");
      });
    }
    path("output","Export folder");
  }
  const templates=[
    ["Motion Manga",1080,1080,"1:1"],
    ["Cinematic",1920,1080,"16:9"],
    ["Shorts",1080,1920,"9:16"]
  ];
  let busy=false;
  const named=(b,label)=>{
    b.title=tr(label);b.setAttribute("aria-label",b.title);return b;
  };
  function tool(parent,label,symbol,fn,cls=""){
    const b=btn(parent,label,fn,cls);icon(b,symbol);return b;
  }
  function glyph(parent,label,symbol,fn){
    return named(tool(parent,"",symbol,fn,"glyph"),label);
  }
  async function perform(label,fn){
    if(busy)return;
    busy=true;
    const status=home.querySelector(".appStatus");
    status.textContent=tr(label);
    const panels=home.querySelectorAll(".homeNav,.homeInfo,.homeBody,.homeTop");
    for(const el of panels)el.inert=true;
    home.setAttribute("aria-busy","true");
    try{await fn()}finally{
      for(const el of panels)el.inert=false;
      busy=false;home.removeAttribute("aria-busy");status.textContent=tr("Ready");
    }
  }
  function create(index=1){
    home.querySelector(".projectDialog:not([open])")?.remove();
    const modal=add(home,"dialog","","projectDialog");
    modal.setAttribute("aria-labelledby","projectTitle");
    modal.onclose=()=>{
      const effects=modal.getAnimations();
      if(effects.length)Promise.allSettled(effects.map(a=>a.finished)).then(()=>modal.remove());
      else modal.remove();
    };
    const head=add(modal,"div","","modalHead");
    add(head,"h2","New Project").id="projectTitle";
    const close=()=>{if(!busy)modal.close()};
    glyph(head,"Close","Clear",close);
    modal.oncancel=e=>{if(busy)e.preventDefault()};
    const form=add(modal,"form","","newScene");
    const name=input(form,"Project name","Untitled");
    name.required=true;name.maxLength=180;
    name.oninput=()=>name.setCustomValidity("");
    let dir=prefs.dir,portable;
    const path=add(form,"div","","locationLine");
    add(path,"span","Save location");
    if(native){
      const choose=btn(path,dir||"Choose on Create",async()=>{
        const next=await library("directory");
        if(next){dir=next;choose.textContent=dir;choose.title=dir;icon(choose,"Projects")}
      });
      icon(choose,"Projects");choose.title=dir||tr("Browse");
      portable=input(form,"Save as folder",true);
    }else add(path,"strong","Browser storage");
    const fields=add(form,"div","","sceneFields");
    const options=add(fields,"div","","sceneOptions");
    const [preset,w,h,ratio]=templates[index];
    const template=input(options,"Project template",preset,[...templates.map(x=>x[0]),"Custom"],v=>{
      const data=templates.find(x=>x[0]===v);
      if(data){width.value=data[1];height.value=data[2];sync()}
    });
    const res=add(options,"div","","pair");
    const width=input(res,"Width",w),height=input(res,"Height",h);
    const aspect=input(options,"Aspect ratio",ratio,["16:9","9:16","1:1","4:3","Custom"],v=>{
      if(v==="Custom"){template.value="Custom";return}
      const [x,y]=v.split(":").map(Number);
      const unit=Math.max(1,Math.round((Math.min(+width.value,+height.value)||1080)/Math.min(x,y)));
      width.value=unit*x;height.value=unit*y;sync();
    });
    const timing=add(options,"div","","pair");
    const fps=input(timing,"FPS",prefs.fps,[24,25,30,48,50,60]);
    const duration=input(timing,"Duration (s)",5);
    Object.assign(duration,{min:.001,max:600,step:.001,required:true});
    const preview=add(fields,"div","","canvasPreview");
    add(preview,"span","Canvas preview");
    const stage=add(preview,"div"),frame=add(stage,"div");
    const size=add(preview,"strong");
    const color=input(preview,"Background","#ffffff","color");
    function sync(){
      const x=+width.value,y=+height.value;
      width.setCustomValidity(x*y>64000000?tr("Up to 64 million pixels"):"");
      const valid=Number.isInteger(x)&&Number.isInteger(y)&&x>0&&y>0&&x<=8192&&y<=8192;
      const scale=valid?100/Math.max(x,y):0;
      frame.style.width=x*scale+"%";frame.style.height=y*scale+"%";
      frame.style.background=color.value;
      const gcd=(a,b)=>b?gcd(b,a%b):a;
      const d=gcd(x,y),r=valid?x/d+":"+y/d:"";
      size.textContent=valid?x+" × "+y+"  ·  "+r:"—";
      aspect.value=[...aspect.options].some(o=>o.value===r)?r:"Custom";
      template.value=templates.find(t=>t[1]===x&&t[2]===y)?.[0]||"Custom";
    }
    for(const el of [width,height]){
      Object.assign(el,{required:true,min:1,max:8192,step:1});
      el.oninput=el.onchange=sync;
    }
    color.oninput=sync;sync();
    const actions=add(form,"div","","homeActions");
    const error=add(actions,"span","","formError");error.setAttribute("role","alert");
    btn(actions,"Cancel",close);
    const submit=btn(actions,"Create",async()=>{
      name.setCustomValidity(name.value.trim()?"":tr("Enter a project name"));
      if(!form.reportValidity())return;
      error.textContent="";
      const p=Object.assign(project(+width.value,+height.value),{name:name.value.trim(),fps:+fps.value,
        height:prefs.height,duration:Math.round(+duration.value*1000),background:color.value,fitOutput:true});
      try{
        await perform("Creating project…",async()=>{
          form.inert=true;submit.textContent=tr("Creating project…");
          validate(p);
          const item=await library("save",{project:p,dir,portable:portable?.checked,thumb:await api.poster(p)});
          if(item){modal.close();api.enter(p,item)}
        });
      }catch(err){error.textContent=err.message}
      finally{form.inert=false;submit.textContent=tr("Create")}
    },"primary");
    form.onsubmit=e=>{e.preventDefault();submit.click()};
    form.onkeydown=e=>{if(e.key==="Enter"&&e.target.tagName==="INPUT"&&e.target.type!=="color"){e.preventDefault();submit.click()}};
    modal.showModal();name.focus();name.select();
  }
  function projectArt(node,item){
    if(item.thumb){
      const im=add(node,"img");im.alt="";im.loading="lazy";im.decoding="async";im.src=item.thumb;
    }else icon(node,"Image");
  }
  const open=id=>perform("Opening project…",()=>api.open(id));
  async function drop(files){
    if(!files.length||busy||document.querySelector("dialog[open]"))return;
    await perform("Opening project…",async()=>{
      if(files.length===1&&/\.json$/i.test(files[0].name))return api.open(null,files[0]);
      if(!files.every(f=>/\.(png|jpe?g|webp)$/i.test(f.name)))throw Error(tr("Use one project or PNG, JPEG, WebP images"));
      await api.images(files);
    });
  }
  home.ondragover=e=>{
    e.preventDefault();
    if(!home.hidden&&e.dataTransfer.types.includes("Files")){
      home.classList.add("dragging");e.dataTransfer.dropEffect="copy";
    }
  };
  home.ondragleave=e=>{if(!home.contains(e.relatedTarget))home.classList.remove("dragging")};
  home.ondrop=async e=>{
    e.stopPropagation();e.preventDefault();home.classList.remove("dragging");
    try{await drop([...e.dataTransfer.files])}catch(err){alert(err.message)}
  };
  function showMenu(item,event,trigger){
    home.querySelector(".projectMenu")?.remove();
    const menu=add(home,"div","","projectMenu");menu.popover="auto";
    menu.setAttribute("aria-label",item.name);
    menu.onkeydown=e=>{
      if(!["ArrowDown","ArrowUp"].includes(e.key))return;
      e.preventDefault();
      const next=e.key==="ArrowDown"?e.target.nextElementSibling||menu.firstChild:e.target.previousElementSibling||menu.lastChild;
      next.focus();
    };
    menu.ontoggle=()=>{if(!menu.matches(":popover-open"))menu.remove()};
    const pinned=prefs.pins.includes(item.id);
    for(const [op,symbol] of [[pinned?"Unpin":"Pin","Pin"],["Rename","Rename"],["Duplicate","Duplicate"],
      ...(native?[["Folder","Projects"]]:[]),["Delete","Delete"]]){
      tool(menu,op,symbol,async()=>{
        menu.hidePopover();
        if(op==="Pin"||op==="Unpin"){
          prefs.pins=pinned?prefs.pins.filter(id=>id!==item.id):[item.id,...prefs.pins];
          applyPrefs(true);return show(tab);
        }
        if(op==="Folder")return library("reveal",{id:item.id});
        if(op==="Delete"){
          if(native||confirm(tr("Delete")+" "+item.name+"?")){
            const deleted=await library("delete",{id:item.id});
            if(!native||deleted){
              prefs.pins=prefs.pins.filter(id=>id!==item.id);
              if(prefs.lastId===item.id)prefs.lastId="";
              applyPrefs(true);
            }
          }
          return show(tab);
        }
        const section=api.panel(tr(op));
        const name=input(section,"Name",item.name+(op==="Duplicate"?" copy":""));
        name.select();
        const apply=btn(section,op,async()=>{
          if(!name.value.trim())throw Error(tr("Enter a project name"));
          await library(op.toLowerCase(),{id:item.id,name:name.value.trim()});
          document.getElementById("dialog").close();await show(tab);
        });
        name.onkeydown=e=>{if(e.key==="Enter")apply.click()};
      },op==="Delete"?"danger":"");
    }
    menu.showPopover();
    const box=trigger.getBoundingClientRect();
    const x=event.type==="contextmenu"?event.clientX:box.right-menu.offsetWidth;
    const y=event.type==="contextmenu"?event.clientY:box.bottom;
    menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-6,x))+"px";
    menu.style.top=Math.max(6,Math.min(innerHeight-menu.offsetHeight-6,y))+"px";
    menu.firstChild.focus({preventScroll:true});
  }
  function updateSystem(){
    const values=home.querySelectorAll(".system span");
    values[0].textContent=(prefs.resolution?prefs.resolution+"%":tr("Auto"))+" · "+prefs.limit+" FPS";
    values[1].textContent=prefs.autosave?prefs.autosave+" s":tr("Off");
  }
  function layout(){
    home.replaceChildren();
    const top=add(home,"div","","homeTop");
    const brand=add(top,"strong","AnimationApp");add(brand,"i");
    const sidebar=glyph(top,"Collapse sidebar","Panel",()=>{
      prefs.collapsed=!prefs.collapsed;applyPrefs(true);collapse();
    });
    function collapse(){
      home.classList.toggle("compact",prefs.collapsed);
      named(sidebar,prefs.collapsed?"Expand sidebar":"Collapse sidebar");
      sidebar.setAttribute("aria-expanded",String(!prefs.collapsed));
    }
    collapse();
    const quick=glyph(top,"Quick access","Play",()=>{
      quick.setAttribute("aria-expanded",String(info.classList.toggle("expanded")));
    });
    quick.classList.add("quickToggle");
    glyph(top,"Settings","Settings",()=>show("Settings"));
    const nav=add(home,"div","","homeNav");nav.setAttribute("role","navigation");
    for(const label of ["Home","Projects","Learn","Settings"]){
      const b=tool(nav,label,label,()=>show(label));named(b,label);b.dataset.tab=label;
    }
    const info=add(home,"div","","homeInfo");
    add(info,"div","","resume");
    add(info,"h2","Quick access");
    tool(info,"Recover","Reset",api.recover);
    tool(info,"Keyboard shortcuts","Keyboard",api.shortcuts);
    tool(info,"Practice project","Play",()=>api.practice(0));
    tool(info,"Export settings","Settings",()=>show("Settings","Export"));
    const sys=add(info,"div","","system");
    add(sys,"h2","System");
    for(const [text,section] of [["Preview","Performance"],["Autosave","General"]]){
      const b=btn(sys,text,()=>show("Settings",section));
      add(b,"span");
    }
    updateSystem();
    const foot=add(home,"div","","homeFoot");
    const disk=add(foot,"span",native?"Local workspace":"Browser storage");
    icon(disk,"Storage");
    const space=add(foot,"span");
    if(native)disk.title=prefs.dir||tr("Project storage");
    const storage=native?library("storage",{dir:prefs.dir}):navigator.storage?.estimate().then(v=>v.quota-v.usage);
    storage?.then(bytes=>{
      if(Number.isFinite(bytes)){
        const unit=bytes>=1073741824?"GiB":"MiB";
        space.textContent=(bytes/(unit==="GiB"?1073741824:1048576)).toFixed(1)+" "+unit+" "+tr(native?"free":"available");
      }
    }).catch(()=>{});
    add(foot,"progress").setAttribute("aria-label",tr("Opening project…"));
    add(foot,"span","Ready","appStatus").setAttribute("role","status");
    add(home,"div","Drop images or a project here","dropOverlay");
  }
  async function show(page="Home",focus){
    if(busy&&!home.hidden)return;
    if(tab!==page)search="";
    tab=page;
    const current=++ticket;
    home.hidden=false;
    if(!home.querySelector(".homeNav")||page==="Settings"||home.dataset.page==="Settings")layout();
    home.dataset.page=page;
    home.querySelector(".homeInfo").classList.remove("expanded");
    home.querySelector(".quickToggle").setAttribute("aria-expanded","false");
    for(const b of home.querySelectorAll("[data-tab]")){
      const active=b.dataset.tab===tab;
      b.classList.toggle("active",active);
      if(active)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current");
    }
    const resume=home.querySelector(".resume");
    home.querySelector(".homeBody")?.remove();
    const body=add(home,"div","","homeBody");
    const line=add(body,"div","","homeLine");
    add(line,"h1",page);
    if(page==="Settings"){
      settings(body);
      if(focus){
        const group=body.querySelector('[data-section="'+focus+'"]');
        group.scrollIntoView({block:"nearest"});group.querySelector("input,select")?.focus();
      }
      return;
    }
    if(page==="Learn"){
      const grid=add(body,"div","","lessons");
      const art=practiceCanvas();
      lessons.forEach(([,label],i)=>{
        const tile=add(grid,"article");
        const canvas=add(tile,"canvas");canvas.width=400;canvas.height=160;
        const c=canvas.getContext("2d");
        c.drawImage(art,...lessonCrop(i),0,0,400,160);
        c.fillStyle="#17212ccf";c.fillRect(12,12,42,33);
        c.fillStyle="white";c.font="bold 19px sans-serif";c.fillText(String(i+1).padStart(2,"0"),21,36);
        add(tile,"h2",label);add(tile,"p",lessonHint(i,prefs.language));
        btn(tile,"Practice",()=>api.practice(i));
      });
      return;
    }
    tool(line,"Open Project","Projects",()=>open(),"secondary");
    tool(line,"New Project","New",()=>create(),"primary");
    if(page==="Home"){
      add(body,"h2","Project templates");
      const grid=add(body,"div","","templates");
      templates.forEach(([name,w,h,ratio],index)=>{
        const b=btn(grid,"",()=>create(index));
        const art=add(b,"div","","templateArt");
        const frame=add(art,"div");
        frame.style.aspectRatio=w+"/"+h;
        frame.style.height=(h>=w?100:h/w*145)+"%";
        add(frame,"i");add(frame,"i");add(frame,"i");
        const caption=add(b,"div","","caption");
        add(caption,"strong",name);add(caption,"span",ratio);
        b.title=w+" × "+h+" px";
      });
    }
    const controls=add(body,"div","","homeLine collection");
    add(controls,"h2",page==="Home"?"Recent projects":"Projects");
    const q=add(controls,"input");q.type="search";q.placeholder=tr("Search");q.value=search;
    q.setAttribute("aria-label",tr("Search"));
    input(controls,"",sort,["Modified","Name"],v=>{sort=v;render()}).setAttribute("aria-label",tr("Modified")+" / "+tr("Name"));
    const views=add(controls,"div","","views");
    for(const mode of ["Grid","List"]){
      const b=glyph(views,mode,mode,()=>{prefs.projectView=mode;applyPrefs(true);view()});
      b.dataset.view=mode;
    }
    function view(){
      body.dataset.view=prefs.projectView;
      for(const b of views.children)b.setAttribute("aria-pressed",String(b.dataset.view===prefs.projectView));
    }
    view();
    const results=add(body,"div","","projectsArea");
    let items=[];
    function section(title,rows){
      if(!rows.length)return;
      if(title)add(results,"h2",title);
      const list=add(results,"div","","recentList");
      for(const item of rows){
        const r=add(list,"div","","recent");
        const b=btn(r,"",()=>open(item.id));
        const thumb=add(b,"div","","projectThumb");projectArt(thumb,item);
        const text=add(b,"div","","details");
        add(text,"strong",item.name);
        add(text,"span",item.w+" × "+item.h+" · "+item.fps+" FPS · "+item.duration/1000+" s");
        add(b,"time",new Date(item.modified).toLocaleString(document.documentElement.lang,{dateStyle:"medium",timeStyle:"short"}));
        b.title=item.file||item.name;
        const more=named(btn(r,"⋯",e=>showMenu(item,e,more),"more"),"More actions");
        r.oncontextmenu=e=>{e.preventDefault();showMenu(item,e,more)};
      }
    }
    const picker=add(body,"input");picker.type="file";picker.hidden=true;picker.multiple=true;picker.accept=".json,.png,.jpg,.jpeg,.webp";
    picker.onchange=async()=>{
      try{await drop([...picker.files])}catch(err){alert(err.message)}finally{picker.value=""}
    };
    function render(){
      results.replaceChildren();
      body.classList.toggle("noProjects",!items.length);
      const matches=items.filter(x=>x.name.toLowerCase().includes(search.toLowerCase().trim()))
        .sort((a,b)=>sort==="Modified"?b.modified-a.modified:a.name.localeCompare(b.name));
      const pins=new Set(prefs.pins);
      const fixed=matches.filter(x=>pins.has(x.id));
      controls.firstChild.textContent=tr(fixed.length?"Pinned projects":page==="Home"?"Recent projects":"Projects");
      section("",fixed);
      section(fixed.length?"Recent projects":"",matches.filter(x=>!pins.has(x.id)));
      if(items.length&&!matches.length)add(results,"p","No matches","empty");
      for(const el of [q,q.nextSibling,views])el.hidden=!items.length;
      const target=btn(results,"",()=>picker.click(),items.length?"dropZone":"dropZone emptyZone");
      icon(target,"Drop");
      if(!items.length)add(target,"strong","No projects yet");
      add(target,"span","Drop images or a project here");add(target,"u","or browse files");
      if(!items.length)add(target,"small","PNG, JPG, WebP · JSON");
    }
    q.oninput=()=>{search=q.value;render()};
    try{items=await library("recent")}catch(err){add(results,"p",err.message);return}
    if(current!==ticket||home.hidden)return;
    resume.replaceChildren();
    const last=items.find(x=>x.id===prefs.lastId)||items.slice().sort((a,b)=>b.modified-a.modified)[0];
    if(last){
      add(resume,"h2","Continue last project");
      const b=btn(resume,"",()=>open(last.id));
      projectArt(add(b,"div","","projectThumb"),last);
      add(b,"strong",last.name);icon(b,"Arrow");b.title=last.name;
    }
    render();
  }
  return show;
}
function lessonCrop(i){
  const [x,y,width]=[[0,75,800],[0,210,800],[220,35,340],[410,330,390],[408,322,275],[225,265,460],[125,115,625],[261,48,315],[0,240,800],[0,128,800],[200,38,380]][i];
  return [x,y,width,width*.4];
}
