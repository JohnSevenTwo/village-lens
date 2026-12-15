globalThis.vlAtlas=async function({root,shadow,items,make,button,ask,choose}){
  const L=vlGeo;
  if(!shadow.vlStyles){
    const sheet=new CSSStyleSheet();
    sheet.replaceSync(vlMapCSS+'\n'+
      '.vlCanvas{background:#dcebed;height:clamp(185px,39vh,390px);border:1px solid #c8dcd7;border-radius:12px;margin:9px 0;isolation:isolate}'+
      '.vlPin{display:grid;place-items:center;background:#086458;border:2px solid white;color:white;font:700 12px Segoe UI,sans-serif;border-radius:50%;box-shadow:0 2px 6px #263e4277}'+
      '.vlPin.ref{background:#286791}.vlPin.on{background:#ffd064;color:#152f28;border-color:#153e35}'+
      '.vlCanvas .leaflet-control-attribution{font-size:10px}.vlCanvas a{padding:0}.vlCanvas .leaflet-control-zoom a{line-height:30px}'+
      '.vlCanvas .leaflet-tooltip{background:#fffc;border:0;color:#305851;box-shadow:none;padding:1px 3px;font-size:10px}'+
      '.vlCanvas .leaflet-tooltip:before{display:none}.vlCanvas .leaflet-tile{border-radius:0}.vlCanvas .leaflet-interactive{outline-offset:3px}'+
      '.vlEntry{display:flex;align-items:center;text-align:left;width:100%;gap:10px;padding:8px 3px;border-top:1px solid #deebe4;border-radius:0}'+
      '.vlEntry b{min-width:28px;background:#e4f0ed;border-radius:50px;text-align:center;padding:3px}.vlEntry.selected{background:#fff4d8}.vlEntry span{flex:1;overflow-wrap:anywhere}.vlEntry small{display:block}');
    shadow.adoptedStyleSheets=[...shadow.adoptedStyleSheets,sheet];shadow.vlStyles=true;
  }
  const visible=items.filter(h=>h.pin);
  const toolbar=make(root,'div',null,'line');
  const canvas=make(root,'div',null,'vlCanvas');
  const map=L.map(canvas,{zoomControl:true,attributionControl:true,minZoom:4,maxZoom:18,preferCanvas:true,zoomAnimation:false,fadeAnimation:false});
  map.attributionControl.setPrefix(false);
  const groups=new Map();
  for(const h of visible){
    if(!groups.has(h.pin.point))groups.set(h.pin.point,[]);
    groups.get(h.pin.point).push(h);
  }
  const positions=[...groups.keys()].map(s=>s.split(', ').map(Number));
  function fit(){
    if(!positions.length)map.setView([20.5,96],5);
    else map.fitBounds(positions,{padding:[34,34],maxZoom:10,animate:false});
  }
  fit();
  const status=make(root,'small','Offline · Township outlines from 2019');
  const note=make(root,'div');
  const credit=make(note,'a','geoBoundaries · Myanmar Analytics Project / USAID · CC BY 4.0');
  credit.href='https://www.geoboundaries.org/api/current/gbOpen/MMR/ADM3/';credit.target='_blank';credit.rel='noreferrer';credit.style.cssText='font-size:10px;padding:0;color:#56746e;text-decoration:underline';
  let tiles=null,base='Offline',borders=null,enabled=true,disposed=false;
  const polygonStyle=()=>({weight:base==='Offline'?1:1.4,color:base==='Satellite'?'#ffedab':'#477972',
    opacity:enabled ? .72 : 0,fillColor:'#f6f4df',fillOpacity:base==='Offline' ? .94 : 0,interactive:false});
  const controls=[];
  function layer(name){
    base=name;
    for(const c of controls)c.style.background=c.textContent===name?'#b8e4d7':'';
    if(tiles)tiles.remove();tiles=null;
    borders?.setStyle(polygonStyle());
    if(name==='Offline'){status.textContent='Offline · Township outlines from 2019';return}
    const street=name==='Street';
    const url=street?'https://tile.openstreetmap.org/{z}/{x}/{y}.png':'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg';
    const opts={attribution:street?'<a target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>':'NASA GIBS · Blue Marble',maxZoom:18,maxNativeZoom:street?18:8,referrerPolicy:'origin',keepBuffer:1};
    const tile=L.tileLayer(url,opts);
    tiles=tile;
    tile.on('tileerror',()=>{if(tiles===tile)status.textContent='Some tiles unavailable. Switch to Offline or try another layer.'});
    status.textContent=street?'Online · OpenStreetMap street tiles':'Online · NASA Blue Marble overview, limited detail';
    tile.addTo(map);
  }
  for(const name of ['Offline','Street','Satellite'])controls.push(button(toolbar,name,name==='Offline'?'Show local boundaries':'Load online '+name.toLowerCase()+' tiles for this area',()=>layer(name)));
  button(toolbar,'Fit','Fit all mapped places',fit);
  layer('Offline');
  const info=make(root,'div',null,'rowline');
  const check=make(info,'label');const cb=make(check,'input');cb.type='checkbox';cb.checked=true;cb.style.cssText='display:inline;width:auto;margin:0 5px 0 0';
  check.append('Boundaries');
  cb.onchange=()=>{enabled=cb.checked;borders?.setStyle(polygonStyle())};
  make(info,'small',visible.length+' / '+items.length+' mapped');
  const list=make(root,'div'),buttons=new Map(),markers=new Map();
  if(!visible.length)make(list,'p','No unique pin yet. Open a mention to review its candidates.');
  if(items.length>visible.length)make(list,'small','Unpinned names need a choice or have no coordinates.');
  let current;
  function select(h){
    current=h;
    for(const [item,el] of buttons)el.classList.toggle('selected',item===h);
    for(const [point,m] of markers)m.getElement()?.classList.toggle('on',point===h.pin?.point);
    choose(h,true);
    if(h.pin)map.panInside(h.pin.point.split(', ').map(Number),{padding:[35,35]});
  }
  for(const [point,group] of groups){
    const h=group[0],n=items.indexOf(h)+1;
    const icon=L.divIcon({className:'vlPin'+(h.pin.kind==='Township'?' ref':''),html:String(n),iconSize:[29,29]});
    const marker=L.marker(point.split(', ').map(Number),{icon,title:group.map(x=>x.pin.name).join(' / '),alt:h.pin.name}).addTo(map);
    markers.set(point,marker);
    marker.on('click',()=>{
      const next=group[(group.indexOf(current)+1)%group.length];select(next);
      buttons.get(next)?.scrollIntoView({block:'nearest'});
    });
  }
  items.forEach((h,i)=>{
    const line=make(list,'div',null,'rowline');
    const btn=button(line,'','Jump to mention '+(i+1),()=>select(h),'vlEntry');
    make(btn,'b',String(i+1));
    const label=make(btn,'span',h.range.toString());
    make(label,'small',[h.pin?.name||'No pin',h.confidence].join(' · '));
    buttons.set(h,btn);
    button(line,'›','Review mention '+(i+1),()=>choose(h,false));
  });
  const clean=()=>{disposed=true;map.remove()};
  ask({op:'borders'}).then(data=>{
    if(disposed||!root.isConnected)return;
    borders=L.geoJSON(data,{style:polygonStyle,interactive:false}).addTo(map);
    const labels=L.layerGroup().addTo(map);
    function drawLabels(){
      labels.clearLayers();if(!enabled||map.getZoom()<8||base!=='Offline')return;
      const used=[];
      borders.eachLayer(l=>{
        const pt=l.getBounds().getCenter();
        if(!map.getBounds().contains(pt))return;
        const p=map.latLngToContainerPoint(pt);
        if(used.some(q=>Math.abs(p.x-q.x)<88&&Math.abs(p.y-q.y)<27))return;
        used.push(p);
        const s=document.createElement('span');s.textContent=l.feature.properties.name;
        L.tooltip({permanent:true,direction:'center',interactive:false}).setLatLng(pt).setContent(s).addTo(labels);
      });
    }
    map.on('moveend layertrigger',drawLabels);cb.addEventListener('change',drawLabels);
    toolbar.addEventListener('click',drawLabels);drawLabels();
  }).catch(()=>{status.textContent='Boundary data unavailable. Reopen the map.'});
  return clean;
};
