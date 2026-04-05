const display = document.getElementById('display');
const keys = document.querySelector('.keys');
let current = '';
let lastAnswer = null;

function update() {
  display.textContent = current || '0';
}

function evaluateExpression(input) {
  let expr = input;

  // basic operator replacements
  expr = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\^/g, '**');

  // percent: convert 50% -> (50/100)
  expr = expr.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');

  // map functions (only when followed by parentheses)
  const fnMap = {
    sin: 'Math.sin',
    cos: 'Math.cos',
    tan: 'Math.tan',
    sqrt: 'Math.sqrt',
    ln: 'Math.log',
    log: 'Math.log10',
    exp: 'Math.exp',
    abs: 'Math.abs'
  };
  expr = expr.replace(/\b(sin|cos|tan|sqrt|ln|log|exp|abs)\s*\(/gi, (m, name) => fnMap[name.toLowerCase()] + '(');

  // constants
  expr = expr.replace(/\bpi\b/gi, 'Math.PI');
  expr = expr.replace(/\be\b/gi, 'Math.E');

  // Ans token
  if (lastAnswer !== null) {
    expr = expr.replace(/\bAns\b/g, String(lastAnswer));
  }

  // forbid dangerous tokens
  const forbidden = /(window|document|localStorage|sessionStorage|fetch|XMLHttpRequest|Function|constructor|eval|require|import|process|globalThis|self|parent|alert|confirm|prompt|=>|;|`|<|>)/i;
  if (forbidden.test(expr)) throw new Error('Invalid input');

  // ensure Math.log10 exists (fallback)
  if (!Math.log10) Math.log10 = function(x){ return Math.log(x)/Math.LN10; };

  // evaluate
  return Function('"use strict"; return (' + expr + ')')();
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
    current += value + '(';
    update();
    return;
  }
  if (action === 'const') {
    current += value;
    update();
    return;
  }
  if (action === 'paren') {
    current += value;
    update();
    return;
  }
  if (action === 'op') {
    current += value;
    update();
    return;
  }
  if (action === 'ans') {
    current += 'Ans';
    update();
    return;
  }
  // dot or number
  current += value;
  update();
});

// keyboard support
window.addEventListener('keydown', (e) => {
  if ((e.key >= '0' && e.key <= '9') || e.key === '.') {
    current += e.key; update(); return;
  }
  if (['+','-','*','/','(',')','^','%'].includes(e.key)) {
    current += e.key; update(); return;
  }
  if (e.key === 'Enter') { document.querySelector('[data-action="equals"]').click(); e.preventDefault(); }
  else if (e.key === 'Backspace') { document.querySelector('[data-action="back"]').click(); }
  else if (e.key === 'Escape') { document.querySelector('[data-action="clear"]').click(); }
});
