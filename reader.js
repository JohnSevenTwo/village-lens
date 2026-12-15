(() => {
  const local = location.protocol==='chrome-extension:';
  const ask = msg=>chrome.runtime.sendMessage(msg);
  const launch=globalThis.vlLaunch||{};
  delete globalThis.vlLaunch;
  async function run(root,mode='manual',term='') {
    globalThis.villageLensClose?.();
    let dispose,observer,refreshTimer,searchId=0;
    const automatic=mode==='auto';
    const host=document.createElement('div');
    host.style.cssText='all:initial!important;position:fixed!important;top:16px!important;right:16px!important;z-index:2147483647!important;display:block!important;isolation:isolate!important';
    const shadow=host.attachShadow({mode:'closed'});
    const style=new CSSStyleSheet();
    style.replaceSync(`
      *{box-sizing:border-box} :host{color-scheme:light}
      section{width:min(390px,calc(100vw - 32px));font:14px/1.5 "Segoe UI","Myanmar Text",sans-serif;color:#173c36;background:#fffefa;border-radius:17px;box-shadow:0 10px 45px #14372a33,0 0 0 1px #194b3f22;overflow:hidden;text-align:left;direction:ltr}
      header,footer,nav,.line{display:flex;align-items:center;gap:6px}
      header{background:#084e46;color:white;padding:11px 12px 11px 16px}
      header strong{font-size:15px;flex:1;letter-spacing:-.25px}
      button,a{font:inherit;cursor:pointer;text-decoration:none;color:inherit;border:0;background:transparent;padding:4px 8px;border-radius:7px;line-height:1.55}
      button:hover,a:hover{background:#08786813}
      header button{font-size:18px;line-height:1.2;color:white}header button:hover{background:#ffffff24}
      button:focus-visible,a:focus-visible{outline:2px solid #ee9f23}
      main{overflow:auto;max-height:calc(100vh - 188px);padding:14px 16px;overscroll-behavior:contain}
      .rowline,.tabs{display:flex;align-items:center;justify-content:space-between;gap:7px}.rowline{margin:6px 0}
      .tabs{padding:9px 14px;background:#edf4ee}.tabs button{flex:1;font-size:13px;font-weight:600}
      .tabs .on{background:#fff;box-shadow:0 1px 5px #1a4a4020}
      .confidence{border-radius:8px;font-size:12px;padding:3px 8px;font-weight:650;background:#e1f3ea;color:#075d47;display:inline-block;margin-bottom:8px}
      .ambiguous{background:#ffe5de;color:#9b3726}.medium{background:#ffefcc;color:#7a5012}.reference{background:#dceffc;color:#17557d}
      .line{flex-wrap:wrap}article .line a,article .line button{padding:6px 8px}
      .fix{display:block;color:#07695c;background:#e9f4f0;font-weight:600;margin-top:8px}
      .compact{width:min(240px,calc(100vw - 32px))}
      nav{margin-bottom:10px;font-size:13px;font-weight:600;color:#42655f}
      nav span{flex:1}nav button{background:#eff4f1;font-size:16px;line-height:1.3}
      h2{font:bold 20px/1.8 "Myanmar Text","Segoe UI",sans-serif;margin:0 0 5px;overflow-wrap:anywhere}
      p{margin:0 0 8px}small,footer{font-size:12px;color:#52716a}
      article{background:#fff;border:1px solid #d5e0dc;padding:12px;border-radius:12px;margin:10px 0 0}
      article strong{display:block;font-size:15px}article p{margin:4px 0;color:#44655f;font-size:13px}
      .tag{font-weight:600;color:#07695c;background:#e6f4ee;padding:7px 10px;border-radius:8px;font-size:13px}
      .warn{background:#fff1cf;color:#76500e}
      .mono{font:13px/1.7 Consolas,monospace;letter-spacing:.1px;margin:9px 0 6px}
      .line a,.line button{background:#e8f4ef;color:#07564e;font-size:12px;font-weight:600;padding:7px 9px}
      .line a:first-child{background:#086458;color:white}
      .line a:hover,.line button:hover{filter:brightness(.93)}
      .more{font-weight:600;color:#07695c;padding:9px 0 0;text-decoration:underline}
      input{display:block;width:100%;margin-top:10px;border:1px solid #b5cbc3;border-radius:8px;padding:8px;background:white;color:#163f38;font:inherit}
      footer{border-top:1px solid #dce5df;background:#f5f8f5;padding:8px 12px 8px 16px}
      footer span{flex:1}footer button{font-weight:600} [hidden]{display:none}
    `);
    shadow.adoptedStyleSheets=[style];
    const make=(parent,tag,text,cls)=>{
      const elem=document.createElement(tag);
      if(text!=null)elem.textContent=text;
      if(cls)elem.className=cls;
      parent.append(elem);
      return elem;
    };
    function button(parent,text,title,fn,cls) {
      const el=make(parent,'button',text,cls);
      el.title=title; el.setAttribute('aria-label',title); el.onclick=fn;
      return el;
    }
    const box=make(shadow,'section'), head=make(box,'header');
    make(head,'strong','Village Lens');
    let left=false;
    button(head,'⇄','Move panel to other side',()=>{
      left=!left;
      host.style.setProperty('right',left?'auto':'16px','important');
      host.style.setProperty('left',left?'16px':'auto','important');
    });
    const mini=button(head,'−','Collapse or expand',()=>collapse(!main.hidden));
    button(head,'×','Close and clear highlights',close);
    const tabs=make(box,'div',null,'tabs'),main=make(box,'main'), foot=make(box,'footer');
    const readTab=button(tabs,'Places','Review places',()=>{if(items.length)show(Math.max(0,items.indexOf(selection)),false);else run(root)});
    const mapTab=button(tabs,'Map','Map this article',openMap);
    const searchTab=button(tabs,'Find','Find a place or correct a spelling',()=>find(window.getSelection()?.toString().trim()||selection?.range.toString()||''));
    function tab(active){
      dispose?.();dispose=null;searchId++;
      for(const b of [readTab,mapTab,searchTab])b.classList.toggle('on',b===active);
      collapse(false);main.replaceChildren();main.scrollTop=0;
    }
    main.setAttribute('aria-live','polite');
    make(foot,'span','MIMU · v9.7');
    if(!local && /^https?:/.test(location.protocol))button(foot,'Auto','Manage automatic highlights for this site',()=>ask({op:'site'}));
    button(foot,'Rescan','Scan again',()=>run(root));
    if(!local)button(foot,'Settings','Open settings and text reader',()=>ask({op:'setup'}));
    document.documentElement.append(host);
    function collapse(on){main.hidden=foot.hidden=tabs.hidden=on;mini.textContent=on?'+':'−';box.classList.toggle('compact',on)}
    const sheet=new CSSStyleSheet();
    sheet.replaceSync('::highlight(vl-villages){background:#ffe092;color:#2d2816;text-decoration:underline #b47700}::highlight(vl-areas){background:#bfe4ff;color:#173c54;text-decoration:underline #3175ac}::highlight(vl-focus){background:#087567;color:#fff;text-decoration:underline #fff}');
    document.adoptedStyleSheets=[...document.adoptedStyleSheets,sheet];
    function close(){
      clearTimeout(refreshTimer);observer?.disconnect();dispose?.();dispose=null;
      document.removeEventListener('click',click,true);
      document.removeEventListener('keydown',escape,true);
      document.adoptedStyleSheets=document.adoptedStyleSheets.filter(s=>s!==sheet);
      CSS.highlights.delete('vl-villages');CSS.highlights.delete('vl-focus');CSS.highlights.delete('vl-areas');
      host.remove();
    }
    function escape(e){if(e.key==='Escape')close()}
    globalThis.villageLensClose=close;
    document.addEventListener('keydown',escape,true);
    make(main,'p','Looking for place names…');
    const groups=[];
    const scopes=new Map();
    let chars=0,group=null,truncated=false;
    const skip='script,style,noscript,svg,canvas,textarea,input,select,button,iframe,code,pre,[hidden],[aria-hidden=true],[role=textbox]';
    function visit(node) {
      if(chars>450000 || groups.length>12000){truncated=true;return}
      if(node.nodeType===3){
        if(!node.length || (!group && !node.data.trim()))return;
        if(!group) {
          const scope=node.parentElement.closest('article,[role=article],nav,aside,footer,[role=navigation]')||root;
          if(!scopes.has(scope))scopes.set(scope,scopes.size);
          group={text:'',parts:[],scope:scopes.get(scope)}; groups.push(group)
        }
        const text=node.data.slice(0,450001-chars);
        if(text.length<node.length)truncated=true;
        group.parts.push({node,offset:group.text.length});
        group.text+=text; chars+=text.length;return;
      }
      if(node.nodeType!==1 || node===host)return;
      if(node.matches(skip)||node.isContentEditable){group=null;return}
      if(node.tagName==='BR'){group=null;return}
      const css=getComputedStyle(node);
      if(css.display==='none'||css.visibility==='hidden')return;
      const block=css.display!=='inline' && css.display!=='contents';
      if(block)group=null;
      for(const child of node.childNodes){visit(child);if(truncated)break}
      if(block)group=null;
    }
    let items=[],selection=null;
    if(automatic){collapse(true);host.style.setProperty('visibility','hidden','important')}
    function click(event) {
      if(event.composedPath().includes(host)||event.button!==0||event.ctrlKey||event.metaKey||!event.isTrusted)return;
      if(!window.getSelection()?.isCollapsed)return;
      const i=items.findIndex(({range})=>Array.from(range.getClientRects()).some(r=>
        r.left<=event.clientX && r.right>=event.clientX && r.top<=event.clientY && r.bottom>=event.clientY));
      if(i>=0){event.preventDefault();event.stopPropagation();show(i,false)}
    }
    try{
      visit(root);
      const response=await ask({op:'scan',blocks:groups.map(g=>g.text),scopes:groups.map(g=>g.scope)});
      if(!host.isConnected)return;
      if(response.error)throw Error(response.error);
      for(const h of [...response.hits,...(response.places||[])]){
        const {parts,text}=groups[h.b];
        const from=parts.findLast(p=>p.offset<=h.start),to=parts.findLast(p=>p.offset<h.stop);
        if(!from.node.isConnected||!to.node.isConnected)continue;
        const range=new Range();
        range.setStart(from.node,h.start-from.offset);range.setEnd(to.node,h.stop-to.offset);
        if(range.toString()!==text.slice(h.start,h.stop))continue;
        items.push({...h,range});
      }
      if(automatic){
        observer=new MutationObserver(changes=>{
          if(!main.hidden||refreshTimer||!changes.some(c=>c.type==='characterData'||c.addedNodes.length||c.removedNodes.length))return;
          refreshTimer=setTimeout(()=>{refreshTimer=null;if(main.hidden&&host.isConnected&&chrome.runtime?.id)run(root,'auto')},1800);
        });
        observer.observe(root,{childList:true,subtree:true,characterData:true});
        if(items.length)host.style.removeProperty('visibility');
      }
      if(!items.length){
        main.textContent='No matching places found. Try including the place type, such as “Township”, မြို့နယ်, “village” or ရွာ.';
        if(truncated)make(main,'p','Only the start of this page was scanned.');
        if(mode==='find')find(term);
        if(mode==='saved')make(main,'p','Spelling saved. It will apply when the exact wording appears.');
        return;
      }
      items.sort((a,b)=>a.b-b.b||a.start-b.start);
      CSS.highlights.set('vl-villages',new Highlight(...items.filter(h=>!h.areas).map(item=>item.range)));
      CSS.highlights.set('vl-areas',new Highlight(...items.filter(h=>h.areas).map(item=>item.range)));
      document.addEventListener('click',click,true);
      truncated ||= response.limited;
      readTab.textContent='Places · '+items.length;
      if(mode==='find')find(term);
      else{
        const saved=mode==='saved'?items.findIndex(h=>h.saved&&h.range.toString().toLowerCase()===term.toLowerCase()):-1;
        show(saved>=0?saved:Math.max(0,items.findIndex(h=>!h.areas)),false);
        if(mode==='saved' && saved<0)make(main,'p','Spelling saved. Check exact wording and township context.','tag warn');
        if(automatic){collapse(true);head.querySelector('strong').textContent='Lens · '+items.length+' found'}
      }
    } catch(e){main.textContent=e.message+' Try refreshing this page.'}
    function maps(card,point,query){
      if(point)make(card,'div',point,'mono');
      else make(card,'p','Name search · No coordinates in MIMU','tag warn');
      const links=make(card,'div',null,'line');
      function link(name,url){
        const a=make(links,'a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
      }
      const [lat,lon]=point?point.split(', '):[];
      link('Google Maps','https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(point?lat+','+lon:query));
      link('OpenStreetMap',point?'https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=16/'+lat+'/'+lon:
        'https://www.openstreetmap.org/search?query='+encodeURIComponent(query));
      if(!point)return;
      link('Earth','https://earth.google.com/web/search/'+encodeURIComponent(point));
      const copy=button(links,'Copy','Copy latitude and longitude',async()=>{
        try{await navigator.clipboard.writeText(point);copy.textContent='Copied'}
        catch{const r=new Range();r.selectNodeContents(links.previousSibling);const s=shadow.getSelection?.()||window.getSelection();s.removeAllRanges();s.addRange(r);copy.textContent='Ctrl+C'}
      });
    }
    function showAreas(h){
      const kind=h.areas[0].kind;
      const neighbors=items.filter(m=>m!==h && m.areas && m.b===h.b && m.areas[0].kind===kind &&
        !m.areas.some(a=>h.areas.some(b=>a.code===b.code)));
      const records=[...new Map([h,...neighbors].flatMap(m=>m.areas.map(r=>[r.code,r]))).values()];
      make(main,'p',kind+(records.length>1?' · '+records.length+' records':''),'tag');
      if(h.areas.length>1)make(main,'small','Several places share this name. Check the area before opening a map.');
      else if(kind==='Township')make(main,'small','Pins show the MIMU location of the town that shares the township’s name.');
      let n=0;
      function page(){
        for(const row of records.slice(n,n+8)){
          const card=make(main,'article');
          const name=row.en+' '+row.kind;
          make(card,'strong',name);
          make(card,'p',row.mm+(kind==='Township'?'မြို့နယ်':''));
          make(card,'small',[row.parent,row.state,'PCode '+row.code].filter(Boolean).join(' · '));
          if(row.center)make(card,'p','Town pin · '+row.center);
          maps(card,row.point,[name,row.parent,row.state,'Myanmar'].filter(Boolean).join(', '));
        }
        n+=8;
        if(n<records.length){const more=button(main,'More results','Show more places',()=>{more.remove();page()},'more')}
      }
      page();
    }
    function focusItem(h,scroll){
      selection=h;
      const focus=new Highlight(h.range);focus.priority=2; CSS.highlights.set('vl-focus',focus);
      if(scroll){
        const element=h.range.startContainer.parentElement;
        element?.scrollIntoView({block:'center'});
        const rect=h.range.getBoundingClientRect();
        if(rect.top<0||rect.bottom>innerHeight)window.scrollBy(0,rect.top-innerHeight/2);
      }
    }
    async function openMap(){
      tab(mapTab);
      const active=searchId;
      try{
        const clean=await vlAtlas({root:main,shadow,items,make,button,ask,choose:(h,stay)=>{
          if(stay)focusItem(h,true);else show(items.indexOf(h),true);
        }});
        if(active===searchId)dispose=clean;else clean();
      }catch(e){main.textContent='Map unavailable. '+e.message}
    }
    function find(original){
      tab(searchTab);
      make(main,'h2','Find in MIMU');
      make(main,'small','Search by Burmese or English name, spelling variant, or PCode.');
      const query=make(main,'input');query.placeholder='Place or PCode';query.value=original.slice(0,100);query.maxLength=100;
      const area=make(main,'input');area.placeholder='Township or region (optional)';
      const alias=make(main,'input');alias.placeholder='Spelling to remember (optional)';alias.value=original.slice(0,100);alias.maxLength=100;
      const help=make(main,'p');help.style.marginTop='8px';
      const results=make(main,'div');
      let timeout;
      function search(){
        const id=++searchId;clearTimeout(timeout);
        if(!query.value.trim()){results.replaceChildren();help.textContent='';return}
        help.textContent='Searching…';
        timeout=setTimeout(async()=>{
          const res=await ask({op:'search',term:query.value.trim(),area:area.value.trim()});
          if(id!==searchId)return;
          results.replaceChildren();
          if(!res.rows?.length){help.textContent=res.error||'No results. Try a shorter name or remove the township.';return}
          help.textContent=res.rows.length+(res.rows.length===60?'+':'')+' matches · Saved spellings apply across pages on this device.';
          for(const row of res.rows){
            const card=make(results,'article');
            make(card,'strong',row.en+' · '+(row.kind||'Village'));
            make(card,'p',row.name||row.mm);
            make(card,'small',[row.tract,row.parent||row.town,row.state,row.code].filter(Boolean).join(' · '));
            maps(card,row.point,[row.en,row.town,row.state,'Myanmar'].filter(Boolean).join(', '));
            button(card,'Remember spelling','Remember this spelling for '+row.code,async()=>{
              const text=alias.value.trim();
              if(!text){alias.focus();help.textContent='Enter the spelling you want to remember.';main.scrollTop=0;return}
              const res=await ask({op:'save',code:row.code,text});
              if(res.error){help.textContent=res.error;main.scrollTop=0;return}
              run(root,'saved',text);
            },'fix');
          }
        },180);
      }
      query.oninput=area.oninput=search;query.focus();query.select();search();
    }
    async function show(idx,scroll){
      const h=items[(idx+items.length)%items.length];
      tab(readTab);focusItem(h,scroll);
      const seq=searchId;
      const nav=make(main,'nav');
      make(nav,'span','Mention '+(items.indexOf(h)+1)+' of '+items.length+(truncated?' · partial scan':''));
      button(nav,'↑','Previous mention',()=>show(items.indexOf(h)-1,true));
      button(nav,'↓','Next mention',()=>show(items.indexOf(h)+1,true));
      make(main,'h2',h.range.toString()).lang=/[\u1000-\u109f]/.test(h.range.toString())?'my':'en';
      const tools=make(main,'div',null,'rowline');
      make(tools,'span',h.confidence,'confidence '+(h.confidence==='Town reference'?'reference':h.confidence.toLowerCase()));
      button(tools,'Correct match','Find the correct record',()=>find(h.range.toString()),'more');
      if(h.variant||h.inferred||h.converted)make(main,'p',[h.variant?'Spelling variant':'',h.inferred?'Article context':'',h.converted?'Zawgyi converted':''].filter(Boolean).join(' · '));
      if(h.areas){showAreas(h);return}
      if(h.label)make(main,'p','Location cue · '+h.label);
      const matched=h.preferred || h.count;
      let reason=h.saved?'Saved spelling':h.preferred?'Location match':h.label?'No match in this area': 'No township identified';
      make(main,'p',reason+' · '+matched+' '+(matched===1?'record':'records'),'tag'+(matched!==1 || (h.label&&!h.preferred)?' warn':''));
      if(matched>1)make(main,'small','Check the township and village tract before opening a map.');
      let rows;
      try{
        const result=await ask({op:'lookup',key:h.key});
        if(selection!==h || !host.isConnected || seq!==searchId)return;
        if(result.error)throw Error(result.error);
        rows=result.rows;
      }catch{make(main,'p','Lookup failed. Rescan the page.');return}
      let all=!h.preferred;
      const toggle=button(main,'','Change township filter',()=>{all=!all;filter.value='';render()},'more');
      toggle.hidden=!h.preferred || h.count===h.preferred;
      const filter=make(main,'input');
      filter.placeholder='Filter by township, tract or PCode';
      filter.setAttribute('aria-label',filter.placeholder);
      filter.type='search';filter.oninput=render;
      const list=make(main,'div');
      function render(){
        toggle.textContent=all?'Use nearby township':'See all '+h.count+' records';
        const scope=rows.filter(r=>all || h.ids.includes(r.tid));
        filter.hidden=scope.length<4;
        const q=filter.value.trim().normalize().toLowerCase();
        const results=scope.filter(r=>[r.code,r.state,r.town,r.mm,r.tract,r.tractMM,r.en,r.enAlias,r.name,r.alias].join(' ').normalize().toLowerCase().includes(q));
        list.replaceChildren();
        if(!results.length)make(list,'p','No records match this filter.');
        let n=0;
        function page(){
          for(const row of results.slice(n,n+12)){
            const card=make(list,'article');
            make(card,'strong',row.town+' · '+row.state);
            make(card,'p',row.mm+' မြို့နယ်');
            make(card,'p','Tract · '+[row.tractMM,row.tract].filter(Boolean).join(' / '));
            if(row.name!==h.range.toString())make(card,'p',row.name);
            make(card,'small',row.en+' · PCode '+row.code);
            maps(card,row.point,[row.en+' village',row.town+' Township',row.state,'Myanmar'].join(', '));
            if(row.point&&h.count>1)button(card,'Use this pin on map','Choose this record for this mention',()=>{
              h.pin={name:row.en,point:row.point,kind:'Village',code:row.code};h.confidence='Selected';openMap();
            },'fix');
          }
          n+=12;
          if(n<results.length){const more=button(list,'More records ('+(results.length-n)+')','Show more records',()=>{more.remove();page()},'more')}
        }
        page();
      }
      render();
    }
  }
  if(local)globalThis.runVillageLens=run;
  else run(document.body,launch.mode,launch.term);
})();
