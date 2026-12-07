// ===== 교사 화면 =====
var T = {
  key: null, state: null, view: 'write', showNames: false, picked: {}, renderKey: '',
  busy: false, timer: null, archiveArmed: false, archiveTimer: null
};

function enterTeacher(key, st) {
  T.key = key;
  sstore.set('mt_key', key);
  if (typeof stopStudent === 'function') stopStudent();
  document.body.className = 'teacher';
  $('eyebrow').textContent = '미니 토론 · 교사 화면';
  $('teacherView').hidden = false;
  document.querySelector('.top').appendChild($('tAdmin'));
  $('tAdmin').hidden = false;
  applyTeacher(st);
  if (T.timer) clearInterval(T.timer);
  T.timer = setInterval(refreshTeacher, 3000);
}

function exitTeacher() {
  if (T.timer) clearInterval(T.timer);
  T.timer = null;
  T.key = null;
  T.renderKey = '';
  sstore.set('mt_key', '');
  $('spot').hidden = true;
  $('pick').hidden = true;
  $('teacherView').hidden = true;
  $('tAdmin').hidden = true;
  document.body.className = 'student';
  $('eyebrow').textContent = '미니 토론';
  window.scrollTo(0, 0);
  resumeStudent();
}

function refreshTeacher() {
  if (!T.key || T.busy) return;
  T.busy = true;
  call('teacherState', T.key).then(applyTeacher).catch(function () {}).then(function () { T.busy = false; });
}

function act(promise) {
  promise.then(applyTeacher).catch(function (e) { setMsg('tMsg', errText(e), 'err'); });
}

function who(x) { return T.showNames ? x.sid + ' ' + x.name : ''; }

function applyTeacher(st) {
  T.state = st;
  var tabs = $('tViews');
  tabs.innerHTML = '';
  PAGE_ORDER.forEach(function (p, i) {
    var locked = (p === 'answer' && !st.open.answer) || (p === 'quiz' && !st.open.quiz);
    var b = el('button', p === T.view ? 'now' : '', (locked ? '🔒 ' : '') + (i + 1) + ' ' + PAGE_NAMES[p]);
    b.onclick = function () { T.view = p; T.renderKey = ''; applyTeacher(T.state); };
    tabs.appendChild(b);
  });
  lockBtn(st);

  $('tWrite').hidden = T.view !== 'write';
  $('tBoard').hidden = T.view !== 'board';
  $('tAnswer').hidden = T.view !== 'answer';
  $('tQuiz').hidden = T.view !== 'quiz';
  $('tPickBtn').hidden = !(T.view === 'board' || T.view === 'answer');

  var key = JSON.stringify([st, T.showNames, T.view]);
  if (key === T.renderKey) return;
  T.renderKey = key;
  if (T.view === 'write') renderWrite(st);
  if (T.view === 'board') renderTBoard(st);
  if (T.view === 'answer') renderTAnswer(st);
  if (T.view === 'quiz') renderTQuiz(st);
}

/** 지금 보고 있는 페이지(3 또는 4)만 잠금 해제/잠금 */
function lockBtn(st) {
  var b = $('tLock');
  var page = T.view;
  if (page !== 'answer' && page !== 'quiz') { b.hidden = true; return; }
  var open = st.open[page];
  b.hidden = false;
  b.textContent = open ? '🔓 열림 · 다시 잠그기' : '🔒 잠금 해제';
  b.className = 'btn small lock' + (open ? ' opened' : '');
  b.onclick = function () { act(call('teacherSetOpen', T.key, page, !open)); };
}

// ----- 1단계 -----
function renderWrite(st) {
  $('tWriteCount').textContent = st.thoughts.length;
  var box = $('tWriteNames');
  box.innerHTML = '';
  st.thoughts.slice().sort(function (a, b) { return a.sid < b.sid ? -1 : 1; }).forEach(function (t) {
    box.appendChild(el('span', 'pill', T.showNames ? t.sid + ' ' + t.name : t.sid));
  });
}

// ----- 2단계 -----
function commentsOf(st, target) {
  return st.comments.filter(function (c) { return c.target === target; })
    .sort(function (a, b) { return a.time - b.time; });
}

