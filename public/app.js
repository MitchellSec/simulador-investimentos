{
/* ---------- estado ---------- */
const $=i=>document.getElementById(i), KEY='juros-v1', IDS=['ini','ap','tx','txu','pz','pzu','rj','inf','meta','ir','nome'];
const NOVO={modo:'total',ini:'0,00',ap:'300,00',tx:'10',txu:'a',pz:'10',pzu:'a',rj:'',inf:'',meta:'50.000,00',ir:'0',hist:'0',nome:'Cenário A',anos:{}};
const zero=()=>({cen:[structuredClone(NOVO)],cur:0,view:'a',b:{sel:'MXRF11',bini:'1.000,00',bapo:'300,00',banos:'10',bval:'',bq:'100,00',bre:true,meus:[],pr:{},cart:{},cd:null,loc:{},cmp:['MXRF11','GARE11','KNCR11']}});
let S=zero(), C=S.cen[0], R=null, T=[], TEM={vale:0,fii:0,jur:0,ok:false}; // TEM: resumo da carteira, atualizado por carteira()
const brl=v=>(Math.abs(v)<.005?0:v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const num=v=>v.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=v=>v.toLocaleString('pt-BR',{maximumFractionDigits:3})+'%';
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const short=v=>v>=1e9?(v/1e9).toLocaleString('pt-BR',{maximumFractionDigits:1})+' bi':v>=1e6?(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi':v>=1e3?(v/1e3).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil':v.toLocaleString('pt-BR',{maximumFractionDigits:0});
// aceita 1.500,50 / 1500.50 / 1.500; em taxas o ponto é sempre decimal
function ler(s,taxa){
  s=String(s||'').replace(/[R$%\s]/g,''); if(!s) return null;
  if(s.includes(',')) s=s.replace(/\./g,'').replace(',','.');
  else if(!taxa && !/^\d+\.\d{1,2}$/.test(s)) s=s.replace(/\./g,'');
  return /^\d*\.?\d+$|^\d+\.$/.test(s) ? +s : NaN;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}}
const nomeDe=k=>(S.cen[k].nome||'').trim()||'Cenário '+'AB'[k];

/* ---------- um cenário -> resultado ou erro ---------- */
function avaliar(c){
  const bad={}, n=(id,max,taxa,obr)=>{const v=ler(c[id],taxa);
    if(v==null){if(obr)bad[id]=1;return 0} if(isNaN(v)||v>max){bad[id]=1;return 0} return v};
  const M=c.modo, ja=c.hist==='1'?TEM.vale:0, ini=n('ini',1e9)+ja, tx=n('tx',c.txu==='a'?200:20,1,1), rj=n('rj',100,1), inf=n('inf',100,1);
  const meta=M==='total'?0:n('meta',1e12,0,1); if(M!=='total'&&!meta) bad.meta=1;
  let ap=M==='aporte'?0:n('ap',1e8), meses=MAX;
  if(M!=='prazo'){const pz=n('pz',c.pzu==='a'?60:MAX,1,1); meses=Math.round(c.pzu==='a'?pz*12:pz); if(meses<1)bad.pz=1}
  let anos=bad.pz?0:Math.ceil(meses/12); const lim=anos, por={}; let badY=0;
  for(const a in c.anos) if(+a<anos){const v=ler(c.anos[a]); if(v==null)continue; if(isNaN(v)||v>1e8)badY=+a+1; else por[a]=v}
  let erro=bad.pz?'Informe um prazo de até 60 anos (720 meses).':bad.tx?`Informe a taxa, até ${c.txu==='a'?'200% ao ano':'20% ao mês'}.`:bad.meta?'Informe quanto você quer juntar.':Object.keys(bad).length?'Confira o campo marcado: use só números, como 1.500,00.':badY?`Confira o reajuste do ano ${badY}: use só números, como 800,00.`:'';
  if(erro) return {erro,bad,lim};
  const i=c.txu==='a'?Math.pow(1+tx/100,1/12)-1:tx/100, ir=c.ir==='1';
  const roda=(p,m,imp=ir)=>simular({inicial:ini,taxaMes:i,meses:m,inflacao:inf/100,ir:imp,aportes:aportesPorAno(p,por,rj/100,Math.ceil(m/12))});
  const fim=p=>{const u=roda(p,meses,false).at(-1);return u.saldo-(ir?imposto(ini,aportesPorAno(p,por,rj/100,anos),i,meses):0)};
  let sobra=false, L;
  if(M==='aporte'){ // o valor final cresce em linha reta com o aporte, então dois pontos bastam
    const f0=fim(0), f1=fim(1); ap=Math.ceil((meta-f0)/(f1-f0)*100-1e-6)/100; if(ap<=0){ap=0;sobra=true}
  }
  if(M==='prazo'){
    if(ini>=meta) return {erro:ja?'O que você já tem alcança essa meta.':'O valor inicial já alcança essa meta.',bad:{meta:1},lim};
    const k=(L=roda(ap,MAX)).findIndex(x=>x.liq>=meta-.005);
    if(k<0) return {erro:'Com esses valores, a meta não chega em 60 anos. Aumente o aporte ou a taxa.',bad:{meta:1},lim};
    meses=k+1; L=L.slice(0,meses); anos=Math.ceil(meses/12);
  } else L=roda(ap,meses);
  const aportes=aportesPorAno(ap,por,rj/100,anos), flat=simular({inicial:ini,taxaMes:i,meses,inflacao:0,ir,aportes:Array(anos).fill(ap)}).at(-1).liq;
  return {R:{ja,L,aportes,anos,meses,i,tx,inf,rj,por,ini,ap,ir,meta,sobra,modo:M,flat,muda:aportes.some(v=>v!==ap)},bad,lim,erro:''};
}

/* ---------- tela ---------- */
const chaves=()=>Object.keys(C.anos).map(Number).sort((a,b)=>a-b);
function livre(anos){const k=chaves(),d=k.length?k.at(-1)+1:1;if(d<anos)return d;for(let a=1;a<anos;a++)if(!k.includes(a))return a;return 0}
let sig='', nAnos=0;
function years(anos){
  if(!anos) return; nAnos=anos; const k=chaves(), s=anos+'|'+k;
  if(s!==sig){ sig=s;
    $('yrs').innerHTML=k.map(a=>{let o='';for(let y=1;y<Math.max(anos,a+1);y++)if(y===a||(y<anos&&!k.includes(y)))o+=`<option value="${y}"${y===a?' selected':''}>Ano ${y+1}</option>`;
      return `<div class="yr"><div><label for="s${a}">A partir do</label><div class="f"><select id="s${a}" data-y="${a}">${o}</select></div></div><div><label for="y${a}">Investir por mês</label><div class="f"><span>R$</span><input id="y${a}" data-a="${a}" inputmode="decimal" autocomplete="off" placeholder="800,00"></div></div><button type="button" class="lnk" data-x="${a}" aria-label="Remover reajuste do ano ${a+1}">×</button>${a>=anos?'<p class="hint">Fora do prazo escolhido, não entra na conta.</p>':''}</div>`}).join('');
    k.forEach(a=>$('y'+a).value=C.anos[a]);
  }
  k.forEach(a=>$('y'+a).parentNode.classList.toggle('bad',Number.isNaN(ler(C.anos[a]))));
  $('add').disabled=!livre(anos); $('add').textContent=k.length?'+ Adicionar outro reajuste':'+ Adicionar reajuste anual';
}
function prazo(m){const a=Math.floor(m/12),r=m%12,p=[];if(a)p.push(a+(a>1?' anos':' ano'));if(r)p.push(r+(r>1?' meses':' mês'));return p.join(' e ')}
function controles(){
  const dois=S.cen.length>1, M=C.modo;
  document.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===M));
  $('bmeta').hidden=M==='total';$('bap').hidden=M==='aporte';$('bpz').hidden=M==='prazo';
  $('cen').hidden=$('del').hidden=!dois;$('cmp').hidden=dois;
  if(dois)[0,1].forEach(k=>{$('c'+k).textContent=nomeDe(k);$('c'+k).setAttribute('aria-pressed',k===S.cur)});
}
function results(){
  const f=R.L.at(-1), d=f.liq-R.flat, M=R.modo; let g='';
  if(M==='total'){
    $('when').textContent=`Em ${prazo(R.meses)}${R.ir?', já sem o imposto':''}, você terá`; $('tot').textContent=brl(f.liq);
    if(R.muda&&Math.abs(d)>=.005) g=`São ${brl(Math.abs(d))} a ${d>0?'mais':'menos'} do que mantendo ${brl(R.ap)} por mês até o fim. Desse valor, ${brl(Math.abs(f.investido-R.ini-R.ap*R.meses))} ${d>0?'saem do seu bolso':'ficam no seu bolso'}.`;
  } else if(M==='aporte'){
    $('when').textContent=`Para ter ${brl(R.meta)} em ${prazo(R.meses)}, invista por mês`; $('tot').textContent=brl(R.ap);
    g=R.sobra?'Você chega lá mesmo sem aporte no começo.':Object.keys(R.por).length?'Esse é o valor do começo. Depois valem os reajustes que você definiu.':R.rj?`Esse é o valor do primeiro ano, que sobe ${pct(R.rj)} a cada ano.`:'';
  } else {
    $('when').textContent=`Você junta ${brl(R.meta)} em`; $('tot').textContent=prazo(R.meses);
    g=R.muda?`Começando com ${brl(R.ap)} por mês e aplicando os reajustes.`:`Investindo ${brl(R.ap)} por mês.`;
  }
  if(R.ja){const b=R.ja*Math.pow(1+R.i,R.meses), v=b-(R.ir?(b-R.ja)*aliquota(R.meses):0); g+=(g?' ':'')+`Os ${brl(R.ja)} que você já tem viram ${brl(v)} desse total.`}
  $('gain').textContent=g;
  const q=[...(R.ja?[['Já tem guardado',brl(R.ja)],['Dinheiro novo',brl(f.investido-R.ja)]]:[]),['Total investido',brl(f.investido),'--mint'],['Juros ganhos',brl(f.ganho),'--lime']];
  if(R.ir) q.push([`Imposto (${pct(f.ganho>0?Math.round(f.imp/f.ganho*1e4)/100:0)} dos juros)`,'− '+brl(f.imp)]);
  if(M!=='total') q.push([R.ir?'Valor final líquido':'Valor final',brl(f.liq)]);
  if(R.inf) q.push(['Em dinheiro de hoje',brl(f.real)]);
  q.push(['Taxa mensal equivalente',pct(R.i*100)]);
  $('figs').innerHTML=q.map(([l,v,c])=>`<div><span>${c?`<i style="background:var(${c})"></i>`:''}${l}</span><b>${v}</b></div>`).join('');
}
function porAno(){return R.aportes.map((ap,a)=>{const s=R.L.slice(a*12,a*12+12),e=s.at(-1);return{...e,a:a+1,aporte:ap,juros:s.reduce((t,x)=>t+x.juros,0),chg:a>0&&ap!==R.aportes[a-1]}})}
let geo=null;
function draw(){
  if(!R) return; const svg=$('svg'),W=svg.clientWidth,H=svg.clientHeight; if(!W) return;
  const D=porAno(),l=64,b=48,t=10,w=W-l,h=H-b-t,max=Math.max(...D.map(d=>d.saldo),1);
  const raw=max/4,p=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].map(x=>x*p).find(x=>x>=raw),top=Math.ceil(max/st)*st,y=v=>t+h-v/top*h;
  const sl=w/D.length,bw=Math.min(sl*.72,56); let o='';
  for(let v=0;v<=top+st/2;v+=st) o+=`<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-10}" y="${y(v)+4}" text-anchor="end">${short(v)}</text>`;
  const ev=Math.max(1,Math.ceil(30/sl)); let last=-1e9;
  D.forEach((d,i)=>{const cx=l+sl*(i+.5),x=cx-bw/2,y0=y(0),yi=y(d.investido),ys=y(d.saldo),r=Math.min(4,bw/2),gap=yi-ys>4&&y0-yi>4?2:0;
    const bar=(a,z,c,rd)=>z-a<.5?'':`<path fill="var(${c})" d="M${x} ${z}V${a+Math.min(rd,z-a)}q0 ${-Math.min(rd,z-a)} ${rd} ${-Math.min(rd,z-a)}H${x+bw-rd}q${rd} 0 ${rd} ${Math.min(rd,z-a)}V${z}Z"/>`;
    o+=`<g data-b="${i}">`+bar(yi,y0,'--mint',yi-ys<.5?r:0)+bar(ys,yi-gap,'--lime',r)+'</g>';
    if(i%ev===0) o+=`<text x="${cx}" y="${H-26}" text-anchor="middle">${i+1}</text>`;
    if((i===0||(d.chg&&(R.por[i]!=null)))&&R.muda){const s='R$ '+short(d.aporte),half=s.length*3.7;
      if(cx-half>Math.max(last+8,56)&&cx+half<=W+4){o+=`<text x="${cx}" y="${H-7}" text-anchor="middle" style="fill:var(--lime);font-weight:600">${s}</text>`;last=cx+half}}
  });
  o+=`<text x="0" y="${H-26}">Ano</text>`+(R.muda?`<text x="0" y="${H-7}">Por mês</text>`:'');
  svg.innerHTML=o; svg.setAttribute('viewBox',`0 0 ${W} ${H}`); geo={l,sl,D,W}; $('tip').hidden=true;
}
function tip(e){
  if(!geo) return; const x=e.clientX-$('svg').getBoundingClientRect().left,i=Math.floor((x-geo.l)/geo.sl),d=geo.D[i],T=$('tip');
  document.querySelectorAll('#svg g').forEach((g,k)=>g.style.opacity=d&&k!==i?.55:1);
  if(!d){T.hidden=true;return}
  const q=[['Por mês',d.aporte],['Investido',d.investido],['Juros',d.ganho],['Total',d.saldo]]; if(R.ir) q.push(['Sem imposto',d.liq]);
  T.innerHTML=`<b>${d.m%12?`Mês ${d.m}`:`Fim do ano ${d.a}`}</b>`+q.map(([a,v])=>`<div><span>${a}</span><b>${brl(v)}</b></div>`).join('');
  T.hidden=false; const cx=geo.l+geo.sl*(i+.5); T.style.left=Math.max(0,Math.min(geo.W-210,cx>geo.W/2?cx-geo.sl/2-218:cx+geo.sl/2+8))+'px';
}
function table(){
  if(!R) return; const an=S.view==='a', D=an?porAno():R.L.map((d,k)=>({...d,chg:k>0&&d.aporte!==R.L[k-1].aporte}));
  $('va').setAttribute('aria-pressed',an);$('vm').setAttribute('aria-pressed',!an);
  const K=[[an?'Ano':'Mês',d=>String(an?d.a:d.m)],[an?'Aporte por mês':'Aporte',d=>brl(d.aporte)],[an?'Juros do ano':'Juros do mês',d=>brl(d.juros)],['Total investido',d=>brl(d.investido)],['Total em juros',d=>brl(d.ganho)]];
  if(R.ir) K.push(['Saldo bruto',d=>brl(d.saldo)],['Imposto no resgate',d=>brl(d.imp)]);
  if(R.inf) K.push(['Em dinheiro de hoje',d=>brl(d.real)]);
  K.push([R.ir?'Saldo líquido':'Saldo',d=>brl(d.liq)]);
  T=[K.map(k=>k[0]),...D.map(d=>K.map(k=>k[1](d)))];
  $('tb').innerHTML=`<thead><tr>${T[0].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${T.slice(1).map((r,k)=>`<tr>${r.map((c,j)=>`<td${j===1&&D[k].chg?' class="chg"':''}>${c}</td>`).join('')}</tr>`).join('')}</tbody>`;
}
function comparar(){
  const box=$('comp'); box.hidden=S.cen.length<2; if(box.hidden) return;
  const V=S.cen.map(avaliar), k=V.findIndex(v=>v.erro);
  $('bars').hidden=$('ct').hidden=k>=0;
  if(k>=0){$('cw').textContent=`Corrija os campos de "${nomeDe(k)}" para ver a comparação.`;return}
  const [a,b]=V.map(v=>({...v.R,f:v.R.L.at(-1)})), d=b.f.liq-a.f.liq, x=d>0?1:0;
  let w=Math.abs(d)<.005?'Os dois cenários terminam com o mesmo valor. Mude um campo para comparar.':`"${nomeDe(x)}" termina com ${brl(Math.abs(d))} a mais que "${nomeDe(1-x)}"${a.ir||b.ir?', já sem o imposto':''}.`;
  const dif=[]; if(a.meses!==b.meses)dif.push('o prazo'); if(Math.abs(a.f.investido-b.f.investido)>=.005)dif.push('o total investido');
  if(dif.length&&Math.abs(d)>=.005) w+=` Atenção: ${dif.join(' e ')} também ${dif.length>1?'mudam':'muda'} entre eles.`;
  $('cw').textContent=w;
  const mx=Math.max(a.f.liq,b.f.liq,1), P=[a,b];
  $('bars').innerHTML=P.map((p,k)=>{const j=Math.max(0,p.f.liq-p.f.investido);return `<div class="br"><span>${esc(nomeDe(k))}</span><b>${brl(p.f.liq)}</b><div><i style="width:${p.f.investido/mx*100}%;background:var(--mint)"></i><i style="width:${j/mx*100}%;background:var(--lime)"></i></div></div>`}).join('');
  const L=[...(a.ja||b.ja?[['Já tem guardado',p=>p.ja?brl(p.ja):'Não somado']]:[]),['Aporte no começo',p=>brl(p.ap)+' por mês'],['Taxa mensal equivalente',p=>pct(p.i*100)],['Prazo',p=>prazo(p.meses)],['Total investido',p=>brl(p.f.investido)],['Juros ganhos',p=>brl(p.f.ganho)],['Imposto de renda',p=>p.ir?brl(p.f.imp):'Não descontado'],['Valor final',p=>brl(p.f.liq)]];
  if(a.inf||b.inf) L.push(['Em dinheiro de hoje',p=>p.inf?brl(p.f.real):'Sem inflação informada']);
  $('ct').innerHTML=`<thead><tr><th scope="col"></th>${P.map((_,k)=>`<th scope="col">${esc(nomeDe(k))}</th>`).join('')}</tr></thead><tbody>${L.map(([l,f])=>`<tr><td>${l}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`).join('')}</tbody>`;
}
function jaTenho(){
  const on=C.hist==='1', t=TEM; $('hist').checked=on; $('jtb').hidden=!on; if(!on) return;
  $('jtb').innerHTML=!t.ok?'<p class="hint">Carregando sua carteira…</p>':t.vale?`<b>${brl(t.vale)}</b>${t.jur?`<p class="hint">${brl(t.jur)} em juros compostos. Você depositou ${brl(t.dep)}.</p>`:''}${t.fii?`<p class="hint">${brl(t.fii)} em fundos imobiliários (${cotas(t.cotas)}). Você pagou ${brl(t.pago)}.</p>`:''}<p class="hint">Tudo entra na conta junto com o valor inicial e rende à taxa informada acima. <a href="#historico">Ver meu histórico</a></p>`:'<p class="hint">Você ainda não registrou nada. <a href="#historico">Registrar o que já tenho</a></p>';
}
function render(){
  C=S.cen[S.cur]; controles(); jaTenho(); const v=avaliar(C);
  IDS.forEach(i=>{const e=$(i);if(e.tagName==='INPUT'){e.closest('.f').classList.toggle('bad',!!v.bad[i]);e.setAttribute('aria-invalid',!!v.bad[i])}});
  $('err').textContent=v.erro; years(v.lim);
  if(!v.erro){R=v.R;results();draw();table()}
  comparar(); save();
}
function fill(){C=S.cen[S.cur];sig='';IDS.forEach(i=>$(i).value=C[i]);render()}

