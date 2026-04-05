const display = document.getElementById('display');
const keys = document.querySelector('.keys');
let current = '';

function update() {
  display.textContent = current || '0';
}

function sanitize(expr) {
  // allow digits, operators, parentheses, decimal point, spaces
  return expr.replace(/[^0-9+\-*/(). ]/g, '');
}

keys.addEventListener('click', (e) => {
  if (e.target.tagName !== 'BUTTON') return;
  const action = e.target.dataset.action;
  const value = e.target.textContent;

  if (action === 'clear') { current = ''; update(); return; }
  if (action === 'back') { current = current.slice(0,-1); update(); return; }
  if (action === 'equals') {
    try {
      const expr = current.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
      const safe = sanitize(expr);
      if (safe !== expr) throw new Error('Invalid characters');
      const result = Function('"use strict"; return (' + expr + ')')();
      current = String(result);
      update();
    } catch (err) {
      display.textContent = 'Error';
      current = '';
    }
    return;
  }
  if (action === 'op') {
    current += value;
    update();
    return;
  }
  // number or dot
  current += value;
  update();
});

// support keyboard
window.addEventListener('keydown', (e) => {
  if ((e.key >= '0' && e.key <= '9') || e.key === '.') {
    current += e.key;
    update();
    return;
  }
  if (['+','-','*','/','(',')'].includes(e.key)) {
    current += e.key;
    update();
    return;
  }
  if (e.key === 'Enter') {
    document.querySelector('[data-action="equals"]').click();
    e.preventDefault();
  } else if (e.key === 'Backspace') {
    document.querySelector('[data-action="back"]').click();
  } else if (e.key === 'Escape') {
    document.querySelector('[data-action="clear"]').click();
  }
});
