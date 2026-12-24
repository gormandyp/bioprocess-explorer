// Tests for learn.html. Run: node test/learn.test.js
// Loads the first <script> block (the course engine) from learn.html, and the engines of
// the two model pages, so the course's formulas are checked against the models themselves.
const fs=require('fs'), vm=require('vm'), path=require('path');
function engine(file, name){
  const html=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const m=html.match(/<script>\n([\s\S]*?)<\/script>/);
  if(!m){ console.error('engine script not found in '+file); process.exit(1); }
  vm.runInThisContext(m[1], {filename:file+' (engine)'});
  if(!globalThis[name]){ console.error(name+' not exposed by '+file); process.exit(1); }
  return globalThis[name];
}
const L=engine('learn.html','LRN');
const PAX=engine('protein-a-capture.html','PAX');
const BRX=engine('bioreactor.html','BRX');

let pass=0, fail=0;
function ok(name, cond, extra){
  if(cond) pass++;
  else { fail++; console.log('FAIL:', name, extra===undefined?'':JSON.stringify(extra)); }
}
function near(a,b,tol){ return Math.abs(a-b)<=tol*Math.max(1e-12,Math.abs(b)); }
const DAY=L.DAY, T0=Date.UTC(2027,0,10,12);

/* 1. hand calculations for every formula the lessons use */
{
  ok('q(Kd) = qmax/2', near(L.langmuir(0.2,65.7,0.2), 32.85, 1e-12));
  ok('occupancy(5, 0.2) = 5/5.2', near(L.occupancy(5,0.2), 5/5.2, 1e-12));
  ok('1 mg/mL IgG = 6666.7 nM', near(L.mgmlToNM(1), 6666.667, 1e-6));
  ok('100 nM = 0.015 mg/mL', near(L.nmToMgml(100), 0.015, 1e-12));
  ok('ideal breakthrough 0.35 + 63/5 = 12.95 CV', near(L.shockCV({epsB:0.35, C0:5, qmax:63*5.2/5, Kd:0.2}), 12.95, 1e-9));
  ok('DBC = 5 x (10.35 - 0.35) = 50', near(L.dbcFromCV(5,10.35,0.35), 50, 1e-12));
  ok('500 mL at 100 mL/min = 5 min', L.residenceTime(500,100)===5);
  ok('td 20 h -> mu 0.03466/h', near(L.muFromTd(20), 0.034657, 1e-4));
  ok('td(mu(td)) round trip', near(L.doublingTime(L.muFromTd(23.5)), 23.5, 1e-12));
  ok('Monod at S = Ks is half speed', near(L.monodMu(0.04,0.1,0.1), 0.02, 1e-12));
  ok('Monod is zero with no glucose', L.monodMu(0.04,0,0.1)===0);
  ok('20 pg/cell/day x 10e6/mL x 5 d = 1.0 g/L', near(L.titerFromQp(20,10,5), 1.0, 1e-12));
  ok('ceiling 10 x 0.21 / 4e-10 = 5.25e6 cells/mL', near(L.cellCeiling(10,0.21,4e-10), 5.25, 1e-12));
  ok('OTR at saturation is zero', L.otr(10,0.21,0.21)===0);
  ok('his half protonated at pKa', near(L.protonated(6,6), 0.5, 1e-12));
  ok('his at pH 3.5 is 99.7% protonated', near(L.protonated(3.5,6), 0.99685, 1e-4));
  ok('cells from glucose 1.0 x 4.5 = 4.5', near(L.cellsFromGlucose(1,4.5), 4.5, 1e-12));
}