function renderTBoard(st) {
  var sorted = st.thoughts.slice().sort(function (a, b) { return b.time - a.time; });
  ['ai', 'human'].forEach(function (side) {
    var box = $(side === 'human' ? 'tLaneHuman' : 'tLaneAi');
    box.innerHTML = '';
    if (!sorted.length) { box.appendChild(el('div', 'none', '아직 없어요')); return; }
    sorted.forEach(function (t) {
      var hidden = side === 'ai' ? t.hideAi : t.hideHuman;
      var target = t.id + '|' + side;
      var cmts = commentsOf(st, target);
      var b = el('div', 'bubble' + (hidden ? ' hidden-item' : ''));
      b.appendChild(el('div', null, side === 'ai' ? t.ai : t.human));

      var meta = el('div', 'tmeta');
      meta.appendChild(el('span', null, who(t)));
      var btns = el('span');
      var big = el('button', 'mini', '크게 보기');
      big.onclick = function () { spotlight(side, side === 'ai' ? t.ai : t.human, who(t), cmts); };
      var hide = el('button', 'mini', hidden ? '다시 보이기' : '숨기기');
      hide.onclick = function () { act(call('teacherSetHidden', T.key, side, t.id, !hidden)); };
      btns.appendChild(big); btns.appendChild(hide);
      meta.appendChild(btns);
      b.appendChild(meta);

      if (cmts.length) {
        var list = el('div', 'tcmts');
        cmts.forEach(function (c) {
          var row = el('div', 'cmt' + (c.hidden ? ' hidden-item' : ''));
          row.appendChild(el('span', 'chip ' + c.kind, c.kind === 'yes' ? '동의' : '반박'));
          var body = el('div', null, c.text + (T.showNames ? ' — ' + c.name : ''));
          row.appendChild(body);
          var h = el('button', 'mini', c.hidden ? '보이기' : '숨기기');
          h.onclick = function () { act(call('teacherSetHidden', T.key, 'comment', c.id, !c.hidden)); };
          row.appendChild(h);
          list.appendChild(row);
        });
        b.appendChild(list);
      }
      box.appendChild(b);
    });
  });
}

// ----- 3단계 -----
function renderTAnswer(st) {
  $('tAnswerCount').textContent = st.answers.length;
  var wall = $('tAnswerWall');
  wall.innerHTML = '';
  st.answers.slice().sort(function (a, b) { return b.time - a.time; }).forEach(function (a) {
    var b = el('div', 'bubble' + (a.hidden ? ' hidden-item' : ''));
    b.appendChild(el('div', null, a.text));
    var meta = el('div', 'tmeta');
    meta.appendChild(el('span', null, who(a)));
    var btns = el('span');
    var big = el('button', 'mini', '크게 보기');
    big.onclick = function () { spotlight(null, a.text, who(a), []); };
    var hide = el('button', 'mini', a.hidden ? '다시 보이기' : '숨기기');
    hide.onclick = function () { act(call('teacherSetHidden', T.key, 'answer', a.id, !a.hidden)); };
    btns.appendChild(big); btns.appendChild(hide);
    meta.appendChild(btns);
    b.appendChild(meta);
    wall.appendChild(b);
  });
}

// ----- 4단계 -----
function renderTQuiz(st) {
  var n = st.quiz.length;
  $('tQuizCount').textContent = n;
  var avg = n ? st.quiz.reduce(function (s, q) { return s + q.score; }, 0) / n : 0;
  $('tQuizAvg').textContent = avg.toFixed(1);
  var bars = $('tQuizBars');
  bars.innerHTML = '';
  st.quizKey.forEach(function (k, i) {
    var right = st.quiz.filter(function (q) { return q.picks[i] === k.answer; }).length;
    var pct = n ? Math.round(right / n * 100) : 0;
    var row = el('div', 'bar-row');
    row.appendChild(el('div', 'jua', (i + 1) + '. ' + k.q + '  (정답: ' + k.options[k.answer] + ') — ' + pct + '%'));
    var bar = el('div', 'bar'), fill = el('div', 'fill');
    fill.style.width = pct + '%';
    bar.appendChild(fill); row.appendChild(bar);
    bars.appendChild(row);
  });
  var list = $('tQuizList');
  list.innerHTML = '';
  if (T.showNames) {
    st.quiz.slice().sort(function (a, b) { return a.sid < b.sid ? -1 : 1; }).forEach(function (q) {
      list.appendChild(el('div', 'bubble', q.sid + ' ' + q.name + ' · ' + q.score + '/3'));
    });
  }
}

