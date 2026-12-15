importScripts('store.js','myanmar.js','match.js','engine.js');
chrome.runtime.onInstalled.addListener(async({reason})=>{
  chrome.contextMenus.removeAll(()=>chrome.contextMenus.create({id:'find',contexts:['selection'],title:'Find place in MIMU'}));
  if(reason==='install'||(reason==='update'&&!(await localData('stats'))?.places))chrome.runtime.openOptionsPage();
});
let pending,writing=Promise.resolve();
function index(){
  return pending ||= Promise.all(['rows','townships','other','aliases'].map(key=>localData(key)))
    .then(([rows,...data])=>rows ? createEngine(rows,...data) : null).catch(e=>{pending=null;throw e});
}
async function launch(tab,mode='manual',term=''){
  try{
    if(!(await localData('stats'))?.places){
      if(mode!=='auto')await chrome.runtime.openOptionsPage();
      return;
    }
    const target={tabId:tab.id};
    await chrome.scripting.executeScript({target,func:(mode,term)=>{globalThis.vlLaunch={mode,term}},args:[mode,term]});
    await chrome.scripting.executeScript({target,files:['cartography.js','atlas.js','reader.js']});
  }catch{
    if(mode!=='auto')chrome.tabs.create({url:chrome.runtime.getURL('setup.html?paste=1')});
  }
}
chrome.action.onClicked.addListener(tab=>launch(tab));
chrome.contextMenus.onClicked.addListener((info,tab)=>{
  if(info.menuItemId==='find')launch(tab,'find',(info.selectionText||'').trim().slice(0,100));
});
async function handle(msg,sender){
  switch(msg.op){
    case 'reset': pending=null;return true;
    case 'setup': await chrome.runtime.openOptionsPage();return true;
    case 'site': {
      const url=new URL(sender.url);
      if(!['http:','https:'].includes(url.protocol))return false;
      await chrome.tabs.create({url:chrome.runtime.getURL('setup.html?site='+encodeURIComponent(url.protocol+'//'+url.hostname+'/*'))});return true;
    }
    case 'auto': if(sender.tab)await launch(sender.tab,'auto');return true;
    case 'borders': return (await fetch(chrome.runtime.getURL('borders.json'))).json();
    case 'aliases':return {aliases:(await localData('aliases'))||[]};
    case 'save':case 'forget':{
      const term=msg.text.trim();
      if(!term||term.length>100)throw Error('Choose a short place name first.');
      const job=writing.then(async()=>{
        const list=(await localData('aliases')||[]).filter(a=>a.text.toLowerCase()!==term.toLowerCase());
        if(msg.op==='save'){
          const row=(await index())?.record(msg.code);
          if(!row)throw Error('No matching PCode.');
          list.push({text:term,code:row.code,name:row.en+' · '+(row.kind||row.town)});
        }
        await localData(null,{aliases:list});pending=null;return {aliases:list};
      });
      writing=job.catch(()=>{});
      return job;
    }
  }
  const db=await index();
  if(!db){pending=null;return {error:'Import MIMU data in settings first.'}}
  if(msg.op==='scan')return db.scan(msg.blocks,msg.scopes,(await localData('encoding'))||'auto');
  if(msg.op==='lookup')return {rows:db.lookup(msg.key)};
  if(msg.op==='search')return {rows:db.search(msg.term,msg.area)};
  return false;
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return;
  handle(msg,sender).then(reply).catch(e=>reply({error:e.message}));
  return true;
});