/* 2. the course and the model pages share one set of numbers and formulas */
{
  ok('MW matches capture page', L.MW_IGG===PAX.MW_IGG);
  ok('MW matches bioreactor page', L.MW_IGG===BRX.MW_IGG);
  ok('De matches capture page fit', L.REF.De===PAX.DE_FIT, [L.REF.De, PAX.DE_FIT]);
  ok('bead size matches', L.REF.dp_um===PAX.DEFAULTS.dp_um);
  ok('bed porosity matches', L.REF.epsB===PAX.DEFAULTS.epsB);
  ok('C* matches bioreactor', L.REF.Cstar===BRX.DEFAULTS.Cstar);
  let worst=0;
  for(const C of [0,0.01,0.2,1,5,10]) for(const Kd of [0.05,0.2,1]){
    worst=Math.max(worst, Math.abs(L.langmuir(C,65.7,Kd)-PAX.langmuir(C,65.7,Kd)));
    worst=Math.max(worst, Math.abs(L.occupancy(C,Kd)-PAX.occupancy(C,Kd)));
  }
  ok('isotherm identical to PAX', worst===0, worst);
  ok('mg/mL -> nM identical to PAX', [0.01,0.2,3].every(c=>L.mgmlToNM(c)===PAX.mgmlToNM(c)));
  ok('nM -> mg/mL identical to PAX', [1,100,5000].every(n=>L.nmToMgml(n)===PAX.nmToMgml(n)));
  for(const o of [{}, {dp_um:50}, {C0:1}, {qmax:99.9, Kd:0.3}]){
    const p=Object.assign({}, PAX.DEFAULTS, o);
    ok('ldfK identical to PAX '+JSON.stringify(o), L.ldfK(p)===PAX.ldfK(p));
    ok('ideal breakthrough identical to PAX '+JSON.stringify(o), near(L.shockCV(p), PAX.analyze(p,{N:40}).shockCV, 1e-12));
  }
  for(const [S,C,X] of [[4.5,0.21,0.5],[0.2,0.1,3],[0.01,0.01,6]]){
    const p=BRX.DEFAULTS, r=BRX.rates(p,[X,S,C,0]);
    const mu=L.monodMu(p.muMax,S,p.Ks)*C/(p.KO2+C);
    ok('Monod growth matches BRX at S='+S, near(mu, r.mu, 1e-12), [mu, r.mu]);
    ok('OUR matches BRX at X='+X, near(L.our(p.qO2,X), r.our, 1e-12));
    ok('OTR matches BRX at C='+C, near(L.otr(p.kLa,p.Cstar,C), r.otr, 1e-12));
  }
  const a=BRX.analyze(BRX.DEFAULTS);
  ok('oxygen ceiling matches BRX xO2', near(L.cellCeiling(BRX.DEFAULTS.kLa, BRX.DEFAULTS.Cstar, BRX.DEFAULTS.qO2), a.xO2, 1e-12));
  ok('molecules per second matches BRX', near(L.moleculesPerSec(a.qpPgDay), a.moleculesPerSec, 1e-9), [L.moleculesPerSec(a.qpPgDay), a.moleculesPerSec]);
  ok('doubling time from BRX muMax is 20 h', near(L.doublingTime(BRX.DEFAULTS.muMax), 20, 1e-12));
}

/* 3. course structure */
{
  const ids=L.UNITS.map(u=>u.id);
  ok('unit ids unique', new Set(ids).size===ids.length);
  ok('concept ids unique', new Set(L.CONCEPTS.map(c=>c.id)).size===L.CONCEPTS.length);
  for(const u of L.UNITS){
    ok(u.id+' needs exist and come earlier', (u.needs||[]).every(n=>ids.indexOf(n)>=0 && ids.indexOf(n)<ids.indexOf(u.id)));
    ok(u.id+' has text', u.title && u.one && u.idea && u.idea.length>=2);
    ok(u.id+' has at least 2 concepts', L.unitConcepts(u.id).length>=2);
    if(u.kind==='review') ok(u.id+' only reviews earlier lessons', u.covers.every(c=>ids.indexOf(c)<ids.indexOf(u.id)));
    else ok(u.id+' has a predict-first prompt', !!u.recall);
  }
  for(const c of L.CONCEPTS) ok(c.id+' belongs to a real lesson', !!L.UNIT_BY_ID[c.unit] && L.UNIT_BY_ID[c.unit].concepts.includes(c.id));
  ok('every concept is used by some lesson', L.CONCEPTS.every(c=>L.UNITS.some(u=>(u.concepts||[]).includes(c.id))));
  ok('the course opens on two tracks: ECH 4744 and the bioreactor', L.UNITS.filter(u=>L.unitUnlocked(L.newState(),u.id)).map(u=>u.id).join()==='c1,a1');
  for(const [k,s] of Object.entries(L.SOURCES)) ok('source '+k+' has text', s.cite && s.cite.length>20);
}

