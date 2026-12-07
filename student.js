// ===== 학생 화면 =====
var S = {
  me: null, page: 'write', last: null, open: { write: true, board: false, answer: false, quiz: false },
  pollTimer: null, busy: false, filledThought: false, filledAnswer: false,
  boardKey: '', sheetId: null, quizPicks: [-1, -1, -1], quizKey: ''
};
var COUNTERS = [['aiText', 'aiCount', 'maxLen'], ['humanText', 'humanCount', 'maxLen'], ['answerText', 'answerCount', 'answerLen']];

function startStudent() {
  try {
    var saved = JSON.parse(store.get('mt_me') || 'null');
    // 세션 정보가 없는 예전 저장값은 버리고 처음부터
    if (saved && saved.sid && saved.name && saved.session) { S.me = saved; showStudentMain(); return; }
  } catch (e) {}
  showLogin();
}

function showLogin() {
  store.set('mt_me', '');
  S.me = null;
  if (S.pollTimer) clearInterval(S.pollTimer);
  S.pollTimer = null;
  S.filledThought = false; S.filledAnswer = false; S.quizPicks = [-1, -1, -1];
  ['aiText', 'humanText', 'answerText', 'sid', 'sname'].forEach(function (id) { $(id).value = ''; });
  ['thoughtMsg', 'answerMsg', 'quizMsg', 'loginMsg'].forEach(function (id) { setMsg(id, ''); });
  $('main').hidden = true;
  $('sheetBack').hidden = true;
  $('login').hidden = false;
  S.open = { write: true, board: false, answer: false, quiz: false };
  S.page = 'write';
  renderSteps();
}

/** 교사 화면에서 돌아올 때: 새로고침 없이 학생 화면 다시 켜기 */
function resumeStudent() {
  $('studentView').hidden = false;
  S.boardKey = ''; S.quizKey = '';
  renderSteps();
  if (S.me) { showStudentMain(); return; }
  startStudent();
}

function stopStudent() {
  if (S.pollTimer) clearInterval(S.pollTimer);
  S.pollTimer = null;
  $('studentView').hidden = true;
  $('sheetBack').hidden = true;
}

function studentEnter() {
  var sid = $('sid').value.trim(), name = $('sname').value.trim();
  if (!sid || !name) { setMsg('loginMsg', '학번과 이름을 모두 적어 주세요.', 'err'); return; }
  $('enterBtn').disabled = true;
  call('getStudentState', sid)
    .then(function (st) {
      S.me = { sid: sid, name: name, session: st.session };
      store.set('mt_me', JSON.stringify(S.me));
      showStudentMain();
    })
    .catch(function (e) { setMsg('loginMsg', errText(e), 'err'); })
    .then(function () { $('enterBtn').disabled = false; });
}

function showStudentMain() {
  $('login').hidden = true;
  $('main').hidden = false;
  $('whoText').textContent = S.me.sid + ' ' + S.me.name;
  goPage(S.page);
  refreshStudent();
  if (S.pollTimer) clearInterval(S.pollTimer);
  S.pollTimer = setInterval(refreshStudent, 4000);
}

function refreshStudent() {
  if (!S.me || S.busy) return;
  S.busy = true;
  call('getStudentState', S.me.sid)
    .then(applyStudent)
    .catch(function () {})
    .then(function () { S.busy = false; });
}

// ----- 페이지 이동 (잠금 해제된 곳만) -----
function renderSteps() {
  var box = $('steps');
  box.innerHTML = '';
  PAGE_ORDER.forEach(function (p, i) {
    var open = !!S.open[p];
    var b = el('button', 'step' + (p === S.page ? ' now' : '') + (open ? '' : ' locked'));
    b.appendChild(el('span', 'step-num', open ? String(i + 1) : '🔒'));
    b.appendChild(el('span', 'step-name', PAGE_NAMES[p]));
    b.disabled = !open || !S.me;
    b.onclick = function () { goPage(p); };
    box.appendChild(b);
  });
}

function goPage(p) {
  if (!S.open[p]) p = 'write';
  var changed = p !== S.page;
  S.page = p;
  $('vWrite').hidden = p !== 'write';
  $('vBoard').hidden = p !== 'board';
  $('vAnswer').hidden = p !== 'answer';
  $('vQuiz').hidden = p !== 'quiz';
  if (p !== 'board') { $('sheetBack').hidden = true; S.sheetId = null; }
  renderSteps();
  if (changed) window.scrollTo(0, 0);
}