/* ---------- telas pequenas ---------- */
// O número grande encolhe para caber em uma linha só; a tabela larga avisa que dá para arrastar.
function cabe(){
  document.querySelectorAll('.big').forEach(e=>{e.style.fontSize='';const w=e.clientWidth;if(!w)return;const r=document.createRange();r.selectNodeContents(e);const t=r.getBoundingClientRect().width;if(t>w)e.style.fontSize=Math.floor(parseFloat(getComputedStyle(e).fontSize)*w/t*.98)+'px'});
  document.querySelectorAll('.scroll').forEach(e=>{let a=e.previousElementSibling;if(!a?.classList.contains('arr')){a=document.createElement('p');a.className='arr';a.textContent='Arraste a tabela para o lado para ver tudo.';e.before(a)}a.hidden=!e.clientWidth||e.scrollWidth<=e.clientWidth+1});
}
let cabeJa=0; const cabeLogo=()=>{cancelAnimationFrame(cabeJa);cabeJa=requestAnimationFrame(cabe)};
{const o=new MutationObserver(cabeLogo);document.querySelectorAll('.big,.scroll table').forEach(e=>o.observe(e,{childList:true,characterData:true,subtree:true}));document.querySelectorAll('details').forEach(e=>e.addEventListener('toggle',cabeLogo));addEventListener('resize',cabeLogo);addEventListener('hashchange',cabeLogo);document.fonts?.ready.then(cabeLogo)}

/* ---------- tema ---------- */
const claro=()=>document.documentElement.dataset.cor==='claro';
function rotulo(){const t=claro()?'Mudar para o tema escuro':'Mudar para o tema claro';$('cor').setAttribute('aria-label',t);$('cor').title=t;document.querySelector('meta[name=theme-color]')?.setAttribute('content',claro()?'#ffffff':'#000000')}
$('cor').onclick=()=>{const c=!claro();if(c)document.documentElement.dataset.cor='claro';else delete document.documentElement.dataset.cor;try{localStorage.setItem('juros-cor',c?'claro':'escuro')}catch{}rotulo();if(!$('pm').hidden)botaoGoogle();gBotoes()};rotulo();

/* ---------- eventos ---------- */
$('form').addEventListener('submit',e=>e.preventDefault());
$('form').addEventListener('input',e=>{const t=e.target,a=t.dataset.a;
  if(t.dataset.y){const v=C.anos[t.dataset.y];delete C.anos[t.dataset.y];C.anos[t.value]=v;render();$('s'+t.value).focus();return}
  if(t.id==='hist') C.hist=t.checked?'1':'0'; else if(a) C.anos[a]=t.value; else C[t.id]=t.value;
  render()});
$('form').addEventListener('focusout',e=>{const t=e.target,a=t.dataset?.a;
  if(!['ini','ap','meta'].includes(t.id)&&a==null) return;
  if(a!=null&&!(a in C.anos)) return;
  const v=ler(t.value); if(v==null||isNaN(v)) return;
  t.value=num(v); if(a) C.anos[a]=t.value; else C[t.id]=t.value; save()});
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{C.modo=b.dataset.m;render()});
$('add').onclick=()=>{const a=livre(nAnos);if(!a)return;C.anos[a]='';render();$('y'+a).focus()};
$('yrs').addEventListener('click',e=>{const x=e.target.dataset.x;if(x){delete C.anos[x];render();$('add').focus()}});
[0,1].forEach(k=>$('c'+k).onclick=()=>{S.cur=k;fill()});
$('cmp').onclick=()=>{S.cen.push({...structuredClone(C),nome:'Cenário B'});S.cur=1;fill();$('nome').focus();$('nome').select()};
$('del').onclick=()=>{S.cen.splice(S.cur,1);S.cur=0;fill();$('cmp').focus()};
$('rst').onclick=()=>{S={...zero(),b:S.b};fill()};
$('va').onclick=()=>{S.view='a';table();save()};
$('vm').onclick=()=>{S.view='m';table();save()};
$('cp').onclick=async()=>{const b=$('cp');try{await navigator.clipboard.writeText(T.map(r=>r.join('\t')).join('\n'));b.textContent='Copiada'}catch{b.textContent='Não foi possível copiar'}setTimeout(()=>b.textContent='Copiar tabela',2000)};
$('svg').addEventListener('pointermove',tip);$('svg').addEventListener('pointerdown',tip);
$('svg').addEventListener('pointerleave',()=>{$('tip').hidden=true;document.querySelectorAll('#svg g').forEach(g=>g.style.opacity=1)});