/* 4. every question variant, over many seeds, is well formed and gradable */
{
  let bad=0, nq=0;
  for(const c of L.CONCEPTS){
    const variants=new Set();
    for(let seed=1; seed<=600; seed++){
      const q=L.make(c.id, seed); nq++; variants.add(q.variant);
      let good = typeof q.ask==='string' && q.ask.length>15 && typeof q.why==='string' && q.why.length>20 && !/NaN|undefined|Infinity/.test(q.ask+q.why);
      if(q.kind==='mc'){
        good = good && q.choices.length>=3 && new Set(q.choices).size===q.choices.length && q.answer>=0 && q.answer<q.choices.length
          && L.grade(q,q.answer).right && !L.grade(q,(q.answer+1)%q.choices.length).right;
      } else {
        good = good && q.kind==='num' && isFinite(q.answer) && q.answer>0 && q.tol>0 && q.tol<=0.05 && q.unitLabel
          && L.grade(q,q.answer).right && L.grade(q,q.answer*(1+q.tol*0.9)).right
          && !L.grade(q,q.answer*(1+q.tol*1.5)).right && !L.grade(q,q.answer*1.1).right;
      }
      if(!good){ bad++; if(bad<6) console.log('  bad question', c.id, seed, q.answer, q.choices); }
    }
    ok(c.id+' uses every generator', variants.size===c.gens.length, [variants.size, c.gens.length]);
  }
  ok('all '+nq+' generated questions well formed', bad===0, bad);
  const a=L.make('b3-num', 4242), b=L.make('b3-num', 4242);
  ok('same seed gives the same question', a.ask===b.ask && a.answer===b.answer);
  ok('different seeds give different numbers', new Set([1,2,3,4,5,6].map(s=>L.make('b3-num',s).ask)).size>=5);
  const q=L.make('b4-convert', 7);
  if(q.kind==='num'){
    ok('grader accepts thousands separators', L.grade(q, q.answer.toLocaleString('en-US')).right);
    ok('grader rejects text', !L.grade(q,'abc').right);
  }
}

/* 5. hand-checked answers for a few fixed questions */
{
  /* find seeds that land on the variant we want, then recompute by hand from the numbers in the prompt */
  const nums = s => (s.replace(/<[^>]+>/g,'').replace(/,(?=\d{3})/g,'').match(/-?\d+(\.\d+)?/g)||[]).map(Number);
  let checked=0;
  for(let seed=1; seed<200 && checked<20; seed++){
    const q=L.make('b5-rt', seed);
    if(q.variant===0){ const [V,flow]=nums(q.ask); ok('residence time by hand, seed '+seed, near(q.answer, V/flow, 0.02), [q.answer, V/flow]); checked++; }
  }
  for(let seed=1; seed<200; seed++){
    const q=L.make('a1-titer', seed);
    if(q.variant===0){ const n=nums(q.ask); const X=n[0], d=n[2], qp=n[3];
      ok('titer by hand, seed '+seed, near(q.answer, qp*1e-12*X*1e6*d*1000, 1e-9), [q.answer, n]); break; }
  }
  for(let seed=1; seed<200; seed++){
    const q=L.make('b6-shock', seed);
    if(q.variant===0){ const n=nums(q.ask); const qs=n[0], C0=n[1], eps=n[2];
      ok('ideal breakthrough by hand, seed '+seed, near(q.answer, eps+qs/C0, 0.01), [q.answer, n]); break; }
  }
}

