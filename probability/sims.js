/* Simulators for 機率論講義 web edition. Each SIMS[key](el) renders into el. */

/* ---------- Unit 1 ---------- */
SIMS['u1-point'] = function(el){
  const b = simShell(el, '在 [0,1] 中均勻取點');
  b.innerHTML = `
  <div class="row"><button class="pri" data-a="1">取 1 點</button><button data-a="100">取 100 點</button><button data-a="10000">取 10000 點</button><button data-a="reset">重設</button></div>
  <canvas height="110"></canvas>
  <div class="row">縮小的區間 \\(E_n=[\\tfrac12-\\tfrac1n,\\tfrac12+\\tfrac1n]\\)：\\(n=\\) <input type="range" min="2" max="200" value="4"> <b class="nval">4</b></div>
  <div class="kv stat">
    <span>已取點數</span><b class="tot">0</b>
    <span>落在 \\(E_n\\) 的比例</span><span><b class="fr">—</b>　（理論 \\(\\lambda(E_n)=2/n=\\) <b class="th">0.5</b>）</span>
    <span>恰好取到 \\(0.5\\) 的次數</span><b class="ex">0</b>
    <span>最近一點</span><span class="last">—</span>
  </div>
  <p class="muted">每次都「取到某一點」，但事先指定的任何一點（例如 0.5）幾乎從來不會被取到：\\(n\\) 越大，\\(E_n\\) 的機率 \\(2/n\\to0\\)，這就是連續性給出的 \\(\\P(\\{1/2\\})=0\\)。</p>`;
  const cv = b.querySelector('canvas'), sl = b.querySelector('input');
  let pts = [];
  function draw(){
    const {g,w,h} = setupCanvas(cv, 110); const n = +sl.value; const pad = 20;
    const X = x=> pad + x*(w-2*pad);
    g.fillStyle = 'rgba(217,130,43,.18)'; g.fillRect(X(.5-1/n), 18, X(.5+1/n)-X(.5-1/n), 60);
    g.strokeStyle = cssv('--muted'); g.beginPath(); g.moveTo(X(0),78); g.lineTo(X(1),78); g.stroke();
    g.fillStyle = cssv('--muted'); g.font='12px sans-serif'; g.textAlign='center';
    [0,.25,.5,.75,1].forEach(t=>{ g.fillText(t, X(t), 96); g.beginPath(); g.moveTo(X(t),74); g.lineTo(X(t),82); g.stroke(); });
    g.strokeStyle = cssv('--accent2'); g.globalAlpha = pts.length>2000? .15 : .6;
    const show = pts.slice(-4000);
    show.forEach(x=>{ g.beginPath(); g.moveTo(X(x), 30); g.lineTo(X(x), 74); g.stroke(); });
    g.globalAlpha = 1;
    if(pts.length){ const x = pts[pts.length-1]; g.strokeStyle = cssv('--warn'); g.lineWidth=2; g.beginPath(); g.moveTo(X(x),20); g.lineTo(X(x),78); g.stroke(); g.lineWidth=1; }
    const inn = pts.filter(x=> Math.abs(x-.5)<=1/n).length;
    b.querySelector('.nval').textContent = n;
    b.querySelector('.tot').textContent = pts.length;
    b.querySelector('.fr').textContent = pts.length? fmt(inn/pts.length,4) : '—';
    b.querySelector('.th').textContent = fmt(2/n,4);
    b.querySelector('.ex').textContent = pts.filter(x=>x===0.5).length;
    b.querySelector('.last').textContent = pts.length? pts[pts.length-1].toPrecision(15) : '—';
  }
  b.querySelectorAll('button').forEach(bt=> bt.onclick = ()=>{ const a = bt.dataset.a; if(a==='reset') pts=[]; else for(let i=0;i<+a;i++) pts.push(Math.random()); if(pts.length>200000) pts = pts.slice(-200000); draw(); });
  sl.oninput = draw; draw(); window.addEventListener('resize', draw);
};

SIMS['u1-limsup'] = function(el){
  const b = simShell(el, '逐點判斷 lim sup 與 lim inf（習題 A3 的集合列）');
  b.innerHTML = `
  <p class="muted" style="margin-top:0">\\(A_n=[0,1+\\tfrac1n)\\)（\\(n\\) 偶數）、\\(A_n=[0,1-\\tfrac1n]\\)（\\(n\\) 奇數）。選一個點 \\(x\\)，看它屬於哪些 \\(A_n\\)。</p>
  <div class="row">\\(x=\\) <input type="range" min="0" max="1.3" step="0.001" value="0.9"> <b class="xv"></b>
  <button data-x="0.5">x = 0.5</button><button data-x="1">x = 1</button><button data-x="1.05">x = 1.05</button></div>
  <canvas height="90"></canvas>
  <div class="kv"><span>屬於無窮多個 \\(A_n\\)？</span><b class="ls"></b><span>從某項起永遠屬於？</span><b class="li"></b></div>
  <p class="muted">藍點：\\(x\\in A_n\\)；灰點：\\(x\\notin A_n\\)（只畫 \\(n\\le 60\\)，判斷依精確條件）。</p>`;
  const cv = b.querySelector('canvas'), sl = b.querySelector('input');
  const inA = (x,n)=> n%2===0 ? (x>=0 && x<1+1/n) : (x>=0 && x<=1-1/n);
  function draw(){
    let x = +sl.value; if(Math.abs(x-1)<0.0006) x = 1;
    b.querySelector('.xv').textContent = x.toFixed(3);
    const {g,w,h} = setupCanvas(cv, 90); const N=60, pad=16, dx=(w-2*pad)/N;
    g.font='11px sans-serif'; g.textAlign='center';
    for(let n=1;n<=N;n++){ const ok = inA(x,n); g.fillStyle = ok? cssv('--accent2') : cssv('--line'); g.beginPath(); g.arc(pad+(n-.5)*dx, 35, Math.min(6,dx/2.4), 0, 7); g.fill(); if(n%5===0||n===1){ g.fillStyle=cssv('--muted'); g.fillText(n, pad+(n-.5)*dx, 62);} }
    // exact verdicts
    let ls, li;
    if(x<0){ls=li=false;} else if(x<1){ ls=true; li=true; } else if(x===1){ ls=true; li=false; } else { ls=false; li=false; }
    b.querySelector('.ls').textContent = ls? '是 → x ∈ lim sup Aₙ' : '否 → x ∉ lim sup Aₙ';
    b.querySelector('.li').textContent = li? '是 → x ∈ lim inf Aₙ' : '否 → x ∉ lim inf Aₙ';
  }
  sl.oninput = draw; b.querySelectorAll('button[data-x]').forEach(bt=> bt.onclick=()=>{ sl.value = bt.dataset.x; draw(); });
  draw(); window.addEventListener('resize', draw);
};

