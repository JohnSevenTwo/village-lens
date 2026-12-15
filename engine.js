// All recognition, selection search, and spelling rules run in the extension worker.
function createEngine(rows,townships,other=[],saved=[]){
  const index=makeIndex(rows,townships,other);
  const converter=new MyanmarTools.ZawgyiConverter();
  const byCode=new Map([...rows,...index.areas.values(),...other].map(r=>[r.code,r]));
  const norm=s=>fold(s||'').text.toLowerCase();
  const names=r=>[r.en,r.name||r.mm,r.enAlias,r.alias].filter(Boolean).map(norm);
  let entries;
  const aliases=saved.filter(a=>byCode.has(a.code)&&a.text);
  function search(query,area=''){
    const q=norm(query).replace(/(?:village|township|ကျေးရွာ|မြို့နယ်)$/,'')||norm(query);
    if(!q||q.length>110)return [];
    const scope=norm(area);
    entries ||= Array.from(byCode.values(),r=>[r,names(r),norm([r.state,r.parent,r.town,r.mm,r.tract,r.tractMM,r.kind].join('/'))]);
    const results=[];
    function near(s){
      if(q.length<5||Math.abs(q.length-s.length)>1)return false;
      let i=0;while(i<q.length&&q[i]===s[i])i++;
      if(q.length===s.length)return q.slice(i+1)===s.slice(i+1);
      return q.length>s.length?q.slice(i+1)===s.slice(i):q.slice(i)===s.slice(i+1);
    }
    for(const [r,keys,location] of entries){
      if(scope&&!location.includes(scope))continue;
      const score=r.code.toLowerCase()===q?-1:keys.includes(q)?0:keys.some(s=>s.startsWith(q))?1:
        keys.some(near)?2:keys.some(s=>s.includes(q))?3:4;
      if(score<4)results.push({r,score});
    }
    return results.sort((a,b)=>a.score-b.score||Number(!b.r.kind)-Number(!a.r.kind)||a.r.en.localeCompare(b.r.en)).slice(0,60).map(x=>x.r);
  }
  function looksLikeZawgyi(raw){
    // Legacy glyphs and pre-base sequences are stronger clues than vowel order alone.
    if(/[\u1060-\u1097]/.test(raw) && /[\u1000-\u1021]/.test(raw) && !/[\u1050-\u105f\u1098-\u109f\uA9E0-\uA9FF\uAA60-\uAA7F]/.test(raw))return true;
    return /(?:^|[\s၊။])[\u1031\u103b][\u1000-\u1021]|[\u103d\u103c]\u103a|\u1039(?:$|[\s၊။])|\u1036\u102f|\u1033|\u1034/.test(raw);
  }
  // Map converted character boundaries back to original UTF-16 offsets.
  function convert(raw,mode){
    if(mode==='unicode'||! /[\u1000-\u109f]/.test(raw) ||
       (mode!=='zawgyi' && !looksLikeZawgyi(raw)))return {text:raw};
    const offsets=[0];let text='',last=0;
    for(const m of raw.matchAll(/[\u1000-\u1049\u1050-\u109f]{1,160}/g)){
      for(;last<m.index;last++){text+=raw[last];offsets.push(last+1)}
      const src=m[0],dest=converter.zawgyiToUnicode(src);
      text+=dest;
      if(src.length===dest.length){
        for(let i=1;i<=dest.length;i++)offsets.push(last+i);
      }else{
        // Compute edit alignment for short script runs, including expanded ligatures.
        const cost=Array.from({length:dest.length+1},(_,i)=>Uint16Array.from({length:src.length+1},(_,j)=>i+j));
        for(let i=1;i<=dest.length;i++)for(let j=1;j<=src.length;j++)
          cost[i][j]=Math.min(cost[i-1][j-1]+Number(src[j-1]!==dest[i-1]),cost[i-1][j]+1,cost[i][j-1]+1);
        let i=dest.length,j=src.length;const path=[];
        while(i){
          path[i-1]=last+j;
          if(j && cost[i][j]===cost[i-1][j-1]+Number(src[j-1]!==dest[i-1])){i--;j--}
          else if(j && cost[i][j]===cost[i][j-1]+1)j--;
          else i--;
        }
        offsets.push(...path);
      }
      last=m.index+src.length;
    }
    for(;last<raw.length;last++){text+=raw[last];offsets.push(last+1)}
    return {text,offsets};
  }
  function scan(blocks,scopes=[],mode='auto'){
    const converted=blocks.map(raw=>convert(raw,mode)),texts=converted.map(r=>r.text);
    const result=index.scan(texts,scopes);
    const ordinary=[...result.hits,...result.places];
    for(const h of ordinary){
      const offset=converted[h.b].offsets;
      if(offset){h.start=offset[h.start];h.stop=offset[h.stop];h.converted=true}
    }
    const manual=[];
    for(const a of [...aliases].sort((a,b)=>b.text.length-a.text.length)){
      const term=a.text.toLowerCase(),r=byCode.get(a.code);
      if(!term.trim()||term.length>100)continue;
      for(let b=0;b<blocks.length&&manual.length<600;b++){
        const s=blocks[b].toLowerCase();
        for(let start=s.indexOf(term);start>=0&&manual.length<600;start=s.indexOf(term,start+term.length)){
          const stop=start+term.length;
          if((/[a-z0-9]/.test(term[0])&&/[a-z0-9]/.test(s[start-1]||''))||
            (/[a-z0-9]/.test(term.at(-1))&&/[a-z0-9]/.test(s[stop]||'')))continue;
          if(manual.some(h=>h.b===b&&h.stop>start&&h.start<stop))continue;
          const original=ordinary.find(h=>h.b===b&&h.start<=start&&h.stop>=stop);
          if(original && (original.start<start||original.stop>stop))continue;
          if(original?.ids?.length&&r.tid&&!original.ids.includes(r.tid))continue;
          manual.push({b,start,stop,saved:true,...(r.kind?{areas:[r]}:{key:'@'+a.code,count:1,preferred:0,ids:[],label:''})});
        }
      }
    }
    const keep=h=>!manual.some(m=>m.b===h.b && m.stop>h.start && m.start<h.stop);
    const all=[...ordinary.filter(keep),...manual].sort((a,b)=>a.b-b.b||a.start-b.start);
    let state,scope,area;
    for(const h of all){
      if(scope!==scopes[h.b]){state=area=null;scope=scopes[h.b]}
      let pool;
      if(h.areas){
        const r=h.areas[0];
        if(['State','Region','Union Territory'].includes(r.kind)){state=r.en;area=null}
        if(r.kind==='Township'){
          if(state && h.areas.length>1){
            const narrow=h.areas.filter(x=>x.state.startsWith(state));
            if(narrow.length){h.areas=narrow;h.inferred=true}
          }
          area=h.areas;
          if(area.length===1)state=area[0].state;
        }
        pool=h.areas;
      }else{
        const options=lookup(h.key);
        if(h.inferred&&state&&h.ids.length&&!h.ids.some(id=>index.areas.get(id)?.state.startsWith(state))){
          h.ids=[];h.label='';h.preferred=0;
        }
        if(!h.saved && area?.length===1 && (!h.ids.length || h.ids.includes(area[0].tid)) &&
          (!h.label || h.inferred) && !h.label?.includes(' + ') && options.some(r=>r.tid===area[0].tid)){
          h.ids=[area[0].tid];h.label=area[0].en+' Township';h.inferred=true;
        }
        if(!h.ids.length && state && !h.saved){
          const ids=[...new Set(options.filter(r=>r.state.startsWith(state)).map(r=>r.tid))];
          if(ids.length){h.ids=ids;h.label=state;h.inferred=true}
        }
        pool=options.filter(r=>h.ids.includes(r.tid));
        h.preferred=pool.length;
        if(!pool.length)pool=options;
      }
      const conflict=h.label&&!h.preferred;
      h.confidence=h.saved?'Saved':pool.length!==1||conflict?'Ambiguous':
        pool[0].kind==='Township'?'Town reference':
        h.variant||h.inferred||h.converted||h.implicit||(!h.areas&&(!h.preferred||!h.tagged))?'Medium':'High';
      if(pool.length===1&&!conflict && pool[0].point){
        const r=pool[0];
        h.pin={point:r.point,name:r.en,kind:r.kind||'Village',code:r.code};
      }
    }
    return {hits:all.filter(h=>!h.areas),places:all.filter(h=>h.areas),limited:result.limited||manual.length>=600};
  }
  function lookup(key){return key.startsWith('@')?[byCode.get(key.slice(1))].filter(Boolean):index.lookup(key)}
  return {scan,lookup,search,record:code=>byCode.get(code)};
}