/* 6. mastery, unlocking and the review schedule */
{
  const s=L.newState();
  L.record(s,'a1-units',true,T0);
  ok('first right -> box 1, due in 1 day', s.boxes['a1-units'].box===1 && s.boxes['a1-units'].due===T0+DAY);
  L.record(s,'a1-units',true,T0);
  ok('second right -> box 2 (cleared), due in 3 days', s.boxes['a1-units'].box===2 && s.boxes['a1-units'].due===T0+3*DAY);
  L.record(s,'a1-units',false,T0);
  ok('a miss drops to box 0, due now', s.boxes['a1-units'].box===0 && s.boxes['a1-units'].due===T0);
  for(let i=0;i<20;i++) L.record(s,'a1-units',true,T0);
  ok('box is capped at the last interval', s.boxes['a1-units'].box===L.BOX_DAYS.length-1);

  const t=L.newState();
  ok('a1 is ready at the start', L.unitStatus(t,'a1',T0)==='ready');
  ok('a2 is locked at the start', L.unitStatus(t,'a2',T0)==='locked');
  L.record(t,'a1-units',true,T0); L.record(t,'a1-units',true,T0);
  ok('one idea cleared -> learning, still not done', L.unitStatus(t,'a1',T0)==='learning' && !L.unitDone(t,'a1'));
  for(const c of ['a1-titer','a1-dir']){ L.record(t,c,true,T0); L.record(t,c,true,T0); }
  ok('all ideas twice right -> a1 cleared', L.unitDone(t,'a1') && L.unitStatus(t,'a1',T0)==='done');
  ok('clearing a1 unlocks a2', L.unitUnlocked(t,'a2'));
  ok('cleared lesson comes due after 3 days', L.unitStatus(t,'a1',T0+3*DAY+1)==='due');
  ok('dueConcepts lists it then', L.dueConcepts(t,T0+3*DAY+1).length===3 && L.dueConcepts(t,T0+DAY).length===0);

  /* review checkpoints must be passed, not inherited from the lessons */
  const r=L.newState();
  for(const u of ['a1','a2','a3','a4','a5']) for(const c of L.UNIT_BY_ID[u].concepts){ L.record(r,c,true,T0); L.record(r,c,true,T0); }
  ok('R1 unlocked once the five lessons are cleared', L.unitUnlocked(r,'R1'));
  ok('R1 is not cleared just by clearing the lessons', !L.unitDone(r,'R1'));
  ok('b1 stays locked until R1 is passed', !L.unitUnlocked(r,'b1'));
  ok('79% does not pass a checkpoint', !L.passReview(r,'R1',79,100,T0));
  ok('80% passes a checkpoint', L.passReview(r,'R1',8,10,T0) && L.unitDone(r,'R1') && L.unitUnlocked(r,'b1'));
  ok('a later bad try does not undo a pass', L.passReview(r,'R1',1,10,T0) && L.unitDone(r,'R1'));
  ok('b1 is ready once R1 is passed', L.unitStatus(r,'b1',T0)==='ready');
  ok('suggested unit is the first ready lesson in the ladder', L.suggestUnit(r,T0)==='c1');

  /* quiz picker */
  const pool=L.unitConcepts('R2');
  const quiz=L.pickQuiz(r,{concepts:pool, n:10, seed:3, now:T0});
  ok('quiz has the requested length', quiz.length===10);
  ok('quiz has no repeated concepts', new Set(quiz.map(x=>x.concept)).size===10);
  ok('quiz puts never-seen ideas first', quiz.filter(x=>L.boxOf(r,x.concept)<0).length===Math.min(10, pool.filter(c=>L.boxOf(r,c)<0).length));
  const dueQuiz=L.pickQuiz(r,{concepts:L.unitConcepts('R1'), n:4, seed:5, now:T0+10*DAY});
  ok('overdue ideas are picked before fresh ones', dueQuiz.every(x=>L.boxOf(r,x.concept)>=2));
  ok('quiz never invents concepts', L.pickQuiz(r,{concepts:['nope','a1-units'], n:5, seed:1}).every(x=>x.concept==='a1-units'));
}

/* 7. every interactive widget gives finite numbers at its defaults and at both ends of every slider */
{
  for(const u of L.UNITS){
    if(!u.widget) continue;
    const w=u.widget, base=L.sliderVals(w), cases=[base];
    for(const s of w.sliders){ cases.push(Object.assign({},base,{[s.id]:s.min})); cases.push(Object.assign({},base,{[s.id]:s.max})); }
    let good=true;
    for(const v of cases){
      const o=w.compute(v);
      const txt=JSON.stringify(o);
      if(/NaN|null|Infinity/.test(txt)) good=false;
      if(o.series && !(o.yMax>(o.yMin===undefined?0:o.yMin) && o.xMax>(o.xMin||0))) good=false;
      if(o.series && !w.plot) good=false;
      for(const s of w.sliders) if(!(s.init>=s.min && s.init<=s.max)) good=false;
    }
    ok(u.id+' widget finite over its slider ranges', good);
  }
  /* spot values the lesson text quotes */
  const tiles=id=>L.UNIT_BY_ID[id].widget.compute(L.sliderVals(L.UNIT_BY_ID[id].widget)).tiles;
  ok('a3 widget: 97.8% of top speed at 4.5 g/L', tiles('a3')[0].v==='97.8');
  ok('a4 widget: ceiling 5.25 at defaults', tiles('a4')[0].v==='5.25');
  ok('b6 widget: ideal breakthrough 12.9 CV at defaults', tiles('b6')[0].v==='12.9');
  ok('b4 widget: 1 mg/mL = 6,670 nM', tiles('b4')[2].v==='6,670');
}