SIMS['bertrand'] = function(el){
  const b = simShell(el, 'Bertrand 悖論：三種「隨機取弦」');
  b.innerHTML = `
  <div class="row">模型：<select><option value="0">(i) 隨機端點</option><option value="1">(ii) 隨機半徑</option><option value="2">(iii) 隨機中點</option></select>
  <button class="pri" data-n="1">取 1 條</button><button data-n="50">取 50 條</button><button data-n="2000">取 2000 條</button><button data-n="0">重設</button></div>
  <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center"><canvas style="max-width:300px" height="300"></canvas>
  <div class="kv stat" style="flex:1;min-width:200px"><span>弦數</span><b class="n">0</b><span>弦長 \\(>\\sqrt3\\) 的比例</span><b class="big fr">—</b><span>此模型的理論值</span><b class="th">1/3</b></div></div>
  <p class="muted">紅色弦長大於 \\(\\sqrt3\\)。換一個模型，同一句「隨機取一條弦」給出不同答案：公理不替我們選模型。</p>`;
  const cv = b.querySelector('canvas'), sel = b.querySelector('select');
  let chords = [];
  const TH = ['1/3 ≈ 0.3333','1/2 = 0.5000','1/4 = 0.2500'];
  function sample(m){
    let a1,a2;
    if(m==0){ a1 = Math.random()*2*Math.PI; a2 = a1 + Math.random()*2*Math.PI; }
    else { let d, phi = Math.random()*2*Math.PI;
      if(m==1) d = Math.random(); else { let x,y; do{ x=2*Math.random()-1; y=2*Math.random()-1; }while(x*x+y*y>1); d = Math.hypot(x,y); phi = Math.atan2(y,x); }
      const half = Math.acos(d); a1 = phi-half; a2 = phi+half; }
    const len = 2*Math.abs(Math.sin((a2-a1)/2));
    return {a1,a2,long: len>Math.sqrt(3)};
  }
  function draw(){
    const W = Math.min(300, cv.clientWidth||300); cv.style.width = W+'px';
    const {g,w,h} = setupCanvas(cv, W); const cx=w/2, cy=h/2, r=w/2-8;
    g.strokeStyle = cssv('--muted'); g.lineWidth=1.5; g.beginPath(); g.arc(cx,cy,r,0,7); g.stroke(); g.lineWidth=1;
    g.setLineDash([3,4]); g.beginPath(); g.arc(cx,cy,r/2,0,7); g.stroke(); g.setLineDash([]);
    const show = chords.slice(-600); g.globalAlpha = show.length>200? .35 : .8;
    show.forEach(c=>{ g.strokeStyle = c.long? cssv('--warn') : cssv('--accent2'); g.beginPath(); g.moveTo(cx+r*Math.cos(c.a1), cy+r*Math.sin(c.a1)); g.lineTo(cx+r*Math.cos(c.a2), cy+r*Math.sin(c.a2)); g.stroke(); });
    g.globalAlpha=1;
    const L = chords.filter(c=>c.long).length;
    b.querySelector('.n').textContent = chords.length;
    b.querySelector('.fr').textContent = chords.length? fmt(L/chords.length,4) : '—';
    b.querySelector('.th').textContent = TH[+sel.value];
  }
  b.querySelectorAll('button').forEach(bt=> bt.onclick=()=>{ const n=+bt.dataset.n; if(!n) chords=[]; else for(let i=0;i<n;i++) chords.push(sample(+sel.value)); draw(); });
  sel.onchange = ()=>{ chords=[]; draw(); };
  draw();
};

/* ---------- Unit 2 ---------- */
function binom(n,k){ if(k<0||k>n) return 0; let r=1; for(let i=1;i<=k;i++) r = r*(n-k+i)/i; return r; }
function randSubset(N, r){ const a=[...Array(N).keys()]; for(let i=0;i<r;i++){ const j=i+Math.floor(Math.random()*(N-i)); [a[i],a[j]]=[a[j],a[i]]; } return a.slice(0,r).sort((x,y)=>x-y); }
function fallFact(n,r){ let p=1; for(let i=0;i<r;i++) p*= (n-i)/n; return p; }

SIMS['u2-balls'] = function(el){
  const b = simShell(el, '球放進盒子：三種「等可能」');
  b.innerHTML = `
  <div class="row">球數 \\(r\\)：<select class="r"><option>2</option><option>3</option><option>4</option><option>5</option></select>
  盒數 \\(n\\)：<select class="n"><option>2</option><option>3</option><option>4</option><option>6</option></select>
  模型：<select class="m"><option value="MB">Maxwell–Boltzmann（球各自均勻丟）</option><option value="BE">Bose–Einstein（佔位向量等可能）</option><option value="FD">Fermi–Dirac（每格至多一個）</option></select></div>
  <div class="row"><button class="pri" data-k="1">放 1 次</button><button data-k="100">放 100 次</button><button data-k="10000">放 10000 次</button><button data-k="0">重設</button></div>
  <canvas height="90"></canvas>
  <div class="kv stat"><span>試驗次數</span><b class="t">0</b>
  <span>「有兩顆以上同盒」的比例</span><span><b class="big f">—</b>　理論值 <b class="th"></b></span></div>
  <div class="tbl-wrap occ"></div>
  <p class="muted">預設 \\(r=n=2\\) 就是貫穿問題：MB 給 \\(1/2\\)、BE 給 \\(2/3\\)、FD 給 0。下表比較各佔位向量的出現頻率：MB 下分散的向量權重較大（命題 2.30）。</p>`;
  const cv = b.querySelector('canvas'); const sr=b.querySelector('.r'), sn=b.querySelector('.n'), sm=b.querySelector('.m');
  let res=[], last=null;
  function sample(r,n,m){
    const k = new Array(n).fill(0);
    if(m==='MB'){ for(let j=0;j<r;j++) k[Math.floor(Math.random()*n)]++; }
    else if(m==='BE'){ const S = randSubset(n+r-1, r); S.forEach((c,j)=>{ k[c-j]++; }); }
    else { randSubset(n, r).forEach(i=> k[i]++); }
    return k;
  }
  function occVectors(r,n){ const out=[]; (function rec(i,left,cur){ if(i===n-1){ out.push([...cur,left]); return;} for(let x=left;x>=0;x--) rec(i+1,left-x,[...cur,x]); })(0,r,[]); return out; }
  function multinom(r,k){ let v = 1; let f=x=>{let p=1;for(let i=2;i<=x;i++)p*=i;return p;}; v=f(r); k.forEach(x=> v/=f(x)); return v; }
  function update(){
    const r=+sr.value, n=+sn.value, m=sm.value;
    const fdOK = r<=n;
    sm.querySelector('[value=FD]').disabled = !fdOK; if(!fdOK && m==='FD'){ sm.value='MB'; }
    const th = sm.value==='MB'? 1-fallFact(n,r) : sm.value==='BE'? 1-binom(n,r)/binom(n+r-1,r) : 0;
    b.querySelector('.th').textContent = fmt(th,4);
    b.querySelector('.t').textContent = res.length;
    const col = res.filter(k=> Math.max(...k)>=2).length;
    b.querySelector('.f').textContent = res.length? fmt(col/res.length,4) : '—';
    // draw last
    const {g,w,h} = setupCanvas(cv, 90); const bw = Math.min(90,(w-20)/n - 10);
    for(let i=0;i<n;i++){ const x0 = 10 + i*(bw+10); g.strokeStyle = cssv('--muted'); g.lineWidth=2; g.beginPath(); g.moveTo(x0,15); g.lineTo(x0,80); g.lineTo(x0+bw,80); g.lineTo(x0+bw,15); g.stroke(); g.lineWidth=1;
      g.fillStyle = cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; g.fillText('盒 '+(i+1), x0+bw/2, 12);
      if(last){ for(let j=0;j<last[i];j++){ g.fillStyle = cssv('--accent2'); g.beginPath(); g.arc(x0+bw/2 + ((j%3)-1)*14, 70 - Math.floor(j/3)*14, 6, 0, 7); g.fill(); } } }
    // occupancy table
    const vs = occVectors(r,n); const tb = b.querySelector('.occ');
    if(vs.length<=21){
      const tot = Math.pow(n,r), be = binom(n+r-1,r), fd = binom(n,r);
      const cnt = {}; res.forEach(k=>{ const s=k.join(','); cnt[s]=(cnt[s]||0)+1; });
      tb.innerHTML = '<table><tr><th>佔位向量 k</th><th>模擬頻率</th><th>MB 理論</th><th>BE 理論</th><th>FD 理論</th></tr>' + vs.map(k=>{ const s=k.join(','); const isFD = Math.max(...k)<=1;
        return `<tr><td>(${s})</td><td>${res.length? fmt((cnt[s]||0)/res.length,3):'—'}</td><td>${fmt(multinom(r,k)/tot,3)}</td><td>${fmt(1/be,3)}</td><td>${r<=n? (isFD? fmt(1/fd,3):'0'):'—'}</td></tr>`; }).join('') + '</table>';
    } else tb.innerHTML = `<p class="muted">（佔位向量有 ${vs.length} 個，表格省略。）</p>`;
  }
  b.querySelectorAll('button').forEach(bt=> bt.onclick=()=>{ const k=+bt.dataset.k; if(!k){res=[];last=null;} else { for(let i=0;i<k;i++){ last = sample(+sr.value,+sn.value,sm.value); res.push(last);} } update(); });
  [sr,sn,sm].forEach(s=> s.onchange=()=>{ res=[]; last=null; update(); });
  update(); window.addEventListener('resize', update);
};