function applyStudent(st) {
  // '새 반 시작'으로 세션이 바뀌면 처음 화면으로
  if (S.me && S.me.session && st.session !== S.me.session) { showLogin(); return; }
  S.last = st;
  S.open = { write: true, board: st.open.board, answer: st.open.answer, quiz: st.open.quiz };
  if (!S.open[S.page]) goPage('write'); else renderSteps();

  if (!S.filledThought && st.mine) {
    $('aiText').value = st.mine.ai; $('humanText').value = st.mine.human;
    setMsg('thoughtMsg', '제출했어요! 고쳐서 다시 제출해도 돼요.', 'ok');
    S.filledThought = true;
  }
  if (!S.filledAnswer && st.myAnswer) {
    $('answerText').value = st.myAnswer;
    setMsg('answerMsg', '제출했어요! 고쳐서 다시 제출해도 돼요.', 'ok');
    S.filledAnswer = true;
  }
  $('goBoardBtn').hidden = !st.open.board;
  updateCounters();
  if (st.board) renderBoard(st.board);
  if (st.quiz) renderQuiz(st);
}

// ----- 1. 생각 쓰기 -----
function sendThought() {
  var ai = $('aiText').value.trim(), human = $('humanText').value.trim();
  if (!ai || !human) { setMsg('thoughtMsg', '두 칸을 모두 적어 주세요.', 'err'); return; }
  var first = !S.last || !S.last.mine;
  $('thoughtBtn').disabled = true;
  setMsg('thoughtMsg', '보내는 중…');
  call('submitThought', S.me.sid, S.me.name, ai, human)
    .then(function (st) {
      S.filledThought = true;
      setMsg('thoughtMsg', '제출했어요! 고쳐서 다시 제출해도 돼요.', 'ok');
      applyStudent(st);
      if (first) goPage('board');
    })
    .catch(function (e) { setMsg('thoughtMsg', errText(e), 'err'); })
    .then(function () { $('thoughtBtn').disabled = false; });
}

// ----- 2. 친구 생각 -----
function renderBoard(board) {
  var key = JSON.stringify(board);
  if (key !== S.boardKey) {
    S.boardKey = key;
    fillLane('laneAi', board.ai, 'ai');
    fillLane('laneHuman', board.human, 'human');
  }
  if (S.sheetId) {
    var item = findItem(S.sheetId);
    if (item) renderSheetList(item);
  }
}

function fillLane(id, items, side) {
  var box = $(id);
  box.innerHTML = '';
  if (!items.length) { box.appendChild(el('div', 'none', '아직 없어요')); return; }
  items.forEach(function (it) {
    var b = el('div', 'bubble' + (it.mine ? ' mine' : ''));
    b.appendChild(el('div', null, it.text));
    var yes = it.comments.filter(function (c) { return c.kind === 'yes'; }).length;
    var no = it.comments.length - yes;
    var counts = el('div', 'counts');
    if (it.commented) counts.appendChild(el('span', 'chip me', '내 댓글'));
    counts.appendChild(el('span', 'chip yes', '동의 ' + yes));
    counts.appendChild(el('span', 'chip no', '반박 ' + no));
    b.appendChild(counts);
    b.onclick = function () { openSheet(it.id, side); };
    box.appendChild(b);
  });
}

function findItem(id) {
  if (!S.last || !S.last.board) return null;
  var all = S.last.board.ai.concat(S.last.board.human);
  for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
  return null;
}

function openSheet(id, side) {
  var item = findItem(id);
  if (!item) return;
  S.sheetId = id;
  $('sheetTag').className = 'tag ' + side;
  $('sheetTag').textContent = side === 'ai' ? 'AI가 잘하는 일' : '사람이 해야 하는 일';
  $('sheetTarget').textContent = item.text;
  $('cmtText').value = '';
  setMsg('cmtMsg', '');
  renderSheetList(item);
  $('sheetBack').hidden = false;
}

function renderSheetList(item) {
  var list = $('sheetList');
  list.innerHTML = '';
  if (!item.comments.length) { list.appendChild(el('div', 'none', '아직 댓글이 없어요. 첫 댓글을 남겨 보자!')); return; }
  item.comments.forEach(function (c) {
    var row = el('div', 'cmt');
    row.appendChild(el('span', 'chip ' + c.kind, c.kind === 'yes' ? '동의' : '반박'));
    row.appendChild(el('div', null, c.text + (c.mine ? ' (나)' : '')));
    list.appendChild(row);
  });
}

