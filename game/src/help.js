// Emberlight Maze — help overlay and achievement toasts.
// Press H (or ?) at any time to read the field guide; Esc closes it.
// Achievements watch the HUD values and announce milestones once each.

const GUIDE_SECTIONS = [
  {
    heading: 'Your Goal',
    lines: [
      'Gather every Ember Shard scattered through the maze.',
      'When the last shard is yours, the exit gate unlocks.',
      'Reach the gate before your lantern flame dies.',
    ],
  },
  {
    heading: 'Moving',
    lines: [
      'WASD or the arrow keys walk tile by tile.',
      'Click any visible floor tile and you will pathfind to it.',
      'Walls block both walking and clicked routes alike.',
    ],
  },
  {
    heading: 'The Lantern',
    lines: [
      'Your flame drains steadily while you explore.',
      'Stand beside a brazier to refill the flame to full.',
      'If the flame empties you lose a heart and relight dim.',
      'Darkness hides the maze; the minimap remembers visited tiles.',
    ],
  },
  {
    heading: 'Shortcuts',
    lines: [
      'H or ? — open and close this guide',
      'P — pause or resume the descent',
      'R — restart the current level',
      'M — mute or unmute the sound',
      'Esc — close this guide',
    ],
  },
  {
    heading: 'Scoring Tips',
    lines: [
      'Shards and finishing quickly both raise your score.',
      'Dead ends sometimes hide shards, so check the corners.',
      'Once the gate opens, a compass arrow points the way out.',
      'Deeper levels are larger, darker, and drain flame faster.',
    ],
  },
];

const ACHIEVEMENTS = [
  { id: 'first-shard', label: 'First Ember', hint: 'Collect your first shard',
    test: s => s.shards >= 1 },
  { id: 'halfway', label: 'Half Lit', hint: 'Hold half the shards of a level',
    test: s => s.shardTotal > 0 && s.shards * 2 >= s.shardTotal },
  { id: 'gate-open', label: 'Gatekeeper', hint: 'Unlock an exit gate',
    test: s => s.shardTotal > 0 && s.shards >= s.shardTotal },
  { id: 'level-2', label: 'Deeper Still', hint: 'Reach level 2',
    test: s => s.level >= 2 },
  { id: 'level-4', label: 'Ember Diver', hint: 'Reach level 4',
    test: s => s.level >= 4 },
  { id: 'score-500', label: 'Bright Purse', hint: 'Reach a score of 500',
    test: s => s.score >= 500 },
  { id: 'score-1500', label: 'Lantern Legend', hint: 'Reach a score of 1500',
    test: s => s.score >= 1500 },
  { id: 'swift', label: 'Swift Feet', hint: 'Take 200 steps in one run',
    test: s => s.steps >= 200 },
];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function buildOverlay() {
  const overlay = el('div', 'overlay help-overlay');
  overlay.id = 'helpOverlay';
  overlay.style.display = 'none';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-label', 'How to play Emberlight Maze');

  const panel = el('div', 'help-panel');
  panel.appendChild(el('h2', '', 'Field Guide'));
  for (const section of GUIDE_SECTIONS) {
    panel.appendChild(el('h3', '', section.heading));
    const list = el('ul', 'help-list');
    for (const line of section.lines) list.appendChild(el('li', '', line));
    panel.appendChild(list);
  }
  const closeBtn = el('button', '', 'BACK TO THE MAZE');
  closeBtn.id = 'helpCloseBtn';
  panel.appendChild(closeBtn);
  overlay.appendChild(panel);
  return { overlay, closeBtn };
}

function buildToastStack() {
  const stack = el('div', 'toast-stack');
  stack.id = 'toastStack';
  stack.setAttribute('aria-live', 'polite');
  return stack;
}

function readHudState() {
  const num = id => {
    const node = document.getElementById(id);
    const value = node ? parseInt(node.textContent, 10) : 0;
    return Number.isFinite(value) ? value : 0;
  };
  const shardText = document.getElementById('valShards')?.textContent || '0/0';
  const [shards, shardTotal] = shardText.split('/').map(v => parseInt(v, 10) || 0);
  return {
    level: num('valLevel'),
    steps: num('valSteps'),
    score: num('valScore'),
    shards,
    shardTotal,
  };
}

export function initHelp() {
  if (document.getElementById('helpOverlay')) return;
  const container = document.getElementById('gameContainer') || document.body;
  const { overlay, closeBtn } = buildOverlay();
  const stack = buildToastStack();
  container.appendChild(overlay);
  container.appendChild(stack);

  let open = false;
  const setOpen = next => {
    open = next;
    overlay.style.display = open ? 'flex' : 'none';
    if (open) closeBtn.focus();
  };
  closeBtn.addEventListener('click', () => setOpen(false));
  overlay.addEventListener('click', event => {
    if (event.target === overlay) setOpen(false);
  });
  window.addEventListener('keydown', event => {
    if (event.key === 'h' || event.key === 'H' || event.key === '?') {
      setOpen(!open);
    } else if (event.key === 'Escape' && open) {
      setOpen(false);
    }
  });

  const unlocked = new Set();
  const announce = achievement => {
    const toast = el('div', 'achievement-toast');
    toast.appendChild(el('strong', '', `★ ${achievement.label}`));
    toast.appendChild(el('span', '', achievement.hint));
    stack.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('show'));
    setTimeout(() => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 400);
    }, 3600);
  };

  const poll = () => {
    const state = readHudState();
    for (const achievement of ACHIEVEMENTS) {
      if (!unlocked.has(achievement.id) && achievement.test(state)) {
        unlocked.add(achievement.id);
        announce(achievement);
      }
    }
  };
  setInterval(poll, 600);
  poll();
}