/* ---------- bolsa de valores ---------- */
let BD={ativos:[]}, ov={};
const BID=['bini','bapo','banos','bval','bq'], ativos=()=>[...BD.ativos,...S.b.meus.filter(m=>!BD.ativos.some(a=>a.t===m.t))];
const hoje=()=>{const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')}, dia=x=>String(x).split('-').reverse().join('/');
const meuP=a=>{const v=ler(S.b.pr[a.t]?.bp);return v>0?v:null}, meuD=a=>{const v=ler(S.b.pr[a.t]?.bd);return v!=null&&!isNaN(v)?v:null};
const sel=()=>ativos().find(a=>a.t===S.b.sel)||ativos()[0];
function simularBolsa({preco, d12, inicial, aporte, meses, valorizacao, reinvestir}){
  const dy=d12/preco/12, g=Math.pow(1+valorizacao,1/12); let p=preco, cotas=Math.floor(inicial/p+1e-9), caixa=inicial-cotas*p, recebido=0, investido=inicial;
  const linhas=[{m:0,p,cotas,caixa,recebido,investido,renda:cotas*p*dy,total:inicial}];
  for(let m=1;m<=meses;m++){
    p*=g; const r=cotas*p*dy; recebido+=r; if(reinvestir) caixa+=r;
    caixa+=aporte; investido+=aporte; const c=Math.floor(caixa/p+1e-9); cotas+=c; caixa-=c*p;
    linhas.push({m,p,cotas,caixa,recebido,investido,renda:cotas*p*dy,total:cotas*p+caixa});
  }
  return linhas;
}
const nc=v=>v.toLocaleString('pt-BR'), uni=(a,n)=>a.tipo==='Ação'?(n===1?'ação':'ações'):(n===1?'cota':'cotas');
function lista(){
  $('lista').innerHTML=ativos().map(a=>{const p=meuP(a)??a.p,d=meuD(a)??a.d12;return `<button type="button" class="at" data-t="${esc(a.t)}" aria-pressed="${a.t===sel().t}"><span><b style="color:var(--ink)">${esc(a.t)}</b><span>${esc(a.n||'Adicionado por você')}</span></span><span><b style="color:var(--ink)">${brl(p)}</b><span>por cota</span>${meuP(a)!=null?'<span class="meu">seu preço</span>':''}</span><b class="y">${a.dv&&meuD(a)==null?'≈ ':''}${(d/p*100).toLocaleString('pt-BR',{maximumFractionDigits:1})}%</b></button>`}).join('');
}
function bolsa(){
  compara(); const a=sel(); if(!a) return; ov=S.b.pr[a.t]||{}; lista();
  const base=BD.ativos.some(x=>x.t===a.t);
  $('bem').textContent=ov.em?`Você atualizou em ${dia(ov.em)}. O valor original era ${brl(a.p)}.`:(base?`Preço de ${a.em?quando(a.em):dia(BD.consultado)}. `:'Preço que você cadastrou. ')+'Se estiver desatualizado, digite o valor de hoje.';
  $('bor').hidden=!ov.em;
  $('bt').textContent='Simular '+a.t; $('bx').hidden=!S.b.meus.some(m=>m.t===a.t)||BD.ativos.some(x=>x.t===a.t); {const md=a.d12/12,baixo=a.ult>0&&a.ult<md*.9&&ov.bd==null;$('bdv').hidden=!baixo;if(baixo)$('bdv').textContent=`O último pagamento (${brl3(a.ult)}) foi menor que a média de 12 meses (${brl3(md)}). A renda pode ficar abaixo da simulação: no ritmo atual, seriam ${brl(a.ult*12)} por ano. Você pode usar esse valor em "Pagou em 12 meses".`}
  const inteiro=a.tipo==='Ação'; document.querySelector('label[for=bp]').textContent=inteiro?'Preço da ação':'Preço da cota';
  const bad={}, n=(id,max,obr,taxa,src=S.b)=>{const v=ler(src[id],taxa);if(v==null){if(obr)bad[id]=1;return 0}if(isNaN(v)||v>max){bad[id]=1;return 0}return v};
  const val=String(S.b.bval||'').trim(), neg=/^[-−]/.test(val), ini=n('bini',1e9), ap=n('bapo',1e8), an=Math.round(n('banos',40,1,1)), vz=n('bval',neg?90:100,0,1,{bval:val.replace(/^[-−]/,'')})*(neg?-1:1);
  const p=ov.bp!=null?n('bp',1e6,1,0,ov):a.p, d=ov.bd!=null?n('bd',1e6,0,0,ov):a.d12; if(!(p>0))bad.bp=1; if(an<1)bad.banos=1; const q=n('bq',1e8);
  for(const i of [...BID,'bp','bd']){$(i).closest('.f').classList.toggle('bad',!!bad[i]);$(i).setAttribute('aria-invalid',!!bad[i])}
  $('be').textContent=bad.banos?'Informe um prazo de 1 a 40 anos.':Object.keys(bad).length?'Confira o campo marcado: use só números, como 1.500,00.':''; if(Object.keys(bad).length) return;
  const L=simularBolsa({preco:p,d12:d,inicial:ini,aporte:ap,meses:an*12,valorizacao:vz/100,reinvestir:S.b.bre}), f=L.at(-1), z=L[0], cu=d/12;
  if(q&&cu>0){const c=Math.ceil(q/cu-1e-9);$('bqr').textContent=`Para receber ${brl(q)} por mês hoje, você precisaria de ${nc(c)} ${uni(a,c)}: ${brl(c*p)}.`}else $('bqr').textContent=cu>0?'Informe um valor para ver quantas cotas precisa ter.':'Este fundo não pagou nada em 12 meses.';
  $('bw').textContent=`Em ${prazo(an*12)}, ${a.t} pagaria por mês cerca de`; $('btot').textContent=brl(f.renda);
  $('bg').textContent=z.cotas?`Hoje, ${brl(ini)} compram ${nc(z.cotas)} ${uni(a,z.cotas)}, que renderiam cerca de ${brl(z.renda)} por mês.`:ini>0?`${brl(ini)} ainda não compram uma ${uni(a,1)}, que custa ${brl(p)}.`:`Cada ${uni(a,1)} custa ${brl(p)} e renderia cerca de ${brl(cu)} por mês.`;
  $('bfig').innerHTML=[['Preço de 1 cota',brl(p)],['1 cota rende por mês','≈ '+brl3(Math.round(cu*1e4)/1e4)],['Patrimônio no fim',brl(f.total)],['Você investiu',brl(f.investido)],[S.b.bre?'Recebido e reinvestido':'Recebido no período',brl(f.recebido)],[inteiro?'Ações no fim':'Cotas no fim',nc(f.cotas)]].map(([l,v])=>`<div><span>${l}</span><b>${v}</b></div>`).join('');
  const dt=[['Rende ao ano (12 meses)',pct(Math.round(d/p*1e4)/100)]]; if(a.ult)dt.push(['Último pagamento',brl3(a.ult)]); if(a.com)dt.push(['Quem tinha até',a.com]); if(a.pag)dt.push(['Data do pagamento',a.pag]); if(a.pvp)dt.push(['P/VP (preço ÷ patrimônio)',(a.pvp*p/a.p).toLocaleString('pt-BR',{maximumFractionDigits:2})]); if(a.v12!=null)dt.push(['Preço em 12 meses',(a.v12>0?'+':'')+pct(a.v12)]); if(a.seg)dt.push([a.tipo==='Ação'?'Setor':'Tipo de fundo',a.seg]);
  $('bind').innerHTML=dt.map(([l,v])=>`<div><span>${l}</span><b>${esc(v)}</b></div>`).join('');
  const Y=L.filter(x=>x.m&&x.m%12===0), mx=Math.max(...Y.map(y=>y.renda),.01), ev=Math.max(1,Math.ceil(Y.length/6)), mostra=k=>(Y.length-1-k)%ev===0;
  $('bbar').innerHTML=Y.map((y,k)=>`<div title="Ano ${k+1}: ${brl(y.renda)} por mês">${mostra(k)?`<span style="margin:${k===Y.length-1?'0 0 0 -60px;text-align:right':'0 -30px'}">${y.renda<100?num(y.renda):short(Math.round(y.renda))}</span>`:''}<i style="height:${y.renda/mx*85}%"></i></div>`).join('');
  $('bax').innerHTML=Y.map((_,k)=>`<span>${mostra(k)?k+1:''}</span>`).join('');
  $('btb').innerHTML=`<thead><tr>${['Ano',inteiro?'Ações':'Cotas','Renda por mês','Total investido','Total recebido','Patrimônio'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${Y.map((y,k)=>`<tr><td>${k+1}</td><td>${nc(y.cotas)}</td><td>${brl(y.renda)}</td><td>${brl(y.investido)}</td><td>${brl(y.recebido)}</td><td>${brl(y.total)}</td></tr>`).join('')}</tbody>`;
}
const brl3=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:4});
function campos(){const a=sel();if(!a)return;BID.forEach(i=>$(i).value=S.b[i]||'');$('bre').checked=S.b.bre;const o=S.b.pr[a.t]||{};$('bp').value=o.bp??num(a.p);$('bd').value=o.bd??num(a.d12)}
function escolher(t){S.b.sel=t;campos();bolsa();save()}
const limpo=j=>{const l=(j?.ativos||[]).map(a=>({...a,t:String(a.t),p:+a.p,d12:+a.d12||0,ult:+a.ult||0,pvp:+a.pvp||0,v12:a.v12==null?null:+a.v12})).filter(a=>a.p>0);if(!l.length)throw 0;return l};
async function pega(u){const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw 0;return r.json()}
// Só no site: /api/cotacoes busca o preço no servidor. Se falhar, fica o preço com data do arquivo.
let auto=0;
async function aoVivo(){
  if(!gTem()) return; try{const j=await pega('api/cotacoes');let n=0;
    BD.ativos.forEach(a=>{const x=j.precos?.[a.t],t=new Date(x?.em);if(x?.p>0&&x.p<1e5&&!isNaN(t)){a.p=x.p;a.em=t;n++}}); auto=n}catch{auto=0}
}
const quando=t=>t.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
addEventListener('visibilitychange',()=>{if(!document.hidden&&auto&&Date.now()-ultima>18e5)cotacoes()});let ultima=0;
async function cotacoes(){ultima=Date.now();
  try{const j=await pega('cotacoes.json');BD={...j,ativos:limpo(j)}}catch{}
  await aoVivo();
  // preço digitado antes de uma consulta mais nova deixa de valer
  BD.ativos.forEach(a=>{const o=S.b.pr[a.t];if(o&&o.em<(a.em?iso(a.em):BD.consultado))delete S.b.pr[a.t]});
  const novos=BD.ativos.filter(a=>a.em).map(a=>a.em);
  $('bst').textContent=auto?`Preços atualizados sozinhos${auto<BD.ativos.length?` em ${auto} de ${BD.ativos.length} fundos`:''} pela brapi.dev, com atraso de cerca de 30 minutos. Último: ${quando(new Date(Math.max(...novos)))}. Os rendimentos são de ${dia(BD.consultado)}, do ${BD.fonte}.`:BD.ativos.length?`Preços consultados em ${dia(BD.consultado)} no ${BD.fonte}. Mudou? Escolha o fundo e digite o valor de hoje.`:'Não foi possível carregar os preços. Adicione um fundo com o preço de hoje.';
  campos();bolsa();carteira();
}
$('lista').onclick=e=>{const b=e.target.closest('[data-t]');if(b)escolher(b.dataset.t)};
$('bf').addEventListener('submit',e=>e.preventDefault());
$('bf').addEventListener('input',e=>{const t=e.target;if(t.id==='bre')S.b.bre=t.checked;else if(t.id==='bp'||t.id==='bd')S.b.pr[sel().t]={...S.b.pr[sel().t],[t.id]:t.value,em:hoje()};else S.b[t.id]=t.value;bolsa();save()});
$('nab').onclick=()=>{$('novo').hidden=false;$('nab').hidden=true;$('nt').focus()};
const fecha=()=>{$('novo').reset();$('ne').textContent='';$('novo').hidden=true;$('nab').hidden=false};$('nc').onclick=fecha;
$('novo').addEventListener('submit',e=>{e.preventDefault();const t=$('nt').value.trim().toUpperCase(),p=ler($('np').value),d=ler($('nd').value)??0;
  if(!/^[A-Z]{4}11$/.test(t)) return $('ne').textContent='Use o código do fundo, que tem 4 letras e termina em 11, como HGLG11.';
  if(ativos().some(a=>a.t===t)) return $('ne').textContent=t+' já está na lista.';
  if(!(p>0)||isNaN(d)) return $('ne').textContent='Informe o preço e quanto pagou em 12 meses, só com números.';
  S.b.meus.push({t,p,d12:d,tipo:'FII'});fecha();escolher(t)});