function sendComment(kind) {
  var text = $('cmtText').value.trim();
  if (!text) { setMsg('cmtMsg', '먼저 댓글 내용을 적어 주세요.', 'err'); $('cmtText').focus(); return; }
  $('sendYes').disabled = true; $('sendNo').disabled = true;
  call('addComment', S.me.sid, S.me.name, S.sheetId, kind, text)
    .then(function (st) { $('cmtText').value = ''; setMsg('cmtMsg', '댓글을 남겼어요!', 'ok'); applyStudent(st); })
    .catch(function (e) { setMsg('cmtMsg', errText(e), 'err'); })
    .then(function () { $('sendYes').disabled = false; $('sendNo').disabled = false; });
}

// ----- 3. 정리하기 -----
function sendAnswer() {
  var text = $('answerText').value.trim();
  if (!text) { setMsg('answerMsg', '답을 적어 주세요.', 'err'); return; }
  $('answerBtn').disabled = true;
  setMsg('answerMsg', '보내는 중…');
  call('submitFinalAnswer', S.me.sid, S.me.name, text)
    .then(function (st) { S.filledAnswer = true; setMsg('answerMsg', '제출했어요! 고쳐서 다시 제출해도 돼요.', 'ok'); applyStudent(st); })
    .catch(function (e) { setMsg('answerMsg', errText(e), 'err'); })
    .then(function () { $('answerBtn').disabled = false; });
}

// ----- 4. 스스로 확인하기 -----
function renderQuiz(st) {
  var done = !!st.myQuiz;
  var key = JSON.stringify([st.quiz, st.myQuiz, done ? null : S.quizPicks]);
  if (key === S.quizKey) return;
  S.quizKey = key;

  var box = $('quizBox');
  box.innerHTML = '';
  if (done) {
    var head = el('div', 'card');
    head.appendChild(el('div', 'score', st.myQuiz.score + ' / 3'));
    head.appendChild(el('p', 'msg', st.myQuiz.score === 3 ? '완벽해요! 호르몬 박사 인정!' : '틀린 문제는 해설을 확인해 보자!'));
    box.appendChild(head);
  }
  st.quiz.forEach(function (q, i) {
    var card = el('div', 'card');
    var title = el('div', 'quiz-q');
    title.appendChild(el('span', 'num', String(i + 1)));
    title.appendChild(document.createTextNode(q.q));
    card.appendChild(title);
    var opts = el('div', 'opts');
    q.options.forEach(function (o, j) {
      var cls = 'opt';
      if (done) {
        var r = st.myQuiz.result[i];
        if (j === r.answer) cls += ' right';
        else if (j === r.pick) cls += ' wrong';
      } else if (S.quizPicks[i] === j) cls += ' on';
      var b = el('button', cls, o);
      if (done) b.disabled = true;
      else b.onclick = function () { S.quizPicks[i] = j; renderQuiz(S.last); };
      opts.appendChild(b);
    });
    card.appendChild(opts);
    if (done) card.appendChild(el('div', 'why', st.myQuiz.result[i].why));
    box.appendChild(card);
  });
  $('quizBtn').hidden = done;
}

function sendQuiz() {
  if (S.quizPicks.some(function (p) { return p < 0; })) { setMsg('quizMsg', '세 문제를 모두 골라 주세요.', 'err'); return; }
  $('quizBtn').disabled = true;
  call('submitQuiz', S.me.sid, S.me.name, S.quizPicks)
    .then(function (st) { setMsg('quizMsg', ''); applyStudent(st); window.scrollTo(0, 0); })
    .catch(function (e) { setMsg('quizMsg', errText(e), 'err'); })
    .then(function () { $('quizBtn').disabled = false; });
}

function updateCounters() {
  COUNTERS.forEach(function (c) { $(c[1]).textContent = $(c[0]).value.length + '/' + CFG[c[2]]; });
}

$('enterBtn').onclick = studentEnter;
$('sname').addEventListener('keydown', function (e) { if (e.key === 'Enter') studentEnter(); });
$('thoughtBtn').onclick = sendThought;
$('goBoardBtn').onclick = function () { goPage('board'); };
$('answerBtn').onclick = sendAnswer;
$('quizBtn').onclick = sendQuiz;
$('sendYes').onclick = function () { sendComment('yes'); };
$('sendNo').onclick = function () { sendComment('no'); };
$('sheetClose').onclick = function () { $('sheetBack').hidden = true; S.sheetId = null; };
$('sheetBack').addEventListener('click', function (e) { if (e.target === $('sheetBack')) { $('sheetBack').hidden = true; S.sheetId = null; } });
COUNTERS.forEach(function (c) { $(c[0]).addEventListener('input', updateCounters); });
document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshStudent(); });
