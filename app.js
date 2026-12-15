/* Panel stolarza: demo (React + htm + Supabase). Bez kroku budowania. */
const {useState,useEffect,useRef,useCallback}=React;
const html=htm.bind(React.createElement);
const CFG=window.APP_CONFIG||{};
const configured=!!CFG.SUPABASE_URL&&!/TWOJ/i.test(CFG.SUPABASE_URL+CFG.SUPABASE_ANON_KEY);
const sb=configured?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY):null;
const BUCKET='visuals';
const q=async p=>{const r=await p;if(r.error)throw r.error;return r.data};
const msg=e=>(e&&e.message)?e.message:String(e);
const fmt=d=>new Date(d).toLocaleString('pl-PL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const SL={open:'Do poprawy',done:'Uwzględniono w projekcie',closed:'Temat zamknięty',info:'Komentarz'};
const stOf=(n,v)=>n.kind==='comment'?'info':(n.closed_in!=null&&n.closed_in<=v)?'closed':(n.resolved_in!=null&&n.resolved_in<=v)?'done':'open';
const nl=n=>n.name||((n.kind==='comment'?'Komentarz nr ':'Uwaga nr ')+n.num);
const uuid=()=>crypto.randomUUID();
const okT=f=>/^image\/(jpeg|png|webp)$/.test(f.type);

/* --- zdjęcia: skalowanie i podpisane adresy z prywatnego bucketu --- */
const prep=f=>new Promise((res,rej)=>{const u=URL.createObjectURL(f),i=new Image();
  i.onload=()=>{const s=Math.min(1,1600/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*s);c.height=Math.round(i.height*s);
    c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(new Error('Nie udało się przetworzyć zdjęcia')),'image/jpeg',.86)};
  i.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('Nie udało się wczytać pliku '+(f.name||'')))};i.src=u});