$('bor').onclick=()=>{delete S.b.pr[sel().t];campos();bolsa();save();$('bp').focus()};
$('bf').addEventListener('focusout',e=>{const t=e.target;if(!['bini','bapo','bq','bp','bd'].includes(t.id))return;const v=ler(t.value);if(v==null||isNaN(v))return;t.value=num(v);if(t.id==='bp'||t.id==='bd'){const o=S.b.pr[sel().t];if(o?.[t.id]!=null)o[t.id]=t.value}else S.b[t.id]=t.value;save()});
$('bx').onclick=()=>{delete S.b.pr[S.b.sel];S.b.meus=S.b.meus.filter(m=>m.t!==S.b.sel);escolher(BD.ativos[0]?.t)};
function aba(){const h=location.hash.slice(1),v=h==='fundos'||h==='bolsa'?'bolsa':h==='carteira'||h==='historico'?h:'juros'; $('historico').hidden=v!=='historico'; trava();
  [['juros','ta'],['bolsa','tb2'],['carteira','tc']].forEach(([m,t])=>{$(m).hidden=m!==v;$(t).toggleAttribute('aria-current',m===(v==='historico'?'carteira':v))});
  if(v==='juros')draw();if(v==='carteira'||v==='historico')carteira()}
// no Claude a pessoa já está na própria conta; no site, precisa entrar
const logado=()=>!!perfil||!gTem();
function trava(){const l=logado();$('hfe').hidden=l;$('hab').hidden=$('hab2').hidden=!l;$('phi').hidden=!l;$('hlk').textContent=l?'Ver meu histórico e quanto vai render':'Entre para ver seu histórico e quanto vai render'}
$('hen').onclick=()=>abre(true);$('phi').onclick=()=>abre(false);
addEventListener('hashchange',()=>{aba();scrollTo(0,0)});
/* ---------- minha carteira ---------- */
// Quatro listas privadas da pessoa. "base" é o formato antigo (um total por fundo) e entra como compra sem data.
/* conta na nuvem: só no site, onde config.js define NUVEM. O banco (PostgreSQL) só deixa cada pessoa ver as próprias linhas. */
const NV=window.NUVEM?.url?window.NUVEM:null, SK='juros-sessao'; let ses=null;
const lerSes=()=>{try{const x=JSON.parse(localStorage.getItem(SK));return x?.r&&x.id?x:null}catch{return null}}; if(NV) ses=lerSes();
const guardaSes=x=>{ses=x;try{x?localStorage.setItem(SK,JSON.stringify(x)):localStorage.removeItem(SK)}catch{}};
async function nvTroca(tipo,corpo){
  const r=await fetch(`${NV.url}/auth/v1/token?grant_type=${tipo}`,{method:'POST',headers:{apikey:NV.chave,'Content-Type':'application/json'},body:JSON.stringify(corpo)});
  if(!r.ok) throw Object.assign(Error('login'),{status:r.status}); const j=await r.json(); guardaSes({a:j.access_token,r:j.refresh_token,id:j.user.id,ate:Date.now()+(j.expires_in-60)*1000});
}
let nvReno=null;
async function nvChave(){
  const x=lerSes(); if(x&&x.id===ses?.id) ses=x; if(!ses) throw Error('sem sessão'); if(ses.ate>Date.now()) return ses.a; // outra aba pode já ter renovado
  nvReno??=nvTroca('refresh_token',{refresh_token:ses.r}).finally(()=>nvReno=null);
  try{await nvReno}catch(e){if(e.status===400||e.status===401||e.status===403)sair('Sua sessão terminou. Entre de novo para ver seus dados.');throw e} return ses.a;
}
async function nv(metodo,caminho,corpo,prefer){
  const r=await fetch(NV.url+'/rest/v1/'+caminho,{method:metodo,headers:{apikey:NV.chave,Authorization:'Bearer '+await nvChave(),'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},body:corpo&&JSON.stringify(corpo)});
  if(!r.ok) throw Object.assign(Error('nuvem'),{status:r.status}); const t=await r.text(); return t?JSON.parse(t):null;
}
let nvUlt=0; const BRUTO={};
async function nvCarrega(){
  const dono=ses.id, l=[]; for(let i=0;;i+=1000){const p=await nv('GET',`registros?select=lista,id,dados&order=lista,id&limit=1000&offset=${i}`);l.push(...p);if(p.length<1000)break}
  if(ses?.id!==dono) throw Error('outra conta');
  LISTAS.forEach(k=>{BRUTO[k]=new Map(l.filter(x=>x.lista===k).map(x=>[x.id,x.dados]));enche(k,[...BRUTO[k]])}); nvUlt=Date.now();
}
const nvCol=(k,dono)=>({doc:id=>({
  set:async d=>{await nv('POST','registros?on_conflict=user_id,lista,id',{lista:k,id,dados:d,atualizado_em:new Date().toISOString()},'resolution=merge-duplicates,return=minimal');if(ses?.id!==dono)return;BRUTO[k].set(id,d);enche(k,[...BRUTO[k]]);carteira()},
  delete:async()=>{await nv('DELETE',`registros?lista=eq.${k}&id=eq.${encodeURIComponent(id)}`);if(ses?.id!==dono)return;BRUTO[k].delete(id);enche(k,[...BRUTO[k]]);carteira()}})});
async function nvLiga(){
  $('cst').textContent='Carregando seus dados…'; pronto=false;
  try{await nvCarrega()}catch{if(ses){$('cst').textContent='Sem conexão com seus dados. Recarregue a página.'}return false}
  COLS=Object.fromEntries(LISTAS.map(k=>[k,nvCol(k,ses.id)])); pronto=true; $('cst').textContent='Salva na sua conta. Só você vê.'; ['gv','lval'].forEach(i=>$(i).value=''); formularios(); carteira(); verPerfil();
  sobra(); return true;
}
// O que foi registrado sem login pode ser de outra pessoa que usa o mesmo aparelho: só entra na conta se a pessoa confirmar.
function sobra(){
  const n=ses&&COLS?soma(['base','compras','proventos','guardado'],k=>Object.keys(loc(k)).length):0; $('jb').hidden=!n||S.b.nao===ses?.id;
  if(n) $('jbt').textContent=`Este navegador tem ${n} ${n>1?'registros feitos':'registro feito'} sem login. ${n>1?'São seus':'É seu'}? Se for, traga para a conta ${perfil?.email||''}.`;
}
$('jbs').onclick=async()=>{$('jbs').disabled=true;for(const k of LISTAS)for(const [i,o] of Object.entries(loc(k)))try{if(k!=='config'&&ler1[k](i,o)&&!STO[k].has(i)||k==='config'&&i!=='google'&&!STO[k].has(i))await COLS[k].doc(i).set(o);delete loc(k)[i];save()}catch{}
  $('jbs').disabled=false;formularios();sobra();if(!$('jb').hidden)$('jbt').textContent='Alguns registros não foram trazidos. Tente de novo.'};
$('jbn').onclick=()=>{S.b.nao=ses.id;save();sobra()};
addEventListener('visibilitychange',()=>{if(!document.hidden&&COLS&&ses&&Date.now()-nvUlt>6e4)nvCarrega().then(carteira,()=>{})});
const LISTAS=['base','compras','proventos','guardado','config'], STO=Object.fromEntries(LISTAS.map(k=>[k,new Map()]));
let COLS=null, CART=new Map(), pronto=false, edit=null, tudo=false, tudoP=false, dataMexida=false;
const valida=t=>/^[A-Z]{4}\d{1,2}$/.test(t), dataOk=d=>/^\d{4}-\d{2}-\d{2}$/.test(d), novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const ler1={
  base:(id,o)=>valida(id)&&+o.q>0?{t:id,q:Math.floor(+o.q),pm:+o.pm||0,p:+o.p||0,d12:+o.d12||0,tipo:'FII'}:null,
  compras:(id,o)=>valida(o.t)&&+o.q>0&&dataOk(o.data)?{id,t:o.t,tp:o.tp==='V'?'V':'C',q:Math.floor(+o.q),v:+o.v||0,data:o.data,p:+o.p||0,d12:+o.d12||0}:null,
  proventos:(id,o)=>valida(o.t)&&+o.v>0&&dataOk(o.data)?{id,t:o.t,v:+o.v,data:o.data}:null,
  guardado:(id,o)=>+o.v>0&&+o.tx>=0&&dataOk(o.data)?{id,n:String(o.n||'').slice(0,30),v:+o.v,data:o.data,tx:+o.tx,rs:(Array.isArray(o.rs)?o.rs:[]).filter(x=>+x?.v>0&&dataOk(x.data)).map(x=>({v:+x.v,data:x.data})).sort((a,b)=>a.data<b.data?-1:1)}:null,
  config:(id,o)=>({...o})
};
const enche=(k,pares)=>{STO[k]=new Map(pares.map(([id,o])=>[id,ler1[k](id,o||{})]).filter(([,o])=>o))};
const loc=k=>k==='base'?S.b.cart:(S.b.loc[k]??={});
function doLocal(){LISTAS.forEach(k=>enche(k,Object.entries(loc(k))))}
async function grava(k,id,o){const {id:_,...d}=o; if(COLS) await COLS[k].doc(id).set(d); else{loc(k)[id]=d;save();doLocal();carteira()}}
async function apaga(k,id){if(COLS) await COLS[k].doc(id).delete(); else{delete loc(k)[id];save();doLocal();carteira()}}
async function ligar(){
  if(NV&&ses) return nvLiga();
  const local=()=>{if(COLS||pronto)return;pronto=true;doLocal();$('cst').textContent='Salvo só neste navegador.';formularios();carteira();$('gst').textContent=gTexto()};
  const T=setTimeout(local,10000);
  try{
    const use=window.claude?.use; if(!use) throw 0;
    const [db,user]=await Promise.all([use('db'),use('user')]); const id=user&&await user.id(); if(!db||!id) throw 0;
    const cs=Object.fromEntries(LISTAS.map(k=>[k,db.collection('data/users/'+id+(k==='base'?'':'/lists/'+k))])), chegou=new Set(), juntou=new Set();
    LISTAS.forEach(k=>cs[k].onSnapshot(async s=>{
      if(!chegou.has(k)&&s.metadata?.fromCache&&!s.docs.length) return; // ainda não é a resposta do servidor
      chegou.add(k); enche(k,s.docs.map(d=>[d.id,d.data()]));
      if(chegou.size===LISTAS.length){
        clearTimeout(T); const primeira=!COLS; COLS=cs; pronto=true; $('cst').textContent='Salva na sua conta. Só você vê.'; if(primeira){formularios();$('gst').textContent=gTexto()} carteira();
        if(primeira) for(const x of LISTAS) if(!juntou.has(x)){juntou.add(x); // leva para a conta o que ficou no navegador
          for(const [i,o] of Object.entries(loc(x))) try{if(ler1[x](i,o)&&!STO[x].has(i))await cs[x].doc(i).set(o);delete loc(x)[i];save()}catch{}}
      }
    },()=>{if(!COLS){clearTimeout(T);local()}else $('cst').textContent='Sem conexão com seus dados. Recarregue a página.'}));
  }catch{clearTimeout(T);local()}
}
const achar=t=>ativos().find(a=>a.t===t)||STO.base.get(t)||[...STO.compras.values()].find(c=>c.t===t&&c.p>0);
const hojeP=t=>{const a=achar(t);return a?meuP(a)??a.p:0};
const ops=()=>[...[...STO.base.values()].map(b=>({id:b.t,base:true,t:b.t,tp:'C',q:b.q,v:b.pm,data:''})),...STO.compras.values()];
// Percorre as operações em ordem; venda não muda o preço médio
function posicoes(l){
  const m=new Map(); let falta=null;
  [...l].sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:a.tp<b.tp?-1:a.tp>b.tp?1:0).forEach(o=>{
    const c=m.get(o.t)||{t:o.t,q:0,pm:0};
    if(o.tp==='C'){c.pm=(c.q*c.pm+o.q*o.v)/(c.q+o.q);c.q+=o.q}else{if(o.q>c.q)falta=o.t;c.q=Math.max(0,c.q-o.q)}
    m.set(o.t,c)});
  return {m:new Map([...m].filter(([,c])=>c.q>0)),falta};
}
const cotas=n=>nc(n)+(n===1?' cota':' cotas');
function fundos(sel,extra){
  const l=[...ativos()]; [...STO.base.keys(),...[...STO.compras.values()].map(c=>c.t),...[...STO.proventos.values()].map(c=>c.t)].forEach(t=>{if(!l.some(a=>a.t===t)){const a=achar(t);l.push({t,p:a?.p||0,d12:a?.d12||0})}});
  if(extra) l.sort((a,b)=>CART.has(b.t)-CART.has(a.t));
  const s=$(sel), v=s.value, h=l.map(a=>`<option value="${esc(a.t)}">${esc(a.t)}${a.n?' · '+esc(a.n):''}${extra||!a.p?'':' · '+brl(meuP(a)??a.p)}</option>`).join('');
  if(s.dataset.h!==h){s.innerHTML=h;s.dataset.h=h;if(l.some(a=>a.t===v))s.value=v}
}
function dica(){
  const t=$('csel').value,c=CART.get(t),q=ler($('cq').value),v=ler($('cv').value),vd=$('cop').value==='V'; let m=c?`Você tem ${cotas(c.q)} de ${t}, com preço médio de ${brl(c.pm)}.`:'';
  if(q>0&&v>0) m+=` ${vd?'Total da venda':'Total da compra'}: ${brl(q*v)}.`; if(!edit&&!vd&&c&&Number.isInteger(q)&&q>0&&v>0) m+=` O preço médio passa a ${brl((c.q*c.pm+q*v)/(c.q+q))}.`;
  $('cht').textContent=m;
}
function modo(id){
  edit=id; const o=id&&ops().find(x=>x.id===id); dataMexida=!!o; $('ce').textContent='';
  if(o){$('cop').value=o.tp;$('csel').value=o.t;$('cda').value=o.data||hoje();$('cq').value=o.q;$('cv').value=num(o.v)}
  else{$('cop').value='C';$('cda').value=hoje();$('cq').value='';$('cv').value=hojeP($('csel').value)?num(hojeP($('csel').value)):''}
  titulo(); dica();
}
function titulo(){const n=$('cop').value==='V'?'venda':'compra';$('ch').textContent=(edit?'Editar ':'Registrar ')+n;$('cs').textContent='Salvar '+n;$('cc').hidden=!edit}
const sinal=v=>(v>=.005?'+ ':v<=-.005?'− ':'')+brl(Math.abs(v)), cl=v=>v>=.005?'up':v<=-.005?'dn':'', soma=(l,f)=>l.reduce((t,x)=>t+f(x),0);
const datasDesc=(a,b)=>a.data<b.data?1:a.data>b.data?-1:0;
function carteira(){
  CART=posicoes(ops()).m; fundos('csel'); fundos('psel',true);
  if(!dataMexida&&!edit) $('cda').value=hoje(); if(!$('cv').value&&!$('cq').value&&!edit&&hojeP($('csel').value)) $('cv').value=num(hojeP($('csel').value));
  ['cs','psv'].forEach(i=>$(i).disabled=!pronto); dica();
  const H=[...CART.values()].map(c=>{const a=achar(c.t)||{t:c.t,d12:0},p=hojeP(c.t)||c.pm,d=meuD(a)??a.d12;return{...c,p,vale:c.q*p,pago:c.q*c.pm,renda:c.q*d/12,rec:soma([...STO.proventos.values()].filter(x=>x.t===c.t),x=>x.v)}}).sort((x,y)=>y.vale-x.vale);
  $('cz').hidden=!pronto||H.length>0; $('cr').hidden=!H.length;
  const vale=soma(H,h=>h.vale), pago=soma(H,h=>h.pago), renda=soma(H,h=>h.renda), r=vale-pago, rec=soma([...STO.proventos.values()],x=>x.v);
  const G=[...STO.guardado.values()], gv=soma(G,valeHoje), c2=x=>Math.round(x*100)/100;
  TEM={fii:c2(vale),jur:c2(gv),vale:c2(c2(vale)+c2(gv)),pago,dep:soma(G,x=>x.v),resg:soma(G,resgatado),cotas:soma(H,h=>h.q),fundos:H.length,rf:vale?renda/vale:0,ok:pronto}; if(pronto&&S.cen.some(c=>c.hist==='1')) render();
  if(H.length){
    $('ctot').textContent=brl(renda); $('cg').textContent=`São ${brl(renda*12)} por ano.`;
    $('cfig').innerHTML=`<div><span>Vale hoje</span><b>${brl(vale)}</b></div><div><span>Você pagou</span><b>${brl(pago)}</b></div><div><span>Resultado</span><b class="${cl(r)}">${sinal(r)}${pago?` (${pct(Math.round(r/pago*1e4)/100)})`:''}</b></div><div><span>Já recebeu</span><b>${brl(rec)}</b></div><div><span>Rende ao ano</span><b>${vale?pct(Math.round(renda*12/vale*1e4)/100):'0%'}</b></div>`;
  }
  $('cl').innerHTML=H.map(h=>{const f=vale?h.vale/vale*100:0,x=h.vale-h.pago,t=esc(h.t);return `<div class="h"><b>${t}</b><b>${brl(h.vale)}</b><div class="bar"><i style="width:${f}%"></i></div>
<div class="un"><span>1 cota hoje<b>${brl(h.p)}</b></span><span>Preço médio pago<b>${brl(h.pm)}</b></span><span>Quantidade<b>${cotas(h.q)}</b></span></div>
<p>${pct(Math.round(f*10)/10)} da carteira · Rende <strong>${brl(h.renda)}</strong> por mês${h.rec?` · Já pagou <strong>${brl(h.rec)}</strong>`:''}</p><p>Resultado <strong class="${cl(x)}">${sinal(x)}</strong></p>
<div class="row"><button type="button" class="lnk" data-e="${t}">Comprar mais</button><button type="button" class="lnk" data-pr="${t}">Atualizar preço</button></div></div>`}).join('');
  meta(renda); lembrete(); proventos(); historico();
}
/* meta */
function meta(renda){
  const v=+STO.config.get('meta')?.v||0; $('gr').hidden=!v; if(!v) return;
  const f=Math.min(100,renda/v*100), falta=v-renda; $('gp').textContent=`${brl(renda)} de ${brl(v)}`; $('gb').style.width=f+'%';
  const a=[...CART.values()].sort((x,y)=>y.q*hojeP(y.t)-x.q*hojeP(x.t)).map(c=>achar(c.t)).find(x=>x&&(meuD(x)??x.d12)>0)||sel(), d=a?(meuD(a)??a.d12)/12:0, n=d?Math.ceil(falta/d-1e-9):0;
  $('gt').textContent=falta<=.005?'Meta alcançada. Que tal aumentar?':`Você já tem ${pct(Math.floor(f*10)/10)}. Faltam ${brl(falta)} por mês`+(n?`, o que hoje seriam umas ${cotas(n)} de ${a.t} (${brl(n*hojeP(a.t))}).`:'.');
}
$('gf').addEventListener('submit',async e=>{e.preventDefault();const v=ler($('gv').value);if(!pronto)return;
  if(!(v>0)||v>1e8) return $('ge').textContent='Informe um valor, como 100,00.'; $('ge').textContent='';
  try{await grava('config','meta',{v})}catch{$('ge').textContent='Não consegui salvar. Tente de novo.'}});
/* lembrete de depósito */
const iso=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-');
$('ldia').innerHTML=Array.from({length:28},(_,i)=>`<option value="${i+1}">Dia ${i+1}</option>`).join('')+'<option value="-1">Último dia</option>';
const noMes=(dia,a,m)=>dia<0?new Date(a,m+1,0):new Date(a,m,dia);
function proximo(dia,feito){const h=new Date(),x=noMes(dia,h.getFullYear(),h.getMonth());return iso(x)<hoje()||feito===hoje().slice(0,7)?noMes(dia,h.getFullYear(),h.getMonth()+1):x}
const lido=()=>({dia:+$('ldia').value,hora:/^\d\d:\d\d$/.test($('lhora').value)?$('lhora').value:'09:00',valor:ler($('lval').value)||0});
function linkAgenda(l){
  const c=x=>x.replace(/-/g,''), [h,m]=l.hora.split(':').map(Number), ini=proximo(l.dia,STO.config.get('lembrete')?.feito); ini.setHours(h,m); const fim=new Date(ini.getTime()+15*60000);
  const f=d=>c(iso(d))+'T'+String(d.getHours()).padStart(2,'0')+String(d.getMinutes()).padStart(2,'0')+'00';
  let z='America/Sao_Paulo'; try{z=Intl.DateTimeFormat().resolvedOptions().timeZone||z}catch{}
  return 'https://calendar.google.com/calendar/render?'+new URLSearchParams({action:'TEMPLATE',text:'Lembrete de depósito'+(l.valor>0?': '+brl(l.valor).replace(/\u00a0/g,' '):''),details:'Hora de fazer o depósito do mês para investir. Depois, registre a compra na sua carteira.',dates:f(ini)+'/'+f(fim),ctz:z,recur:'RRULE:FREQ=MONTHLY;BYMONTHDAY='+l.dia});
}
function lembrete(){
  const l=STO.config.get('lembrete'), dia=+l?.dia; $('lag').href=linkAgenda(lido()); gBotoes(); $('lr').hidden=!dia; if(!dia) return;
  const h=new Date(), mes=hoje().slice(0,7), este=iso(noMes(dia,h.getFullYear(),h.getMonth())), atras=este<hoje()&&l.feito!==mes&&(l.desde||'9')<=este, p=iso(proximo(dia,l.feito)), n=Math.round((new Date(p+'T12:00')-new Date(hoje()+'T12:00'))/864e5), val=+l.valor>0?` de ${brl(+l.valor)}`:'';
  $('lp').textContent=atras?'Depósito atrasado':n===0?'É hoje!':n===1?'É amanhã':`Faltam ${n} dias`;
  $('lt').textContent=atras?`O depósito${val} era em ${dia2(este)}. Já fez?`:`Próximo depósito${val}: ${dia2(p)}, às ${l.hora||'09:00'}.`+(l.feito===mes?' O deste mês está feito.':'');
  $('lok').hidden=l.feito===mes;
}
const dia2=x=>x.split('-').reverse().join('/');
$('lf').addEventListener('input',()=>{$('lag').href=linkAgenda(lido())});
$('lf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const x=ler($('lval').value);if(x!=null&&(isNaN(x)||x>1e8)) return $('le').textContent='Confira o valor: use só números, como 300,00.'; $('le').textContent='';
  const a=STO.config.get('lembrete'); try{await grava('config','lembrete',{...lido(),desde:a&&+a.dia===lido().dia?a.desde:hoje(),feito:a?.feito||''})}catch{$('le').textContent='Não consegui salvar. Tente de novo.'}});
$('lok').onclick=async()=>{try{await grava('config','lembrete',{...STO.config.get('lembrete'),feito:hoje().slice(0,7)})}catch{$('le').textContent='Não consegui salvar. Tente de novo.'}};
function formularios(){const m=STO.config.get('meta'),l=STO.config.get('lembrete');if(m&&!$('gv').value)$('gv').value=num(+m.v||0);
  $('ldia').value=l?.dia||'5';$('lhora').value=l?.hora||'09:00';if(l&&+l.valor>0&&!$('lval').value)$('lval').value=num(+l.valor); fundos('psel',true); sugere()}
/* login opcional com Google: só na versão hospedada, onde config.js define o GOOGLE_CLIENT_ID */
// Escopo mínimo: criar uma agenda própria e mexer só nela. O token fica na memória e expira sozinho.
const G_ESCOPO='https://www.googleapis.com/auth/calendar.app.created', G_API='https://www.googleapis.com/calendar/v3/calendars';
const gTok={};
let perfil=null; try{const p=JSON.parse(localStorage.getItem('juros-perfil'));if(p&&typeof p.email==='string'&&(!NV||ses))perfil=p}catch{} // sem sessão na nuvem, precisa entrar de novo
const gId=()=>String(window.GOOGLE_CLIENT_ID||''), gTem=()=>gId().endsWith('.apps.googleusercontent.com');
let gFalhou=false;
function gBotoes(){
  const t=gTem(), e=STO.config.get('google')?.ev; $('goo').hidden=$('gin').hidden=!t||!perfil; $('glg').hidden=!t||!!perfil; if(t&&!perfil) botaoCartao(); $('lag').hidden=$('lhi').hidden=t&&!(gFalhou&&perfil); $('lag').className=t?'lnk':'go';
  $('gin').textContent=e?'Atualizar na minha Agenda':'Enviar para minha Agenda'; $('gout').hidden=!e||!perfil;
}
function gTexto(){const l=STO.config.get('lembrete');return STO.config.get('google')?.ev&&l?`Na sua Agenda: ${+l.dia<0?'todo último dia do mês':'todo dia '+l.dia}, às ${l.hora}, com aviso no celular e no Gmail.`:`O lembrete vai direto para a Agenda de ${perfil?.email||'sua conta'}, com aviso no celular e no Gmail.`}
function gScript(){return new Promise((ok,erro)=>{if(window.google?.accounts?.id)return ok();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>erro(Error('Não consegui abrir o login do Google. Veja se algum bloqueador está ativo.'));document.head.append(s)})}
function gToken(escopo=G_ESCOPO){
  const t=gTok[escopo]; if(t&&t.ate>Date.now()) return Promise.resolve(t.v);
  return new Promise((ok,erro)=>{
    google.accounts.oauth2.initTokenClient({client_id:gId(),scope:escopo,login_hint:perfil?.email,prompt:'',
      callback:r=>{if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,escopo))return erro(Error('Sem a permissão da Agenda, o lembrete não pode ser criado.'));gTok[escopo]={v:r.access_token,ate:Date.now()+(r.expires_in-60)*1000};ok(r.access_token)},
      error_callback:()=>erro(Error('O login foi fechado antes de terminar.'))}).requestAccessToken()});
}
/* perfil no topo */
const BONECO='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
function verPerfil(){
  const b=$('per'), n=perfil&&(perfil.nome||perfil.email); b.classList.toggle('on',!!n); if(n)b.textContent=[...n][0].toUpperCase();else b.innerHTML=BONECO;
  b.setAttribute('aria-label',n?'Perfil de '+n:'Entrar'); b.title=n||'Entrar';
  const p=$('pn'); p.textContent=''; const f=document.createElement('b'); f.textContent=n||'Entrar é opcional'; p.append(f); if(perfil?.nome) p.append(document.createElement('br'),perfil.email);
  $('pi').textContent=!gTem()?'O login com Google funciona no site. Aqui no Claude, sua carteira já fica salva na sua conta.':n?'Aqui você vê seu histórico. Na aba Minha carteira, pode criar o lembrete automático. '+(ses?'Tudo fica salvo na sua conta, em qualquer aparelho.':'Os dados ficam salvos só neste navegador.'):'Entre para salvar sua carteira em qualquer aparelho, ver seu histórico e criar lembretes na Google Agenda. O resto do site funciona sem login.';
  $('pin').hidden=!!n||!gTem(); $('pout').hidden=!n; $('pdel').hidden=!n||!ses; $('psite').hidden=gTem(); gBotoes(); trava(); $('gst').textContent=gTexto();
}
function abre(v){$('pm').hidden=!v;$('per').setAttribute('aria-expanded',v);$('pe2').textContent='';if(v){botaoGoogle();($('pin').hidden?$('pout').hidden?$('psite'):$('pout'):$('pm')).focus()}}
$('per').onclick=()=>abre($('pm').hidden);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('pm').hidden){abre(false);$('per').focus()}});
document.addEventListener('pointerdown',e=>{if(!$('pm').hidden&&!e.target.closest('#pm,#per'))abre(false)});
// Botão oficial, desenhado pelo Google. A resposta é um JWT: aqui ele só mostra nome e e-mail.
// Um servidor nunca deve confiar nele sem antes validar a assinatura.
let gPronto=false;
function lerJwt(t){const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0))))}
async function gInicia(){
  await gScript();
  if(!gPronto){const nonce=NV?[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join(''):undefined,nHash=nonce&&[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(nonce)))].map(x=>x.toString(16).padStart(2,'0')).join('');
    if(!gPronto)google.accounts.id.initialize({client_id:gId(),nonce:nHash,callback:async r=>{
      try{const u=lerJwt(r.credential);perfil={nome:String(u.name||''),email:String(u.email||'')}}catch{$('pe2').textContent='O login não foi concluído. Tente de novo.';return}
      const guarda=()=>{try{localStorage.setItem('juros-perfil',JSON.stringify(perfil))}catch{}};
      if(NV){try{await nvTroca('id_token',{provider:'google',id_token:r.credential,nonce});await nvLiga()}catch{sair('Não consegui abrir sua conta agora. Tente entrar de novo em alguns minutos.');return}}
      guarda(); $('pe2').textContent='';sobra();verPerfil();
      if($('pm').hidden&&!$('carteira').hidden){$('gst').textContent='Você entrou como '+perfil.email+'. Agora clique em "'+$('gin').textContent+'".';$('gin').focus({preventScroll:true})}
      else if(!$('pm').hidden)$('pout').focus()}});gPronto=true}
}
const gEstilo=w=>({type:'standard',theme:claro()?'outline':'filled_black',size:'large',text:'signin_with',shape:'rectangular',logo_alignment:'left',width:w,locale:'pt-BR'});
async function botaoGoogle(){
  if(!gTem()||perfil) return;
  try{await gInicia();$('pin').textContent='';google.accounts.id.renderButton($('pin'),gEstilo(Math.min(282,$('pm').clientWidth-36)))}catch(e){$('pe2').textContent=e.message}
}
let gCor=null;
async function botaoCartao(){
  if(gCor===claro()) return; gCor=claro();
  try{await gInicia();$('glb').textContent='';google.accounts.id.renderButton($('glb'),gEstilo(260))}catch(e){gCor=null;$('glb').textContent=e.message}
}
function sair(msg){
  const x=ses; perfil=null; gPronto=false; gCor=null; window.google?.accounts?.id?.disableAutoSelect(); for(const k in gTok)delete gTok[k]; try{localStorage.removeItem('juros-perfil')}catch{}
  if(x){if(x.ate>Date.now())fetch(NV.url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:NV.chave,Authorization:'Bearer '+x.a}}).catch(()=>{});guardaSes(null);COLS=null;pronto=true;['gv','lval'].forEach(i=>$(i).value='');doLocal();$('cst').textContent='Salvo só neste navegador.';formularios();carteira()}
  $('pdz').hidden=true; sobra(); verPerfil(); if(msg){abre(true);$('pe2').textContent=msg}
}
$('pout').onclick=()=>{sair();abre(false);$('per').focus()};
$('pdel').onclick=()=>{$('pdz').hidden=!$('pdz').hidden;if(!$('pdz').hidden)$('pdn').focus()};
$('pdn').onclick=()=>{$('pdz').hidden=true;$('pdel').focus()};
$('pds').onclick=async()=>{$('pds').disabled=true;try{await nv('POST','rpc/apagar_minha_conta',{});sair('Sua conta e seus dados foram apagados.')}catch{$('pe2').textContent='Não consegui apagar agora. Tente de novo.'}$('pds').disabled=false};
async function gApi(metodo,caminho,corpo){
  const r=await fetch(G_API+caminho,{method:metodo,headers:{Authorization:'Bearer '+await gToken(),'Content-Type':'application/json'},body:corpo&&JSON.stringify(corpo)});
  if(r.ok) return r.status===204?null:r.json(); if(r.status===401) delete gTok[G_ESCOPO]; const e=Error('A Agenda não respondeu. Tente de novo em alguns minutos.'); e.status=r.status; throw e;
}
const gSumiu=e=>e.status===404||e.status===410;
function gEvento(l){
  const u=new URL(linkAgenda(l)).searchParams, [a,b]=u.get('dates').split('/'), d=x=>x.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/,'$1-$2-$3T$4:$5:$6'), z=u.get('ctz');
  return {summary:u.get('text'),description:u.get('details'),start:{dateTime:d(a),timeZone:z},end:{dateTime:d(b),timeZone:z},recurrence:[u.get('recur')],reminders:{useDefault:false,overrides:[{method:'email',minutes:0},{method:'popup',minutes:0}]}};
}
async function gFaz(f){$('gin').disabled=$('gout').disabled=true;$('gst').textContent='Enviando…';try{if(!window.google?.accounts?.id)await gScript();await gToken();$('gst').textContent=await f();gFalhou=false}catch(e){gFalhou=true;$('gst').textContent=(e instanceof TypeError?'Sem conexão com o Google.':e.message)+' Se preferir, use o botão "Adicionar à Google Agenda".'}finally{$('gin').disabled=$('gout').disabled=false;gBotoes()}}
$('gin').onclick=()=>{
  if(!perfil) return;
  if(!pronto) return; const x=ler($('lval').value); if(x!=null&&(isNaN(x)||x>1e8)) return $('le').textContent='Confira o valor: use só números, como 300,00.'; $('le').textContent='';
  gFaz(async()=>{
    const l=lido(), ev=gEvento(l), a=STO.config.get('lembrete'); let {ag,ev:id}=STO.config.get('google')||{}, novo=!id;
    if(ag&&id) try{await gApi('PUT',`/${encodeURIComponent(ag)}/events/${encodeURIComponent(id)}`,ev)}catch(e){if(!gSumiu(e))throw e;id=null;novo=true}
    if(!id){
      if(ag) try{id=(await gApi('POST',`/${encodeURIComponent(ag)}/events`,ev)).id}catch(e){if(!gSumiu(e))throw e;ag=null}
      if(!ag){ag=(await gApi('POST','',{summary:'Depósitos para investir',timeZone:ev.start.timeZone})).id;await grava('config','google',{ag});id=(await gApi('POST',`/${encodeURIComponent(ag)}/events`,ev)).id}
    }
    await grava('config','google',{ag,ev:id}); await grava('config','lembrete',{...l,desde:a&&+a.dia===l.dia?a.desde:hoje(),feito:a?.feito||''});
    return (novo?'Enviado! ':'Atualizado! ')+gTexto()})};
