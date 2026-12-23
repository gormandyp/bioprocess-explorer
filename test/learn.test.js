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
  ok('only the first unit starts unlocked', L.UNITS.filter(u=>L.unitUnlocked(L.newState(),u.id)).map(u=>u.id).join()==='a1');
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
  ok('suggested unit moves on to b1', L.suggestUnit(r,T0)==='b1');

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
      if(o.series && !(o.yMax>0 && o.xMax>(o.xMin||0))) good=false;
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

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
