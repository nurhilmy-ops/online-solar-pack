/* Browser port of the Bota golden-master engine (mirrors solar_engine.py)
   + capacity scaling (B): re-seed MWp -> capex/energy/opex/tax, with fixed BESS &
   pre-dev so larger plants show economies of scale. At 75 MWp it reproduces the
   golden master exactly (factors are 1.0 by construction). Node-validated. */
(function(global){
const A={life:21,tenor:21,gearing:0.80,taxRate:0.24,pioneer:5,gitaStart:6,gitaEnd:13,
  wacc:0.0544,ke:0.12,
  // nominal (75 MWp) references
  NOM:75, CAPEX0:186.8063, BESS:58.8, P50_0:96.0, OPEX0:5.18340, DSRA0:5.8281, PREDEV:14.0,
  GITA0:70.2, CAPEXBASE0:179.6214,
  lid:0.012,deg:0.007,aug:{5:3.36,10:8.4,15:10.08,20:5.04},restore:{5:0.01,10:0.025,15:0.035,20:0.015},
  opexEsc:0.025,mra:1.0};
const PVPER=(A.CAPEX0-A.BESS)/A.NOM; // RM M per MWp for PV+BOS+IDC portion

function npv(r,cf){let s=0;for(let i=0;i<cf.length;i++)s+=cf[i]/Math.pow(1+r,i+1);return s;}
function irr(cf){let lo=-0.9999,hi=10.0;const f=r=>cf.reduce((s,v,i)=>s+v/Math.pow(1+r,i),0);let flo=f(lo),fhi=f(hi);if(flo*fhi>0)return NaN;
 for(let k=0;k<200;k++){const m=(lo+hi)/2,fm=f(m);if(Math.abs(fm)<1e-9)return m;if(flo*fm<0){hi=m;}else{lo=m;flo=fm;}}return (lo+hi)/2;}
function energy(p50){const o=[];let prev=p50;for(let t=1;t<=A.life;t++){const pre=(t===1)?p50*(1-A.lid):prev*(1-A.deg);const up=pre*(A.restore[t]||0);const net=pre+up;o.push(net);prev=net;}return o;}
function opexArr(base){const o=[];for(let t=1;t<=A.life;t++)o.push(base*Math.pow(1+A.opexEsc,t-1));return o;}
function mraAug(){const o=[];let open=0;for(let t=1;t<=A.life;t++){const cost=A.aug[t]||0,avail=open+A.mra,used=Math.min(cost,avail);o.push(Math.max(0,cost-used));open=Math.max(0,open+A.mra-used);}return o;}
function annuity(debt,rate){const n=A.tenor,ds=debt*rate*Math.pow(1+rate,n)/(Math.pow(1+rate,n)-1);const I=[],P=[],B=[];let bal=debt;
 for(let t=1;t<=A.life;t++){const i=bal*rate,p=Math.max(0,ds-i);I.push(i);P.push(p);bal=Math.max(0,bal-p);B.push(bal);}return {ds,I,P,B};}
function taxSimplified(eb,interest,depr,gitaAnnual){const o=[];for(let t=1;t<=A.life;t++){const ebt=eb[t-1]-interest[t-1]-depr,gita=(t>A.pioneer&&t>=A.gitaStart&&t<=A.gitaEnd)?gitaAnnual:0;o.push(t<=A.pioneer?0:Math.max(0,ebt-gita)*A.taxRate);}return o;}
function taxWaterfall(eb,scaleC){const ia=0.20,aa=0.14,cap=0.70;
 const bat=58.8*scaleC,gen=(166.068+5.0+8.5534-58.8)*scaleC,hard=(166.068+5.0+8.5534)*scaleC,gita=A.GITA0*scaleC;
 function pool(qe){let bal=qe;const o=[];for(let t=1;t<=A.life;t++){const ia_t=(t===1)?qe*ia:0,aa_t=Math.min(qe*aa,Math.max(0,bal-ia_t));o.push(ia_t+aa_t);bal=Math.max(0,bal-ia_t-aa_t);}return o;}
 const g=pool(gen),b=pool(bat),o=[];let gbf=0;
 for(let t=1;t<=A.life;t++){const intr=(t<=A.tenor)?(hard*0.8)*(1-(t-1)/A.tenor)*0.05:0,adj=eb[t-1]-intr,ca=g[t-1]+b[t-1],uca=Math.min(Math.max(adj,0),ca),stat=Math.max(0,adj-uca);
  const add=(t===A.pioneer+1)?gita:0,avail=gbf+add,used=(t>A.pioneer)?Math.min(avail,stat*cap):0;gbf=avail-used;o.push(t<=A.pioneer?0:Math.max(0,stat-used)*A.taxRate);}return o;}
function sculpt(cfads,rate,capexBase,target,tail){target=target||1.40;tail=tail||5;const amort=A.tenor-tail,ds=[];
 for(let t=0;t<A.tenor;t++)ds.push((t+1)<=amort?cfads[t]/target:0);
 const debt=Math.min(npv(rate,ds.slice(0,amort)),A.gearing*capexBase),dsraF=ds[0]*6/12,I=[],P=[],B=[],dscr=[];let bal=debt;
 for(let t=0;t<A.tenor;t++){const i=((t+1)<=amort)?bal*rate:0,p=((t+1)<=amort)?ds[t]-i:0;bal=Math.max(0,bal-p);I.push(i);P.push(p);B.push(bal);dscr.push(ds[t]?cfads[t]/ds[t]:0);}return {debt,dsraF,ds,I,P,B,dscr,amort};}

function run(tog,opts){opts=opts||{};
 const cap=opts.capacityMWp||A.NOM, tariff=(opts.tariff!=null)?opts.tariff:0.28, bess=(opts.bessCapex!=null)?opts.bessCapex:A.BESS;
 const capex=bess+PVPER*cap, scaleC=capex/A.CAPEX0, scaleE=cap/A.NOM;
 const depr=capex/A.tenor, opexBase=A.OPEX0*scaleE, gitaAnnual=(A.GITA0*scaleC)/8;
 const debt=capex*A.gearing, eq=capex*(1-A.gearing);
 const dsra=A.DSRA0*scaleC, addEquity=A.PREDEV+dsra, eqY0=-(eq+addEquity); // pre-dev fixed -> economies of scale
 const rate=tog.sukuk==='tranch'?0.0584:0.05;
 const en=energy(A.P50_0*scaleE), rev=en.map(e=>e*tariff), ox=opexArr(opexBase), eb=en.map((_,i)=>rev[i]-ox[i]);
 const ann=annuity(debt,rate);
 const tax=(tog.tax==='wfall')?taxWaterfall(eb,scaleC):taxSimplified(eb,ann.I,depr,gitaAnnual);
 const cfads=eb.map((e,i)=>e-tax[i]);
 const aug=mraAug();
 let ds,B,dscr,relYr,dsraAmt;
 if(tog.fin==='sculpt'){const s=sculpt(cfads,rate,A.CAPEXBASE0*scaleC);ds=s.ds;B=s.B;dscr=s.dscr;relYr=s.amort;dsraAmt=s.dsraF;}
 else{ds=Array(A.life).fill(ann.ds);B=ann.B;dscr=cfads.map(c=>c/ann.ds);relYr=A.tenor;dsraAmt=dsra;}
 const fcfe=[],cum=[];let c=0;for(let t=1;t<=A.life;t++){const rel=(t===relYr)?dsraAmt:0,f=cfads[t-1]-ds[t-1]-A.mra-aug[t-1]+rel;fcfe.push(f);c+=f;cum.push(c);}
 const dA=dscr.filter((d,i)=>ds[i]>0);
 return {capex,capacityMWp:cap,energy:en,fcfe,dscr,ds,debt:B,cum,equity:eq+addEquity,
  kpi:{eq:irr([eqY0].concat(fcfe))*100,pr:irr([-capex].concat(cfads))*100,
   dscr:Math.min.apply(null,dA),npv:npv(A.ke,fcfe.slice(0,20))+eqY0,
   moic:fcfe.reduce((s,v)=>s+Math.max(0,v),0)/(eq+addEquity),tax:tax.reduce((s,v)=>s+v,0),capex:capex,
   payback:(function(){let cc=0;for(let t=0;t<A.life;t++){cc+=fcfe[t];if(cc>(eq+addEquity))return t+1;}return null;})()}};}

function solveTariff(target,opts){opts=opts||{};const tog=opts.tog||{sukuk:'tranch',fin:'sculpt',tax:'wfall'};
 let lo=0.05,hi=1.5;const f=t=>{const v=run(tog,{capacityMWp:opts.capacityMWp,tariff:t,bessCapex:opts.bessCapex}).kpi.eq/100;return (v===v?v:-0.99)-target;};
 if(f(lo)>0)return lo; if(f(hi)<0)return hi;
 for(let k=0;k<100;k++){const m=(lo+hi)/2;if(f(m)<0)lo=m;else hi=m;}return (lo+hi)/2;}

global.ENGINE={run,solveTariff};
if(typeof module!=='undefined'&&module.exports)module.exports=global.ENGINE;
})(typeof window!=='undefined'?window:globalThis);

