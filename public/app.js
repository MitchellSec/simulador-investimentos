{
/* ---------- estado ---------- */
const $=i=>document.getElementById(i), KEY='juros-v1', IDS=['ini','ap','tx','txu','pz','pzu','rj','inf','meta','ir','nome'];
const NOVO={modo:'total',ini:'0,00',ap:'300,00',tx:'10',txu:'a',pz:'10',pzu:'a',rj:'',inf:'',meta:'50.000,00',ir:'0',hist:'0',nome:'Cenário A',anos:{}};
const zero=()=>({cen:[structuredClone(NOVO)],cur:0,view:'a',b:{sel:'MXRF11',bini:'1.000,00',bapo:'300,00',banos:'10',bval:'',bq:'100,00',bre:true,meus:[],pr:{},cart:{},cd:null,loc:{},cmp:['MXRF11','GARE11','KNCR11']}});
let S=zero(), C=S.cen[0], R=null, T=[], TEM={vale:0,fii:0,jur:0,por:{},ok:false}; // TEM: resumo da carteira, atualizado por carteira()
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
// Com login, os registros vão para a conta. Sem login, ficam na aba (sessionStorage) e somem ao fechar; no aparelho ficam só as simulações.
// ANT: registros que este navegador já tinha guardado antes dessa regra. Continuam lá até a pessoa entrar e trazer.
let ANT={loc:{},cart:{}}; const convidado=()=>gTem()&&!perfil;
function save(){
  if(!convidado()){try{localStorage.setItem(KEY,JSON.stringify(S))}catch{} return}
  try{sessionStorage.setItem(KEY,JSON.stringify({loc:S.b.loc,cart:S.b.cart,tr:S.b.tr}))}catch{}
  try{localStorage.setItem(KEY,JSON.stringify({...S,b:{...S.b,...ANT,tr:undefined}}))}catch{}
}
const nomeDe=k=>(S.cen[k].nome||'').trim()||'Cenário '+'AB'[k];

/* ---------- um cenário -> resultado ou erro ---------- */
function avaliar(c){
  const bad={}, n=(id,max,taxa,obr)=>{const v=ler(c[id],taxa);
    if(v==null){if(obr)bad[id]=1;return 0} if(isNaN(v)||v>max){bad[id]=1;return 0} return v};
  const M=c.modo, ja=jaDe(c.hist), ini=n('ini',1e9)+ja, tx=n('tx',c.txu==='c'?300:c.txu==='a'?200:20,1,1), rj=n('rj',100,1), inf=n('inf',100,1);
  const meta=M==='total'?0:n('meta',1e12,0,1); if(M!=='total'&&!meta) bad.meta=1;
  let ap=M==='aporte'?0:n('ap',1e8), meses=MAX;
  if(M!=='prazo'){const pz=n('pz',c.pzu==='a'?60:MAX,1,1); meses=Math.round(c.pzu==='a'?pz*12:pz); if(meses<1)bad.pz=1}
  let anos=bad.pz?0:Math.ceil(meses/12); const lim=anos, por={}; let badY=0;
  for(const a in c.anos) if(+a<anos){const v=ler(c.anos[a]); if(v==null)continue; if(isNaN(v)||v>1e8)badY=+a+1; else por[a]=v}
  let erro=bad.pz?'Informe um prazo de até 60 anos (720 meses).':bad.tx?`Informe a taxa, até ${c.txu==='c'?'300% do CDI':c.txu==='a'?'200% ao ano':'20% ao mês'}.`:bad.meta?'Informe quanto você quer juntar.':Object.keys(bad).length?'Confira o campo marcado: use só números, como 1.500,00.':badY?`Confira o reajuste do ano ${badY}: use só números, como 800,00.`:'';
  if(!erro&&c.txu==='c'&&!TX) erro='Ainda não consegui buscar o CDI. Informe a taxa ao ano ou recarregue a página.';
  if(erro) return {erro,bad,lim};
  const i=c.txu==='m'?tx/100:Math.pow(1+(c.txu==='c'?cdiAno(tx):tx)/100,1/12)-1, ir=c.ir==='1';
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
const chavesDe=o=>Object.keys(o).filter(a=>/^\d+$/.test(a)&&+a>0).map(Number).sort((a,b)=>a-b), chaves=()=>chavesDe(C.anos);
function livre(o,anos){const k=chavesDe(o),d=k.length?k.at(-1)+1:1;if(d<anos)return d;for(let a=1;a<anos;a++)if(!k.includes(a))return a;return 0}
// linhas "A partir do ano X, investir Y". p: '' em Juros, '-r' em CDB e '-b' em Fundos
const sig={}; let nAnos=0;
function years(p,V,anos){
  if(!anos) return; const k=chavesDe(V), s=anos+'|'+k;
  if(s!==sig[p]){ sig[p]=s;
    $('yrs'+p).innerHTML=k.map(a=>{let o='';for(let y=1;y<Math.max(anos,a+1);y++)if(y===a||(y<anos&&!k.includes(y)))o+=`<option value="${y}"${y===a?' selected':''}>Ano ${y+1}</option>`;
      return `<div class="yr"><div><label for="s${p}${a}">A partir do</label><div class="f"><select id="s${p}${a}" data-y="${a}">${o}</select></div></div><div><label for="y${p}${a}">Investir por mês</label><div class="f"><span>R$</span><input id="y${p}${a}" data-a="${a}" inputmode="decimal" autocomplete="off" placeholder="800,00"></div></div><button type="button" class="lnk" data-x="${a}" aria-label="Remover reajuste do ano ${a+1}">×</button>${a>=anos?'<p class="hint">Fora do prazo escolhido, não entra na conta.</p>':''}</div>`}).join('');
    k.forEach(a=>$('y'+p+a).value=V[a]);
  }
  k.forEach(a=>$('y'+p+a).parentNode.classList.toggle('bad',Number.isNaN(ler(V[a]))));
  $('add'+p).disabled=!livre(V,anos); $('add'+p).textContent=k.length?'+ Adicionar outro reajuste':'Adicionar reajuste';
}
// reajuste anual de CDB (r), Fundos (b), meta (o) e projeção da carteira (h): fica em S.b.aj
const AJ={r:{anos:0,roda:()=>rendaFixa()},b:{anos:0,roda:()=>bolsa()},o:{anos:0,roda:()=>ajMeta()},h:{anos:0,roda:()=>projecao()}};
// quanto viram os depósitos do fim de cada mês (A: valor por ano)
const futuro=(A,i,m)=>{let t=0;for(let k=0;k<m;k++)t=t*(1+i)+A[Math.floor(k/12)];return t};
function ajE(k){const j=S.b.aj&&typeof S.b.aj==='object'?S.b.aj:S.b.aj={}; let o=j[k]; if(!o||typeof o!=='object')o=j[k]={}; if(typeof o.rj!=='string')o.rj=''; if(!o.anos||typeof o.anos!=='object')o.anos={}; return o}
function ajuste(k,ap,anos){ // mostra o bloco e devolve o aporte de cada ano, ou o erro
  const o=ajE(k), rj=ler(o.rj,1)??0, ruim=isNaN(rj)||rj>100, por={}; let badY=0; AJ[k].anos=anos; years('-'+k,o.anos,anos);
  for(const a of chavesDe(o.anos)) if(a<anos){const v=ler(o.anos[a]); if(v==null)continue; if(isNaN(v)||v>1e8)badY=a+1; else por[a]=v}
  const p=$('ajp-'+k); if(document.activeElement!==p)p.value=o.rj; p.closest('.f').classList.toggle('bad',ruim); p.setAttribute('aria-invalid',ruim);
  const n=Object.keys(por).length, erro=ruim?'Informe um reajuste de até 100% ao ano.':badY?`Confira o reajuste do ano ${badY}: use só números, como 800,00.`:'';
  $('aje-'+k).textContent=erro; if(erro)$('aj-'+k).open=true;
  $('ajo-'+k).textContent=erro?'':[rj>0?pct(rj)+' ao ano':'',n?n+(n>1?' valores':' valor'):''].filter(Boolean).join(' · ');
  const A=erro?[]:aportesPorAno(ap,por,rj/100,Math.max(1,anos)); return {erro,A,muda:A.some(v=>v!==ap)};
}
Object.keys(AJ).forEach(k=>{const D=$('aj-'+k), vai=()=>{AJ[k].roda();save()};
  D.addEventListener('input',e=>{e.stopPropagation(); const t=e.target,o=ajE(k),y=t.dataset.y,a=t.dataset.a;
    if(y){const v=o.anos[y];delete o.anos[y];o.anos[t.value]=v;vai();$(`s-${k}${t.value}`).focus();return}
    if(a)o.anos[a]=t.value; else o.rj=t.value; vai()});
  D.addEventListener('focusout',e=>{const a=e.target.dataset?.a,o=ajE(k); if(a==null||!(a in o.anos))return; const v=ler(e.target.value); if(v==null||isNaN(v))return; o.anos[a]=e.target.value=num(v); save()});
  D.addEventListener('click',e=>{const x=e.target.dataset?.x,o=ajE(k);
    if(e.target.id==='add-'+k){const a=livre(o.anos,AJ[k].anos);if(!a)return;o.anos[a]='';vai();$(`y-${k}${a}`).focus()}
    else if(x){const v=o.anos[x];delete o.anos[x];vai();$('add-'+k).focus();avisa('Reajuste removido.',()=>{ajE(k).anos[x]=v;sig['-'+k]='';vai()})}});
});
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
    $('when').textContent=`Valor ${R.ir?'líquido':'final'} em ${prazo(R.meses)}`; $('tot').textContent=brl(f.liq);
    if(R.muda&&Math.abs(d)>=.005) g=`São ${brl(Math.abs(d))} a ${d>0?'mais':'menos'} do que mantendo ${brl(R.ap)} por mês até o fim. Desse valor, ${brl(Math.abs(f.investido-R.ini-R.ap*R.meses))} ${d>0?'saem do seu bolso':'ficam no seu bolso'}.`;
  } else if(M==='aporte'){
    $('when').textContent=`Aporte para ter ${brl(R.meta)} em ${prazo(R.meses)}`; $('tot').textContent=brl(R.ap);
    g=R.sobra?'Você chega lá mesmo sem aporte no começo.':Object.keys(R.por).length?'Esse é o valor do começo. Depois valem os reajustes que você definiu.':R.rj?`Esse é o valor do primeiro ano, que sobe ${pct(R.rj)} a cada ano.`:'';
  } else {
    $('when').textContent=`Prazo para juntar ${brl(R.meta)}`; $('tot').textContent=prazo(R.meses);
    g=R.muda?`Começando com ${brl(R.ap)} por mês e aplicando os reajustes.`:`Investindo ${brl(R.ap)} por mês.`;
  }
  if(R.ja){const b=R.ja*Math.pow(1+R.i,R.meses), v=b-(R.ir?(b-R.ja)*aliquota(R.meses):0); g+=(g?' ':'')+`Os ${brl(R.ja)} que você já tem viram ${brl(v)} desse total.`}
  $('gain').textContent=g;
  const q=[...(R.ja?[['Já tem guardado',brl(R.ja),'--ja'],['Dinheiro novo',brl(f.investido-R.ja),'--mint']]:[]),['Total investido',brl(f.investido),R.ja?'':'--mint'],['Juros ganhos',brl(f.ganho),'--lime']];
  if(R.ir) q.push([`Imposto (${pct(f.ganho>0?Math.round(f.imp/f.ganho*1e4)/100:0)} dos juros)`,'− '+brl(f.imp)]);
  if(M!=='total') q.push([R.ir?'Valor final líquido':'Valor final',brl(f.liq)]);
  if(R.inf) q.push(['Em dinheiro de hoje',brl(f.real)]);
  if(C.txu==='c') q.push(['Equivale a',taxaTxt(cdiAno(R.tx),2)+' ao ano']);
  q.push(['Taxa mensal',pct(R.i*100)]);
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
  D.forEach((d,i)=>{const cx=l+sl*(i+.5),x=cx-bw/2,y0=y(0),yi=y(d.investido),ys=y(d.saldo),r=0,gap=yi-ys>4&&y0-yi>4?2:0;
    const bar=(a,z,c,rd)=>z-a<.5?'':`<path fill="var(${c})" d="M${x} ${z}V${a+Math.min(rd,z-a)}q0 ${-Math.min(rd,z-a)} ${rd} ${-Math.min(rd,z-a)}H${x+bw-rd}q${rd} 0 ${rd} ${Math.min(rd,z-a)}V${z}Z"/>`;
    const yj=y(R.ja),gj=R.ja&&yj-yi>4?2:0;
    o+=`<g data-b="${i}">`+(R.ja?bar(yj,y0,'--ja',yj-yi<.5&&yi-ys<.5?r:0):'')+bar(yi,R.ja?yj-gj:y0,'--mint',yi-ys<.5?r:0)+bar(ys,yi-gap,'--lime',r)+'</g>';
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
  const q=[['Por mês',d.aporte],...(R.ja?[['Já tinha',R.ja],['Dinheiro novo',d.investido-R.ja]]:[['Investido',d.investido]]),['Juros',d.ganho],['Total',d.saldo]]; if(R.ir) q.push(['Sem imposto',d.liq]);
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
  const L=[...(a.ja||b.ja?[['Já tem guardado',p=>p.ja?brl(p.ja):'Não somado']]:[]),['Aporte no começo',p=>brl(p.ap)+' por mês'],['Taxa mensal',p=>pct(p.i*100)],['Prazo',p=>prazo(p.meses)],['Total investido',p=>brl(p.f.investido)],['Juros ganhos',p=>brl(p.f.ganho)],['Imposto de renda',p=>p.ir?brl(p.f.imp):'Não descontado'],['Valor final',p=>brl(p.f.liq)]];
  if(a.inf||b.inf) L.push(['Em dinheiro de hoje',p=>p.inf?brl(p.f.real):'Sem inflação informada']);
  $('ct').innerHTML=`<thead><tr><th scope="col"></th>${P.map((_,k)=>`<th scope="col">${esc(nomeDe(k))}</th>`).join('')}</tr></thead><tbody>${L.map(([l,f])=>`<tr><td>${l}</td><td>${f(a)}</td><td>${f(b)}</td></tr>`).join('')}</tbody>`;
}
// O que somar: uma letra por tipo de investimento. '1' é tudo, '0' é nada.
const TIPOS={c:'CDB ou caixinha',l:'LCI ou LCA',t:'Tesouro Selic',p:'Poupança',j:'Outros em juros compostos',f:'Fundos imobiliários',a:'Ações e ETFs'}, FIXA='cltpj', TODOS=FIXA+'fa', letras=(h,s=TODOS)=>[...s].filter(k=>h==='1'||String(h).includes(k));
const jaDe=(h,s)=>Math.round(letras(h,s).reduce((t,k)=>t+(TEM.por[k]||0),0)*100)/100;
const liga=(h,k,v)=>letras(h).filter(x=>x!==k).concat(v?k:[]).join('')||'0';
// caixas de seleção usadas na aba Juros (tudo) e na aba CDB (só renda fixa): aparece só o que a pessoa tem
function escolhas(h,onde,s=TODOS){
  if(!TEM.ok) return '<p class="hint">Carregando seus registros…</p>'; const tem=[...s].filter(k=>TEM.por[k]>0);
  if(!tem.length) return `<p class="hint">${s===TODOS?'Você ainda não registrou nada.':'Você ainda não registrou CDB nem outra renda fixa.'} <a href="#carteira">Registrar o que já tenho</a></p>`;
  return `<div class="esc">${tem.map(k=>`<label><input type="checkbox" data-${onde}="${k}"${letras(h).includes(k)?' checked':''}><span>${TIPOS[k]}</span><b>${brl(TEM.por[k])}</b></label>`).join('')}</div><p class="hint">Só o que você marcar entra no começo da simulação e passa a render à taxa escolhida. <a href="#carteira">Ver minha carteira</a></p>`;
}
function jaTenho(){
  const k=C.hist+'|'+TEM.ok+JSON.stringify(TEM.por); if($('jtb').dataset.k!==k){$('jtb').dataset.k=k;const a=document.activeElement?.dataset?.jx;$('jtb').innerHTML=escolhas(C.hist,'jx');if(a)$('jtb').querySelector(`[data-jx=${a}]`)?.focus()}
}
function render(){
  C=S.cen[S.cur]; controles(); jaTenho(); const nr=chaves().filter(a=>ler(C.anos[a])!=null).length; $('ob1').textContent=TEM.ok&&jaDe(C.hist)?brl(jaDe(C.hist)):''; $('ob2').textContent=nr?nr+(nr>1?' reajustes':' reajuste'):''; $('ob3').textContent=[ler(C.rj,1)>0?pct(ler(C.rj,1)):'',ler(C.inf,1)>0?'inflação '+pct(ler(C.inf,1)):''].filter(Boolean).join(' · '); const v=avaliar(C);
  IDS.forEach(i=>{const e=$(i);if(e.tagName==='INPUT'){e.closest('.f').classList.toggle('bad',!!v.bad[i]);e.setAttribute('aria-invalid',!!v.bad[i])}});
  $('err').textContent=v.erro; nAnos=v.lim||nAnos; years('',C.anos,v.lim);
  if(!v.erro){R=v.R;results();draw();table()}
  comparar(); save();
}
function fill(){C=S.cen[S.cur];sig['']='';IDS.forEach(i=>$(i).value=C[i]);render();dizBase()}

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
function rotulo(){const t=claro()?'Mudar para o tema escuro':'Mudar para o tema claro';for(const i of ['cor','lgcor']){$(i).setAttribute('aria-label',t);$(i).title=t}document.querySelector('meta[name=theme-color]')?.setAttribute('content',claro()?'#0c5c3c':'#0b4a31')}
function poeCor(c){if(c)document.documentElement.dataset.cor='claro';else delete document.documentElement.dataset.cor;rotulo();gBotoes();if(NAT)NAT('cor',{claro:c})}
$('cor').onclick=$('lgcor').onclick=()=>{const c=!claro();try{localStorage.setItem('juros-cor',c?'claro':'escuro')}catch{}poeCor(c)}; rotulo();
// sem escolha feita aqui, acompanha o aparelho, inclusive quando ele troca sozinho à noite
matchMedia('(prefers-color-scheme: light)').addEventListener('change',e=>{let s=null;try{s=localStorage.getItem('juros-cor')}catch{} if(!s)poeCor(e.matches)});

/* ---------- taxas de hoje e comparação ---------- */
let TX=null;
async function taxas(){
  try{TX=await (await fetch('taxas.json',{cache:'no-store'})).json()}catch{}
  if(gTem()) try{const r=await fetch('api/taxas');if(r.ok){const j=await r.json();if(j.cdi>0&&j.selic>0&&j.poupanca>0)TX={...j,cdiMes:{...TX?.cdiMes,...j.cdiMes}}}}catch{}
  poeAnos(TX?.minimo,TX?.inpcAno); if(trE().t) trab();
  taxasOk=true; if(!(TX?.cdi>0)){TX=null;$('txh').textContent='';return rendaFixa()}
  $('txh').innerHTML=[['CDI',taxaTxt(TX.cdi,2),'ao ano'],['Selic',taxaTxt(TX.selic,2),'ao ano'],['Poupança',taxaTxt(TX.poupanca,4),'ao mês']].map(([n,v,p])=>`<span>${n}<b>${v}</b>${p}</span>`).join('')+`<small>${esc(TX.fonte)}, ${dia(TX.consultado)}</small>`;
  rendaFixa(); if(S.cen.some(c=>c.txu==='c')) render(); if(pronto){evolucao();objetivo()}
}
const taxaTxt=(v,c)=>v.toLocaleString('pt-BR',{maximumFractionDigits:c})+'%';
// 110% do CDI: a porcentagem vale sobre a taxa de cada dia útil, depois acumula no ano (252 dias)
const cdiAno=q=>(Math.pow(1+(Math.pow(1+TX.cdi/100,1/252)-1)*q/100,252)-1)*100;
// gráfico de barras empilhadas com dica ao tocar: usado na aba CDB e no histórico
const PG={};
function pilha(id,tid,D,K,eixo){
  const svg=$(id),W=svg.clientWidth,H=svg.clientHeight; if(!W||!D.length) return; const l=64,b=30,t=10,w=W-l,h=H-b-t,tot=d=>K.reduce((a,[k])=>a+Math.max(0,d[k]),0),max=Math.max(...D.map(tot),.01);
  const raw=max/4,p=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].map(x=>x*p).find(x=>x>=raw*(1-1e-9)),top=Math.ceil(max/st-1e-9)*st,y=v=>t+h-v/top*h,sl=w/D.length,bw=Math.min(sl*.72,56),larg=Math.max(...D.map(d=>d.n.length))*7+10,ev=Math.max(1,Math.ceil(larg/sl)); let o='';
  for(let v=0;v<=top+st/2;v+=st) o+=`<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-10}" y="${y(v)+4}" text-anchor="end">${v<100&&st%1?num(v):short(v)}</text>`;
  D.forEach((d,i)=>{const cx=l+sl*(i+.5),x=cx-bw/2; let a=0; const vis=K.filter(([k])=>d[k]>0&&y(0)-y(d[k])>=.5), ult=vis.at(-1); o+='<g>';
    vis.forEach(q=>{const y0=y(a)-(a?2:0),y1=y(a+d[q[0]]),alt=Math.max(1,y0-y1),r=q===ult?0:0; a+=d[q[0]]; o+=`<path fill="var(${q[2]})" d="M${x} ${y0}V${y0-alt+r}q0 ${-r} ${r} ${-r}H${x+bw-r}q${r} 0 ${r} ${r}V${y0}Z"/>`}); o+='</g>';
    if((D.length-1-i)%ev===0) o+=`<text x="${cx}" y="${H-6}" text-anchor="middle">${d.n}</text>`});
  svg.innerHTML=o+`<text x="0" y="${H-6}">${eixo}</text>`; svg.setAttribute('viewBox',`0 0 ${W} ${H}`); $(tid).hidden=true; const novo=!PG[id]; PG[id]={l,sl,D,K,W,tot}; if(!novo) return;
  const some=()=>{$(tid).hidden=true;svg.querySelectorAll('g').forEach(g=>g.style.opacity=1)}, mostra=e=>{const g=PG[id],i=Math.floor((e.clientX-svg.getBoundingClientRect().left-g.l)/g.sl),d=g.D[i],T=$(tid); if(!d) return some(); svg.querySelectorAll('g').forEach((q,k)=>q.style.opacity=k===i?1:.55);
    T.innerHTML=`<b>${d.t}</b>`+[...g.K.filter(([k])=>d[k]>0).map(([k,n])=>[n,d[k]]),['Total',g.tot(d)]].map(([a,v])=>`<div><span>${a}</span><b>${brl(v)}</b></div>`).join(''); T.hidden=false; const cx=g.l+g.sl*(i+.5); T.style.left=Math.max(0,Math.min(g.W-230,cx>g.W/2?cx-g.sl/2-238:cx+g.sl/2+8))+'px'};
  svg.addEventListener('pointermove',mostra);svg.addEventListener('pointerdown',mostra);svg.addEventListener('pointerleave',some);
}
// aba CDB: estado em S.b.rf
const RF0={h:'0',t:'cdb',cdb:'110',lci:'90',ri:'1.000,00',ra:'300,00',rp:'5',rpu:'a'}, rfE=()=>S.b.rf={...RF0,...(S.b.rf||{})}, RN={cdb:'CDB',lci:'LCI ou LCA',tes:'Tesouro Selic',pou:'Poupança'};
const RQ={cdb:[100,110,120],lci:[85,90,95]}, mesDaTaxa=a=>Math.pow(1+a/100,1/12)-1;
const impRf=(t,ini,A,i,m)=>t==='cdb'||t==='tes'?imposto(ini,A,i,m):t==='lci'?impostoLci(ini,A,i,m,hoje()):0;
function rfConta(t,q,ini,A,meses){ // A: aporte de cada ano. Valor final já sem imposto e custódia
  const i=t==='pou'?TX.poupanca/100:mesDaTaxa(t==='tes'?TX.selic:cdiAno(q)), s=simular({inicial:ini,aportes:A,taxaMes:i,meses,inflacao:0,ir:false}).at(-1), imp=impRf(t,ini,A,i,meses), cus=t==='tes'?custodia(ini,A,i,meses):0;
  return {A,v:s.saldo-imp-cus,inv:s.investido,juros:s.ganho,imp,cus,i};
}
function rfCampos(){const e=rfE();['ri','ra','rp','rpu'].forEach(k=>$(k).value=e[k]);$('rq').value=e[e.t]||'';}
// tabelas com "Ano a ano" e "Mês a mês": a escolha de cada uma fica em S.b.tv
const vista=(k,p)=>{const v=S.b.tv?.[k]||p;document.querySelectorAll(`[data-tv=${k}]`).forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));return v==='m'};
const poeTab=(id,T)=>$(id).innerHTML=`<thead><tr>${T[0].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${T.slice(1).map(l=>`<tr>${l.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>`;
let rfTab=null;
function tabRf(t,ini,x,L){ // só monta aberta: em prazos longos são até 720 linhas
  const mes=vista('r','a'); if(!$('rfd').open) return;
  const imp=t!=='pou', cus=t==='tes', at=L.filter((l,i)=>mes||l.m%12===0||i===L.length-1);
  poeTab('rtb',[[mes?'Mês':'Ano','Aporte por mês',mes?'Juros do mês':'Juros do ano','Total investido','Total em juros',...(imp?['Saldo bruto','Imposto no resgate']:[]),...(cus?['Custódia']:[]),imp?'Saldo líquido':'Saldo'],
    ...at.map((l,k)=>{const i=impRf(t,ini,x.A,x.i,l.m),c=cus?custodia(ini,x.A,x.i,l.m):0;return [mes||l.m%12===0?(mes?l.m:l.m/12):`Mês ${l.m}`,brl(l.aporte),brl(l.ganho-(k?at[k-1].ganho:0)),brl(l.investido),brl(l.ganho),...(imp?[brl(l.saldo),brl(i)]:[]),...(cus?[brl(c)]:[]),brl(l.saldo-i-c)]})]);
}
$('rfd').addEventListener('toggle',()=>rfTab?.());
function rendaFixa(){
  const e=rfE(), pct=e.t==='cdb'||e.t==='lci'; document.querySelectorAll('[data-rt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.rt===e.t)); $('rqb').hidden=!pct;
  if(pct){const q=ler(e[e.t],1);$('oq').innerHTML=RQ[e.t].map(x=>`<button type="button" class="lnk" data-q="${x}" aria-pressed="${q===x}">${x}%</button>`).join('')}
  const k=e.h+'|'+TEM.ok+JSON.stringify(TEM.por); if($('rjb').dataset.k!==k){$('rjb').dataset.k=k;const a=document.activeElement?.dataset?.rx;$('rjb').innerHTML=escolhas(e.h,'rx',FIXA);if(a)$('rjb').querySelector(`[data-rx=${a}]`)?.focus()}
  const ja=jaDe(e.h,FIXA), ini0=ler(e.ri)??0, ini=ini0+ja, ap=ler(e.ra)??0, pz=ler(e.rp,1), meses=Math.round(e.rpu==='a'?pz*12:pz), a=ler(e.cdb,1), b=ler(e.lci,1), ruim=x=>!(x>0)||x>300;
  const J=ajuste('r',isNaN(ap)?0:ap,meses>=1&&meses<=720?Math.ceil(meses/12):0);
  const erro=!TX?'Não consegui buscar as taxas. Recarregue a página.':isNaN(ini)||isNaN(ap)||ini0>1e9||ap>1e8?'Confira os valores: use só números, como 1.500,00.':!(meses>=1&&meses<=720)?'Informe um prazo de até 60 anos.':pct&&ruim(e.t==='cdb'?a:b)?'Informe a porcentagem do CDI, como 100 ou 92,5.':'';
  $('rfe').textContent=TX||taxasOk?erro:''; $('rfr').hidden=$('rfd').hidden=$('rfx').hidden=!!(erro||J.erro); if(erro||J.erro) return;
  const qa=ruim(a)?100:a, qb=ruim(b)?90:b, x=rfConta(e.t,e.t==='cdb'?qa:qb,ini,J.A,meses);
  $('rw').textContent=`Valor ${x.imp?'líquido':'final'} em ${prazo(meses)}`; $('rt').textContent=brl(x.v);
  const dj=J.muda?x.v-rfConta(e.t,e.t==='cdb'?qa:qb,ini,J.A.map(()=>ap),meses).v:0;
  $('rg').textContent=Math.abs(dj)>=.005?`São ${brl(Math.abs(dj))} a ${dj>0?'mais':'menos'} do que mantendo ${brl(ap)} por mês até o fim.`:'';
  $('ob4').textContent=ja?brl(ja):'';
  $('rff2').innerHTML=[...(ja?[['Já tem guardado',brl(ja),'--ja'],['Dinheiro novo',brl(x.inv-ja),'--mint']]:[['Total investido',brl(x.inv),'--mint']]),['Juros ganhos',brl(x.juros),'--lime'],...(x.imp?[['Imposto','− '+brl(x.imp)]]:[]),...(x.cus>=.005?[['Custódia','− '+brl(x.cus)]]:[]),['Equivale a',taxaTxt((Math.pow(1+x.i,12)-1)*100,2)+' ao ano']].map(([l,v,c])=>`<div><span>${c?`<i style="background:var(${c})"></i>`:''}${l}</span><b>${v}</b></div>`).join('');
  const S2=simular({inicial:ini,aportes:x.A,taxaMes:x.i,meses,inflacao:0,ir:false}), por=meses<=24?1:12, D=S2.filter((l,i)=>(i+1)%por===0||i===meses-1).map(l=>({n:por===1?String(l.m):String(Math.ceil(l.m/12)),t:por===1?`Mês ${l.m}`:l.m%12?`Mês ${l.m}`:`Fim do ano ${l.m/12}`,ja,novo:l.investido-ja,jur:l.ganho}));
  pilha('rsv','rtip',D,[['ja','Já tinha','--ja'],['novo',ja?'Dinheiro novo':'Investido','--mint'],['jur','Juros','--lime']],por===1?'Mês':'Ano');
  rfTab=()=>tabRf(e.t,ini,x,S2); rfTab();
  const L=[['cdb',`${taxaTxt(qa,2)} do CDI, com imposto`,qa],['lci',`${taxaTxt(qb,2)} do CDI, ${hoje()<LCI_DESDE?'5% de imposto a partir de 2027':'com 5% de imposto'}`,qb],['tes',`${taxaTxt(TX.selic,2)} ao ano, com imposto`],['pou',`${taxaTxt(TX.poupanca,4)} ao mês, sem imposto`]].map(([t,d,q])=>[t,d,rfConta(t,q,ini,J.A,meses)]).sort((m,n)=>n[2].v-m[2].v), m=L[0], u=L.at(-1);
  $('ow').textContent=m[2].v-u[2].v<.005?'Informe um valor para comparar.':`${RN[m[0]]} rende ${brl(m[2].v-u[2].v)} a mais que ${u[0]==='pou'?'a poupança':RN[u[0]]} em ${prazo(meses)}.`;
  $('ob').innerHTML=L.map(([t,d,f],k)=>`<div class="og${k?'':' m'}"><span>${RN[t]}${t===e.t?' (sua escolha)':''}</span><b>${brl(f.v)}</b><div><i style="width:${m[2].v?f.v/m[2].v*100:0}%"></i></div><small>${d}, rende ${brl(f.v-f.inv)}</small></div>`).join('');
  $('rfq').hidden=!pct; if(pct){const at=e.t==='cdb'?qa:qb, Q=[...new Set([...(e.t==='cdb'?[90,100,110,120,130]:[80,85,90,95,100]),at])].sort((m,n)=>m-n);
    $('rqt').innerHTML=`<thead><tr><th scope="col">${RN[e.t]}</th><th scope="col">Rende</th><th scope="col">Valor final</th></tr></thead><tbody>${Q.map(q=>{const f=rfConta(e.t,q,ini,J.A,meses);return `<tr${q===at?' class="on"':''}><td>${taxaTxt(q,2)} do CDI</td><td>${brl(f.v-f.inv)}</td><td>${brl(f.v)}</td></tr>`}).join('')}</tbody>`}
}
let taxasOk=false;
$('rff').addEventListener('submit',e=>e.preventDefault());
$('rff').addEventListener('input',e=>{const x=rfE(),k=e.target.id;if(e.target.dataset.rx)x.h=liga(x.h,e.target.dataset.rx,e.target.checked);else if(k==='rq')x[x.t]=e.target.value;else x[k]=e.target.value;rendaFixa();save()});
$('rff').addEventListener('focusout',e=>{if(!['ri','ra'].includes(e.target.id))return;const v=ler(e.target.value);if(v!=null&&!isNaN(v)){rfE()[e.target.id]=e.target.value=num(v);save()}});
$('rff').addEventListener('click',e=>{const {rt,q}=e.target.dataset,x=rfE();if(rt)x.t=rt;else if(q)x[x.t]=q;else return;rfCampos();rendaFixa();save()});
$('rgr').onclick=()=>{const e=rfE();vaiPara('inv',()=>{trocaTipo(e.t[0]);modoJ(null);$('jv').value=e.ri;$('jt').value=e.t==='pou'?String(TX.poupanca).replace('.',','):e.t==='tes'?String(TX.selic).replace('.',','):e[e.t];$('jtu').value=e.t==='pou'?'m':e.t==='tes'?'a':'c';abreForm('jf').scrollIntoView({block:'center'});$('jv').focus({preventScroll:true})})};

/* ---------- PDF e compartilhar (só no site) ---------- */
$('pdf').onclick=()=>NAT?NAT('imprimir'):window.print();
const copiaTxt=async t=>{if(NAT)await NAT('copiar',{texto:t});else await navigator.clipboard.writeText(t)};
async function baixa(nome,mime,texto){if(NAT){const r=await NAT('salvar',{nome,mime,texto});return !!r.ok}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([texto],{type:mime}));a.download=nome;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3);return true}
let corAntes=null;
addEventListener('beforeprint',()=>{
  corAntes=document.documentElement.dataset.cor||''; document.documentElement.dataset.cor='claro';
  if(R) $('imp').innerHTML=`<p><strong>Dados da simulação:</strong> valor inicial ${brl(R.ini-R.ja)}${R.ja?`, mais ${brl(R.ja)} já guardados`:''}; ${brl(R.ap)} por mês; ${taxaTxt(R.tx,4)} ${C.txu==='c'?`do CDI (${taxaTxt(cdiAno(R.tx),2)} ao ano)`:C.txu==='a'?'ao ano':'ao mês'}; ${prazo(R.meses)}; ${R.ir?'com':'sem'} desconto de imposto.${Object.keys(R.por).length?' Reajustes: '+Object.entries(R.por).map(([a,v])=>`${brl(v)} a partir do ano ${+a+1}`).join(', ')+'.':''}${R.rj?` Reajuste do aporte de ${pct(R.rj)} ao ano.`:''}${R.inf?` Inflação de ${pct(R.inf)} ao ano.`:''}</p><p>Feita em ${dia(hoje())}. Simulação para estudo, não é recomendação de investimento.</p>`; draw();
});
addEventListener('afterprint',()=>{if(corAntes==null)return;if(corAntes)document.documentElement.dataset.cor=corAntes;else delete document.documentElement.dataset.cor;corAntes=null;draw()});
// O link leva só os campos da calculadora. O que a pessoa tem guardado nunca entra.
const CAMPOS=['modo','ini','ap','tx','txu','pz','pzu','rj','inf','meta','ir'];
const linkSim=()=>{const o={anos:C.anos};CAMPOS.forEach(k=>o[k]=C[k]);return location.origin+location.pathname+'#s='+btoa(JSON.stringify(o)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
function abreLink(){
  const m=location.hash.match(/^#s=([\w-]{10,3000})$/); if(!m) return false; history.replaceState(null,'','#juros-compostos');
  try{const o=JSON.parse(atob(m[1].replace(/-/g,'+').replace(/_/g,'/'))), c={...structuredClone(NOVO),nome:'Compartilhada'};
    for(const k of CAMPOS) if(typeof o[k]==='string'&&/^[\d.,]{0,20}$/.test(o[k])) c[k]=o[k];
    c.modo=['total','aporte','prazo'].includes(o.modo)?o.modo:'total'; c.txu=['m','c'].includes(o.txu)?o.txu:'a'; c.pzu=o.pzu==='m'?'m':'a'; c.ir=o.ir==='1'?'1':'0';
    for(const [a,v] of Object.entries(o.anos||{})) if(/^\d{1,2}$/.test(a)&&+a>0&&+a<60&&/^[\d.,]{1,20}$/.test(v)) c.anos[a]=v;
    S.antes??={cen:S.cen,cur:S.cur}; S.cen=[c]; S.cur=0; return true}catch{return false}
}
const avisoLink=()=>{$('sb').hidden=!S.antes};
$('sbv').onclick=()=>{S.cen=S.antes.cen;S.cur=S.antes.cur;delete S.antes;avisoLink();fill()};
$('sbk').onclick=()=>{delete S.antes;avisoLink();save()};
addEventListener('hashchange',()=>{if(abreLink()){fill();avisoLink();aba()}});
$('shr').onclick=async()=>{const b=$('shr'),url=linkSim(),t=$('when').textContent+': '+$('tot').textContent+'.',diz=x=>{b.textContent=x;setTimeout(()=>b.textContent='Compartilhar',2500)};
  if(R?.ja) return diz2(url);
  try{if(NAT)await NAT('compartilhar',{texto:t+' '+url});else if(navigator.share)await navigator.share({title:'Simulação de investimento',text:t,url});else{await copiaTxt(url);diz('Link copiado')}}catch(e){if(e.name!=='AbortError')diz('Não foi possível')}};
// com o guardado somado, o total revelaria quanto a pessoa tem: vai só o link
async function diz2(url){const b=$('shr');try{if(NAT)await NAT('compartilhar',{texto:url});else if(navigator.share)await navigator.share({title:'Simulação de investimento',url});else{await copiaTxt(url);b.textContent='Link copiado';setTimeout(()=>b.textContent='Compartilhar',2500)}}catch{}}

/* ---------- eventos ---------- */
$('form').addEventListener('submit',e=>e.preventDefault());
$('form').addEventListener('input',e=>{const t=e.target,a=t.dataset.a;
  if(t.dataset.y){const v=C.anos[t.dataset.y];delete C.anos[t.dataset.y];C.anos[t.value]=v;render();$('s'+t.value).focus();return}
  if(t.dataset.jx) C.hist=liga(C.hist,t.dataset.jx,t.checked); else if(a) C.anos[a]=t.value; else C[t.id]=t.value;
  render()});
$('form').addEventListener('focusout',e=>{const t=e.target,a=t.dataset?.a;
  if(!['ini','ap','meta'].includes(t.id)&&a==null) return;
  if(a!=null&&!(a in C.anos)) return;
  const v=ler(t.value); if(v==null||isNaN(v)) return;
  t.value=num(v); if(a) C.anos[a]=t.value; else C[t.id]=t.value; save()});
document.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{C.modo=b.dataset.m;render();dizBase()});
$('add').onclick=()=>{const a=livre(C.anos,nAnos);if(!a)return;C.anos[a]='';render();$('y'+a).focus()};
$('yrs').addEventListener('click',e=>{const x=e.target.dataset.x;if(x){const v=guardaSim();delete C.anos[x];render();$('add').focus();avisa('Reajuste removido.',v)}});
[0,1].forEach(k=>$('c'+k).onclick=()=>{S.cur=k;fill()});
/* voltar: cada coisa aberta vira uma camada; o botão da tela e o voltar do Android fecham a de cima */
const CAM=[]; let pulaPop=false, telaAtual=location.hash, telaAntes=null;
function camada(id,fn){if(CAM.some(c=>c.id===id))return; CAM.push({id,fn,h:location.hash}); try{history.pushState({cam:id},'')}catch{}}
function semCamada(id){const i=CAM.findIndex(c=>c.id===id); if(i<0)return; CAM.splice(i,1); if(history.state?.cam===id){pulaPop=true;history.back()}}
addEventListener('popstate',()=>{if(pulaPop){pulaPop=false;return} const c=CAM.at(-1); if(location.hash!==telaAtual||history.state?.cam||!c||c.h!==location.hash)return; CAM.pop(); c.fn()});
addEventListener('hashchange',()=>{telaAntes=telaAtual;telaAtual=location.hash});
document.querySelectorAll('[data-pag]').forEach(b=>b.onclick=()=>{if(telaAntes!=null&&telaAntes!==location.hash&&!history.state?.cam)history.back();else location.hash='inicio'});
/* aviso com desfazer, para toque sem querer */
let avT; function avisa(txt,volta){const e=$('avz'),b=e.lastElementChild; clearTimeout(avT); b.textContent='Desfazer'; e.firstElementChild.textContent=txt; e.hidden=false; const fim=()=>{e.hidden=true};
  b.onclick=async()=>{clearTimeout(avT);b.disabled=true;try{await volta();fim()}catch{e.firstElementChild.textContent='Não consegui desfazer. Tente de novo.';avT=setTimeout(fim,8000)}b.disabled=false}; avT=setTimeout(fim,8000)}
const guardaSim=()=>{const f=structuredClone({cen:S.cen,cur:S.cur,view:S.view});return()=>{S={...S,...structuredClone(f)};fill()}};
const umSo=()=>{if(S.cen.length<2)return;const v=guardaSim();S.cen=[S.cen[0]];S.cur=0;fill();avisa('Comparação fechada.',v)};
$('cenv').onclick=()=>{umSo();semCamada('cen');$('form').scrollIntoView({block:'start'})};
$('cmp').onclick=()=>{camada('cen',umSo);S.cen.push({...structuredClone(C),nome:'Cenário B'});S.cur=1;fill();$('nome').focus();$('nome').select()};
$('del').onclick=()=>{const v=guardaSim(),n=nomeDe(S.cur);S.cen.splice(S.cur,1);S.cur=0;fill();semCamada('cen');$('cmp').focus();avisa(`${n} removido.`,v)};
$('rst').onclick=()=>{const v=guardaSim(),a=S.auto,t=S.antes;S={...zero(),b:S.b};fill();baseia();semCamada('cen');avisa('Voltou ao exemplo.',()=>{S.auto=a;if(t)S.antes=t;else delete S.antes;v()})};
document.querySelectorAll('[data-bv]').forEach(b=>b.onclick=()=>{S.b.bv=b.dataset.bv;bolsa();save()});
document.querySelectorAll('[data-tv]').forEach(b=>b.onclick=()=>{const k=b.dataset.tv;S.b.tv={...S.b.tv,[k]:b.dataset.v};({r:()=>rfTab?.(),h:projecao,e:evolucao,g:rendeu})[k]();save()});
const copiaBt=async(b,t)=>{try{await copiaTxt(t);b.textContent='Copiada'}catch{b.textContent='Não foi possível copiar'}setTimeout(()=>b.textContent='Copiar tabela',2000)};
document.querySelectorAll('[data-cp]').forEach(b=>b.onclick=()=>copiaBt(b,[...$(b.dataset.cp).rows].map(l=>[...l.cells].map(c=>c.textContent).join('\t')).join('\n')));
$('va').onclick=()=>{S.view='a';table();save()};
$('vm').onclick=()=>{S.view='m';table();save()};
$('cp').onclick=()=>copiaBt($('cp'),T.map(r=>r.join('\t')).join('\n'));
$('svg').addEventListener('pointermove',tip);$('svg').addEventListener('pointerdown',tip);
$('svg').addEventListener('pointerleave',()=>{$('tip').hidden=true;document.querySelectorAll('#svg g').forEach(g=>g.style.opacity=1)});

/* ---------- bolsa de valores ---------- */
let BD={ativos:[]}, ov={};
const BID=['bini','bapo','banos','bval','bq'], ativos=()=>[...BD.ativos,...S.b.meus.filter(m=>!BD.ativos.some(a=>a.t===m.t))];
const hoje=()=>{const d=new Date();return [d.getFullYear(),d.getMonth()+1,d.getDate()].map(x=>String(x).padStart(2,'0')).join('-')}, dia=x=>String(x).split('-').reverse().join('/');
const meuP=a=>{const v=ler(S.b.pr[a.t]?.bp);return v>0?v:null}, meuD=a=>{const v=ler(S.b.pr[a.t]?.bd);return v!=null&&!isNaN(v)?v:null};
const sel=()=>ativos().find(a=>a.t===S.b.sel)||ativos()[0];
function simularBolsa({preco, d12, inicial, aportes, meses, valorizacao, reinvestir}){
  const dy=d12/preco/12, g=Math.pow(1+valorizacao,1/12); let p=preco, cotas=Math.floor(inicial/p+1e-9), caixa=inicial-cotas*p, recebido=0, investido=inicial;
  const linhas=[{m:0,p,cotas,caixa,recebido,investido,renda:cotas*p*dy,total:inicial}];
  for(let m=1;m<=meses;m++){
    p*=g; const r=cotas*p*dy; recebido+=r; if(reinvestir) caixa+=r;
    const aporte=aportes[Math.floor((m-1)/12)]; caixa+=aporte; investido+=aporte; const c=Math.floor(caixa/p+1e-9); cotas+=c; caixa-=c*p;
    linhas.push({m,p,cotas,caixa,recebido,investido,renda:cotas*p*dy,total:cotas*p+caixa});
  }
  return linhas;
}
const nc=v=>v.toLocaleString('pt-BR'), uni=(a,n)=>a.tipo==='Ação'?(n===1?'ação':'ações'):(n===1?'cota':'cotas');
function lista(){
  $('lista').innerHTML=ativos().map(a=>{const p=meuP(a)??a.p,d=meuD(a)??a.d12;return `<button type="button" class="at" data-t="${esc(a.t)}" aria-pressed="${a.t===sel().t}"><span><b style="color:var(--ink)">${esc(a.t)}</b><span>${esc(a.n||'Adicionado por você')}</span></span><span><b style="color:var(--ink)">${brl(p)}</b><span>${meuP(a)!=null?'<span class="meu">seu preço</span>, ':''}${a.dv&&meuD(a)==null?'≈ ':''}${(d/p*100).toLocaleString('pt-BR',{maximumFractionDigits:1})}% ao ano</span></span></button>`}).join('');
}
function bolsa(){
  compara(); const a=sel(); if(!a) return; ov=S.b.pr[a.t]||{}; lista();
  const base=BD.ativos.some(x=>x.t===a.t);
  $('bem').textContent=ov.em?`Você atualizou em ${dia(ov.em)}. O valor original era ${brl(a.p)}.`:(base?`Preço de ${a.em?quando(a.em):dia(BD.consultado)}. `:'Preço que você cadastrou. ')+'Se estiver desatualizado, digite o valor de hoje.';
  $('bor').hidden=!ov.em; grafB();
  $('bt').textContent='Simular '+a.t; $('bx').hidden=!S.b.meus.some(m=>m.t===a.t)||BD.ativos.some(x=>x.t===a.t); {const md=a.d12/12,baixo=a.ult>0&&a.ult<md*.9&&ov.bd==null;$('bdv').hidden=!baixo;if(baixo)$('bdv').textContent=`O último pagamento (${brl3(a.ult)}) foi menor que a média de 12 meses (${brl3(md)}). A renda pode ficar abaixo da simulação: no ritmo atual, seriam ${brl(a.ult*12)} por ano. Você pode usar esse valor em "Pagou em 12 meses".`}
  const inteiro=a.tipo==='Ação'; document.querySelector('label[for=bp]').textContent=inteiro?'Preço da ação':'Preço da cota';
  const bad={}, n=(id,max,obr,taxa,src=S.b)=>{const v=ler(src[id],taxa);if(v==null){if(obr)bad[id]=1;return 0}if(isNaN(v)||v>max){bad[id]=1;return 0}return v};
  const val=String(S.b.bval||'').trim(), neg=/^[-−]/.test(val), ini=n('bini',1e9), ap=n('bapo',1e8), an=Math.round(n('banos',40,1,1)), vz=n('bval',neg?90:100,0,1,{bval:val.replace(/^[-−]/,'')})*(neg?-1:1);
  const p=ov.bp!=null?n('bp',1e6,1,0,ov):a.p, d=ov.bd!=null?n('bd',1e6,0,0,ov):a.d12; if(!(p>0))bad.bp=1; if(an<1)bad.banos=1; const q=n('bq',1e8);
  for(const i of [...BID,'bp','bd']){$(i).closest('.f').classList.toggle('bad',!!bad[i]);$(i).setAttribute('aria-invalid',!!bad[i])}
  const J=ajuste('b',ap,an>=1&&an<=40&&!bad.banos?an:0);
  $('be').textContent=bad.banos?'Informe um prazo de 1 a 40 anos.':Object.keys(bad).length?'Confira o campo marcado: use só números, como 1.500,00.':''; if(Object.keys(bad).length||J.erro) return;
  const L=simularBolsa({preco:p,d12:d,inicial:ini,aportes:J.A,meses:an*12,valorizacao:vz/100,reinvestir:S.b.bre}), f=L.at(-1), z=L[0], cu=d/12;
  if(q&&cu>0){const c=Math.ceil(q/cu-1e-9);$('bqr').textContent=`Para receber ${brl(q)} por mês hoje, você precisaria de ${nc(c)} ${uni(a,c)}: ${brl(c*p)}.`}else $('bqr').textContent=cu>0?'Informe um valor para ver quantas cotas precisa ter.':'Este fundo não pagou nada em 12 meses.';
  $('bw').textContent=`Renda mensal em ${prazo(an*12)}`; $('btot').textContent=brl(f.renda);
  $('bg').textContent=z.cotas?`Hoje, ${brl(ini)} compram ${nc(z.cotas)} ${uni(a,z.cotas)}, que renderiam cerca de ${brl(z.renda)} por mês.`:ini>0?`${brl(ini)} ainda não compram uma ${uni(a,1)}, que custa ${brl(p)}.`:`Cada ${uni(a,1)} custa ${brl(p)} e renderia cerca de ${brl(cu)} por mês.`;
  $('bfig').innerHTML=[['Preço de 1 cota',brl(p)],['1 cota rende por mês','≈ '+brl3(Math.round(cu*1e4)/1e4)],['Patrimônio no fim',brl(f.total)],['Você investiu',brl(f.investido)],[S.b.bre?'Recebido e reinvestido':'Recebido no período',brl(f.recebido)],[inteiro?'Ações no fim':'Cotas no fim',nc(f.cotas)]].map(([l,v])=>`<div><span>${l}</span><b>${v}</b></div>`).join('');
  const dt=[['Rende ao ano (12 meses)',pct(Math.round(d/p*1e4)/100)]]; if(a.ult)dt.push(['Último pagamento',brl3(a.ult)]); if(a.com)dt.push(['Quem tinha até',a.com]); if(a.pag)dt.push(['Data do pagamento',a.pag]); if(a.vp)dt.push(['Preço sobre patrimônio (P/VP)',(p/a.vp).toLocaleString('pt-BR',{maximumFractionDigits:2})]); if(a.v12!=null)dt.push(['Preço em 12 meses',(a.v12>0?'+':'')+pct(a.v12)]); if(a.seg)dt.push([a.tipo==='Ação'?'Setor':'Tipo de fundo',a.seg]);
  $('bind').innerHTML=dt.map(([l,v])=>`<div><span>${l}</span><b>${esc(v)}</b></div>`).join('');
  const mes=S.b.bv==='m', Y=L.filter(x=>x.m&&(mes||x.m%12===0)), un=mes?'Mês':'Ano', num1=y=>mes?y.m:y.m/12;
  document.querySelectorAll('[data-bv]').forEach(b=>b.setAttribute('aria-pressed',(b.dataset.bv==='m')===mes));
  // no gráfico cabem até 120 barras: prazos longos mostram um mês a cada 2, 3 ou 4
  const salto=Math.ceil(Y.length/120), G=Y.filter((_,i)=>(Y.length-1-i)%salto===0), mx=Math.max(...G.map(y=>y.renda),.01), ev=mes&&Y.length>=24?Math.max(1,Math.round(Math.ceil(Y.length/72)*12/salto)):Math.max(1,Math.ceil(G.length/6)), mostra=i=>(G.length-1-i)%ev===0&&(!mes||i>=ev/2||i===G.length-1);
  const fino=G.length>14, fim='0 0 0 -60px;text-align:right'; $('bbar').classList.toggle('fino',G.length>40); $('bax').classList.toggle('fino',G.length>40);
  $('bbar').innerHTML=G.map((y,i)=>`<div title="${un} ${num1(y)}: ${brl(y.renda)} por mês">${mostra(i)?`<span style="margin:${fino||i===G.length-1?fim:'0 -30px'}">${y.renda<100?num(y.renda):short(Math.round(y.renda))}</span>`:''}<i style="height:${y.renda/mx*85}%"></i></div>`).join('');
  $('bax').innerHTML=G.map((y,i)=>`<span>${mostra(i)?`<b style="margin:${i<G.length-1?'0 -30px':fino?fim:'0'}">${num1(y)}</b>`:''}</span>`).join('');
  $('btb').innerHTML=`<thead><tr>${[un,inteiro?'Ações':'Cotas','Renda por mês','Total investido','Total recebido','Patrimônio'].map(x=>`<th scope="col">${x}</th>`).join('')}</tr></thead><tbody>${Y.map(y=>`<tr><td>${num1(y)}</td><td>${nc(y.cotas)}</td><td>${brl(y.renda)}</td><td>${brl(y.investido)}</td><td>${brl(y.recebido)}</td><td>${brl(y.total)}</td></tr>`).join('')}</tbody>`;
}
const brl3=v=>v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:4});
function campos(){const a=sel();if(!a)return;BID.forEach(i=>$(i).value=S.b[i]||'');$('bre').checked=S.b.bre;const o=S.b.pr[a.t]||{};$('bp').value=o.bp??num(a.p);$('bd').value=o.bd??num(a.d12)}
function escolher(t){S.b.sel=t;campos();bolsa();save()}
/* gráfico do preço, na tela do fundo e no registro de compra */
const HIST=new Map(), PER=[['1 sem',7],['1 mês',31],['3 meses',93],['1 ano',366]]; let perS=93;
async function histDe(t){
  if(!gTem()||!BD.ativos.some(a=>a.t===t)) return [];
  let h=HIST.get(t); if(!h||Date.now()-h.em>18e5){h={em:Date.now(),d:pega('api/historico?t='+t).then(j=>(j.dias||[]).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x[0])&&x[1]>0)).catch(()=>{HIST.delete(t);return []})};HIST.set(t,h)} return h.d;
}
async function grafPreco(id,t){
  const el=$(id); if(el.dataset.t!==t){el.hidden=true;el.dataset.t=t} const H=await histDe(t); if(el.dataset.t!==t) return;
  if(H.length<2){el.hidden=true;return}
  const a=achar(t), ult=H.at(-1), idade=d=>Math.round((new Date(ult[0])-new Date(d))/864e5), P=PER.filter(([,n],i)=>!i||idade(H[0][0])>PER[i-1][1]), per=P.some(x=>x[1]===perS)?perS:P.at(-1)[1];
  const D=H.filter(x=>idade(x[0])<=per), ini=D[0][1], W=Math.max(220,el.parentElement.clientWidth-(id==='gpb'||id==='gpc'?parseFloat(getComputedStyle(el.parentElement).paddingLeft)*2:0)), A=150, v=D.map(x=>x[1]), mn=Math.min(...v), mx=Math.max(...v), fx=mx-mn||mx*.01, X=i=>D.length<2?W/2:4+i*(W-8)/(D.length-1), Y=p=>10+(mx-p)/fx*(A-24);
  const linha=D.map((x,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(x[1]).toFixed(1)}`).join(''), sobe=ult[1]>=ini;
  const txt=(p,d)=>{const dif=p-ini,pc=Math.round(dif/ini*1e4)/100;return `<b class="num">${brl(p)}</b><span class="${dif>=0?'up':'dn'}"><svg class="seta" viewBox="0 0 10 8" width="10" height="8" aria-hidden="true"><path fill="currentColor" d="${dif>=0?'M5 0l5 8H0z':'M5 8L0 0h10z'}"/></svg> ${brl(Math.abs(dif))} (${pct(Math.abs(pc))})</span><span>${d||`em ${PER.find(x=>x[1]===per)[0].replace('sem','semana')}`}</span>`};
  const foco=el.contains(document.activeElement)&&document.activeElement.dataset.pe;
  el.hidden=false; el.classList.toggle('cai',!sobe);
  el.innerHTML=`<p class="gpn">${id==='gpb'?esc(a?.n||t):esc(t)+(a?.n?', '+esc(a.n):'')}</p><p class="gpv">${txt(ult[1])}</p>
<svg width="${W}" height="${A}" viewBox="0 0 ${W} ${A}" role="img" aria-label="Preço de ${esc(t)}: ${brl(ini)} em ${dia(D[0][0])}, ${brl(ult[1])} em ${dia(ult[0])}. Mínimo de ${brl(mn)} e máximo de ${brl(mx)}."><path class="ar" d="${linha}L${X(D.length-1).toFixed(1)} ${A}L${X(0).toFixed(1)} ${A}Z"/><path class="li2" d="${linha}"/><line class="cur" y1="0" y2="${A}" hidden/><circle class="pt" r="5" cx="${X(D.length-1)}" cy="${Y(ult[1])}"/></svg>
<div class="gpd"><span>${dia(D[0][0])}</span><span>${dia(ult[0])}</span></div>
<div class="gpp" role="group" aria-label="Período do gráfico">${P.map(([n,q])=>`<button type="button" data-pe="${q}" aria-pressed="${q===per}">${n}</button>`).join('')}</div>
${a?.em?`<p class="atz">${atz(a.em)}</p>`:''}`;
  if(foco)el.querySelector(`[data-pe="${foco}"]`)?.focus();
  const g=el.querySelector('svg:not(.seta)'), c=g.querySelector('.cur'), pt=g.querySelector('.pt'), tx=el.querySelector('.gpv');
  const vai=e=>{const b=g.getBoundingClientRect(),i=Math.max(0,Math.min(D.length-1,Math.round(((e.clientX-b.left)/b.width*W-4)/(W-8)*(D.length-1)))),x=X(i);c.removeAttribute('hidden');c.setAttribute('x1',x);c.setAttribute('x2',x);pt.setAttribute('cx',x);pt.setAttribute('cy',Y(D[i][1]));tx.innerHTML=txt(D[i][1],dia(D[i][0]))};
  const sai=()=>{c.setAttribute('hidden','');pt.setAttribute('cx',X(D.length-1));pt.setAttribute('cy',Y(ult[1]));tx.innerHTML=txt(ult[1])};
  g.onpointermove=g.onpointerdown=vai; g.onpointerleave=g.onpointercancel=sai;
}
const grafC=()=>{if(!$('carteira').hidden&&$('cf').offsetParent)grafPreco('gpc',$('csel').value)}, grafB=()=>{if(!$('bolsa').hidden)grafPreco('gpb',sel()?.t)};
document.addEventListener('click',e=>{const p=e.target.dataset?.pe;if(p){perS=+p;grafC();grafB()}});
{let w=innerWidth;addEventListener('resize',()=>{if(innerWidth!==w){w=innerWidth;grafC();grafB()}})}
const limpo=j=>{const l=(j?.ativos||[]).map(a=>({...a,t:String(a.t),p:+a.p,d12:+a.d12||0,ult:+a.ult||0,pvp:+a.pvp||0,v12:a.v12==null?null:+a.v12,vp:a.pvp>0?a.p/a.pvp:0})).filter(a=>a.p>0);if(!l.length)throw 0;
  // patrimônio e variação do preço vêm do arquivo: depois de 90 dias somem, para não mostrar número velho
  if(dias(j.consultado,hoje())>90)l.forEach(a=>{a.vp=0;a.v12=null});return l};
