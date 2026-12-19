if(input.layers){
  prefs.reduceMotion=true;
  await control("open",[],input);
  for(const im of document.querySelectorAll("[data-art]"))cache.set(im.getAttribute("src"),im);
  const test=location.hash.slice(1).split(",");
  await control("mode",[test[0]||"Masking"]);
  if(test.includes("panel"))select(p.layers.find(n=>n.name==="Guitar"));
  if(test.includes("graph"))await click("transport","Graph");
  if(test.includes("tour"))await click("menus","Learn");
  if(test.includes("brush"))await click("right","Brush");
  if(test.includes("edit"))await click("right","Edit mask");
  if(test.includes("menu"))layerMenu({clientX:200,clientY:190},current());
  draw();
}