const putImg=async(pid,blob,pre)=>{const path=pid+'/'+(pre||'')+uuid()+'.jpg';
  const r=await sb.storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg'});if(r.error)throw r.error;return path};
const UC=new Map();
const sign=async path=>{const c=UC.get(path);if(c&&c.exp>Date.now())return c.url;
  const r=await sb.storage.from(BUCKET).createSignedUrl(path,3600);if(r.error)throw r.error;
  UC.set(path,{url:r.data.signedUrl,exp:Date.now()+3000*1000});return r.data.signedUrl};
function Img({path,alt,...rest}){const[u,setU]=useState('');
  useEffect(()=>{let ok=true;setU('');if(path)sign(path).then(x=>ok&&setU(x)).catch(()=>{});return()=>{ok=false}},[path]);
  return u?html`<img src=${u} alt=${alt||''} ...${rest}/>`:html`<div class="imgph"/>`}

/* --- małe komponenty --- */
const Err=({e})=>e?html`<p class="err" role="alert">${e}</p>`:null;
function Who({role,D}){return role==='carpenter'?((D.carp&&D.carp.full_name)||'Stolarz'):((D.client&&D.client.full_name)||'Klient')}
function Msgs({list,D}){return html`<div class="msgs">${list.map(m=>m.kind==='ev'?html`<div class="ev" key=${m.id}>${m.body} · ${fmt(m.created_at)}</div>`:
  html`<div key=${m.id} class=${'msg '+(m.role==='carpenter'?'ca':'cl')}><small><b><${Who} role=${m.role} D=${D}/></b> · ${fmt(m.created_at)}</small><p>${m.body}</p></div>`)}</div>`}
function Reply({onSend,ph,busy}){const[t,setT]=useState('');
  return html`<div><textarea placeholder=${ph||'Napisz wiadomość…'} value=${t} onInput=${e=>setT(e.target.value)} aria-label="Wiadomość"/>
  <div class="acts"><button class="btn sm" disabled=${busy||!t.trim()} onClick=${()=>{onSend(t.trim());setT('')}}>Wyślij</button></div></div>`}

/* ============ LOGOWANIE ============ */
function Auth(){const[mode,setMode]=useState('in'),[f,setF]=useState({email:'',password:'',full_name:'',phone:''}),[err,setErr]=useState(''),[info,setInfo]=useState(''),[busy,setBusy]=useState(false);
  const set=k=>e=>setF({...f,[k]:e.target.value});
  const go=async e=>{e.preventDefault();setErr('');setInfo('');setBusy(true);
    try{if(mode==='in'){await q(sb.auth.signInWithPassword({email:f.email.trim(),password:f.password}))}
      else{const d=await q(sb.auth.signUp({email:f.email.trim(),password:f.password,options:{data:{full_name:f.full_name.trim(),phone:f.phone.trim()}}}));
        if(!d.session)setInfo('Konto utworzone. Potwierdź adres e-mail w wiadomości, a potem zaloguj się.')}}
    catch(x){setErr(/Invalid login/i.test(msg(x))?'Nieprawidłowy e-mail lub hasło.':msg(x))}setBusy(false)};
  return html`<div class="auth"><div class="logo"><i class="lg">S</i>Panel stolarza</div>
   <div class="panel"><div class="seg" style=${{marginBottom:14}}><button class=${mode==='in'?'on':''} onClick=${()=>setMode('in')}>Logowanie</button><button class=${mode==='up'?'on':''} onClick=${()=>setMode('up')}>Nowe konto klienta</button></div>
   <form onSubmit=${go}>
    ${mode==='up'&&html`<div class="fld"><label>Imię i nazwisko</label><input class="txt" required value=${f.full_name} onInput=${set('full_name')} autocomplete="name"/></div>
    <div class="fld"><label>Telefon</label><input class="txt" type="tel" value=${f.phone} onInput=${set('phone')} autocomplete="tel"/></div>`}
    <div class="fld"><label>E-mail</label><input class="txt" type="email" required value=${f.email} onInput=${set('email')} autocomplete="email"/></div>
    <div class="fld"><label>Hasło</label><input class="txt" type="password" required minlength="6" value=${f.password} onInput=${set('password')} autocomplete=${mode==='in'?'current-password':'new-password'}/></div>
    <${Err} e=${err}/>${info&&html`<p class="ok">${info}</p>`}
    <button class="btn" disabled=${busy} type="submit">${mode==='in'?'Zaloguj':'Utwórz konto'}</button></form></div></div>`}

/* ============ ŁADOWANIE DANYCH PROJEKTU ============ */
async function loadProject(pid){
  const[proj,vers,imgs,notes,msgs,insp,acc,todos,work,quote,carps]=await Promise.all([
    q(sb.from('projects').select('*').eq('id',pid).single()),
    q(sb.from('versions').select('*').eq('project_id',pid).order('n')),
    q(sb.from('images').select('*').eq('project_id',pid)),
    q(sb.from('notes').select('*').eq('project_id',pid).order('num')),
    q(sb.from('messages').select('*').eq('project_id',pid).order('created_at')),
    q(sb.from('inspirations').select('*').eq('project_id',pid).order('created_at')),
    q(sb.from('acceptances').select('*').eq('project_id',pid).order('created_at')),
    q(sb.from('todos').select('*').eq('project_id',pid).order('created_at')),
    q(sb.from('project_work').select('*').eq('project_id',pid)),
    q(sb.from('project_quote').select('*').eq('project_id',pid)),
    q(sb.from('profiles').select('*').eq('role','carpenter').limit(1))]);
  const client=proj.client_id?await q(sb.from('profiles').select('*').eq('id',proj.client_id)):[];
  return{proj,vers,imgs,notes,msgs,insp,acc,todos,work:work[0]||{},quote:quote[0]||null,carp:carps[0]||null,client:client[0]||null};
}

/* ============ PROJEKT ============ */
function Project({me,pid,back,note0}){
  const isC=me.role==='carpenter';
  const[D,setD]=useState(null),[tab,setTab]=useState('viz'),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[toast,setToast]=useState('');
  const busyR=useRef(false);
  const load=useCallback(async()=>{try{setD(await loadProject(pid))}catch(e){setErr(msg(e))}},[pid]);
  useEffect(()=>{load();const t=setInterval(()=>{if(!document.hidden&&!busyR.current)load()},20000);return()=>clearInterval(t)},[load]);
  const act=async(fn,ok)=>{busyR.current=true;setBusy(true);setErr('');try{await fn();await load();if(ok){setToast(ok);setTimeout(()=>setToast(''),2500)}}catch(e){setErr(msg(e))}busyR.current=false;setBusy(false)};
  if(!D)return html`<div>${err?html`<${Err} e=${err}/>`:html`<p class="empty">Wczytywanie…</p>`}<button class="link" onClick=${back}>← Projekty</button></div>`;
  const open=D.notes.filter(n=>n.kind==='issue'&&stOf(n,9999)==='open').length;
  const tabs=isC?[['viz','Wizualizacje'],['hist','Historia'],['client','Klient'],['insp','Inspiracje'],['work','Dla stolarza'],['todo','To-do']]
    :[['viz','Wizualizacje'],['hist','Historia zmian'],['insp','Inspiracje'],['contact','Kontakt i wycena']];
  const P={D,me,act,busy,isC};
  return html`<div>
   <button class="link" onClick=${back}>← Projekty</button>
   <div class="bar" style=${{marginTop:6}}><h1>${D.proj.name}</h1>${D.proj.archived&&html`<span class="tag">Zarchiwizowany</span>`}</div>
   <div class="seg fl" role="tablist">${tabs.map(([k,l])=>html`<button key=${k} role="tab" class=${tab===k?'on':''} onClick=${()=>setTab(k)}>${l}${k==='viz'&&open?' ('+open+')':''}</button>`)}</div>
   <${Err} e=${err}/>
   ${tab==='viz'?html`<${Viz} ...${P} note0=${note0}/>`:tab==='hist'?html`<${Hist} ...${P}/>`:tab==='insp'?html`<${Insp} ...${P}/>`:tab==='client'?html`<${ClientTab} ...${P}/>`:tab==='work'?html`<${WorkTab} ...${P}/>`:tab==='todo'?html`<${TodoTab} ...${P}/>`:html`<${Contact} ...${P}/>`}
   ${toast&&html`<div class="toast" role="status">${toast}</div>`}</div>`}

/* ============ WIZUALIZACJE: pinezki, rozmowa, wersje ============ */
function Viz({D,me,act,busy,isC,note0}){
  const vers=D.vers,last=vers.length?vers[vers.length-1].n:0;
  const[ver,setVer]=useState(last),[shot,setShot]=useState(1),[sel,setSel]=useState(note0||null),[mode,setMode]=useState(null),[mv,setMv]=useState(false),[cmp,setCmp]=useState(false),[flt,setFlt]=useState('all'),[hide,setHide]=useState(false),[drag,setDrag]=useState(null),[pub,setPub]=useState(false),[cx,setCx]=useState(50);
  const stage=useRef(null);
  useEffect(()=>{setVer(last)},[last]);
  const curV=vers.find(v=>v.n===ver),prevV=vers.find(v=>v.n===ver-1);
  const shots=curV?[...new Set(D.imgs.filter(i=>i.version_id===curV.id).map(i=>i.shot))].sort((a,b)=>a-b):[];
  useEffect(()=>{if(shots.length&&!shots.includes(shot))setShot(shots[0])},[ver,D.imgs.length]);
  const imgOf=(v,s)=>v?D.imgs.find(i=>i.version_id===v.id&&i.shot===s):null;
  const cur=imgOf(curV,shot),prv=imgOf(prevV,shot);
  const isLast=ver===last;
  const notes=D.notes.filter(n=>n.shot===shot&&n.from_version<=ver);
  const shown=notes.filter(n=>flt==='all'||(flt==='open'&&stOf(n,ver)==='open')||(flt==='done'&&stOf(n,ver)==='done')||(flt==='closed'&&stOf(n,ver)==='closed')||(flt==='info'&&n.kind==='comment'));
  const all=D.notes.filter(n=>n.from_version<=ver).filter(n=>flt==='all'||stOf(n,ver)===flt);
  const selN=D.notes.find(n=>n.id===sel);
  const pos=e=>{const r=stage.current.getBoundingClientRect();return{x:Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),y:Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))}};
  const place=e=>{if(!mode||!isLast)return;const p=pos(e),kind=mode;setMode(null);
    act(async()=>{const num=D.notes.reduce((m,n)=>Math.max(m,n.num),0)+1;
      const n=await q(sb.from('notes').insert({project_id:D.proj.id,kind,num,shot,x:+p.x.toFixed(2),y:+p.y.toFixed(2),from_version:last,author_role:me.role,internal:false}).select().single());setSel(n.id)})};
  const startDrag=(e,n)=>{if(!(isC&&mv&&isLast))return;e.preventDefault();
    const mvF=ev=>setDrag({id:n.id,...pos(ev)});
    const up=ev=>{window.removeEventListener('pointermove',mvF);window.removeEventListener('pointerup',up);const p=pos(ev);setDrag(null);
      act(()=>q(sb.from('notes').update({x:+p.x.toFixed(2),y:+p.y.toFixed(2)}).eq('id',n.id)))};
    window.addEventListener('pointermove',mvF);window.addEventListener('pointerup',up)};
  const acc=D.acc.filter(a=>a.version_n===last);
  const pinSt=n=>stOf(n,ver);
  return html`<div class="grid"><div>
   <div class="bar">
    <div class="seg" aria-label="Wersje">${vers.map(v=>html`<button key=${v.n} class=${ver===v.n?'on':''} onClick=${()=>setVer(v.n)}>Wersja ${v.n}${v.n===last?' (aktualna)':''}</button>`)}</div>
    <div class="addb">${isC&&html`<button class="btn sm" onClick=${()=>setPub(true)}>＋ Nowa wersja</button>`}</div></div>
   ${!curV?html`<p class="empty">Brak wizualizacji w tym projekcie.${isC?' Dodaj pierwszą wersję przyciskiem „Nowa wersja”.':''}</p>`:html`
   <div class="seg" style=${{marginBottom:12}}>${shots.map(s=>html`<button key=${s} class=${shot===s?'on':''} onClick=${()=>setShot(s)}>Ujęcie ${s}</button>`)}</div>
   ${cmp&&prv&&cur?html`<div class="cmp" style=${{'--r':(100-cx)+'%'}}><${Img} path=${cur.path} alt="Nowa wersja"/><div class="top"><${Img} path=${prv.path} alt="Poprzednia wersja"/></div><div class="hd"/><span class="lb" style=${{left:10}}>Wersja ${ver-1}</span><span class="lb" style=${{right:10}}>Wersja ${ver}</span></div>
     <input class="rng" type="range" min="0" max="100" value=${cx} onInput=${e=>setCx(+e.target.value)} aria-label="Porównanie wersji"/>`:
   html`<div class=${'stage'+(mode?' adding':'')} ref=${stage} onClick=${place}>
     ${cur&&html`<${Img} path=${cur.path} alt=${'Wizualizacja, wersja '+ver+', ujęcie '+shot}/>`}
     ${!hide&&shown.map(n=>{const s=pinSt(n),d=drag&&drag.id===n.id?drag:n;return html`<button key=${n.id} class=${'pin '+s+(sel===n.id?' active':'')+(isC&&mv&&isLast?' drag':'')} style=${{left:d.x+'%',top:d.y+'%'}}
      title=${nl(n)} aria-label=${nl(n)+', '+SL[s]} onPointerDown=${e=>startDrag(e,n)} onClick=${e=>{e.stopPropagation();if(!mode)setSel(n.id)}}><i><b>${s==='done'?'✓':n.num}</b></i></button>`})}
   </div>`}
   <div class="bar" style=${{marginTop:12}}>
    <div class="seg">${prv&&html`<button class=${cmp?'on':''} onClick=${()=>setCmp(!cmp)}>Porównaj z wersją ${ver-1}</button>`}
     <button class=${hide?'on':''} onClick=${()=>setHide(!hide)}>${hide?'Pokaż znaczniki':'Ukryj znaczniki'}</button></div>
    <div class="addb">${isLast&&!cmp&&html`<button class=${'btn sm'+(mode==='issue'?' act':'')} onClick=${()=>setMode(mode==='issue'?null:'issue')}>＋ Dodaj uwagę</button>`}
     ${isLast&&isC&&!cmp&&html`<button class=${'btn sm cm'+(mode==='comment'?' act':'')} onClick=${()=>setMode(mode==='comment'?null:'comment')}>＋ Komentarz</button>
      <button class=${'btn sm sec'+(mv?' act':'')} onClick=${()=>setMv(!mv)}>${mv?'Zakończ przesuwanie':'Przesuń pinezki'}</button>`}</div></div>
   ${mode&&html`<p class="meta">Kliknij na zdjęcie w miejscu, którego dotyczy ${mode==='issue'?'uwaga':'komentarz'}.</p>`}
   ${isC&&mv&&html`<p class="meta">Przeciągnij pinezkę w nowe miejsce. Zapisze się po puszczeniu.</p>`}
   ${!isC&&isLast&&html`<div class="panel" style=${{marginTop:14}}>
     ${acc.length?html`<p class="ok-b">✓ Zaakceptowano wersję ${last}: ${fmt(acc[acc.length-1].created_at)}</p>`:
     html`<b>Czy ta wersja Ci odpowiada?</b><p class="meta">Akceptacja zostanie zapisana z datą i numerem wersji. Uwagi możesz dalej zgłaszać.</p>
     <button class="btn" disabled=${busy} onClick=${()=>act(()=>q(sb.rpc('client_accept_version',{pid:D.proj.id,vn:last})),'Zapisano akceptację')}>Akceptuję wizualizację (wersja ${last})</button>`}</div>`}
   ${isC&&acc.length>0&&html`<p class="ok-b" style=${{marginTop:12}}>✓ Klient zaakceptował wersję ${last}: ${fmt(acc[acc.length-1].created_at)}</p>`}`}
  </div>
  <aside>
   ${selN?html`<${Thread} key=${selN.id} n=${selN} D=${D} me=${me} act=${act} busy=${busy} last=${last} isC=${isC} close=${()=>setSel(null)}/>`:html`<div class="panel">
    <div class="bar"><b>Wątki w projekcie</b><div class="seg">${[['all','Wszystkie'],['open','Do poprawy'],['done','Uwzględnione'],['closed','Zamknięte'],['info','Komentarze']].map(([k,l])=>html`<button key=${k} class=${'sm '+(flt===k?'on':'')} onClick=${()=>setFlt(k)}>${l}</button>`)}</div></div>
    ${all.length===0&&html`<p class="empty">Brak wątków. Dodaj pierwszą uwagę przyciskiem „Dodaj uwagę”.</p>`}
    ${all.map(n=>{const s=stOf(n,ver),first=D.msgs.find(m=>m.note_id===n.id&&m.kind==='msg');return html`<button key=${n.id} class="row" onClick=${()=>{setShot(n.shot);setSel(n.id)}}>
     <span class=${'dot '+s}>${s==='done'?'✓':n.num}</span><span style=${{flex:1,minWidth:0}}><b>${nl(n)}</b><br/><span class="meta">Ujęcie ${n.shot} · ${SL[s]}${first?' · '+first.body.slice(0,60)+(first.body.length>60?'…':''):''}</span></span></button>`})}</div>`}
  </aside>
  ${pub&&html`<${Publish} D=${D} act=${act} close=${()=>setPub(false)} last=${last}/>`}</div>`}