$('gout').onclick=()=>gFaz(async()=>{const {ag,ev}=STO.config.get('google')||{};if(ev)try{await gApi('DELETE',`/${encodeURIComponent(ag)}/events/${encodeURIComponent(ev)}`)}catch(e){if(!gSumiu(e))throw e} await grava('config','google',{ag});return 'Lembrete removido da sua Agenda.'});
// carrega o login antes do clique: assim o navegador não bloqueia a janela
if(gTem()) gScript().catch(e=>{$('gst').textContent=e.message});
verPerfil();
/* rendimentos recebidos */
function sugere(){
  const t=$('psel').value,a=ativos().find(x=>x.t===t),c=CART.get(t); $('pht').textContent=''; $('pva').value=''; $('pda').value=hoje();
  if(!a?.ult||!c) return; const d=String(a.pag||'').split('/').reverse().join('-'); if(dataOk(d)&&d<=hoje()) $('pda').value=d;
  $('pva').value=num(c.q*a.ult); $('pht').textContent=`Sugestão: ${cotas(c.q)} × ${brl3(a.ult)}, o último pagamento. Confira no extrato da corretora.`;
}
$('psel').onchange=sugere;
function proventos(){
  const l=[...STO.proventos.values()].sort(datasDesc), h=new Date(), M=Array.from({length:12},(_,i)=>iso(new Date(h.getFullYear(),h.getMonth()-11+i,1)).slice(0,7)), V=M.map(m=>soma(l.filter(x=>x.data.startsWith(m)),x=>x.v)), t12=soma(V,x=>x), mx=Math.max(...V), com=V.filter(x=>x).length;
  $('pfig').innerHTML=l.length?`<div><span>Últimos 12 meses</span><b>${brl(t12)}</b></div><div><span>Média dos meses com pagamento</span><b>${brl(com?t12/com:0)}</b></div><div><span>Total recebido</span><b>${brl(soma(l,x=>x.v))}</b></div>`:pronto?'<p class="vz">Nada registrado ainda. Quando um rendimento cair na conta, anote aqui para ver sua renda real mês a mês.</p>':'';
  $('plm').hidden=l.length<=12; $('plm').textContent=tudoP?'Mostrar menos':'Mostrar todos';
  $('pgr').hidden=!mx; const nomes=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  $('pbar').innerHTML=V.map(v=>`<div>${v?`<span>${v<100?num(v).replace(/,00$/,''):short(Math.round(v))}</span>`:''}<i style="height:${mx?v/mx*85:0}%"></i></div>`).join(''); $('pax').innerHTML=M.map((m,i)=>`<span>${i%2?nomes[+m.slice(5)-1]:''}</span>`).join('');
  $('pl').innerHTML=l.slice(0,tudoP?1e4:12).map(x=>`<div class="li"><b>${esc(x.t)}</b><b class="up">+ ${brl(x.v)}</b><span>${dia2(x.data)}</span><div class="row"><button type="button" class="lnk" data-dp="${esc(x.id)}" aria-label="Apagar rendimento de ${esc(x.t)} em ${dia2(x.data)}">Apagar</button></div></div>`).join('');
}
$('pf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const t=$('psel').value,d=$('pda').value,v=ler($('pva').value),E=m=>$('pe').textContent=m;
  if(!t) return E('Escolha um fundo.'); if(!dataOk(d)||d>hoje()) return E('Escolha a data em que o dinheiro caiu, até hoje.'); if(!(v>0)||v>1e8) return E('Informe quanto recebeu, como 10,74.');
  if([...STO.proventos.values()].some(x=>x.t===t&&x.data===d&&Math.abs(x.v-v)<.005)) return E('Esse rendimento já está registrado.');
  E('');$('psv').disabled=true; try{await grava('proventos',novoId(),{t,v,data:d});$('pva').value='';$('pht').textContent='';desfazer('pundo')}catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')} $('psv').disabled=false});
$('pl').onclick=async e=>{const id=e.target.dataset.dp,o=id&&STO.proventos.get(id);if(!o)return;try{await apaga('proventos',id);desfazer('pundo',`Rendimento de ${o.t} apagado.`,()=>grava('proventos',id,o))}catch{$('pundo').textContent='Não consegui apagar. Tente de novo.'}};
/* juros compostos já guardados: cada depósito rende da própria data até hoje */
// e cada resgate sai do saldo na data em que foi feito.
const dias=(a,b)=>Math.max(0,Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5));
function saldoEm(x,d){let s=x.v,de=x.data;for(const r of x.rs){if(r.data>d)break;s=s*Math.pow(1+x.tx,dias(de,r.data)/365)-r.v;de=r.data}return s*Math.pow(1+x.tx,dias(de,d)/365)}
const valeHoje=x=>Math.max(0,saldoEm(x,hoje())), resgatado=x=>soma(x.rs,r=>r.v);
const falta=x=>x.rs.find(r=>r.data<x.data||saldoEm(x,r.data)<-.005); // resgate maior que o saldo da época
let jrg=null;
let jed=null;
function guardados(){
  const l=[...STO.guardado.values()].sort(datasDesc); if(!$('jd').value) $('jd').value=hoje(); $('js').disabled=!pronto;
  $('jfig').innerHTML=l.length?`<div><span>Tem hoje</span><b>${brl(TEM.jur)}</b></div><div><span>Depositou</span><b>${brl(TEM.dep)}</b></div>${TEM.resg?`<div><span>Resgatou</span><b>${brl(TEM.resg)}</b></div>`:''}<div><span>Já rendeu</span><b class="up">+ ${brl(TEM.jur+TEM.resg-TEM.dep)}</b></div>`:'';
  $('jl').innerHTML=l.length?l.map(x=>{const h=valeHoje(x),i=esc(x.id);return `<div class="li"><b>${esc(x.n||'Depósito')}</b><b>${brl(h)}</b><span>${dia2(x.data)} · ${brl(x.v)} a ${pct(x.tx*100)} ao ano${x.rs.length?`<br>Resgatou ${brl(resgatado(x))}`:''}</span><span class="up" style="text-align:right">+ ${brl(h+resgatado(x)-x.v)}</span>${jrg===x.id?`<form class="rg" data-rg="${i}" novalidate><div class="two"><div><label class="t" for="rv">Valor resgatado</label><div class="f"><span>R$</span><input id="rv" inputmode="decimal" autocomplete="off"></div></div><div><label class="t" for="rd">Data do resgate</label><div class="f"><input type="date" id="rd" value="${hoje()}"></div></div></div><p class="err" id="re" role="alert"></p><div class="row"><button class="go">Salvar resgate</button><button type="button" class="lnk" data-rc="1">Cancelar</button></div></form>`:''}<div class="row" style="grid-column:1/-1">${h>=.005&&jrg!==x.id?`<button type="button" class="lnk" data-rj="${i}">Resgatar</button>`:''}<button type="button" class="lnk" data-ej="${i}">Editar</button><button type="button" class="lnk" data-dj="${i}">Apagar</button></div></div>`}).join(''):pronto?'<p class="vz">Registre quanto depositou, quando e a que taxa. O valor de hoje, já com os juros, aparece aqui.</p>':'';
}
function modoJ(id){const o=STO.guardado.get(id); jed=o?id:null; $('jh').textContent=o?'Editar depósito':'Registrar depósito';$('jc').hidden=!o;$('je').textContent='';
  $('jv').value=o?num(o.v):'';$('jd').value=o?o.data:hoje(); if(o){$('jn').value=o.n;$('jt').value=String(+(o.tx*100).toFixed(4)).replace('.',',');$('jtu').value='a'}}