/* 8. the spring classes: every formula the new lessons use, checked by hand */
{
  /* --- c1/x4: Henderson-Hasselbalch --- */
  ok('half protonated at the pKa', L.protonated(7,7)===0.5);
  ok('protonated + deprotonated = 1', [2,4,6.3,9,12].every(pH=>near(L.protonated(pH,6)+L.deprotonated(pH,6), 1, 1e-12)));
  ok('one pH unit below the pKa is 10:1 protonated', near(L.protonated(5,6), 10/11, 1e-12));
  ok('two pH units above the pKa is 1:100', near(L.protonated(8,6), 1/101, 1e-12));
  ok('His is 99.7% protonated at pH 3.5', near(L.protonated(3.5,6), 0.996849, 1e-5));
  ok('His is 3.83% protonated at pH 7.4', near(L.protonated(7.4,6), 0.038287, 1e-4));

  /* --- c2: net charge and pI --- */
  const back=['Cterm','Nterm'];
  ok('backbone pI is the mean of its two pKa', near(L.pI(back), (3.1+8.0)/2, 1e-6));
  ok('net charge is zero at the pI', Math.abs(L.netCharge(L.pI(back), back))<1e-9);
  ok('net charge falls as pH rises', (()=>{
    const g=['Cterm','Nterm','Asp','Lys','His'];
    for(let pH=1;pH<13.9;pH+=0.1) if(L.netCharge(pH+0.1,g) >= L.netCharge(pH,g)) return false;
    return true;
  })());
  ok('an acidic side chain pulls the pI down', L.pI(['Cterm','Nterm','Asp']) < L.pI(back));
  ok('a basic side chain pushes the pI up', L.pI(['Cterm','Nterm','Lys']) > L.pI(back));
  ok('pI of backbone + Lys = 9.265', near(L.pI(['Cterm','Nterm','Lys']), 9.265, 1e-3));
  ok('pI of backbone + Asp = 3.375', near(L.pI(['Cterm','Nterm','Asp']), 3.375, 1e-3));
  ok('backbone + Lys is +0.909 at pH 7', near(L.netCharge(7,['Cterm','Nterm','Lys']), 0.9089, 1e-3));
  ok('backbone + Asp is -1.090 at pH 7', near(L.netCharge(7,['Cterm','Nterm','Asp']), -1.0903, 1e-3));
  ok('at pH 1 everything ionisable is positive or neutral', L.netCharge(1,['Cterm','Nterm','Asp','Glu','Lys','Arg','His'])>0);
  ok('at pH 13.5 the net charge is negative', L.netCharge(13.5,['Cterm','Nterm','Asp','Glu','Lys','Arg','His'])<0);
  ok('an unknown group is ignored, not counted', L.netCharge(7,['Lys','Xyz'])===L.netCharge(7,['Lys']));
  ok('GROUPS marks acids and bases the right way round',
     L.GROUPS.Asp.acid && L.GROUPS.Glu.acid && L.GROUPS.Cys.acid && L.GROUPS.Tyr.acid && L.GROUPS.Cterm.acid &&
     !L.GROUPS.Lys.acid && !L.GROUPS.Arg.acid && !L.GROUPS.His.acid && !L.GROUPS.Nterm.acid);
  ok('His is the only side chain whose pKa falls between 4.5 and 7.4 — the elution window',
     ['Asp','Glu','His','Cys','Tyr','Lys','Arg'].filter(g=>L.GROUPS[g].pKa>4.5 && L.GROUPS[g].pKa<7.4).join()==='His');

  /* --- c3: binding (shares the isotherm with the capture page) --- */
  ok('half the sites are full at C = Kd', L.occupancy(2.5,2.5)===0.5);
  ok('90% occupancy needs nine times the Kd', near(L.occupancy(9*0.4,0.4), 0.9, 1e-12));
  ok('99% occupancy needs ninety-nine times the Kd', near(L.occupancy(99*0.4,0.4), 0.99, 1e-12));

  /* --- c4: Michaelis-Menten, which is Monod with other letters --- */
  ok('MM at S = Km is half Vmax', L.mmRate(120,45,45)===60);
  ok('MM with no substrate is zero', L.mmRate(120,0,45)===0);
  ok('MM and Monod are the same function', (()=>{
    for(const S of [0.05,0.5,2,10]) for(const K of [0.1,1,5])
      if(!near(L.mmRate(3,S,K), L.monodMu(3,S,K), 1e-12)) return false;
    return true;
  })());
  ok('MM and the isotherm are the same function', (()=>{
    for(const S of [0.05,0.5,2,10]) for(const K of [0.1,1,5])
      if(!near(L.mmRate(65.7,S,K), L.langmuir(S,65.7,K), 1e-12)) return false;
    return true;
  })());
  ok('Vmax = kcat x [E]', L.mmVmax(10,2)===20);
  ok('kcat/Km for the median enzyme is about 1e5', near(L.catEfficiency(L.REF.kcatMed, L.REF.KmMed*1e-6), 1e5, 1e-12));

  /* --- c5: one-compartment PK --- */
  ok('k from a half-life is ln2/t-half', near(L.kElim(21), Math.LN2/21, 1e-15));
  ok('half-life and k invert each other', near(L.halfLifeFromK(L.kElim(17.5)), 17.5, 1e-12));
  ok('k uses the same ln2 law as growth', L.kElim(20)===L.muFromTd(20));
  ok('concentration at t=0 is dose/Vd', near(L.pkConc(400,8,0,21), 50, 1e-12));
  ok('one half-life leaves half', near(L.pkConc(400,8,21,21), 25, 1e-12));
  ok('three half-lives leave an eighth', near(L.pkConc(400,8,63,21), 6.25, 1e-12));
  ok('clearance = k x Vd', near(L.clearance(8,21), Math.LN2/21*8, 1e-12));
  ok('the cited IgG numbers give a clearance inside the published 0.2-0.5 L/day',
     L.clearance(L.REF.VssIgG, L.REF.tHalfIgG)>=0.2 && L.clearance(L.REF.VssIgG, L.REF.tHalfIgG)<=0.5,
     L.clearance(L.REF.VssIgG, L.REF.tHalfIgG));

  /* --- x1: Euler against the exact answer --- */
  const mu=L.muFromTd(20);
  ok('one Euler step is X0(1+h mu)', near(L.eulerGrowth(1,mu,4,4), 1+4*mu, 1e-12));
  ok('n Euler steps are X0(1+h mu)^n', near(L.eulerGrowth(0.5,mu,4,96), 0.5*Math.pow(1+4*mu,24), 1e-12));
  ok('exact growth doubles in one doubling time', near(L.exactGrowth(1,mu,20), 2, 1e-12));
  ok('Euler undershoots exponential growth', L.eulerGrowth(0.5,mu,6,96) < L.exactGrowth(0.5,mu,96));
  ok('Euler converges on the exact answer as h shrinks', (()=>{
    const ex=L.exactGrowth(0.5,mu,96);
    let last=Infinity;
    for(const h of [12,6,3,1,0.25,0.0625]){
      const e=Math.abs(L.relError(L.eulerGrowth(0.5,mu,h,96), ex));
      if(e>=last) return false;
      last=e;
    }
    return last<5e-3;
  })());
  ok('Euler is first order: halving h halves the error', (()=>{
    const ex=L.exactGrowth(0.5,mu,96);
    const e1=Math.abs(L.relError(L.eulerGrowth(0.5,mu,1,96), ex));
    const e2=Math.abs(L.relError(L.eulerGrowth(0.5,mu,0.5,96), ex));
    return e1/e2 > 1.8 && e1/e2 < 2.2;
  })());
  ok('error at h = 6 h over 96 h is -26.2%', near(L.relError(L.eulerGrowth(0.5,mu,6,96), L.exactGrowth(0.5,mu,96)), -0.26243, 1e-3));

  /* --- x2: Fick and the soak time --- */
  ok('Fick flux runs downhill', L.fickFlux(2.52e-8, 1, 0.01) < 0);
  ok('diffusion time is Rp^2/De', near(L.diffusionTime(0.00425, 2.52e-8), 0.00425*0.00425/2.52e-8, 1e-12));
  ok('an 85 um bead soak is 716.8 s', near(L.diffusionTime(85e-4/2, L.REF.De), 716.766, 1e-5), L.diffusionTime(85e-4/2, L.REF.De));
  ok('halving the bead quarters the soak time',
     near(L.diffusionTime(85e-4/4, L.REF.De), L.diffusionTime(85e-4/2, L.REF.De)/4, 1e-12));
  ok('the soak takes far longer than a short residence time', L.diffusionTime(85e-4/2, L.REF.De)/60 > 4);
  ok('the bead radius in the course matches the capture page bead', L.REF.dp_um===PAX.DEFAULTS.dp_um);

  /* --- x3: dG and Kd --- */
  ok('dG is zero at Kd = 1 M', near(L.dGbind(1, 298.15), 0, 1e-12));
  ok('tight binding gives a negative dG', L.dGbind(1e-9, 298.15) < 0);
  ok('0.2 nM is -55.36 kJ/mol at 25 C', near(L.dGbind(0.2e-9, 298.15), -55.3618, 1e-4), L.dGbind(0.2e-9,298.15));
  ok('a tenfold gain is RT ln10 = 5.71 kJ/mol', near(L.R_KJ*298.15*Math.LN10, 5.708, 1e-3));
  ok('the tenfold step is the same at every affinity',
     near(L.dGbind(1e-8,298.15)-L.dGbind(1e-9,298.15), L.dGbind(1e-11,298.15)-L.dGbind(1e-12,298.15), 1e-12));
  ok('dG and Kd invert each other', near(L.kdFromDG(L.dGbind(3.7e-9, 310), 310), 3.7e-9, 1e-9));
  ok('dG gets more negative as the temperature rises, for a fixed Kd', L.dGbind(1e-9, 310) < L.dGbind(1e-9, 277));
}