async function pega(u){const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw 0;return r.json()}
// Só no site: /api/cotacoes busca o preço no servidor. Se falhar, fica o preço com data do arquivo.
let auto=0;
async function aoVivo(){
  if(!gTem()) return; const K='rendario-precos'; let g={},j=null; prox=null; try{g=JSON.parse(localStorage.getItem(K))||{}}catch{}
  try{j=await pega('api/cotacoes');const d=new Date(j.proxima);if(!isNaN(d)&&Object.keys(j.precos||{}).length)prox=d}catch{}
  // se a busca falhar, vale o último preço recebido neste aparelho, desde que seja mais novo que o da lista
  let n=0; BD.ativos.forEach(a=>{for(const x of [j?.precos?.[a.t],g[a.t]]){const t=new Date(x?.em);if(x?.p>0&&x.p<1e5&&!isNaN(t)&&iso(t)>=BD.consultado){a.p=x.p;a.em=t;g[a.t]={p:x.p,em:x.em};n++;break}}}); auto=n;
  if(n)try{localStorage.setItem(K,JSON.stringify(g))}catch{}
}
// Só no site: rendimentos dos fundos pela B3 (api/dividendos). Se falhar, vale a última resposta deste aparelho e depois o arquivo.
let divEm='';
async function dividendos(){
  if(!gTem()) return; const K='rendario-dividendos'; let g={}; try{g=JSON.parse(localStorage.getItem(K))||{}}catch{}
  const usa=j=>{for(const t in j?.fundos||{}){const f=j.fundos[t];if(f?.d12>0&&f.ult>0)g[t]={...f,em:j.consultado}}}, fora=S.b.meus.filter(m=>!BD.ativos.some(a=>a.t===m.t)).slice(0,10);
  await Promise.all(['api/dividendos',...fora.map(m=>'api/dividendos?t='+m.t)].map(u=>pega(u).then(usa,()=>{})));
  try{localStorage.setItem(K,JSON.stringify(g))}catch{}
  const br=d=>d?d.split('-').reverse().join('/'):''; divEm='';
  for(const a of [...BD.ativos,...fora]){const f=g[a.t],lista=!fora.includes(a); if(!f||!(f.em>=BD.consultado)||f.d12>a.p) continue;
    if(!lista||f.meses>=11)a.d12=f.d12; a.ult=f.ult;a.com=br(f.com);a.pag=br(f.pag); if(lista&&(!divEm||f.em<divEm))divEm=f.em}
}
const hm=d=>d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}), diaDe=d=>{const n=Math.round((new Date(iso(d)+'T12:00')-new Date(hoje()+'T12:00'))/864e5);return n===0?'hoje':n===1?'amanhã':n===-1?'ontem':n>1&&n<7?d.toLocaleDateString('pt-BR',{weekday:'long'}):dia(iso(d))};
const atz=d=>{const x=diaDe(d);return x==='hoje'?`Atualizado às ${hm(d)}`:x==='ontem'?`Atualizado ontem às ${hm(d)}`:`Atualizado em ${dia(iso(d))} às ${hm(d)}`};
let prox=null, proxT=0;
function faixa(){
  const e=BD.ativos.filter(a=>a.em).map(a=>a.em), b=$('bst'); clearTimeout(proxT); $('cat').textContent=e.length?atz(new Date(Math.max(...e))):'';
  if(!BD.ativos.length) return b.textContent='Não foi possível carregar os preços. Adicione um fundo com o preço de hoje.';
  if(!e.length) return b.textContent=`Preços de ${dia(BD.consultado)}. Se mudou, digite o valor de hoje.`;
  const u=new Date(Math.max(...e)), falta=BD.ativos.length-e.length;
  b.textContent=atz(u)+(prox&&prox>new Date()?`, próxima ${diaDe(prox)==='hoje'?'às':diaDe(prox)+' às'} ${hm(prox)}`:'')+(falta?`. ${falta} ${falta>1?'fundos ainda têm':'fundo ainda tem'} o preço de ${dia(BD.consultado)}`:'');
  // com a tela aberta, busca de novo um minuto depois da hora marcada
  if(prox)proxT=setTimeout(()=>{if(!document.hidden)cotacoes()},Math.min(Math.max(prox-Date.now(),0)+6e4,2e9));
}
const quando=t=>t.toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
addEventListener('visibilitychange',()=>{if(!document.hidden&&auto&&(Date.now()-ultima>36e5||prox&&Date.now()>+prox+6e4&&Date.now()-ultima>3e5))cotacoes()});let ultima=0;
async function cotacoes(){ultima=Date.now();
  try{const j=await pega('cotacoes.json');BD={...j,ativos:limpo(j)}}catch{}
  await Promise.all([aoVivo(),dividendos()]);
  // preço digitado antes de uma consulta mais nova deixa de valer
  BD.ativos.forEach(a=>{const o=S.b.pr[a.t];if(o&&o.em<(a.em?iso(a.em):BD.consultado))delete S.b.pr[a.t]});
  faixa();
  $('bfo').textContent=BD.ativos.length?`Fontes: ${auto?`preços da brapi.dev, com atraso de cerca de 30 minutos`:`preços do ${BD.fonte}, de ${dia(BD.consultado)}`}; dividendos ${divEm?`da B3, de ${dia(divEm)}`:`do ${BD.fonte}, de ${dia(BD.consultado)}`}.`:'';
  campos();bolsa();carteira();
}
$('lista').onclick=e=>{const b=e.target.closest('[data-t]');if(b){escolher(b.dataset.t);desliza('bf')}};
function desliza(id){$(id).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})}
$('btr').onclick=()=>{$('bflt').focus({preventScroll:true});desliza('bfl')};
$('bf').addEventListener('submit',e=>e.preventDefault());
$('bf').addEventListener('input',e=>{const t=e.target;if(t.id==='bre')S.b.bre=t.checked;else if(t.id==='bp'||t.id==='bd')S.b.pr[sel().t]={...S.b.pr[sel().t],[t.id]:t.value,em:hoje()};else S.b[t.id]=t.value;bolsa();save()});
$('nab').onclick=()=>{camada('novo',()=>fecha());$('novo').hidden=false;$('nab').hidden=true;$('nt').focus()};
const fecha=()=>{$('novo').reset();$('ne').textContent='';$('novo').hidden=true;$('nab').hidden=false;semCamada('novo')};$('nc').onclick=fecha;
// fundo novo: preenche o que ele pagou em 12 meses, se a pessoa ainda não digitou
$('nt').addEventListener('change',async()=>{const t=$('nt').value.trim().toUpperCase();if(!gTem()||!/^[A-Z]{4}11$/.test(t)||$('nd').value)return;
  try{const f=(await pega('api/dividendos?t='+t)).fundos[t];if(f?.d12>0&&!$('nd').value&&$('nt').value.trim().toUpperCase()===t)$('nd').value=num(f.d12)}catch{}});
$('novo').addEventListener('submit',e=>{e.preventDefault();const t=$('nt').value.trim().toUpperCase(),p=ler($('np').value),d=ler($('nd').value)??0;
  if(!/^[A-Z]{4}11$/.test(t)) return $('ne').textContent='Use o código do fundo, que tem 4 letras e termina em 11, como HGLG11.';
  if(ativos().some(a=>a.t===t)) return $('ne').textContent=t+' já está na lista.';
  if(!(p>0)||isNaN(d)) return $('ne').textContent='Informe o preço e quanto pagou em 12 meses, só com números.';
  S.b.meus.push({t,p,d12:d,tipo:'FII'});fecha();escolher(t);setTimeout(()=>desliza('bf'),150)});
$('bor').onclick=()=>{delete S.b.pr[sel().t];campos();bolsa();save();$('bp').focus()};
$('bf').addEventListener('focusout',e=>{const t=e.target;if(!['bini','bapo','bq','bp','bd'].includes(t.id))return;const v=ler(t.value);if(v==null||isNaN(v))return;t.value=num(v);if(t.id==='bp'||t.id==='bd'){const o=S.b.pr[sel().t];if(o?.[t.id]!=null)o[t.id]=t.value}else S.b[t.id]=t.value;save()});
$('bx').onclick=()=>{const t=S.b.sel,m=[...S.b.meus],p=S.b.pr[t];avisa(`${t} removido da lista.`,()=>{S.b.meus=m;if(p)S.b.pr[t]=p;escolher(t)});delete S.b.pr[S.b.sel];S.b.meus=S.b.meus.filter(m=>m.t!==S.b.sel);escolher(BD.ativos[0]?.t)};
// partes da carteira. "historico" é o endereço antigo
const PARTES={carteira:'inv',historico:'inv',despesas:'desp',evolucao:'evo',extrato:'ext'}, ROTAS={inv:'carteira',desp:'despesas',evo:'evolucao',ext:'extrato'}; let parte='inv';
function vaiPara(p,f){const h=ROTAS[p]||p; if(location.hash==='#'+h){f?.();return} location.hash=h; if(f)setTimeout(f,80)}
function mostraParte(){
  document.querySelectorAll('#carteira [data-g]').forEach(e=>e.hidden=e.dataset.g!==parte);
  document.querySelectorAll('#sub a').forEach(a=>a.toggleAttribute('aria-current',a.hash==='#'+ROTAS[parte]));
}
function aba(){const h=location.hash.slice(1),v=h==='baixar'||h==='sobre'?h:h==='primeiro-salario'?'trilha':h==='trabalhista'?'trab':h==='renda-fixa'||h==='cdb'?'rf':h==='fundos'||h==='bolsa'||h==='comparar-fundos'?'bolsa':PARTES[h]?'carteira':h==='perfil'||h==='metas'?'mper':h==='inicio'?h:'juros'; $('mper').hidden=v!=='mper'; $('sobre').hidden=v!=='sobre'; $('trilha').hidden=v!=='trilha'; if(v==='trilha')trilha(); if(v==='mper')avTela(); $('trab').hidden=v!=='trab'; if(v==='trab')trab(); $('per').toggleAttribute('aria-current',v==='mper'); if(PARTES[h])parte=PARTES[h]; mostraParte(); avisoSem(v); $('tit').textContent={juros:'Juros compostos',rf:'CDB e renda fixa',bolsa:'Fundos imobiliários',carteira:'Minha carteira',mper:'Meu perfil',baixar:'Downloads',sobre:'Sobre',trab:'Trabalhista',trilha:'Primeiro salário',inicio:'Rendário'}[v]; document.documentElement.dataset.tela=v;
  [['inicio','tin'],['juros','ta'],['rf','trf'],['baixar','pdo'],['bolsa','tb2'],['carteira','tc']].forEach(([m,t])=>{$(m).hidden=m!==v;$(t).toggleAttribute('aria-current',m===v)}); $('olho').hidden=!['inicio','carteira','mper','trab','trilha'].includes(v);
  if(v==='bolsa'){const c=h==='comparar-fundos';document.querySelectorAll('#bolsa [data-f]').forEach(e=>e.hidden=(e.dataset.f==='cmp')!==c);document.querySelectorAll('#bsub a').forEach(a=>a.toggleAttribute('aria-current',(a.hash==='#comparar-fundos')===c))}
  miniVe(); if(v==='juros')draw();if(v==='bolsa')grafB();if(v==='carteira'||v==='inicio'||v==='mper')carteira()}
// Sem login dá para testar tudo. O que a pessoa registra vale só até fechar o site, e as telas com registros avisam isso.
function avisoSem(v=document.documentElement.dataset.tela){const e=$('slg'), onde={trilha:'trt',inicio:'iola',carteira:'sub',mper:'qmp'}[v]; e.hidden=!convidado()||!onde; if(!onde)return; if($(onde).nextElementSibling!==e)$(onde).after(e); $('sle').hidden=v==='mper'; $('slt').textContent=APP?'o app':'o site'}
/* olho: troca os valores pessoais por pontos na tela, sem mexer no que está salvo */
let olho=false; try{olho=localStorage.getItem('rendario-olho')==='1'}catch{}
const ORIG=new WeakMap(), PESSOAL=['trilha','inicio','carteira','mper','wr','jtb','rjb','ob1'];
const cobre=t=>t.replace(/R\$[\s\u00a0]*\d[\d.,]*(?:\s(?:mil|mi|bi)\b)?/g,'R$ ••••').replace(/\d[\d.,]*(?=\s(?:cotas|mil|mi|bi)\b)/g,'••').replace(/\b1 cota(?! hoje)\b/g,'•• cota');
function escondeNo(n){
  if(n.nodeType===1){if(n.closest('form')&&!n.closest('.vl')&&!n.querySelector('.vl'))return;const w=document.createTreeWalker(n,4);while(w.nextNode())escondeNo(w.currentNode);return}
  if(n.nodeType!==3||n.parentElement?.closest('option,script')||n.parentElement?.closest('form')&&!n.parentElement.closest('.vl')) return; const t=cobre(n.data); if(t!==n.data){ORIG.set(n,n.data);n.data=t}
}
const OBS=new MutationObserver(l=>l.forEach(m=>m.type==='childList'?m.addedNodes.forEach(escondeNo):escondeNo(m.target)));
function poeOlho(){
  document.documentElement.toggleAttribute('data-olho',olho); $('olho').setAttribute('aria-label',olho?'Mostrar valores':'Esconder valores'); $('olho').title=olho?'Mostrar valores':'Esconder valores'; OBS.disconnect();
  PESSOAL.forEach(i=>{const e=$(i); if(olho){escondeNo(e);OBS.observe(e,{childList:true,subtree:true,characterData:true})}
    else{const w=document.createTreeWalker(e,4);while(w.nextNode()){const n=w.currentNode;if(ORIG.has(n)){n.data=ORIG.get(n);ORIG.delete(n)}}}});
}
$('olho').onclick=()=>{olho=!olho;try{localStorage.setItem('rendario-olho',olho?'1':'0')}catch{}poeOlho()}; poeOlho();
$('phi').onclick=$('ppf').onclick=$('psb').onclick=$('pdo').onclick=()=>abre(false);
addEventListener('hashchange',()=>{if(location.hash==='#entrar'){history.replaceState(null,'','#inicio');if(!perfil)abreEnt()} aba();scrollTo(0,0)});
/* ---------- minha carteira ---------- */
// Quatro listas privadas da pessoa. "base" é o formato antigo (um total por fundo) e entra como compra sem data.
/* conta na nuvem: só no site, onde config.js define NUVEM. O banco (PostgreSQL) só deixa cada pessoa ver as próprias linhas. */
const NV=window.NUVEM?.url?window.NUVEM:null, SK='juros-sessao'; let ses=null;
const lerSes=()=>{try{const x=JSON.parse(localStorage.getItem(SK));return x?.r&&x.id?x:null}catch{return null}}; if(NV) ses=lerSes();
const guardaSes=x=>{ses=x;try{x?localStorage.setItem(SK,JSON.stringify(x)):localStorage.removeItem(SK)}catch{}};
const nvSessao=j=>guardaSes({a:j.access_token,r:j.refresh_token,id:j.user.id,ate:Date.now()+(j.expires_in-60)*1000});
async function nvTroca(tipo,corpo){
  const r=await fetch(`${NV.url}/auth/v1/token?grant_type=${tipo}`,{method:'POST',headers:{apikey:NV.chave,'Content-Type':'application/json'},body:JSON.stringify(corpo)});
  if(!r.ok) throw Object.assign(Error('login'),{status:r.status}); const j=await r.json(); nvSessao(j);
  const f=j.user.user_metadata?.picture||j.user.user_metadata?.avatar_url; if(f&&perfil&&perfil.foto!==f){perfil.foto=String(f);try{localStorage.setItem('juros-perfil',JSON.stringify(perfil))}catch{} poeFoto()} // quem já tinha entrado também passa a ver a foto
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
  $('cst').textContent=$('hst').textContent='Carregando seus dados…'; $('hst').hidden=false; pronto=false;
  try{await nvCarrega()}catch{if(ses){$('cst').textContent=$('hst').textContent='Sem conexão com seus dados. Recarregue a página.'}return false}
  $('hst').hidden=true;
  COLS=Object.fromEntries(LISTAS.map(k=>[k,nvCol(k,ses.id)])); pronto=true; $('cst').textContent=''; ['gv','lval','sv','sq'].forEach(i=>$(i).value=''); formularios(); carteira(); verPerfil();
  sobra(); guiaTalvez(); return true;
}
// O que foi registrado sem login pode ser de outra pessoa que usa o mesmo aparelho: só entra na conta se a pessoa confirmar.
function sobra(){
  const n=ses&&COLS?soma(['base','compras','proventos','guardado','despesas'],k=>Object.keys(loc(k)).length)+Object.keys(loc('config')).filter(i=>i!=='google'&&i!=='foto'&&!i.startsWith('px-')).length:0; $('jb').hidden=!n||S.b.nao===ses?.id;
  if(n) $('jbt').textContent=`Este navegador tem ${n} ${n>1?'registros feitos':'registro feito'} sem login. ${n>1?'São seus':'É seu'}? Se for, traga para a conta ${perfil?.email||''}.`;
}
$('jbs').onclick=async()=>{$('jbs').disabled=true;for(const k of LISTAS)for(const [i,o] of Object.entries(loc(k)))try{if(k!=='config'&&ler1[k](i,o)&&!STO[k].has(i)||k==='config'&&i!=='google'&&!STO[k].has(i))await COLS[k].doc(i).set(o);delete loc(k)[i];save()}catch{}
  $('jbs').disabled=false;formularios();sobra();if(!$('jb').hidden)$('jbt').textContent='Alguns registros não foram trazidos. Tente de novo.'};
