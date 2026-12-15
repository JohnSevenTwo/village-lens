// Keep an offset map so a match can be highlighted across inline elements.
function fold(raw) {
  const pos=[];
  let text='';
  for (let i=0;i<raw.length;i++) {
    if (/[\s\u200b-\u200d\ufeff]/.test(raw[i]) ||
        (/[-‐‑–]/.test(raw[i]) && /[A-Za-z0-9]/.test(raw[i-1]||'') && /[A-Za-z0-9]/.test(raw[i+1]||''))) continue;
    text+=raw[i]; pos.push(i);
  }
  return {text:text.replace(/\u103a\u1037/g,'\u1037\u103a'),pos};
}
function makeIndex(rows,directory=[],other=[]) {
  const villages=new Map(), towns=new Map(), english=new Map();
  function add(map,key,value) {
    if (!key) return;
    if (!map.has(key)) map.set(key,[]);
    const vals=map.get(key);
    if (!vals.includes(value)) vals.push(value);
  }
  const areas=new Map(),lengths=new Map(),bare=new Map(),variants=new Map();
  const variantKeys=new Set();
  function variantsFor(s){
    const forms=new Set();
    if(/[a-z]/.test(s)){
      for(const [a,b] of [['hpy','phy'],['hpa','pa'],['aung','oung'],['kyaung','kyaun'],['yae','yay'],['chaung','choung'],['hlaing','hline'],['thar','tha'],['gyie','gyi'],['kone','kon'],['ywar','ywa'],['shwe','shway'],['oo','u'],['yar','ya']]){
        if(s.includes(a))forms.add(s.replaceAll(a,b));
      }
    }else{
      for(const [a,b] of [['ဦ','ဦး'],['ဉ','ဥ'],['ည','ဉ'],['ေါ','ော'],['ော','ေါ'],['ဧ','အေ']]){
        if(s.includes(a))forms.add(s.replaceAll(a,b));
      }
    }
    forms.delete(s);
    return forms;
  }
  for(const entry of directory)areas.set(entry.tid,entry);
  for(const row of rows) {
    for (const name of [row.en,row.enAlias]) {
      if (!name || !/[a-z]/i.test(name) || /^(?:n\/a|unknown)$/i.test(name)) continue;
      const key=fold(name).text.toLowerCase();
      if (key.length<2) continue;
      add(villages,key,row);
      add(lengths,key.slice(0,2),key.length);
    }
    for(const name of [row.name,row.alias]) {
      if (!name || !/[\u1000-\u1021]/.test(name)) continue;
      const key=fold(name).text;
      add(villages,key,row);
      if (key.endsWith('ကျေးရွာ')) add(villages,key.slice(0,-'ကျေးရွာ'.length),row);
    }
    if(!areas.has(row.tid)){
      const {tid,town,mm,state}=row;
      areas.set(tid,{tid,town,mm,state});
    }
  }
  for(const [name,records] of villages){
    if(name.length<5)continue;
    for(const k of variantsFor(name))if(!villages.has(k))for(const r of records)add(variants,k,r);
  }
  for(const [k,list] of variants){
    variantKeys.add(k);villages.set(k,list);
    if(/[a-z]/.test(k))add(lengths,k.slice(0,2),k.length);
  }
  const placeKeys=new Map(), placeLengths=new Map(),townPoints=new Map();
  function register(name,record,implicit=false){
    if(!name)return;
    const key=fold(name).text.toLowerCase();
    if(key.length<2)return;
    add(placeKeys,key,record);
    add(placeLengths,key.slice(0,2),key.length);
    if(implicit)implicitKeys.add(key);
  }
  const implicitKeys=new Set();
  for(const r of other){
    const suffix={State:'ပြည်နယ်',Region:'တိုင်းဒေသကြီး',District:'ခရိုင်',Town:'မြို့',City:'မြို့',Ward:'ရပ်ကွက်','Village tract':'ကျေးရွာအုပ်စု'}[r.kind];
    register(suffix&&!r.mm.endsWith(suffix)&&!r.mm.includes(suffix+' ')?r.mm+suffix:r.mm,r);
    register(r.en.toLowerCase().endsWith(' '+r.kind.toLowerCase())?r.en:r.en+' '+r.kind,r);
    if(r.kind==='Region')register(r.mm.replace('တိုင်းဒေသကြီး','တိုင်း'),r);
    if(r.kind==='Town'||r.kind==='City'){
      const owner=areas.get(r.tid);
      if(owner && r.point && (fold(owner.mm).text===fold(r.mm).text ||
          fold(owner.town).text.toLowerCase()===fold(r.en).text.toLowerCase()))add(townPoints,r.tid,r);
      if(r.en.length>=5)register(r.en,r,true);
      if(r.mm.length>=5)register(r.mm,r,true);
    }
    if(r.kind==='Union Territory'){register(r.en,r);register('Naypyidaw',r)}
  }
  for (const list of placeLengths.values())list.sort((a,b)=>b-a);
  for(const [id,row] of areas){
    const matches=townPoints.get(id);
    const center=matches?.length===1?matches[0]:null;
    areas.set(id,{...row,kind:'Township',en:row.town,code:id,point:center?.point||'',center:center?.en||''});
    const base=fold(row.mm).text.replace(/မြို့နယ်$/,'');
    add(towns,base+'မြို့နယ်',row.tid);
    if (base.includes('(')) add(towns,base.split('(')[0]+'မြို့နယ်',row.tid);
    const town=fold(row.town).text.toLowerCase();
    for(const key of [town+'township',town+'townships','townshipof'+town,town+'tsp',town+'twp',town+'t/s',town+'မြို့နယ်',base+'township'])add(english,key,row.tid);
    if(base.length>2)add(towns,base+'မ/န',row.tid);
    add(bare,town,row.tid);
    add(bare,base,row.tid);
  }
  const variantTowns=new Map();
  for(const row of areas.values()){
    const town=fold(row.town).text.toLowerCase(),base=fold(row.mm).text;
    const forms=variantsFor(town);
    for(const [match,alias] of [['ye','yay'],['thanbyuzayat','thanphyuzayat'],['hpaan','paan'],['mawlamyine','moulmein'],['pyapon','phyapon']]){
      if(town===match)forms.add(fold(alias).text);
    }
    for(const alt of forms)for(const suffix of ['township','townships','tsp','twp']){
      const key=alt+suffix;
      if(!english.has(key))add(variantTowns,key,row.tid);
    }
    for(const alt of variantsFor(base))if(!towns.has(alt+'မြို့နယ်'))add(variantTowns,alt+'မြို့နယ်',row.tid);
  }
  for(const [key,ids] of variantTowns)(/[a-z]/.test(key)?english:towns).set(key,ids);
  for (const list of lengths.values()) list.sort((a,b)=>b-a);
  // ရွာ can be part of the official name or the village suffix.
  // If both readings exist, allow the locality to narrow the combined set.
  const combined=new Map();
  for(const [name,records] of villages) {
    if(!name.endsWith('ရွာ'))continue;
    const shorter=villages.get(name.slice(0,-'ရွာ'.length));
    if(shorter)combined.set(name+'#',Array.from(new Set([...records,...shorter])));
  }
  function prefixes(map) {
    const index=new Map();
    for (const key of map.keys()) {
      if (map===villages && !/[\u1000-\u109f]/.test(key)) continue;
      add(index,key.slice(0,2),key);
    }
    for(const list of index.values()) list.sort((a,b)=>b.length-a.length);
    return index;
  }
  const names=prefixes(villages), township=prefixes(towns), latin=prefixes(english);
  function scan(blocks,scopes=[]) {
    const hits=[],places=[];
    let carry=null,limited=false;
    for (let b=0;b<blocks.length;b++) {
      if(b && scopes[b]!==scopes[b-1])carry=null;
      const raw=blocks[b], {text,pos}=fold(raw);
      const lower=text.replace(/[A-Z]/g,c=>c.toLowerCase());
      const word=c=>!!c && /[a-z0-9]/i.test(c);
      const mentions=[];
      for(let i=0;i<text.length;i++) {
        const key=township.get(text.slice(i,i+2))?.find(k=>text.startsWith(k,i)) ||
          latin.get(lower.slice(i,i+2))?.find(k=>lower.startsWith(k,i) &&
            !(word(k[0]) && word(raw[pos[i]-1])) &&
            !(word(k.at(-1)) && word(raw[pos[i+k.length-1]+1])));
        const unknown=!key && (text.startsWith('မြို့နယ်',i)?'မြို့နယ်':
          lower.startsWith('township',i) && !word(raw[pos[i]-1]) && !word(raw[pos[i+7]+1])?'township':'');
        if (!key && !unknown) continue;
        const end=i+(key||unknown).length;
        mentions.push({i,end,ids:towns.get(key)||english.get(key)||[],variant:variantTowns.has(key),label:unknown?'':raw.slice(pos[i],pos[end-1]+1)});
        i=end-1;
      }
      // Resolve an initial name sharing the suffix in "A and B townships".
      // Keep the original text offsets for each distinct highlight.
      for(let j=mentions.length-1;j>=0;j--){
        const m=mentions[j];
        if(!m.ids.length)continue;
        const prefix=lower.slice(Math.max(0,m.i-80),m.i);
        const sep=prefix.match(/(?:and|&|နှင့်|နဲ့|နှင့်)$/u);
        if(!sep)continue;
        const end=m.i-sep[0].length;
        for(let i=Math.max(0,end-48,mentions[j-1]?.end||0);i<end;i++){
          const ids=bare.get(lower.slice(i,end));
          if(!ids || word(raw[pos[i]-1]) || (word(text[i]) && word(raw[pos[end-1]+1])))continue;
          if(word(text[i]) && !/townships$/i.test(m.label) && !/\bbetween\s*$/i.test(raw.slice(0,pos[i]))) continue;
          if(!word(text[i]) && !/(?:ကြား|အကြား|တို့)/.test(text.slice(m.end,m.end+12))) continue;
          mentions.splice(j,0,{i,end,ids,label:raw.slice(pos[i],pos[end-1]+1)});
          break;
        }
      }
      for(let j=0;j<mentions.length;j++){
        const m=mentions[j],prev=mentions[j-1];
        if(!m.ids.length)continue;
        if(places.length<600){
          places.push({b,start:pos[m.i],stop:pos[m.end-1]+1,areas:m.ids.map(id=>areas.get(id)),variant:m.variant});
        }else limited=true;
        if(prev?.ids.length && /^(?:and|&|နှင့်|နဲ့|နှင့်|၊|,)$/u.test(lower.slice(prev.end,m.i))){
          const shared={ids:[...new Set([...prev.ids,...m.ids])],label:prev.label+' + '+m.label};
          prev.shared=m.shared=shared;
        }
      }
      function local(i,end) {
        const same=mentions.filter(m=>Math.abs(m.i-i)<320 &&
          !/[။.?!;]/.test(m.i<i ? text.slice(m.end,i) : text.slice(end,m.i)));
        const before=same.filter(m=>m.end<=i).at(-1);
        const after=same.find(m=>m.i>=end);
        if (after && before && /(?:\b(?:in|of|within|near)|,|\()\s*$/i.test(raw.slice(pos[end-1]+1,pos[after.i])))return after;
        if (before || after) return before || after;
        const prior=mentions.filter(m=>m.end<=i).at(-1);
        if (prior) return i-prior.end<500 ? prior : null;
        if (carry) return carry;
        return null;
      }
      let blockedUntil=0;
      for(let i=0;i<text.length;i++) {
        const within=mentions.find(m=>m.i<=i && i<m.end);
        if (within) { i=within.end-1; continue; }
        if (/[\u1039]/.test(text[i-1]||'')) continue;
        const sizes=placeLengths.get(lower.slice(i,i+2));
        if(sizes && !(word(text[i]) && word(raw[pos[i]-1]))){
          for(const size of sizes){
            const end=i+size;
            if(end>text.length || mentions.some(m=>m.i>=i && m.i<end))continue;
            const key=lower.slice(i,end);
            let candidates=placeKeys.get(key);
            if(!candidates || (word(key.at(-1)) && word(raw[pos[end-1]+1])))continue;
            const after=raw.slice(pos[end-1]+1);
            if(/^\s*(?:မြို့နယ်|ကျေးရွာ|ရွာ|village\b|township\b)/i.test(after))continue;
            if(implicitKeys.has(key)){
              if(word(text[i])){
                if(!/[A-Z]/.test(text[i]) || !/(?:\b(?:in|near|from|to|at|around|outside|of)\s+|^|[၊,]\s*)$/i.test(raw.slice(0,pos[i])))continue;
              }else{
                if(i && /[\u1000-\u103f]/.test(raw[pos[i]-1]))continue;
                if(!/^(?:$|[\s၊။,]|တွင်|၌|ကို|သို့|မှာ|အနီး|မှ|သွား|ရှိ|ဘက်)/.test(after))continue;
              }
              // Prefer a complete village name over a shorter unmarked town name.
              const context=local(i,end);
              const tids=(context?.shared||context)?.ids;
              if(tids?.length && villages.get(key)?.some(v=>tids.includes(v.tid)))continue;
              const villageKeys=names.get(text.slice(i,i+2))||[];
              if(villageKeys.some(k=>k.length>size && text.startsWith(k,i)))continue;
              if(lengths.get(key.slice(0,2))?.some(n=>n>size && villages.has(lower.slice(i,i+n)) && i+n<=text.length))continue;
            }
            const near=local(i,end),ids=(near?.shared||near)?.ids||[];
            const narrow=candidates.filter(r=>ids.includes(r.tid));
            if(narrow.length)candidates=narrow;
            if(places.length<600)places.push({b,start:pos[i],stop:pos[end-1]+1,areas:candidates,implicit:implicitKeys.has(key)});
            else limited=true;
            blockedUntil=end;break;
          }
        }
        if(i<blockedUntil){i=blockedUntil-1;continue}
        const isEnglish=!/[\u1000-\u109f]/.test(text[i]) && !/[\u1000-\u109f]/.test(text[i+1]||'');
        if (isEnglish && word(raw[pos[i]-1])) continue;
        const list=isEnglish ? lengths.get(lower.slice(i,i+2))?.map(len=>lower.slice(i,i+len)).filter(k=>villages.has(k))
          : names.get(text.slice(i,i+2));
        if (!list) continue;
        for(const key of list) {
          if (!isEnglish && !text.startsWith(key,i)) continue;
          const end=i+key.length;
          const start=pos[i], stop=pos[end-1]+1;
          if (isEnglish && word(raw[stop]))continue;
          if (mentions.some(m=>m.i>=i && m.i<end)) continue;
          const tail=text.slice(end,end+24);
          const following=raw.slice(stop,stop+32);
          if (/^(?:ကျေးရွာအုပ်စု|အုပ်စု|မြို့|ခရိုင်|တိုင်းဒေသကြီး|ပြည်နယ်)/.test(tail) ||
              /^\s*(?:village[\s-]+tract|township|district|region|state|town|ward)\b/i.test(following)) break;
          const tagged=/^(?:ကျေးရွာ|ရွာ)/.test(tail) || /^[\s-]*villages?\b/i.test(following) ||
            /\bvillage\s+of\s+$/i.test(raw.slice(Math.max(start-24,0),start));
          const near=local(i,end),context=near?.shared||near;
          const ids=context?.ids || [];
          const lookupKey=!tagged && combined.has(key+'#') ? key+'#' : key;
          const options=combined.get(lookupKey)||villages.get(key);
          const preferred=ids.length ? options.filter(r=>ids.includes(r.tid)) : [];
          if(variantKeys.has(key) && !tagged && !preferred.length)continue;
          const left=start===0 || !/[\u1000-\u1049]/.test(raw[start-1]) ||
            /(?:မြို့နယ်|အုပ်စု|မြို့နယ်ရှိ|မြို့နယ်မှ|မြို့နယ်က|မြို့နယ်အတွင်းရှိ)$/.test(text.slice(Math.max(0,i-26),i));
          const right=stop===raw.length || !/[\u1000-\u1049]/.test(raw[stop]) ||
            /^(?:တွင်|ကနေ|အနီး|ဘက်|သို့|နှင့်|နှင့်|မှ|ကို|မှာ|၌|နှင့်အတူ)/.test(tail);
          if (!tagged && isEnglish) {
            const name=raw.slice(start,stop);
            const title=/^[A-Z0-9]/.test(name);
            const distinct=key.length>=8 && name.split(/[\s-]+/).length>=3 && title;
            if(!(preferred.length && (title || key.length>=6) && key.length>=4) &&
               !distinct && !(name===raw.trim() && key.length>=5))continue;
          }
          if (!tagged && !isEnglish && !(left && right && (preferred.length || key.endsWith('ရွာ') || (start===0 && stop===raw.length && key.length>=4)))) continue;
          if (!tagged && key.length<3) continue;
          if (hits.length>=600) { limited=true; break; }
          hits.push({b,start,stop,key:lookupKey,ids,label:context?.label||'',count:options.length,preferred:preferred.length,
            inferred:near?.b!=null||!!near?.shared,variant:variantKeys.has(key)||!!near?.variant,tagged});
          i=end-1;
          break;
        }
        if (limited) break;
      }
      if (limited) break;
      if (mentions.length) carry={...mentions.at(-1),b};
    }
    places.sort((a,b)=>a.b-b.b||a.start-b.start);
    return {hits,places,limited};
  }
  return {scan,areas,lookup:key=>combined.get(key)||villages.get(key)||[]};
}