$('jc').onclick=()=>modoJ(null);
$('jf').addEventListener('focusout',e=>{if(e.target.id!=='jv')return;const v=ler(e.target.value);if(v>0)e.target.value=num(v)});
$('jf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const v=ler($('jv').value),d=$('jd').value,t=ler($('jt').value,1),m=$('jtu').value==='m',E=x=>$('je').textContent=x;
  if(!(v>0)||v>1e9) return E('Informe quanto depositou, como 500,00.'); if(!dataOk(d)||d>hoje()||d<'1994-07-01') return E('Escolha a data do depósito, até hoje.'); if(t==null||isNaN(t)||t>(m?20:200)) return E('Informe a taxa, como 10 ou 0,8.');
  E('');$('js').disabled=true; const id=jed||novoId(), velho=STO.guardado.get(id), tx=m?Math.pow(1+t/100,12)-1:t/100, rs=velho?.rs||[];
  if(falta({v,data:d,tx,rs})) return $('js').disabled=false,E('Com essa mudança, um resgate ficaria maior do que o saldo da época.');
  try{await grava('guardado',id,{n:$('jn').value.trim(),v,data:d,tx,rs}); modoJ(null); desfazer('jundo',velho?'Depósito atualizado.':'Depósito salvo.',()=>velho?grava('guardado',id,velho):apaga('guardado',id))}
  catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')} $('js').disabled=false});
$('jl').addEventListener('submit',async e=>{e.preventDefault();const id=e.target.dataset.rg,o=STO.guardado.get(id),v=ler($('rv').value),d=$('rd').value,E=x=>$('re').textContent=x;if(!o)return;
  if(!(v>0)) return E('Informe quanto resgatou, como 200,00.'); if(!dataOk(d)||d>hoje()||d<o.data) return E('Escolha uma data entre o depósito e hoje.');
  const {id:_,...novo}=o; novo.rs=[...o.rs,{v,data:d}].sort((a,b)=>a.data<b.data?-1:1); if(falta(novo)) return E(`O saldo nessa data era de ${brl(Math.max(0,saldoEm(o,d)))}, ou outro resgate depois dele ficaria sem saldo.`);
  jrg=null; try{await grava('guardado',id,novo);desfazer('jundo',`Resgate de ${brl(v)} salvo.`,()=>grava('guardado',id,o))}catch{jrg=id;$('jundo').textContent='Não consegui salvar o resgate. Tente de novo.'}});
$('jl').onclick=async e=>{const {ej,dj,rj,rc}=e.target.dataset;if(rj||rc){jrg=rj||null;guardados();$('rv')?.focus();return}const o=STO.guardado.get(ej||dj);if(!o)return;
  if(ej){modoJ(ej);$('jf').scrollIntoView({block:'center'});$('jv').focus({preventScroll:true});return}
  try{await apaga('guardado',dj);if(jed===dj)modoJ(null);desfazer('jundo','Depósito apagado.',()=>grava('guardado',dj,o))}catch{$('jundo').textContent='Não consegui apagar. Tente de novo.'}};
/* projeção do que a pessoa já tem, sem depósito novo */
let hgeo=null;
function projecao(){
  const Z=[1,5,10,20].includes(S.b.hz)?S.b.hz:10, tem=TEM.vale>0; $('hg').hidden=!tem; $('hv').hidden=tem||!pronto; if(!tem) return;
  document.querySelectorAll('[data-z]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.z===Z));
  const G=[...STO.guardado.values()].map(x=>[valeHoje(x),x.tx]), em=m=>{const f=TEM.fii*Math.pow(1+TEM.rf,m),j=m?soma(G,([v,t])=>v*Math.pow(1+t,m/12)):TEM.jur;return{m,f,j,t:f+j,r:Math.max(0,f+j-TEM.vale)}};
  const P=Array.from({length:Z===1?13:Z+1},(_,k)=>em(Z===1?k:k*12)), u=P.at(-1), nome=p=>!p.m?'Hoje':Z===1?`Mês ${p.m}`:`Ano ${p.m/12}`;
  $('hw').textContent=`Em ${Z} ${Z>1?'anos':'ano'}, sem depositar mais nada, você teria`; $('ht').textContent=brl(u.t);
  $('hf').innerHTML=[['Você tem hoje',brl(TEM.vale),'--mint'],['Vai render',brl(u.r),'--lime'],['Rende no próximo mês',brl(em(1).r)],...(TEM.jur&&TEM.fii?[['Em juros compostos hoje',brl(TEM.jur)],['Em fundos hoje',brl(TEM.fii)]]:[])].map(([l,v,c])=>`<div><span>${c?`<i style="background:var(${c})"></i>`:''}${l}</span><b>${v}</b></div>`).join('');
  const two=TEM.jur&&TEM.fii;
  $('htb').innerHTML=`<thead><tr>${[Z===1?'Mês':'Ano',...(two?['Juros compostos','Fundos']:[]),'Rendimento','Total'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${P.map(p=>`<tr>${[nome(p),...(two?[brl(p.j),brl(p.f)]:[]),brl(p.r),brl(p.t)].map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>`;
  const svg=$('hsv'),W=svg.clientWidth,H=svg.clientHeight; if(!W) return;
  const l=64,b=30,t=10,w=W-l,h=H-b-t,max=Math.max(...P.map(p=>p.t)),raw=max/4,p10=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].map(x=>x*p10).find(x=>x>=raw),top=Math.ceil(max/st)*st,y=v=>t+h-v/top*h,sl=w/P.length,bw=Math.min(sl*.72,56),ev=Math.max(1,Math.ceil(38/sl)); let o='';
  for(let v=0;v<=top+st/2;v+=st) o+=`<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-10}" y="${y(v)+4}" text-anchor="end">${short(v)}</text>`;
  P.forEach((p,i)=>{const cx=l+sl*(i+.5),x=cx-bw/2,y0=y(0),yb=y(TEM.vale),yt=y(p.t),q=Math.min(4,bw/2),g=yb-yt>4?2:0,
    bar=(a,z,c,rd)=>z-a<.5?'':`<path fill="var(${c})" d="M${x} ${z}V${a+Math.min(rd,z-a)}q0 ${-Math.min(rd,z-a)} ${rd} ${-Math.min(rd,z-a)}H${x+bw-rd}q${rd} 0 ${rd} ${Math.min(rd,z-a)}V${z}Z"/>`;
    o+=`<g>${bar(yb,y0,'--mint',yb-yt<.5?q:0)}${bar(yt,yb-g,'--lime',q)}</g>`; if(i%ev===0) o+=`<text x="${cx}" y="${H-6}" text-anchor="middle">${i?i:'Hoje'}</text>`});
  svg.innerHTML=o+`<text x="0" y="${H-6}">${Z===1?'Mês':'Ano'}</text>`; svg.setAttribute('viewBox',`0 0 ${W} ${H}`); hgeo={l,sl,P,W,nome}; $('htip').hidden=true;
}
const htip=e=>{if(!hgeo)return;const i=Math.floor((e.clientX-$('hsv').getBoundingClientRect().left-hgeo.l)/hgeo.sl),p=hgeo.P[i],T=$('htip');
  document.querySelectorAll('#hsv g').forEach((g,k)=>g.style.opacity=p&&k!==i?.55:1); if(!p){T.hidden=true;return}
  T.innerHTML=`<b>${hgeo.nome(p)}</b>`+[...(TEM.jur&&TEM.fii?[['Juros compostos',p.j],['Fundos',p.f]]:[]),['Rendimento',p.r],['Total',p.t]].map(([a,v])=>`<div><span>${a}</span><b>${brl(v)}</b></div>`).join('');
  T.hidden=false; const cx=hgeo.l+hgeo.sl*(i+.5); T.style.left=Math.max(0,Math.min(hgeo.W-250,cx>hgeo.W/2?cx-hgeo.sl/2-258:cx+hgeo.sl/2+8))+'px'};
$('hsv').addEventListener('pointermove',htip);$('hsv').addEventListener('pointerdown',htip);$('hsv').addEventListener('pointerleave',()=>{$('htip').hidden=true;document.querySelectorAll('#hsv g').forEach(g=>g.style.opacity=1)});
$('hz').onclick=e=>{const z=+e.target.dataset.z;if(z){S.b.hz=z;projecao();save()}};
$('hsim').onclick=()=>{C.hist='1';render();location.hash='juros-compostos'};
/* histórico */
function historico(){
  guardados(); projecao();
  const l=ops().sort(datasDesc), n=tudo?l.length:12;
  $('hl').innerHTML=l.length?l.slice(0,n).map(o=>`<div class="li"><b>${o.tp==='V'?'Venda':'Compra'} · ${esc(o.t)}</b><b>${brl(o.q*o.v)}</b><span>${o.data?dia2(o.data):'Sem data'} · ${cotas(o.q)} a ${brl(o.v)}</span><div class="row"><button type="button" class="lnk" data-eh="${esc(o.id)}">Editar</button><button type="button" class="lnk" data-dh="${esc(o.id)}">Apagar</button></div></div>`).join(''):pronto?'<p class="vz">Suas compras e vendas aparecem aqui, da mais nova para a mais antiga.</p>':'';
  $('hm').hidden=l.length<=12; $('hm').textContent=tudo?'Mostrar menos':'Mostrar tudo';
}
$('hm').onclick=()=>{tudo=!tudo;carteira()};
$('plm').onclick=()=>{tudoP=!tudoP;carteira()};
function desfazer(alvo,txt,volta){
  const u=$(alvo); u.textContent=''; if(!txt) return; const s=document.createElement('span'), b=document.createElement('button'); s.textContent=txt; b.type='button'; b.className='lnk'; b.textContent='Desfazer';
  b.onclick=async()=>{try{await volta();desfazer(alvo)}catch{s.textContent='Não consegui desfazer. Tente de novo.'}}; u.append(s,b);
}
const irForm=()=>{$('cf').scrollIntoView({block:'center'});$('cq').focus({preventScroll:true})};
$('hl').onclick=async e=>{const {eh,dh}=e.target.dataset; $('he').textContent=''; if(eh){location.hash='carteira';setTimeout(()=>{modo(eh);irForm()},60)}
  if(dh){const o=ops().find(x=>x.id===dh),k=o.base?'base':'compras',orig=STO[k].get(dh),p=posicoes(ops().filter(x=>x.id!==dh)); if(p.falta) return $('he').textContent=`Apague antes a venda de ${p.falta}: sem esta compra, ela venderia mais cotas do que você tinha.`;
    try{await apaga(k,dh);if(edit===dh)modo(null);desfazer('hundo',`${o.tp==='V'?'Venda':'Compra'} de ${o.t} apagada.`,()=>grava(k,dh,orig))}catch{$('he').textContent='Não consegui apagar. Tente de novo.'}}};
$('csel').onchange=()=>{const p=hojeP($('csel').value);if(!edit)$('cv').value=p?num(p):''};
$('cda').addEventListener('input',()=>{dataMexida=true});
$('cf').addEventListener('input',()=>{titulo();dica();if(!edit){S.b.cd={q:$('cq').value,v:$('cv').value,t:$('csel').value};save()}});
$('cc').onclick=()=>modo(null);
$('cf').addEventListener('submit',async e=>{e.preventDefault(); if(!pronto)return; const E=m=>{$('ce').textContent=m}, t=$('csel').value,q=ler($('cq').value),v=ler($('cv').value),d=dataMexida?$('cda').value:hoje(),tp=$('cop').value,a=achar(t);
  if(!a) return E('Escolha um fundo.'); if(!dataOk(d)||d>hoje()) return E('Escolha a data da operação, até hoje.');
  if(!Number.isInteger(q)||q<1||q>1e8) return E('A quantidade precisa ser um número inteiro, como 10.'); if(!(v>0)||v>1e6) return E('Informe o preço de 1 cota, como 8,80.');
  const velho=edit&&ops().find(x=>x.id===edit), id=velho&&!velho.base?edit:novoId(), o={t,tp,q,v,data:d,p:a.p||v,d12:a.d12||0}, p=posicoes([...ops().filter(x=>x.id!==edit),{...o,id}]);
  if(p.falta) return E(tp==='V'?`Você não tinha ${cotas(q)} de ${t} nessa data.`:`Com essa mudança, a venda de ${p.falta} ficaria maior do que o que você tinha.`);
  E('');$('cs').disabled=true;
  try{await grava('compras',id,o); if(velho?.base) try{await apaga('base',edit)}catch(x){await apaga('compras',id);throw x} S.b.cd=null;save();if(velho)desfazer('cundo');else desfazer('cundo',`${tp==='V'?'Venda':'Compra'} de ${cotas(q)} de ${t} salva.`,()=>{const f=posicoes(ops().filter(x=>x.id!==id)).falta;return f?Promise.reject():apaga('compras',id)});modo(null);sugere()}
  catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')}
  $('cs').disabled=false});
$('cl').onclick=e=>{const d=e.target.dataset;
  if(d.e){modo(null);$('csel').value=d.e;$('cv').value=num(hojeP(d.e));dica();irForm()}
  if(d.pr){if(ativos().some(a=>a.t===d.pr))escolher(d.pr);else{const a=achar(d.pr);S.b.meus.push({t:d.pr,p:a.p,d12:a.d12,tipo:'FII'});escolher(d.pr)}location.hash='fundos';setTimeout(()=>{$('bp').scrollIntoView({block:'center'});$('bp').focus()},60)}};
/* cópia dos dados */
$('sd').hidden=!gTem();
$('dx').onclick=()=>{const l={};for(const k of LISTAS)l[k]=Object.fromEntries([...STO[k]].filter(([i])=>i!=='google').map(([i,{id:_,...d}])=>[i,d]));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'simulador-investimentos',versao:1,em:hoje(),listas:l},null,2)],{type:'application/json'}));a.download=`simulador-investimentos-${hoje()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);$('dm').textContent='Cópia baixada.'};
$('di').onclick=()=>$('df').click();
$('df').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f||!pronto)return;const M=x=>$('dm').textContent=x;let j;
  try{if(f.size>2e6)throw 0;j=JSON.parse(await f.text());if(j?.app!=='simulador-investimentos'||!j.listas)throw 0}catch{return M('Esse arquivo não é uma cópia feita por este site.')}
  let n=0;try{for(const k of LISTAS)for(const [i,o] of Object.entries(j.listas[k]||{})){if(i==='google'||i.length>40||STO[k].has(i))continue;const x=ler1[k](i,o||{});if(!x)continue;M(`Trazendo… ${++n}`);const {id:_,...d}=x;await grava(k,i,d)}}
  catch{return M('Parei no meio por um erro. Tente de novo: o que já veio não será repetido.')} formularios();M(n?`${n} ${n>1?'registros trazidos':'registro trazido'}.`:'Tudo dessa cópia já estava aqui.')};
/* comparador de fundos */
function compara(){
  const l=ativos(), ids=['k1','k2','k3']; if(!l.length) return;
  ids.forEach((i,n)=>{const h=(n===2?'<option value="">Nenhum</option>':'')+l.map(a=>`<option value="${esc(a.t)}">${esc(a.t)}</option>`).join('');if($(i).dataset.h!==h){$(i).innerHTML=h;$(i).dataset.h=h} const v=S.b.cmp[n];$(i).value=l.some(a=>a.t===v)?v:n===2?'':l[Math.min(n,l.length-1)].t});
  const F=ids.map(i=>l.find(a=>a.t===$(i).value)).filter(Boolean).map(a=>({...a,pr:meuP(a)??a.p,dd:meuD(a)??a.d12})), nd='Sem dado';
  const L=[['Preço de 1 cota',a=>brl(a.pr)],['Rendeu em 12 meses',a=>pct(Math.round(a.dd/a.pr*1e4)/100)],['No ritmo do último pagamento',a=>a.ult?pct(Math.round(a.ult*12/a.pr*1e4)/100)+' ao ano':nd],['Último pagamento',a=>a.ult?brl3(a.ult):nd],['P/VP',a=>a.pvp?(a.pvp*a.pr/a.p).toLocaleString('pt-BR',{maximumFractionDigits:2}):nd],['Preço em 12 meses',a=>a.v12!=null?(a.v12>0?'+':'')+pct(a.v12):nd],['Tipo',a=>a.seg?esc(a.seg):nd],['R$ 1.000 compram',a=>cotas(Math.floor(1000/a.pr+1e-9))],['E rendem por mês',a=>brl(Math.floor(1000/a.pr+1e-9)*a.dd/12)]];
  $('kt').innerHTML=`<thead><tr><th scope="col"></th>${F.map(a=>`<th scope="col">${esc(a.t)}</th>`).join('')}</tr></thead><tbody>${L.map(([n,f])=>`<tr><td>${n}</td>${F.map(a=>`<td>${f(a)}</td>`).join('')}</tr>`).join('')}</tbody>`;
}
['k1','k2','k3'].forEach((i,n)=>$(i).onchange=()=>{S.b.cmp[n]=$(i).value;compara();save()});

// aceita o que versões anteriores salvaram (um cenário só, sem "cen")
function limpar(c,k){const o={...structuredClone(NOVO),nome:'Cenário '+'AB'[k]};for(const i of [...IDS,'modo','hist'])if(typeof c?.[i]==='string')o[i]=c[i];
  o.anos=Object.fromEntries(Object.entries(c?.anos||{}).filter(([a,v])=>+a>0&&v).map(([a,v])=>[a,String(v)]));return o}
function start(d){let o=d&&(d.cen||d.ini!=null)?d:null;if(!o)try{o=JSON.parse(localStorage.getItem(KEY))}catch{}
  if(o&&typeof o==='object'){const l=Array.isArray(o.cen)&&o.cen.length?o.cen.slice(0,2):[o];S={cen:l.map(limpar),cur:l[o.cur]?o.cur:0,view:o.view==='m'?'m':'a',b:{...zero().b,...(o.b||{})}};if(!Array.isArray(S.b.meus))S.b.meus=[];if(!S.b.pr||typeof S.b.pr!=='object')S.b.pr={};if(!S.b.cart||typeof S.b.cart!=='object')S.b.cart={};if(!S.b.loc||typeof S.b.loc!=='object')S.b.loc={};if(!Array.isArray(S.b.cmp))S.b.cmp=zero().b.cmp}
  fill();aba();cotacoes();ligar();if(S.b.cd){$('cq').value=S.b.cd.q||'';$('cv').value=S.b.cd.v||''}const ro=new ResizeObserver(draw);ro.observe($('svg'));new ResizeObserver(projecao).observe($('hsv'))}
const hot=window.claude?.hot; hot?.snapshot?.(()=>S);
if(hot?.ready)hot.ready(start);else start(hot?.data);
}