$('jbn').onclick=()=>{S.b.nao=ses.id;save();sobra()};
addEventListener('visibilitychange',()=>{if(!document.hidden&&COLS&&ses&&Date.now()-nvUlt>6e4)nvCarrega().then(carteira,()=>{})});
const tipoDe=o=>typeof o.tp==='string'&&o.tp.length===1&&(FIXA+'a').includes(o.tp)?o.tp:/cdb|rdb|caixinha/i.test(o.n)?'c':/lci|lca/i.test(o.n)?'l':/tesouro|selic/i.test(o.n)?'t':/poupan/i.test(o.n)?'p':'j';
const CATS={mor:'Moradia',con:'Contas da casa',mer:'Mercado',com:'Comer fora',tra:'Transporte',sau:'Saúde',est:'Estudos',ass:'Assinaturas',cpr:'Compras',laz:'Lazer',div:'Dívidas',out:'Outros'};
const LISTAS=['base','compras','proventos','guardado','config','despesas'], STO=Object.fromEntries(LISTAS.map(k=>[k,new Map()]));
let COLS=null, CART=new Map(), pronto=false, edit=null, tudo=false, tudoP=false, dataMexida=false;
const valida=t=>/^[A-Z]{4}\d{1,2}$/.test(t), dataOk=d=>/^\d{4}-\d{2}-\d{2}$/.test(d), novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const ler1={
  base:(id,o)=>valida(id)&&+o.q>0?{t:id,q:Math.floor(+o.q),pm:+o.pm||0,p:+o.p||0,d12:+o.d12||0,tipo:'FII'}:null,
  compras:(id,o)=>valida(o.t)&&+o.q>0&&dataOk(o.data)?{id,t:o.t,tp:o.tp==='V'?'V':'C',q:Math.floor(+o.q),v:+o.v||0,data:o.data,p:+o.p||0,d12:+o.d12||0}:null,
  proventos:(id,o)=>valida(o.t)&&+o.v>0&&dataOk(o.data)?{id,t:o.t,v:+o.v,data:o.data}:null,
  // tp 'a': ação ou ETF. v é o que a pessoa pagou; p é o preço que ela digitou, no dia em
  guardado:(id,o)=>o.tp==='a'?valida(o.n)&&Math.floor(+o.q)>0&&+o.pm>0&&+o.p>0&&dataOk(o.data)?{id,tp:'a',n:o.n,q:Math.floor(+o.q),pm:+o.pm,p:+o.p,em:dataOk(o.em)?o.em:o.data,v:Math.round(Math.floor(+o.q)*+o.pm*100)/100,data:o.data,tx:0,rs:[]}:null:+o.v>0&&+o.tx>=0&&dataOk(o.data)?{id,tp:tipoDe(o),n:String(o.n||'').slice(0,30),v:+o.v,data:o.data,tx:+o.tx,...(tipoDe(o)!=='p'&&dataOk(o.ven)&&o.ven>o.data?{ven:o.ven}:{}),rs:(Array.isArray(o.rs)?o.rs:[]).filter(x=>+x?.v>0&&dataOk(x.data)).map(x=>({v:+x.v,data:x.data})).sort((a,b)=>a.data<b.data?-1:1)}:null,
  config:(id,o)=>({...o}),
  despesas:(id,o)=>{const rep=['m','p'].includes(o.rep)?o.rep:'n', x=Math.floor(+o.x)||0; if(!(+o.v>0)||!dataOk(o.data)||rep==='p'&&!(x>=2&&x<=420))return null;
    return {id,n:String(o.n||'').slice(0,40),v:+o.v,data:o.data,c:CATS[o.c]?o.c:'out',rep,...(rep==='p'?{x}:{}),...(rep==='m'&&/^\d{4}-\d{2}$/.test(o.ate)?{ate:o.ate}:{}),...(typeof o.cp==='string'&&/^[\w-]{6,40}$/.test(o.cp)?{cp:o.cp}:{}),pg:(Array.isArray(o.pg)?o.pg:[]).filter(m=>/^\d{4}-\d{2}$/.test(m))}}
};
const enche=(k,pares)=>{STO[k]=new Map(pares.map(([id,o])=>[id,ler1[k](id,o||{})]).filter(([,o])=>o))};
const loc=k=>k==='base'?S.b.cart:(S.b.loc[k]??={});
function doLocal(){LISTAS.forEach(k=>enche(k,Object.entries(loc(k))))}
async function grava(k,id,o){const {id:_,...d}=o; if(COLS) await COLS[k].doc(id).set(d); else{loc(k)[id]=d;save();doLocal();carteira()}}
async function apaga(k,id){if(COLS) await COLS[k].doc(id).delete(); else{delete loc(k)[id];save();doLocal();carteira()}}
async function ligar(){
  if(NV&&ses) return nvLiga();
  const local=()=>{if(COLS||pronto)return;pronto=true;doLocal();$('cst').textContent=gTem()?'':'Salvo só neste navegador.';formularios();carteira();$('gst').textContent=gTexto()};
  const T=setTimeout(local,10000);
  try{
    const use=window.claude?.use; if(!use) throw 0;
    const [db,user]=await Promise.all([use('db'),use('user')]); const id=user&&await user.id(); if(!db||!id) throw 0;
    const cs=Object.fromEntries(LISTAS.map(k=>[k,db.collection('data/users/'+id+(k==='base'?'':'/lists/'+k))])), chegou=new Set(), juntou=new Set();
    LISTAS.forEach(k=>cs[k].onSnapshot(async s=>{
      if(!chegou.has(k)&&s.metadata?.fromCache&&!s.docs.length) return; // ainda não é a resposta do servidor
      chegou.add(k); enche(k,s.docs.map(d=>[d.id,d.data()]));
      if(chegou.size===LISTAS.length){
        clearTimeout(T); const primeira=!COLS; COLS=cs; pronto=true; $('cst').textContent=''; if(primeira){formularios();$('gst').textContent=gTexto()} carteira();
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
  const s=$(sel), v=s.value, h=l.map(a=>`<option value="${esc(a.t)}">${esc(a.t)}${a.n?', '+esc(a.n):''}${extra||!a.p?'':', '+brl(meuP(a)??a.p)}</option>`).join('');
  if(s.dataset.h!==h){s.innerHTML=h;s.dataset.h=h;if(l.some(a=>a.t===v))s.value=v}
}
function dica(){
  const t=$('csel').value,c=CART.get(t),q=ler($('cq').value),v=ler($('cv').value),vd=$('cop').value==='V'; let m=c?`Você tem ${cotas(c.q)} de ${t}, com preço médio de ${brl(c.pm)}.`:'';
  if(q>0&&v>0) m+=` ${vd?'Total da venda':'Total da compra'}: ${brl(q*v)}.`; if(!edit&&vd&&c&&v>0&&q>0&&q<=c.q&&c.pm>0){const g=cent(q*(v-c.pm));m+=g>0?` Lucro de ${brl(g)}. Imposto estimado: ${brl(cent(g*IR_FII))}.`:g<0?` Prejuízo de ${brl(-g)}, que abate o imposto das próximas vendas com lucro.`:''} if(!edit&&!vd&&c&&Number.isInteger(q)&&q>0&&v>0) m+=` O preço médio passa a ${brl((c.q*c.pm+q*v)/(c.q+q))}.`;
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
  $('cr').hidden=!H.length;
  const vale=soma(H,h=>h.vale), pago=soma(H,h=>h.pago), renda=soma(H,h=>h.renda), r=vale-pago, rec=soma([...STO.proventos.values()],x=>x.v);
  const G=[...STO.guardado.values()], GJ=G.filter(g=>g.tp!=='a'), c2=x=>Math.round(x*100)/100, por=Object.fromEntries([...FIXA+'a'].map(k=>[k,c2(soma(G.filter(g=>g.tp===k),g=>c2(valeHoje(g))))])), gv=soma(Object.values(por),x=>x);
  TEM={por:{...por,f:c2(vale)},fii:c2(vale),jur:c2(gv-por.a),ac:por.a,vale:c2(c2(vale)+c2(gv)),pago,dep:soma(GJ,x=>x.v),resg:soma(GJ,resgatado),cotas:soma(H,h=>h.q),fundos:H.length,rf:vale?renda/vale:0,ok:pronto}; if(pronto){if(S.cen.some(c=>jaDe(c.hist)>0||c.hist!=='0'))render();else jaTenho();if(TX)rendaFixa()}
  if(H.length){
    $('ctot').textContent=brl(renda); $('cg').textContent=`São ${brl(renda*12)} por ano.`;
    $('cfig').innerHTML=`<div><span>Vale hoje</span><b>${brl(vale)}</b></div><div><span>Você pagou</span><b>${brl(pago)}</b></div><div><span>Resultado</span><b class="${cl(r)}">${sinal(r)}${pago?` <span style="white-space:nowrap">(${pct(Math.round(r/pago*1e4)/100).replace('-','−')})</span>`:''}</b></div><div><span>Já recebeu</span><b>${brl(rec)}</b></div><div><span>Rende ao ano</span><b>${vale?pct(Math.round(renda*12/vale*1e4)/100):'0%'}</b></div>`;
  }
  $('cl').innerHTML=H.map(h=>{const f=vale?h.vale/vale*100:0,x=h.vale-h.pago,t=esc(h.t);return `<div class="h"><b>${t}</b><b>${brl(h.vale)}</b><div class="bar"><i style="width:${f}%"></i></div>
<div class="un"><span>1 cota hoje<b>${brl(h.p)}</b></span><span>Preço médio pago<b>${brl(h.pm)}</b></span><span>Quantidade<b>${cotas(h.q)}</b></span></div>
<p>${pct(Math.round(f*10)/10)} da carteira. Rende <strong>${brl(h.renda)}</strong> por mês${h.rec?`, já pagou <strong>${brl(h.rec)}</strong>`:''}</p><p>Resultado <strong class="${cl(x)}">${sinal(x)}</strong></p>
<div class="row"><button type="button" class="lnk" data-e="${t}">Comprar mais</button><button type="button" class="lnk" data-pr="${t}">Atualizar preço</button></div></div>`}).join('');
  avCuida(); if(!$('trilha').hidden)trilha(); baseia(); meta(renda); lembrete(); proventos(); historico();
}
/* salário: o que a pessoa quer guardar por mês vira o valor inicial das calculadoras, da meta e do lembrete */
let BASE=0, sqMeu=false;
// salário mínimo do ano: vem do Banco Central (api/taxas)
const ideal=v=>{const m=minimoDe(+hoje().slice(0,4));return v<=m?10:v<=2*m?15:20};
function mostraIdeal(){const v=ler($('sv').value),ok=v>0&&v<=1e8,i=ok&&ideal(v),g=ok&&Math.round(v*i)/100,q=ler($('sq').value,$('su').value==='p'); $('sid').hidden=!ok; if(!ok)return;
  $('sit').innerHTML=`Ideal estimado para esse salário: <strong>${i}%</strong>, ou ${brl(g)} por mês.`; $('sib').textContent=`Usar ${i}%`; $('sib').hidden=$('su').value==='p'?q===i:q===g}
function poeIdeal(){const v=ler($('sv').value);if(!(v>0)||v>1e8){$('sq').value='';return}const i=ideal(v);$('sq').value=$('su').value==='r'?num(Math.round(v*i)/100):String(i)}
function salario(){const s=STO.config.get('salario'),v=+s?.v||0,q=+s?.q||0,u=s?.u==='r'?'r':'p';return v>0&&v<=1e8&&q>0&&q<=(u==='r'?v:100)?{v,q,u,g:Math.round(u==='r'?q*100:v*q)/100}:null}
function poe(i){const e=$(i),x=BASE?num(BASE):'';if(document.activeElement===e||e.value&&e.value!==e.dataset.auto)return;e.value=x;e.dataset.auto=x}
// só troca o que ainda está no valor padrão; ao salvar o salário (tudo), troca em todas as calculadoras
function baseia(tudo){
  if(!pronto) return; BASE=salario()?.g||0; const novo=BASE?num(BASE):'300,00', velho=S.auto||'300,00'; dizBase(); if(novo===velho&&!tudo) return;
  const f=(o,k,t)=>{if(t||o[k]===velho)o[k]=novo}, cs=S.antes?S.antes.cen:S.cen; cs.forEach(c=>f(c,'ap',tudo&&cs.length===1)); f(rfE(),'ra',tudo); f(S.b,'bapo',tudo);
  if(BASE)S.auto=novo;else delete S.auto; fill(); rfCampos(); if(TX)rendaFixa(); campos(); bolsa(); save(); dizBase();
}
function dizBase(){
  const s=pronto&&salario(); document.querySelectorAll('.bs').forEach(p=>{const i=p.dataset.bs; p.hidden=!pronto||i==='ap'&&C.modo==='aporte'; if(p.hidden) return;
    const q=s&&(s.u==='p'?pct(s.q):''), h=!s?'<a href="#perfil">Usar meu salário como base</a>':ler($(i).value)===s.g?(q?`O aporte é ${q} do seu salário.`:'O aporte é o que você guarda por mês.'):`<button type="button" class="ap" data-usa="${i}">${q?`Usar ${q} do meu salário no aporte`:'Usar no aporte o que guardo por mês'}</button>`;
    if(p.dataset.h!==h){p.innerHTML=h;p.dataset.h=h}});
}
document.addEventListener('input',dizBase);
document.addEventListener('click',e=>{const f=e.target.closest?.('.f');if(f&&!e.target.closest('input,select'))f.querySelector('input,select')?.focus()});
document.addEventListener('click',e=>{const i=e.target.dataset?.usa,s=i&&salario();if(!s)return;const antes=$(i).value,poe=v=>{$(i).value=v;$(i).dispatchEvent(new Event('input',{bubbles:true}))};poe(num(s.g));$(i).focus({preventScroll:true});avisa('Aporte trocado pelo do seu salário.',()=>poe(antes))});
function lidoSal(){const v=ler($('sv').value),u=$('su').value,q=ler($('sq').value,u==='p');
  if(!(v>0)||v>1e8) return {e:'Informe seu salário, como 1.500,00.'}; if(!(q>0)) return {e:'Informe quanto quer guardar.'};
  if(u==='p'&&q>100) return {e:'A porcentagem vai até 100.'}; if(u==='r'&&q>v) return {e:'O valor para guardar é maior que o salário.'};
  const g=Math.round(u==='r'?q*100:v*q)/100; return g>0?{v,q,u,g}:{e:'Esse valor é muito pequeno.'}}
function contaSal(){const s0=salario();$('srs').innerHTML=s0?`<strong>${brl(s0.v)}</strong> por mês. Guardando ${s0.u==='p'?pct(s0.q)+', são ':''}${brl(s0.g)}${s0.u==='p'?' para investir':' para investir'}.`:'';const x=lidoSal(); mostraIdeal(); $('sr').hidden=!!x.e; $('sr').innerHTML=x.e?'':`São <strong>${brl(x.g)}</strong> por mês para investir. Sobram ${brl(x.v-x.g)}.`; $('sop').hidden=!salario()}
$('sib').onclick=()=>{$('su').value='p';poeIdeal();sqMeu=false;$('se').textContent='';$('sok').hidden=true;contaSal();$('sq').focus()};
$('slf').addEventListener('input',e=>{if(e.target.id==='sq')sqMeu=true;if(e.target.id==='sv'&&!sqMeu)poeIdeal();if(e.target.id==='su'){const v=ler($('sv').value),q=ler($('sq').value,$('su').value==='r');if(v>0&&q>0)$('sq').value=$('su').value==='r'?num(v*Math.min(q,100)/100):String(Math.min(100,Math.round(q/v*1000)/10)).replace('.',',')} $('se').textContent='';$('sok').hidden=true;contaSal()});
$('slf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const x=lidoSal();$('sok').hidden=true;$('se').textContent=x.e||'';if(x.e)return;
  try{await grava('config','salario',{v:x.v,q:x.q,u:x.u});baseia(true);$('sv').value=num(x.v);fechaForm('slf');contaSal();$('sok').textContent='Pronto. As calculadoras já usam esse valor.';$('sok').hidden=false}catch{$('se').textContent='Não consegui salvar. Tente de novo.'}});
$('sx').onclick=async()=>{const o=STO.config.get('salario');try{await apaga('config','salario');avisa('Salário excluído.',async()=>{await grava('config','salario',o);$('sv').value=num(o.v);$('su').value=o.u;$('sq').value=o.u==='p'?String(o.q).replace('.',','):num(o.q);$('sok').hidden=true;baseia(true);contaSal()});$('sv').value='';$('su').value='p';$('sq').value='';sqMeu=false;baseia();contaSal();$('sok').textContent='Salário excluído. As calculadoras voltaram ao padrão.';$('sok').hidden=false}catch{$('se').textContent='Não consegui excluir. Tente de novo.'}};
/* meta */
function meta(renda){
  const v=+STO.config.get('meta')?.v||0; $('gr').hidden=$('gop').hidden=!v; if(!v) return;
  const f=Math.min(100,renda/v*100), falta=v-renda; $('gp').textContent=`${brl(renda)} de ${brl(v)}`; $('gb').style.width=f+'%';
  const a=[...CART.values()].sort((x,y)=>y.q*hojeP(y.t)-x.q*hojeP(x.t)).map(c=>achar(c.t)).find(x=>x&&(meuD(x)??x.d12)>0)||sel(), d=a?(meuD(a)??a.d12)/12:0, n=d?Math.ceil(falta/d-1e-9):0;
  $('gt').textContent=falta<=.005?'Meta alcançada. Que tal aumentar?':`Você já tem ${pct(Math.floor(f*10)/10)}. Faltam ${brl(falta)} por mês`+(n?`, o que hoje seriam umas ${cotas(n)} de ${a.t} (${brl(n*hojeP(a.t))}).`:'.');
  const sl=salario(); if(sl) $('gt').textContent+=` A meta é ${pct(Math.round(v/sl.v*1000)/10)} do seu salário.`;
}
$('gx').onclick=async()=>{const o=STO.config.get('meta');if(!o)return;try{$('gv').value='';await apaga('config','meta');avisa('Meta excluída.',async()=>{await grava('config','meta',o);$('gv').value=num(+o.v||0)})}catch{$('gv').value=num(+o.v||0);$('ge').textContent='Não consegui excluir. Tente de novo.'}};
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
  const l=STO.config.get('lembrete'), dia=+l?.dia; if(!l&&pronto)poe('lval'); $('lag').href=linkAgenda(lido()); gBotoes(); $('lr').hidden=$('lop').hidden=!dia; if(!dia) return;
  const h=new Date(), mes=hoje().slice(0,7), este=iso(noMes(dia,h.getFullYear(),h.getMonth())), atras=este<hoje()&&l.feito!==mes&&(l.desde||'9')<=este, p=iso(proximo(dia,l.feito)), n=Math.round((new Date(p+'T12:00')-new Date(hoje()+'T12:00'))/864e5), val=+l.valor>0?` de ${brl(+l.valor)}`:'';
  $('lp').textContent=atras?'Atrasado':n===0?'É hoje!':n===1?'É amanhã':`Faltam ${n} dias`;
  $('lt').textContent=atras?`O depósito${val} era em ${dia2(este)}. Já fez?`:`Próximo depósito${val}: ${dia2(p)}, às ${l.hora||'09:00'}.`+(l.feito===mes?' O deste mês está feito.':'');
  $('lok').hidden=l.feito===mes; ['lp','ilp'].forEach(i=>$(i).classList.toggle('atr',atras));
}
const dia2=x=>x.split('-').reverse().join('/');
$('lf').addEventListener('input',()=>{$('lag').href=linkAgenda(lido())});
$('lf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const x=ler($('lval').value);if(x!=null&&(isNaN(x)||x>1e8)) return $('le').textContent='Confira o valor: use só números, como 300,00.'; $('le').textContent='';
  const a=STO.config.get('lembrete'); try{await grava('config','lembrete',{...lido(),desde:a&&+a.dia===lido().dia?a.desde:hoje(),feito:a?.feito||''})}catch{$('le').textContent='Não consegui salvar. Tente de novo.'}});
$('lok').onclick=async()=>{const o=STO.config.get('lembrete');try{await grava('config','lembrete',{...o,feito:hoje().slice(0,7)});avisa('Depósito marcado como feito.',()=>grava('config','lembrete',o))}catch{$('le').textContent='Não consegui salvar. Tente de novo.'}};
// Excluir tira o lembrete daqui e, se ele foi enviado pelo Rendário, também da Google Agenda.
const poeLemb=l=>{$('ldia').value=l?.dia||'5';$('lhora').value=l?.hora||'09:00';$('lval').value=+l?.valor>0?num(+l.valor):''};
$('lx').onclick=$('ilx').onclick=async()=>{const o=STO.config.get('lembrete');if(!o)return;const ev=STO.config.get('google')?.ev, ag=ev&&perfil?tiraAgenda():null;
  try{poeLemb();await apaga('config','lembrete')}catch{poeLemb(o);avisa('Não consegui excluir o lembrete.',()=>$('lx').onclick());$('avz').lastElementChild.textContent='Tentar de novo';return}
  await ag; avisa(!ev?'Lembrete excluído. Se você salvou na Google Agenda, exclua por lá também.':ag&&!gFalhou?'Lembrete excluído, aqui e na sua Agenda.':'Lembrete excluído aqui. Na Google Agenda, exclua por lá.',async()=>{await grava('config','lembrete',o);poeLemb(o)})};
function formularios(){const sl=salario();if(sl&&!$('sv').value){sqMeu=true;$('sv').value=num(sl.v);$('su').value=sl.u;$('sq').value=sl.u==='r'?num(sl.q):String(sl.q).replace('.',',')}contaSal();const m=STO.config.get('meta'),l=STO.config.get('lembrete');if(m&&!$('gv').value)$('gv').value=num(+m.v||0);
  $('ldia').value=l?.dia||'5';$('lhora').value=l?.hora||'09:00';if(l&&+l.valor>0&&!$('lval').value)$('lval').value=num(+l.valor); fundos('psel',true); sugere()}
/* app Android e atualização */
const VERSAO='1.28.0'; window.VERSAO_APP=VERSAO;
// O APK abre o site com ?app=<número da versão do aplicativo>. Vale só para aquela janela.
// Dentro do aplicativo, o Android responde por login, agenda, arquivos, impressão e compartilhamento
const NAT=(()=>{const c=window.AppRendario; if(!c?.postMessage) return null; let n=0; const fila=new Map();
  c.onmessage=e=>{let o;try{o=JSON.parse(e.data)}catch{return} const f=fila.get(o.id); if(f){fila.delete(o.id);f(o)}};
  return (tipo,mais={})=>new Promise(ok=>{fila.set(++n,ok);c.postMessage(JSON.stringify({id:n,tipo,...mais}))})})();
const APP=(()=>{const n=+new URLSearchParams(location.search).get('app');try{if(n>0)sessionStorage.setItem('app',n);return +sessionStorage.getItem('app')||0}catch{return n||0}})();
if(APP){if(location.hash==='#carteira'||!location.hash)history.replaceState(null,'','#inicio')}
let entCor=null; if(NAT)NAT('cor',{claro:claro()});
/* ---------- tela de entrar: Google ou e-mail e senha ----------
   Confirmar e trocar senha usam um código que chega por e-mail e é digitado aqui: serve igual no site e no app, sem link com chave na URL.
   E-mail e senha só aparecem com EMAIL_LOGIN ligado em config.js, porque dependem do envio de e-mails configurado no Supabase. */
let semLogin=false; try{semLogin=sessionStorage.getItem('sem-login')==='1'}catch{}
const comEmail=()=>!NV||window.EMAIL_LOGIN===true;
const LG={ // título, texto, botão, pergunta de baixo, ação de baixo, para onde vai
  entrar:['Entrar','Seus dados salvos e iguais em qualquer aparelho.','Entrar','Não tem conta?','Criar conta','criar'],
  criar:['Criar conta','É grátis e leva um minuto.','Criar conta','Já tem conta?','Entrar','entrar'],
  codigo:['Confirme seu e-mail','','Confirmar','E-mail errado?','Voltar','criar'],
  esqueci:['Esqueci a senha','Informe seu e-mail. Enviamos um código para você criar uma senha nova.','Enviar código','Lembrou?','Entrar','entrar'],
  nova:['Criar senha nova','','Salvar e entrar','','Voltar','esqueci']};
let porta=false, lgM='entrar', lgE='', lgTemp=null, lgT=0;
function modoLg(m,foco=true){
  lgM=m; const [t,p,b,q,l]=LG[m]; $('lgt').textContent=t; $('lgp').textContent=m==='codigo'||m==='nova'?`Se tudo estiver certo com ${lgE}, o código chega em instantes. Olhe também o spam.`:p;
  $('lga').textContent=b; $('lgut').textContent=q; $('lgub').textContent=l; $('ente').textContent=''; const mail=comEmail();
  document.querySelectorAll('#lgf [data-lg]').forEach(e=>e.hidden=!e.dataset.lg.split(' ').includes(m)); if(lgTemp)$('lgk').parentElement.hidden=true;
  $('lgg').hidden=!['entrar','criar'].includes(m); $('lgo').hidden=$('lgf').hidden=$('lgu').hidden=!mail; $('lgq').hidden=m!=='entrar'; $('lgsl').textContent=m==='nova'?'Senha nova':'Senha';
  $('lgs').autocomplete=m==='entrar'?'current-password':'new-password'; $('lgd').textContent=m==='criar'||m==='nova'?'Use 8 ou mais caracteres, com letra e número.':''; $('lgr').hidden=!['codigo','nova'].includes(m)||!!lgTemp; $('entx').hidden=$('entv').hidden=!!perfil||['codigo','nova'].includes(m);
  if(!mail&&m==='entrar')$('lgp').textContent='Entre com sua conta do Google para salvar seus dados e abrir em qualquer aparelho.';
  if(m!=='nova'&&m!=='codigo')$('lgk').value=''; if(foco)(mail&&matchMedia('(hover:hover)').matches?[...$('lgf').querySelectorAll('input')].find(e=>e.offsetParent&&!e.value)||$('lgt'):$('lgt')).focus({preventScroll:true});
}
async function abreEnt(m='entrar',msg=''){
  const ja=!$('ent').hidden; $('ent').hidden=false; $('entm').textContent=msg; document.documentElement.style.overflow='hidden'; document.querySelectorAll('body>*:not(#ent):not(script)').forEach(e=>e.inert=true); $('pm').hidden=true; $('per').setAttribute('aria-expanded',false);
  if(!ja){lgTemp=null;$('lgs').value='';mostraSenha(false);porta=!perfil&&!semLogin;$('lgx').hidden=porta;if(!porta)camada('ent',fechaEnt)} modoLg(m);
  if(!gTem()){const b=document.createElement('button');b.type='button';b.className='gbt';gCara(b);b.onclick=()=>{$('ente').textContent='Esta é a cópia de teste. O login funciona no site.'};$('entb').replaceChildren(b);return} if(entCor&&$('entb').firstChild) return; entCor=true;
  try{await gBotao($('entb'),Math.min(364,$('entb').clientWidth||320))}catch(e){entCor=null;$('ente').textContent=e.message}
}
function fechaEnt(){if($('ent').hidden)return;$('ent').hidden=true;if(porta&&!location.hash)location.hash='inicio';porta=false;$('lgs').value=$('lgk').value='';lgTemp=null;document.documentElement.style.overflow='';document.querySelectorAll('[inert]').forEach(e=>e.inert=false);cpVez()}
const saiEnt=()=>{if(!perfil){semLogin=true;try{sessionStorage.setItem('sem-login','1')}catch{}} fechaEnt();semCamada('ent')};
$('entx').onclick=$('lgx').onclick=saiEnt; $('ent').onkeydown=e=>{if(e.key==='Escape'&&!porta)saiEnt()};
document.addEventListener('click',e=>{if(e.target.closest?.('[data-ent]'))abreEnt()});
// Porta de entrada, no site e no app: quem não tem sessão entra na conta ou segue como visitante. A escolha vale até fechar.
function telaApp(){if(gTem()&&!perfil&&!semLogin&&$('ent').hidden)abreEnt()}
const mostraSenha=v=>{$('lgs').type=v?'text':'password';$('lgh').setAttribute('aria-pressed',v);$('lgh').setAttribute('aria-label',v?'Esconder senha':'Mostrar senha')};
$('lgh').onclick=()=>mostraSenha($('lgs').type==='password'); $('lgq').onclick=()=>modoLg('esqueci'); $('lgub').onclick=()=>{lgTemp=null;modoLg(LG[lgM][5])};
$('lgk').oninput=()=>{const e=$('lgk'),v=e.value.replace(/\D/g,'');if(v!==e.value)e.value=v};
const LGERRO={invalid_credentials:'E-mail ou senha não conferem.',email_not_confirmed:'Falta confirmar seu e-mail.',user_already_exists:'Esse e-mail já tem conta. Entre ou use "Esqueci a senha".',email_exists:'Esse e-mail já tem conta. Entre ou use "Esqueci a senha".',weak_password:'Essa senha é fraca. Use 8 ou mais caracteres, com letra e número.',otp_expired:'Código errado ou vencido. Confira ou peça outro.',over_email_send_rate_limit:'Muitos e-mails em pouco tempo. Espere alguns minutos e tente de novo.',over_request_rate_limit:'Muitas tentativas. Espere alguns minutos e tente de novo.',email_address_invalid:'Confira o e-mail.',validation_failed:'Confira o e-mail e a senha.',email_address_not_authorized:'O envio de e-mails ainda não está liberado. Por enquanto, entre com o Google.',user_banned:'Essa conta está bloqueada. Fale com a gente por e-mail.'};
async function lgPede(caminho,corpo,metodo='POST',chave=''){
  if(!NV) throw Object.assign(Error(),{texto:'Esta é a cópia de teste. O login funciona no site.'}); let r;
  try{r=await fetch(`${NV.url}/auth/v1/${caminho}`,{method:metodo,headers:{apikey:NV.chave,'Content-Type':'application/json',...(chave?{Authorization:'Bearer '+chave}:{})},body:JSON.stringify(corpo)})}catch{throw Object.assign(Error(),{texto:'Sem conexão. Confira a internet e tente de novo.'})}
  const j=await r.json().catch(()=>({})); if(!r.ok){const cod=j.error_code||j.code||''; throw Object.assign(Error(),{cod,texto:LGERRO[cod]||(r.status===429?LGERRO.over_request_rate_limit:'Não deu certo agora. Tente de novo em alguns minutos.')})} return j;
}
// Entra com a resposta do Supabase. O perfil sai do cadastro da própria pessoa.
async function lgEntrou(j){
  const u=j.user, m=u.user_metadata||{}; perfil={nome:String(m.full_name||m.name||'').slice(0,60),email:String(u.email||''),foto:String(m.picture||m.avatar_url||'')}; gFotoRuim=false; nvSessao(j);
  if(!await nvLiga()){sair('Não consegui abrir sua conta agora. Tente entrar de novo em alguns minutos.');return}
  try{localStorage.setItem('juros-perfil',JSON.stringify(perfil))}catch{} fechaEnt(); semCamada('ent'); sobra(); verPerfil(); $('per').focus({preventScroll:true});
}
const senhaOk=s=>s.length>=8&&/\p{L}/u.test(s)&&/\d/.test(s);
function contaReenvio(){clearInterval(lgT);let s=60;const b=$('lgrb'),f=()=>{b.disabled=s>0;b.textContent=s>0?`Enviar outro código em ${s} s`:'Enviar outro código';if(s--<=0)clearInterval(lgT)};f();lgT=setInterval(f,1000)}
$('lgrb').onclick=async()=>{const m=lgM;$('ente').textContent='';$('lgrb').disabled=true;try{await (m==='codigo'?lgPede('resend',{type:'signup',email:lgE}):lgPede('recover',{email:lgE}));$('entm').textContent='Enviamos outro código. Vale o mais novo.';contaReenvio()}catch(e){$('ente').textContent=e.texto||'Não deu certo agora.';$('lgrb').disabled=false}};
$('lgf').addEventListener('submit',async e=>{e.preventDefault();const b=$('lga'), E=t=>{$('ente').textContent=t}, m=lgM, mail=$('lge').value.trim().toLowerCase(), s=$('lgs').value, nome=$('lgn').value.trim(), cod=$('lgk').value; if(b.disabled)return; E('');$('entm').textContent='';
  const ve=e=>!e.offsetParent||e.disabled?false:true;
  if(m==='criar'&&nome.length<2){$('lgn').focus();return E('Informe seu nome.')} if(ve($('lge'))&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)){$('lge').focus();return E('Confira o e-mail, como voce@gmail.com.')}
  if(ve($('lgk'))&&cod.length<6){$('lgk').focus();return E('Digite o código que chegou no e-mail.')} if(m==='entrar'&&!s){$('lgs').focus();return E('Digite sua senha.')} if((m==='criar'||m==='nova')&&!senhaOk(s)){$('lgs').focus();return E('A senha precisa de 8 ou mais caracteres, com letra e número.')}
  const t=b.textContent; b.disabled=true; b.textContent='Aguarde…';
  try{
    if(m==='entrar'){try{await lgEntrou(await lgPede('token?grant_type=password',{email:mail,password:s}))}catch(x){if(x.cod!=='email_not_confirmed')throw x;lgE=mail;await lgPede('resend',{type:'signup',email:mail});modoLg('codigo');contaReenvio()}}
    else if(m==='criar'){lgE=mail;const j=await lgPede('signup',{email:mail,password:s,data:{name:nome,full_name:nome}});if(j.access_token)await lgEntrou(j);else{modoLg('codigo');contaReenvio();$('entm').textContent='Se esse e-mail já tinha conta, o código não chega. Nesse caso, entre ou use "Esqueci a senha".'}}
    else if(m==='codigo')await lgEntrou(await lgPede('verify',{type:'signup',email:lgE,token:cod}));
    else if(m==='esqueci'){lgE=mail;await lgPede('recover',{email:mail});$('lgs').value='';modoLg('nova');contaReenvio()}
    else{lgTemp??=await lgPede('verify',{type:'recovery',email:lgE,token:cod});try{await lgPede('user',{password:s},'PUT',lgTemp.access_token)}catch(x){if(x.cod!=='same_password'){modoLg('nova');throw x}} await lgEntrou(lgTemp)}
  }catch(x){E(x.texto||'Não deu certo agora. Tente de novo em alguns minutos.')}
  b.disabled=false; if(lgM===m)b.textContent=t;
});
/* login opcional com Google: só na versão hospedada, onde config.js define o GOOGLE_CLIENT_ID */
// Escopo mínimo: criar uma agenda própria e mexer só nela. O token fica na memória e expira sozinho.
const G_ESCOPO='https://www.googleapis.com/auth/calendar.app.created', G_API='https://www.googleapis.com/calendar/v3/calendars';
const gTok={};
let perfil=null; try{const p=JSON.parse(localStorage.getItem('juros-perfil'));if(p&&typeof p.email==='string'&&(!NV||ses))perfil=p}catch{} // sem sessão na nuvem, precisa entrar de novo
const gId=()=>String(window.GOOGLE_CLIENT_ID||''), gTem=()=>gId().endsWith('.apps.googleusercontent.com');
let gFalhou=false;
function gBotoes(){
  const t=gTem(), e=STO.config.get('google')?.ev; $('goo').hidden=$('gin').hidden=!t||!perfil; $('glg').hidden=!t||!!perfil; $('lag').hidden=$('lhi').hidden=t&&!(gFalhou&&perfil); $('lag').className=t?'lnk':'go';
  $('gin').textContent=e?'Atualizar na minha Agenda':'Enviar para minha Agenda'; $('gout').hidden=!e||!perfil||STO.config.has('lembrete');
}
function gTexto(){const l=STO.config.get('lembrete');return STO.config.get('google')?.ev&&l?`Na sua Agenda: ${+l.dia<0?'todo último dia do mês':'todo dia '+l.dia}, às ${l.hora}, com aviso no celular e no Gmail.`:`O lembrete vai direto para a Agenda de ${perfil?.email||'sua conta'}, com aviso no celular e no Gmail.`}
function gScript(){return new Promise((ok,erro)=>{if(window.google?.accounts?.id)return ok();const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.onload=ok;s.onerror=()=>erro(Error('Não consegui abrir o login do Google. Veja se algum bloqueador está ativo.'));document.head.append(s)})}
function gToken(escopo=G_ESCOPO){
  const t=gTok[escopo]; if(t&&t.ate>Date.now()) return Promise.resolve(t.v);
  if(NAT) return NAT('agenda',{email:perfil?.email||''}).then(r=>{if(!r.token)throw Error('Sem a permissão da Agenda, o lembrete não pode ser criado.');gTok[escopo]={v:r.token,ate:Date.now()+45*6e4};return r.token});
  return new Promise((ok,erro)=>{
    google.accounts.oauth2.initTokenClient({client_id:gId(),scope:escopo,login_hint:perfil?.email,prompt:'',
      callback:r=>{if(r.error||!google.accounts.oauth2.hasGrantedAllScopes(r,escopo))return erro(Error('Sem a permissão da Agenda, o lembrete não pode ser criado.'));gTok[escopo]={v:r.access_token,ate:Date.now()+(r.expires_in-60)*1000};ok(r.access_token)},
      error_callback:()=>erro(Error('O login foi fechado antes de terminar.'))}).requestAccessToken()});
}
/* perfil no topo */
const BONECO='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>';
/* ---------- foto do perfil: a do Google, uma enviada, um boneco nosso ou só a letra ---------- */
const BONS=[["Léo","<path fill=\"#cfe3d6\" d=\"M0 0h64v64H0z\"/><path fill=\"#1d6b49\" d=\"M10 64c0-11 9-17 22-17s22 6 22 17z\"/><path fill=\"#8d5a39\" d=\"M27 40h10v8a5 5 0 0 1-10 0z\"/><circle cx=\"19.5\" cy=\"31\" r=\"3\" fill=\"#8d5a39\"/><circle cx=\"44.5\" cy=\"31\" r=\"3\" fill=\"#8d5a39\"/><path fill=\"#a9714b\" d=\"M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z\"/><circle cx=\"26\" cy=\"31\" r=\"1.9\" fill=\"#1d1d1f\"/><circle cx=\"38\" cy=\"31\" r=\"1.9\" fill=\"#1d1d1f\"/><path d=\"M27 37q5 5 10 0\" fill=\"none\" stroke=\"#1d1d1f\" stroke-width=\"2\" stroke-linecap=\"round\"/><path fill=\"#241a17\" d=\"M18.5 27c-1-11 4-17.5 13.5-17.5S46.5 16 45.5 27c-1.5-4-2.5-6-4-7.5H22.5c-1.5 1.5-2.5 3.5-4 7.5z\"/><path d=\"M27 50v5M37 50v5\" stroke=\"#fff\" stroke-width=\"1.6\" stroke-linecap=\"round\"/>"],["Bia","<path fill=\"#f2dfb3\" d=\"M0 0h64v64H0z\"/><path fill=\"#4a2c1d\" d=\"M15 30C15 16 21 9 32 9s17 7 17 21v20H15z\"/><path fill=\"#c8552f\" d=\"M10 64c0-11 9-17 22-17s22 6 22 17z\"/><path fill=\"#dba983\" d=\"M27 40h10v8a5 5 0 0 1-10 0z\"/><circle cx=\"19.5\" cy=\"31\" r=\"3\" fill=\"#dba983\"/><circle cx=\"44.5\" cy=\"31\" r=\"3\" fill=\"#dba983\"/><path fill=\"#f0c7a4\" d=\"M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z\"/><circle cx=\"26\" cy=\"31\" r=\"1.9\" fill=\"#1d1d1f\"/><circle cx=\"38\" cy=\"31\" r=\"1.9\" fill=\"#1d1d1f\"/><path d=\"M28 38q4 4 8 0\" fill=\"none\" stroke=\"#1d1d1f\" stroke-width=\"2\" stroke-linecap=\"round\"/><path fill=\"#4a2c1d\" d=\"M19.5 28c0-9 3-13.5 8-14.5 2 5 8 8.5 17 9.5v5c2-10-2-16-12.5-16S17 18 19.5 28z\"/><g fill=\"none\" stroke=\"#1d1d1f\" stroke-width=\"1.6\"><circle cx=\"26\" cy=\"31\" r=\"4.6\"/><circle cx=\"38\" cy=\"31\" r=\"4.6\"/><path d=\"M30.6 31h2.800\"/></g>"],["Caio","<path fill=\"#c6d6ea\" d=\"M0 0h64v64H0z\"/><path fill=\"#2b3f63\" d=\"M10 64c0-11 9-17 22-17s22 6 22 17z\"/><path fill=\"#c8946c\" d=\"M27 40h10v8a5 5 0 0 1-10 0z\"/><circle cx=\"19.5\" cy=\"31\" r=\"3\" fill=\"#c8946c\"/><circle cx=\"44.5\" cy=\"31\" r=\"3\" fill=\"#c8946c\"/><path fill=\"#e2b088\" d=\"M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z\"/><circle cx=\"26\" cy=\"31\" r=\"1.9\" fill=\"#1d1d1f\"/><circle cx=\"38\" cy=\"31\" r=\"1.9\" fill=\"#1d1d1f\"/><path fill=\"#6b3f24\" d=\"M20 31c0 9 5 14 12 14s12-5 12-14c-1.5 3.5-3 4.5-5 4.5-2.5 0-4-.8-7-.8s-4.5.8-7 .8c-2 0-3.5-1-5-4.5z\"/><path fill=\"#d9a441\" d=\"M19 23c0-9 5-13 13-13s13 4 13 13z\"/><path fill=\"#b98527\" d=\"M18 22h31a3 3 0 0 1 0 4H18z\"/><path d=\"M28 39.5q4 3 8 0\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2\" stroke-linecap=\"round\"/>"],["Nina","<path fill=\"#e9ccd3\" d=\"M0 0h64v64H0z\"/><circle cx=\"32\" cy=\"25\" r=\"19\" fill=\"#1c1414\"/><circle cx=\"17\" cy=\"33\" r=\"8\" fill=\"#1c1414\"/><circle cx=\"47\" cy=\"33\" r=\"8\" fill=\"#1c1414\"/><path fill=\"#e0a63a\" d=\"M10 64c0-11 9-17 22-17s22 6 22 17z\"/><path fill=\"#5f3622\" d=\"M27 40h10v8a5 5 0 0 1-10 0z\"/><circle cx=\"19.5\" cy=\"31\" r=\"3\" fill=\"#5f3622\"/><circle cx=\"44.5\" cy=\"31\" r=\"3\" fill=\"#5f3622\"/><path fill=\"#7b4a30\" d=\"M20 26c0-8 5-12 12-12s12 4 12 12v5c0 8-5 13-12 13s-12-5-12-13z\"/><circle cx=\"26\" cy=\"31\" r=\"1.9\" fill=\"#120c0a\"/><circle cx=\"38\" cy=\"31\" r=\"1.9\" fill=\"#120c0a\"/><path d=\"M27 37h10a5 5 0 0 1-10 0z\" fill=\"#fff\"/><path fill=\"#1c1414\" d=\"M20 27c1-6 5-9 12-9s11 3 12 9c2-9-3-15-12-15s-14 6-12 15z\"/><path d=\"M16.5 21c8-9 23-9 31 0\" fill=\"none\" stroke=\"#c8552f\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"19.5\" cy=\"37\" r=\"1.9\" fill=\"#f2cf73\"/><circle cx=\"44.5\" cy=\"37\" r=\"1.9\" fill=\"#f2cf73\"/>"],["Capi","<path fill=\"#bfdcd2\" d=\"M0 0h64v64H0z\"/><path fill=\"#7d5334\" d=\"M12 64c0-12 8-18 20-18s20 6 20 18z\"/><circle cx=\"19\" cy=\"18\" r=\"5\" fill=\"#7d5334\"/><circle cx=\"45\" cy=\"18\" r=\"5\" fill=\"#7d5334\"/><circle cx=\"19\" cy=\"18.5\" r=\"2.4\" fill=\"#5a3a23\"/><circle cx=\"45\" cy=\"18.5\" r=\"2.4\" fill=\"#5a3a23\"/><path fill=\"#9a6a45\" d=\"M16 28c0-9 6-13 16-13s16 4 16 13v10c0 9-6 14-16 14s-16-5-16-14z\"/><path fill=\"#b98a61\" d=\"M21 38c0-5 4-7 11-7s11 2 11 7v4c0 5-4 8-11 8s-11-3-11-8z\"/><path d=\"M20.5 27.5h5M38.5 27.5h5\" stroke=\"#1d1d1f\" stroke-width=\"2.4\" stroke-linecap=\"round\"/><path fill=\"#4a2f1e\" d=\"M27.5 35.5c0-1.5 2-2.3 4.5-2.3s4.5.8 4.5 2.3-2 3.2-4.5 3.2-4.5-1.7-4.5-3.2z\"/><path d=\"M32 39v3m-4.5 1.5q4.5 2 9 0\" fill=\"none\" stroke=\"#4a2f1e\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"11\" r=\"5\" fill=\"#e58a2e\"/><path d=\"M32 7c.5-3 2.5-4 5-4 0 3-2 4.5-5 4z\" fill=\"#2c7d52\"/>"],["Tico","<path fill=\"#d9cfe6\" d=\"M0 0h64v64H0z\"/><path fill=\"#2a2a30\" d=\"M12 64c0-11 8-16 20-16s20 5 20 16zM15 30V11l11 7h12l11-7v19c0 12-7 18-17 18s-17-6-17-18z\"/><path fill=\"#e59aa4\" d=\"M18.5 17v7l5.5-3.5zM45.5 17v7L40 20.5z\"/><ellipse cx=\"25\" cy=\"30\" rx=\"4.3\" ry=\"4.800\" fill=\"#d9e36b\"/><ellipse cx=\"39\" cy=\"30\" rx=\"4.3\" ry=\"4.800\" fill=\"#d9e36b\"/><ellipse cx=\"25\" cy=\"30\" rx=\"1.5\" ry=\"3.800\" fill=\"#17171a\"/><ellipse cx=\"39\" cy=\"30\" rx=\"1.5\" ry=\"3.800\" fill=\"#17171a\"/><path fill=\"#e59aa4\" d=\"M30 36.5h4l-2 2.3z\"/><path d=\"M32 39q-2.5 3-5 1M32 39q2.5 3 5 1M19 37l-7-1M19 40l-6 2M45 37l7-1M45 40l6 2\" fill=\"none\" stroke=\"#b9b9c4\" stroke-width=\"1.3\" stroke-linecap=\"round\"/><path fill=\"#1d6b49\" d=\"M32 52l-9-4v8zM32 52l9-4v8z\"/><circle cx=\"32\" cy=\"52\" r=\"2.2\" fill=\"#124a32\"/>"],["Cofrinho","<path fill=\"#cfe0f0\" d=\"M0 0h64v64H0z\"/><path fill=\"#e88fa0\" d=\"M12 64c0-10 8-15 20-15s20 5 20 15z\"/><path fill=\"#d9738a\" d=\"M15 13l11 4-9 9zM49 13l-11 4 9 9z\"/><path fill=\"#f2a5b3\" d=\"M14 32c0-11 7-17 18-17s18 6 18 17-7 18-18 18-18-7-18-18z\"/><path d=\"M26.5 20h11\" stroke=\"#a84c62\" stroke-width=\"2.6\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"10\" r=\"6.5\" fill=\"#e9b93e\"/><circle cx=\"32\" cy=\"10\" r=\"4.2\" fill=\"none\" stroke=\"#b98527\" stroke-width=\"1.4\"/><circle cx=\"23\" cy=\"30\" r=\"1.9\" fill=\"#1d1d1f\"/><circle cx=\"41\" cy=\"30\" r=\"1.9\" fill=\"#1d1d1f\"/><ellipse cx=\"32\" cy=\"37.5\" rx=\"7.5\" ry=\"5.3\" fill=\"#d9738a\"/><ellipse cx=\"29.3\" cy=\"37.5\" rx=\"1.3\" ry=\"2\" fill=\"#8c3a50\"/><ellipse cx=\"34.7\" cy=\"37.5\" rx=\"1.3\" ry=\"2\" fill=\"#8c3a50\"/><path d=\"M28.5 45q3.5 2 7 0\" fill=\"none\" stroke=\"#8c3a50\" stroke-width=\"1.7\" stroke-linecap=\"round\"/>"],["Bipe","<path fill=\"#f0d3bd\" d=\"M0 0h64v64H0z\"/><path fill=\"#5d7480\" d=\"M14 64V55a5 5 0 0 1 5-5h26a5 5 0 0 1 5 5v9z\"/><path fill=\"#455963\" d=\"M27 44h10v7H27z\"/><path d=\"M32 16V9\" stroke=\"#455963\" stroke-width=\"2.6\"/><circle cx=\"32\" cy=\"8\" r=\"3.3\" fill=\"#d9583b\"/><path fill=\"#455963\" d=\"M10 27h5v11h-5zM49 27h5v11h-5z\"/><rect x=\"14\" y=\"16\" width=\"36\" height=\"30\" rx=\"7\" fill=\"#8fa9b5\"/><rect x=\"18.5\" y=\"21.5\" width=\"27\" height=\"17\" rx=\"4\" fill=\"#17332a\"/><path d=\"M23.5 31q2.5-4 5 0M35.5 31q2.5-4 5 0M28.5 34.5q3.5 2.3 7 0\" fill=\"none\" stroke=\"#6ee0a4\" stroke-width=\"2\" stroke-linecap=\"round\"/><path fill=\"#fff\" opacity=\".85\" d=\"M26 55h3v5h-3zM30.5 57h3v3h-3zM35 53h3v7h-3z\"/>"]];
let gFotoRuim=false, fotoVista='';
const fotoG=()=>{const u=String(perfil?.foto||'');return !gFotoRuim&&/^https:\/\/[\w-]+\.googleusercontent\.com\/[\w\-./=]+$/.test(u)?u.replace(/=s\d+(-c)?$/,'=s192-c'):''};
const boneco=n=>`<svg class="ft" viewBox="0 0 64 64" aria-hidden="true">${BONS[n][1]}</svg>`;
function fotoAtual(){const f=STO.config.get('foto');
  if(f?.t==='b'&&BONS[f.n]) return {t:'b',n:+f.n}; if(f?.t==='f'&&/^data:image\/jpeg;base64,[\w+/=]+$/.test(f.d||'')) return {t:'f',u:f.d}; if(f?.t==='l') return {t:'l'};
  const u=fotoG(); return u?{t:'g',u}:{t:'l'}}
function poeFoto(){
  const n=perfil&&(perfil.nome||perfil.email), f=fotoAtual(), k=JSON.stringify([n,f]); $('fog').hidden=!fotoG();
  document.querySelectorAll('#fob button').forEach((b,i)=>b.setAttribute('aria-pressed',f.t==='b'&&f.n===i)); $('fog').setAttribute('aria-pressed',f.t==='g'); $('fol').setAttribute('aria-pressed',f.t==='l');
  if(k===fotoVista) return; fotoVista=k; const com=f.t!=='l'; $('per').classList.toggle('on',!!n||com); $('per').classList.toggle('cf',com);
  for(const i of ['per','pav']){const e=$(i); if(f.t==='b')e.innerHTML=boneco(f.n); else if(com){const m=new Image();m.className='ft';m.alt='';m.referrerPolicy='no-referrer';m.onerror=()=>{if(f.t==='g'&&!gFotoRuim){gFotoRuim=true;poeFoto()}};m.src=f.u;e.replaceChildren(m)} else if(n)e.textContent=[...n][0].toUpperCase(); else e.innerHTML=BONECO}
}
$('fob').innerHTML=BONS.map(([n],i)=>`<button type="button" data-bn="${i}" aria-pressed="false">${boneco(i)}${n}</button>`).join('');
async function mudaFoto(nova,txt){
  if(!pronto) return; const velha=STO.config.get('foto'); $('fox').textContent='';
  try{if(nova)await grava('config','foto',nova);else if(velha)await apaga('config','foto');poeFoto();avisa(txt,async()=>{if(velha)await grava('config','foto',velha);else await apaga('config','foto');poeFoto()})}catch{$('fox').textContent='Não consegui salvar a foto. Tente de novo.'}
}
// Corta no quadrado e reduz no próprio aparelho: a foto original não sai dele
async function encolhe(f){
  const b=await createImageBitmap(f), l=Math.min(b.width,b.height), c=document.createElement('canvas'), x=c.getContext('2d'); c.width=c.height=256; x.fillStyle='#fff'; x.fillRect(0,0,256,256); x.drawImage(b,(b.width-l)/2,(b.height-l)*.4,l,l,0,0,256,256); b.close?.();
  for(const q of [.85,.7,.5,.3]){const d=c.toDataURL('image/jpeg',q);if(d.length<=36000)return d} throw 0;
}
const fechaFoto=()=>{$('fot').hidden=true;$('paf').setAttribute('aria-expanded',false);$('paf').textContent='Editar foto'};
$('paf').onclick=()=>{if(!$('fot').hidden){fechaFoto();semCamada('foto');return} $('fot').hidden=false;$('paf').setAttribute('aria-expanded',true);$('paf').textContent='Fechar';camada('foto',fechaFoto)};
$('fob').onclick=e=>{const b=e.target.closest('[data-bn]');if(b)mudaFoto({t:'b',n:+b.dataset.bn},'Foto trocada.')};
$('fog').onclick=()=>mudaFoto(null,'Usando a foto do Google.'); $('fol').onclick=()=>mudaFoto({t:'l'},'Perfil sem foto.'); $('foe').onclick=()=>$('foi').click();
$('foi').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;$('fox').textContent='';let d;try{d=await encolhe(f)}catch{$('fox').textContent='Não consegui abrir essa imagem. Tente outra, em JPG ou PNG.';return}mudaFoto({t:'f',d},'Foto trocada.')};
function verPerfil(){
  const b=$('per'), n=perfil&&(perfil.nome||perfil.email); 
  b.setAttribute('aria-label',n?'Perfil de '+n:'Entrar'); b.title=n||'Entrar';
  const p=$('pn'); p.textContent=''; const f=document.createElement('b'); f.textContent=n||'Entrar é opcional'; p.append(f); if(perfil?.nome) p.append(document.createElement('br'),perfil.email);
  $('pi').textContent=!gTem()?'O login com Google funciona no site. Aqui no Claude, sua carteira já fica salva na sua conta.':n?(ses?'Tudo fica salvo na sua conta, em qualquer aparelho.':'Os dados ficam salvos só neste navegador.'):'Dá para testar tudo sem login, mas seus dados somem quando você fecha. Entre para salvar e abrir em qualquer aparelho.';
  poeFoto(); avisoSem(); $('pno').textContent=n||(gTem()?'Você não entrou':'Sua conta do Claude'); $('pem').textContent=perfil?.email||(gTem()?'Entre para salvar seus dados e abrir em qualquer aparelho.':'Seus dados ficam salvos na sua conta.'); $('ppe').hidden=!!n||!gTem();
  $('pin').hidden=!!n||!gTem(); $('pout').hidden=!n; $('pdel').hidden=!n||!ses; $('pse').hidden=!n||!ses||!comEmail(); $('psite').hidden=gTem(); $('ppf').className=n?'go':'lnk la'; gBotoes(); mostraParte(); $('gst').textContent=gTexto(); telaApp();
}
function abre(v){$('pm').hidden=!v;$('per').setAttribute('aria-expanded',v);$('pe2').textContent='';$('pe2').classList.remove('feito');if(v){($('pin').hidden?$('pout').hidden?$('psite'):$('pout'):$('pm')).focus()}}
$('per').onclick=()=>abre($('pm').hidden);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('pm').hidden){abre(false);$('per').focus()}});
document.addEventListener('pointerdown',e=>{if(!$('pm').hidden&&!e.target.closest('#pm,#per'))abre(false)});
// Botão oficial, desenhado pelo Google. A resposta é um JWT: aqui ele só mostra nome e e-mail.
// Um servidor nunca deve confiar nele sem antes validar a assinatura.
let gPronto=false;
function lerJwt(t){const b=t.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b),c=>c.charCodeAt(0))))}
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function gNonce(){const n=hex(crypto.getRandomValues(new Uint8Array(16)));return [n,hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(n)))]}
// Ícone oficial do Google, do FirebaseUI (Apache 2.0), sem alterações, como pede o guia de marca do login
const G_ICONE='<svg viewBox="0 0 512 512" width="22" height="22" aria-hidden="true"><path fill="#4285f4" d="M482.6,261.4c0,-16.7 -1.5,-32.8 -4.3,-48.3H256v91.3h127c-5.5,29.5 -22.1,54.5 -47.1,71.2v59.2h76.3c44.6,-41.1 70.4,-101.6 70.4,-173.5z"/><path fill="#34a853" d="M256,492c63.7,0 117.1,-21.1 156.2,-57.2l-76.3,-59.2c-21.1,14.2 -48.2,22.5 -79.9,22.5 -61.5,0 -113.5,-41.5 -132.1,-97.3H45.1v61.2c38.8,77.1 118.6,130 210.9,130z"/><path fill="#fbbc05" d="M123.9,300.8c-4.7,-14.2 -7.4,-29.3 -7.4,-44.8s2.7,-30.7 7.4,-44.8V150H45.1C29.1,181.9 20,217.9 20,256c0,38.1 9.1,74.1 25.1,106l78.8,-61.2z"/><path fill="#ea4335" d="M256,113.9c34.7,0 65.8,11.9 90.2,35.3l67.7,-67.7C373,43.4 319.6,20 256,20c-92.3,0 -172.1,52.9 -210.9,130l78.8,61.2c18.6,-55.8 70.6,-97.3 132.1,-97.3z"/></svg>';
const gCara=(b,t='Entrar com o Google')=>{b.innerHTML=G_ICONE+'<span>'+t+'</span>'};
async function entraApp(b,er){
  if(b.disabled) return; b.disabled=true; er.textContent=''; gCara(b,'Entrando…'); b.classList.add('indo');
  try{const [n,h]=await gNonce(),r=await NAT('login',{nonce:h});
    if(r.token)await gEntrou(r.token,n);
    else if(r.erro!=null||!/cancel+ed by the user/i.test(r.cancelado||'')){er.textContent='O login não foi concluído. Confira a internet e tente de novo.';window.avisaErro?.('login app: '+(r.erro??r.cancelado))}
  }finally{b.disabled=false;b.classList.remove('indo');gCara(b)}
}
async function gBotao(e,w){
  if(!NAT){await gInicia();e.textContent='';google.accounts.id.renderButton(e,gEstilo(w));return}
  const b=document.createElement('button'), er=document.createElement('p'); b.type='button';b.className='gbt';gCara(b);er.className='err';er.setAttribute('role','alert');
  b.onclick=()=>entraApp(b,er); e.replaceChildren(b,er);
}
async function gInicia(){
  await gScript();
  if(!gPronto){const [nonce,nHash]=NV?await gNonce():[];
    if(!gPronto)google.accounts.id.initialize({client_id:gId(),nonce:nHash,callback:r=>gEntrou(r.credential,nonce)});gPronto=true}
}
async function gEntrou(credential,nonce){
      try{const u=lerJwt(credential);perfil={nome:String(u.name||''),email:String(u.email||''),foto:String(u.picture||'')};gFotoRuim=false}catch{$('ente').textContent='O login não foi concluído. Tente de novo.';return}
      const guarda=()=>{try{localStorage.setItem('juros-perfil',JSON.stringify(perfil))}catch{}};
      if(NV){try{await nvTroca('id_token',{provider:'google',id_token:credential,nonce});await nvLiga()}catch{sair('Não consegui abrir sua conta agora. Tente entrar de novo em alguns minutos.');return}}
      guarda(); fechaEnt();semCamada('ent');sobra();verPerfil();$('per').focus({preventScroll:true});
      if($('pm').hidden&&!$('mper').hidden){$('gst').textContent='Você entrou como '+perfil.email+'. Agora clique em "'+$('gin').textContent+'".';$('gin').focus({preventScroll:true})}
      else if(!$('pm').hidden)$('pout').focus()}

