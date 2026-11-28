/* View 3: Instructor 120-Minute Command Dashboard
 * Aligned with K-GAB Confirmed 120-Min Standard Schedule (2~9주 9구간 = 120분, 1분 원석 낭독, 당일 소재 보태기)
 * + localStorage Auto-Save & Input Overwrite Protection + Appendix E-3 21-Point Rubric
 */
window.KGAB = window.KGAB || {};

window.KGAB.dashboardView = (function () {
  var DASH_STORAGE_KEY = "kgab_dashboard_state_v2";

  /* Confirmed 2~9주 120분 표준 시간표 (5+15+10+22+10+12+12+28+6 = 120분) */
  var PHASES = [
    { id: 0, label: "① 입실", group: "도입 20분", segClass: "seg-explain", startSec: 0, durationSec: 5 * 60, tip: "입실·한마디, 3불 원칙 삼각 명패·포스트잇 배치 및 AI 비학습 전수 점검 확인" },
    { id: 1, label: "② 점화", group: "도입 20분", segClass: "seg-explain", startSec: 5 * 60, durationSec: 15 * 60, tip: "주제 점화(비유 3분 + 오감·길잡이 질문 읽기 7분 + 구술 안내 5분)" },
    { id: 2, label: "③ 휴식", group: "휴식 10분", segClass: "seg-wrap", startSec: 20 * 60, durationSec: 10 * 60, tip: "10분 휴식 및 수강생 스마트폰 마이크·프롬프트 사전 저장 점검" },
    { id: 3, label: "④ 핑퐁구술", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 30 * 60, durationSec: 22 * 60, tip: "2인 1조 시간차 핑퐁 구술(전반 10 + 정돈 2 + 후반 10 = 22분, 음향 간섭 최소화)" },
    { id: 4, label: "⑤ AI초안", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 52 * 60, durationSec: 10 * 60, tip: "사전 저장 프롬프트로 지능형 서기 초안 생성(8분 + 전환 2분, 사실 왜곡 금지)" },
    { id: 5, label: "⑥ 빨간펜", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 62 * 60, durationSec: 12 * 60, tip: "문단 Red Pen 및 직접 인라인 편집(10분 + 전환 2분, 저자 소유권 확정)" },
    { id: 6, label: "⑦ 원석낭독", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 74 * 60, durationSec: 12 * 60, tip: "소그룹(4~5명) 1분 원석 낭독(소개 10초→육성 40초→이유 10초) + 포스트잇 내 키워드 메모" },
    { id: 7, label: "⑧ 소재보태기", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 86 * 60, durationSec: 28 * 60, tip: "당일 소재 보태기(핵심 10분 + 전환 2분 + 탄력 16분). 지연 시 탄력 구간부터 단축, 추가분 빨간 펜 적용" },
    { id: 8, label: "⑨ 마무리", group: "마무리 6분", segClass: "seg-wrap", startSec: 114 * 60, durationSec: 6 * 60, tip: "완성 원고 확인, 감정 안정화 및 다음 주 주제 예고 (마무리 6분은 절대 줄이지 않음)" }
  ];

  var TOTAL_SEC = 120 * 60;

  var state = {
    hydrated: false,
    elapsedSec: 0,
    running: false,
    speed: 1,
    timerHandle: null,
    pingPongTurn: "A",
    rawStoneSec: 60, // 1분 원석 낭독 (10초 소개 + 40초 낭독 + 10초 이유)
    rawStoneRunning: false,
    rawStoneHandle: null,
    selectedWeek: 1,
    checklist: {
      "chk-zdr": true,
      "chk-3bul": true,
      "chk-consent": false,
      "chk-pingpong": false
    },
    candidateName: "김철수 (1기 3급 응시)",
    evaluatorName: "정승일 박사 (관찰 평가자)",
    evalNotes: "",
    notesUserEdited: false,
    scores: {
      r1: 2,
      r2: 2,
      r3: 2,
      r4: 2,
      r5: 2,
      r6: 2,
      r7: 2
    },
    lastSavedAt: null
  };

  var mountedContainer = null;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function persistDashboardState() {
    var now = Date.now();
    state.lastSavedAt = now;
    try {
      if (typeof window === "undefined" || !window.localStorage) return now;
      window.localStorage.setItem(DASH_STORAGE_KEY, JSON.stringify({
        selectedWeek: state.selectedWeek,
        checklist: state.checklist,
        candidateName: state.candidateName,
        evaluatorName: state.evaluatorName,
        evalNotes: state.evalNotes,
        notesUserEdited: state.notesUserEdited,
        scores: state.scores,
        lastSavedAt: now
      }));
    } catch (e) {}
    return now;
  }

  function hydrateOnce() {
    if (state.hydrated) return;
    state.hydrated = true;
    try {
      if (typeof window === "undefined" || !window.localStorage) return;
      var raw = window.localStorage.getItem(DASH_STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        if (saved.selectedWeek) state.selectedWeek = saved.selectedWeek;
        if (saved.checklist) state.checklist = saved.checklist;
        if (saved.candidateName !== undefined) state.candidateName = saved.candidateName;
        if (saved.evaluatorName !== undefined) state.evaluatorName = saved.evaluatorName;
        if (saved.evalNotes !== undefined) state.evalNotes = saved.evalNotes;
        if (saved.notesUserEdited !== undefined) state.notesUserEdited = Boolean(saved.notesUserEdited);
        if (saved.scores) state.scores = saved.scores;
        if (saved.lastSavedAt) state.lastSavedAt = saved.lastSavedAt;
      }
    } catch (e) {}
  }

  function formatSaveBadge(ts) {
    if (!ts) return "✓ 자동 저장 대기";
    var diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 60) return "✓ 저장됨 (방금 전)";
    var d = new Date(ts);
    return "✓ 저장됨 (" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") + ")";
  }

  function formatMMSS(sec) {
    var s = Math.max(0, Math.floor(sec));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  }

  function getRawStonePhaseHint(sec) {
    if (sec > 50) return "① 장면 소개 한 줄 (10초)";
    if (sec > 10) return "② 육성 낭독 구간 (40초)";
    if (sec > 0) return "③ 고른 이유 한 줄 (10초)";
    return "✓ 1분 원석 낭독 완료!";
  }

  function getActivePhase() {
    for (var i = PHASES.length - 1; i >= 0; i--) {
      if (state.elapsedSec >= PHASES[i].startSec) return PHASES[i];
    }
    return PHASES[0];
  }

  function updateTimerDOMOnly() {
    if (!mountedContainer) return;
    var rem = Math.max(0, TOTAL_SEC - state.elapsedSec);
    var phase = getActivePhase();
    var phaseRem = Math.max(0, (phase.startSec + phase.durationSec) - state.elapsedSec);

    var clockEl = document.getElementById("dash-main-clock");
    var phaseLabelEl = document.getElementById("dash-phase-label");
    var phaseTipEl = document.getElementById("dash-phase-tip");
    if (clockEl) clockEl.textContent = formatMMSS(rem);
    if (phaseLabelEl) {
      phaseLabelEl.textContent =
        phase.group + " · " + phase.label + " (현재 구간 잔여 " + formatMMSS(phaseRem) + ")";
    }
    if (phaseTipEl) phaseTipEl.textContent = "💡 " + phase.tip;

    mountedContainer.querySelectorAll(".timeline-seg").forEach(function (seg) {
      var idx = parseInt(seg.getAttribute("data-phase-idx"), 10);
      var p = PHASES[idx];
      seg.classList.toggle("active", p.id === phase.id);
      seg.classList.toggle("done", state.elapsedSec >= p.startSec + p.durationSec);
    });
  }

  function startMainTimer() {
    if (state.running) return;
    state.running = true;
    state.timerHandle = setInterval(function () {
      state.elapsedSec = Math.min(TOTAL_SEC, state.elapsedSec + state.speed);
      updateTimerDOMOnly();
      if (state.elapsedSec >= TOTAL_SEC) {
        pauseMainTimer();
        window.KGAB.app.toast("🔔 120분 표준 수업이 완료되었습니다! 마무리 인사와 차주 예고를 진행해 주세요.", "emerald");
        if (mountedContainer) render(mountedContainer);
      }
    }, 1000);
  }

  function pauseMainTimer() {
    state.running = false;
    if (state.timerHandle) {
      clearInterval(state.timerHandle);
      state.timerHandle = null;
    }
  }

  function toggleRawStoneTimer() {
    if (state.rawStoneRunning) {
      clearInterval(state.rawStoneHandle);
      state.rawStoneHandle = null;
      state.rawStoneRunning = false;
      if (mountedContainer) render(mountedContainer);
      return;
    }
    if (state.rawStoneSec <= 0) state.rawStoneSec = 60;
    state.rawStoneRunning = true;
    if (mountedContainer) render(mountedContainer);
    state.rawStoneHandle = setInterval(function () {
      state.rawStoneSec -= 1;
      var rsEl = document.getElementById("raw-stone-clock");
      var rsHint = document.getElementById("raw-stone-hint");
      if (rsEl) rsEl.textContent = state.rawStoneSec + "초";
      if (rsHint) rsHint.textContent = getRawStonePhaseHint(state.rawStoneSec);
      if (state.rawStoneSec <= 0) {
        clearInterval(state.rawStoneHandle);
        state.rawStoneHandle = null;
        state.rawStoneRunning = false;
        window.KGAB.app.toast("👏 1분 원석(Raw Stone) 낭독 완료! 3불 원칙에 따라 공감 한마디와 박수로 화답해 주세요.", "emerald");
        if (mountedContainer) render(mountedContainer);
      }
    }, 1000);
  }

  function getTotalScore() {
    return Object.keys(state.scores).reduce(function (acc, k) {
      return acc + (state.scores[k] || 0);
    }, 0);
  }

  function updateDashSaveBadgeDom() {
    var el = document.getElementById("dash-save-badge");
    if (el) el.textContent = formatSaveBadge(state.lastSavedAt);
  }

  function render(container) {
    hydrateOnce();
    mountedContainer = container;
    var phase = getActivePhase();
    var rem = Math.max(0, TOTAL_SEC - state.elapsedSec);
    var phaseRem = Math.max(0, (phase.startSec + phase.durationSec) - state.elapsedSec);
    var weekObj = window.KGAB.curriculumData.find(function (w) { return w.week === state.selectedWeek; }) || window.KGAB.curriculumData[0];
    var checklistItems = window.KGAB.platformData.preClassChecklist;
    var checkedCount = checklistItems.filter(function (c) { return state.checklist[c.id]; }).length;
    var rubricItems = window.KGAB.platformData.rubricE3;
    var totalScore = getTotalScore();
    var isPass = totalScore >= 15;

    container.innerHTML =
      '<div class="studio-hero">' +
      '  <div class="container">' +
      '    <span class="badge badge-gold" style="margin-bottom:8px;">INSTRUCTOR COMMAND CENTER · 120분 표준 시간표 & APPENDIX E-3</span>' +
      '    <h1>⏱️ 강사 120분 관제 대시보드 & 모의수업 관찰표</h1>' +
      '    <p>2~9주차 120분 표준 시간표(1분 원석 낭독 · 당일 소재 보태기 · 탄력 구간 포함), 1~10주차 지뢰밭 주의사항 카드, 부록 E-3 7대 영역 21점 척도 관찰표를 통합 제공합니다.</p>' +
      '  </div>' +
      '</div>' +

      '<div class="container" style="padding-bottom:56px;">' +

      /* TOP GRID: 120-min Timer + Pre-class Checklist */
      '  <div class="dash-grid-top">' +
      '    <section class="timer-card">' +
      '      <div class="timer-top-row">' +
      '        <div>' +
      '          <span class="badge badge-gold">120분 표준 시간표 (2~9주 9구간 · 전환·탄력 구간 포함)</span>' +
      '          <div class="timer-clock" id="dash-main-clock">' + formatMMSS(rem) + '</div>' +
      '          <div class="timer-phase-label" id="dash-phase-label">' + phase.group + ' · ' + phase.label + ' (현재 구간 잔여 ' + formatMMSS(phaseRem) + ')</div>' +
      '        </div>' +
      '        <div style="text-align:right;">' +
      '          <div style="font-size:0.78rem; color:rgba(255,255,255,0.72);">시연용 구간 점프: 아래 타임라인 클릭</div>' +
      '          <div style="font-size:0.84rem; color:#9FE2C6; font-weight:700; margin-top:4px;">지연 시 탄력 16분부터 조정 · 마무리 6분 엄수</div>' +
      '        </div>' +
      '      </div>' +

      '      <div class="timeline-segments">' +
      PHASES.map(function (p, idx) {
        var cls = "timeline-seg " + p.segClass;
        if (p.id === phase.id) cls += " active";
        else if (state.elapsedSec >= p.startSec + p.durationSec) cls += " done";
        return '<button type="button" class="' + cls + '" data-phase-idx="' + idx + '" title="클릭하여 ' + p.label + ' 구간으로 즉시 이동">' + p.label + '<br>' + (p.durationSec / 60) + '분</button>';
      }).join("") +
      '      </div>' +
      '      <div id="dash-phase-tip" style="font-size:0.86rem; color:rgba(255,255,255,0.88); background:rgba(255,255,255,0.08); padding:10px 14px; border-radius:10px;">💡 ' + escapeHtml(phase.tip) + '</div>' +

      '      <div class="timer-controls">' +
      '        <button type="button" class="btn ' + (state.running ? "btn-redpen" : "btn-gold") + '" id="dash-toggle-timer">' + (state.running ? "⏸️ 일시정지" : "▶️ 120분 타이머 시작") + '</button>' +
      '        <button type="button" class="btn btn-ghost" style="color:#FFFFFF; border-color:rgba(255,255,255,0.3);" id="dash-reset-timer">↺ 초기화</button>' +
      '        <div class="speed-group" aria-label="타이머 배속">' +
      [1, 10, 60].map(function (sp) {
        return '<button type="button" class="speed-btn ' + (state.speed === sp ? "active" : "") + '" data-speed="' + sp + '">' + sp + 'x' + (sp === 60 ? " 시연" : "") + '</button>';
      }).join("") +
      '        </div>' +
      '      </div>' +

      '      <div class="mini-tools-grid">' +
      '        <div class="mini-tool-box">' +
      '          <strong>🔄 2인 1조 시간차 핑퐁 구술 (22분 · 음향 간섭 최소화)</strong>' +
      '          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
      '            <span style="font-size:0.9rem; font-weight:700; color:#FFFFFF;">현재: <span style="color:#6EE7B7;">' + (state.pingPongTurn === "A" ? "A조 구술(10분) / B조 경청" : "B조 구술(10분) / A조 경청") + '</span></span>' +
      '            <button type="button" class="btn btn-sm btn-emerald" id="swap-pingpong-btn">교대 전환</button>' +
      '          </div>' +
      '        </div>' +
      '        <div class="mini-tool-box">' +
      '          <strong>🎙️ 1분 원석(Raw Stone) 낭독 스톱워치</strong>' +
      '          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
      '            <div>' +
      '              <span id="raw-stone-clock" style="font-size:1.35rem; font-weight:800; color:#F7E4BA;">' + state.rawStoneSec + '초</span>' +
      '              <span id="raw-stone-hint" style="display:block; font-size:0.74rem; color:#9FE2C6;">' + escapeHtml(getRawStonePhaseHint(state.rawStoneSec)) + '</span>' +
      '            </div>' +
      '            <div style="display:flex; gap:6px;">' +
      '              <button type="button" class="btn btn-sm ' + (state.rawStoneRunning ? "btn-redpen" : "btn-gold") + '" id="raw-stone-toggle">' + (state.rawStoneRunning ? "정지" : "1분 시작") + '</button>' +
      '              <button type="button" class="btn btn-sm btn-ghost" style="color:#fff; border-color:rgba(255,255,255,0.28);" id="raw-stone-reset">리셋</button>' +
      '            </div>' +
      '          </div>' +
      '        </div>' +
      '      </div>' +
      '    </section>' +

      /* Right: Appendix E-1 4-Step Pre-Class Checklist + 3-Bul Nameplate */
      '    <section class="card" style="display:flex; flex-direction:column; justify-content:space-between; gap:14px;">' +
      '      <div>' +
      '        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
      '          <span class="badge badge-emerald">부록 E-1 · 수업 준비 4단계 점검표</span>' +
      '          <strong style="font-size:0.86rem; color:var(--emerald-700);">' + checkedCount + ' / ' + checklistItems.length + ' 완료</strong>' +
      '        </div>' +
      '        <h3 style="margin-top:10px; font-size:1.1rem;">현장 개강 전 필수 윤리·안전 체크</h3>' +
      '        <div style="display:flex; flex-direction:column; gap:10px; margin-top:12px;">' +
      checklistItems.map(function (item) {
        var checked = Boolean(state.checklist[item.id]);
        return (
          '<label style="display:flex; align-items:flex-start; gap:10px; padding:10px 12px; border-radius:10px; border:1px solid ' + (checked ? "var(--emerald-200)" : "var(--border-subtle)") + '; background:' + (checked ? "var(--emerald-100)" : "var(--bg-paper)") + '; cursor:pointer; font-size:0.86rem;">' +
          '  <input type="checkbox" class="dash-chk" data-chk-id="' + item.id + '" ' + (checked ? "checked" : "") + ' style="width:18px; height:18px; margin-top:2px; accent-color:var(--emerald-600); flex-shrink:0;">' +
          '  <span style="color:var(--ink-900); font-weight:' + (checked ? "700" : "500") + ';">' + escapeHtml(item.text) + '</span>' +
          '</label>'
        );
      }).join("") +
      '        </div>' +
      '      </div>' +
      '      <button type="button" class="btn btn-primary" style="width:100%;" id="open-3bul-btn">🪧 교실용 ‘3불 원칙 삼각 명패’ 전체화면 송출</button>' +
      '    </section>' +
      '  </div>' +

      /* MIDDLE SECTION: 1~10 Week Questions & Minefield Warning Cards */
      '  <section class="card" style="margin-top:24px;">' +
      '    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px;">' +
      '      <div>' +
      '        <span class="badge badge-navy">제1권 제2부 10주 교안 · 2권 제1~10주 연계 핵심 요약</span>' +
      '        <h2 style="font-size:1.25rem; margin-top:6px;">주차별 핵심 오감 질문 · 발화 스크립트 · 지뢰밭 주의사항 카드</h2>' +
      '      </div>' +
      '      <span class="badge badge-gold">' + escapeHtml(weekObj.block) + ' · ' + escapeHtml(weekObj.outputSpec) + '</span>' +
      '    </div>' +
      '    <div class="week-tabs">' +
      window.KGAB.curriculumData.map(function (w) {
        return '<button type="button" class="week-tab ' + (w.week === state.selectedWeek ? "active" : "") + '" data-dash-week="' + w.week + '">' + w.week + '주차</button>';
      }).join("") +
      '    </div>' +
      '    <div class="week-cards-grid">' +
      '      <div style="background:var(--bg-paper); border:1px solid var(--border-subtle); border-radius:14px; padding:20px;">' +
      '        <h3 style="font-family:var(--font-serif); font-size:1.2rem;">' + weekObj.week + '주차 (제' + (weekObj.week + 4) + '장 · 2권 제' + weekObj.week + '주). ' + escapeHtml(weekObj.title) + '</h3>' +
      '        <p style="font-size:0.88rem; color:var(--ink-500); margin:4px 0 12px;">🎯 <strong>차시 목표:</strong> ' + escapeHtml(weekObj.goal) + '</p>' +
      '        <strong style="font-size:0.88rem; color:var(--navy-800); display:block; margin-bottom:6px;">📌 오감 자극 질문 3선 (15분 주제 점화)</strong>' +
      '        <ol style="margin:0; padding-left:20px; font-size:0.9rem; color:var(--ink-900);">' +
      weekObj.questions.map(function (q) { return '<li style="margin-bottom:6px;">' + escapeHtml(q) + '</li>'; }).join("") +
      '        </ol>' +
      '        <div class="script-callout">' +
      '          <strong style="font-family:var(--font-sans); font-style:normal; font-size:0.76rem; display:block; color:var(--navy-700); margin-bottom:4px;">🗣️ 강사 실전 발화 스크립트</strong>' +
      escapeHtml(weekObj.script) +
      '        </div>' +
      '      </div>' +
      '      <div style="display:flex; flex-direction:column; gap:14px;">' +
      '        <div class="minefield-box">' +
      '          <h4>🚨 지뢰밭 피하기 (심리적 안전감 필수 주의사항)</h4>' +
      '          <p style="font-size:0.92rem; color:var(--ink-900); font-weight:600; margin:8px 0 0;">' + escapeHtml(weekObj.minefield) + '</p>' +
      '        </div>' +
      '        <div style="background:var(--emerald-100); border:1px solid var(--emerald-200); border-radius:14px; padding:18px;">' +
      '          <strong style="color:var(--emerald-700); font-size:0.9rem; display:block; margin-bottom:6px;">🛡️ 현장 3불 원칙 & 당일 소재 보태기 수칙</strong>' +
      '          <ul style="margin:0; padding-left:18px; font-size:0.85rem; color:var(--ink-700);">' +
      '            <li><strong>불비판(不批)·불충고(不訓)·불누설(不洩)</strong>: 평가·훈수 금지 및 교실 밖 발설 엄금</li>' +
      '            <li><strong>1분 원석 낭독</strong>: 장면 소개 10초 → 육성 낭독 40초 → 고른 이유 10초</li>' +
      '            <li><strong>당일 소재 보태기</strong>: 포스트잇에는 내 삶에서 떠오른 키워드만 메모(타인 이름·사연 금지), 추가 단락도 빨간 펜 확인</li>' +
      '          </ul>' +
      '        </div>' +
      '      </div>' +
      '    </div>' +
      '  </section>' +

      /* BOTTOM SECTION: Appendix E-3 7-Domain 21-Point Rubric */
      '  <section class="card" style="margin-top:24px;" id="rubric-section">' +
      '    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:18px;">' +
      '      <div>' +
      '        <span class="badge badge-gold">부록 E-3 · K-GAB 인생회고인증원(설립 추진 중) 표준 관찰표</span>' +
      '        <h2 style="font-size:1.28rem; margin-top:6px;">7대 영역 21점 척도 모의수업 관찰표 (자격 심사 루브릭)</h2>' +
      '        <p style="font-size:0.88rem; color:var(--ink-500); margin:0;">수료·관찰 기준: 총 21점 만점 중 <strong>15점 이상 충족</strong> (모든 입력 자동 저장)</p>' +
      '      </div>' +
      '      <div class="no-print" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
      '        <span class="save-status-badge" id="dash-save-badge">' + escapeHtml(formatSaveBadge(state.lastSavedAt)) + '</span>' +
      '        <button type="button" class="btn btn-outline btn-sm" id="rubric-demo-pass">✨ 충족 예시(18점) 적용</button>' +
      '        <button type="button" class="btn btn-ghost btn-sm" id="rubric-reset-btn">초기화(14점)</button>' +
      '        <button type="button" class="btn btn-primary btn-sm" onclick="window.print()">🖨️ 관찰표 인쇄 / PDF</button>' +
      '      </div>' +
      '    </div>' +

      '    <div class="form-grid" style="margin-bottom:18px;">' +
      '      <div class="form-group"><label for="eval-candidate">발표자(응시자) 성명 / 기수</label><input id="eval-candidate" class="form-control" value="' + escapeHtml(state.candidateName) + '"></div>' +
      '      <div class="form-group"><label for="eval-judge">관찰자(심사위원) 성명 / 소속</label><input id="eval-judge" class="form-control" value="' + escapeHtml(state.evaluatorName) + '"></div>' +
      '    </div>' +

      '    <div class="rubric-layout">' +
      '      <div style="overflow-x:auto;">' +
      '        <table class="rubric-table">' +
      '          <thead><tr><th>평가 영역 (부록 E-3)</th><th>세부 관찰 기준</th><th style="width:150px; text-align:center;">척도 (1~3점)</th></tr></thead>' +
      '          <tbody>' +
      rubricItems.map(function (r) {
        var sc = state.scores[r.id];
        return (
          '<tr>' +
          '  <td><strong style="color:var(--navy-900);">' + escapeHtml(r.domain) + '</strong></td>' +
          '  <td style="font-size:0.84rem; color:var(--ink-500);">' + escapeHtml(r.criteria) + '</td>' +
          '  <td style="text-align:center;">' +
          '    <div class="score-btn-group">' +
          [1, 2, 3].map(function (val) {
            return '<button type="button" class="score-btn ' + (sc === val ? "active" : "") + '" data-rubric-id="' + r.id + '" data-score="' + val + '" title="' + (val === 1 ? "미흡" : val === 2 ? "보통" : "우수") + '">' + val + '</button>';
          }).join("") +
          '    </div>' +
          '  </td>' +
          '</tr>'
        );
      }).join("") +
      '          </tbody>' +
      '        </table>' +
      '      </div>' +

      '      <div>' +
      '        <div class="verdict-box ' + (isPass ? "pass" : "fail") + '">' +
      '          <div style="font-size:0.82rem; font-weight:800; letter-spacing:0.04em;">K-GAB 7대 영역 자동 집계</div>' +
      '          <div class="verdict-score">' + totalScore + ' <span style="font-size:1.15rem; font-weight:600;">/ 21점</span></div>' +
      '          <div style="font-weight:800; font-size:0.98rem; margin-top:6px;">' + (isPass ? "✅ 기준 충족 — 3급 퍼실리테이터 모의수업 통과" : "⚠️ 보완 필요 — 15점 미만 (연습 후 재관찰 권고)") + '</div>' +
      '          <div style="font-size:0.78rem; margin-top:4px; opacity:0.85;">기준: 7대 영역 합계 15점 이상</div>' +
      '        </div>' +

      '        <div style="background:var(--bg-paper); border:1px solid var(--border-subtle); border-radius:14px; padding:16px; margin-bottom:14px;">' +
      '          <strong style="font-size:0.86rem; color:var(--navy-900); display:block; margin-bottom:10px;">📊 7대 영역 역량 프로파일</strong>' +
      rubricItems.map(function (r) {
        var sc = state.scores[r.id];
        var pct = Math.round((sc / 3) * 100);
        return (
          '<div class="rubric-bar-row">' +
          '  <span style="color:var(--ink-700); font-weight:600;">' + escapeHtml(r.short) + '</span>' +
          '  <div class="rubric-bar-track"><div class="rubric-bar-fill" style="width:' + pct + '%; background:' + (sc === 3 ? "var(--emerald-600)" : sc === 2 ? "var(--navy-700)" : "var(--redpen-600)") + ';"></div></div>' +
          '  <strong style="text-align:right;">' + sc + '/3</strong>' +
          '</div>'
        );
      }).join("") +
      '        </div>' +

      '        <div class="form-group">' +
      '          <label for="eval-notes">관찰자 종합 의견</label>' +
      '          <textarea id="eval-notes" class="form-control" rows="3" placeholder="모의수업 강점 및 현장 보완 코칭 의견을 입력하세요.">' + escapeHtml(state.evalNotes) + '</textarea>' +
      '        </div>' +
      '        <button type="button" class="btn btn-emerald no-print" style="width:100%; margin-top:10px;" id="save-rubric-btn">💾 관찰 심사 결과 저장</button>' +
      '      </div>' +
      '    </div>' +
      '  </section>' +
      '</div>';

    bindEvents(container);
  }

  function confirmRubricOverwrite(actionTitle, message, onConfirm) {
    var html =
      '<div class="confirm-overwrite-box">' +
      '  <strong style="color:var(--redpen-700); font-size:1rem; display:block; margin-bottom:6px;">⚠️ ' + escapeHtml(message) + '</strong>' +
      '  <p style="margin:0; font-size:0.88rem; color:var(--ink-700);">직접 작성한 종합 의견이 교체됩니다. 계속 진행하시겠습니까?</p>' +
      '</div>' +
      '<div style="display:flex; justify-content:flex-end; gap:10px;">' +
      '  <button type="button" class="btn btn-primary" id="rubric-ov-cancel">↩ 취소 (내 의견 유지)</button>' +
      '  <button type="button" class="btn btn-redpen" id="rubric-ov-confirm">✓ 계속 진행</button>' +
      '</div>';
    window.KGAB.app.openModal(actionTitle, html, false);
    var c = document.getElementById("rubric-ov-cancel");
    var ok = document.getElementById("rubric-ov-confirm");
    if (c) c.addEventListener("click", window.KGAB.app.closeModal);
    if (ok) {
      ok.addEventListener("click", function () {
        window.KGAB.app.closeModal();
        onConfirm();
      });
    }
  }

  function bindEvents(container) {
    var toggleBtn = document.getElementById("dash-toggle-timer");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        if (state.running) pauseMainTimer();
        else startMainTimer();
        render(container);
      });
    }

    var resetBtn = document.getElementById("dash-reset-timer");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        pauseMainTimer();
        state.elapsedSec = 0;
        render(container);
      });
    }

    container.querySelectorAll(".speed-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.speed = parseInt(btn.getAttribute("data-speed"), 10);
        render(container);
        window.KGAB.app.toast("타이머 배속을 " + state.speed + "x로 변경했습니다.", "emerald");
      });
    });

    container.querySelectorAll(".timeline-seg").forEach(function (seg) {
      seg.addEventListener("click", function () {
        var idx = parseInt(seg.getAttribute("data-phase-idx"), 10);
        state.elapsedSec = PHASES[idx].startSec;
        render(container);
      });
    });

    var swapBtn = document.getElementById("swap-pingpong-btn");
    if (swapBtn) {
      swapBtn.addEventListener("click", function () {
        state.pingPongTurn = state.pingPongTurn === "A" ? "B" : "A";
        render(container);
        window.KGAB.app.toast("🔄 핑퐁 구술 교대: 이제 " + (state.pingPongTurn === "A" ? "A조 구술(10분) / B조 경청" : "B조 구술(10분) / A조 경청") + " 차례입니다.", "emerald");
      });
    }

    var rsToggle = document.getElementById("raw-stone-toggle");
    if (rsToggle) rsToggle.addEventListener("click", toggleRawStoneTimer);

    var rsReset = document.getElementById("raw-stone-reset");
    if (rsReset) {
      rsReset.addEventListener("click", function () {
        if (state.rawStoneHandle) {
          clearInterval(state.rawStoneHandle);
          state.rawStoneHandle = null;
        }
        state.rawStoneRunning = false;
        state.rawStoneSec = 60;
        render(container);
      });
    }

    container.querySelectorAll(".dash-chk").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var id = chk.getAttribute("data-chk-id");
        state.checklist[id] = chk.checked;
        persistDashboardState();
        render(container);
      });
    });

    var bulBtn = document.getElementById("open-3bul-btn");
    if (bulBtn) {
      bulBtn.addEventListener("click", function () {
        var html =
          '<div class="three-bul-modal" style="padding:26px; border-radius:18px;">' +
          '  <span class="badge badge-gold">K-GAB 교실 심리적 안전감 표준 삼각 명패</span>' +
          '  <h2 class="serif" style="color:#FFFFFF; font-size:1.85rem; margin-top:14px;">우리 교실의 약속 — 3불(三不) 원칙</h2>' +
          '  <div class="three-bul-cards">' +
          '    <div class="three-bul-card"><h3>不批 · 불비판</h3><p style="font-size:0.9rem; color:rgba(255,255,255,0.85); margin:8px 0 0;">서로의 삶의 선택과 글쓰기를<br>판단하거나 평가하지 않습니다.</p></div>' +
          '    <div class="three-bul-card"><h3>不訓 · 불충고</h3><p style="font-size:0.9rem; color:rgba(255,255,255,0.85); margin:8px 0 0;">섣부른 가르침이나 위로 대신<br>따뜻한 경청과 박수로 화답합니다.</p></div>' +
          '    <div class="three-bul-card"><h3>不洩 · 불누설</h3><p style="font-size:0.9rem; color:rgba(255,255,255,0.85); margin:8px 0 0;">이 방에서 나눈 소중한 이야기는<br>교실 문밖으로 옮기지 않습니다.</p></div>' +
          '  </div>' +
          '  <div style="font-size:0.88rem; color:#F7E4BA;">K-GAB 한국형 지시적 자서전 · 곁에서 함께 걷는 안전한 자리</div>' +
          '</div>';
        window.KGAB.app.openModal("🪧 교실 송출용 3불 원칙 삼각 명패", html, true);
      });
    }

    container.querySelectorAll(".week-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        state.selectedWeek = parseInt(tab.getAttribute("data-dash-week"), 10);
        persistDashboardState();
        render(container);
      });
    });

    container.querySelectorAll(".score-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var rId = btn.getAttribute("data-rubric-id");
        var sc = parseInt(btn.getAttribute("data-score"), 10);
        state.scores[rId] = sc;
        persistDashboardState();
        render(container);
      });
    });

    var demoPassBtn = document.getElementById("rubric-demo-pass");
    if (demoPassBtn) {
      demoPassBtn.addEventListener("click", function () {
        function applyDemo() {
          state.scores = { r1: 3, r2: 3, r3: 2, r4: 2, r5: 3, r6: 3, r7: 2 };
          state.evalNotes = "120분 표준 시간표(탄력 구간 조절)와 AI 비학습 전수 점검이 안정적이며, 1분 원석 낭독과 당일 소재 보태기 퍼실리테이션의 공감 태도가 우수함.";
          state.notesUserEdited = false;
          persistDashboardState();
          render(container);
          window.KGAB.app.toast("충족 예시(18/21점)가 적용·저장되었습니다.", "emerald");
        }
        if (state.notesUserEdited && state.evalNotes.trim()) {
          confirmRubricOverwrite("⚠️ 충족 예시 적용 확인", "직접 입력한 관찰자 종합 의견이 있습니다.", applyDemo);
        } else {
          applyDemo();
        }
      });
    }

    var resetRubric = document.getElementById("rubric-reset-btn");
    if (resetRubric) {
      resetRubric.addEventListener("click", function () {
        function doReset() {
          state.scores = { r1: 2, r2: 2, r3: 2, r4: 2, r5: 2, r6: 2, r7: 2 };
          state.evalNotes = "";
          state.notesUserEdited = false;
          persistDashboardState();
          render(container);
          window.KGAB.app.toast("관찰표를 기본값(14점)으로 초기화했습니다.", "emerald");
        }
        if (state.notesUserEdited && state.evalNotes.trim()) {
          confirmRubricOverwrite("⚠️ 관찰표 초기화 확인", "직접 입력한 관찰자 종합 의견이 있습니다.", doReset);
        } else {
          doReset();
        }
      });
    }

    var candInp = document.getElementById("eval-candidate");
    if (candInp) {
      candInp.addEventListener("input", function () {
        state.candidateName = candInp.value;
        persistDashboardState();
        updateDashSaveBadgeDom();
      });
    }

    var judgeInp = document.getElementById("eval-judge");
    if (judgeInp) {
      judgeInp.addEventListener("input", function () {
        state.evaluatorName = judgeInp.value;
        persistDashboardState();
        updateDashSaveBadgeDom();
      });
    }

    var notesInp = document.getElementById("eval-notes");
    if (notesInp) {
      notesInp.addEventListener("input", function () {
        state.evalNotes = notesInp.value;
        state.notesUserEdited = notesInp.value.trim().length > 0;
        persistDashboardState();
        updateDashSaveBadgeDom();
      });
    }

    var saveBtn = document.getElementById("save-rubric-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var total = getTotalScore();
        var record = {
          candidate: state.candidateName,
          evaluator: state.evaluatorName,
          totalScore: total,
          passed: total >= 15,
          scores: state.scores,
          notes: state.evalNotes,
          savedAt: new Date().toLocaleString("ko-KR")
        };
        try {
          window.localStorage.setItem("kgab_last_rubric_eval", JSON.stringify(record));
        } catch (e) {}
        persistDashboardState();
        updateDashSaveBadgeDom();
        window.KGAB.app.toast("💾 관찰 심사 결과 저장 완료 (" + record.candidate + ": " + total + "/21점 · " + (record.passed ? "기준 충족" : "보완 필요") + ")", record.passed ? "emerald" : "red");
      });
    }
  }

  return {
    render: render
  };
})();