function Thread({n,D,me,act,busy,last,isC,close}){
  const[nm,setNm]=useState(n.name||''),ms=D.msgs.filter(m=>m.note_id===n.id),s=stOf(n,9999);
  const setSt=k=>act(async()=>{const p={open:{resolved_in:null,closed_in:null},done:{resolved_in:last,closed_in:null},closed:{closed_in:last}}[k];
    await q(sb.from('notes').update(p).eq('id',n.id));
    await q(sb.from('messages').insert({project_id:n.project_id,note_id:n.id,role:'carpenter',kind:'ev',body:'Stolarz zmienił status na „'+SL[k]+'”'}))});
  const send=t=>act(()=>q(sb.from('messages').insert({project_id:n.project_id,note_id:n.id,role:me.role,kind:'msg',body:t})));
  return html`<div class="panel"><button class="link" onClick=${close}>← Wszystkie wątki</button>
   <div class="th-h"><span class=${'dot '+s}>${s==='done'?'✓':n.num}</span><b>${nl(n)}</b></div>
   ${isC&&html`<div class="ed" style=${{marginBottom:10}}><input aria-label="Nazwa" placeholder=${nl(n)} value=${nm} onInput=${e=>setNm(e.target.value)}/><button class="btn sm sec" onClick=${()=>act(()=>q(sb.from('notes').update({name:nm.trim()}).eq('id',n.id)))}>Zmień nazwę</button></div>`}
   ${n.kind==='issue'?html`<div class="ctl"><span class="meta">Status: <b>${SL[s]}</b></span>
     ${isC?html`<div class="seg" style=${{marginTop:8}}>${['open','done','closed'].map(k=>html`<button key=${k} class=${'sm '+k+(s===k?' on':'')} disabled=${busy} onClick=${()=>setSt(k)}>${SL[k]}</button>`)}</div>`:
     html`<div class="acts" style=${{marginTop:8}}>${s==='closed'?html`<button class="btn sm sec" disabled=${busy} onClick=${()=>act(()=>q(sb.rpc('client_set_closed',{nid:n.id,closed:false})))}>Otwórz temat ponownie</button>`:
       html`<button class="btn sm" disabled=${busy} onClick=${()=>act(()=>q(sb.rpc('client_set_closed',{nid:n.id,closed:true})),'Temat zamknięty')}>${s==='done'?'Potwierdzam, zamknij temat':'Zamknij temat'}</button>`}</div>`}</div>`:
     html`<p class="meta">Komentarz stolarza (niebieski)${isC?'':''}.</p>`}
   ${isC&&n.kind==='comment'&&html`<label class="chk"><input type="checkbox" checked=${!n.internal} onChange=${e=>act(()=>q(sb.from('notes').update({internal:!e.target.checked}).eq('id',n.id)))}/>Widoczny dla klienta</label>`}
   ${ms.length===0&&html`<p class="meta">Brak opisu. Napisz, czego dotyczy ta pinezka.</p>`}
   <${Msgs} list=${ms} D=${D}/>
   <${Reply} onSend=${send} busy=${busy} ph="Opisz uwagę lub odpowiedz…"/>
   ${isC&&html`<div class="acts" style=${{marginTop:12}}><button class="btn sm sec" disabled=${busy} onClick=${()=>{if(confirm('Usunąć tę pinezkę wraz z rozmową?'))act(async()=>{await q(sb.from('notes').delete().eq('id',n.id));close()})}}>Usuń pinezkę</button></div>`}</div>`}

