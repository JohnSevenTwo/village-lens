// Only worksheet values are read. VBA, styles, external links and formulas are never executed.
importScripts('fflate.js','store.js');
function unpack(buffer) {
  if (buffer.byteLength > 30000000) throw Error('This file is too large. Choose the MIMU v9.7 Countrywide workbook.');
  const wanted = ['sharedStrings',...[4,7,8,1,3,5,6].map(i=>'worksheets/sheet'+i)].map(s=>'xl/'+s+'.xml');
  let budget = 115000000;
  const files = fflate.unzipSync(new Uint8Array(buffer), {filter: f=>{
    if (!wanted.includes(f.name)) return false;
    budget -= f.originalSize;
    if (budget < 0) throw Error('Workbook exceeds the import limit.');
    return true;
  }});
  const wrong = 'Choose the full, unmodified MIMU v9.7 Countrywide workbook. VillageOnly lacks Burmese township names.';
  if (wanted.some(k=>!files[k])) throw Error(wrong);
  function xml(i) {
    const text = new TextDecoder().decode(files[wanted[i]]);
    delete files[wanted[i]];
    return text;
  }
  const ent = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
  const decode = s=>s.replace(/&(\w+);/g,(m,k)=>ent[k] || m).trim();
  const shared = Array.from(xml(0).matchAll(/<si>([\s\S]*?)<\/si>/g), m=>
    decode(m[1].replace(/<[^>]*>/g,'')));
  function read(i,fields,check,consume,header=6) {
    let checked = false;
    for (const m of xml(i).matchAll(/<row\b[^>]*\br="(\d+)"[^>]*>([\s\S]*?)<\/row>/g)) {
      if (+m[1]<header) continue;
      const row = {};
      for (const c of m[2].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)><v>([^<]+)<\/v>/g)) {
        if (!fields.includes(c[1])) continue;
        row[c[1]] = c[2].includes('t="s"') ? shared[+c[3]] : decode(c[3]);
      }
      if (+m[1]===header) {
        checked = check(row);
        if (!checked) throw Error(wrong);
      } else if (checked) consume(row);
    }
    if (!checked) throw Error(wrong);
  }
  const towns = {}, tracts = {}, rows = [];
  const townships=[];
  read(1,'BEFGP',r=>r.G==='Township_Name_MMR',r=>{
    if(r.E) towns[r.E]=r.G;
    if(r.P==='Active' && r.E && r.G && r.F)townships.push({tid:r.E,mm:r.G,town:r.F,state:r.B});
  });
  const other=[];
  function area(kind,code,en,mm,state='',parent='',tid='',point=''){
    if(code && en && mm)other.push({kind,code,en,mm,state,parent,tid,point});
  }
  function coords(lat,lon){
    return +lat>=9 && +lat<=29 && +lon>=92 && +lon<=102 ?
      [+lat,+lon].map(x=>x.toFixed(6)).join(', ') : '';
  }
  read(4,'ABCL',r=>r.C==='SR_Name_MMR',r=>{
    if(r.L==='Active')area(r.C.includes('ပြည်နယ်')?'State':r.C.includes('တိုင်း')?'Region':'Union Territory',r.A,r.B,r.C);
  },1);
  read(5,'BEFGP',r=>r.G==='District_Name_MMR',r=>{
    if(r.P==='Active')area('District',r.E,r.F,r.G,r.B);
  },1);
  read(6,'BEFGHIJKS',r=>r.I==='Town_Name_MMR',r=>{
    if(r.S==='Active')area(/ City$/.test(r.H)?'City':'Town',r.G,r.H.replace(/\s*(Town|City)$/,''),r.I,r.B,r.F,r.E,coords(r.K,r.J));
  });
  read(7,'BEHIJKS',r=>r.K==='Ward_Name_MMR',r=>{
    if(r.S==='Active')area('Ward',r.I,r.J,r.K,r.B,r.H,r.E);
  });
  read(2,'BEFGHIQ',r=>r.I==='Village_Tract_Name_MMR',r=>{
    if(r.G) tracts[r.G]=r.I;
    if(r.Q==='Active')area('Village tract',r.G,r.H,r.I,r.B,r.F+' Township',r.E);
  });
  postMessage({stage:'Indexing villages and coordinates…'});
  let gps=0;
  read(3,'BEFGHIJKLMNOW',r=>r.K==='Village_Name_MMR' && r.J==='Village_Name_Eng' && r.N==='Longitude' &&
      r.O==='Latitude' && r.W==='MIMU_Village_Mapping_Status', r=>{
    if (r.W!=='Active' || !r.I || !(r.K || r.M)) return;
    if (!towns[r.E]) throw Error(wrong);
    const point=coords(r.O,r.N);
    if (point) gps++;
    rows.push({name:r.K||r.M, alias:r.M||'', en:r.J, enAlias:r.L||'', code:r.I, state:r.B, town:r.F,
      mm:towns[r.E], tid:r.E, tract:r.H, tractMM:tracts[r.G]||'',
      point});
  });
  if (rows.length<65000 || gps<50000) throw Error(wrong);
  return {rows,townships,other,stats:{count:rows.length,gps,version:'9.7',places:other.length+townships.length}};
}
onmessage = async ({data})=>{
  try {
    if (!data.file || data.file.size>30000000) throw Error('Choose the full MIMU v9.7 Countrywide workbook.');
    const buffer=await data.file.arrayBuffer();
    postMessage({stage:'Reading township and village tract names…'});
    const {rows,townships,other,stats} = unpack(buffer);
    postMessage({stage:'Saving on this device…'});
    await localData(null,{rows,townships,other,stats});
    postMessage({stats});
  } catch(e) { postMessage({error:e.message || 'Import failed. Please choose the Countrywide workbook.'}); }
};