/* ---- node self-test ---- */
if(typeof module!=='undefined'&&require.main===module){
  const E=module.exports,f=x=>x.toFixed(2);
  const m1=E.run({sukuk:'flat',fin:'annuity',tax:'simpl'});
  const m2=E.run({sukuk:'tranch',fin:'sculpt',tax:'wfall'});
  console.log('PRESERVE @75MWp:');
  console.log(' Mode1 eqIRR',f(m1.kpi.eq),'(10.02)  capex',f(m1.capex),'(186.81)  minDSCR',m1.kpi.dscr.toFixed(2),'(1.28)  tax',f(m1.kpi.tax),'(12.27)');
  console.log(' Mode2 eqIRR',f(m2.kpi.eq),'(7.26)   minDSCR',m2.kpi.dscr.toFixed(2),'(1.40)  tax',f(m2.kpi.tax),'(38.96)');
  console.log('CAPACITY SCALING (realistic toggles):');
  for(const c of [40,60,75,100,150]){const r=E.run({sukuk:'tranch',fin:'sculpt',tax:'wfall'},{capacityMWp:c});
    console.log('  '+c+' MWp -> capex RM'+f(r.capex)+'M  eqIRR '+f(r.kpi.eq)+'%');}
  console.log('SOLVE tariff @10% cap:');
  for(const c of [50,75,100]){console.log('  '+c+' MWp -> RM'+E.solveTariff(0.10,{capacityMWp:c}).toFixed(4)+'/kWh');}
}