const gEstilo=w=>({type:'standard',theme:'outline',size:'large',text:'signin_with',shape:'rectangular',logo_alignment:'center',width:w,locale:'pt-BR'});
const semVisita=()=>{semLogin=false;try{sessionStorage.removeItem('sem-login')}catch{}};
function sair(msg){
  semVisita();
  const x=ses; perfil=null; gPronto=false; entCor=null; window.google?.accounts?.id?.disableAutoSelect(); if(NAT){NAT('sair');if(avPode()&&(avUlt!==null||avLiga(avLe()))){avUlt='[]';NAT('avisar',{itens:[]})}} for(const k in gTok)delete gTok[k]; try{localStorage.removeItem('juros-perfil')}catch{}
  if(x){if(x.ate>Date.now())fetch(NV.url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:NV.chave,Authorization:'Bearer '+x.a}}).catch(()=>{});guardaSes(null);COLS=null;pronto=true;['gv','lval','sv','sq'].forEach(i=>$(i).value='');delete S.b.tr;ANT=structuredClone({loc:S.b.loc,cart:S.b.cart});save();doLocal();$('cst').textContent='';formularios();carteira()}
  $('pdz').hidden=$('hst').hidden=true; sobra(); verPerfil(); if(msg)abreEnt('entrar',msg)
}
/* primeiros passos: aparece uma vez, para quem entra e ainda não registrou nada */
const GI=(d)=>`<svg viewBox="0 0 24 24" width="84" height="84" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const GUIA=[
  ['Simule antes de investir','Em Juros, CDB e Fundos você vê quanto seu dinheiro pode render, com aporte mensal, prazo e taxa do dia.',GI('<path d="M4 20V4M4 20h16M8 16v-3M12 16V9M16 16V5"/>')],
  ['Registre o que você já tem','Em Carteira, escolha o tipo, diga quanto e quando. O valor de hoje e o que já rendeu aparecem sozinhos.',GI('<path d="M4 8h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 8V6a2 2 0 0 1 2-2h10v4M12 11v6M9 14h6"/>')],
  ['Acompanhe sem esquecer','No seu perfil, informe seu salário e crie metas e um lembrete. O olho no topo esconde os valores quando precisar.',GI('<path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/>')]];
let gPasso=0, gVolta=null;
function guiaMostra(){
  const [t,p,d]=GUIA[gPasso], fim=gPasso===GUIA.length-1; $('gi').innerHTML=d; $('gut').textContent=t; $('gup').textContent=p; $('gn').textContent=`${gPasso+1} de ${GUIA.length}`;
  $('gav').textContent=fim?'Registrar o primeiro':'Continuar'; $('gpu').textContent=fim?'Só olhar por enquanto':'Pular'; $('gut').focus();
}
function guiaAbre(){gVolta=document.activeElement;gPasso=0;$('guia').hidden=false;document.querySelectorAll('body>*:not(#guia):not(script)').forEach(e=>e.inert=true);document.documentElement.style.overflow='hidden';guiaMostra()}
function guiaFecha(){$('guia').hidden=true;document.querySelectorAll('[inert]').forEach(e=>e.inert=false);document.documentElement.style.overflow='';try{localStorage.setItem('rendario-guia','1')}catch{} if(gVolta?.isConnected)gVolta.focus({preventScroll:true});cpVez()}
function guiaTalvez(){let v=1;try{v=localStorage.getItem('rendario-guia')}catch{} if(!v&&ses&&!ops().length&&!STO.guardado.size&&!STO.proventos.size&&$('jb').hidden)guiaAbre()}
$('gav').onclick=()=>{if(gPasso<GUIA.length-1){gPasso++;guiaMostra();return} guiaFecha(); trocaTipo('c'); vaiPara('inv',()=>{modoJ(null);abreForm('jf').scrollIntoView({block:'center'});$('jv').focus({preventScroll:true})})};
$('gpu').onclick=guiaFecha; $('guia').onkeydown=e=>{if(e.key==='Escape')guiaFecha()}; $('pgu').onclick=()=>{abre(false);guiaAbre()};
$('pout').onclick=()=>{sair();abre(false);$('per').focus()};
$('pse').onclick=()=>{$('lge').value=perfil?.email||'';abreEnt('esqueci')};
$('pdel').onclick=()=>{$('pdz').hidden=!$('pdz').hidden;if(!$('pdz').hidden)$('pdn').focus()};
$('pdn').onclick=()=>{$('pdz').hidden=true;$('pdel').focus()};
$('pds').onclick=async()=>{$('pde').textContent='';$('pds').disabled=true;try{await nv('POST','rpc/apagar_minha_conta',{});sair('Sua conta e seus dados foram apagados.')}catch{$('pde').textContent='Não consegui apagar agora. Tente de novo.'}$('pds').disabled=false};
async function gApi(metodo,caminho,corpo){
  const r=await fetch(G_API+caminho,{method:metodo,headers:{Authorization:'Bearer '+await gToken(),'Content-Type':'application/json'},body:corpo&&JSON.stringify(corpo)});
  if(r.ok) return r.status===204?null:r.json(); if(r.status===401) delete gTok[G_ESCOPO]; const e=Error('A Agenda não respondeu. Tente de novo em alguns minutos.'); e.status=r.status; throw e;
}
const gSumiu=e=>e.status===404||e.status===410;
function gEvento(l){
  const u=new URL(linkAgenda(l)).searchParams, [a,b]=u.get('dates').split('/'), d=x=>x.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/,'$1-$2-$3T$4:$5:$6'), z=u.get('ctz');
  return {summary:u.get('text'),description:u.get('details'),start:{dateTime:d(a),timeZone:z},end:{dateTime:d(b),timeZone:z},recurrence:[u.get('recur')],reminders:{useDefault:false,overrides:[{method:'email',minutes:0},{method:'popup',minutes:0}]}};
}
async function gFaz(f){$('gin').disabled=$('gout').disabled=true;$('gst').textContent='Enviando…';try{if(!NAT&&!window.google?.accounts?.id)await gScript();await gToken();$('gst').textContent=await f();gFalhou=false}catch(e){gFalhou=true;$('gst').textContent=(e instanceof TypeError?'Sem conexão com o Google.':e.message)+' Se preferir, use o botão "Adicionar à Google Agenda".'}finally{$('gin').disabled=$('gout').disabled=false;gBotoes()}}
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
const tiraAgenda=()=>gFaz(async()=>{const {ag,ev}=STO.config.get('google')||{};if(ev)try{await gApi('DELETE',`/${encodeURIComponent(ag)}/events/${encodeURIComponent(ev)}`)}catch(e){if(!gSumiu(e))throw e} await grava('config','google',{ag});return 'Lembrete removido da sua Agenda.'}); $('gout').onclick=tiraAgenda;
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
  $('pfig').innerHTML=l.length?`<div><span>Últimos 12 meses</span><b>${brl(t12)}</b></div><div><span>Média dos meses com pagamento</span><b>${brl(com?t12/com:0)}</b></div><div><span>Total recebido</span><b>${brl(soma(l,x=>x.v))}</b></div>`:pronto?'<p class="vz">Nada registrado ainda. Quando um dividendo cair na conta, anote aqui para ver sua renda real mês a mês.</p>':'';
  $('plm').hidden=l.length<=3; $('plm').textContent=tudoP?'Mostrar menos':'Mostrar todos';
  $('pgr').hidden=!mx; const nomes=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  $('pbar').innerHTML=V.map(v=>`<div>${v?`<span>${v<100?num(v).replace(/,00$/,''):short(Math.round(v))}</span>`:''}<i style="height:${mx?v/mx*85:0}%"></i></div>`).join(''); $('pax').innerHTML=M.map((m,i)=>`<span>${i%2?nomes[+m.slice(5)-1]:''}</span>`).join('');
  $('pl').innerHTML=l.slice(0,tudoP?1e4:3).map(x=>`<div class="li"><b>${esc(x.t)}</b><b class="up">+ ${brl(x.v)}</b><span>${dia2(x.data)}</span>${opc(btn('dq',x.id,'Editar')+btn('dp',x.id,'Excluir'),"dividendo de "+esc(x.t))}</div>`).join('');
}
let ped=null;
function modoP(id){const o=STO.proventos.get(id); ped=o?id:null; $('ph').textContent=o?'Editar dividendo':'Registrar dividendo'; $('pc').hidden=!o; $('pe').textContent=$('pht').textContent=''; if(!o){$('pva').value='';$('pda').value=hoje();return}
  if(![...$('psel').options].some(x=>x.value===o.t))$('psel').add(new Option(o.t,o.t)); $('psel').value=o.t; $('pda').value=o.data; $('pva').value=num(o.v)}
$('pc').onclick=()=>{modoP(null);fechaForm('pf')};
$('pf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const t=$('psel').value,d=$('pda').value,v=ler($('pva').value),E=m=>$('pe').textContent=m;
  if(!t) return E('Escolha um fundo.'); if(!dataOk(d)||d>hoje()) return E('Escolha a data em que o dinheiro caiu, até hoje.'); if(!(v>0)||v>1e8) return E('Informe quanto recebeu, como 10,74.');
  if([...STO.proventos.values()].some(x=>x.id!==ped&&x.t===t&&x.data===d&&Math.abs(x.v-v)<.005)) return E('Esse dividendo já está registrado.');
  E('');$('psv').disabled=true; const id=ped||novoId(), velho=STO.proventos.get(id); try{await grava('proventos',id,{t,v,data:d});modoP(null);velho?desfazer('pundo','Dividendo atualizado.',()=>grava('proventos',id,velho)):desfazer('pundo');fechaForm('pf')}catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')} $('psv').disabled=false});
$('pl').onclick=async e=>{const {dq}=e.target.dataset;if(dq){modoP(dq);foca('pf','pva');return}const id=e.target.dataset.dp,o=id&&STO.proventos.get(id);if(!o)return;try{await apaga('proventos',id);if(ped===id)modoP(null);desfazer('pundo',`Dividendo de ${o.t} excluído.`,()=>grava('proventos',id,o))}catch{$('pundo').textContent='Não consegui excluir. Tente de novo.'}};
/* juros compostos já guardados: cada depósito rende da própria data até hoje */
// e cada resgate sai do saldo na data em que foi feito.
const dias=(a,b)=>Math.max(0,Math.round((new Date(b+'T12:00')-new Date(a+'T12:00'))/864e5));
const saldoEm=(x,d)=>x.tp==='a'?d>=x.em?cent(x.q*x.p):x.v:saldoDe(x,d);
const valeHoje=x=>Math.max(0,saldoEm(x,hoje())), resgatado=x=>soma(x.rs,r=>r.v);
const falta=x=>x.rs.find(r=>r.data<x.data||saldoEm(x,r.data)<-.005); // resgate maior que o saldo da época
const nomeTp=x=>x.tp==='j'?'Outro':TIPOS[x.tp];
let jrg=null, jrk=null;
let jed=null;
// tipo aberto em "Meus investimentos": f são os fundos, os outros são depósitos que rendem juros
const NOMES={f:'Fundos imobiliários',a:'Ações e ETFs',c:'CDB ou caixinha',l:'LCI ou LCA',t:'Tesouro Selic',p:'Poupança',j:'Outro'}, tpA=()=>NOMES[S.b.tp]?S.b.tp:'f';
function trocaTipo(k){S.b.tp=NOMES[k]?k:'f';save();investimentos()}
function investimentos(){
  const k=tpA(); $('tps').innerHTML=Object.entries(NOMES).map(([i,n])=>`<button type="button" data-tp="${i}" aria-pressed="${i===k}">${n}<small>${TEM.por[i]>0?brl(TEM.por[i]):'Nada ainda'}</small></button>`).join('');
  $('ivf').hidden=k!=='f'||parte!=='inv'; $('prs').hidden=!ops().length&&!STO.proventos.size&&!aberto.has('pf'); $('tf').hidden=k!=='f'; $('ta2').hidden=k!=='a'; $('tj').hidden=k==='f'||k==='a'; if(k==='f') compras(); else if(k==='a') acoes(); else guardados(); dobra();
}
$('tps').onclick=e=>{const b=e.target.closest('[data-tp]');if(!b)return;const k=b.dataset.tp;trocaTipo(k);if(k==='a')modoA(null);else if(k!=='f')modoJ(null);$('tps').querySelector(`[data-tp=${k}]`).focus()};
function compras(){
  const l=movs('fundos',btn); $('fex').hidden=!l.length; $('fnt').hidden=!CART.size; $('fl').hidden=l.length>0;
  $('fl').innerHTML=!l.length&&pronto?'<p class="vz">Diga qual fundo comprou, quantas cotas e quanto pagou. O total e a renda por mês aparecem aqui.</p>':'';
}
// taxa sugerida para cada tipo, só enquanto a pessoa não digitou outra
function taxaPadrao(){
  if(jed||($('jt').value&&$('jt').value!==$('jt').dataset.auto)) return; const v=x=>String(x).replace('.',','), [t,u]={c:['100','c'],l:['90','c'],t:TX?[v(TX.selic),'a']:['',  'a'],p:TX?[v(TX.poupanca),'m']:['','m'],j:['','a']}[tpA()]||['','a'];
  $('jt').value=$('jt').dataset.auto=t; $('jtu').value=u;
}
function guardados(){
  const tp='fa'.includes(tpA())?'c':tpA(), l=[...STO.guardado.values()].filter(x=>x.tp===tp).sort(datasDesc), dep=soma(l,x=>x.v), resg=soma(l,resgatado), vale=TEM.por[tp]||0; $('jpb').hidden=!jed; $('jpl').classList.toggle('two',!!jed); if(!jed)$('jp').value=tp; taxaPadrao(); if(!$('jd').value) $('jd').value=hoje(); $('js').disabled=!pronto; $('jeb').hidden=$('jp').value==='p';
  $('jfig').innerHTML=l.length?`<div><span>Tem hoje</span><b>${brl(vale)}</b></div><div><span>Depositou</span><b>${brl(dep)}</b></div>${resg?`<div><span>Resgatou</span><b>${brl(resg)}</b></div>`:''}<div><span>Já rendeu</span><b class="up">+ ${brl(Math.max(0,vale+resg-dep))}</b></div>`:'';
  $('jl').innerHTML=l.length?l.map(x=>{const h=valeHoje(x),i=esc(x.id);return `<div class="li"><b>${esc(x.n||nomeTp(x))}</b><b>${brl(h)}</b><span>${dia2(x.data)}, ${brl(x.v)} a ${pct(x.tx*100)} ao ano${x.rs.length?`<br>Resgatou ${brl(resgatado(x))}`:''}${x.ven&&h>=.005?`<br>${x.ven<=hoje()?`<span style="color:var(--av)">Venceu em ${dia2(x.ven)}</span>`:`Vence em ${dia2(x.ven)}`}`:''}</span><span class="up" style="text-align:right">+ ${brl(h+resgatado(x)-x.v)}</span>${jrg===x.id?`<form class="rg" data-rg="${i}" novalidate><div class="two"><div><label class="t" for="rv">Valor resgatado</label><div class="f"><span>R$</span><input id="rv" inputmode="decimal" autocomplete="off" value="${x.rs[jrk]?num(x.rs[jrk].v):''}"></div></div><div><label class="t" for="rd">Data do resgate</label><div class="f"><input type="date" id="rd" value="${x.rs[jrk]?.data||hoje()}"></div></div></div><p class="err" id="re" role="alert"></p><div class="row"><button class="go">Salvar resgate</button><button type="button" class="lnk" data-rc="1">Cancelar</button></div></form>`:''}<div class="row" style="grid-column:1/-1">${h>=.005&&jrg!==x.id?`<button type="button" class="lnk" data-rj="${i}">Resgatar</button>`:''}<button type="button" class="lnk" data-pj="${i}">Repetir</button>${opc(btn('ej',x.id,'Editar')+btn('dj',x.id,'Excluir'),"depósito")}</div></div>`}).join(''):pronto?'<p class="vz">Registre quanto depositou, quando e a que taxa. O valor de hoje, já com os juros, aparece aqui.</p>':'';
}
/* ações e ETFs: a pessoa informa o preço. As regras da B3 não deixam o site redistribuir as cotações sem contrato. */
let aed=null; const nAc=n=>`${nc(n)} ${n===1?'ação':'ações'}`;
function acoes(){
  const l=[...STO.guardado.values()].filter(x=>x.tp==='a').sort((a,b)=>valeHoje(b)-valeHoje(a)), pago=soma(l,x=>x.v), vale=TEM.por.a||0, g=vale-pago; $('as').disabled=!pronto; if(!$('ad').value)$('ad').value=hoje();
  $('afig').innerHTML=l.length?`<div><span>Vale hoje</span><b>${brl(vale)}</b></div><div><span>Você pagou</span><b>${brl(pago)}</b></div><div><span>Resultado</span><b class="${cl(g)}">${sinal(g)} <span style="white-space:nowrap">(${pct(Math.round(g/pago*1e4)/100).replace('-','−')})</span></b></div>`:'';
  $('al').innerHTML=l.length?l.map(x=>{const v=valeHoje(x),g=v-x.v,i=esc(x.id),velho=diasEntre(x.em,hoje())>30;return `<div class="h"><b>${esc(x.n)}</b><b>${brl(v)}</b><div class="un"><span>Preço de ${dia2(x.em)}<b>${brl(x.p)}</b></span><span>Preço médio pago<b>${brl(x.pm)}</b></span><span>Quantidade<b>${nAc(x.q)}</b></span></div>