SIMS['birthday'] = function(el){
  const b = simShell(el, '生日問題');
  b.innerHTML = `
  <div class="row">人數 \\(k=\\) <input type="range" min="2" max="80" value="23"> <b class="k">23</b>　<button class="pri">模擬 2000 組</button></div>
  <canvas height="160"></canvas>
  <div class="kv stat"><span>有人同一天生日（精確 \\(1-q_k\\)）</span><b class="big ex"></b><span>由上界 \\(1-e^{-k(k-1)/730}\\) 給出的下界</span><b class="lb"></b><span>模擬比例</span><b class="sim">—</b></div>
  <p class="muted">曲線：\\(1-q_k\\) 對 \\(k\\)；紅點是目前的 \\(k\\)。虛線是 1/2。</p>`;
  const cv=b.querySelector('canvas'), sl=b.querySelector('input');
  const q = k=>{ let p=1; for(let i=1;i<k;i++) p*=1-i/365; return p; };
  function draw(){
    const k=+sl.value; b.querySelector('.k').textContent=k;
    b.querySelector('.ex').textContent = fmt(1-q(k),4);
    b.querySelector('.lb').textContent = fmt(1-Math.exp(-k*(k-1)/730),4);
    const {g,w,h}=setupCanvas(cv,160); const pad=28; const X=t=>pad+(t-1)/79*(w-2*pad), Y=v=>h-pad-v*(h-2*pad);
    g.strokeStyle=cssv('--muted'); g.beginPath(); g.moveTo(pad,h-pad); g.lineTo(w-pad,h-pad); g.moveTo(pad,h-pad); g.lineTo(pad,pad); g.stroke();
    g.setLineDash([4,4]); g.beginPath(); g.moveTo(pad,Y(.5)); g.lineTo(w-pad,Y(.5)); g.stroke(); g.setLineDash([]);
    g.strokeStyle=cssv('--accent2'); g.lineWidth=2; g.beginPath(); for(let t=1;t<=80;t++){ const x=X(t), y=Y(1-q(t)); t>1?g.lineTo(x,y):g.moveTo(x,y);} g.stroke(); g.lineWidth=1;
    g.fillStyle=cssv('--warn'); g.beginPath(); g.arc(X(k),Y(1-q(k)),5,0,7); g.fill();
    g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; [1,20,40,60,80].forEach(t=> g.fillText(t,X(t),h-pad+14)); g.textAlign='right'; g.fillText('1',pad-4,Y(1)+4); g.fillText('0.5',pad-4,Y(.5)+4);
  }
  b.querySelector('button').onclick=()=>{ const k=+sl.value; let c=0; for(let t=0;t<2000;t++){ const s=new Set(); let hit=false; for(let i=0;i<k;i++){ const d=Math.floor(Math.random()*365); if(s.has(d)){hit=true;break;} s.add(d);} if(hit)c++; } b.querySelector('.sim').textContent = fmt(c/2000,4); };
  sl.oninput=()=>{ b.querySelector('.sim').textContent='—'; draw(); }; draw(); window.addEventListener('resize', draw);
};

/* ---------- Unit 3 ---------- */
SIMS['monty'] = function(el){
  const b = simShell(el, '三扇門：兩種主持人');
  b.innerHTML = `
  <div class="row">主持人：<select class="host"><option value="k">知情（一定開有羊的門）</option><option value="u">不知情（隨手開一扇你沒選的門）</option></select></div>
  <p class="msg" style="margin:6px 0">先點一扇門。</p>
  <div class="doors" style="display:flex;gap:12px;margin:8px 0"></div>
  <div class="row act"></div>
  <hr style="border:0;border-top:1px solid var(--line)">
  <div class="row"><b>大量模擬</b>（你固定選 1 號門；只保留「主持人開的門後面是羊」的局）　<button class="pri batch">跑 10000 局</button><button class="rs">重設統計</button></div>
  <div class="tbl-wrap"><table><tr><th></th><th>保留的局數</th><th>換門贏的比例</th><th>理論</th></tr>
  <tr><td>知情主持人</td><td class="kn">0</td><td class="kf">—</td><td>2/3</td></tr>
  <tr><td>不知情主持人</td><td class="un">0</td><td class="uf">—</td><td>1/2</td></tr>
  <tr><td class="muted">不知情主持人直接開到汽車（被丟掉）的局</td><td class="ud" colspan="3">0</td></tr></table></div>
  <p class="muted">手動遊戲的戰績：<span class="rec">換門 0/0，不換 0/0</span></p>`;
  let car, pick, opened, state='pick', stat={k:[0,0],u:[0,0],ud:0}, rec={sw:[0,0],st:[0,0]};
  const doorsEl=b.querySelector('.doors'), msg=b.querySelector('.msg'), act=b.querySelector('.act'), host=b.querySelector('.host');
  function newGame(){ car=Math.floor(Math.random()*3); pick=null; opened=null; state='pick'; msg.textContent='先點一扇門。'; act.innerHTML=''; render(); }
  function render(){ doorsEl.innerHTML=''; for(let d=0;d<3;d++){ const bt=document.createElement('button'); bt.style.cssText='width:90px;height:110px;font-size:15px;border-radius:8px'; let lab=(d+1)+' 號門';
      if(opened===d || state==='done') lab += '<br>'+(d===car?'🚗':'🐐'); if(pick===d) { bt.classList.add('pri'); lab += '<br><small>你的選擇</small>'; }
      bt.innerHTML=lab; bt.disabled = state!=='pick' || opened===d; bt.onclick=()=>choose(d); doorsEl.appendChild(bt);} }
  function choose(d){ pick=d; const others=[0,1,2].filter(x=>x!==d);
    if(host.value==='k'){ const goats=others.filter(x=>x!==car); opened=goats[Math.floor(Math.random()*goats.length)]; }
    else opened=others[Math.floor(Math.random()*2)];
    if(opened===car){ state='done'; msg.textContent='不知情的主持人直接打開了汽車所在的門！這一局不在「看到羊」的條件之內。'; act.innerHTML='<button class="pri">再玩一局</button>'; act.firstChild.onclick=newGame; render(); return; }
    state='decide'; msg.textContent=`主持人打開 ${opened+1} 號門，是羊。要換門嗎？`;
    act.innerHTML='<button class="pri sw">換門</button><button class="st">不換</button>';
    act.querySelector('.sw').onclick=()=>finish(true); act.querySelector('.st').onclick=()=>finish(false); render(); }
  function finish(sw){ if(sw) pick=[0,1,2].find(x=>x!==pick&&x!==opened); const win=pick===car; const r=sw?rec.sw:rec.st; r[1]++; if(win)r[0]++;
    state='done'; msg.textContent= win? '你贏得汽車 🚗' : '是羊 🐐'; act.innerHTML='<button class="pri">再玩一局</button>'; act.firstChild.onclick=newGame;
    b.querySelector('.rec').textContent=`換門 ${rec.sw[0]}/${rec.sw[1]}，不換 ${rec.st[0]}/${rec.st[1]}`; render(); }
  host.onchange=newGame;
  b.querySelector('.batch').onclick=()=>{ for(let t=0;t<10000;t++){ const c=Math.floor(Math.random()*3);
      // knowing host, pick door 0
      let o = c===0? (Math.random()<.5?1:2) : (c===1?2:1); stat.k[1]++; if(c!==0) stat.k[0]++; // switching wins iff car not behind 0
      // unknowing
      o = Math.random()<.5?1:2; if(o===c){ stat.ud++; } else { stat.u[1]++; if(c!==0) stat.u[0]++; } }
    upd(); };
  b.querySelector('.rs').onclick=()=>{ stat={k:[0,0],u:[0,0],ud:0}; upd(); };
  function upd(){ b.querySelector('.kn').textContent=stat.k[1]; b.querySelector('.kf').textContent=stat.k[1]?fmt(stat.k[0]/stat.k[1],4):'—'; b.querySelector('.un').textContent=stat.u[1]; b.querySelector('.uf').textContent=stat.u[1]?fmt(stat.u[0]/stat.u[1],4):'—'; b.querySelector('.ud').textContent=stat.ud; }
  newGame();
};