/* 9. the class map: every lesson is tagged, every tag is real, and the panel adds up */
{
  ok('five classes are listed', L.CLASSES.length===5);
  ok('every class has an id, code, name, what it covers and where that came from',
     L.CLASSES.every(c=>c.id && c.code && c.name && c.covers && c.src));
  ok('class ids are unique', new Set(L.CLASSES.map(c=>c.id)).size===L.CLASSES.length);
  ok('ECH 4744 is listed first, as the class Preston cares most about', L.CLASSES[0].id==='ECH4744');

  const lessons = L.UNITS.filter(u=>u.kind!=='review');
  ok('every lesson carries a classes list', lessons.every(u=>Array.isArray(u.classes)));
  ok('every lesson is tagged with at least one class', lessons.every(u=>u.classes.length>0),
     lessons.filter(u=>!u.classes.length).map(u=>u.id));
  ok('every tag names a class that exists', lessons.every(u=>u.classes.every(c=>!!L.CLASS_BY_ID[c])));
  ok('no lesson repeats a class tag', lessons.every(u=>new Set(u.classes).size===u.classes.length));
  ok('review checkpoints carry no class tags', L.UNITS.filter(u=>u.kind==='review').every(u=>u.classes.length===0));
  ok('every class has at least one lesson', L.CLASSES.every(c=>L.classUnits(c.id).length>0),
     L.CLASSES.filter(c=>!L.classUnits(c.id).length).map(c=>c.id));
  ok('ECH 4744 has the most lessons, as planned',
     L.CLASSES.every(c=>c.id==='ECH4744' || L.classUnits('ECH4744').length >= L.classUnits(c.id).length));
  ok('classConcepts has no repeats', L.CLASSES.every(c=>{
    const cs=L.classConcepts(c.id); return new Set(cs).size===cs.length;
  }));
  ok('classConcepts is the union of its lessons\u2019 concepts', L.CLASSES.every(c=>{
    const want=new Set(); L.classUnits(c.id).forEach(u=>L.unitConcepts(u.id).forEach(x=>want.add(x)));
    return want.size===L.classConcepts(c.id).length;
  }));

  /* progress per class */
  const s=L.newState();
  ok('a fresh state is 0% in every class', L.CLASSES.every(c=>L.classStats(s,c.id,T0).pct===0));
  ok('only classes with an open lesson are offered at the start',
     L.classStats(s,'ECH4744',T0).open && !L.classStats(s,'ECH3101',T0).open);
  for(const c of L.classConcepts('ECH4744')){ L.record(s,c,true,T0); L.record(s,c,true,T0); }
  ok('clearing every ECH 4744 idea gives 100%', L.classStats(s,'ECH4744',T0).pct===100);
  ok('and the lesson count agrees',
     L.classStats(s,'ECH4744',T0).unitsDone===L.classUnits('ECH4744').length);
  ok('a class whose lessons were not touched stays below 100%',
     L.classStats(s,'COT3502',T0).pct<100);
  ok('ideas come due for that class later', L.classStats(s,'ECH4744',T0+4*DAY).due>0 && L.classStats(s,'ECH4744',T0).due===0);
}

