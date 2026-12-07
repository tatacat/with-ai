// ===== 교사 입장(이스터에그) + 시작 =====
// ===== 이스터에그: 제목을 1.5초 꾹 누르면 교사 입장창 =====
(function () {
  var HOLD_MS = 1500, timer = null, title = $('appTitle');
  function openGate() {
    $('gateKey').value = '';
    setMsg('gateMsg', '');
    $('gate').hidden = false;
    setTimeout(function () { $('gateKey').focus(); }, 50);
  }
  function cancel() { if (timer) { clearTimeout(timer); timer = null; } }
  title.addEventListener('pointerdown', function () {
    cancel();
    timer = setTimeout(function () { timer = null; openGate(); }, HOLD_MS);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { title.addEventListener(ev, cancel); });
  title.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  function tryGate() {
    var key = $('gateKey').value.trim();
    if (!key) return;
    setMsg('gateMsg', '확인하는 중…');
    call('teacherState', key)
      .then(function (st) { $('gate').hidden = true; enterTeacher(key, st); })
      .catch(function (e) { setMsg('gateMsg', errText(e), 'err'); });
  }
  $('gateBtn').onclick = tryGate;
  $('gateKey').addEventListener('keydown', function (e) { if (e.key === 'Enter') tryGate(); });
  $('gateCancel').onclick = function () { $('gate').hidden = true; };
})();

// ===== 시작: 서버 설정을 받아온 뒤 화면 켜기 =====
(function () {
  if (!API_URL || API_URL.indexOf('script.google.com') < 0) {
    document.querySelector('.wrap').insertAdjacentHTML('beforeend',
      '<div class="card"><h2>설정 필요</h2><p>config.js 파일에 Apps Script 웹앱 주소를 넣어 주세요.</p></div>');
    return;
  }
  call('getConfig')
    .then(function (cfg) { CFG = cfg; applyConfig(); })
    .catch(function () { /* 설정을 못 받아와도 기본값으로 진행 */ applyConfig(); })
    .then(boot);

  function applyConfig() {
    Array.prototype.forEach.call(document.querySelectorAll('.cfg-question'), function (e) { e.textContent = CFG.question; });
    Array.prototype.forEach.call(document.querySelectorAll('[data-len]'), function (e) { e.maxLength = CFG[e.getAttribute('data-len')]; });
    if (typeof updateCounters === 'function') updateCounters();
  }

  function boot() {
    var savedKey = sstore.get('mt_key');
    if (savedKey) {
      call('teacherState', savedKey)
        .then(function (st) { enterTeacher(savedKey, st); })
        .catch(function () { startStudent(); });
    } else {
      startStudent();
    }
  }
})();