<p>Resultado <strong class="${cl(g)}">${sinal(g)}</strong>${velho?'. <span style="color:var(--av)">Faz mais de um mês que você não atualiza o preço</span>':''}</p><div class="row"><button type="button" class="lnk" data-ap="${i}">Atualizar preço</button><button type="button" class="lnk" data-ae="${i}">Editar</button><button type="button" class="lnk exc" data-ax="${i}">Excluir</button></div></div>`}).join(''):pronto?'<p class="vz">Diga qual ação ou ETF você tem, quantas e quanto pagou. O total entra na sua carteira.</p>':'';
}
function modoA(id){const o=STO.guardado.get(id), a=o?.tp==='a'?o:null; aed=a?id:null; $('ah').textContent=a?`Editar ${a.n}`:'Registrar ação ou ETF'; $('ac').hidden=!a; $('ae').textContent=''; $('at').value=a?a.n:''; $('aq').value=a?a.q:''; $('apm').value=a?num(a.pm):''; $('app').value=a?num(a.p):''; $('ad').value=a?a.data:hoje(); acoes()}
$('ac').onclick=()=>{modoA(null);fechaForm('af')};
$('af').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return; const E=t=>$('ae').textContent=t, n=$('at').value.trim().toUpperCase().replace(/F$/,''), q=ler($('aq').value), pm=ler($('apm').value), p=$('app').value.trim()?ler($('app').value):pm, d=$('ad').value, velho=STO.guardado.get(aed);
  if(!valida(n)) return E('Digite o código da ação, como PETR4 ou BOVA11.'); if(ativos().some(a=>a.t===n)) return E(`${n} é fundo imobiliário. Registre em Fundos imobiliários.`); if([...STO.guardado.values()].some(x=>x.tp==='a'&&x.n===n&&x.id!==aed)) return E(`Você já tem ${n} na lista. Edite a quantidade e o preço médio dela.`);
  if(!Number.isInteger(q)||q<1||q>1e8) return E('A quantidade precisa ser um número inteiro, como 10.'); if(!(pm>0)||pm>1e6) return E('Informe o preço médio que você pagou, como 32,50.'); if(!(p>0)||p>1e6) return E('Informe o preço de hoje, como 34,10.'); if(!dataOk(d)||d>hoje()||d<'1994-07-01') return E('Escolha a data da compra, até hoje.');
  E('');$('as').disabled=true; const id=aed||novoId(), em=velho&&velho.p===p?velho.em:hoje(), {id:_,...antes}=velho||{};
  try{await grava('guardado',id,{tp:'a',n,q,pm,p,em,v:cent(q*pm),data:d,tx:0,rs:[]});modoA(null);fechaForm('af');desfazer('aundo',velho?`${n} atualizada.`:`${n} salva.`,()=>velho?grava('guardado',id,antes):apaga('guardado',id))}catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')} $('as').disabled=false});
$('al').onclick=async e=>{const {ap,ae,ax}=e.target.dataset; if(ap||ae){modoA(ap||ae);foca('af',ap?'app':'aq');if(ap)$('app').select();return} const o=STO.guardado.get(ax);if(!o)return; const {id:_,...d}=o;
  try{await apaga('guardado',ax);if(aed===ax)modoA(null);desfazer('aundo',`${o.n} saiu da carteira.`,()=>grava('guardado',ax,d))}catch{$('aundo').textContent='Não consegui excluir. Tente de novo.'}};
function modoJ(id){const o=STO.guardado.get(id); jed=o?id:null; const k=o?o.tp:'fa'.includes(tpA())?'c':tpA(); if(k!==tpA()){S.b.tp=k;save()} $('jh').textContent=o?'Editar depósito':`Registrar em ${NOMES[k]==='Outro'?'outro investimento':NOMES[k]}`;$('jc').hidden=!o;$('je').textContent='';
  $('jv').value=o?num(o.v):'';$('jd').value=o?o.data:hoje(); $('jven').value=o?.ven||''; if(o){$('jn').value=o.n;$('jp').value=o.tp;$('jt').value=String(+(o.tx*100).toFixed(4)).replace('.',',');$('jtu').value='a'}else{$('jt').value='';$('jn').value=''} investimentos()}
$('jp').addEventListener('change',()=>{$('jeb').hidden=$('jp').value==='p'});
$('jc').onclick=()=>{modoJ(null);fechaForm('jf')};
$('jf').addEventListener('focusout',e=>{if(e.target.id!=='jv')return;const v=ler(e.target.value);if(v>0)e.target.value=num(v)});
$('jf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const v=ler($('jv').value),d=$('jd').value,t=ler($('jt').value,1),m=$('jtu').value==='m',cd=$('jtu').value==='c',ven=$('jp').value==='p'?'':$('jven').value,E=x=>$('je').textContent=x;
  if(!(v>0)||v>1e9) return E('Informe quanto depositou, como 500,00.'); if(!dataOk(d)||d>hoje()||d<'1994-07-01') return E('Escolha a data do depósito, até hoje.'); if(ven&&(!dataOk(ven)||ven<=d||ven>'2100')) return E('O vencimento precisa ser depois da data do depósito.'); if(t==null||isNaN(t)||t>(m?20:cd?300:200)) return E('Informe a taxa, como 10 ou 0,8.'); if(cd&&!TX) return E('Ainda não consegui buscar o CDI. Informe a taxa ao ano.');
  E('');$('js').disabled=true; const id=jed||novoId(), velho=STO.guardado.get(id), tx=m?Math.pow(1+t/100,12)-1:cd?cdiAno(t)/100:t/100, rs=velho?.rs||[];
  if(falta({v,data:d,tx,rs,ven})) return $('js').disabled=false,E('Com essa mudança, um resgate ficaria maior do que o saldo da época.');
  try{await grava('guardado',id,{tp:$('jp').value,n:$('jn').value.trim(),v,data:d,tx,...(ven?{ven}:{}),rs}); {const k=$('jp').value;modoJ(null);if(k!==tpA())trocaTipo(k)} fechaForm('jf'); desfazer('jundo',velho?'Depósito atualizado.':'Depósito salvo.',()=>velho?grava('guardado',id,velho):apaga('guardado',id))}
  catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')} $('js').disabled=false});
$('jl').addEventListener('submit',async e=>{e.preventDefault();const id=e.target.dataset.rg,o=STO.guardado.get(id),v=ler($('rv').value),d=$('rd').value,E=x=>$('re').textContent=x;if(!o)return;
  if(!(v>0)) return E('Informe quanto resgatou, como 200,00.'); if(!dataOk(d)||d>hoje()||d<o.data) return E('Escolha uma data entre o depósito e hoje.');
  const k=jrk, {id:_,...novo}=o, sem=o.rs.filter((_,i)=>i!==k); novo.rs=[...sem,{v,data:d}].sort((a,b)=>a.data<b.data?-1:1); if(falta(novo)) return E(`O saldo nessa data era de ${brl(Math.max(0,saldoEm({...o,rs:sem},d)))}, ou outro resgate depois dele ficaria sem saldo.`);
  jrg=jrk=null; try{await grava('guardado',id,novo);desfazer('jundo',`Resgate de ${brl(v)} salvo.`,()=>grava('guardado',id,o))}catch{jrg=id;jrk=k;$('jundo').textContent='Não consegui salvar o resgate. Tente de novo.'}});
$('jl').onclick=async e=>{const {ej,dj,rj,rc,pj}=e.target.dataset;if(pj){modoJ(pj);jed=null;$('jpb').hidden=true;$('jpl').classList.remove('two');$('jh').textContent='Repetir depósito';$('jd').value=hoje();$('jven').value='';abreForm('jf').scrollIntoView({block:'center'});$('jv').focus({preventScroll:true});return}if(rj||rc){jrg=rj||null;jrk=null;guardados();$('rv')?.focus();return}const o=STO.guardado.get(ej||dj);if(!o)return;
  if(ej){modoJ(ej);abreForm('jf').scrollIntoView({block:'center'});$('jv').focus({preventScroll:true});return}
  try{await apaga('guardado',dj);if(jed===dj)modoJ(null);desfazer('jundo','Depósito excluído.',()=>grava('guardado',dj,o))}catch{$('jundo').textContent='Não consegui excluir. Tente de novo.'}};
/* objetivo: junta o que a pessoa já tem com o que ela guarda por mês */
// Cada parte cresce à própria taxa; o dinheiro novo, à taxa média do que ela já tem (sem nada, 100% do CDI).
function taxasMinhas(){
  const P=[...STO.guardado.values()].map(x=>[valeHoje(x),x.tx]).concat(TEM.fii>0?[[TEM.fii,Math.pow(1+TEM.rf,12)-1]]:[]), t=soma(P,p=>p[0]), a=t>0?soma(P,p=>p[0]*p[1])/t:(TX?cdiAno(100)/100:.1);
  return {i:Math.pow(1+a,1/12)-1, a, tem:m=>soma(P,([v,x])=>v*Math.pow(1+x,m/12)), fator:m=>{const i=Math.pow(1+a,1/12)-1;return i>0?(Math.pow(1+i,m)-1)/i:m}};
}
const mesAno=m=>{const d=new Date(hoje()+'T12:00');d.setDate(1);d.setMonth(d.getMonth()+m);return d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})};
const mesesAte=f=>{const [a,b]=[hoje(),f].map(x=>x.split('-').map(Number));return (b[0]-a[0])*12+b[1]-a[1]-(b[2]<a[2]?1:0)};
let oVi='';
const ajMeta=()=>{const a=ler($('oa').value);return ajuste('o',a>0?a:0,MAX/12)};
function objetivo(){
  const o=STO.config.get('objetivo'), v=+o?.v||0, ap=Math.max(0,+o?.ap||0); $('os').disabled=!pronto; $('oop').hidden=!v;
  const k=JSON.stringify(o||0); if(k!==oVi){oVi=k;$('of').reset();S.b.aj={...S.b.aj,o:{rj:typeof o?.rj==='string'?o.rj:'',anos:{...(o?.anos||{})}}};sig['-o']='';if(v){$('on').value=String(o.n||'').slice(0,40);$('ov').value=num(v);$('oa').value=ap?num(ap):'';$('od').value=dataOk(o.ate)?o.ate:''}}
  if(!v&&pronto)poe('oa'); ajMeta();
  if(!v){$('or').innerHTML=pronto?'<p class="vz">Diga quanto quer juntar e quanto consegue guardar. Mostro quanto já andou e quando você chega lá, contando com o que já registrou.</p>':'';return}
  const T=taxasMinhas(), tem=TEM.vale, p=Math.min(100,Math.floor(tem/v*1000)/10), nome=o.n?esc(String(o.n).slice(0,40)):'Sua meta', L=[];
  const por={}, rj=ler(o.rj,1)||0; for(const a of chavesDe(o.anos||{})){const x=ler(o.anos[a]);if(x!=null&&!isNaN(x))por[a]=x}
  const nA=dataOk(o.ate)?mesesAte(o.ate):0, A=x=>aportesPorAno(x,por,rj/100,Math.max(MAX,nA)/12+2), Ap=A(ap), muda=Ap.some(x=>x!==ap);
  let m=0, s=0; while(m<=MAX&&T.tem(m)+s<v-.005){s=s*(1+T.i)+Ap[Math.floor(m/12)];m++}
  if(tem>=v-.005) L.push('<strong>Você chegou lá.</strong> O que você já tem cobre esse valor.');
  else if(m>MAX) L.push(ap||muda?'Com esse valor por mês, levaria mais de 60 anos. Tente guardar um pouco mais.':'Informe quanto guarda por mês para eu calcular quando você chega.');
  else L.push(`${muda?`Começando com ${brl(ap)} por mês e aplicando os reajustes, você`:ap?`Guardando ${brl(ap)} por mês, você`:'Sem guardar mais nada, você'} chega em <strong>${prazo(m)}</strong>, por volta de ${mesAno(m)}.`);
  if(tem<v-.005&&dataOk(o.ate)){const n=nA, f0=n>0?futuro(A(0),T.i,n):0, q=n>0?Math.max(0,(v-T.tem(n)-f0)/(futuro(A(1),T.i,n)-f0)):0;
    L.push(n<1?'A data que você escolheu já chegou. Escolha outra para eu refazer a conta.':q<.005?`Até ${dia(o.ate)}, ${f0>0&&T.tem(n)<v-.005?'os reajustes já bastam':'o que você já tem chega lá sozinho'}.`:`Para chegar até ${dia(o.ate)}, guarde <strong>${brl(Math.ceil(q*100)/100)}</strong> por mês${muda?' no começo, antes dos reajustes':''}${ap&&q>ap?`, ${brl(Math.ceil(q*100)/100-ap)} a mais do que hoje`:ap?'. O que você guarda hoje já basta':''}.`)}
  $('or').innerHTML=`<p style="margin:0">${nome}</p><p class="num big" style="margin:4px 0 12px">${p.toLocaleString('pt-BR',{maximumFractionDigits:1})}%</p><div class="bar" role="progressbar" aria-label="Quanto já andou" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(p)}" style="height:14px"><i style="width:${p}%"></i></div><p style="margin:12px 0 0">Você tem ${brl(tem)} de ${brl(v)}.</p>${L.map(x=>`<p style="margin:12px 0 0;max-width:60ch">${x}</p>`).join('')}<p class="note">A conta usa ${T.a>0?`${pct(T.a*100)} ao ano, ${tem>0?'a média do que você já tem':TX?'100% do CDI de hoje':'uma taxa de exemplo'}`:'os valores sem rendimento'}. Não desconta imposto e não é promessa de rendimento.</p>`;
}
$('of').addEventListener('focusout',e=>{if(!['ov','oa'].includes(e.target.id))return;const v=ler(e.target.value);if(v>0)e.target.value=num(v)});
$('of').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const v=ler($('ov').value),a=$('oa').value.trim()?ler($('oa').value):0,d=$('od').value,E=x=>$('oe').textContent=x;
  if(!(v>0)||v>1e9) return E('Informe quanto quer juntar, como 10.000,00.'); if(a==null||isNaN(a)||a<0||a>1e8) return E('Confira quanto guarda por mês, como 300,00.'); if(d&&(!dataOk(d)||d<=hoje())) return E('Escolha uma data depois de hoje.');
  if(ajMeta().erro) return E('Confira o reajuste anual.'); const j=ajE('o'), anos=Object.fromEntries(chavesDe(j.anos).filter(k=>ler(j.anos[k])!=null).map(k=>[k,j.anos[k]]));
  E('');$('os').disabled=true; try{await grava('config','objetivo',{n:$('on').value.trim(),v,ap:a,ate:d,...(ler(j.rj,1)>0?{rj:j.rj}:{}),...(Object.keys(anos).length?{anos}:{})});objetivo();fechaForm('of')}catch{E('Não consegui salvar. Tente de novo.')} $('os').disabled=false});
$('ox').onclick=async()=>{const o=STO.config.get('objetivo');try{await apaga('config','objetivo');objetivo();avisa('Meta excluída.',async()=>{await grava('config','objetivo',o);objetivo()})}catch{$('oe').textContent='Não consegui excluir. Tente de novo.'}};
/* projeção do que a pessoa já tem, com ou sem depósito por mês */
let hgeo=null;
function projecao(){
  const Z=[1,5,10,20].includes(S.b.hz)?S.b.hz:10, tem=TEM.vale>0; $('hg').hidden=!tem; $('hv').hidden=tem||!pronto; if(!tem) return;
  document.querySelectorAll('[data-z]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.z===Z));
  const hi=$('hap'); if(document.activeElement!==hi)hi.value=S.b.hap||''; const hl=ler(S.b.hap), hr=Number.isNaN(hl)||hl>1e8, J=ajuste('h',hr?0:hl||0,Z), Ap=J.erro?Array(Z).fill(0):J.A, nv=Ap.some(x=>x>0), TI=nv?taxasMinhas().i:0; hi.closest('.f').classList.toggle('bad',hr); $('hae').textContent=hr?'Confira o depósito por mês, como 300,00.':'';
  const ac=TEM.ac||0, G=[...STO.guardado.values()].filter(x=>x.tp!=='a').map(x=>[valeHoje(x),x.tx]), em=m=>{const f=TEM.fii*Math.pow(1+TEM.rf,m),j=m?soma(G,([v,t])=>v*Math.pow(1+t,m/12)):TEM.jur;const d=nv?futuro(Ap,0,m):0,n=nv?futuro(Ap,TI,m):0;return{m,f,j,d,n,t:f+j+n+ac,r:Math.max(0,f+j+n+ac-d-TEM.vale)}};
  const P=Array.from({length:Z===1?13:Z+1},(_,k)=>em(Z===1?k:k*12)), u=P.at(-1), nome=p=>!p.m?'Hoje':Z===1?`Mês ${p.m}`:`Ano ${p.m/12}`;
  $('hw').textContent=`Valor em ${Z} ${Z>1?'anos':'ano'}${nv?'':', sem novos depósitos'}`; $('ht').textContent=brl(u.t);
  $('hf').innerHTML=[['Você tem hoje',brl(TEM.vale),'--mint'],...(nv?[['Vai depositar',brl(u.d),'--mint']]:[]),['Vai render',brl(u.r),'--lime'],['Rende no próximo mês',brl(em(1).r)]].map(([l,v,c])=>`<div><span>${c?`<i style="background:var(${c})"></i>`:''}${l}</span><b>${v}</b></div>`).join('');
  const two=TEM.jur&&TEM.fii;
  const hm=vista('h',Z===1?'m':'a');
  poeTab('htb',[[hm?'Mês':'Ano',...(two?['Juros compostos','Fundos']:[]),...(nv?['Depositado']:[]),'Rendimento','Total'],...Array.from({length:(hm?Z*12:Z)+1},(_,k)=>em(hm?k:k*12)).map((p,k)=>[k||'Hoje',...(two?[brl(p.j),brl(p.f)]:[]),...(nv?[brl(p.d)]:[]),brl(p.r),brl(p.t)])]);
  const svg=$('hsv'),W=svg.clientWidth,H=svg.clientHeight; if(!W) return;
  const l=64,b=30,t=10,w=W-l,h=H-b-t,max=Math.max(...P.map(p=>p.t)),raw=max/4,p10=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].map(x=>x*p10).find(x=>x>=raw),top=Math.ceil(max/st)*st,y=v=>t+h-v/top*h,sl=w/P.length,bw=Math.min(sl*.72,56),ev=Math.max(1,Math.ceil(38/sl)); let o='';
  for(let v=0;v<=top+st/2;v+=st) o+=`<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-10}" y="${y(v)+4}" text-anchor="end">${short(v)}</text>`;
  P.forEach((p,i)=>{const cx=l+sl*(i+.5),x=cx-bw/2,y0=y(0),yb=y(TEM.vale+p.d),yt=y(p.t),q=0,g=yb-yt>4?2:0,
    bar=(a,z,c,rd)=>z-a<.5?'':`<path fill="var(${c})" d="M${x} ${z}V${a+Math.min(rd,z-a)}q0 ${-Math.min(rd,z-a)} ${rd} ${-Math.min(rd,z-a)}H${x+bw-rd}q${rd} 0 ${rd} ${Math.min(rd,z-a)}V${z}Z"/>`;
    o+=`<g>${bar(yb,y0,'--mint',yb-yt<.5?q:0)}${bar(yt,yb-g,'--lime',q)}</g>`; if(i%ev===0) o+=`<text x="${cx}" y="${H-6}" text-anchor="middle">${i?i:'Hoje'}</text>`});
  svg.innerHTML=o+`<text x="0" y="${H-6}">${Z===1?'Mês':'Ano'}</text>`; svg.setAttribute('viewBox',`0 0 ${W} ${H}`); hgeo={l,sl,P,W,nome}; $('htip').hidden=true;
}
const htip=e=>{if(!hgeo)return;const i=Math.floor((e.clientX-$('hsv').getBoundingClientRect().left-hgeo.l)/hgeo.sl),p=hgeo.P[i],T=$('htip');
  document.querySelectorAll('#hsv g').forEach((g,k)=>g.style.opacity=p&&k!==i?.55:1); if(!p){T.hidden=true;return}
  T.innerHTML=`<b>${hgeo.nome(p)}</b>`+[...(TEM.jur&&TEM.fii?[['Juros compostos',p.j],['Fundos',p.f]]:[]),...(TEM.ac?[['Ações, sem variação',TEM.ac]]:[]),...(p.d?[['Depositado',p.d]]:[]),['Rendimento',p.r],['Total',p.t]].map(([a,v])=>`<div><span>${a}</span><b>${brl(v)}</b></div>`).join('');
  T.hidden=false; const cx=hgeo.l+hgeo.sl*(i+.5); T.style.left=Math.max(0,Math.min(hgeo.W-250,cx>hgeo.W/2?cx-hgeo.sl/2-258:cx+hgeo.sl/2+8))+'px'};
$('hsv').addEventListener('pointermove',htip);$('hsv').addEventListener('pointerdown',htip);$('hsv').addEventListener('pointerleave',()=>{$('htip').hidden=true;document.querySelectorAll('#hsv g').forEach(g=>g.style.opacity=1)});
$('hz').onclick=e=>{const z=+e.target.dataset.z;if(z){S.b.hz=z;projecao();save()}};
$('hap').addEventListener('input',e=>{S.b.hap=e.target.value;projecao();save()});
$('hap').addEventListener('focusout',e=>{const v=ler(e.target.value);if(v>0&&v<=1e8){S.b.hap=e.target.value=num(v);save()}});
$('oa').addEventListener('input',()=>ajMeta());
/* evolução: refaz a carteira em cada fim de mês a partir dos registros */
const mesDe=d=>d.slice(0,7), fimMes=m=>{const [a,b]=m.split('-').map(Number);return iso(new Date(a,b,0))};
function pontos(){
  const O=ops(), G=[...STO.guardado.values()], D=[...O.map(o=>o.data),...G.map(g=>g.data)].filter(Boolean).sort(); if(!D.length) return []; const h=hoje(), ds=[D[0]];
  for(let m=mesDe(D[0]);m<=mesDe(h);){const f=fimMes(m);if(f>ds.at(-1)&&f<h)ds.push(f);const [a,b]=m.split('-').map(Number);m=iso(new Date(a,b,1)).slice(0,7)} if(h>ds.at(-1)) ds.push(h);
  return ds.slice(-37).map(d=>{const px=STO.config.get('px-'+mesDe(d))||{}; let fii=0,custo=0;
    for(const c of posicoes(O.filter(o=>o.data<=d)).m.values()){const p=d===h?hojeP(c.t)||c.pm:+px[c.t]||c.pm;fii+=c.q*p;custo+=c.q*c.pm}
    const g=G.filter(x=>x.data<=d), jur=soma(g,x=>Math.max(0,saldoEm(x,d))), pos=soma(g,x=>x.v-soma(x.rs.filter(r=>r.data<=d),r=>r.v));
    return {d,vale:d===h&&TEM.ok?TEM.vale:fii+jur,pos:Math.max(0,custo+pos)}});
}
// Quanto rendeu 100% do CDI entre duas datas: meses fechados pela série do Banco Central, mês atual pela taxa de hoje
function cdiFator(de,ate){
  let f=1; for(let d=de;d<ate;){const m=mesDe(d),fm=fimMes(m),[a,b]=m.split('-').map(Number),prox=iso(new Date(a,b,1)),x=prox<ate?prox:ate,n=+fm.slice(8),v=TX.cdiMes?.[m]; if(v==null&&m<Object.keys(TX.cdiMes||{}).sort().at(-1)) return null;
    f*=v!=null?Math.pow(1+v/100,dias(d,x)/n):Math.pow(1+TX.cdi/100,dias(d,x)/365); d=x} return f;
}
function contraCdi(){
  const O=ops(), G=[...STO.guardado.values()]; if(!TX||O.some(o=>!o.data)) return null;
  const F=[...O.map(o=>[o.data,o.tp==='V'?-o.q*o.v:o.q*o.v]),...G.flatMap(g=>[[g.data,g.v],...g.rs.map(r=>[r.data,-r.v])]),...[...STO.proventos.values()].map(p=>[p.data,-p.v])]; if(!F.length) return null;
  const ini=F.map(x=>x[0]).sort()[0]; if(dias(ini,hoje())<30) return {cedo:true}; const ms=Object.keys(TX.cdiMes||{}).sort(); if(!ms.length||mesDe(ini)<ms[0]) return null;
  let t=0; for(const [d,v] of F){const f=cdiFator(d,hoje());if(f==null)return null;t+=v*f} return {t};
}
let egeo=null;
function evolucao(){
  const P=pontos(); $('evs').hidden=!P.length; if(!P.length) return; const ok=P.length>1, u=P.at(-1); $('evg').hidden=!ok; $('evv').hidden=ok;
  const c=contraCdi(), x=c&&!c.cedo?TEM.vale-c.t:0; $('evc').hidden=!ok||!c;
  if(c) $('evc').innerHTML=c.cedo?'<p style="margin:0">A comparação com o CDI aparece quando seu primeiro registro completar 30 dias.</p>':`<p style="margin:0"><strong>Sua carteira e o CDI</strong></p><p style="margin:6px 0 0">Você tem ${brl(TEM.vale)}. Com as mesmas entradas e saídas a 100% do CDI, teria ${brl(Math.max(0,c.t))}. ${Math.abs(x)<.005?'É o mesmo valor.':`Sua carteira está <strong class="${cl(x)}">${brl(Math.abs(x))} ${x>0?'acima':'abaixo'} do CDI</strong>.`}</p><p class="hint" style="margin-top:6px">Antes do imposto. Os dividendos que você registrou contam como dinheiro que saiu da carteira.</p>`;
  if(!ok) return; const g=u.vale-u.pos;
  $('evf').innerHTML=[['Vale hoje',brl(u.vale),'--lime'],['Você colocou',brl(u.pos),'--mint'],['Diferença',`<span class="${cl(g)}" style="font:inherit;display:inline">${sinal(g)}</span>`]].map(([l,v,k])=>`<div><span>${k?`<i style="background:var(${k})"></i>`:''}${l}</span><b>${v}</b></div>`).join('');
  const nome=p=>dia2(p.d); const em_=vista('e','m'); poeTab('etb',[['Data','Você colocou','Valia','Diferença'],...P.filter((p,i)=>em_||P[i+1]?.d.slice(0,4)!==p.d.slice(0,4)).reverse().map(p=>[nome(p),brl(p.pos),brl(p.vale),sinal(p.vale-p.pos)])]);
  const svg=$('esv'),W=svg.clientWidth,H=svg.clientHeight; if(!W) return;
  const l=64,b=30,t=10,w=W-l-10,h=H-b-t,max=Math.max(...P.map(p=>Math.max(p.vale,p.pos)),1),raw=max/4,p10=10**Math.floor(Math.log10(raw)),st=[1,2,2.5,5,10].map(z=>z*p10).find(z=>z>=raw),top=Math.ceil(max/st-1e-9)*st,T0=+new Date(P[0].d),T1=+new Date(u.d),X=p=>l+(+new Date(p.d)-T0)/(T1-T0)*w,y=v=>t+h-v/top*h; let o='';
  for(let v=0;v<=top+st/2;v+=st) o+=`<line x1="${l}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${l-10}" y="${y(v)+4}" text-anchor="end">${short(v)}</text>`;
  const linha=(k,c)=>`<path fill="none" stroke="var(${c})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" d="M${P.map(p=>X(p)+' '+y(p[k])).join('L')}"/>`;
  o+=linha('pos','--mint')+linha('vale','--lime')+`<circle cx="${X(u)}" cy="${y(u.vale)}" r="5" fill="var(--lime)" stroke="var(--bg)" stroke-width="2"/><g id="eg"></g>`;
  let ult=-1e9; P.forEach((p,i)=>{const s=i===P.length-1?'Hoje':p.d.slice(5,7)+'/'+p.d.slice(2,4),fim=i===P.length-1,cx=X(p),a=fim?'end':i?'middle':'start',e=fim?cx-32:i?cx-18:cx; if(e<ult+10||(!fim&&(X(u)-cx<62||(i&&mesDe(p.d)===mesDe(P[0].d)))))return; o+=`<text x="${fim?W:cx}" y="${H-6}" text-anchor="${a}">${s}</text>`; ult=fim?W:i?cx+18:cx+36});
  svg.innerHTML=o; svg.setAttribute('viewBox',`0 0 ${W} ${H}`); egeo={P,X,y,W,t,h}; $('etip').hidden=true;
}
const etip=e=>{if(!egeo)return;const {P,X,y,W,t,h}=egeo,x=e.clientX-$('esv').getBoundingClientRect().left,p=P.reduce((a,b)=>Math.abs(X(b)-x)<Math.abs(X(a)-x)?b:a),T=$('etip');
  $('eg').innerHTML=`<line x1="${X(p)}" x2="${X(p)}" y1="${t}" y2="${t+h}" stroke="var(--mut)"/><circle cx="${X(p)}" cy="${y(p.pos)}" r="4.5" fill="var(--mint)" stroke="var(--bg)" stroke-width="2"/><circle cx="${X(p)}" cy="${y(p.vale)}" r="4.5" fill="var(--lime)" stroke="var(--bg)" stroke-width="2"/>`;
  T.innerHTML=`<b>${dia2(p.d)}</b>`+[['Você colocou',brl(p.pos)],['Valia',brl(p.vale)],['Diferença',sinal(p.vale-p.pos)]].map(([a,v])=>`<div><span>${a}</span><b>${v}</b></div>`).join(''); T.hidden=false; T.style.left=Math.max(0,Math.min(W-230,X(p)>W/2?X(p)-242:X(p)+12))+'px'};