SIMS['bayes'] = function(el){
  const b = simShell(el, 'Bayes 公式：偽陽性');
  b.innerHTML = `
  <div class="kv" style="grid-template-columns:auto auto 1fr;align-items:center">
   <span>盛行率 \\(\\P(D)\\)</span><input type="range" class="pr" min="-4" max="-0.3" step="0.01" value="-3"><b class="prv"></b>
   <span>敏感度 \\(\\P(+\\mid D)\\)</span><input type="range" class="se" min="0.5" max="1" step="0.005" value="0.95"><b class="sev"></b>
   <span>偽陽性率 \\(\\P(+\\mid D^c)\\)</span><input type="range" class="fp" min="0.001" max="0.3" step="0.001" value="0.05"><b class="fpv"></b>
  </div>
  <div class="row">\\(\\P(D\\mid +)=\\) <span class="big post"></span></div>
  <canvas height="130"></canvas>
  <p class="muted cnt"></p>`;
  const cv=b.querySelector('canvas');
  function upd(){ const p=Math.pow(10,+b.querySelector('.pr').value), se=+b.querySelector('.se').value, fp=+b.querySelector('.fp').value;
    b.querySelector('.prv').textContent=(p*100).toPrecision(3)+'%'; b.querySelector('.sev').textContent=se.toFixed(3); b.querySelector('.fpv').textContent=fp.toFixed(3);
    const tp=se*p, fpp=fp*(1-p), post=tp/(tp+fpp); b.querySelector('.post').textContent=fmt(post,4);
    const N=100000; b.querySelector('.cnt').textContent=`設想 ${N.toLocaleString()} 人：患病 ${Math.round(N*p).toLocaleString()} 人，其中陽性約 ${Math.round(N*tp).toLocaleString()} 人；未患病 ${Math.round(N*(1-p)).toLocaleString()} 人，其中陽性約 ${Math.round(N*fpp).toLocaleString()} 人。陽性者中真正患病的比例 ≈ ${(post*100).toFixed(2)}%。`;
    const {g,w,h}=setupCanvas(cv,130); const pad=10, W=w-2*pad;
    // bar: all positives, split true/false
    g.fillStyle=cssv('--muted'); g.font='12px sans-serif'; g.textAlign='left'; g.fillText('所有陽性者的組成：',pad,16);
    g.fillStyle=cssv('--warn'); g.fillRect(pad,24,W*post,34); g.fillStyle=cssv('--line'); g.fillRect(pad+W*post,24,W*(1-post),34);
    g.fillStyle=cssv('--ink'); g.fillText('真陽性 '+(post*100).toFixed(1)+'%',pad+4,46); g.textAlign='right'; g.fillText('偽陽性 '+((1-post)*100).toFixed(1)+'%',w-pad-4,46);
    g.textAlign='left'; g.fillStyle=cssv('--muted'); g.fillText('對照：敏感度 P(+ | D)',pad,84);
    g.fillStyle=cssv('--accent2'); g.fillRect(pad,92,W*se,26); g.fillStyle=cssv('--line'); g.fillRect(pad+W*se,92,W*(1-se),26);
    g.fillStyle='#fff'; g.fillText((se*100).toFixed(1)+'%',pad+4,110);
  }
  b.querySelectorAll('input').forEach(i=>i.oninput=upd); upd(); window.addEventListener('resize',upd);
};

SIMS['borel'] = function(el){
  const b = simShell(el, 'Borel–Cantelli：無窮多次，還是有限多次？');
  b.innerHTML = `
  <div class="row">獨立事件，\\(\\P(A_n)=\\) <select><option value="1">1/n（級數發散）</option><option value="2">1/n²（級數收斂）</option><option value="1.5">1/n^1.5（收斂）</option><option value="0.5">1/√n（發散）</option></select>
  <button class="pri">重新抽樣（n ≤ 100000）</button></div>
  <canvas height="110"></canvas>
  <p class="stat res"></p>
  <p class="muted">每條豎線是一個發生的 \\(A_n\\)，橫軸是 \\(\\log_{10} n\\)。發散時事件在每個數量級都持續出現（第二引理）；收斂時通常只在開頭出現幾次就停了（第一引理）。</p>`;
  const cv=b.querySelector('canvas'), sel=b.querySelector('select');
  function run(){ const a=+sel.value, N=100000; const hits=[]; for(let n=1;n<=N;n++){ if(Math.random()<Math.pow(n,-a)) hits.push(n);} 
    const {g,w,h}=setupCanvas(cv,110); const pad=20, X=n=>pad+Math.log10(n)/5*(w-2*pad);
    g.strokeStyle=cssv('--muted'); g.beginPath(); g.moveTo(pad,80); g.lineTo(w-pad,80); g.stroke(); g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center';
    for(let k=0;k<=5;k++) g.fillText('10^'+k, X(Math.pow(10,k)), 96);
    g.strokeStyle=cssv('--warn'); hits.forEach(n=>{ g.beginPath(); g.moveTo(X(n),20); g.lineTo(X(n),78); g.stroke(); });
    const s=[0,0,0,0,0]; hits.forEach(n=>{ const k=Math.min(4,Math.floor(Math.log10(n))); s[k]++; });
    b.querySelector('.res').textContent=`發生的事件數：${hits.length}；最後一次發生在 n = ${hits.length?hits[hits.length-1]:'—'}。各數量級 [1,10), [10,100), …, [10⁴,10⁵) 內的次數：${s.join('、')}`; }
  b.querySelector('button').onclick=run; sel.onchange=run; run();
};

