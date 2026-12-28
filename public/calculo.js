/* ---------- cálculo (sem tela) ---------- */
const MAX=720;
// Tabela regressiva da renda fixa, pela idade de cada depósito em meses
const aliquota=m=>{const d=m*365/12;return d<=180?.225:d<=360?.2:d<=720?.175:.15};
// Ano preenchido usa o valor digitado; em branco repete o anterior + reajuste %.
function aportesPorAno(base, porAno, reajuste, anos){
  const r=[base];
  for(let a=1;a<anos;a++) r.push(porAno[a]!=null ? porAno[a] : r[a-1]*(1+reajuste));
  return r;
}
// Imposto se resgatar tudo no fim do mês m: cada depósito paga conforme o próprio prazo
function imposto(inicial, aportes, taxaMes, m){
  let t=inicial*(Math.pow(1+taxaMes,m)-1)*aliquota(m), p=1;
  for(let k=m;k>=1;k--){ t+=aportes[Math.floor((k-1)/12)]*(p-1)*aliquota(m-k); p*=1+taxaMes; }
  return t;
}
// Tesouro Selic: a custódia da B3 (0,20% ao ano) só pesa no que passa de R$ 10 mil
function custodia(inicial, aportes, taxaMes, meses){
  let s=inicial, c=0;
  for(let m=1;m<=meses;m++){ s+=s*taxaMes; const x=Math.max(0,s-1e4)*.002/12; c+=x; s+=aportes[Math.floor((m-1)/12)]-x; }
  const semCusto=simular({inicial,aportes,taxaMes,meses,inflacao:0,ir:false}).at(-1).saldo;
  return semCusto-s; // o que deixou de ter, já com os juros perdidos
}
function simular({inicial, aportes, taxaMes, meses, inflacao, ir}){
  let saldo=inicial, investido=inicial; const linhas=[];
  for(let m=1;m<=meses;m++){
    const aporte=aportes[Math.floor((m-1)/12)], juros=saldo*taxaMes;
    saldo+=juros+aporte; investido+=aporte;
    const imp=ir?imposto(inicial,aportes,taxaMes,m):0, liq=saldo-imp;
    linhas.push({m, aporte, juros, investido, ganho:saldo-investido, saldo, imp, liq, real:liq/Math.pow(1+inflacao,m/12)});
  }
  return linhas;
}