$('esv').addEventListener('pointermove',etip);$('esv').addEventListener('pointerdown',etip);$('esv').addEventListener('pointerleave',()=>{$('etip').hidden=true;if($('eg'))$('eg').innerHTML=''});
// guarda o preço dos fundos da pessoa uma vez por mês e atualiza se mudar
let fotoT=0;
function foto(){
  clearTimeout(fotoT); fotoT=setTimeout(async()=>{ if(!pronto||!CART.size||!BD.ativos.length) return; const id='px-'+mesDe(hoje()), v=STO.config.get(id)||{}, n={};
    for(const t of CART.keys()){const p=hojeP(t);if(p>0)n[t]=p} if(Object.keys(n).some(t=>+v[t]!==n[t])) try{await grava('config',id,{...v,...n})}catch{} },2500);
}
/* próximos rendimentos */
function agenda(){
  const h=hoje(), lim=iso(new Date(Date.now()+31*864e5)), L=[...CART.values()].map(c=>{const a=achar(c.t),p=String(a?.pag||'').split('/').map(Number); if(!(a?.ult>0)||p.length!==3) return null;
    let y=p[2],m=p[1]-2,d; do{m++;d=iso(new Date(y,m,Math.min(p[0],new Date(y,m+1,0).getDate())))}while(d<h); return {t:c.t,q:c.q,u:a.ult,d,v:c.q*a.ult}}).filter(Boolean).sort((a,b)=>a.d<b.d?-1:1);
  $('agd').hidden=!L.length; if(!L.length) return; const s=L.filter(x=>x.d<=lim);
  $('agt').innerHTML=`Nos próximos 30 dias, seus fundos podem pagar cerca de <strong class="up">${brl(soma(s,x=>x.v))}</strong>.`;
  $('agl').innerHTML=L.map(x=>`<div class="li"><b>${esc(x.t)}</b><b class="up">${brl(x.v)}</b><span>Por volta de ${dia2(x.d)}, ${cotas(x.q)} × ${brl3(x.u)}</span></div>`).join('');
}
/* trabalhista: aprendiz, CLT e PJ. Estado em S.b.tr, só neste aparelho */
const WT={apr:'Jovem aprendiz',clt:'CLT',pj:'PJ'}, WK=['13','fg','fe','re'], WC={wsal:'sal',wini:'ini',wmot:'mot',wsai:'sai',wfim:'fim',wavi:'avi',wfer:'fer',wadi:'adi',wdia:'dia',wven:'ven',wfgt:'fgt',wdep:'dep',wreg:'reg',wimp:'imp',wmes:'mes'};
const WM={apr:[['fim','Fim do contrato'],['pedido','Pedi para sair'],['empresa','Empresa encerrou'],['justa','Falta grave']],clt:[['sem','Sem justa causa'],['pedido','Pedi para sair'],['acordo','Acordo'],['justa','Justa causa'],['fim','Fim do contrato temporário']]};
const WA={sem:[['i','Pago pela empresa'],['t','Trabalhado']],acordo:[['i','Pago pela metade'],['t','Trabalhado']],pedido:[['t','Trabalhado ou dispensado'],['n','Não cumprido']]};
const WD={apr:['Carteira assinada e contrato de até 2 anos','FGTS de 2% do salário por mês','13º salário','Férias de 30 dias com 1/3 a mais, depois de 12 meses. Para menor de 18, junto com as férias da escola','Até 6 horas por dia. Até 8 horas só para quem terminou o ensino fundamental, com as aulas incluídas','Vale-transporte','Menor de 18 não trabalha à noite','No fim do contrato: 13º, férias e saque do FGTS. Não tem aviso prévio nem multa de 40%'],
 clt:['FGTS de 8% do salário por mês','13º salário em duas parcelas: até 30 de novembro e até 20 de dezembro','Férias de 30 dias com 1/3 a mais, e a opção de vender 10 dias','Até 42 horas por semana e dois dias de descanso, desde 16/12/2026. Passa para 40 horas em 16/12/2027','Hora extra com pelo menos 50% a mais','Vale-transporte','Aviso prévio de 30 dias, mais 3 por ano de empresa, até 90','Demitido sem justa causa: multa de 40% do FGTS, saque e seguro-desemprego, se cumprir os requisitos'],
 pj:['A lei não garante 13º, férias, FGTS nem aviso prévio: vale o que está no contrato','Você emite nota e paga os próprios impostos','O INSS só conta se for pago. No MEI, ele já vem no boleto mensal','MEI pode faturar até R$ 81 mil por ano','Se tem horário fixo, chefe e não pode mandar outra pessoa no lugar, a Justiça pode reconhecer emprego, com os direitos da CLT']};
const WN={apr:'O Congresso aprovou o Estatuto do Aprendiz em dezembro de 2026, e ele ainda depende de sanção. Aqui valem as regras atuais.',clt:'Seu sindicato pode ter regras melhores. Confira a convenção da sua categoria.',pj:'O STF ainda vai decidir quando contratar como PJ é válido (Tema 1389).'};
const WX='É uma estimativa com as tabelas oficiais de INSS e Imposto de Renda. Não inclui horas extras, comissões, adicionais nem descontos como vale-transporte e plano de saúde. ', WO={'13':'Conta um mês quando você trabalhou 15 dias ou mais nele. A primeira parcela é metade, sem desconto. INSS e imposto saem na segunda.',
 fg:'O depósito é feito pela empresa e não sai do seu salário. O total estimado usa o salário de hoje em todos os meses e soma o 13º, sem o rendimento do fundo. O saldo certo está no app FGTS.',
 fe:'O salário das férias vem com 1/3 a mais, e o INSS e o imposto são calculados sobre essa soma. Os 10 dias vendidos não têm desconto. No holerite, o INSS pode mudar um pouco porque junta os outros dias do mês.',
 re:'Mês com 15 dias ou mais conta inteiro no 13º e nas férias. Aviso pago pela empresa conta como tempo de trabalho. Férias pagas na saída não têm INSS nem imposto. Sem o saldo do FGTS, usamos uma estimativa pelo salário de hoje. Quem está no saque-aniversário só saca a multa. Férias atrasadas mais de um ano podem ser pagas em dobro, e isso não entra aqui. A empresa tem 10 dias para pagar.',
 pj:'A conta parte de um ano CLT: 12 salários, 13º, 1/3 de férias e FGTS de 8%. Mostra quanto separar do que entra para ter o mesmo. No MEI, usa o boleto de serviços. Não compara INSS, imposto de renda da pessoa nem benefícios.'};
const trE=()=>S.b.tr&&typeof S.b.tr==='object'?S.b.tr:S.b.tr={}, linhas=(l)=>`<div class="figs">${l.filter(Boolean).map(([a,b,c])=>`<div><span>${a}</span><b class="${c||''}">${b}</b></div>`).join('')}</div>`, bl=(t,l)=>`<h3>${t}</h3>${linhas(l)}`, men=v=>'− '+brl(v), dOk=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')&&x>='1960-01-01'&&x<='2100-01-01';
function trCampos(){const x=trE(),t=WT[x.t]?x.t:'',mots=WM[t]||[]; if(!mots.some(m=>m[0]===x.mot))x.mot=mots[0]?.[0]; const av=t==='clt'&&WA[x.mot]||[]; if(!av.some(a=>a[0]===x.avi))x.avi=av[0]?.[0];
  const op=l=>l.map(([v,n])=>`<option value="${v}">${n}</option>`).join(''); $('wmot').innerHTML=op(mots); $('wavi').innerHTML=op(av);
  const s=salario(), pad={dia:'30',ven:'0',fer:'0',dep:'0',reg:'mei',imp:'6',mes:'12',sai:hoje(),sal:t!=='pj'&&s?num(s.v):''};
  for(const i in WC){const c=WC[i]==='sal'&&t==='pj'?'fat':WC[i]; $(i).value=x[c]??pad[WC[i]]??''}}
function trab(){const x=trE(),t=WT[x.t]?x.t:''; $('wq').hidden=!!t; $('wc').hidden=$('wds').hidden=!t; if(!t)return miniVe();
  trCampos(); const pj=t==='pj', k=pj?'pj':WK.includes(x.k)?x.k:'13'; document.querySelectorAll('#wtp [data-wt]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.wt===t)); document.querySelectorAll('[data-wk]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.wk===k)); $('wk').hidden=pj;
  $('wdt').textContent='Direitos: '+WT[t]; $('wdl').innerHTML=WD[t].map(d=>`<li>${d}</li>`).join(''); $('wdn').textContent=WN[t]; $('wno').textContent=(pj?'':WX)+WO[k]; trConta()}
function trConta(){const x=trE(),t=x.t,pj=t==='pj',k=pj?'pj':WK.includes(x.k)?x.k:'13', extra={emp:k==='re'&&t==='apr'&&x.mot==='empresa',av:k==='re'&&t==='clt'&&!!WA[x.mot],ve:k==='fe'&&t==='clt'&&$('wdia').value==='30',imp:pj&&$('wreg').value==='sim'};
  document.querySelectorAll('#wf [data-p]').forEach(e=>{const p=e.dataset.p;e.hidden=p in extra?!extra[p]:!p.split(' ').includes(k)}); $('wsl').textContent=pj?'Recebe por mês':'Salário bruto';
  const L=i=>{const v=ler($(i).value);return v==null?null:v}, sal=L('wsal'), ini=dOk($('wini').value)?dUTC($('wini').value):null, sai=dOk($('wsai').value)?dUTC($('wsai').value):null, dep=+$('wdep').value||0, hj=dUTC(hoje()), ano=+hoje().slice(0,4), tipo=t;
  const fg=L('wfgt'), ad=L('wadi'), prev=dOk($('wfim').value)?dUTC($('wfim').value):null; let e='',h='';
  const num0=(v,m)=>v==null||(!isNaN(v)&&v<=m);
  if(sal==null)e=''; else if(!(sal>0&&sal<=1e7))e='Confira o valor: use só números, como 1.500,00.'; else if(!num0(fg,1e9)||!num0(ad,1e7))e='Confira os valores: use só números, como 1.500,00.';
  else if(!pj&&ini!=null&&ini>(k==='re'?sai??hj:hj))e='A data em que começou vem depois da saída ou de hoje.'; else if(k==='re'&&extra.emp&&prev!=null&&prev<=sai)e='O fim previsto precisa ser depois do último dia.';
  else if(pj&&extra.imp&&!(ler($('wimp').value||'0',1)>=0&&ler($('wimp').value||'0',1)<100))e='Informe os impostos de 0 a 99%.';
  $('we').textContent=e; const falta=!e&&(sal==null?(pj?'Informe quanto recebe por mês para ver a conta.':'Informe o salário bruto, antes dos descontos.'):k==='re'&&ini==null?'Informe quando você começou.':k==='re'&&sai==null?'Informe o último dia de trabalho.':'');
  let w='',v='',g='',o=''; const anoTab=k==='re'&&sai!=null?new Date(sai).getUTCFullYear():ano; usaAno(anoTab);
  if(!e&&!falta){
    if(k==='13'){const r=decimo({sal,ini,ano,dep}); w=`13º de ${ano}, líquido`; v=brl(r.liq); g=ini==null?'Considerando o ano inteiro. Informe quando começou para ver o proporcional.':`${r.av} de 12 meses contam neste ano.`;
      o=linhas([['Valor bruto',brl(r.bruto)],['INSS',men(r.inss)],['Imposto de renda',r.ir?men(r.ir):'Isento']])+bl('Parcelas',[['1ª, até 30 de novembro',brl(r.p1)],['2ª, até 20 de dezembro',brl(r.p2)]])}
    if(k==='fg'){const q=aliqFgts(tipo),dm=cent(sal*q); w='Depósito por mês'; v=brl(dm); g=`${q*100}% do salário, pago pela empresa.`; const est=ini!=null?fgtsAte({sal,tipo,ini,ate:Math.min(hj,maisMeses(dUTC(hoje().slice(0,8)+'01'),0)-DIA),ano13:hoje().slice(5)>='12-20'?ano:ano-1}):null, base=fg??est;
      o=linhas([['No 13º',brl(cent(sal*q))],['No 1/3 de férias',brl(cent(sal*q/3))],['Em um ano',brl(cent(sal*q*(13+1/3)))]])+(base!=null?bl('Seu FGTS',[[fg!=null?'Saldo informado':'Depositado até agora (estimativa)',brl(base)],t==='clt'?['Multa de 40%, se for demitido',brl(cent(base*.4))]:null,t==='clt'?['Total em uma demissão',brl(cent(base*1.4)),'up']:['Pode sacar no fim do contrato',brl(base),'up']]):''); if(base==null)h='Informe quando começou ou o saldo para ver o total acumulado.'}
    if(k==='fe'){const r=ferias({sal,dias:+$('wdia').value||30,vende:extra.ve&&$('wven').value==='1',dep}); w='Férias, valor líquido'; v=brl(r.liq); if(ini!=null){const n=mesesCheios(ini,hj),a=Math.floor(n/12); g=n<12?`Você completa 12 meses em ${dia2(dTxt(maisMeses(ini,12)))}.`:`Você já completou ${a} ${a>1?'períodos':'período'} de 12 meses.`}
      const m=ini!=null?mesesFerias(ini,hj)%12:0, pr=cent(sal*m/12); o=linhas([[`Salário de ${r.d} dias`,brl(r.f)],['1/3 a mais',brl(r.t)],r.abono?['10 dias vendidos, com 1/3',brl(r.abono)]:null,['INSS',men(r.inss)],['Imposto de renda',r.ir?men(r.ir):'Isento']])+(m?bl('Proporcional até hoje',[[`${m} de 12 meses`,brl(pr)],['1/3 a mais',brl(cent(pr/3))],['Total',brl(cent(pr*4/3)),'up']]):'')}
    if(k==='re'){const r=rescisao({tipo,motivo:x.mot,sal,ini,sai,aviso:x.avi,vencidas:+$('wfer').value||0,dep,fgts:fg,adiantado:ad||0,previsto:prev}); w='Você recebe da empresa'; v=brl(r.liq); g=r.saca?`Mais ${brl(r.saca)} de FGTS para sacar.`:'Nesse caso, o FGTS fica na conta e não pode ser sacado agora.';
      if(r.anos&&$('wfer').value==='0')h=`Você completou ${r.anos} ${r.anos>1?'períodos':'período'} de 12 meses. Se não tirou alguma dessas férias, marque em "Férias não tiradas".`; if(extra.emp&&prev==null)h='Informe o fim previsto do contrato para incluir a indenização.';
      o=bl('A receber',[[`Salário de ${r.dias} dias`,brl(r.saldo)],r.vAv?[`Aviso prévio de ${pct(r.dInd).replace('%','')} dias`,brl(r.vAv)]:null,r.d13?[`13º, ${r.av13}/12`,brl(r.d13)]:null,r.fp?[`Férias, ${r.avF}/12`,brl(r.fp)]:null,r.fv?['Férias não tiradas',brl(r.fv)]:null,r.t3?['1/3 das férias',brl(r.t3)]:null,r.multa479?['Indenização pelo fim antecipado',brl(r.multa479)]:null,['Total',brl(r.bruto)]])
       +bl('Descontos',[['INSS do salário',men(r.inss)],r.inss13?['INSS do 13º',men(r.inss13)]:null,r.ir+r.ir13?['Imposto de renda',men(r.ir+r.ir13)]:null,r.falta?['Aviso não cumprido',men(r.falta)]:null,r.ad?['13º já recebido',men(r.ad)]:null,['Total',men(r.desc)]])
       +bl('FGTS',[[fg!=null?'Saldo informado':'Saldo estimado',brl(r.base)],['Depósito da rescisão',brl(r.dep8)],r.multa?[`Multa de ${r.pMulta*100}%`,brl(r.multa)]:null,['Pode sacar',r.saca?brl(r.saca):'Não',r.saca?'up':'']])}
    if(pj){const mei=$('wreg').value==='mei',das=cent(minimoDe(ano)*.05)+5,imp=mei?das:sal*ler($('wimp').value||'0',1)/100,m=+$('wmes').value||12,r=pjConta({fat:sal,imp,meses:m}); w='Equivale a um salário CLT de'; v=brl(r.x); g='Para igualar 13º, férias e FGTS, separe parte do que recebe.';
      o=linhas([[mei?'Boleto do MEI':'Impostos',men(cent(imp))],['Sobra por mês',brl(r.n)]])+bl('Separe todo mês',[['Para o 13º',brl(r.r13)],['Para as férias',brl(r.rf)],['Para a reserva, no lugar do FGTS',brl(r.rg)],['Livre para gastar',brl(r.x),'up']]); if(mei&&sal*m>TRAB.mei)h='Passa do limite do MEI, de R$ 81 mil por ano. Escolha "Simples ou outro".'}
    if(!pj&&k!=='fg'&&anoTab>2026)h=(h?h+' ':'')+(TRAB.ano<anoTab?`O INSS ainda usa a tabela de ${TRAB.ano}. A de ${anoTab} entra aqui sozinha quando sair a inflação oficial de ${anoTab-1}, em janeiro.`:`O INSS de ${anoTab} foi corrigido pela inflação oficial (INPC). O imposto de renda segue a tabela de 2026.`);
  }
  $('wh').textContent=falta||h; $('wr').hidden=!!e||!!falta; $('ww').textContent=w; $('wv').textContent=v; $('wg').textContent=g; $('wl').innerHTML=o; miniVe()}
document.querySelectorAll('[data-wt]').forEach(b=>b.onclick=()=>{trE().t=b.dataset.wt;trab();save();if(b.closest('#wq'))scrollTo(0,0)});
$('wk').onclick=e=>{const k=e.target.dataset.wk;if(k){trE().k=k;trab();save()}};
$('wf').addEventListener('submit',e=>e.preventDefault());
$('wf').addEventListener('input',e=>{const x=trE(),c=WC[e.target.id];if(!c)return;x[c==='sal'&&x.t==='pj'?'fat':c]=e.target.value;if(c==='mot')trCampos();trConta();save()});
$('wf').addEventListener('focusout',e=>{const c=WC[e.target.id];if(!['sal','fgt','adi'].includes(c))return;const v=ler(e.target.value);if(v!=null&&!isNaN(v)){const x=trE();x[c==='sal'&&x.t==='pj'?'fat':c]=e.target.value=num(v);save()}});
/* aviso de atualização */
let upVe=0, upAcao=null;
const visto=k=>{try{return sessionStorage.getItem(k)}catch{}}, marca=k=>{try{sessionStorage.setItem(k,1)}catch{}};
async function versoes(){
  upVe=Date.now(); let j; try{j=await (await fetch('versao.json',{cache:'no-store'})).json()}catch{return}
  const a=j.apk; $('dok').hidden=!a; $('dno').hidden=!!a;
  if(a&&/^https:\/\/|^[\w./-]+\.apk$/.test(a.arquivo)){$('dbt').href=a.arquivo;$('dinf').textContent=`Versão ${a.versao} · ${a.tamanho} · ${dia(a.data)} · Android ${a.android} ou mais novo`;$('dsh').textContent='Código de conferência (SHA-256): '+a.sha256}
  if(Array.isArray(j.novidades)){$('dnn').textContent=j.site;$('dnl').innerHTML=j.novidades.map(x=>`<li>${esc(x)}</li>`).join('');$('dnv').hidden=!j.novidades.length}
  if(j.site&&j.site!==VERSAO&&!visto('up-'+j.site)){upAcao=()=>{marca('up-'+j.site);location.reload()};avisaUp('Atualização disponível',`A versão ${j.site} já está pronta. Seus dados continuam salvos.`,'Atualizar agora','up-'+j.site)}
  else if(APP&&a&&a.codigo>APP&&!visto('apk-'+a.codigo)){upAcao=()=>{marca('apk-'+a.codigo);$('up').hidden=true;location.href=a.arquivo};avisaUp('Atualização do aplicativo',`Baixe a versão ${a.versao} e instale por cima. Seus dados continuam salvos.`,'Baixar','apk-'+a.codigo)}
}
let upK='';
function avisaUp(t,d,b,k){$('upt').textContent=t;$('upd').textContent=d;$('upb').textContent=b;upK=k;$('up').hidden=false}
$('upb').onclick=()=>upAcao?.(); $('upn').onclick=()=>{marca(upK);$('up').hidden=true};
addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-upVe>6e5)versoes()}); setInterval(()=>{if(!document.hidden)versoes()},18e5);
/* instalar no celular (só no site) */
let instala=null;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();if(!gTem())return;instala=e;$('ins').hidden=false});
$('ins').onclick=async()=>{if(!instala)return;instala.prompt();await instala.userChoice;instala=null;$('ins').hidden=true};
addEventListener('appinstalled',()=>$('ins').hidden=true);
if(gTem()&&'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
/* No celular, quem já tem registros vê primeiro os números: o formulário abre no botão. */
const aberto=new Set();
function dobra(){for(const [f,tem] of [['cf',ops().length],['pf',STO.proventos.size],['jf',[...STO.guardado.values()].some(g=>g.tp===tpA())],['af',[...STO.guardado.values()].some(g=>g.tp==='a')],['of',+STO.config.get('objetivo')?.v>0],['slf',!!salario()],['dspf',STO.despesas.size>0]]){
  const a=aberto.has(f), b=document.querySelector(`[data-abre=${f}]`); $(f).classList.toggle('tem',!!tem); $(f).classList.toggle('ab',a); b.textContent=a?'Fechar':b.dataset.t; b.setAttribute('aria-expanded',a)} grafC()}
const abreForm=f=>{aberto.add(f);dobra();if($(f).classList.contains('tem')&&matchMedia('(max-width:899px)').matches)camada(f,()=>sai(f));return $(f)}, fechaForm=f=>{aberto.delete(f);dobra();semCamada(f)};
function sai(f){if(f==='novo')return fecha();if(f==='cf')modo(null);if(f==='jf')modoJ(null);if(f==='pf')modoP(null);if(f==='dspf')modoD(null);fechaForm(f);document.querySelector(`[data-abre=${f}]`)?.focus({preventScroll:true})}
document.querySelectorAll('[data-vol]').forEach(b=>b.onclick=()=>sai(b.dataset.vol));
document.querySelectorAll('[data-abre]').forEach(b=>b.onclick=()=>{const f=b.dataset.abre;if(aberto.has(f))fechaForm(f);else abreForm(f).scrollIntoView({block:'center'})});
/* celular: enquanto o resultado está fora da tela, uma barra mostra o valor e leva até ele */
const MINI={juros:['when','tot','err'],rf:['rw','rt','rfe'],bolsa:['bw','btot','be'],trab:['ww','wv','we']}; let miniAlvo=null, miniT=0;
let miniFoco=null, altMax=[0,0];
const TECLA=()=>document.documentElement.classList.contains('tecla');
// teclado aberto: um campo está em uso e a tela encolheu. O menu de baixo sai para dar espaço.
function veTecla(){const w=innerWidth; if(altMax[0]!==w)altMax=[w,innerHeight]; altMax[1]=Math.max(altMax[1],innerHeight);
  document.documentElement.classList.toggle('tecla',altMax[1]-innerHeight>150&&!!document.activeElement?.matches('input:not([type=checkbox]),select'))}
veTecla(); ['focusin','focusout'].forEach(t=>document.addEventListener(t,()=>setTimeout(miniVe,60)));
function miniVe(){cancelAnimationFrame(miniT);miniT=requestAnimationFrame(()=>{ veTecla();
  const m=$('mini'), k=Object.keys(MINI).find(i=>!$(i).hidden), n=k&&$(MINI[k][1]), alt=innerHeight, on=!!n?.offsetParent&&matchMedia('(max-width:899px)').matches&&n.getBoundingClientRect().top>alt-90&&!!n.textContent&&!$(MINI[k][2]).textContent;
  m.hidden=!on; if(!on) return; miniAlvo=$(MINI[k][0]); m.firstChild.textContent=miniAlvo.textContent.replace(/, \S+ pagaria por mês cerca de$/,', por mês'); m.lastChild.textContent=n.textContent;
  const f=document.activeElement; if(TECLA()&&f){const c=f.getBoundingClientRect(),b=m.getBoundingClientRect(); if(f!==miniFoco&&c.bottom>b.top-8){miniFoco=f;scrollBy(0,c.bottom-b.top+24)}}else miniFoco=null})}
{const o=new MutationObserver(miniVe);Object.values(MINI).flat().forEach(i=>o.observe($(i),{childList:true,characterData:true,subtree:true}));
 addEventListener('scroll',miniVe,{passive:true});addEventListener('resize',miniVe);
 $('mini').onclick=()=>{document.activeElement?.blur();miniAlvo?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}}
document.querySelectorAll('details.tab').forEach(d=>{d.open=innerWidth>=900});
addEventListener('beforeprint',()=>document.querySelectorAll('details.tab,#rfx').forEach(d=>d.open=true));
/* início: o resumo de tudo que a pessoa registrou */
function inicio(){
  $('ist').hidden=pronto; const tem=TEM.vale>0, nome=String(perfil?.nome||'').trim().split(/\s+/)[0]; $('iola').textContent=nome?`Olá, ${nome}`:'Início';
  const M=pronto?movs('tudo',btn):[]; $('iva').hidden=!pronto||M.length>0; $('ich').hidden=!pronto||!M.length; if(!pronto){['ion','ilm','iul','idp','iav'].forEach(i=>$(i).hidden=true);return}
  const m=mesDe(hoje()), div=soma([...STO.proventos.values()].filter(x=>mesDe(x.data)===m),x=>x.v), mes=Math.max(0,jurosNoMes(m))+div;
  $('itot').textContent=brl(TEM.vale); $('irn').innerHTML=mes>=.005?`<b class="up">+ ${brl(mes)}</b> em ${new Date().toLocaleDateString('pt-BR',{month:'long'})}`:'Sem rendimento neste mês';
  const P=Object.entries(TEM.por).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]); $('ion').hidden=!tem;
  const qtd=k=>[...STO.guardado.values()].filter(x=>x.tp===k&&valeHoje(x)>0).length, det=k=>{if(k==='a'){const l=[...new Set([...STO.guardado.values()].filter(x=>x.tp==='a').map(x=>x.n))];return l.length>3?`${l.length} papéis`:l.join(', ')}if(k==='f'){const l=[...CART.values()].filter(c=>c.q>0).map(c=>c.t);return l.length>3?`${l.length} fundos`:l.join(', ')}const n=qtd(k);return n>1?`${n} depósitos`:n?'1 depósito':''};
  $('iond').innerHTML=P.map(([k,v])=>`<a class="bl" href="#carteira" data-ti="${k}"><h2>${k==='j'?'Outros':TIPOS[k]}</h2><b>${brl(v)}</b><span>${esc(det(k))}</span></a>`).join('');
  {const h=hoje(), lim=dTxt(dUTC(h)+30*DIA), av=[...STO.guardado.values()].filter(x=>x.ven&&x.ven<=lim&&valeHoje(x)>=.005).sort((a,b)=>a.ven<b.ven?-1:1).map(x=>{const n=diasEntre(h,x.ven), nt=nomeTp(x);return `<a class="bl" href="#carteira" data-ti="${x.tp}"><h2>${esc(x.n||nt)} ${x.ven<h?'já venceu':n===0?'vence hoje':n===1?'vence amanhã':`vence em ${n} dias`}</h2><b>${brl(valeHoje(x))}</b><span>${x.ven<h?`Venceu em ${dia2(x.ven)}. Registre o resgate ou mude o vencimento`:`${x.n?nt+', ':''}${dia2(x.ven)}`}</span></a>`});
   const ir=irFalta(), t=soma(ir,x=>x.pagar), p=ir[0]; if(p) av.push(`<a class="bl" href="#extrato"><h2>Imposto da venda de fundos</h2><b>${brl(t)}</b><span>${irTarde(p.m)?'O prazo já passou. Veja no Extrato':`Pague ${irPrazo(p.m)}`}</span></a>`);
   $('iav').hidden=!av.length; $('iav').innerHTML=av.join('')}
  $('ilm').hidden=$('lr').hidden; $('ilp').textContent=$('lp').textContent; $('ilt').textContent=$('lt').textContent; $('ilo').hidden=$('lok').hidden;
  {const m=hoje().slice(0,7),{l,t,s,sobra}=resumoD(m);$('idp').hidden=false;$('idh').textContent=l.length&&s?`${sobra<0?'Passou do salário':'Sobra'} em ${nomeMes(m)}`:'Despesas';$('idv').textContent=l.length?brl(s?Math.abs(sobra):t):'';const al=porCategoria(l).map(x=>[x.c,LIM()[x.c]?estadoLimite(x.v,LIM()[x.c]):'ok']).filter(x=>x[1]!=='ok').sort((a,b)=>(b[1]==='passou')-(a[1]==='passou'));$('idl').hidden=!al.length;$('idl').textContent=al.length?`${CATS[al[0][0]]} ${al[0][1]==='passou'?'passou do limite':'está perto do limite'}${al.length>1?`, e mais ${al.length-1}`:''}`:'';$('idt').textContent=l.length?s?`Despesas de ${brl(t)}`:`Gastos em ${nomeMes(m)}`:'Anote seus gastos e veja quanto sobra do salário'}
  trilha(); $('iul').hidden=!M.length; $('iuld').innerHTML=M.slice(0,4).map(x=>`<div class="li"><b>${esc(x.t)}</b><b class="${x.c||''}">${x.v}</b><span>${x.data?dia2(x.data):'Sem data'}</span>${opc(x.b,esc(x.t))}</div>`).join('');
}
$('ilo').onclick=()=>$('lok').click();
$('inicio').addEventListener('click',e=>{const ti=e.target.closest('[data-ti]')?.dataset.ti;if(ti){trocaTipo(ti);return} if(e.target.closest('[data-ex]')){location.hash='extrato';return} const f=e.target.closest('[data-ia]')?.dataset.ia;if(!f)return;if(f==='cf'||f==='pf')trocaTipo('f');if(f==='jf'&&'fa'.includes(tpA()))trocaTipo('c');
  vaiPara(f==='of'?'perfil':'inv',()=>{if(f==='jf')modoJ(null);if(f==='cf')modo(null);aberto.add(f);if(f==='pf'){$('prs').hidden=false;if(ped)modoP(null)}foca(f,{jf:'jv',cf:'cq',pf:'pva',of:'ov'}[f])})});
/* ---------- despesas: o que sai todo mês, comparado com o salário ---------- */
let dM=hoje().slice(0,7), dCat='', ded=null, dcMeu=false;
const nomeMes=(m,ano)=>new Date(m+'-15T12:00').toLocaleDateString('pt-BR',{month:'long',...(ano?{year:'numeric'}:{})}), dMin='2020-01', dMax=()=>mesMais(hoje().slice(0,7),24), prevM=m=>mesMais(m,-1);
$('dsp-c').innerHTML=Object.entries(CATS).map(([k,n])=>`<option value="${k}">${n}</option>`).join('');
// sugere a categoria pelo nome, até a pessoa escolher uma
const PISTAS=[['ass',/netflix|spotify|prime|disney|hbo|\bmax\b|youtube|globoplay|assinatura|icloud|game ?pass|chatgpt|claude|deezer/],['com',/ifood|lanche|pizza|restaurante|almoco|jantar|padaria|acai|hamburg|delivery|\bbar\b|cafe\b/],['mer',/mercado|feira|supermerc|atacad|acougue|hortifruti/],['tra',/uber|\b99\b|onibus|gasolina|combustivel|passagem|metro\b|estacionamento|oficina|ipva|moto\b|carro/],['con',/luz|energia|agua|internet|wi-?fi|celular|telefone|\bgas\b|condominio|vivo|claro|\btim\b/],['mor',/aluguel|moradia|iptu|casa\b|moveis/],['sau',/farmacia|remedio|medic|dentista|academia|consulta|exame|plano de saude|suplement|whey/],['est',/faculdade|mensalidade|curso|livro|escola|universidade|colegio|apostila/],['div',/emprestimo|financiamento|divida|juros|fatura/],['laz',/cinema|show|festa|jogo|steam|viagem|passeio/],['cpr',/roupa|tenis|shopee|amazon|mercado livre|presente|camisa|calca/]];
const semAc=t=>t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''), palpite=n=>{const t=semAc(n);return /mercado livre/.test(t)?'cpr':PISTAS.find(([,x])=>x.test(t))?.[0]||'out'};
const deM=m=>despesasDoMes([...STO.despesas.values()],m), totM=l=>cent(soma(l,d=>d.v)), nomeD=d=>d.n||CATS[d.c];
// só cobra o que ainda vem: contas que se repetem, ou com data futura, do mês atual em diante
const aPagar=d=>{const m=d.quando.slice(0,7);return m>=hoje().slice(0,7)&&(d.rep!=='n'||d.data>hoje())&&!d.pg.includes(m)}, temPg=d=>d.quando.slice(0,7)>=hoje().slice(0,7)&&(d.rep!=='n'||d.data>hoje());
// limite por mês de cada categoria: um item só, em config
const LIM=()=>Object.fromEntries(Object.entries(STO.config.get('limites')||{}).filter(([c,v])=>CATS[c]&&+v>0).map(([c,v])=>[c,+v]));
const linhaD=d=>`<div class="li"><b>${esc(nomeD(d))}</b><b>${brl(d.v)}</b><span>${dia2(d.quando)}, ${d.n?CATS[d.c]:'sem nome'}${d.rep==='p'?`, parcela ${d.k} de ${d.x}`:d.rep==='m'?', todo mês':''}${temPg(d)?aPagar(d)?', <span style="color:var(--av);white-space:nowrap">falta pagar</span>':', paga':''}</span>${opc(btn('xe',d.id,'Editar')+(temPg(d)?btn('xp',d.id,aPagar(d)?'Marcar como paga':'Marcar como não paga'):'')+btn('xd',d.id,'Excluir'),esc(nomeD(d)))}</div>`;
function resumoD(m){const l=deM(m), t=totM(l), s=salario();return{l,t,s,sobra:s?cent(s.v-t):null}}
function despesas(){
  if(!$('dsp-dt').value)$('dsp-dt').value=hoje(); $('dsp-s').disabled=!pronto; $('dsp-m').textContent=nomeMes(dM,true); $('dsp-a').disabled=dM<=dMin; $('dsp-d').disabled=dM>=dMax();
  const {l,t,s,sobra}=resumoD(dM), nm=nomeMes(dM), falta=cent(soma(l.filter(aPagar),d=>d.v)), ant=totM(deM(prevM(dM))), C=porCategoria(l), dif=cent(t-ant), fig=(a,b,k='')=>`<div><span>${a}</span><b class="${k}">${b}</b></div>`;
  // começo: sobra do mês
  let o='';
  if(!pronto) o='<p class="vz">Carregando seus registros…</p>';
  else if(!s) o=`<p style="font-size:17px;font-weight:600;margin:0">${l.length?`Você gastou em ${nm}`:'Veja quanto sobra do seu salário'}</p>${l.length?`<p class="num big">${brl(t)}</p>`:'<p class="gain" style="margin:6px 0 14px">Anote as contas e os gastos do dia a dia. O gráfico mostra para onde o dinheiro está indo.</p>'}<p style="margin:0 0 14px">Informe seu salário para ver quanto sobra.</p><button type="button" class="lnk" data-fo="slf:sv">Informar salário</button>`;
  else{const p=t/s.v*100, livre=cent(sobra-s.g);
    o=`<p style="font-size:17px;font-weight:600;margin:0">${sobra<0?`Você passou do salário em ${nm}`:`Sobra em ${nm}`}</p><p class="num big${sobra<0?' dn':''}">${brl(Math.abs(sobra))}</p><div class="bar"><i class="${p>100?'cheio':''}" style="width:${Math.min(100,p)}%"></i></div><p class="gain">${t?`As despesas são ${pct(Math.round(p))} do salário.`:`Nenhuma despesa em ${nm} ainda.`}</p>`
      +`<div class="figs">${fig('Salário',brl(s.v))}${fig('Despesas',t?'− '+brl(t):brl(0))}${falta?fig('Falta pagar',brl(falta)):''}${fig('Quer guardar',brl(s.g))}${fig('Livre depois de guardar',livre<0?'− '+brl(-livre):brl(livre),livre<0?'dn':'')}</div>`
      +(livre<0&&t?`<p class="gain" style="margin-top:10px">${sobra<=0?`Neste mês não sobra para guardar os ${brl(s.g)}.`:`Faltam ${brl(-livre)} para guardar os ${brl(s.g)} que você planejou.`}</p>`:'')}
  if(pronto&&ant&&t) o+=`<p class="gain" style="margin-top:10px">${Math.abs(dif)<.005?`Mesmo valor de ${nomeMes(prevM(dM))}.`:`${brl(Math.abs(dif))} ${dif>0?'a mais':'a menos'} que em ${nomeMes(prevM(dM))}.`}</p>`;
  $('dsp-res').innerHTML=o;
  // categorias e maiores gastos
  const LM=LIM(); for(const c of Object.keys(CATS))if(LM[c]&&!C.some(x=>x.c===c))C.push({c,v:0}); $('dsp-g').hidden=!C.length; $('dsp-tx').hidden=!l.length; if(!l.some(x=>x.c===dCat))dCat=''; if($('lm-f').hidden)$('lm-b').textContent='Definir limite por categoria';
  const antC=Object.fromEntries(porCategoria(deM(prevM(dM))).map(x=>[x.c,x.v])), mx=C[0]?.v||1;
  $('dsp-cat').innerHTML=C.map(({c,v})=>{const d=cent(v-(antC[c]||0));const L=LM[c], e=L&&estadoLimite(v,L); if(L) return `<div class="dcl"><button type="button" class="dcat" data-dc="${c}" aria-pressed="${dCat===c}"${v?'':' disabled'}><b>${CATS[c]}</b><b>${brl(v)}</b><span class="bar"><i class="${e}" style="width:${Math.min(100,v/L*100)}%"></i></span><small>Limite de ${brl(L)}</small><small class="${e}">${e==='passou'?`Passou ${brl(v-L)}`:Math.abs(L-v)<.005?'Chegou no limite':`${e==='perto'?'Só restam':'Restam'} ${brl(L-v)}`}</small></button>${opc(btn('lme',c,'Editar')+btn('lmx',c,'Excluir'),'limite de '+CATS[c])}</div>`;
    return `<button type="button" class="dcat" data-dc="${c}" aria-pressed="${dCat===c}"><b>${CATS[c]}</b><b>${brl(v)}</b><span class="bar"><i style="width:${v/mx*100}%"></i></span><small>${pct(Math.round(v/t*100))} dos gastos</small><small>${!ant?'':!antC[c]?'novo neste mês':Math.abs(d)<.005?'igual ao mês anterior':`${brl(Math.abs(d))} ${d>0?'a mais':'a menos'}`}</small></button>`}).join('');
  $('dsp-top').innerHTML=[...l].sort((x,y)=>y.v-x.v).slice(0,5).map(d=>`<div class="li"><b>${esc(nomeD(d))}</b><b>${brl(d.v)}</b><span>${CATS[d.c]}</span><span style="text-align:right">${s?pct(Math.round(d.v/s.v*1000)/10)+' do salário':pct(Math.round(d.v/t*100))+' dos gastos'}</span></div>`).join('');
  // lista
  const F=(dCat?l.filter(d=>d.c===dCat):l).sort((x,y)=>x.quando<y.quando?1:x.quando>y.quando?-1:y.v-x.v);
  $('dsp-l').hidden=!l.length; $('dsp-lh').textContent=dCat?CATS[dCat]:'Todas as despesas'; $('dsp-lt').hidden=!dCat; $('dsp-li').innerHTML=F.map(linhaD).join('');
  // mês a mês: do primeiro registro (no máximo 12) até o mês atual
  const todas=[...STO.despesas.values()], at=hoje().slice(0,7), pri=todas.reduce((x,d)=>d.data.slice(0,7)<x?d.data.slice(0,7):x,at), n=Math.max(6,Math.min(12,mesNum(at)-mesNum(pri)+1));
  $('dsp-q').hidden=!todas.some(d=>d.data.slice(0,7)<=at); if($('dsp-q').hidden)return;
  const nmC=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'], G=Array.from({length:n},(_,i)=>{const m=mesMais(at,i-n+1),x=deM(m),fx=totM(x.filter(d=>d.rep!=='n'));return{m,n:nmC[+m.slice(5)-1],t:nomeMes(m,true),fx,di:cent(totM(x)-fx)}}), com=G.filter(g=>g.fx+g.di>0), med=com.length?cent(soma(com,g=>g.fx+g.di)/com.length):0, maior=com.reduce((x,g)=>!x||g.fx+g.di>x.fx+x.di?g:x,null);
  $('dsp-qf').innerHTML=`<div><span><i style="background:var(--mint)"></i>Contas que se repetem</span><b>${brl(G.at(-1).fx)}</b></div><div><span><i style="background:var(--lime)"></i>Dia a dia</span><b>${brl(G.at(-1).di)}</b></div>`+(com.length>1?fig('Média por mês',brl(med))+fig('Mês mais caro',`${nomeMes(maior.m)}, ${brl(maior.fx+maior.di)}`):'');
  pilha('dsp-sv','dsp-tp',G,[['fx','Contas que se repetem','--mint'],['di','Dia a dia','--lime']],'Mês');
  poeTab('dsp-tb',[['Mês','Se repetem','Dia a dia','Total',...(s?['Sobra']:[])],...[...com].reverse().map(g=>[g.t,brl(g.fx),brl(g.di),brl(g.fx+g.di),...(s?[g.fx+g.di>s.v?'− '+brl(g.fx+g.di-s.v):brl(s.v-g.fx-g.di)]:[])])]);
}
const andaM=q=>{dM=mesMais(dM,q);dCat='';if(ded)modoD(null);else if(!$('dspf').classList.contains('ab')||!$('dsp-v').value)$('dsp-dt').value=dM===hoje().slice(0,7)?hoje():dM+'-01';despesas()};
$('dsp-a').onclick=()=>andaM(-1); $('dsp-d').onclick=()=>andaM(1); $('dsp-lt').onclick=()=>{dCat='';despesas()};
function abreLim(c,edita){$('lm-c').value=c;$('lm-v').value=LIM()[c]?num(LIM()[c]):'';$('lm-h').textContent=edita?'Editar limite':'Definir limite';$('lm-e').textContent='';$('lm-f').hidden=false;$('lm-b').hidden=true;$('lm-f').scrollIntoView({block:'center'});$('lm-v').focus({preventScroll:true})}
const fechaLim=()=>{$('lm-f').hidden=true;$('lm-b').hidden=false};
const poeLim=o=>Object.keys(o).length?grava('config','limites',o):apaga('config','limites');
$('lm-c').innerHTML=$('dsp-c').innerHTML; $('lm-b').onclick=()=>{const L=LIM(),c=porCategoria(deM(dM)).find(x=>!L[x.c])?.c||Object.keys(CATS).find(k=>!L[k])||'mer';abreLim(c)}; $('lm-x').onclick=()=>{fechaLim();$('lm-b').focus()};
$('lm-c').addEventListener('change',()=>{const v=LIM()[$('lm-c').value];$('lm-v').value=v?num(v):''});
$('lm-f').addEventListener('focusout',e=>{if(e.target.id!=='lm-v')return;const v=ler(e.target.value);if(v>0)e.target.value=num(v)});
$('lm-f').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const c=$('lm-c').value,v=ler($('lm-v').value),o=LIM();if(!(v>0)||v>1e8){$('lm-e').textContent='Informe o limite por mês, como 200,00.';return}
  $('lm-e').textContent='';try{await poeLim({...o,[c]:v});fechaLim();despesas();avisa(`Limite de ${CATS[c]} salvo: ${brl(v)} por mês.`,()=>poeLim(o))}catch{$('lm-e').textContent='Não consegui salvar. Tente de novo.'}});