/* ---------- Unit 4 ---------- */
function drawBars(g,w,h,series,labels,opts={}){ // series: [{vals, color}]
  const pad=28, n=labels.length, max=opts.max||Math.max(1e-9,...series.flatMap(s=>s.vals)); const gw=(w-2*pad)/n, bw=gw*0.8/series.length;
  g.clearRect(0,0,w,h); g.strokeStyle=cssv('--muted'); g.beginPath(); g.moveTo(pad,h-pad); g.lineTo(w-pad,h-pad); g.stroke();
  series.forEach((s,j)=>{ g.fillStyle=s.color; s.vals.forEach((v,i)=>{ const bh=(h-2*pad)*v/max; g.fillRect(pad+i*gw+gw*0.1+j*bw, h-pad-bh, bw-1, bh); }); });
  g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; labels.forEach((L,i)=>{ if(n<=25||i%2===0) g.fillText(L,pad+(i+.5)*gw,h-pad+14); });
  if(opts.legend){ g.textAlign='left'; let x=pad; opts.legend.forEach((L,j)=>{ g.fillStyle=series[j].color; g.fillRect(x,6,10,10); g.fillStyle=cssv('--ink'); g.fillText(L,x+14,15); x+=g.measureText(L).width+34; }); }
}
SIMS['letters'] = function(el){
  const b = simShell(el, 'n 封信隨機裝：裝對幾封？');
  b.innerHTML = `
  <div class="row">信的數目 \\(n=\\) <input type="range" min="2" max="50" value="10"> <b class="nv">10</b>　<button class="pri" data-k="1">裝 1 次</button><button data-k="1000">裝 1000 次</button><button data-k="0">重設</button></div>
  <div class="last" style="font-family:monospace;font-size:13px;margin:6px 0;line-height:1.7"></div>
  <canvas height="170"></canvas>
  <div class="kv stat"><span>次數</span><b class="t">0</b><span>裝對封數的樣本平均</span><span><b class="m">—</b>（理論 \\(\\E[N]=1\\)）</span><span>樣本變異數</span><span><b class="v">—</b>（理論 \\(\\var(N)=1\\)）</span></div>
  <p class="muted">藍：模擬的 \\(N\\) 分布；紅：Poisson(1) 的 \\(e^{-1}/k!\\)。不論 \\(n\\) 多大，平均都在 1 附近。</p>`;
  const cv=b.querySelector('canvas'), sl=b.querySelector('input'); let res=[];
  function perm(n){ const a=[...Array(n).keys()]; for(let i=n-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
  function upd(last){ const n=+sl.value; b.querySelector('.nv').textContent=n; b.querySelector('.t').textContent=res.length;
    if(res.length){ const m=res.reduce((a,c)=>a+c,0)/res.length; const v=res.reduce((a,c)=>a+(c-m)*(c-m),0)/res.length; b.querySelector('.m').textContent=fmt(m,3); b.querySelector('.v').textContent=fmt(v,3);} else { b.querySelector('.m').textContent='—'; b.querySelector('.v').textContent='—'; }
    if(last){ b.querySelector('.last').innerHTML = '最近一次（信 → 信封）：'+last.map((s,i)=> s===i? `<b style="color:var(--warn)">${i+1}→${s+1}</b>` : `${i+1}→${s+1}`).slice(0,20).join('　') + (last.length>20?' …':''); }
    const K=7; const cnt=new Array(K).fill(0); res.forEach(c=>cnt[Math.min(c,K-1)]++); const sim=cnt.map(c=>res.length?c/res.length:0);
    const po=[...Array(K).keys()].map(k=>{ if(k<K-1){ let f=1; for(let i=2;i<=k;i++) f*=i; return Math.exp(-1)/f;} let s=0,f=1; for(let i=0;i<K-1;i++){ if(i>1) f*=i; s+=Math.exp(-1)/(i<2?1:f);} return 1-s; });
    const {g,w,h}=setupCanvas(cv,170); drawBars(g,w,h,[{vals:sim,color:cssv('--accent2')},{vals:po,color:cssv('--warn')}],['0','1','2','3','4','5','≥6'],{max:0.45,legend:['模擬','Poisson(1)']}); }
  b.querySelectorAll('button').forEach(bt=>bt.onclick=()=>{ const k=+bt.dataset.k; let last=null; if(!k) res=[]; else for(let t=0;t<k;t++){ last=perm(+sl.value); res.push(last.filter((s,i)=>s===i).length);} upd(last); });
  sl.oninput=()=>{ res=[]; upd(); }; upd(); window.addEventListener('resize',()=>upd());
};
SIMS['poisson'] = function(el){
  const b = simShell(el, 'Poisson 近似：Bin(n, λ/n) → Poisson(λ)');
  b.innerHTML = `
  <div class="row">\\(\\lambda=\\) <input type="range" class="la" min="0.5" max="8" step="0.5" value="2"> <b class="lv">2</b>　\\(n=\\) <input type="range" class="n" min="1" max="200" value="10"> <b class="nv">10</b></div>
  <canvas height="180"></canvas>
  <p class="stat">總變差距離 \\(\\tfrac12\\sum_k|p_{\\mathrm{Bin}}(k)-p_{\\mathrm{Poi}}(k)|=\\) <b class="tv"></b></p>`;
  const cv=b.querySelector('canvas');
  function upd(){ const la=+b.querySelector('.la').value, n=+b.querySelector('.n').value; b.querySelector('.lv').textContent=la; b.querySelector('.nv').textContent=n;
    const p=Math.min(1,la/n); const K=Math.max(8,Math.ceil(la+4*Math.sqrt(la))+1);
    const bin=[], poi=[]; let lp=Math.log(1-p)*n; for(let k=0;k<K;k++){ const lb = k>n? -Infinity : (lgamma(n+1)-lgamma(k+1)-lgamma(n-k+1)+k*Math.log(p)+(n-k)*Math.log(1-p)); bin.push(p===1? (k===n?1:0) : Math.exp(lb)); poi.push(Math.exp(-la+k*Math.log(la)-lgamma(k+1))); }
    let tv=0; for(let k=0;k<K;k++) tv+=Math.abs(bin[k]-poi[k]); b.querySelector('.tv').textContent=fmt(tv/2,4);
    const {g,w,h}=setupCanvas(cv,180); drawBars(g,w,h,[{vals:bin,color:cssv('--accent2')},{vals:poi,color:cssv('--warn')}],[...Array(K).keys()].map(String),{legend:['Bin(n, λ/n)','Poisson(λ)']}); }
  b.querySelectorAll('input').forEach(i=>i.oninput=upd); upd(); window.addEventListener('resize',upd);
};
function lgamma(x){ // Lanczos for x>0
  if(x<0.5) return Math.log(Math.PI/Math.sin(Math.PI*x)) - lgamma(1-x);
  const c=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  x-=1; let a=c[0]; const t=x+7.5; for(let i=1;i<9;i++) a+=c[i]/(x+i); return 0.5*Math.log(2*Math.PI)+(x+0.5)*Math.log(t)-t+Math.log(a);
}

/* ---------- Unit 5 ---------- */
function erf(x){ const s=Math.sign(x); x=Math.abs(x); const t=1/(1+0.3275911*x); const y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-x*x); return s*y; }
function Phi(z){ return 0.5*(1+erf(z/Math.SQRT2)); }
function phi(z){ return Math.exp(-z*z/2)/Math.sqrt(2*Math.PI); }
function plotFn(g,w,h,xr,yr,fns,opt={}){ const pad=30; const X=x=>pad+(x-xr[0])/(xr[1]-xr[0])*(w-2*pad), Y=y=>h-pad-(y-yr[0])/(yr[1]-yr[0])*(h-2*pad);
  g.strokeStyle=cssv('--line'); g.beginPath(); g.moveTo(pad,Y(0)); g.lineTo(w-pad,Y(0)); g.moveTo(X(Math.max(xr[0],0)),pad); g.lineTo(X(Math.max(xr[0],0)),h-pad); g.stroke();
  g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; (opt.xt||[]).forEach(t=>g.fillText(t,X(t),h-pad+14)); g.textAlign='right'; (opt.yt||[]).forEach(t=>g.fillText(t,X(Math.max(xr[0],0))-4,Y(t)+4));
  return {X,Y}; }
SIMS['cdf3'] = function(el){
  const b = simShell(el, '例 5.2 的三個 CDF');
  b.innerHTML = `<canvas height="170"></canvas><p class="muted">左：離散（兩枚硬幣正面數）；中：連續型（Unif[0,1]）；右：混合型 \\(\\max(U,\\tfrac12)\\)。實心點表示跳躍點取上面的值（右連續）。</p>`;
  const cv=b.querySelector('canvas');
  function draw(){ const {g,w,h}=setupCanvas(cv,170); const W=w/3;
    const panels=[ {xr:[-0.5,2.6], segs:[[-0.5,0,0],[0,1,.25],[1,2,.75],[2,2.6,1]], jumps:[[0,0,.25],[1,.25,.75],[2,.75,1]], xt:[0,1,2]},
      {xr:[-0.3,1.3], fn:x=>x<0?0:x>1?1:x, xt:[0,1]}, {xr:[-0.3,1.3], segs:[[-0.3,.5,0]], fn2:[.5,1], after:[1,1.3], jumps:[[.5,0,.5]], xt:[0.5,1]} ];
    panels.forEach((p,i)=>{ g.save(); g.translate(i*W,0); const r=plotFn(g,W,h,p.xr,[0,1.05],[],{xt:p.xt,yt:i===0?[1]:[]}); g.strokeStyle=cssv('--accent2'); g.lineWidth=2;
      (p.segs||[]).forEach(s=>{ g.beginPath(); g.moveTo(r.X(s[0]),r.Y(s[2])); g.lineTo(r.X(s[1]),r.Y(s[2])); g.stroke(); });
      if(p.fn){ g.beginPath(); for(let k=0;k<=100;k++){ const x=p.xr[0]+(p.xr[1]-p.xr[0])*k/100; k?g.lineTo(r.X(x),r.Y(p.fn(x))):g.moveTo(r.X(x),r.Y(p.fn(x))); } g.stroke(); }
      if(p.fn2){ g.beginPath(); g.moveTo(r.X(.5),r.Y(.5)); g.lineTo(r.X(1),r.Y(1)); g.lineTo(r.X(1.3),r.Y(1)); g.stroke(); }
      (p.jumps||[]).forEach(j=>{ g.fillStyle=cssv('--accent2'); g.beginPath(); g.arc(r.X(j[0]),r.Y(j[2]),4,0,7); g.fill(); g.fillStyle=cssv('--panel'); g.strokeStyle=cssv('--accent2'); g.lineWidth=1.5; g.beginPath(); g.arc(r.X(j[0]),r.Y(j[1]),4,0,7); g.fill(); g.stroke(); });
      g.restore(); g.lineWidth=1; }); }
  draw(); window.addEventListener('resize',draw);
};
SIMS['invtrans'] = function(el){
  const b = simShell(el, '逆變換：用均勻亂數產生任意分布');
  b.innerHTML = `<div class="row">目標分布：<select><option value="exp">Exp(1)：G(u) = −ln(1−u)</option><option value="cauchy">Cauchy：G(u) = tan(π(u−½))</option><option value="bern">Bernoulli(0.3)：G(u) = 1{u > 0.7}</option><option value="norm">N(0,1)：G = Φ⁻¹（數值反解）</option></select>
  <button class="pri" data-k="1000">抽 1000 個</button><button data-k="20000">抽 20000 個</button><button data-k="0">重設</button></div>
  <canvas height="190"></canvas><p class="muted">直方圖是 \\(G(U)\\) 的樣本，紅線是目標密度（Bernoulli 則比較長條高度與 0.7 / 0.3）。</p>`;
  const cv=b.querySelector('canvas'), sel=b.querySelector('select'); let xs=[];
  const Ginv={ exp:u=>-Math.log(1-u), cauchy:u=>Math.tan(Math.PI*(u-.5)), bern:u=>u>0.7?1:0, norm:u=>{ let lo=-8,hi=8; for(let i=0;i<50;i++){ const m=(lo+hi)/2; Phi(m)<u?lo=m:hi=m;} return (lo+hi)/2; } };
  const cfg={ exp:{r:[0,5],f:x=>Math.exp(-x)}, cauchy:{r:[-6,6],f:x=>1/(Math.PI*(1+x*x))}, norm:{r:[-4,4],f:phi} };
  function draw(){ const {g,w,h}=setupCanvas(cv,190); const t=sel.value;
    if(t==='bern'){ const p1 = xs.length? xs.filter(x=>x===1).length/xs.length : 0; drawBars(g,w,h,[{vals:[xs.length?1-p1:0,p1],color:cssv('--accent2')},{vals:[0.7,0.3],color:cssv('--warn')}],['0','1'],{max:1,legend:['樣本比例','理論']}); return; }
    const c=cfg[t], nb=40, bw=(c.r[1]-c.r[0])/nb, cnt=new Array(nb).fill(0); xs.forEach(x=>{ const i=Math.floor((x-c.r[0])/bw); if(i>=0&&i<nb) cnt[i]++; });
    const dens=cnt.map(k=>xs.length? k/(xs.length*bw):0); const mx=Math.max(...dens, c.f(t==='exp'?0:0))*1.1;
    drawHist(g,w,h,dens,{max:mx, curve:u=>c.f(c.r[0]+u*(c.r[1]-c.r[0]))});
    g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; const pad=26; [c.r[0],(c.r[0]+c.r[1])/2,c.r[1]].forEach(v=>g.fillText(v, pad+(v-c.r[0])/(c.r[1]-c.r[0])*(w-2*pad), h-pad+14)); }
  b.querySelectorAll('button').forEach(bt=>bt.onclick=()=>{ const k=+bt.dataset.k; if(!k) xs=[]; else for(let i=0;i<k;i++) xs.push(Ginv[sel.value](Math.random())); draw(); });
  sel.onchange=()=>{ xs=[]; draw(); }; draw(); window.addEventListener('resize',draw);
};
SIMS['normal'] = function(el){
  const b = simShell(el, '標準常態：Φ(z) 是左側面積');
  b.innerHTML = `<div class="row">\\(z=\\) <input type="range" min="-3.5" max="3.5" step="0.01" value="1.96"> <b class="zv"></b>　模式：<select><option value="left">左尾 Φ(z)</option><option value="two">對稱區間 P(|Z| ≤ z)</option></select></div>
  <canvas height="180"></canvas><p class="stat">面積 = <b class="big ar"></b></p>`;
  const cv=b.querySelector('canvas'), sl=b.querySelector('input'), sel=b.querySelector('select');
  function draw(){ const z=+sl.value, m=sel.value; b.querySelector('.zv').textContent=z.toFixed(2);
    const {g,w,h}=setupCanvas(cv,180); const r=plotFn(g,w,h,[-4,4],[0,0.45],[],{xt:[-3,-2,-1,0,1,2,3]});
    const lo = m==='left'? -4 : -Math.abs(z), hi = m==='left'? z : Math.abs(z);
    g.fillStyle='rgba(47,127,208,.35)'; g.beginPath(); g.moveTo(r.X(lo),r.Y(0)); for(let k=0;k<=200;k++){ const x=lo+(hi-lo)*k/200; g.lineTo(r.X(x),r.Y(phi(x))); } g.lineTo(r.X(hi),r.Y(0)); g.fill();
    g.strokeStyle=cssv('--warn'); g.lineWidth=2; g.beginPath(); for(let k=0;k<=200;k++){ const x=-4+8*k/200; k?g.lineTo(r.X(x),r.Y(phi(x))):g.moveTo(r.X(x),r.Y(phi(x))); } g.stroke(); g.lineWidth=1;
    b.querySelector('.ar').textContent = fmt(m==='left'? Phi(z) : 2*Phi(Math.abs(z))-1, 4); }
  sl.oninput=draw; sel.onchange=draw; draw(); window.addEventListener('resize',draw);
};
SIMS['stick'] = function(el){
  const b = simShell(el, '折木棍：兩種「隨機折成三段」');
  b.innerHTML = `<div class="row">讀法：<select><option value="1">(i) 兩個獨立均勻的折點</option><option value="2">(ii) 先折一次，再折較長段</option></select>
  <button class="pri" data-k="1">折 1 次</button><button data-k="500">折 500 次</button><button data-k="20000">折 20000 次</button><button data-k="0">重設</button></div>
  <canvas class="st" height="46"></canvas>
  <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center"><canvas class="sc" style="max-width:260px" height="260"></canvas>
  <div class="kv stat" style="flex:1;min-width:200px"><span>次數</span><b class="n">0</b><span>能圍成三角形的比例</span><b class="big f">—</b><span>理論值</span><b class="th"></b></div></div>
  <p class="muted">上：最近一次的三段（綠色＝能圍成三角形）。下：讀法 (i) 畫出折點 \\((X,Y)\\)，讀法 (ii) 畫出 \\((L,V)\\)；綠點是成功的情形，灰色是理論上的成功區域。</p>`;
  const sel=b.querySelector('select'), cs=b.querySelector('.st'), cc=b.querySelector('.sc'); let pts=[], last=null;
  function one(m){ if(m==='1'){ const x=Math.random(), y=Math.random(); const a=Math.min(x,y), c=Math.max(x,y); const s=[a,c-a,1-c]; return {p:[x,y], s, ok:Math.max(...s)<.5}; }
    const u=Math.random(), v=Math.random(); const L=Math.max(u,1-u); const s=u>=.5? [v*L,(1-v)*L,1-L] : [1-L,v*L,(1-v)*L]; return {p:[L,v], s, ok:Math.max(...s)<.5}; }
  function draw(){ const m=sel.value; b.querySelector('.th').textContent = m==='1'? '1/4 = 0.2500' : '2 ln 2 − 1 ≈ 0.3863';
    let {g,w,h}=setupCanvas(cs,46); if(last){ let x=10; const W=w-20; const cols=last.ok? [cssv('--def'),cssv('--def'),cssv('--def')] : [cssv('--accent2'),cssv('--model'),cssv('--method')]; last.s.forEach((len,i)=>{ g.fillStyle=cols[i]; g.globalAlpha=[1,.7,.45][i]; g.fillRect(x,12,W*len-3,20); g.globalAlpha=1; g.fillStyle=cssv('--ink'); g.font='11px sans-serif'; g.fillText(len.toFixed(3), x+4, 26); x+=W*len; }); }
    const S=Math.min(260, cc.clientWidth||260); cc.style.width=S+'px'; ({g,w,h}=setupCanvas(cc,S)); const pad=24, D=S-2*pad;
    const X = m==='1'? (x=>pad+x*D) : (x=>pad+(x-.5)*2*D), Y=y=>S-pad-y*D;
    g.fillStyle='rgba(120,120,120,.18)'; g.beginPath();
    if(m==='1'){ g.moveTo(X(0),Y(.5)); g.lineTo(X(.5),Y(.5)); g.lineTo(X(.5),Y(1)); g.closePath(); g.moveTo(X(.5),Y(0)); g.lineTo(X(.5),Y(.5)); g.lineTo(X(1),Y(.5)); g.closePath(); g.fill(); }
    else { for(let k=0;k<=100;k++){ const L=.5+.5*k/100; const yv=1/(2*L); k?g.lineTo(X(L),Y(yv)):g.moveTo(X(L),Y(yv)); } for(let k=100;k>=0;k--){ const L=.5+.5*k/100; g.lineTo(X(L),Y(1-1/(2*L))); } g.closePath(); g.fill(); }
    g.strokeStyle=cssv('--muted'); g.strokeRect(pad,pad,D,D); g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; g.fillText(m==='1'?'X':'L ∈ [½,1]', S/2, S-6); g.save(); g.translate(10,S/2); g.rotate(-Math.PI/2); g.fillText(m==='1'?'Y':'V',0,0); g.restore();
    const show=pts.slice(-3000); show.forEach(q=>{ g.fillStyle = q.ok? cssv('--def') : cssv('--accent2'); g.globalAlpha=show.length>800?.35:.8; g.fillRect(X(q.p[0])-1.5,Y(q.p[1])-1.5,3,3); }); g.globalAlpha=1;
    b.querySelector('.n').textContent=pts.length; b.querySelector('.f').textContent = pts.length? fmt(pts.filter(q=>q.ok).length/pts.length,4):'—'; }
  b.querySelectorAll('button').forEach(bt=>bt.onclick=()=>{ const k=+bt.dataset.k; if(!k){pts=[];last=null;} else for(let i=0;i<k;i++){ last=one(sel.value); pts.push(last);} draw(); });
  sel.onchange=()=>{pts=[];last=null;draw();}; draw(); window.addEventListener('resize',draw);
};

/* ---------- Unit 6 ---------- */
SIMS['regress'] = function(el){
  const b = simShell(el, '回歸平均：二元常態的期中考與期末考');
  b.innerHTML = `<div class="row">相關係數 \\(\\rho=\\) <input type="range" class="r" min="-0.95" max="0.95" step="0.05" value="0.6"> <b class="rv"></b>
  　挑出期中考 \\(Y>\\) <input type="range" class="c" min="0" max="2.5" step="0.1" value="1.5"> <b class="cv"></b> 的學生　<button class="pri">重新抽 2000 人</button></div>
  <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center"><canvas style="max-width:340px" height="340"></canvas>
  <div class="kv stat" style="flex:1;min-width:220px"><span>被挑出的人數</span><b class="n"></b><span>他們期中考的平均</span><b class="my"></b><span>他們期末考的平均</span><b class="big mx"></b><span>理論 \\(\\rho\\times\\)(期中平均)</span><b class="th"></b><span>其中期末「相對退步」的比例</span><b class="dn"></b></div></div>
  <p class="muted">橫軸：期中考 \\(Y\\)；縱軸：期末考 \\(X\\)（都已標準化）。橘線 \\(x=y\\)，紅線是最佳預測 \\(x=\\rho y\\)。被挑出的學生（藍）期末平均落在紅線上，比橘線更靠近 0：不需要任何心理解釋。</p>`;
  const cv=b.querySelector('canvas'), sr=b.querySelector('.r'), sc=b.querySelector('.c'); let Z=[];
  function gen(){ Z=[]; for(let i=0;i<2000;i++) Z.push([randn(),randn()]); }
  function draw(){ const r=+sr.value, c=+sc.value; b.querySelector('.rv').textContent=r.toFixed(2); b.querySelector('.cv').textContent=c.toFixed(1);
    const pts=Z.map(([u,v])=>{ const y=u, x=r*u+Math.sqrt(1-r*r)*v; return [y,x]; });
    const S=Math.min(340,cv.clientWidth||340); cv.style.width=S+'px'; const {g,w,h}=setupCanvas(cv,S); const L=3.3, X=x=>S/2+x/L*(S/2-8), Y=y=>S/2-y/L*(S/2-8);
    g.strokeStyle=cssv('--line'); g.beginPath(); g.moveTo(X(-L),Y(0)); g.lineTo(X(L),Y(0)); g.moveTo(X(0),Y(-L)); g.lineTo(X(0),Y(L)); g.stroke();
    g.fillStyle='rgba(217,130,43,.10)'; g.fillRect(X(c),Y(L),X(L)-X(c),Y(-L)-Y(L));
    let sel=[]; pts.forEach(([y,x])=>{ const s=y>c; if(s) sel.push([y,x]); g.fillStyle= s? cssv('--accent2') : cssv('--muted'); g.globalAlpha=s?.85:.25; g.fillRect(X(y)-1.5,Y(x)-1.5,3,3); }); g.globalAlpha=1;
    g.strokeStyle=cssv('--model'); g.lineWidth=1.5; g.beginPath(); g.moveTo(X(-L),Y(-L)); g.lineTo(X(L),Y(L)); g.stroke();
    g.strokeStyle=cssv('--warn'); g.lineWidth=2; g.beginPath(); g.moveTo(X(-L),Y(-L*r)); g.lineTo(X(L),Y(L*r)); g.stroke(); g.lineWidth=1;
    const n=sel.length, my=n?sel.reduce((a,p)=>a+p[0],0)/n:NaN, mx=n?sel.reduce((a,p)=>a+p[1],0)/n:NaN;
    if(n){ g.fillStyle=cssv('--warn'); g.beginPath(); g.arc(X(my),Y(mx),6,0,7); g.fill(); }
    b.querySelector('.n').textContent=n; b.querySelector('.my').textContent=fmt(my,3); b.querySelector('.mx').textContent=fmt(mx,3); b.querySelector('.th').textContent=fmt(r*my,3); b.querySelector('.dn').textContent=n?fmt(sel.filter(p=>p[1]<p[0]).length/n,3):'—'; }
  b.querySelector('button').onclick=()=>{gen();draw();}; sr.oninput=draw; sc.oninput=draw; gen(); draw(); window.addEventListener('resize',draw);
};
SIMS['conv'] = function(el){
  const b = simShell(el, '獨立和：卷積的形狀');
  b.innerHTML = `<div class="row">分布：<select><option value="u">Unif[0,1]</option><option value="e">Exp(1)</option><option value="b">Bernoulli(½)</option></select>　項數 \\(n=\\) <input type="range" min="1" max="30" value="2"> <b class="nv">2</b>　<button class="pri">重新模擬</button></div>
  <canvas height="190"></canvas><p class="muted">直方圖：\\(X_1+\\dots+X_n\\) 的 20000 個樣本；紅線：同平均、同變異數的常態密度。\\(n=2\\) 的均勻和是三角形（例 6.8）；\\(n\\) 增大時越來越像常態——這是單元 7 中央極限定理的預告。</p>`;
  const cv=b.querySelector('canvas'), sel=b.querySelector('select'), sl=b.querySelector('input');
  function draw(){ const n=+sl.value, t=sel.value; b.querySelector('.nv').textContent=n;
    const draw1 = t==='u'? ()=>Math.random() : t==='e'? ()=>-Math.log(1-Math.random()) : ()=>Math.random()<.5?1:0;
    const mu=n*(t==='u'?.5:t==='e'?1:.5), sd=Math.sqrt(n*(t==='u'?1/12:t==='e'?1:.25));
    const lo=Math.max(t==='e'||t==='u'||t==='b'?0:-Infinity, mu-4*sd), hi=mu+4*sd; const N=20000;
    const {g,w,h}=setupCanvas(cv,190);
    if(t==='b'){ const cnt=new Array(n+1).fill(0); for(let i=0;i<N;i++){ let s=0; for(let j=0;j<n;j++) s+=draw1(); cnt[s]++; } const k0=Math.max(0,Math.floor(lo)), k1=Math.min(n,Math.ceil(hi)); const vals=[],labs=[],nm=[]; for(let k=k0;k<=k1;k++){ vals.push(cnt[k]/N); labs.push(String(k)); nm.push(phi((k-mu)/sd)/sd); } drawBars(g,w,h,[{vals,color:cssv('--accent2')},{vals:nm,color:cssv('--warn')}],labs,{legend:['模擬','常態近似']}); return; }
    const nb=50, bw=(hi-lo)/nb, cnt=new Array(nb).fill(0); for(let i=0;i<N;i++){ let s=0; for(let j=0;j<n;j++) s+=draw1(); const k=Math.floor((s-lo)/bw); if(k>=0&&k<nb) cnt[k]++; }
    const dens=cnt.map(c=>c/(N*bw)); const mx=Math.max(...dens, phi(0)/sd)*1.1; drawHist(g,w,h,dens,{max:mx,curve:u=>phi((lo+u*(hi-lo)-mu)/sd)/sd});
    g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; [lo,mu,hi].forEach(v=>g.fillText(v.toFixed(1),26+(v-lo)/(hi-lo)*(w-52),h-12)); }
  b.querySelector('button').onclick=draw; sel.onchange=draw; sl.oninput=draw; draw(); window.addEventListener('resize',draw);
};

/* ---------- Unit 7 ---------- */
SIMS['poll'] = function(el){
  const b = simShell(el, '民調：重複做很多次調查');
  b.innerHTML = `<div class="row">真實支持率 \\(p=\\) <input type="range" class="p" min="0.05" max="0.95" step="0.01" value="0.52"> <b class="pv"></b>　樣本數 \\(n=\\) <select class="n"><option>100</option><option>400</option><option selected>1000</option><option>4000</option></select>
  <button class="pri">做 500 次民調</button></div>
  <canvas height="200"></canvas>
  <div class="kv stat"><span>誤差界 \\(1.96/(2\\sqrt n)\\)</span><b class="m"></b><span>估計值落在 \\(p\\) ± 界 內的比例</span><b class="big f">—</b><span>Chebyshev 對「落在界外」的保證</span><b class="ch"></b></div>
  <p class="muted">每一點是一次民調的估計值 \\(M_n\\)。灰帶是 \\(p\\pm\\) 誤差界。約 95% 的民調落在帶內（中央極限定理）；母體多大完全沒出現在計算裡。</p>`;
  const cv=b.querySelector('canvas'); let res=[];
  function run(){ const p=+b.querySelector('.p').value, n=+b.querySelector('.n').value; res=[]; for(let t=0;t<500;t++){ let s=0; for(let i=0;i<n;i++) if(Math.random()<p) s++; res.push(s/n);} draw(); }
  function draw(){ const p=+b.querySelector('.p').value, n=+b.querySelector('.n').value; const m=1.96/(2*Math.sqrt(n)); b.querySelector('.pv').textContent=p.toFixed(2); b.querySelector('.m').textContent='±'+(m*100).toFixed(2)+' 個百分點';
    b.querySelector('.ch').textContent='≤ '+fmt(Math.min(1,0.25/(n*m*m)),3);
    const {g,w,h}=setupCanvas(cv,200); const pad=30, lo=Math.max(0,p-0.2), hi=Math.min(1,p+0.2); const Y=v=>h-pad-(v-lo)/(hi-lo)*(h-2*pad), X=i=>pad+i/500*(w-2*pad);
    g.fillStyle='rgba(120,120,120,.18)'; g.fillRect(pad,Y(p+m),w-2*pad,Y(p-m)-Y(p+m)); g.strokeStyle=cssv('--warn'); g.beginPath(); g.moveTo(pad,Y(p)); g.lineTo(w-pad,Y(p)); g.stroke();
    g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='right'; [lo,p,hi].forEach(v=>g.fillText(v.toFixed(2),pad-4,Y(v)+4));
    let inside=0; res.forEach((v,i)=>{ const ok=Math.abs(v-p)<=m; if(ok) inside++; g.fillStyle= ok? cssv('--accent2') : cssv('--warn'); g.beginPath(); g.arc(X(i),Y(Math.max(lo,Math.min(hi,v))),2.2,0,7); g.fill(); });
    b.querySelector('.f').textContent = res.length? fmt(inside/res.length,3) : '—'; }
  b.querySelector('button').onclick=run; b.querySelector('.p').oninput=()=>{res=[];draw();}; b.querySelector('.n').onchange=()=>{res=[];draw();}; draw(); window.addEventListener('resize',draw);
};
SIMS['lln'] = function(el){
  const b = simShell(el, '大數法則：樣本平均的路徑');
  b.innerHTML = `<div class="row">分布：<select><option value="c">公正硬幣（μ = 0.5）</option><option value="d">骰子點數（μ = 3.5）</option><option value="e">Exp(1)（μ = 1）</option><option value="cy">標準 Cauchy（沒有期望值）</option></select>　<button class="pri">畫 8 條新路徑</button></div>
  <canvas height="220"></canvas><p class="muted">橫軸 \\(n\\)（對數尺度，到 10000），縱軸 \\(M_n\\)。紅虛線是 \\(\\mu\\)。每一條路徑都收斂（強大數法則）；Cauchy 的路徑則一直跳動，因為 \\(\\E|X_1|=\\infty\\)。</p>`;
  const cv=b.querySelector('canvas'), sel=b.querySelector('select');
  function draw(){ const t=sel.value; const gen={c:()=>Math.random()<.5?1:0, d:()=>1+Math.floor(6*Math.random()), e:()=>-Math.log(1-Math.random()), cy:()=>Math.tan(Math.PI*(Math.random()-.5))}[t]; const mu={c:.5,d:3.5,e:1,cy:0}[t]; const span={c:.5,d:2.5,e:1,cy:4}[t];
    const N=10000; const {g,w,h}=setupCanvas(cv,220); const pad=30; const X=n=>pad+Math.log10(n)/4*(w-2*pad), Y=v=>h/2-(v-mu)/span*(h/2-12);
    g.strokeStyle=cssv('--line'); g.strokeRect(pad,8,w-2*pad,h-30); g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; [1,10,100,1000,10000].forEach(n=>g.fillText(n,X(n),h-8));
    g.setLineDash([5,4]); g.strokeStyle=cssv('--warn'); g.beginPath(); g.moveTo(pad,Y(mu)); g.lineTo(w-pad,Y(mu)); g.stroke(); g.setLineDash([]);
    const cols=['#2f7fd0','#2e8b57','#d9822b','#7b4fb3','#c0392b','#3a86c8','#8a6d3b','#555'];
    for(let k=0;k<8;k++){ let s=0; g.strokeStyle=cols[k]; g.globalAlpha=.8; g.beginPath(); for(let n=1;n<=N;n++){ s+=gen(); if(n<50||n%10===0){ const yy=Math.max(10,Math.min(h-24,Y(s/n))); n===1?g.moveTo(X(n),yy):g.lineTo(X(n),yy);} } g.stroke(); } g.globalAlpha=1; }
  b.querySelector('button').onclick=draw; sel.onchange=draw; draw(); window.addEventListener('resize',draw);
};
SIMS['clt'] = function(el){
  const b = simShell(el, '中央極限定理：標準化的和');
  b.innerHTML = `<div class="row">分布：<select><option value="b">Bernoulli(½)</option><option value="s">Bernoulli(0.1)（偏斜）</option><option value="e">Exp(1)（偏斜）</option><option value="u">Unif[0,1]</option></select>　\\(n=\\) <input type="range" min="1" max="200" value="20"> <b class="nv">20</b>　<button class="pri">重新模擬</button></div>
  <canvas height="200"></canvas><p class="stat">\\(\\sup_z|\\hat F_{Z_n}(z)-\\Phi(z)|\\approx\\) <b class="ks"></b></p>
  <p class="muted">直方圖：\\(Z_n=(S_n-n\\mu)/(\\sigma\\sqrt n)\\) 的 20000 個樣本；紅線：\\(N(0,1)\\) 密度。偏斜的分布需要更大的 \\(n\\)（Berry–Esseen）。</p>`;
  const cv=b.querySelector('canvas'), sel=b.querySelector('select'), sl=b.querySelector('input');
  function draw(){ const n=+sl.value, t=sel.value; b.querySelector('.nv').textContent=n;
    const P={b:[()=>Math.random()<.5?1:0,.5,.5], s:[()=>Math.random()<.1?1:0,.1,.3], e:[()=>-Math.log(1-Math.random()),1,1], u:[()=>Math.random(),.5,Math.sqrt(1/12)]}[t];
    const N=20000, zs=new Float64Array(N); for(let i=0;i<N;i++){ let s=0; for(let j=0;j<n;j++) s+=P[0](); zs[i]=(s-n*P[1])/(P[2]*Math.sqrt(n)); }
    const lo=-4,hi=4,nb=64,bw=(hi-lo)/nb,cnt=new Array(nb).fill(0); zs.forEach(z=>{ const k=Math.floor((z-lo)/bw); if(k>=0&&k<nb) cnt[k]++; });
    const dens=cnt.map(c=>c/(N*bw)); const {g,w,h}=setupCanvas(cv,200); drawHist(g,w,h,dens,{max:Math.max(.5,...dens)*1.05,curve:u=>phi(lo+u*(hi-lo))});
    g.fillStyle=cssv('--muted'); g.font='11px sans-serif'; g.textAlign='center'; [-3,-2,-1,0,1,2,3].forEach(v=>g.fillText(v,26+(v-lo)/(hi-lo)*(w-52),h-12));
    const sorted=Array.from(zs).sort((a,b)=>a-b); let ks=0; for(let i=0;i<N;i+=Math.max(1,Math.floor(N/2000))){ ks=Math.max(ks,Math.abs((i+1)/N-Phi(sorted[i])), Math.abs(i/N-Phi(sorted[i]))); } b.querySelector('.ks').textContent=fmt(ks,3); }
  b.querySelector('button').onclick=draw; sel.onchange=draw; sl.onchange=draw; sl.oninput=()=>b.querySelector('.nv').textContent=sl.value; draw(); window.addEventListener('resize',draw);
};
