const el=id=>document.getElementById(id);
function ready(stats){
  if (!stats) return;
  if(!stats.places){
    el('db').textContent='Add town coordinates';
    el('info').textContent='Your previous import includes only villages. Choose the same Countrywide workbook once more to add town pins and other places.';
    return;
  }
  el('ready').hidden=false;
  el('preferences').hidden=false;
  el('db').textContent='Local place index';
  el('info').textContent=stats.count.toLocaleString('en-US')+' villages and '+stats.places.toLocaleString('en-US')+' other places. January 2026 release.';
  el('choose').textContent='Replace workbook…';
  if(location.search.includes('paste'))el('input').focus();
}
localData('stats').then(ready);
function status(text,error=false){
  el('status').className=error?'error':'';
  el('status').textContent=text;
}
async function load(file){
  let worker;
  el('choose').disabled=true;
  try{
    status('Opening workbook…');
    worker=new Worker('import.js');
    const stats=await new Promise((resolve,reject)=>{
      worker.onmessage=({data})=>{
        if(data.stage)status(data.stage);
        else if(data.stats)resolve(data.stats);
        else reject(Error(data.error));
      };
      worker.onerror=e=>reject(Error(e.message||'Cannot open the workbook.'));
      worker.postMessage({file});
    });
    await chrome.runtime.sendMessage({op:'reset'});
    ready(stats);status('Import complete. Try the example above.');
    window.scrollTo(0,0);
  }catch(e){status(e.message,true)}
  finally{
    worker?.terminate();
    el('choose').disabled=false;
  }
}
el('choose').onclick=()=>el('file').click();
el('file').onchange=()=>{
  const file=el('file').files[0];
  if(file)load(file);
  el('file').value='';
};
function scan(){
  const p=el('preview');
  const text=el('input').value.trim();
  if(!text){el('input').focus();return}
  p.replaceChildren(...text.split(/\r?\n/).map(s=>{
    const d=document.createElement('div'); d.textContent=s;return d;
  }));
  p.hidden=false;
  runVillageLens(p);
  p.scrollIntoView({block:'nearest'});
}
el('scan').onclick=scan;
el('sample').onclick=()=>{
  el('input').value='ဖျာပုံမြို့နယ်၊ ဓနုံးချောင်းကျေးရွာ။\nDa None Chaung village in Wakema Township.\nပုသိမ်မြို့နယ်၊ ဟင်္သာတမြို့နယ်။';
  scan();
};

const send=msg=>chrome.runtime.sendMessage(msg);
function item(parent,text,action,fn){
  const line=document.createElement('div');line.className='row pref';
  const label=document.createElement('span');label.textContent=text;line.append(label);
  if(action){
    const button=document.createElement('button');button.textContent=action;button.className='link';
    button.onclick=fn;line.append(button);
  }
  parent.append(line);
}
async function spellings(){
  const data=await send({op:'aliases'});
  el('saved').replaceChildren();
  if(!data.aliases?.length)item(el('saved'),'No saved spellings. Use Find in the reading panel to add one.');
  for(const a of data.aliases||[])item(el('saved'),a.text+' → '+a.name+' · '+a.code,'Forget',async()=>{
    await send({op:'forget',text:a.text});spellings();
  });
}
const site=new URLSearchParams(location.search).get('site');
async function disable(script){
  await chrome.scripting.unregisterContentScripts({ids:[script.id]});
  await chrome.permissions.remove({origins:script.matches});
  await sites();
}
async function sites(){
  const scripts=await chrome.scripting.getRegisteredContentScripts();
  el('sites').replaceChildren();
  if(!scripts.length)item(el('sites'),'No sites enabled. Choose Auto from the reading panel on a site to add it.');
  for(const script of scripts)item(el('sites'),script.matches[0],'Disable',()=>disable(script));
  if(!site || !/^https?:\/\/[a-z0-9.-]+\/\*$/i.test(site))return;
  el('site').hidden=false;
  const found=scripts.find(s=>s.matches[0]===site);
  el('domain').textContent='Allow Village Lens to read pages on '+new URL(site).hostname+' and highlight places automatically. Matching stays on your device.';
  el('siteToggle').textContent=found?'Disable automatic highlights':'Enable on this site';
  el('siteToggle').onclick=async()=>{
    try{
      if(found){await disable(found);el('siteStatus').textContent='Disabled. Refresh open tabs to stop scanning.';return}
      if(!await chrome.permissions.request({origins:[site]})){
        el('siteStatus').textContent='Permission declined. Manual scanning is still available.';return;
      }
      await chrome.scripting.registerContentScripts([{id:'lens-'+crypto.randomUUID(),matches:[site],js:['auto.js'],runAt:'document_idle',persistAcrossSessions:true}]);
      el('siteStatus').textContent='Enabled. Refresh the article to see automatic highlights.';
      await sites();
    }catch(e){el('siteStatus').textContent=e.message}
  };
}
localData('encoding').then(v=>el('encoding').value=v||'auto');
el('encoding').onchange=()=>localData(null,{encoding:el('encoding').value});
sites();spellings();
window.addEventListener('focus',()=>{sites();spellings()});
