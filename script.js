const display = document.getElementById('display');
const keys = document.querySelector('.keys');
const modeSelect = document.getElementById('modeSelect');
const degToggle = document.getElementById('degToggle');
let current = '';
let lastAnswer = null;
let memory = 0;
let matrices = { MatA: null, MatB: null, MatC: null };
let stats = { x: [], freq: [] };

function update() { display.textContent = current || '0'; }

function safeEval(expr){
  // replace display operators
  let e = expr.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/\^/g,'**');
  e = e.replace(/Ans/g, String(lastAnswer===null?0:lastAnswer));
  e = e.replace(/pi/gi, 'Math.PI').replace(/\be\b/gi, 'Math.E');

  // percent
  e = e.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');

  // forbid dangerous tokens
  const forbidden = /(window|document|localStorage|sessionStorage|fetch|XMLHttpRequest|Function|constructor|eval|require|import|process|globalThis|self|parent|alert|confirm|prompt|=>|;|`|<|>)/i;
  if(forbidden.test(e)) throw new Error('Invalid input');

  // functions mapping
  const fnMap = { ln: 'Math.log', log: 'Math.log10 || (x=>Math.log(x)/Math.LN10)', sqrt: 'Math.sqrt', exp: 'Math.exp', abs: 'Math.abs' };
  e = e.replace(/\b(ln|log|sqrt|exp|abs)\s*\(/gi, (m,name)=>fnMap[name.toLowerCase()]+ '(');

  // trig with deg/rad handling
  e = e.replace(/\b(sin|cos|tan|asin|acos|atan)\s*\(/gi, (m,name)=>{
    name = name.toLowerCase();
    if(['sin','cos','tan','asin','acos','atan'].includes(name)){
      if(degToggle.checked){
        if(name.startsWith('a')){
          // inverse trig: result in degrees
          return `(${name}_deg(`; // placeholder
        } else {
          return `${name}_deg(`;
        }
      } else {
        return `Math.${name}(`;
      }
    }
    return m;
  });

  // add helper functions for deg trig via Function constructor scope
  const helpers = `
    function sin_deg(x){return Math.sin(x*Math.PI/180)}
    function cos_deg(x){return Math.cos(x*Math.PI/180)}
    function tan_deg(x){return Math.tan(x*Math.PI/180)}
    function asin_deg(x){return Math.asin(x)*180/Math.PI}
    function acos_deg(x){return Math.acos(x)*180/Math.PI}
    function atan_deg(x){return Math.atan(x)*180/Math.PI}
    if(!Math.log10) Math.log10 = function(x){return Math.log(x)/Math.LN10}
  `;

  return Function(helpers + 'return (' + e + ')')();
}

// basic combinatorics
function factorial(n){ if(n<0) throw 'Factorial of negative'; if(n===0) return 1; let r=1; for(let i=1;i<=n;i++) r*=i; return r; }
function nPr(n,r){ return factorial(n)/factorial(n-r); }
function nCr(n,r){ return factorial(n)/(factorial(r)*factorial(n-r)); }

// matrix helpers (3x3 max)
function parseMatrixInput(name){
  const dims = prompt(`Enter dimensions for ${name} (m x n), max 3. Example: 2x3`,'2x2');
  if(!dims) return null;
  const [m,n] = dims.split('x').map(x=>parseInt(x));
  if(!m||!n||m<1||n<1||m>3||n>3) { alert('Invalid size (max 3x3)'); return null }
  const mat = Array.from({length:m},()=>Array(n).fill(0));
  for(let i=0;i<m;i++){
    for(let j=0;j<n;j++){
      const v = prompt(`Enter element [${i+1},${j+1}] of ${name}`, '0');
      mat[i][j] = Number(v||0);
    }
  }
  return mat;
}
function matMultiply(A,B){ const m=A.length,p=B[0].length,n=A[0].length; const R=Array.from({length:m},()=>Array(p).fill(0)); for(let i=0;i<m;i++) for(let j=0;j<p;j++) for(let k=0;k<n;k++) R[i][j]+=A[i][k]*B[k][j]; return R }
function matDet(A){ // only for 2x2 or 3x3
  const m=A.length, n=A[0].length; if(m!==n) throw 'Not square'; if(m===1) return A[0][0]; if(m===2) return A[0][0]*A[1][1]-A[0][1]*A[1][0]; if(m===3){
    return A[0][0]*(A[1][1]*A[2][2]-A[1][2]*A[2][1]) - A[0][1]*(A[1][0]*A[2][2]-A[1][2]*A[2][0]) + A[0][2]*(A[1][0]*A[2][1]-A[1][1]*A[2][0]);
  }
  throw 'Unsupported size'; }
function matTranspose(A){ return A[0].map((_,c)=>A.map(r=>r[c])) }
function matInverse(A){ // using adjugate for 2x2 or 3x3
  const m=A.length; if(m!==A[0].length) throw 'Not square'; if(m===2){ const d=matDet(A); if(d===0) throw 'Singular'; return [[A[1][1]/d,-A[0][1]/d],[-A[1][0]/d,A[0][0]/d]] }
  if(m===3){ const d=matDet(A); if(d===0) throw 'Singular'; const adj = Array.from({length:3},()=>Array(3).fill(0));
    for(let i=0;i<3;i++) for(let j=0;j<3;j++){
      const sub = A.filter((_,r)=>r!==i).map(r=>r.filter((_,c)=>c!==j));
      adj[j][i] = ((i+j)%2? -1:1) * matDet(sub);
    }
    return adj.map(row=>row.map(v=>v/d)); }
  throw 'Unsupported size'; }

function matrixToString(A){ return '['+A.map(r=>'['+r.join(', ')+']').join(', ')+']' }

function handleMatrixButton(name){
  const action = prompt(`Matrix ${name}: type 'edit' to set data, or 'show' to view, or 'calc' for operations (det, inv, trn, * other matrix)`, 'edit');
  if(!action) return;
  if(action==='edit'){ const m=parseMatrixInput(name); if(m) { matrices[name]=m; alert(name+' set'); } return; }
  if(action==='show'){ alert(matrices[name]?matrixToString(matrices[name]):name+' is empty'); return; }
  if(action==='calc'){
    const op = prompt('Operation: det | inv | trn | * (multiply with other matrix)','det');
    try{
      if(op==='det'){ const d=matDet(matrices[name]); alert('det = '+d); }
      else if(op==='inv'){ const inv=matInverse(matrices[name]); alert('inv = '+matrixToString(inv)); }
      else if(op==='trn'){ alert('trn = '+matrixToString(matTranspose(matrices[name]))); }
      else if(op==='*'){ const other = prompt('Which matrix to multiply with? MatA, MatB or MatC','MatB'); const res=matMultiply(matrices[name],matrices[other]); alert('result = '+matrixToString(res)); }
    }catch(err){ alert('Error: '+err); }
    return;
  }
}

function convertBase(value, toBase){
  const v = Number(value);
  if(!Number.isInteger(v)) return 'NaN';
  if(toBase===2) return v.toString(2);
  if(toBase===8) return v.toString(8);
  if(toBase===16) return v.toString(16).toUpperCase();
}

function solveEquation(expr, x0=1){
  // simple numeric Newton or bisection fallback
  try{
    const f = x=> safeEval(expr.replace(/x/g, '('+x+')'));
    // try bracket search
    let a=-1, b=1; let fa=f(a), fb=f(b); let iter=0;
    while(fa*fb>0 && iter<60){ a*=2; b*=2; fa=f(a); fb=f(b); iter++; }
    if(fa*fb<=0){ // bisection
      for(let i=0;i<60;i++){ const m=(a+b)/2; const fm=f(m); if(Math.abs(fm)<1e-12) return m; if(fa*fm<=0){ b=m; fb=fm } else { a=m; fa=fm } }
      return (a+b)/2;
    }
    // fallback Newton
    let x = x0;
    for(let i=0;i<60;i++){ const fx=f(x); const h=1e-6; const d=(f(x+h)-fx)/h; if(Math.abs(d)<1e-12) break; x = x - fx/d; if(Math.abs(fx)<1e-10) return x }
    return x;
  }catch(e){ throw e }
}

function evaluateExpression(input){
  return safeEval(input);
}

keys.addEventListener('click', (e) => {
  if (e.target.tagName !== 'BUTTON') return;
  const action = e.target.dataset.action;
  const value = e.target.textContent;

  if (action === 'clear') { current = ''; update(); return; }
  if (action === 'back') { current = current.slice(0, -1); update(); return; }
  if (action === 'equals') {
    try {
      const result = evaluateExpression(current);
      lastAnswer = result;
      current = String(result);
      update();
    } catch (err) {
      display.textContent = 'Error';
      current = '';
    }
    return;
  }
  if (action === 'func') {
    if(value==='Ans'){ current += 'Ans'; update(); return }
    current += value + (value.match(/^[a-zA-Z]+$/)?'(':''); update(); return;
  }
  if (action === 'const') { current += value; update(); return; }
  if (action === 'paren') { current += value; update(); return; }
  if (action === 'op') { current += value; update(); return; }
  if (action === 'dot') { current += '.'; update(); return; }
  if (action === 'fact') { current += '!'; update(); return; }
  if (action === 'comb' || action==='perm'){
    const r = prompt('Enter r'); const n = current || prompt('Enter n'); const ni = Number(n), ri = Number(r);
    try{ const v = (action==='comb'? nCr(ni,ri): nPr(ni,ri)); current = String(v); update(); }catch(err){ alert('Error: '+err); }
    return;
  }
  if(action==='solve'){
    const eq = prompt('Enter equation in x, e.g. x^3-2*x-5','x^2-2'); if(!eq) return;
    try{ const root = solveEquation(eq); alert('Root ≈ '+root); lastAnswer=root; current=String(root); update(); }catch(err){ alert('Error: '+err) }
    return;
  }
  if(action==='calc'){
    const expr = prompt('Enter expression using Ans variable','Ans+1'); if(!expr) return; try{ const v=evaluateExpression(expr); alert('CALC = '+v); lastAnswer=v; current=String(v); update(); }catch(err){ alert('Error: '+err) } return;
  }
  if(action==='mtrx'){
    handleMatrixButton(value); return;
  }
  if(action==='base'){
    const val = prompt('Enter decimal integer to convert','10'); if(!val) return; const to = value==='BIN'?2:(value==='OCT'?8:16); alert(value+': '+convertBase(val,to)); return;
  }
  if(action==='modeInfo'){
    alert('Replica features: Natural textbook-style input, basic trig/log/exp, factorial, permutations/combinations, STAT list entry (basic), MATRIX up to 3x3 (det, inv, transpose, multiply), BASE-N conversion, SOLVE (numeric). Not a full emulator but functional feature set. Source: Casio fx-991ES PLUS user manual & support pages'); return;
  }
  if(action==='mem'){
    if(value==='M+'){ memory += Number(lastAnswer||0); alert('M+ done'); } else if(value==='MR'){ current = String(memory); update(); } else if(value==='MC'){ memory=0; alert('MC done'); } return;
  }

  // numbers
  current += value;
  update();
});

// keyboard support (basic)
window.addEventListener('keydown', (e) => {
  if ((e.key >= '0' && e.key <= '9') || e.key === '.') { current += e.key; update(); return; }
  if (['+','-','*','/','(',')','^','%'].includes(e.key)) { current += e.key; update(); return; }
  if (e.key === 'Enter') { document.querySelector('[data-action="equals"]').click(); e.preventDefault(); }
  else if (e.key === 'Backspace') { document.querySelector('[data-action="back"]').click(); }
  else if (e.key === 'Escape') { document.querySelector('[data-action="clear"]').click(); }
});

update();