/* --- publikacja nowej wersji (stolarz) --- */
function Publish({D,act,close,last}){
  const lastV=D.vers[D.vers.length-1],shots=lastV?[...new Set(D.imgs.filter(i=>i.version_id===lastV.id).map(i=>i.shot))].sort((a,b)=>a-b):[1];
  const[files,setFiles]=useState({}),[chk,setChk]=useState({}),[note,setNote]=useState(''),[err,setErr]=useState(''),[wait,setWait]=useState(false);
  const cand=D.notes.filter(n=>n.kind==='issue'&&stOf(n,9999)==='open');
  const allShots=[...shots,...(Object.keys(files).map(Number).filter(s=>!shots.includes(s)))];
  const nextNew=Math.max(...allShots,0)+1;
  const setF=(s,f)=>{if(f&&!okT(f)){setErr('Dozwolone formaty: JPG, PNG, WebP.');return}setErr('');setFiles({...files,[s]:f})};
  const go=async()=>{if(!Object.values(files).some(Boolean)){setErr('Dodaj przynajmniej jedno nowe zdjęcie.');return}
    setWait(true);setErr('');
    try{await act(async()=>{const n=last+1;
      const v=await q(sb.from('versions').insert({project_id:D.proj.id,n,note:note.trim()}).select().single());
      const rows=[];for(const s of allShots){const f=files[s];let path;
        if(f){path=await putImg(D.proj.id,await prep(f))}else{const prev=D.imgs.find(i=>i.version_id===lastV.id&&i.shot===s);path=prev&&prev.path}
        if(path)rows.push({version_id:v.id,project_id:D.proj.id,shot:s,path})}
      await q(sb.from('images').insert(rows));
      const ids=Object.keys(chk).filter(k=>chk[k]);
      if(ids.length){await q(sb.from('notes').update({resolved_in:n}).in('id',ids));
        await q(sb.from('messages').insert(ids.map(id=>({project_id:D.proj.id,note_id:id,role:'carpenter',kind:'ev',body:'Uwzględniono w wersji '+n}))))}
    },'Opublikowano wersję '+(last+1));close()}catch(e){setErr(msg(e))}setWait(false)};
  return html`<div class="ov" onClick=${e=>{if(e.target===e.currentTarget&&!wait)close()}}><div class="modal" role="dialog" aria-label="Nowa wersja" style=${{maxWidth:640}}>
   <h1>Nowa wersja ${last+1}</h1><p class="meta">Wgraj poprawione wizualizacje. Ujęcia bez nowego zdjęcia zostaną przeniesione z poprzedniej wersji, a pinezki zostają na swoich miejscach.</p>
   ${allShots.map(s=>html`<label class="file" key=${s}><input type="file" accept="image/jpeg,image/png,image/webp" onChange=${e=>setF(s,e.target.files[0])}/>Ujęcie ${s}: ${files[s]?files[s].name:'zostaje bez zmian (kliknij, aby zastąpić)'}</label>`)}
   <label class="file"><input type="file" accept="image/jpeg,image/png,image/webp" onChange=${e=>setF(nextNew,e.target.files[0])}/>＋ Dodaj nowe ujęcie ${nextNew}</label>
   ${cand.length>0&&html`<div class="panel" style=${{marginTop:12}}><b>Uwzględniono w tej wersji</b><p class="meta">Zaznaczone uwagi zmienią status na zielony po publikacji.</p>
    ${cand.map(n=>html`<label class="chk" key=${n.id}><input type="checkbox" checked=${!!chk[n.id]} onChange=${e=>setChk({...chk,[n.id]:e.target.checked})}/>${nl(n)}</label>`)}</div>`}
   <div class="fld" style=${{marginTop:12}}><label>Opis zmian (opcjonalnie)</label><input class="txt" value=${note} onInput=${e=>setNote(e.target.value)}/></div>
   <${Err} e=${err}/>
   <div class="foot"><button class="btn sec" disabled=${wait} onClick=${close}>Anuluj</button><button class="btn" disabled=${wait} onClick=${go}>${wait?'Publikuję…':'Opublikuj wersję '+(last+1)}</button></div></div></div>`}