$('dsp-cat').onclick=async e=>{const {lme,lmx}=e.target.dataset;if(lme)return abreLim(lme,true);
  if(lmx){const o=LIM(),n={...o};delete n[lmx];try{await poeLim(n);fechaLim();avisa(`Limite de ${CATS[lmx]} excluído.`,()=>poeLim(o))}catch{$('lm-e').textContent='';avisa('Não consegui excluir o limite.',()=>poeLim(n));$('avz').lastElementChild.textContent='Tentar de novo'}return}
  const b=e.target.closest('[data-dc]');if(!b)return;dCat=dCat===b.dataset.dc?'':b.dataset.dc;despesas();if(dCat)$('dsp-l').scrollIntoView({block:'start'});else document.querySelector(`[data-dc=${b.dataset.dc}]`)?.focus({preventScroll:true})};
function ajeitaD(){const r=$('dsp-r').value, d=$('dsp-dt').value, v=ler($('dsp-v').value), x=+$('dsp-x').value, o=STO.despesas.get(ded), T=[];
  $('dsp-xb').hidden=r!=='p'; $('dsp-vl').textContent=r==='p'?'Valor da parcela':'Valor'; $('dsp-dl').textContent=r==='p'&&!ded?'Primeira parcela':r==='m'?'Vencimento':'Data';
  if(r==='p'&&v>0&&x>=2&&Number.isInteger(x)) T.push(`${x} parcelas de ${brl(v)} dão ${brl(v*x)}.`);
  if(r==='m'&&!o) T.push('Entra sozinha todo mês, a partir dessa data.');
  if(o?.rep==='m'&&dataOk(d)&&d.slice(0,7)>o.data.slice(0,7)) T.push(`A mudança vale de ${nomeMes(d.slice(0,7),true)} em diante. Os meses anteriores ficam como estão.`);
  $('dsp-t').hidden=!T.length; $('dsp-t').textContent=T.join(' ')}
$('dspf').addEventListener('input',e=>{if(e.target.id==='dsp-c')dcMeu=true;if(e.target.id==='dsp-n'&&!dcMeu)$('dsp-c').value=palpite(e.target.value);$('dsp-e').textContent='';ajeitaD()});
$('dspf').addEventListener('focusout',e=>{if(e.target.id!=='dsp-v')return;const v=ler(e.target.value);if(v>0)e.target.value=num(v)});
function modoD(id){const o=STO.despesas.get(id); cpId=''; ded=o?id:null; dcMeu=!!o; $('dsp-h').textContent=o?'Editar despesa':'Registrar despesa'; $('dsp-x2').hidden=!o; $('dsp-e').textContent='';
  const q=o&&(o.rep==='m'?despesaNoMes(o,dM):null); $('dsp-n').value=o?.n||''; $('dsp-v').value=o?num(o.v):''; $('dsp-dt').value=o?q?.quando||o.data:dM===hoje().slice(0,7)?hoje():dM+'-01'; $('dsp-c').value=o?.c||'out'; $('dsp-r').value=o?.rep||'n'; $('dsp-x').value=o?.x||''; ajeitaD()}
/* ---------- comprovante: lê no próprio aparelho e vira despesa ----------
   PDF com texto usa o pdf.js; foto, print e PDF escaneado usam o Tesseract. Os dois só são baixados na primeira leitura. */