// ----- 크게 보기 -----
function spotlight(side, text, whoText, cmts) {
  $('spotTag').hidden = !side;
  if (side) {
    $('spotTag').className = 'tag ' + side;
    $('spotTag').textContent = side === 'ai' ? 'AI가 잘하는 일' : '사람이 해야 하는 일';
  }
  $('spotWho').textContent = whoText || '';
  $('spotText').textContent = text;
  var list = $('spotCmts');
  list.innerHTML = '';
  (cmts || []).filter(function (c) { return !c.hidden; }).forEach(function (c) {
    var row = el('div', 'cmt');
    row.appendChild(el('span', 'chip ' + c.kind, c.kind === 'yes' ? '동의' : '반박'));
    row.appendChild(el('div', null, c.text));
    list.appendChild(row);
  });
  $('spot').hidden = false;
}

// ----- 발표자 뽑기 (2단계: 생각 쓴 학생 / 3단계: 답한 학생) -----
function pickPresenter() {
  var st = T.state;
  var all = T.view === 'answer'
    ? st.answers.filter(function (a) { return !a.hidden; })
    : st.thoughts;
  var pool = all.filter(function (x) { return !T.picked[T.view + x.sid]; });
  if (!pool.length) {
    Object.keys(T.picked).forEach(function (k) { if (k.indexOf(T.view) === 0) delete T.picked[k]; });
    pool = all;
  }
  if (!pool.length) return;
  $('pick').hidden = false;
  $('pickAgain').disabled = true;
  $('pickSub').textContent = '';
  var ticks = 0, total = 18;
  (function spin() {
    var x = pool[Math.floor(Math.random() * pool.length)];
    $('pickName').textContent = x.name;
    ticks++;
    if (ticks < total) setTimeout(spin, 40 + ticks * 12);
    else { T.picked[T.view + x.sid] = true; $('pickSub').textContent = x.sid; $('pickAgain').disabled = false; }
  })();
}

// ----- 새 반 시작 (두 번 눌러야 실행) -----
function teacherArchive() {
  if (!T.archiveArmed) {
    T.archiveArmed = true;
    $('tArchiveBtn').textContent = '정말 비울까요? 한 번 더';
    T.archiveTimer = setTimeout(function () { T.archiveArmed = false; $('tArchiveBtn').textContent = '새 반 시작'; }, 4000);
    return;
  }
  clearTimeout(T.archiveTimer);
  T.archiveArmed = false;
  $('tArchiveBtn').textContent = '새 반 시작';
  call('teacherArchive', T.key)
    .then(function (st) { T.picked = {}; T.view = 'write'; T.renderKey = ''; applyTeacher(st); setMsg('tMsg', '지난 기록은 시트에 따로 보관했어요. 학생 화면도 입장부터 다시 시작해요.', 'ok'); })
    .catch(function (e) { setMsg('tMsg', errText(e), 'err'); });
}

$('tNamesBtn').onclick = function () {
  T.showNames = !T.showNames;
  $('tNamesBtn').textContent = T.showNames ? '이름 숨기기' : '이름 보기';
  applyTeacher(T.state);
};
$('tPickBtn').onclick = pickPresenter;
$('pickAgain').onclick = pickPresenter;
$('pickClose').onclick = function () { $('pick').hidden = true; };
$('spotClose').onclick = function () { $('spot').hidden = true; };
$('tArchiveBtn').onclick = teacherArchive;
$('tExitBtn').onclick = exitTeacher;
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') { $('spot').hidden = true; $('pick').hidden = true; }
});
