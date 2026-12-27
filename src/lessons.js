// Each step is acknowledged by a successful editor operation.
export const lessons=[
  ["Fit","Giao diện","Chọn một lớp, cuộn để zoom và nhấn Fit bên trái để căn lại trang."],
  ["Import","Nhập manga","Chọn Import để thêm PNG, JPEG hoặc WebP. Có thể dùng ảnh mẫu ngay bên dưới."],
  ["Bézier","Masking và tách lớp","Nhấp và kéo điểm neo quanh tóc. Kiểm tra Preview rồi nhấn Split mask."],
  ["Clone","Vẽ bù","Alt + nhấp để lấy mẫu trên lớp Body. Kéo Clone vào vùng tóc bị khuyết."],
  ["Pivot","Đặt Pivot","Nhấp gốc tóc để đặt tâm xoay. Dùng FK để kiểm tra."],
  ["Parent","Rigging và Parenting","Chọn Hair và đặt Parent là Body. Khi xoay Body, tóc sẽ đi theo."],
  ["◇ Set key","Keyframe và Graph Editor","Đặt hai key ở hai thời điểm cùng kênh. Mở Graph rồi kéo dọc một điểm."],
  ["Puppet Pin","Puppet Pin và chuyển động phụ","Chọn Puppet Pin, nhấp lên tóc rồi kéo pin ở thời điểm khác. Về đầu timeline, chọn Animation rồi Secondary motion."],
  ["Composition","Composition, Camera và Audio","Mở Composition, tạo composition con. Chọn Compositing, đặt key camera. Dùng File → Import audio thêm âm thanh."],
  ["Export","Xuất video","Chọn Export → Render MP4. Bản web dùng Save JSON for FFmpeg rồi chạy manga render trên máy."],
  ["Energy Aura","VFX Studio","Chọn Energy Aura cho lớp Hair. Bấm ◇ cạnh intensity, tua tới 1 giây rồi kéo thanh intensity để tạo khóa thứ hai. Dùng Bỏ qua để so sánh."]
];
export function practiceCanvas(){
  const canvas=document.createElement("canvas");
  canvas.width=800;canvas.height=600;
  const c=canvas.getContext("2d");
  c.fillStyle="#faf8f2";c.fillRect(0,0,800,600);
  c.strokeStyle="#202330";c.lineWidth=5;c.lineJoin=c.lineCap="round";
  function shape(d,color){
    const path=new Path2D(d);
    if(color){c.fillStyle=color;c.fill(path)}
    c.stroke(path);
  }
  shape("M340 290 L330 347 Q205 354 198 590 H570 Q573 360 439 347 L430 287Z","#e4d9ca");
  shape("M324 342 Q376 417 445 340 Q571 363 560 590 H204 Q201 356 324 342Z","#879ab2");
  shape("M280 144 Q247 289 389 326 Q496 292 486 145Z","#fff8ee");
  shape("M269 254 Q186 40 370 33 Q553 20 498 265 L459 167 L438 207 L407 136 Q360 202 291 221 L327 163Z","#404355");
  shape("M310 233 Q336 214 358 234 M404 232 Q426 214 449 231 M370 281 Q388 289 405 278 M280 419 L299 586 M354 403 L390 465 L431 403");
  for(const x of [338,426]){c.beginPath();c.ellipse(x,239,9,15,0,0,Math.PI*2);c.fillStyle="#242532";c.fill()}
  shape("M490 371 Q542 344 566 404 L617 483 L658 365 L711 383 L672 543 Q651 605 590 566 L475 442Z","#fff8ee");
  shape("M658 365 Q626 297 650 286 L670 315 L677 233 Q702 218 699 305 Q759 301 711 383Z","#fff8ee");
  shape("M464 449 Q463 344 524 359 Q552 364 584 425 L511 493Z","#879ab2");
  c.lineWidth=2;c.strokeStyle="#dcdfed";
  shape("M271 158 Q264 92 334 68 M293 132 Q312 81 354 74 M428 77 Q474 92 485 147");
  return canvas;
}

export function lessonHint(i,language){
  if(i===10&&language!=="Tiếng Việt")
    return "Add Energy Aura to Hair. Click the diamond beside intensity. Move to 1 second and drag intensity to set a second key. Compare with Bypass.";
  return lessons[i][2];
}
