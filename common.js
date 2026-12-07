// ===== 공통 도구 =====
var CFG = { question: '', maxLen: 80, commentLen: 60, answerLen: 120 };
// ===== 공통 도구 =====
function $(id) { return document.getElementById(id); }
/** Apps Script 서버 호출: call('함수이름', 인자1, 인자2, …) */
function call(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  return fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // text/plain이어야 브라우저가 막지 않음
    body: JSON.stringify({ fn: fn, args: args })
  })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d.ok) throw new Error(d.error || '서버 오류');
      return d.result;
    });
}
function errText(e) { return (e && e.message ? e.message : String(e)).replace(/^Error:\s*/, ''); }
function setMsg(id, text, kind) {
  var el = $(id);
  el.textContent = text || '';
  el.className = 'msg' + (kind ? ' ' + kind : '');
}
function el(tag, cls, text) {
  var e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
var store = {
  get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
};
var sstore = {
  get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
};
var PAGE_NAMES = { write: '생각 쓰기', board: '친구 생각', answer: '정리하기', quiz: '스스로 확인하기' };
var PAGE_ORDER = ['write', 'board', 'answer', 'quiz'];
  