const LERD='ler/v1/'; let cpId='', cpFila=null, cpLendo=false, cpOcr=null;
const cpDiz=(t,b,f)=>{const e=$('cpv');e.hidden=!t;$('cpt').textContent=t||'';$('cpb').hidden=!b;$('cpb').textContent=b||'';$('cpb').onclick=f||null;e.classList.toggle('lendo',!!t&&cpLendo);$('cpa').disabled=$('exa').disabled=cpLendo};
const carregaScript=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{s.remove();no(Error('rede'))};document.head.append(s)});
async function lePdf(buf){
  const L=await import('./'+LERD+'pdf.min.mjs'); L.GlobalWorkerOptions.workerSrc=LERD+'pdf.worker.min.mjs'; const d=await L.getDocument({data:buf,isEvalSupported:false}).promise; let t='';
  try{for(let i=1;i<=Math.min(d.numPages,3);i++){const c=await (await d.getPage(i)).getTextContent(), l=[]; // junta o que está na mesma altura da folha
      for(const x of c.items){if(!x.str?.trim())continue;const y=x.transform[5],g=l.find(g=>Math.abs(g.y-y)<3);g?g.p.push([x.transform[4],x.str]):l.push({y,p:[[x.transform[4],x.str]]})}
      t+=l.sort((a,b)=>b.y-a.y).map(g=>g.p.sort((a,b)=>a[0]-b[0]).map(p=>p[1]).join(' ')).join('\n')+'\n'}
    if(t.replace(/\s/g,'').length>=30) return t;
    const p=await d.getPage(1), v=p.getViewport({scale:1}), w=p.getViewport({scale:Math.min(3,1500/v.width)}), c=document.createElement('canvas'); c.width=w.width;c.height=w.height; await p.render({canvas:c,canvasContext:c.getContext('2d'),viewport:w}).promise; return leFoto(c)}
  finally{d.destroy?.()}
}
// tons de cinza, tamanho bom para leitura e fundo claro (print em tema escuro é invertido)
async function leFoto(o){
  const b=o instanceof HTMLCanvasElement?o:await createImageBitmap(o), z=Math.min(3,Math.max(1200/b.width,1),2200/b.width,5000/b.height), c=document.createElement('canvas'), x=c.getContext('2d',{willReadFrequently:true}); c.width=Math.round(b.width*z);c.height=Math.round(b.height*z); x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);
  const d=x.getImageData(0,0,c.width,c.height), p=d.data; let s=0; for(let i=0;i<p.length;i+=4)s+=p[i]=p[i+1]=p[i+2]=.3*p[i]+.59*p[i+1]+.11*p[i+2]; if(s/(p.length/4)<115)for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=255-p[i]; x.putImageData(d,0,0);
  if(!window.Tesseract)await carregaScript(LERD+'tesseract.min.js'); const R=new URL(LERD,document.baseURI).href;
  cpOcr??=Tesseract.createWorker('por',1,{workerPath:R+'worker.min.js',corePath:R+'tesseract-core-simd-lstm.wasm.js',langPath:R.slice(0,-1),workerBlobURL:false}).catch(e=>{cpOcr=null;throw e}); return (await (await cpOcr).recognize(c)).data.text;
}
async function leArquivo(a){
  if(typeof a==='string') return a; const h=new Uint8Array(await a.slice(0,5).arrayBuffer()); if(String.fromCharCode(...h)==='%PDF-') return lePdf(await a.arrayBuffer()); if(/^text\//.test(a.type)) return a.text(); return leFoto(a);
}
const mesmo=(a,b)=>semAc(a||'').replace(/[^a-z0-9]/g,'')===semAc(b||'').replace(/[^a-z0-9]/g,'');
/* ---------- extrato: confere e lança vários gastos de uma vez ---------- */
let exI=[];
const exTexto=async f=>{if(typeof f==='string')return f;const b=await f.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1252').decode(b)}}; // muito banco ainda exporta no formato antigo
const eExtrato=a=>typeof a!=='string'&&/\.(ofx|csv)$/i.test(a.name||'')||typeof a!=='string'&&/csv|ofx/i.test(a.type||'');
const exFecha=()=>{exI=[];$('exv').hidden=true;$('exl').innerHTML=$('exn').innerHTML=''};
async function extrato(f){
  if(cpLendo||!f||!pronto) return; location.hash='despesas'; exFecha(); cpDiz(''); const D=t=>{cpDiz(t);$('cpv').scrollIntoView({block:'center'})};
  if(f.size>5e6) return D('Esse arquivo passa de 5 MB. Exporte um período menor.'); let r=null; try{r=lerExtrato(await exTexto(f),perfil?.nome||'')}catch(e){console.warn(e)}
  if(!r) return D('Não reconheci esse arquivo. No banco, exporte o extrato em OFX ou CSV. Para um comprovante só, use Ler comprovante.');
  const lim=hoje(), T=[...STO.despesas.values()], usados=new Set(), cps=new Set(T.map(d=>d.cp).filter(Boolean)), nomes=new Map([...T].sort(datasDesc).reverse().filter(d=>d.n).map(d=>[semAc(d.n),d.c]));
  exI=r.itens.filter(i=>i.data<=lim&&i.data.slice(0,7)>=dMin).slice(0,1500).map(i=>{const m=i.data.slice(0,7), c=nomes.get(semAc(i.n))||palpite(i.n+' '+i.desc); let fora=i.fora, paga='';
    if(cps.has(i.id)) fora='Já importado'; else if(!fora){
      const x=T.find(d=>!usados.has(d.id)&&d.rep==='n'&&d.data===i.data&&Math.abs(d.v-i.v)<.005); if(x){usados.add(x.id);fora=`Já registrado: ${nomeD(x)}`}
      else{const y=T.map(d=>despesaNoMes(d,m)).find(d=>d&&d.rep!=='n'&&!usados.has(d.id+m)&&Math.abs(d.v-i.v)<.005&&(mesmo(d.n,i.n)||c!=='out'&&d.c===c)); if(y){usados.add(y.id+m);if(y.pg.includes(m))fora=`Conta já paga: ${nomeD(y)}`;else paga=y.id}}}
    return {...i,c,fora,paga,ok:!fora}});
  if(!exI.length) return D(r.entrou?'Esse extrato só tem dinheiro que entrou. Nada virou despesa.':'Não achei nenhum gasto nesse arquivo.');
  exMostra(); $('exv').hidden=false; $('exo').open=!exI.some(i=>i.ok); $('exh').focus({preventScroll:true}); $('exv').scrollIntoView({block:'start'});
}
function exMostra(){
  const O=Object.entries(CATS), li=(i,k)=>`<div class="exi${i.ok?'':' nao'}" data-k="${k}"><input type="checkbox" id="ex${k}"${i.ok?' checked':''}><label for="ex${k}"><b>${esc(i.n)}</b></label><b>${brl(i.v)}</b><small>${dia2(i.data)}${i.paga?', marca a conta do mês como paga':i.fora?', '+esc(i.fora):''}</small>${i.paga?'':`<select aria-label="Categoria de ${esc(i.n)}">${O.map(([c,n])=>`<option value="${c}"${c===i.c?' selected':''}>${n}</option>`).join('')}</select>`}</div>`;
  $('exl').innerHTML=exI.map((i,k)=>i.fora?'':li(i,k)).join(''); const F=exI.filter(i=>i.fora); $('exn').innerHTML=exI.map((i,k)=>i.fora?li(i,k):'').join(''); $('exo').hidden=!F.length; $('exs').textContent=`Não entram: ${F.length}`; exSoma();
}
function exSoma(){const S=exI.filter(i=>i.ok), n=S.length, d=exI.map(i=>i.data).sort(); $('exr').innerHTML=`De ${dia2(d[0])} a ${dia2(d.at(-1))}. <strong>${n} ${n===1?'gasto':'gastos'}, ${brl(soma(S,i=>i.v))}</strong>.`; $('exg').textContent=n?`Adicionar ${n} ${n===1?'despesa':'despesas'}`:'Nada marcado'; $('exg').disabled=!n}
$('exv').addEventListener('change',e=>{const k=e.target.closest('[data-k]')?.dataset.k,i=exI[k];if(!i)return;if(e.target.type==='checkbox'){i.ok=e.target.checked;e.target.closest('.exi').classList.toggle('nao',!i.ok);exSoma()}
  else{const c=e.target.value;i.c=c;exI.forEach((x,j)=>{if(j!=k&&!x.mudou&&mesmo(x.n,i.n)){x.c=c;const s=document.querySelector(`.exi[data-k="${j}"] select`);if(s)s.value=c}});i.mudou=true}}); // mesma loja, mesma categoria
$('exa').onclick=()=>$('exf').click(); $('exf').onchange=e=>{const f=e.target.files[0];e.target.value='';extrato(f)}; $('exc').onclick=()=>{exFecha();$('exa').focus()};
// Grava ou apaga vários itens de uma vez. Na conta, em lotes, para não fazer um pedido por item.
async function gravaVarios(k,L){
  if(COLS&&ses){const dono=ses.id;for(let i=0;i<L.length;i+=200){const p=L.slice(i,i+200);await nv('POST','registros?on_conflict=user_id,lista,id',p.map(([id,d])=>({lista:k,id,dados:d,atualizado_em:new Date().toISOString()})),'resolution=merge-duplicates,return=minimal');if(ses?.id!==dono)throw Error('outra conta');p.forEach(([id,d])=>BRUTO[k].set(id,d))}enche(k,[...BRUTO[k]]);carteira();return}
  if(COLS){for(const [id,d] of L)await COLS[k].doc(id).set(d);return} L.forEach(([id,d])=>loc(k)[id]=d);save();doLocal();carteira();
}
async function apagaVarios(k,I){
  if(COLS&&ses){const dono=ses.id;for(let i=0;i<I.length;i+=100){const p=I.slice(i,i+100);await nv('DELETE',`registros?lista=eq.${k}&id=in.(${p.map(encodeURIComponent).join(',')})`);if(ses?.id!==dono)throw Error('outra conta');p.forEach(x=>BRUTO[k].delete(x))}enche(k,[...BRUTO[k]]);carteira();return}
  if(COLS){for(const x of I)await COLS[k].doc(x).delete();return} I.forEach(x=>delete loc(k)[x]);save();doLocal();carteira();
}
$('exg').onclick=async()=>{
  const S=exI.filter(i=>i.ok); if(!S.length||!pronto) return; const novas=S.filter(i=>!i.paga).map(i=>[novoId(),{n:i.n,v:i.v,data:i.data,c:i.c,rep:'n',cp:i.id,pg:[]}]), velhas=new Map(), pagas=new Map(); $('exe').textContent='';
  for(const i of S.filter(i=>i.paga)){const {id:_,...o}=STO.despesas.get(i.paga)||{};if(!o.v)continue;if(!velhas.has(i.paga))velhas.set(i.paga,o);const a=pagas.get(i.paga)||o;pagas.set(i.paga,{...a,pg:[...a.pg,i.data.slice(0,7)].sort().slice(-300)})}
  $('exg').disabled=true; $('exg').textContent='Salvando…'; const ids=novas.map(x=>x[0]), volta=async()=>{await apagaVarios('despesas',ids);if(velhas.size)await gravaVarios('despesas',[...velhas])};
  try{
    await gravaVarios('despesas',[...novas,...pagas]); const ms=S.map(i=>i.data.slice(0,7)), n=S.length; dM=ms.sort((a,b)=>ms.filter(x=>x===b).length-ms.filter(x=>x===a).length||(a<b?1:-1))[0]; dCat=''; exFecha(); despesas();
    cpDiz(`${n} ${n===1?'gasto entrou':'gastos entraram'} nas suas despesas, ${brl(soma(S,i=>i.v))} no total.`); $('cpv').scrollIntoView({block:'center'}); avisa('Extrato importado.',async()=>{await volta();cpDiz('')});
  }catch{try{await volta()}catch{} $('exe').textContent='Não consegui salvar tudo, então nada foi adicionado. Tente de novo.'; exSoma()}
};
/* ---------- planilhas da B3: compras, vendas e rendimentos dos fundos ---------- */
let b3I=[]; const b3Diz=t=>{$('b3m').textContent=t;$('b3m').hidden=!t}, b3Fecha=()=>{b3I=[];$('b3v').hidden=true;$('b3l').innerHTML=$('b3n').innerHTML=''};
async function planilhaB3(f){
  if(!f||!pronto) return; b3Fecha(); b3Diz(''); if(f.size>1e7) return b3Diz('Esse arquivo passa de 10 MB. Exporte um período menor.');
  let L=null,r=null; try{if(typeof DecompressionStream==='undefined')return b3Diz('Este navegador é antigo e não abre a planilha. Atualize o navegador ou use o computador.'); L=await lerXlsx(await f.arrayBuffer()); r=L&&lerB3(L)}catch(e){console.warn(e)}
  if(!r) return b3Diz('Não reconheci essa planilha. Na Área do Investidor da B3, abra Negociação ou Movimentação e baixe em Excel.');
  const usados=new Set(), T=[...STO.compras.values()], P=[...STO.proventos.values()], lim=hoje();
  const acha=(l,f)=>{const x=l.find(x=>!usados.has(x.id)&&f(x));if(x)usados.add(x.id);return x};
  const O=r.ops.filter(o=>o.data<=lim).map(o=>{let fora=o.fora; const q=Math.floor(o.q); if(!fora&&!q)fora='Fração de cota';
    // Movimentação traz o dia da liquidação, uns dias depois da negociação
    if(!fora&&acha(T,x=>x.t===o.t&&x.tp===o.tp&&x.q===q&&Math.abs(x.v-o.v)<.011&&Math.abs(diasEntre2(x.data,o.data))<=(o.liq?6:0)))fora='Já registrada';
    if(!fora&&o.tp==='C'&&STO.base.has(o.t))fora='Você já registrou cotas desse fundo sem a data da compra';
    return {...o,q,k:'o',fora}}), D=r.div.filter(d=>d.data<=lim).map(d=>({...d,k:'d',fora:d.fora||(acha(P,x=>x.t===d.t&&Math.abs(x.v-d.v)<.011&&x.data===d.data)?'Já registrado':'')}));
  b3I=[...O,...D].sort(datasDesc).slice(0,3000).map(i=>({...i,ok:!i.fora})); if(!b3I.length) return b3Diz('Não achei compra, venda nem rendimento nessa planilha.');
  const li=(i,k)=>`<div class="exi${i.ok?'':' nao'}" data-k="${k}"><input type="checkbox" id="b3${k}"${i.ok?' checked':''}${i.fora&&!/^(Já|Você)/.test(i.fora)?' disabled':''}><label for="b3${k}"><b>${i.k==='d'?'Dividendo':i.tp==='V'?'Venda':'Compra'} ${esc(i.t)}</b></label><b>${brl(i.k==='d'?i.v:i.q*i.v)}</b><small>${dia2(i.data)}${i.k==='o'?`, ${nc(i.q)} a ${brl(i.v)}`:''}${i.fora?'. '+esc(i.fora):''}</small></div>`;
  $('b3l').innerHTML=b3I.map((i,k)=>i.fora?'':li(i,k)).join(''); const F=b3I.filter(i=>i.fora).length; $('b3n').innerHTML=b3I.map((i,k)=>i.fora?li(i,k):'').join(''); $('b3o').hidden=!F; $('b3o').open=!b3I.some(i=>i.ok); $('b3s').textContent=`Não entram: ${F}`; $('b3q').hidden=!b3I.some(i=>i.liq&&!i.fora);
  b3Soma(); $('b3v').hidden=false; $('b3h').focus({preventScroll:true}); $('b3v').scrollIntoView({block:'start'});
}
const diasEntre2=(a,b)=>Math.round((dUTC(b)-dUTC(a))/DIA);
function b3Soma(){const S=b3I.filter(i=>i.ok), n=S.length, c=S.filter(i=>i.k==='o').length, d=n-c, D=b3I.map(i=>i.data).sort(); $('b3r').textContent=`De ${dia2(D[0])} a ${dia2(D.at(-1))}.${n?' '+[c&&`${c} ${c===1?'compra ou venda':'compras e vendas'}`,d&&`${d} ${d===1?'dividendo':'dividendos'}`].filter(Boolean).join(' e ')+'.':''}`; $('b3g').textContent=n?`Adicionar ${n} ${n===1?'item':'itens'}`:'Nada marcado'; $('b3g').disabled=!n; $('b3e').textContent=''}
$('b3v').addEventListener('change',e=>{const i=b3I[e.target.closest('[data-k]')?.dataset.k];if(i){i.ok=e.target.checked;e.target.closest('.exi').classList.toggle('nao',!i.ok);b3Soma()}});
$('b3a').onclick=()=>$('b3f').click(); $('b3f').onchange=e=>{const f=e.target.files[0];e.target.value='';planilhaB3(f)}; $('b3c').onclick=()=>{b3Fecha();$('b3a').focus()};
$('b3g').onclick=async()=>{
  const S=b3I.filter(i=>i.ok); if(!S.length||!pronto) return; const C=S.filter(i=>i.k==='o').map(i=>{const a=achar(i.t);return [novoId(),{t:i.t,tp:i.tp,q:i.q,v:i.v,data:i.data,p:a?.p||i.v,d12:a?.d12||0}]}), D=S.filter(i=>i.k==='d').map(i=>[novoId(),{t:i.t,v:i.v,data:i.data}]);
  const p=posicoes([...ops(),...C.map(([id,o])=>({id,...o}))]); if(p.falta) return $('b3e').textContent=`A planilha tem uma venda de ${p.falta} maior do que as cotas registradas. Registre antes as compras mais antigas ou desmarque essa venda.`;
  $('b3g').disabled=true; $('b3g').textContent='Salvando…'; const volta=async()=>{if(C.length)await apagaVarios('compras',C.map(x=>x[0]));if(D.length)await apagaVarios('proventos',D.map(x=>x[0]))};
  try{if(C.length)await gravaVarios('compras',C);if(D.length)await gravaVarios('proventos',D);b3Fecha();b3Diz(`Pronto: ${[C.length&&`${C.length} ${C.length===1?'compra ou venda':'compras e vendas'}`,D.length&&`${D.length} ${D.length===1?'dividendo':'dividendos'}`].filter(Boolean).join(' e ')} na sua carteira.`);avisa('Planilha importada.',async()=>{await volta();b3Diz('')});sugere()}
  catch{try{await volta()}catch{} b3Soma();$('b3e').textContent='Não consegui salvar tudo, então nada foi adicionado. Tente de novo.'}
};
async function comprovante(a){
  if(eExtrato(a)||a&&/^\s*(OFXHEADER|<\?xml|<\?OFX|<OFX)/i.test(typeof a==='string'?a:await a.slice(0,60).text().catch(()=>''))) return extrato(a);
  if(cpLendo||!a) return; location.hash='despesas'; if(!NV) return cpDiz('Esta é a cópia de teste. A leitura de comprovante funciona no site e no app.');
  if(typeof a!=='string'&&a.size>15e6) return cpDiz('Esse arquivo passa de 15 MB. Envie um print do comprovante.');
  cpLendo=true; cpDiz('Lendo o comprovante… A primeira vez demora um pouco mais.'); setTimeout(()=>$('cpv').scrollIntoView({block:'center'}),80); let r;
  try{r=lerComprovante(await leArquivo(a),hoje())}catch(e){cpLendo=false;console.warn(e);return cpDiz(e?.name==='PasswordException'?'Esse PDF tem senha. Envie um print do comprovante.':navigator.onLine?'Não consegui abrir esse arquivo. Envie um PDF, uma foto ou um print.':'Para ler o primeiro comprovante, é preciso internet.','Registrar à mão',()=>{cpDiz('');modoD(null);foca('dspf','dsp-n')})}
  cpLendo=false; const T=[...STO.despesas.values()];
  if(r.recebido) return cpDiz(`Esse comprovante é de dinheiro que você recebeu${r.v?`, ${brl(r.v)}`:''}. Não virou despesa.`);
  if(r.falhou) return cpDiz('Esse pagamento parece não ter sido concluído. Não virou despesa.','Registrar mesmo assim',()=>cpForm(r));
  if(r.id&&T.some(d=>d.cp===r.id)) return cpDiz(`Esse comprovante já está registrado: ${nomeD(T.find(d=>d.cp===r.id))}, ${brl(r.v)}.`);
  if(!r.v) return cpForm(r,'Não achei o valor nesse comprovante. Preencha o que falta.');
  const m=(r.data||hoje()).slice(0,7), antes=T.filter(d=>d.n&&mesmo(d.n,r.n)).sort(datasDesc)[0], c=antes?.c||palpite(r.n);
  if(r.data&&T.some(d=>d.rep==='n'&&d.data===r.data&&Math.abs(d.v-r.v)<.005&&(mesmo(d.n,r.n)||!d.cp))) return cpForm(r,'Já existe uma despesa com esse valor nesse dia. Confira antes de salvar.',c);
  if(r.agendado) return cpForm(r,'Esse pagamento está agendado. Confira a data antes de salvar.',c); if(r.proprio) return cpForm(r,'Parece uma transferência entre contas suas. Só salve se for mesmo um gasto.',c);
  if(!r.certo) return cpForm(r,`Confira antes de salvar. ${!r.data?'Não achei a data.':!r.n?'Não achei para quem foi.':'Há mais de um valor no comprovante.'}`,c);
  // conta do mês que já estava esperando esse pagamento: só marca como paga
  const L=despesasDoMes(T,m).filter(d=>(d.rep!=='n')&&!d.pg.includes(m)&&Math.abs(d.v-r.v)<.005), conta=L.find(d=>mesmo(d.n,r.n))||(L.length===1&&c!=='out'&&L[0].c===c?L[0]:null);
  dM=m; dCat='';
  try{
    if(conta){const o=STO.despesas.get(conta.id);await grava('despesas',o.id,{...o,pg:[...o.pg,m].sort().slice(-300)});despesas();cpDiz(`${nomeD(o)}, ${brl(o.v)}: a conta de ${nomeMes(m)} foi marcada como paga.`);avisa('Conta marcada como paga.',async()=>{await grava('despesas',o.id,o);cpDiz('')});return}
    const id=novoId(); await grava('despesas',id,{n:r.n,v:r.v,data:r.data,c,rep:'n',...(r.id?{cp:r.id}:{}),pg:[]}); modoD(null); despesas();
    const lc=LIM()[c], g=porCategoria(deM(m)).find(x=>x.c===c)?.v||0;
    cpDiz(`Despesa salva: ${r.n}, ${brl(r.v)}, ${dia2(r.data)}, em ${CATS[c]}.${lc&&estadoLimite(g,lc)==='passou'?` ${CATS[c]} passou do limite em ${brl(g-lc)}.`:''}`,'Editar',()=>{cpDiz('');modoD(id);foca('dspf','dsp-n')}); avisa('Despesa salva pelo comprovante.',async()=>{await apaga('despesas',id);cpDiz('')});
  }catch{cpForm(r,'Não consegui salvar. Confira e tente de novo.',c)}
}
// Preenche o formulário com o que foi lido, para a pessoa conferir
function cpForm(r,t,c){
  dM=(r.data||hoje()).slice(0,7); despesas(); modoD(null); cpId=r.id||''; $('dsp-n').value=r.n; $('dsp-v').value=r.v?num(r.v):''; $('dsp-dt').value=r.data||hoje(); $('dsp-c').value=c||palpite(r.n); ajeitaD(); cpDiz(t||''); foca('dspf',r.v?r.n?'dsp-dt':'dsp-n':'dsp-v'); if(t)$('cpv').scrollIntoView({block:'start'});
}
$('cpa').onclick=()=>$('cpf').click(); $('cpf').onchange=e=>{const f=e.target.files[0];e.target.value='';comprovante(f)};
// O que chegou pelo Compartilhar espera a pessoa entrar (ou seguir como visitante) e os registros carregarem
function cpVez(){if(!cpFila||!pronto||!$('ent').hidden||!$('guia').hidden)return;const a=cpFila;cpFila=null;setTimeout(()=>comprovante(a),0)}
async function cpChegou(){
  if(NAT){const r=await NAT('recebido');if(r.dados)cpFila=new Blob([Uint8Array.from(atob(r.dados),x=>x.charCodeAt(0))],{type:r.mime||''});else if(r.texto)cpFila=r.texto;else if(r.grande)cpDiz('Esse arquivo passa de 15 MB. Envie um print do comprovante.')}
  else if(/[?&]recebido=/.test(location.search)){history.replaceState(null,'',location.pathname+'#despesas');try{const c=await caches.open('recebido'),x=await c.match('recebido');await caches.delete('recebido');if(x){const b=await x.blob();cpFila=/^text\/plain/.test(b.type)?await b.text():b}}catch{}}
  cpVez();
}
window.chegouArquivo=()=>{cpChegou()};
$('dsp-c').value='out'; $('dsp-x2').onclick=()=>{modoD(null);fechaForm('dspf')};
$('dspf').addEventListener('submit',async e=>{e.preventDefault();if(!pronto)return;const n=$('dsp-n').value.trim(),v=ler($('dsp-v').value),d=$('dsp-dt').value,rep=$('dsp-r').value,x=+$('dsp-x').value,E=t=>$('dsp-e').textContent=t;
  if(!(v>0)||v>1e8) return E('Informe o valor, como 50,00.'); if(!dataOk(d)||d.slice(0,7)<dMin||d.slice(0,7)>dMax()) return E('Confira a data: de 2020 até 2 anos à frente.'); if(rep==='p'&&!(Number.isInteger(x)&&x>=2&&x<=420)) return E('Informe quantas parcelas, a partir de 2.');
  const id=ded, o=STO.despesas.get(id), m=d.slice(0,7), nova={n,v,data:d,c:$('dsp-c').value,rep,...(rep==='p'?{x}:{}),...(rep==='m'&&o?.ate>=m?{ate:o.ate}:{}),...(o?.cp?{cp:o.cp}:!o&&cpId?{cp:cpId}:{}),pg:(o?.pg||[]).filter(p=>p>=m)}, corta=o?.rep==='m'&&m>o.data.slice(0,7);
  E('');$('dsp-s').disabled=true; const nid=o&&!corta?id:novoId();
  try{await grava('despesas',nid,nova);
    if(corta) try{await grava('despesas',id,{...o,ate:o.ate&&o.ate<prevM(m)?o.ate:prevM(m),pg:o.pg.filter(p=>p<m)})}catch(x){await apaga('despesas',nid);throw x}
    dM=m; dCat=''; modoD(null); fechaForm('dspf'); despesas(); const lc=LIM()[nova.c], gc=porCategoria(deM(m)).find(x=>x.c===nova.c)?.v||0, el=lc?estadoLimite(gc,lc):'ok'; avisa((o?'Despesa atualizada.':'Despesa salva.')+(el==='passou'?` ${CATS[nova.c]} passou do limite em ${brl(gc-lc)}.`:el==='perto'?` ${CATS[nova.c]}: ${brl(gc)} de ${brl(lc)} do limite.`:''),async()=>{if(corta||!o)await apaga('despesas',nid);if(o)await grava('despesas',id,o)})}
  catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')} $('dsp-s').disabled=false});
$('dsp-li').onclick=async e=>{const {xe,xp,xd}=e.target.dataset, id=xe||xp||xd, o=STO.despesas.get(id); if(!o)return; const E=t=>$('dsp-le').textContent=t; E('');
  if(xe){modoD(xe);foca('dspf','dsp-v');return}
  try{
    if(xp){const pg=o.pg.includes(dM)?o.pg.filter(m=>m!==dM):[...o.pg,dM].sort().slice(-300);await grava('despesas',id,{...o,pg});return}
    if(ded===id)modoD(null); const volta=()=>grava('despesas',id,o);
    if(o.rep==='m'&&dM>o.data.slice(0,7)){await grava('despesas',id,{...o,ate:prevM(dM)});avisa(`${nomeD(o)} não entra mais a partir de ${nomeMes(dM)}. Os meses anteriores continuam.`,volta)}
    else{await apaga('despesas',id);avisa(o.rep==='p'?`Despesa excluída, com todas as parcelas: ${nomeD(o)}.`:`Despesa excluída: ${nomeD(o)}.`,volta)}
  }catch{E('Não consegui salvar. Tente de novo.')}};
const btn=(a,i,t)=>`<button type="button"${t==='Excluir'?' class="exc"':''} data-${a}="${esc(i)}">${t}</button>`;
const opc=(b,q)=>b?`<details class="op"><summary aria-label="Opções de ${q}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg></summary><div class="opm">${b}</div></details>`:'';
const linhaMov=o=>`<div class="li"><b>${esc(o.t)}</b><b class="${o.c||''}">${o.v}</b><span>${o.data?dia2(o.data):'Sem data'}, <span style="display:inline-block">${o.d}</span></span>${opc(o.b,esc(o.t))}</div>`;
const movs=(f,bt)=>[...(f==='tudo'||f==='fundos'?ops().map(o=>({data:o.data,t:`${o.tp==='V'?'Venda':'Compra'} ${o.t}`,v:brl(o.q*o.v),d:`${cotas(o.q)} a ${brl(o.v)}`,b:bt('eh',o.id,'Editar')+bt('dh',o.id,'Excluir')})):[]),
    ...(f==='tudo'||f==='rend'?[...STO.proventos.values()].map(p=>({data:p.data,t:`Dividendo ${p.t}`,v:'+ '+brl(p.v),c:'up',d:'Caiu na conta',b:bt('de',p.id,'Editar')+bt('dv',p.id,'Excluir')})):[]),
    ...(f==='tudo'||NOMES[f]?[...STO.guardado.values()].filter(g=>f==='tudo'||g.tp===f).flatMap(g=>g.tp==='a'?[{data:g.data,t:`Ações ${g.n}`,v:brl(g.v),d:`${nc(g.q)} a ${brl(g.pm)}`,b:bt('ed',g.id,'Editar')+bt('ad',g.id,'Excluir')}]:[{data:g.data,t:`Depósito ${g.n||nomeTp(g)}`,v:brl(g.v),d:`${pct(g.tx*100)} ao ano`,b:bt('ed',g.id,'Editar')+bt('ad',g.id,'Excluir')},...g.rs.map((x,k)=>({data:x.data,t:`Resgate ${g.n||nomeTp(g)}`,v:'− '+brl(x.v),d:'Saiu do depósito',b:bt('xe',g.id+'|'+k,'Editar')+bt('xr',g.id+'|'+k,'Excluir')}))]):[])].sort(datasDesc);
/* resumo do ano */
// lucro de cada venda: preço vendido menos o preço médio até aquele dia
function vendasDo(ano){
  const m=new Map(), V=[]; [...ops()].sort((a,b)=>a.data<b.data?-1:a.data>b.data?1:a.tp<b.tp?-1:a.tp>b.tp?1:0).forEach(o=>{
    const c=m.get(o.t)||{q:0,pm:0}; if(o.tp==='V'){const q=Math.min(o.q,c.q);if(!ano||o.data.slice(0,4)===ano)V.push({t:o.t,data:o.data,q:o.q,total:o.q*o.v,lucro:q*(o.v-c.pm)});c.q-=q}else{c.pm=(c.q*c.pm+o.q*o.v)/(c.q+o.q);c.q+=o.q} m.set(o.t,c)}); return V;
}
function resumoAno(){
  const A=[...ops().map(o=>o.data),...[...STO.proventos.values()].map(p=>p.data),...[...STO.guardado.values()].map(g=>g.data)].filter(Boolean).map(d=>d.slice(0,4)), at=hoje().slice(0,4), tem=ops().length+STO.proventos.size+STO.guardado.size>0;
  $('ran').hidden=!tem; if(!tem) return; const de=A.length?A.reduce((a,b)=>a<b?a:b):at, anos=[]; for(let y=+at;y>=+de;y--)anos.push(String(y));
  const ano=anos.includes($('ras').value)?$('ras').value:anos[0], fim=ano===at?hoje():ano+'-12-31';
  $('ras').innerHTML=anos.map(y=>`<option${y===ano?' selected':''}>${y}</option>`).join('');
  const F=[...posicoes(ops().filter(o=>!o.data||o.data<=fim)).m.values()], P=[...STO.proventos.values()].filter(p=>p.data.slice(0,4)===ano), X=[...STO.guardado.values()].filter(g=>g.tp==='a'&&g.data<=fim), D=[...STO.guardado.values()].filter(g=>g.tp!=='a'&&g.data<=fim).map(g=>({n:g.n||nomeTp(g),v:Math.max(0,saldoEm(g,fim))})).filter(g=>g.v>=.005), V=vendasDo(ano);
  const porT=[...new Set(P.map(p=>p.t))].sort().map(t=>[t,soma(P.filter(p=>p.t===t),p=>p.v)]), quando=ano===at?'hoje':'em 31/12/'+ano;
  const bloco=(t,l,tot)=>`<h3 style="font-size:18px;margin:22px 0 4px">${t}</h3>${l.length?l.join('')+(tot!=null?`<div class="li"><b>Total</b><b>${brl(tot)}</b></div>`:''):'<p class="vz" style="margin:4px 0">Nada neste ano.</p>'}`;
  const li=(a,b,c,k='')=>`<div class="li"><b>${esc(a)}</b><b class="${k}">${b}</b><span>${c}</span></div>`;
  $('rad').innerHTML=bloco(ano===at?'Fundos que você tem hoje, pelo que pagou':`Fundos que você tinha ${quando}, pelo que pagou`,F.map(c=>li(c.t,brl(c.q*c.pm),`${cotas(c.q)}, preço médio ${brl(c.pm)}`)),soma(F,c=>c.q*c.pm))
    +(X.length?bloco('Ações e ETFs, pelo que pagou',X.map(g=>li(g.n,brl(g.v),`${nc(g.q)} a ${brl(g.pm)}`)),soma(X,g=>g.v)):'')
    +bloco(`Dividendos recebidos em ${ano}`,porT.map(([t,v])=>li(t,brl(v),'Soma do ano')),soma(P,p=>p.v))
    +bloco(`Depósitos ${quando}`,D.map(g=>li(g.n,brl(g.v),'Estimativa antes do imposto')),soma(D,g=>cent(g.v)))
    +bloco(`Vendas de fundos em ${ano}`,V.map(v=>li(v.t,sinal(v.lucro),`${dia2(v.data)}, ${cotas(v.q)} por ${brl(v.total)}`,cl(v.lucro))),null);
}
$('ras').onchange=resumoAno;
/* imposto na venda de fundos: mês a mês, com o que falta pagar */
const irPg=()=>{const p=STO.config.get('darf')?.pg;return Array.isArray(p)?p.filter(m=>/^\d{4}-\d{2}$/.test(m)):[]}, irMeses=()=>impostoFundos(vendasDo()), irFalta=()=>{const p=irPg();return irMeses().filter(x=>x.pagar&&!p.includes(x.m))};
const irPrazo=m=>`até o último dia útil de ${nomeMes(mesMais(m,1),true)}`, irTarde=m=>hoje()>fimMes(mesMais(m,1));
function impostoTela(){
  const L=irMeses(), pg=irPg(), u=L.at(-1); $('irv').hidden=!L.length; if(!L.length) return;
  $('irl').innerHTML=[...L].reverse().slice(0,24).map(x=>{const nm=nomeMes(x.m,true), pago=pg.includes(x.m), T=[x.lucro>0?`Lucro de ${brl(x.lucro)}`:x.lucro<0?`Prejuízo de ${brl(-x.lucro)}`:'Sem lucro'];
    if(x.abate) T.push(`${brl(x.abate)} de prejuízo anterior abatido`); if(x.pagar&&x.antes) T.push(`inclui ${brl(x.antes)} de meses anteriores`);
    const s=x.pagar?pago?'Pago':irTarde(x.m)?`<span style="color:var(--av)">O prazo já passou: há multa e juros</span>`:`Pague ${irPrazo(x.m)}`:x.imp?'Menos de R$ 10: soma com o próximo imposto':'Nada a pagar';
    return `<div class="li"><b>${nm[0].toUpperCase()+nm.slice(1)}</b><b>${brl(x.pagar||x.imp)}</b><span>${T.join(', ')}<br>${s}</span>${x.pagar?opc(btn('irp',x.m,pago?'Marcar como não pago':'Marcar como pago'),'imposto de '+nm):''}</div>`}).join('');
  $('irj').hidden=!u.prej; $('irj').textContent=u.prej?`Você tem ${brl(u.prej)} de prejuízo para abater dos próximos lucros.`:'';
}
$('irl').onclick=async e=>{const m=e.target.dataset.irp;if(!m)return;const o=STO.config.get('darf'),p=irPg(),n=p.includes(m)?p.filter(x=>x!==m):[...p,m].sort().slice(-300);$('ire').textContent='';
  try{await grava('config','darf',{pg:n});avisa(p.includes(m)?'Imposto marcado como não pago.':'Imposto marcado como pago.',()=>o?grava('config','darf',o):apaga('config','darf'))}catch{$('ire').textContent='Não consegui salvar. Tente de novo.'}};
$('rcs').onclick=()=>{
  const n=v=>v==null?'':String(Math.round(v*100)/100).replace('.',','), cel=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v)&&!/^-?[\d,]+$/.test(v))v="'"+v;return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
  const L=[...ops().map(o=>[o.data,o.tp==='V'?'Venda':'Compra',o.t,o.q,n(o.v),n(o.q*o.v)]),...[...STO.proventos.values()].map(p=>[p.data,'Dividendo',p.t,'','',n(p.v)]),...[...STO.guardado.values()].flatMap(g=>g.tp==='a'?[[g.data,'Ações',g.n,g.q,n(g.pm),n(g.v)]]:[[g.data,'Depósito',g.n||nomeTp(g),'','',n(g.v)],...g.rs.map(x=>[x.data,'Resgate',g.n||nomeTp(g),'','',n(x.v)])])].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).map(l=>[l[0]?dia2(l[0]):'',...l.slice(1)]);
  baixa(`rendario-movimentacoes-${hoje()}.csv`,'text/csv','\ufeff'+[['Data','Tipo','Investimento','Cotas','Preço','Total'],...L].map(l=>l.map(cel).join(';')).join('\r\n'));$('rmm').textContent=`Planilha baixada com ${L.length} ${L.length===1?'movimentação':'movimentações'}. Abre no Excel e no Google Planilhas.`;
};
/* histórico */
function historico(){
  investimentos(); objetivo(); projecao(); evolucao(); agenda(); foto(); despesas(); poeFoto();
  rendeu();
  const F=[['tudo','Tudo'],...(ops().length?[['fundos','Fundos']]:[]),...(STO.proventos.size?[['rend','Dividendos']]:[]),...Object.entries(NOMES).filter(([k])=>k!=='f'&&[...STO.guardado.values()].some(g=>g.tp===k))], f=F.some(([k])=>k===S.b.mf)?S.b.mf:'tudo';
  $('mfl').innerHTML=F.length>2?F.map(([k,n])=>`<button type="button" class="lnk" data-mf="${k}" aria-pressed="${k===f}">${n}</button>`).join(''):'';
  const l=movs(f,btn), n=tudo?l.length:12;
  $('hl').innerHTML=l.length?l.slice(0,n).map(linhaMov).join(''):pronto?'<p class="vz">Nada registrado aqui ainda. O que você registrar aparece da data mais nova para a mais antiga.</p>':'';
  dobra(); inicio(); resumoAno(); impostoTela(); cpVez();
  $('hm').hidden=l.length<=12; $('hm').textContent=tudo?'Mostrar menos':'Mostrar tudo';
}
$('hm').onclick=()=>{tudo=!tudo;carteira()};
$('mfl').onclick=e=>{const f=e.target.dataset.mf;if(f){S.b.mf=f;tudo=false;save();historico()}};
// rendimento de cada mês: dividendos registrados e juros de cada depósito
function jurosNoMes(m){
  const [a,b]=m.split('-').map(Number), ini=iso(new Date(a,b-1,0)), h=hoje(), f=fimMes(m), fim=f<h?f:h, val=(x,d)=>x.data<=d?Math.max(0,saldoEm(x,d)):0;
  return soma([...STO.guardado.values()].filter(x=>x.tp!=='a'),x=>x.data>fim?0:val(x,fim)-val(x,ini)-(x.data>ini?x.v:0)+soma(x.rs.filter(r=>r.data>ini&&r.data<=fim),r=>r.v));
}
function rendeu(){
  const G=[...STO.guardado.values()].filter(x=>x.tp!=='a'), V=[...STO.proventos.values()], ds=[...G,...V].map(x=>x.data).sort(); $('gan').hidden=!ds.length; if(!ds.length) return;
  const M=[]; for(let m=mesDe(ds[0]);m<=mesDe(hoje());){M.push(m);const [a,b]=m.split('-').map(Number);m=iso(new Date(a,b,1)).slice(0,7)}
  const nm=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'], L=M.map(m=>({m,n:nm[+m.slice(5)-1],t:`${m.slice(5)}/${m.slice(0,4)}`,div:soma(V.filter(x=>mesDe(x.data)===m),x=>x.v),jur:Math.max(0,jurosNoMes(m))})), div=soma(V,x=>x.v), jur=Math.max(0,TEM.jur+(TEM.resg||0)-(TEM.dep||0)), u=L.at(-1);
  $('gfg').innerHTML=[['Dividendos recebidos',brl(div),'--mint'],['Juros compostos',brl(jur),'--lime'],['Total que já rendeu',brl(div+jur)],['Neste mês',brl(u.div+u.jur)]].map(([l,v,c])=>`<div><span>${c?`<i style="background:var(${c})"></i>`:''}${l}</span><b>${v}</b></div>`).join('');
  pilha('gsv','gtip',L.slice(-12),[['div','Dividendos','--mint'],['jur','Juros compostos','--lime']],'Mês');
  const gm=vista('g','m'), GL=gm?L:Object.values(L.reduce((o,x)=>{const a=x.m.slice(0,4),y=o[a]??={t:a,div:0,jur:0};y.div+=x.div;y.jur+=x.jur;return o},{}));
  poeTab('gtb',[[gm?'Mês':'Ano','Dividendos','Juros compostos','Total'],...[...GL].reverse().slice(0,60).map(x=>[x.t,brl(x.div),brl(x.jur),brl(x.div+x.jur)])]);
}
$('plm').onclick=()=>{tudoP=!tudoP;carteira()};
function desfazer(alvo,txt,volta){
  const u=$(alvo); u.textContent=''; if(!txt) return; const s=document.createElement('span'), b=document.createElement('button'); s.textContent=txt; b.type='button'; b.className='lnk'; b.textContent='Desfazer';
  b.onclick=async()=>{try{await volta();desfazer(alvo)}catch{s.textContent='Não consegui desfazer. Tente de novo.'}}; u.append(s,b);
}
const foca=(f,c)=>{abreForm(f).scrollIntoView({block:'center'});$(c).focus({preventScroll:true})};
const irForm=()=>{trocaTipo('f');vaiPara('inv',()=>foca('cf','cq'))};
$('fxb').onclick=()=>{S.b.mf='fundos';save();vaiPara('ext')};
// Editar e Excluir de qualquer lançamento. diz: mostra o erro; ok: confirma com a opção de desfazer.
const mexe=(diz,ok)=>async e=>{const {eh,dh,de,dv,ed,ad,xe,xr}=e.target.dataset, un=(x,f)=>x&&f(...x.split('|')); diz('');
  const faz=async(txt,f,volta)=>{try{await f();ok(txt,volta)}catch{diz('Não consegui excluir. Tente de novo.')}};
  if(eh){modo(eh);irForm()} if(ed&&STO.guardado.get(ed)?.tp==='a'){trocaTipo('a');modoA(ed);vaiPara('inv',()=>foca('af','aq'))} else if(ed){modoJ(ed);vaiPara('inv',()=>foca('jf','jv'))} if(de){trocaTipo('f');vaiPara('inv',()=>{modoP(de);$('prs').hidden=false;foca('pf','pva')})}
  un(xe,(id,k)=>{const o=STO.guardado.get(id);if(!o)return;trocaTipo(o.tp);jrg=id;jrk=+k;vaiPara('inv',()=>{guardados();$('rv')?.scrollIntoView({block:'center'});$('rv')?.focus({preventScroll:true})})});
  if(dv){const o=STO.proventos.get(dv);if(o)faz(`Dividendo de ${o.t} excluído.`,async()=>{await apaga('proventos',dv);if(ped===dv)modoP(null)},()=>grava('proventos',dv,o))}
  if(ad){const o=STO.guardado.get(ad);if(o)faz(o.tp==='a'?`${o.n} saiu da carteira.`:o.rs.length?'Depósito excluído, com os resgates dele.':'Depósito excluído.',async()=>{await apaga('guardado',ad);if(jed===ad)modoJ(null);if(aed===ad)modoA(null)},()=>grava('guardado',ad,o))}
  un(xr,(id,k)=>{const o=STO.guardado.get(id);if(o){const {id:_,...n}=o;n.rs=o.rs.filter((_,i)=>i!==+k);faz('Resgate excluído.',()=>grava('guardado',id,n),()=>grava('guardado',id,o))}});
  if(dh){const o=ops().find(x=>x.id===dh);if(!o)return;const k=o.base?'base':'compras',orig=STO[k].get(dh),p=posicoes(ops().filter(x=>x.id!==dh)); if(p.falta) return diz(`Exclua antes a venda de ${p.falta}: sem esta compra, ela venderia mais cotas do que você tinha.`);
    faz(`${o.tp==='V'?'Venda':'Compra'} de ${o.t} excluída.`,async()=>{await apaga(k,dh);if(edit===dh)modo(null)},()=>grava(k,dh,orig))}};
$('hl').onclick=mexe(t=>{$('he').textContent=t},(t,v)=>desfazer('hundo',t,v)); $('fl').onclick=mexe(t=>{$('fe').textContent=t},(t,v)=>desfazer('cundo',t,v)); $('iuld').onclick=mexe(t=>{$('ile').textContent=t},avisa);
/* ---------- avisos no celular ----------
   A escolha vale para este aparelho. O app Android recebe a lista pronta e agenda aqui mesmo; nada vai para servidor. */
const AVK='rendario-avisos', AVT={c:'Contas, um dia antes',v:'Vencimento de CDB, LCI, LCA e Tesouro',i:'Imposto da venda de fundos',d:'Depósito do mês',s:'Anotar os gastos, toda semana'}, SEM=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
const avLe=()=>{try{const o=JSON.parse(localStorage.getItem(AVK));return o&&typeof o==='object'?o:{}}catch{return {}}}, avLiga=o=>Object.keys(AVT).some(k=>o[k]), avPode=()=>!!NAT&&APP>=5;
function avLista(o){
  const h=hoje(), m0=h.slice(0,7), l=STO.config.get('lembrete'), D=[...STO.despesas.values()], G=[...STO.guardado.values()], b=new Date();
  const contas=!o.c?[]:[0,1,2].flatMap(k=>{const m=mesMais(m0,k);return despesasDoMes(D,m).filter(d=>d.quando>h&&!d.pg.includes(m)).map(d=>({n:nomeD(d),quando:d.quando}))});
  return listaAvisos({agora:Date.now(),hora:o.h,contas,venc:o.v?G.filter(x=>x.ven&&x.ven>=h&&valeHoje(x)>=.005).map(x=>({n:x.n||nomeTp(x),ven:x.ven})):[],ir:o.i?irFalta().map(x=>x.m):[],
    deposito:o.d&&+l?.dia?{hora:l.hora,dias:[0,1,2].map(k=>iso(noMes(+l.dia,b.getFullYear(),b.getMonth()+k))).filter(d=>l.feito!==d.slice(0,7))}:null,semana:o.s?+o.sd||0:null});
}
let avT2, avUlt=null;
async function avManda(pedir){const o=avLe(), L=perfil&&pronto?avLista(o):[], j=JSON.stringify(L); if(!pedir&&j===avUlt) return {ok:'1'}; const r=await NAT('avisar',{itens:L,pedir:!!pedir}); if(!r.erro)avUlt=j; return {...r,L}}
// a cada mudança nos registros, refaz a lista depois de um instante
function avCuida(){if(!avPode()||!pronto||perfil&&!COLS)return;clearTimeout(avT2);avT2=setTimeout(()=>{if(avUlt===null&&!avLiga(avLe()))return;avManda()},1500)}
function avTela(){
  const o=avLe(), p=avPode(), s=!!perfil; $('avf').hidden=!p||!s; $('avn').hidden=p&&s; if(!p) $('avn').innerHTML=NAT?'Os avisos precisam do app 1.4. <a href="#baixar">Baixar a versão nova</a>':'Os avisos funcionam no app para Android. <a href="#baixar">Baixar o app</a>. No computador e no iPhone, use o lembrete na Google Agenda.'; else if(!s) $('avn').textContent='Entre na sua conta para receber avisos: sem ela, os registros somem ao fechar.';
  for(const k in AVT) $('av-'+k).checked=!!o[k]; $('av-h').value=/^\d\d:\d\d$/.test(o.h)?o.h:'09:00'; $('av-sd').value=o.sd??0; avDica();
}
function avDica(){$('av-sw').hidden=!$('av-s').checked; $('av-dl').hidden=!$('av-d').checked||!!+STO.config.get('lembrete')?.dia}
$('av-l').innerHTML=Object.entries(AVT).map(([k,n])=>`<label><input type="checkbox" id="av-${k}"><span>${n}</span></label>`).join(''); $('av-sd').innerHTML=SEM.map((n,i)=>`<option value="${i}">${n}</option>`).join('');
$('avf').addEventListener('change',()=>{avDica();$('av-m').textContent=''});
$('avf').addEventListener('submit',async e=>{e.preventDefault(); const o={h:$('av-h').value||'09:00',sd:+$('av-sd').value}; for(const k in AVT) o[k]=$('av-'+k).checked?1:0; try{localStorage.setItem(AVK,JSON.stringify(o))}catch{return $('av-m').textContent='Este aparelho não deixou salvar a escolha.'}
  $('av-b').disabled=true; const r=await avManda(avLiga(o)); $('av-b').disabled=false; $('av-t').hidden=!avLiga(o)||!r.ok; const a=r.L?.[0], M=$('av-m');
  if(r.erro) M.textContent='Não consegui ligar os avisos. Tente de novo.'; else if(!avLiga(o)) M.textContent='Avisos desligados.'; else if(r.negado) M.textContent='O Android está bloqueando os avisos. Abra as configurações do celular, em Apps, Rendário, Notificações, e permita.';
  else {const q=a&&new Date(a.q); M.textContent=a?`Avisos ligados. O próximo é "${a.t}", ${dia2(iso(q))} às ${hm(q)}.`:'Avisos ligados. Ainda não há nada para avisar: registre contas ou vencimentos.'}});
$('av-t').onclick=async()=>{const r=await NAT('testar');if(!r.ok)$('av-m').textContent='O Android está bloqueando os avisos. Permita nas configurações do celular, em Apps, Rendário, Notificações.'};
/* ---------- trilha do primeiro salário: cada passo se marca sozinho quando a pessoa faz ---------- */
const TR=[
  {t:'Informe seu salário',d:'Use o valor que cai na conta. As calculadoras passam a usar quanto você consegue guardar.',b:'Informar salário',ok:()=>!!salario(),v:()=>vaiPara('perfil',()=>foca('slf','sv'))},
  {t:'Anote as contas do mês',d:'Comece pelas que se repetem, como passagem, celular e internet. O que sobra é o que dá para planejar.',b:'Anotar uma conta',ok:()=>STO.despesas.size>0,v:()=>vaiPara('desp',()=>{modoD(null);foca('dspf','dsp-n')})},
  {t:'Monte sua reserva',d:()=>{const t=totM(deM(hoje().slice(0,7)));return `É o dinheiro para emergência, antes de investir em algo que oscila. Muita gente mira em 3 meses de gastos.${t>0?` Os seus gastos deste mês somam ${brl(t)}: três meses são ${brl(t*3)}.`:''}`},b:'Criar a meta',ok:()=>+STO.config.get('objetivo')?.v>0,v:()=>vaiPara('perfil',()=>{const t=totM(deM(hoje().slice(0,7)));foca('of','ov');if(t>0&&!$('ov').value){$('on').value='Reserva';$('ov').value=num(cent(t*3));$('ov').dispatchEvent(new Event('input',{bubbles:true}))}})},
  {t:'Veja seus direitos',d:'Jovem aprendiz tem carteira assinada: recebe 13º, férias e FGTS. No contrato de aprendiz, o FGTS é de 2% do salário. Faça a conta com o seu.',b:'Abrir Trabalhista',ok:()=>!!STO.config.get('trilha')?.dir,v:async()=>{const o=STO.config.get('trilha')||{};vaiPara('trabalhista');try{await grava('config','trilha',{...o,dir:1})}catch{}}},
  {t:'Guarde o primeiro valor',d:'Pode ser pouco. Registre aqui o que colocou na caixinha, no CDB ou no Tesouro e veja render.',b:'Registrar depósito',ok:()=>STO.guardado.size>0||ops().length>0,v:()=>{trocaTipo('c');vaiPara('inv',()=>{modoJ(null);foca('jf','jv')})}},
  {t:'Crie um lembrete',d:'Escolha um dia perto do pagamento. Guardar antes de gastar é mais fácil.',b:'Criar lembrete',ok:()=>!!+STO.config.get('lembrete')?.dia,v:()=>vaiPara('perfil',()=>$('lf').scrollIntoView({block:'start'}))}];
function trilha(){
  const F=TR.map(x=>x.ok()), n=F.filter(Boolean).length, prox=F.indexOf(false), o=STO.config.get('trilha'); $('trp').textContent=n===TR.length?'Você completou os 6 passos. Agora é repetir todo mês.':`${n} de ${TR.length} passos feitos`; $('trb').style.width=n/TR.length*100+'%';
  const h=TR.map((x,i)=>`<li class="${F[i]?'fe':i===prox?'ag':''}"><span class="nu" aria-hidden="true">${F[i]?'✓':i+1}</span><div><h2>${x.t}${F[i]?'<span class="so">, feito</span>':''}</h2>${F[i]?'':`<p>${typeof x.d==='function'?x.d():x.d}</p><button type="button" class="${i===prox?'go':'lnk'}" data-tr="${i}"${pronto?'':' disabled'}>${x.b}</button>`}</div></li>`).join(''); if($('trl').dataset.h!==h){$('trl').innerHTML=h;$('trl').dataset.h=h}
  $('itr').hidden=!pronto||n===TR.length||!!o?.fora||!o&&n>2; $('itt').textContent=n?`${n} de ${TR.length} passos. Próximo: ${TR[prox]?.t.toLowerCase()||''}`:'Seis passos para organizar o dinheiro desde o começo';
}
$('trl').onclick=e=>{const i=e.target.dataset.tr;if(i)TR[i].v()};
$('itx').onclick=async()=>{const o=STO.config.get('trilha');try{await grava('config','trilha',{...o,fora:1});avisa('Escondido. A trilha continua no seu perfil.',()=>o?grava('config','trilha',o):apaga('config','trilha'))}catch{}};
$('ptr').onclick=()=>vaiPara('primeiro-salario');
/* menu de três pontos: um aberto por vez; fecha ao escolher, ao tocar fora e com Esc */
{const fechaOp=m=>document.querySelectorAll('.op[open]').forEach(d=>{if(d!==m)d.open=false});
 document.addEventListener('toggle',e=>{const d=e.target;if(!d.classList?.contains('op')||!d.open)return;fechaOp(d);d.classList.remove('cima');const m=d.querySelector('.opm').getBoundingClientRect(),pe=matchMedia('(max-width:899px)').matches?76:8;d.classList.toggle('cima',m.bottom>innerHeight-pe&&d.getBoundingClientRect().top>m.height+64)},true);
 document.addEventListener('click',e=>{const f=e.target.dataset?.fo;if(f){const [k,c]=f.split(':');if(k==='lf')poeLemb(STO.config.get('lembrete'));vaiPara('perfil',()=>foca(k,c))}fechaOp(e.target.closest?.('.opm')?null:e.target.closest?.('.op'))});
 document.addEventListener('keydown',e=>{const d=e.key==='Escape'&&document.querySelector('.op[open]');if(d){d.open=false;d.querySelector('summary').focus()}})}
$('csel').onchange=()=>{grafC();const p=hojeP($('csel').value);if(!edit)$('cv').value=p?num(p):''};
$('cda').addEventListener('input',()=>{dataMexida=true});
$('cf').addEventListener('input',()=>{titulo();dica();if(!edit){S.b.cd={q:$('cq').value,v:$('cv').value,t:$('csel').value};save()}});
$('cc').onclick=()=>{modo(null);fechaForm('cf')};
$('cf').addEventListener('submit',async e=>{e.preventDefault(); if(!pronto)return; const E=m=>{$('ce').textContent=m}, t=$('csel').value,q=ler($('cq').value),v=ler($('cv').value),d=dataMexida?$('cda').value:hoje(),tp=$('cop').value,a=achar(t);
  if(!a) return E('Escolha um fundo.'); if(!dataOk(d)||d>hoje()) return E('Escolha a data da operação, até hoje.');
  if(!Number.isInteger(q)||q<1||q>1e8) return E('A quantidade precisa ser um número inteiro, como 10.'); if(!(v>0)||v>1e6) return E('Informe o preço de 1 cota, como 8,80.');
  const velho=edit&&ops().find(x=>x.id===edit), id=velho&&!velho.base?edit:novoId(), o={t,tp,q,v,data:d,p:a.p||v,d12:a.d12||0}, p=posicoes([...ops().filter(x=>x.id!==edit),{...o,id}]);
  if(p.falta) return E(tp==='V'?`Você não tinha ${cotas(q)} de ${t} nessa data.`:`Com essa mudança, a venda de ${p.falta} ficaria maior do que o que você tinha.`);
  E('');$('cs').disabled=true;
  try{await grava('compras',id,o); if(velho?.base) try{await apaga('base',edit)}catch(x){await apaga('compras',id);throw x} S.b.cd=null;save();if(velho)desfazer('cundo');else desfazer('cundo',`${tp==='V'?'Venda':'Compra'} de ${cotas(q)} de ${t} salva.`,()=>{const f=posicoes(ops().filter(x=>x.id!==id)).falta;return f?Promise.reject():apaga('compras',id)});modo(null);sugere();fechaForm('cf')}
  catch{E('Não consegui salvar. Seus dados continuam no formulário, tente de novo.')}
  $('cs').disabled=false});
$('cl').onclick=e=>{const d=e.target.dataset;
  if(d.e){modo(null);$('csel').value=d.e;$('cv').value=num(hojeP(d.e));dica();irForm()}
  if(d.pr){if(ativos().some(a=>a.t===d.pr))escolher(d.pr);else{const a=achar(d.pr);S.b.meus.push({t:d.pr,p:a.p,d12:a.d12,tipo:'FII'});escolher(d.pr)}location.hash='fundos';setTimeout(()=>{$('bp').scrollIntoView({block:'center'});$('bp').focus()},60)}};
/* cópia dos dados */
$('sd').hidden=!gTem();
$('dx').onclick=()=>{const l={};for(const k of LISTAS)l[k]=Object.fromEntries([...STO[k]].filter(([i])=>i!=='google').map(([i,{id:_,...d}])=>[i,d]));
  baixa(`rendario-copia-${hoje()}.json`,'application/json',JSON.stringify({app:'simulador-investimentos',versao:1,em:hoje(),listas:l},null,2)).then(ok=>$('dm').textContent=ok?'Cópia baixada.':'A cópia não foi salva.')};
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
  const L=[['Preço de 1 cota',a=>brl(a.pr)],['Rendeu em 12 meses',a=>pct(Math.round(a.dd/a.pr*1e4)/100)],['No ritmo do último pagamento',a=>a.ult?pct(Math.round(a.ult*12/a.pr*1e4)/100)+' ao ano':nd],['Último pagamento',a=>a.ult?brl3(a.ult):nd],['P/VP',a=>a.vp?(a.pr/a.vp).toLocaleString('pt-BR',{maximumFractionDigits:2}):nd],['Preço em 12 meses',a=>a.v12!=null?(a.v12>0?'+':'')+pct(a.v12):nd],['Tipo',a=>a.seg?esc(a.seg):nd],['R$ 1.000 compram',a=>cotas(Math.floor(1000/a.pr+1e-9))],['E rendem por mês',a=>brl(Math.floor(1000/a.pr+1e-9)*a.dd/12)]];
  $('kt').innerHTML=`<thead><tr><th scope="col"></th>${F.map(a=>`<th scope="col">${esc(a.t)}</th>`).join('')}</tr></thead><tbody>${L.map(([n,f])=>`<tr><td>${n}</td>${F.map(a=>`<td>${f(a)}</td>`).join('')}</tr>`).join('')}</tbody>`;
}
['k1','k2','k3'].forEach((i,n)=>$(i).onchange=()=>{S.b.cmp[n]=$(i).value;compara();save()});

// aceita o que versões anteriores salvaram (um cenário só, sem "cen")
function limpar(c,k){const o={...structuredClone(NOVO),nome:'Cenário '+'AB'[k]};for(const i of [...IDS,'modo','hist'])if(typeof c?.[i]==='string')o[i]=c[i];
  o.anos=Object.fromEntries(Object.entries(c?.anos||{}).filter(([a,v])=>+a>0&&v).map(([a,v])=>[a,String(v)]));return o}
if(/^#(access_token|error)=|[&#]error_code=/.test(location.hash))history.replaceState(null,'','#inicio');
function start(d){let o=d&&(d.cen||d.ini!=null)?d:null;if(!o)try{o=JSON.parse(localStorage.getItem(KEY))}catch{}
  if(o&&typeof o==='object'){const l=Array.isArray(o.cen)&&o.cen.length?o.cen.slice(0,2):[o];S={cen:l.map(limpar),cur:l[o.cur]?o.cur:0,view:o.view==='m'?'m':'a',b:{...zero().b,...(o.b||{})}};if(!Array.isArray(S.b.meus))S.b.meus=[];if(!S.b.pr||typeof S.b.pr!=='object')S.b.pr={};if(!S.b.cart||typeof S.b.cart!=='object')S.b.cart={};if(!S.b.loc||typeof S.b.loc!=='object')S.b.loc={};if(!Array.isArray(S.b.cmp))S.b.cmp=zero().b.cmp}
  if(convidado()){ANT=structuredClone({loc:S.b.loc,cart:S.b.cart}); let t=null; try{t=JSON.parse(sessionStorage.getItem(KEY))}catch{} if(t&&typeof t==='object'){const ob=x=>x&&typeof x==='object'?x:{};S.b.loc=ob(t.loc);S.b.cart=ob(t.cart);if(t.tr)S.b.tr=t.tr}}
  if(typeof o?.auto==='string'&&/^[\d.,]{1,20}$/.test(o.auto))S.auto=o.auto;
  if(o?.antes&&Array.isArray(o.antes.cen)&&o.antes.cen.length)S.antes={cen:o.antes.cen.slice(0,2).map(limpar),cur:o.antes.cur?1:0};
  abreLink();avisoLink();$('pdf').hidden=$('shr').hidden=!gTem();
  if(S.b.pc&&!S.b.rf)S.b.rf={...RF0,cdb:S.b.pc.cdb||'110',lci:S.b.pc.lci||'90'}; delete S.b.pc; rfCampos();
  fill();aba();cotacoes();ligar();taxas();versoes();cpChegou();if(S.b.cd){$('cq').value=S.b.cd.q||'';$('cv').value=S.b.cd.v||''}const ro=new ResizeObserver(draw);ro.observe($('svg'));new ResizeObserver(projecao).observe($('hsv'));new ResizeObserver(evolucao).observe($('esv'));new ResizeObserver(()=>rendeu()).observe($('gsv'));new ResizeObserver(()=>despesas()).observe($('dsp-sv'));new ResizeObserver(()=>{if(TX)rendaFixa()}).observe($('rsv'))}
/* ---------- lista dos campos de escolha no Android ----------
   A lista do sistema pode abrir transparente dentro do aplicativo, então a página desenha a própria. */
if(NAT||APP||/Android/.test(navigator.userAgent)){
  let S0=null, M=null, F=null;
  const itens=()=>[...M.querySelectorAll('button:not(:disabled)')];
  const tira=()=>{removeEventListener('resize',some);M?.remove();F?.remove();M=F=S0=null};
  const some=()=>{if(!M)return;const s=S0;tira();semCamada('menu');if(s.isConnected)s.focus({preventScroll:true})};
  const escolhe=i=>{const s=S0,mudou=s.selectedIndex!==i;some();if(!mudou)return;s.selectedIndex=i;for(const t of ['input','change'])s.dispatchEvent(new Event(t,{bubbles:true}))};
  const abre=s=>{
    if(M||s.disabled) return; S0=s; F=document.createElement('div'); F.className='mnf'; M=document.createElement('div'); M.className='mnu'; M.setAttribute('role','listbox');
    M.setAttribute('aria-label',s.getAttribute('aria-label')||s.labels?.[0]?.textContent||'Opções');
    [...s.options].forEach((o,i)=>{if(o.hidden)return;const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',i===s.selectedIndex);b.textContent=o.textContent;b.disabled=o.disabled;b.onclick=()=>escolhe(i);M.append(b)});
    document.body.append(F,M);
    const r=s.getBoundingClientRect(), W=document.documentElement.clientWidth, H=innerHeight, w=Math.min(Math.max(r.width,M.offsetWidth,160),W-24), em=H-r.bottom-16, ac=r.top-16, cima=em<Math.min(M.scrollHeight,240)&&ac>em;
    M.style.width=w+'px'; M.style.left=Math.max(12,Math.min(r.left+w>W-12?r.right-w:r.left,W-w-12))+'px'; M.style.maxHeight=Math.min(cima?ac:em,420)+'px';
    if(cima)M.style.bottom=H-r.top+4+'px'; else M.style.top=r.bottom+4+'px';
    F.onclick=some; addEventListener('resize',some); camada('menu',()=>{const s=S0;tira();s?.focus({preventScroll:true})});
    const a=M.querySelector('[aria-selected=true]')||itens()[0]; a?.focus({preventScroll:true}); if(a)M.scrollTop=a.offsetTop-M.clientHeight/2+a.offsetHeight/2;
    M.onkeydown=e=>{const l=itens(),i=l.indexOf(document.activeElement),n={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:l.length-1}[e.key];
      if(e.key==='Escape'||e.key==='Tab'){e.preventDefault();some()}else if(n!=null){e.preventDefault();l[Math.max(0,Math.min(l.length-1,n))]?.focus()}};
  };
  document.addEventListener('mousedown',e=>{if(e.target.closest?.('select'))e.preventDefault()},true);
  document.addEventListener('click',e=>{const s=e.target.closest?.('select');if(s)abre(s)});
  document.addEventListener('keydown',e=>{if(e.target.tagName==='SELECT'&&['Enter',' ','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();abre(e.target)}});
}
const hot=window.claude?.hot; hot?.snapshot?.(()=>S);
if(hot?.ready)hot.ready(start);else start(hot?.data);
}
