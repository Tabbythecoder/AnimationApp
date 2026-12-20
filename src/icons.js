// A small local set of 20px line icons. The label remains the accessible name.
const paths={
  Panel:"M2 3h16v14H2zM8 3v14",
  Pin:"M8 2l10 10m-2-2-5 3-1 4-7-7 4-1 3-5M7 13l-5 5",
  List:"M3 5h1m3 0h10M3 10h1m3 0h10M3 15h1m3 0h10",
  Grid:"M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z",
  Keyboard:"M1 4h18v12H1zM4 8h.5m3 0H8m3 0h.5m3 0h.5M6 12h8",
  Play:"M6 3l10 7-10 7z",
  Drop:"M10 2v10m-4-4 4 4 4-4M3 12v5h14v-5",
  Storage:"M2 11l3-7h10l3 7v5H2zM2 11h16M5 13.5h1",
  Arrow:"M4 10h12m-5-5 5 5-5 5",
  Image:"M3 3h14v14H3zM3 14l5-5 7 8M12 7h1",
  Home:"M2 9l8-7 8 7v8h-6v-6H8v6H2z",Projects:"M2 16V4h6l2 2h7v3M2 16l3-7h14l-3 7z",Learn:"M10 17Q6 14 2 15V4Q7 3 10 6Q13 3 18 4V15Q14 14 10 17V6",New:"M10 3v14M3 10h14", Settings:"M8 2h4l1 2 3 1 2 3-1 2 1 2-2 3-3 1-1 2H8l-1-2-3-1-2-3 1-2-1-2 2-3 3-1zM13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  Cut:"M4 3l12 14M16 3L4 17M7 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0M19 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  Copy:"M7 7V3h10v10h-4M3 7h10v10H3z",
  Paste:"M7 4H4v13h12V4h-3M7 2h6v4H7z",
  Duplicate:"M7 7V3h10v10h-4M3 7h10v10H3zM6 12h4M8 10v4",
  Rename:"M3 17l1-4L14 3l3 3L7 16zM12 5l3 3",
  Delete:"M3 5h14M8 5V3h4v2M5 7l1 10h8l1-10M9 8v6M11 8v6",
  Hide:"M2 2l16 16M8 5q6-1 10 5l-2 3M5 6l-3 4q4 6 11 5",
  Show:"M2 10q8-11 16 0-8 11-16 0M13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  Lock:"M4 8h12v9H4zM6 8V6a4 4 0 0 1 8 0v2",
  Unlock:"M4 8h12v9H4zM6 8V6a4 4 0 0 1 8 0",
  Solo:"M3 3h14v14H3zM13 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  Preview:"M3 3h14v11H3zM10 14v3M6 17h8",
  Bring:"M3 3h14M10 17V6m-5 5 5-5 5 5",
  Send:"M3 17h14M10 3v11m-5-5 5 5 5-5",
  "Move Up":"M10 17V3m-6 6 6-6 6 6",
  "Move Down":"M10 3v14m-6-6 6 6 6-6",
  Group:"M3 3h10v10H3zM7 13v4h10V7h-4",
  Ungroup:"M2 2h7v7H2zM11 11h7v7h-7z",
  Edit:"M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4",
  Invert:"M10 2a8 8 0 1 1 0 16 8 8 0 1 1 0-16v16",
  Reset:"M3 4v5h5M3 9a7 7 0 1 1 1 5",
  "Set Pivot":"M10 3a7 7 0 1 1 0 14 7 7 0 1 1 0-14M10 1v5M10 14v5M1 10h5M14 10h5",
  "Set Parent":"M8 7l4-4a4 4 0 0 1 5 5l-4 4M7 8l-4 4a4 4 0 0 0 5 5l4-4M7 13l6-6",
  Clear:"M4 4l12 12M4 16L16 4",
  Add:"M10 2l8 8-8 8-8-8z"
};
export function icon(button,name){
  if(!document.createElementNS)return;
  const make=tag=>document.createElementNS("http://www.w3.org/2000/svg",tag);
  const svg=make("svg"),path=make("path");
  svg.setAttribute("viewBox","0 0 20 20");
  svg.setAttribute("aria-hidden","true");
  path.setAttribute("d",paths[name]||paths[name.split(" ")[0]]||paths.Edit);
  svg.append(path);button.prepend(svg);
}