/* 10. the new lessons behave like the old ones */
{
  const NEW=['c1','c2','c3','c4','c5','x1','x2','x3','x4'];
  ok('all nine new lessons are in the course', NEW.every(id=>!!L.UNIT_BY_ID[id]));
  ok('the ECH 4744 track is open from the very start', L.unitStatus(L.newState(),'c1',T0)==='ready');
  ok('the biologics review checkpoint exists and must be passed',
     L.UNIT_BY_ID['Rb'].kind==='review' && L.unitConcepts('Rb').length===L.classConcepts('ECH4744').length-
       L.classConcepts('ECH4744').filter(c=>['c1','c2','c3','c4','c5'].indexOf(L.CONCEPT_BY_ID[c].unit)<0).length);
  ok('every new lesson has a predict-first prompt, a read and ideas to clear',
     NEW.every(id=>{ const u=L.UNIT_BY_ID[id]; return u.recall && u.idea.length>=4 && u.concepts.length>=1; }));
  ok('every new lesson has a live widget', NEW.every(id=>!!L.UNIT_BY_ID[id].widget));
  ok('every bridge lesson needs a lesson that comes before it in the ladder',
     ['x1','x2','x3','x4'].every(id=>{
       const u=L.UNIT_BY_ID[id], here=L.UNITS.indexOf(u);
       return u.needs.length>0 && u.needs.every(n=>L.UNITS.indexOf(L.UNIT_BY_ID[n])<here);
     }));
  ok('no lesson needs a unit that does not exist', L.UNITS.every(u=>(u.needs||[]).every(n=>!!L.UNIT_BY_ID[n])));
  ok('the ladder is in dependency order', L.UNITS.every((u,i)=>(u.needs||[]).every(n=>L.UNITS.findIndex(x=>x.id===n)<i)));
  ok('every concept belongs to a unit that lists it', L.CONCEPTS.every(c=>{
    const u=L.UNIT_BY_ID[c.unit];
    return u && (u.concepts||[]).indexOf(c.id)>=0;
  }));
  ok('every concept a lesson lists exists', L.UNITS.filter(u=>u.kind!=='review').every(u=>u.concepts.every(c=>!!L.CONCEPT_BY_ID[c])));

  /* the new generators, swept hard */
  let bad=[];
  for(const cid of L.CONCEPTS.filter(c=>/^(c\d|x\d)/.test(c.unit)).map(c=>c.id)){
    for(let seed=1; seed<=600; seed++){
      const q=L.make(cid,seed);
      if(/undefined|NaN|Infinity/.test(q.ask+q.why+(q.choices||[]).join('|'))) { bad.push([cid,seed,'text']); break; }
      if(q.kind==='num'){
        if(!isFinite(q.answer)) { bad.push([cid,seed,'answer']); break; }
        if(!L.grade(q,q.answer).right) { bad.push([cid,seed,'self-grade']); break; }
        if(L.grade(q, q.answer + Math.max(0.5, Math.abs(q.answer))).right) { bad.push([cid,seed,'tolerance too loose']); break; }
      } else {
        if(new Set(q.choices).size!==q.choices.length) { bad.push([cid,seed,'duplicate choice']); break; }
        if(!L.grade(q,q.answer).right || L.grade(q,(q.answer+1)%q.choices.length).right) { bad.push([cid,seed,'grading']); break; }
      }
      if(!q.why || q.why.length<40) { bad.push([cid,seed,'no explanation']); break; }
    }
  }
  ok('every new generator is sound over 600 seeds', bad.length===0, bad.slice(0,4));

  /* a question is rebuilt exactly from its seed */
  ok('new questions are reproducible from their seed',
     ['c1-frac','c2-charge','c4-rate','x1-err','x2-time','x3-dg'].every(c=>
       JSON.stringify(L.make(c,77))===JSON.stringify(L.make(c,77))));

  /* spot values the new lesson text quotes */
  const tiles=id=>L.UNIT_BY_ID[id].widget.compute(L.sliderVals(L.UNIT_BY_ID[id].widget)).tiles;
  ok('c1 widget: histidine is 3.83% protonated at pH 7.4', tiles('c1')[0].v==='3.83');
  ok('c3 widget: 90% needs nine Kd', tiles('c3')[1].v==='9');
  ok('c4 widget: median enzyme efficiency is 100,000 M-1s-1', tiles('c4')[2].v==='100,000', tiles('c4')[2].v);
  ok('c5 widget: clearance at the cited numbers is 0.264 L/day', tiles('c5')[2].v==='0.264', tiles('c5')[2].v);
  ok('x2 widget: an 85 um bead soaks in 11.9 min', tiles('x2')[0].v==='11.9', tiles('x2')[0].v);
  ok('x3 widget: a tenfold gain is 5.71 kJ/mol', tiles('x3')[3].v==='5.71', tiles('x3')[3].v);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
