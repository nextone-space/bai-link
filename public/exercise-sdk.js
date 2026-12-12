/* exercise-sdk.js — SDK nhúng vào bài HTML. Thu đáp án, nhận kết quả từ app qua postMessage. */
(function () {
  if (window.Exercise) return;
  var SRC = "exercise-sdk";
  var mode = "work", answers = {}, questions = [], restoreCbs = [], resultCbs = [], lastRestore = null, lastResult = null;
  var embedded = window.parent && window.parent !== window;
  function post(msg) { msg.source = SRC; try { window.parent.postMessage(msg, "*"); } catch (e) {} }

  function qEls() { return Array.prototype.slice.call(document.querySelectorAll("[data-question]")); }
  function controls(qid, type) {
    var sel = type === "fill" ? '[name^="' + qid + '."]' : '[name="' + qid + '"]';
    return Array.prototype.slice.call(document.querySelectorAll(sel));
  }
  function read(qid, type) {
    var cs = controls(qid, type);
    if (type === "single") { var r = cs.filter(function (c) { return c.checked; })[0]; return r ? r.value : undefined; }
    if (type === "multi") return cs.filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    if (type === "fill") { var o = {}; cs.forEach(function (c) { o[c.name.slice(qid.length + 1)] = c.value; }); return o; }
    return cs[0] ? cs[0].value : undefined;
  }
  function write(qid, type, v) {
    var cs = controls(qid, type);
    if (type === "single") cs.forEach(function (c) { c.checked = c.value === v; });
    else if (type === "multi") cs.forEach(function (c) { c.checked = Array.isArray(v) && v.indexOf(c.value) >= 0; });
    else if (type === "fill") cs.forEach(function (c) { c.value = (v && v[c.name.slice(qid.length + 1)]) || ""; });
    else if (cs[0]) cs[0].value = v == null ? "" : v;
  }
  function typeOf(qid) { var q = questions.filter(function (x) { return x.id === qid; })[0]; return q && q.type; }

  function scan() {
    questions = qEls().map(function (el) { return { id: el.getAttribute("data-question"), type: el.getAttribute("data-type") || "text" }; });
  }
  function onInput(e) {
    var t = e.target; if (!t || !t.name || mode === "review") return;
    var base = t.name.split(".")[0];
    var q = questions.filter(function (x) { return x.id === base; })[0];
    if (!q || q.type === "custom") return;
    var v = read(q.id, q.type); answers[q.id] = v;
    post({ type: "change", questionId: q.id, value: v });
  }
  function lock() {
    mode = "review";
    Array.prototype.slice.call(document.querySelectorAll("input,textarea,select,button")).forEach(function (c) { c.disabled = true; });
    document.documentElement.classList.add("ex-locked");
  }
  function showResult(list) {
    lastResult = list;
    list.forEach(function (r) {
      var el = document.querySelector('[data-question="' + r.id + '"]'); if (!el) return;
      el.classList.remove("ex-correct", "ex-wrong", "ex-partial");
      if (r.status === "correct") el.classList.add("ex-correct");
      else if (r.status === "wrong" || r.status === "blank") el.classList.add("ex-wrong");
      else if (r.status === "partial") el.classList.add("ex-partial");
      var old = el.querySelector(".ex-explain"); if (old) old.remove();
      if (r.explain) { var d = document.createElement("div"); d.className = "ex-explain"; d.innerHTML = r.explain; el.appendChild(d); }
    });
    resultCbs.forEach(function (cb) { cb(list); });
  }
  window.addEventListener("message", function (e) {
    var m = e.data; if (!m || m.source !== "exercise-app") return;
    if (m.type === "restore") {
      answers = m.answers || {}; lastRestore = answers;
      questions.forEach(function (q) { if (q.type !== "custom" && answers[q.id] !== undefined) write(q.id, q.type, answers[q.id]); });
      restoreCbs.forEach(function (cb) { cb(answers); });
    } else if (m.type === "result") showResult(m.result || []);
    else if (m.type === "lock") lock();
  });

  window.Exercise = {
    setAnswer: function (qid, value) { answers[qid] = value; post({ type: "change", questionId: qid, value: value }); },
    getAnswers: function () { return answers; },
    onRestore: function (cb) { restoreCbs.push(cb); if (lastRestore) cb(lastRestore); },
    onResult: function (cb) { resultCbs.push(cb); if (lastResult) cb(lastResult); },
    get mode() { return mode; }
  };

  function start() {
    scan();
    document.addEventListener("input", onInput); document.addEventListener("change", onInput);
    post({ type: "ready", questions: questions });
    if (window.ResizeObserver) new ResizeObserver(function () { post({ type: "resize", height: document.documentElement.scrollHeight }); }).observe(document.documentElement);
    post({ type: "resize", height: document.documentElement.scrollHeight });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