/* ============ HISTORIA ZMIAN ============ */
function Hist({D,isC}){
  if(!D.vers.length)return html`<p class="empty">Brak wersji.</p>`;
  return html`<div>${[...D.vers].reverse().map(v=>{const fixed=D.notes.filter(n=>n.kind==='issue'&&n.resolved_in===v.n),acc=D.acc.filter(a=>a.version_n===v.n);
   const first=D.imgs.find(i=>i.version_id===v.id);
   return html`<div class="panel" key=${v.id}><div class="bar" style=${{marginBottom:8}}><b>Wersja ${v.n}</b><span class="meta">${fmt(v.created_at)}</span></div>
    <div style=${{display:'flex',gap:14,flexWrap:'wrap'}}>${first&&html`<div style=${{flex:'0 0 160px'}}><${Img} path=${first.path} alt=${'Wersja '+v.n}/></div>`}
     <div style=${{flex:1,minWidth:200}}>${v.note&&html`<p>${v.note}</p>`}
      ${fixed.length?html`<p class="meta">Uwzględnione uwagi:</p>${fixed.map(n=>html`<div key=${n.id}><span class="ok-b">✓</span> ${nl(n)}</div>`)}`:html`<p class="meta">${v.n===1?'Wersja pierwsza.':'Bez oznaczonych uwag.'}</p>`}
      ${acc.map(a=>html`<p class="ok-b" key=${a.id}>✓ Klient zaakceptował: ${fmt(a.created_at)}</p>`)}</div></div></div>`})}</div>`}

/* ============ INSPIRACJE ============ */
function Insp({D,me,act,busy,isC}){
  const[t,setT]=useState('photos'),[lu,setLu]=useState(''),[ln,setLn]=useState(''),[err,setErr]=useState(''),[big,setBig]=useState(null);
  const photos=D.insp.filter(i=>i.type==='photo'),links=D.insp.filter(i=>i.type==='link');
  const plat=u=>{try{const h=new URL(u).hostname.replace(/^www\./,'');return/instagram\.com$/.test(h)?'Instagram':/tiktok\.com$/.test(h)?'TikTok':/youtube\.com$|youtu\.be$/.test(h)?'YouTube':/pinterest\./.test(h)?'Pinterest':h}catch(e){return'Link'}};
  const add=async fs=>{const ok=[...fs].filter(okT);setErr(ok.length<fs.length?'Pominięto pliki w niedozwolonym formacie (JPG, PNG, WebP).':'');
    if(!ok.length)return;await act(async()=>{for(const f of ok){const path=await putImg(D.proj.id,await prep(f),'insp-');await q(sb.from('inspirations').insert({project_id:D.proj.id,type:'photo',path,by_role:me.role}))}})};
  const addL=()=>{let u=lu.trim();if(!u)return;if(!/^https?:\/\//i.test(u))u='https://'+u;
    try{if(new URL(u).hostname.indexOf('.')<0)throw 0}catch(e){setErr('To nie wygląda na poprawny link.');return}
    setErr('');act(async()=>{await q(sb.from('inspirations').insert({project_id:D.proj.id,type:'link',url:u,caption:ln.trim(),by_role:me.role}));setLu('');setLn('')})};
  const del=i=>act(async()=>{await q(sb.from('inspirations').delete().eq('id',i.id));if(i.path)await sb.storage.from(BUCKET).remove([i.path]);setBig(null)});
  const can=i=>isC||i.author_id===me.id;
  return html`<div><div class="seg" style=${{marginBottom:14}}><button class=${t==='photos'?'on':''} onClick=${()=>setT('photos')}>Zdjęcia (${photos.length})</button><button class=${t==='links'?'on':''} onClick=${()=>setT('links')}>Linki (${links.length})</button></div>
   <${Err} e=${err}/>
   ${t==='photos'?html`<div><label class="file drop"><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange=${e=>{add(e.target.files);e.target.value=''}}/><b>Dodaj zdjęcia lub zrzuty ekranu</b><br/><span class="meta">JPG, PNG, WebP</span></label>
     ${photos.length?html`<div class="gal">${photos.map(p=>html`<button class="gi" key=${p.id} onClick=${()=>setBig(p)} aria-label="Powiększ zdjęcie"><${Img} path=${p.path} alt="Inspiracja"/></button>`)}</div>`:html`<p class="meta">Brak zdjęć. Dodaj inspiracje: kolory frontów, uchwyty, blat, oświetlenie.</p>`}</div>`:
   html`<div class="panel"><div class="fld"><label>Link do filmu lub posta (Instagram, TikTok, YouTube, Pinterest…)</label><input class="txt" placeholder="https://www.instagram.com/reel/…" value=${lu} onInput=${e=>setLu(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter')addL()}}/></div>
    <div class="fld"><label>Co Ci się podoba? (opcjonalnie)</label><input class="txt" value=${ln} onInput=${e=>setLn(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter')addL()}}/></div>
    <button class="btn" disabled=${busy||!lu.trim()} onClick=${addL}>Dodaj link</button>
    ${!links.length&&html`<p class="meta">Brak linków.</p>`}
    ${links.map(l=>html`<div class="ln" key=${l.id}><span class="bd">${plat(l.url)}</span><div style=${{flex:1,minWidth:0}}>${l.caption&&html`<div>${l.caption}</div>`}<div class="meta" style=${{overflowWrap:'anywhere'}}>${l.url}</div><div class="meta">Dodał(a): ${l.by_role==='carpenter'?'Stolarz':'Klient'} · ${fmt(l.created_at)}</div></div>
     <a class="btn sm" href=${l.url} target="_blank" rel="noopener noreferrer">Otwórz ↗</a>${can(l)&&html`<button class="ico" aria-label="Usuń link" onClick=${()=>del(l)}>✕</button>`}</div>`)}</div>`}
   ${big&&html`<div class="ov" onClick=${e=>{if(e.target===e.currentTarget)setBig(null)}}><div class="modal" style=${{maxWidth:860}}>
     <div class="bar"><span class="meta">Dodał(a): ${big.by_role==='carpenter'?'Stolarz':'Klient'} · ${fmt(big.created_at)}</span><button class="btn sm sec" onClick=${()=>setBig(null)}>Zamknij ✕</button></div>
     <${Img} path=${big.path} alt="Inspiracja" class="lbimg"/>${can(big)&&html`<div class="acts" style=${{marginTop:12}}><button class="btn sec" onClick=${()=>del(big)}>Usuń zdjęcie</button></div>`}</div></div>`}</div>`}

/* ============ ZAKŁADKI STOLARZA ============ */
function ClientTab({D,act,busy}){
  const[clients,setClients]=useState([]),[a,setA]=useState(D.proj.address||''),[nt,setNt]=useState(D.proj.client_note||'');
  useEffect(()=>{q(sb.from('profiles').select('*').eq('role','client').order('full_name')).then(setClients).catch(()=>{})},[]);
  const c=D.client;
  return html`<div class="fgrid two"><div class="panel"><div class="sh">Klient przypisany do projektu</div>
    <div class="fld"><label>Konto klienta (klient widzi tylko swoje projekty)</label><select class="txt" value=${D.proj.client_id||''} onChange=${e=>act(()=>q(sb.from('projects').update({client_id:e.target.value||null}).eq('id',D.proj.id)),'Zapisano')}>
     <option value="">— brak —</option>${clients.map(x=>html`<option key=${x.id} value=${x.id}>${x.full_name||x.email} (${x.email})</option>`)}</select></div>
    ${c?html`<p><b>${c.full_name||'—'}</b></p><div class="acts">${c.phone&&html`<a class="btn sm" href=${'tel:'+c.phone.replace(/\s/g,'')}>📞 Zadzwoń ${c.phone}</a>`}${c.email&&html`<a class="btn sm sec" href=${'mailto:'+c.email}>✉ ${c.email}</a>`}</div>`:html`<p class="meta">Nie przypisano klienta. Klient musi najpierw założyć konto na ekranie logowania.</p>`}
    ${clients.length===0&&html`<p class="meta">Brak zarejestrowanych klientów.</p>`}</div>
   <div class="panel"><div class="sh">Adres realizacji i uwagi do dojazdu</div>
    <div class="fld"><label>Adres</label><input class="txt" value=${a} onInput=${e=>setA(e.target.value)}/></div>
    <div class="fld"><label>Notatka (np. wejście od ogrodu)</label><textarea value=${nt} onInput=${e=>setNt(e.target.value)}/></div>
    <div class="acts"><button class="btn sm" disabled=${busy} onClick=${()=>act(()=>q(sb.from('projects').update({address:a,client_note:nt}).eq('id',D.proj.id)),'Zapisano')}>Zapisz</button>
     ${a&&html`<a class="btn sm sec" target="_blank" rel="noopener noreferrer" href=${'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(a)}>Pokaż na mapie ↗</a>`}</div></div></div>`}

function WorkTab({D,act,busy}){
  const w=D.work||{},qt=D.quote||{};
  const[f,setF]=useState({fronts:w.fronts||'',carcass:w.carcass||'',top:w.top||'',hardware:w.hardware||'',appliances:w.appliances||'',notes:w.notes||''});
  const[Q,setQ]=useState({amount:qt.amount??'',deposit:qt.deposit??'',deposit_paid:!!qt.deposit_paid,visible:!!qt.visible});
  const F=[['fronts','Fronty'],['carcass','Korpusy'],['top','Blat'],['hardware','Okucia i uchwyty'],['appliances','AGD i wyposażenie'],['notes','Notatki wewnętrzne (klient ich nie widzi)']];
  const num=v=>v===''||v==null?null:Number(v);
  return html`<div class="fgrid two"><div class="panel"><div class="sh">Materiały (tylko dla stolarza)</div>
   ${F.map(([k,l])=>html`<div class="fld" key=${k}><label>${l}</label><textarea value=${f[k]} onInput=${e=>setF({...f,[k]:e.target.value})}/></div>`)}
   <button class="btn sm" disabled=${busy} onClick=${()=>act(()=>q(sb.from('project_work').upsert({project_id:D.proj.id,...f})),'Zapisano')}>Zapisz materiały</button></div>
   <div class="panel"><div class="sh">Wycena i zaliczka</div>
    <div class="fld"><label>Wycena (zł)</label><input class="txt" type="number" min="0" value=${Q.amount} onInput=${e=>setQ({...Q,amount:e.target.value})}/></div>
    <div class="fld"><label>Zaliczka (zł)</label><input class="txt" type="number" min="0" value=${Q.deposit} onInput=${e=>setQ({...Q,deposit:e.target.value})}/></div>
    <label class="chk"><input type="checkbox" checked=${Q.deposit_paid} onChange=${e=>setQ({...Q,deposit_paid:e.target.checked})}/>Zaliczka wpłacona</label>
    <label class="chk"><input type="checkbox" checked=${Q.visible} onChange=${e=>setQ({...Q,visible:e.target.checked})}/>Pokaż wycenę klientowi</label>
    <button class="btn sm" disabled=${busy} onClick=${()=>act(()=>q(sb.from('project_quote').upsert({project_id:D.proj.id,amount:num(Q.amount),deposit:num(Q.deposit),deposit_paid:Q.deposit_paid,visible:Q.visible})),'Zapisano')}>Zapisz wycenę</button></div></div>`}

function TodoTab({D,act,busy}){
  const[t,setT]=useState(''),done=D.todos.filter(x=>x.done).length;
  const add=()=>{if(!t.trim())return;act(async()=>{await q(sb.from('todos').insert({project_id:D.proj.id,text:t.trim()}));setT('')})};
  return html`<div class="panel"><div class="bar"><b>Zadania projektu</b><span class="meta">${done}/${D.todos.length}</span></div>
   <div class="ed" style=${{marginBottom:12}}><input aria-label="Nowe zadanie" placeholder="Nowe zadanie…" value=${t} onInput=${e=>setT(e.target.value)} onKeyDown=${e=>{if(e.key==='Enter')add()}}/><button class="btn sm" disabled=${busy||!t.trim()} onClick=${add}>Dodaj</button></div>
   ${D.todos.length===0&&html`<p class="meta">Brak zadań.</p>`}
   ${D.todos.map(x=>html`<div class="trow" key=${x.id}><input class="tick" type="checkbox" checked=${x.done} aria-label=${x.text} onChange=${e=>act(()=>q(sb.from('todos').update({done:e.target.checked}).eq('id',x.id)))}/><span class=${x.done?'dn':''}>${x.text}</span><button class="ico" aria-label="Usuń zadanie" onClick=${()=>act(()=>q(sb.from('todos').delete().eq('id',x.id)))}>✕</button></div>`)}</div>`}

/* ============ KONTAKT I WYCENA (klient) ============ */
function Contact({D,me,act,busy}){
  const c=D.carp,qt=D.quote,gen=D.msgs.filter(m=>!m.note_id);
  const money=v=>v==null?'—':Number(v).toLocaleString('pl-PL')+' zł';
  return html`<div class="fgrid two"><div>
   <div class="panel"><div class="sh">Twój stolarz</div>${c?html`<p><b>${c.full_name||'Stolarz'}</b></p><div class="acts">${c.phone&&html`<a class="btn sm" href=${'tel:'+c.phone.replace(/\s/g,'')}>📞 Zadzwoń ${c.phone}</a>`}${c.email&&html`<a class="btn sm sec" href=${'mailto:'+c.email}>✉ Napisz e-mail</a>`}</div>`:html`<p class="meta">Brak danych kontaktowych.</p>`}</div>
   ${qt&&html`<div class="panel"><div class="sh">Wycena</div><div class="sum"><div><span>Wycena</span><b>${money(qt.amount)}</b></div><div><span>Zaliczka</span><b>${money(qt.deposit)}</b></div><div><span>Status zaliczki</span><b>${qt.deposit_paid?'Wpłacona':'Oczekuje'}</b></div></div></div>`}</div>
   <div class="panel"><div class="sh">Wiadomości do stolarza</div>
    ${gen.length===0&&html`<p class="meta">Brak wiadomości. Napisz do stolarza w sprawie całego projektu. Uwagi do konkretnych miejsc zgłaszaj pinezką na zdjęciu.</p>`}
    <${Msgs} list=${gen} D=${D}/>
    <${Reply} busy=${busy} onSend=${t=>act(()=>q(sb.from('messages').insert({project_id:D.proj.id,note_id:null,role:me.role,kind:'msg',body:t})),'Wysłano')}/></div></div>`}

/* ============ LISTY PROJEKTÓW ============ */
function NewProject({me,onClose,onCreated}){
  const[name,setName]=useState(''),[client,setClient]=useState(''),[clients,setClients]=useState([]),[files,setFiles]=useState([]),[err,setErr]=useState(''),[wait,setWait]=useState(false);
  useEffect(()=>{q(sb.from('profiles').select('*').eq('role','client').order('full_name')).then(setClients).catch(()=>{})},[]);
  const go=async()=>{if(!name.trim()){setErr('Podaj nazwę projektu.');return}setWait(true);setErr('');
    try{const p=await q(sb.from('projects').insert({name:name.trim(),client_id:client||null}).select().single());
      if(files.length){const v=await q(sb.from('versions').insert({project_id:p.id,n:1}).select().single());const rows=[];
        for(let i=0;i<files.length;i++)rows.push({version_id:v.id,project_id:p.id,shot:i+1,path:await putImg(p.id,await prep(files[i]))});
        await q(sb.from('images').insert(rows))}
      onCreated(p.id)}catch(e){setErr(msg(e));setWait(false)}};
  return html`<div class="ov" onClick=${e=>{if(e.target===e.currentTarget&&!wait)onClose()}}><div class="modal" role="dialog" aria-label="Nowy projekt" style=${{maxWidth:520}}>
   <h1>Nowy projekt</h1>
   <div class="fld"><label>Nazwa projektu</label><input class="txt" value=${name} onInput=${e=>setName(e.target.value)} autoFocus/></div>
   <div class="fld"><label>Klient (opcjonalnie, można przypisać później)</label><select class="txt" value=${client} onChange=${e=>setClient(e.target.value)}><option value="">— brak —</option>${clients.map(x=>html`<option key=${x.id} value=${x.id}>${x.full_name||x.email}</option>`)}</select></div>
   <label class="file"><input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange=${e=>{const f=[...e.target.files];if(f.some(x=>!okT(x)))setErr('Dozwolone formaty: JPG, PNG, WebP.');else{setErr('');setFiles(f)}}}/>${files.length?files.length+' zdjęć wybrano (wersja 1)':'Dodaj zdjęcia wizualizacji (wersja 1, możesz wybrać kilka ujęć)'}</label>
   <${Err} e=${err}/><div class="foot"><button class="btn sec" disabled=${wait} onClick=${onClose}>Anuluj</button><button class="btn" disabled=${wait} onClick=${go}>${wait?'Tworzę…':'Utwórz projekt'}</button></div></div></div>`}

async function makeDemo(me){
  const p=await q(sb.from('projects').insert({name:'Kuchnia demo',address:'ul. Przykładowa 1, Szczecin',client_note:'Dane przykładowe do prezentacji.'}).select().single());
  const v=await q(sb.from('versions').insert({project_id:p.id,n:1,note:'Wersja pierwsza'}).select().single());
  const rows=[];
  for(let i=1;i<=2;i++){const b=await (await fetch('demo/kuchnia-'+i+'.jpg')).blob();rows.push({version_id:v.id,project_id:p.id,shot:i,path:await putImg(p.id,b)})}
  await q(sb.from('images').insert(rows));
  const N=[{kind:'issue',num:1,shot:1,x:93.6,y:44,name:'Wysokość gniazdek',t:'Podwójne gniazdo przy końcu blatu jest za wysoko w płycie ściennej. Proszę o przesunięcie niżej.'},
   {kind:'issue',num:2,shot:1,x:24.5,y:54.8,name:'Szerokość uchwytów',t:'Uchwyt w drzwiczkach obok słupka jest krótszy niż w szufladach. Proszę o ujednolicenie.'},
   {kind:'comment',num:3,shot:1,x:83.6,y:82.9,name:'',t:'Zaokrąglony koniec półwyspu wymaga giętej obudowy fornirowanej.'},
   {kind:'issue',num:4,shot:2,x:29.5,y:56.1,name:'Położenie zlewu',t:'Zlew jest za blisko lewej krawędzi blatu. Proszę o przesunięcie o ok. 15 cm w prawo.'}];
  for(const n of N){const r=await q(sb.from('notes').insert({project_id:p.id,kind:n.kind,num:n.num,shot:n.shot,x:n.x,y:n.y,name:n.name,from_version:1,author_role:n.kind==='comment'?'carpenter':'client'}).select().single());
    await q(sb.from('messages').insert({project_id:p.id,note_id:r.id,role:n.kind==='comment'?'carpenter':'client',kind:'msg',body:n.t}))}
  return p.id}

function Projects({me,open}){
  const isC=me.role==='carpenter';
  const[L,setL]=useState(null),[np,setNp]=useState(false),[arch,setArch]=useState(false),[err,setErr]=useState(''),[wait,setWait]=useState(false);
  const load=useCallback(async()=>{try{const[ps,ns,vs,cs]=await Promise.all([q(sb.from('projects').select('*').order('created_at',{ascending:false})),q(sb.from('notes').select('id,project_id,kind,resolved_in,closed_in')),q(sb.from('versions').select('project_id,n')),isC?q(sb.from('profiles').select('id,full_name,email').eq('role','client')):Promise.resolve([])]);setL({ps,ns,vs,cs})}catch(e){setErr(msg(e))}},[isC]);
  useEffect(()=>{load()},[load]);
  if(!L)return html`<div><${Err} e=${err}/>${!err&&html`<p class="empty">Wczytywanie…</p>`}</div>`;
  const ps=L.ps.filter(p=>p.archived===arch);
  const info=p=>{const n=L.ns.filter(x=>x.project_id===p.id&&x.kind==='issue'&&x.resolved_in==null&&x.closed_in==null).length,v=Math.max(0,...L.vs.filter(x=>x.project_id===p.id).map(x=>x.n)),c=L.cs.find(x=>x.id===p.client_id);return{n,v,c}};
  const demo=async()=>{setWait(true);setErr('');try{open(await makeDemo(me))}catch(e){setErr(msg(e));setWait(false)}};
  return html`<div><div class="bar"><h1>${isC?'Projekty':'Moje projekty'}</h1><div class="addb">${isC&&html`<div class="seg"><button class=${!arch?'on':''} onClick=${()=>setArch(false)}>Aktywne</button><button class=${arch?'on':''} onClick=${()=>setArch(true)}>Archiwum</button></div><button class="btn" onClick=${()=>setNp(true)}>＋ Nowy projekt</button>`}</div></div>
   <${Err} e=${err}/>
   ${ps.length===0&&html`<div class="panel"><p class="empty">${isC?(arch?'Archiwum jest puste.':'Nie masz jeszcze projektów.'):'Stolarz nie przypisał jeszcze do Ciebie żadnego projektu. Po przypisaniu zobaczysz go tutaj.'}</p>
     ${isC&&!arch&&html`<button class="btn sec" disabled=${wait} onClick=${demo}>${wait?'Tworzę…':'Utwórz projekt demo (2 zdjęcia, 4 wątki)'}</button>`}</div>`}
   <div class="pgrid">${ps.map(p=>{const i=info(p);return html`<div class="pc" key=${p.id}><button class="pcm" onClick=${()=>open(p.id)}><b class="big">${p.name}</b>
     <span class="meta">${i.c?'Klient: '+(i.c.full_name||i.c.email)+' · ':''}wersja ${i.v||'—'}</span>
     <span class=${i.n?'bd':'meta'}>${i.n?i.n+' do poprawy':'Brak otwartych uwag'}</span></button>
     ${isC&&html`<button class="btn sm sec" onClick=${async()=>{try{await q(sb.from('projects').update({archived:!p.archived}).eq('id',p.id));load()}catch(e){setErr(msg(e))}}}>${p.archived?'Przywróć':'Zarchiwizuj'}</button>`}</div>`})}</div>
   ${np&&html`<${NewProject} me=${me} onClose=${()=>setNp(false)} onCreated=${id=>{setNp(false);open(id)}}/>`}</div>`}

/* --- lista "Do zrobienia" stolarza --- */
function Todo({open}){
  const[L,setL]=useState(null),[err,setErr]=useState(''),[lt,setLt]=useState('todo');
  useEffect(()=>{Promise.all([q(sb.from('projects').select('id,name,archived')),q(sb.from('notes').select('*').eq('kind','issue').order('created_at',{ascending:false}))]).then(([ps,ns])=>setL({ps,ns})).catch(e=>setErr(msg(e)))},[]);
  if(!L)return html`<div><${Err} e=${err}/>${!err&&html`<p class="empty">Wczytywanie…</p>`}</div>`;
  const act=L.ps.filter(p=>!p.archived),pn=id=>(L.ps.find(p=>p.id===id)||{}).name;
  const list=L.ns.filter(n=>act.some(p=>p.id===n.project_id)&&(lt==='todo'?(n.resolved_in==null&&n.closed_in==null):(n.resolved_in!=null||n.closed_in!=null)));
  return html`<div><div class="bar"><h1>Do zrobienia</h1><div class="seg"><button class=${lt==='todo'?'on':''} onClick=${()=>setLt('todo')}>Do zrobienia</button><button class=${lt==='done'?'on':''} onClick=${()=>setLt('done')}>Zrobione</button></div></div>
   <${Err} e=${err}/>${list.length===0&&html`<p class="empty">${lt==='todo'?'Brak otwartych uwag. 🎉':'Nic jeszcze nie zrobiono.'}</p>`}
   <div class="panel">${list.map(n=>{const s=stOf(n,9999);return html`<button class="row" key=${n.id} onClick=${()=>open(n.project_id,n.id)}><span class=${'dot '+s}>${s==='done'?'✓':n.num}</span><span><b>${nl(n)}</b><br/><span class="meta">${pn(n.project_id)} · ${SL[s]}</span></span></button>`})}</div></div>`}

/* ============ APLIKACJA ============ */
function Setup(){return html`<div class="wrap"><div class="auth"><h1>Brak konfiguracji</h1><div class="panel"><p>Uzupełnij plik <b>config.js</b> danymi z Supabase (adres projektu i klucz „anon public”), a następnie odśwież stronę. Szczegóły są w README.</p></div></div></div>`}

function App(){
  const[ses,setSes]=useState(undefined),[me,setMe]=useState(null),[err,setErr]=useState(''),[v,setV]=useState({t:'projects'}),
   [thm,setThm]=useState(()=>{try{return localStorage.getItem('ps-theme')==='dark'?'dark':'warm'}catch(e){return'warm'}});
  useEffect(()=>{document.documentElement.setAttribute('data-theme',thm);try{localStorage.setItem('ps-theme',thm)}catch(e){}},[thm]);
  useEffect(()=>{if(!sb){setSes(null);return}
    sb.auth.getSession().then(({data})=>setSes(data.session));
    const{data:l}=sb.auth.onAuthStateChange((_e,s)=>setSes(s));return()=>l.subscription.unsubscribe()},[]);
  useEffect(()=>{if(!ses){setMe(null);return}let tries=0;
    const get=()=>q(sb.from('profiles').select('*').eq('id',ses.user.id).single()).then(p=>{setMe(p);setV(p.role==='carpenter'?{t:'todo'}:{t:'projects'})}).catch(e=>{if(++tries<4)setTimeout(get,700);else setErr(msg(e))});get()},[ses&&ses.user.id]);
  if(!configured)return html`<${Setup}/>`;
  if(ses===undefined)return html`<div class="wrap"><p class="empty">Wczytywanie…</p></div>`;
  if(!ses)return html`<div class="wrap"><${Auth}/></div>`;
  if(!me)return html`<div class="wrap"><${Err} e=${err}/>${!err&&html`<p class="empty">Wczytywanie profilu…</p>`}<button class="link" onClick=${()=>sb.auth.signOut()}>Wyloguj</button></div>`;
  const isC=me.role==='carpenter',open=(pid,note)=>setV({t:'project',pid,note});
  return html`<div class="wrap"><header><span class="logo"><i class="lg">S</i>Panel stolarza</span>
   <nav>${isC&&html`<button class=${v.t==='todo'?'on':''} onClick=${()=>setV({t:'todo'})}>Do zrobienia</button>`}<button class=${v.t!=='todo'?'on':''} onClick=${()=>setV({t:'projects'})}>${isC?'Projekty':'Moje projekty'}</button></nav>
   <div class="addb" style=${{margin:0,alignItems:'center'}}><span class="who">${me.full_name||me.email} · ${isC?'stolarz':'klient'}</span>
    <button class="thm" onClick=${()=>setThm(thm==='dark'?'warm':'dark')} aria-label=${thm==='dark'?'Przełącz na jasny motyw':'Przełącz na ciemny motyw'}><span class="ti">${thm==='dark'?'☀':'☾'}</span><span class="tl">${thm==='dark'?'Jasny':'Ciemny'}</span></button>
    <button class="btn sm sec" onClick=${()=>sb.auth.signOut()}>Wyloguj</button></div></header>
   ${v.t==='todo'&&isC?html`<${Todo} open=${open}/>`:v.t==='project'?html`<${Project} key=${v.pid} me=${me} pid=${v.pid} note0=${v.note} back=${()=>setV({t:'projects'})}/>`:html`<${Projects} me=${me} open=${open}/>`}</div>`}

ReactDOM.createRoot(document.getElementById('root')).render(html`<${App}/>`);
