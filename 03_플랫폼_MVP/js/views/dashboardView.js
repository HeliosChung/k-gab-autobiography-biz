/* View 3: Instructor 120-Minute Command Dashboard (#dashboard)
 * Aligned with Series 02 (이론·부록 E-3 수료 평가표) & Series 03 (1·2~9·10주차 120분 표준 시간표 · 현장 요약 카드 ①~④)
 * + localStorage Auto-Save & Input Overwrite Protection + Reflective Observation & 21-Point Completion Evaluation
 */
window.KGAB = window.KGAB || {};

window.KGAB.dashboardView = (function () {
  var DASH_STORAGE_KEY = "kgab_dashboard_state_v2";
  var RECORDS_STORAGE_KEY = "kgab_rubric_records_v1";
  var TOTAL_SEC = 120 * 60;

  function getScheduleModeForWeek(weekNum) {
    var w = Number(weekNum) || 1;
    if (w === 1) return "week1";
    if (w === 10) return "week10";
    return "week2to9";
  }

  function getScheduleObj(modeKey) {
    var schedules = (window.KGAB.platformData && window.KGAB.platformData.dashboardSchedules) || {};
    return schedules[modeKey] || schedules.week2to9 || {
      key: "week2to9",
      tabLabel: "2~9주차 · 정규 회고·집필",
      badgeText: "시리즈 03 · 2~9주차 120분 표준 시간표",
      flexNote: "지연 시 탄력 16분부터 조정 · 마무리 6분 절대 엄수",
      defaultWeek: 2,
      phases: [
        { id: 0, label: "① 입실", group: "도입 20분", segClass: "seg-explain", startSec: 0, durationSec: 5 * 60, tip: "입실·3불 원칙 삼각 명패 배치 및 AI 비학습 전수 점검" }
      ]
    };
  }

  var state = {
    hydrated: false,
    scheduleMode: "week2to9", // "week1" | "week2to9" | "week10"
    elapsedSec: 0,
    running: false,
    speed: 1,
    timerHandle: null,
    pingPongTurn: "A",
    rawStoneSec: 60, // 1분 원석 낭독 (10초 소개 + 40초 낭독 + 10초 이유)
    rawStoneRunning: false,
    rawStoneHandle: null,
    selectedWeek: 2,
    activeSummaryCard: "card-1",
    showAllSummaryCards: false,
    checklist: {
      "chk-zdr": true,
      "chk-3bul": true,
      "chk-consent": false,
      "chk-pingpong": false
    },
    candidateName: "김철수 (강사 양성과정 수료 대상)",
    evaluatorName: "정승일 박사 (관찰 강사)",
    reflectionStrength: "",
    reflectionCoaching: "",
    reflectionSelf: "",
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
    savedRecords: [],
    lastSavedAt: null,
    collapsedSections: {
      timerSection: false,
      checklistSection: false,
      fieldSummary: false,
      weekScript: false,
      rubricSection: false
    }
  };

  var mountedContainer = null;

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sanitizeLegacyCandidateName(name) {
    var s = String(name || "");
    if (!s || /[1-3]\uAE09|\uC751\uC2DC/.test(s)) {
      return "김철수 (강사 양성과정 수료 대상)";
    }
    return s;
  }

  function readSavedRecords() {
    try {
      if (typeof window === "undefined" || !window.localStorage) return [];
      var raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeSavedRecords(list) {
    try {
      if (typeof window === "undefined" || !window.localStorage) return;
      window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(list || []));
    } catch (e) {}
  }

  function persistDashboardState() {
    var now = Date.now();
    state.lastSavedAt = now;
    try {
      if (typeof window === "undefined" || !window.localStorage) return now;
      window.localStorage.setItem(DASH_STORAGE_KEY, JSON.stringify({
        scheduleMode: state.scheduleMode,
        selectedWeek: state.selectedWeek,
        activeSummaryCard: state.activeSummaryCard,
        showAllSummaryCards: state.showAllSummaryCards,
        checklist: state.checklist,
        candidateName: state.candidateName,
        evaluatorName: state.evaluatorName,
        reflectionStrength: state.reflectionStrength,
        reflectionCoaching: state.reflectionCoaching,
        reflectionSelf: state.reflectionSelf,
        evalNotes: state.evalNotes,
        notesUserEdited: state.notesUserEdited,
        scores: state.scores,
        collapsedSections: state.collapsedSections,
        lastSavedAt: now
      }));
    } catch (e) {}
    return now;
  }

  function hydrateOnce() {
    if (state.hydrated) return;
    state.hydrated = true;
    state.savedRecords = readSavedRecords();
    try {
      if (typeof window === "undefined" || !window.localStorage) return;
      var raw = window.localStorage.getItem(DASH_STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (saved && typeof saved === "object") {
        if (saved.selectedWeek) state.selectedWeek = saved.selectedWeek;
        if (saved.scheduleMode && ["week1", "week2to9", "week10"].indexOf(saved.scheduleMode) !== -1) {
          state.scheduleMode = saved.scheduleMode;
        } else {
          state.scheduleMode = getScheduleModeForWeek(state.selectedWeek);
        }
        if (saved.activeSummaryCard) state.activeSummaryCard = saved.activeSummaryCard;
        if (saved.showAllSummaryCards !== undefined) state.showAllSummaryCards = Boolean(saved.showAllSummaryCards);
        if (saved.checklist) state.checklist = saved.checklist;
        if (saved.candidateName !== undefined) state.candidateName = sanitizeLegacyCandidateName(saved.candidateName);
        if (saved.evaluatorName !== undefined) state.evaluatorName = saved.evaluatorName;
        if (saved.reflectionStrength !== undefined) state.reflectionStrength = saved.reflectionStrength;
        if (saved.reflectionCoaching !== undefined) state.reflectionCoaching = saved.reflectionCoaching;
        if (saved.reflectionSelf !== undefined) state.reflectionSelf = saved.reflectionSelf;
        if (saved.evalNotes !== undefined) state.evalNotes = saved.evalNotes;
        if (saved.notesUserEdited !== undefined) state.notesUserEdited = Boolean(saved.notesUserEdited);
        if (saved.scores) state.scores = saved.scores;
        if (saved.collapsedSections && typeof saved.collapsedSections === "object") {
          Object.keys(state.collapsedSections).forEach(function (k) {
            if (saved.collapsedSections[k] !== undefined) {
              state.collapsedSections[k] = Boolean(saved.collapsedSections[k]);
            }
          });
        }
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

  function getActivePhases() {
    var sched = getScheduleObj(state.scheduleMode);
    return Array.isArray(sched.phases) && sched.phases.length > 0 ? sched.phases : [];
  }

  function getActivePhase() {
    var phases = getActivePhases();
    for (var i = phases.length - 1; i >= 0; i--) {
      if (state.elapsedSec >= phases[i].startSec) return phases[i];
    }
    return phases[0];
  }

  function updateTimerDOMOnly() {
    if (!mountedContainer) return;
    var phases = getActivePhases();
    var phase = getActivePhase();
    if (!phase) return;
    var rem = Math.max(0, TOTAL_SEC - state.elapsedSec);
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
      var p = phases[idx];
      if (!p) return;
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

  function hasCustomReflectionNotes() {
    return Boolean(
      state.notesUserEdited && (
        String(state.evalNotes || "").trim() ||
        String(state.reflectionStrength || "").trim() ||
        String(state.reflectionCoaching || "").trim() ||
        String(state.reflectionSelf || "").trim()
      )
    );
  }

  function updateDashSaveBadgeDom() {
    var el = document.getElementById("dash-save-badge");
    if (el) el.textContent = formatSaveBadge(state.lastSavedAt);
  }

  function renderFieldSummaryCardsHtml() {
    var cards = (window.KGAB.platformData && window.KGAB.platformData.fieldSummaryCards) || [];
    if (cards.length === 0) return "";
    var activeCard = cards.find(function (c) { return c.id === state.activeSummaryCard; }) || cards[0];

    function renderSingleCardBody(card) {
      return (
        '<article class="fsc-detail-card ' + escapeHtml(card.accentClass || "") + '">' +
        '  <div class="fsc-detail-head">' +
        '    <div>' +
        '      <span class="badge badge-navy">' + escapeHtml(card.badge) + '</span>' +
        '      <h3 class="fsc-detail-title">' + escapeHtml(card.title) + '</h3>' +
        '    </div>' +
        '    <span class="fsc-num-mark" aria-hidden="true">' + escapeHtml(card.num) + '</span>' +
        '  </div>' +
        '  <blockquote class="fsc-quote">' + escapeHtml(card.coreQuote) + '</blockquote>' +
        '  <ul class="fsc-points-list">' +
             (card.points || []).map(function (pt) {
               return "<li>" + escapeHtml(pt) + "</li>";
             }).join("") +
        '  </ul>' +
        '  <div class="fsc-quick-tip">⚡ <strong>현장 즉응 팁:</strong> ' + escapeHtml(card.quickAction) + '</div>' +
        '</article>'
      );
    }

    var isFolded = Boolean(state.collapsedSections.fieldSummary);
    return (
      '<section class="card" style="margin-top:24px;" id="field-summary-cards-section" aria-label="시리즈 03 현장 요약 카드 ①~④">' +
      '  <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:' + (isFolded ? "0" : "14px") + ';">' +
      '    <div>' +
      '      <span class="badge badge-gold">시리즈 03 『누구나 쉽게 쓰는 AI 자서전 수업 — 강사용 10주 교안』</span>' +
      '      <h2 style="font-size:1.25rem; margin-top:6px;">🃏 현장 요약 카드 ①~④ 인터랙티브 뷰</h2>' +
      '      <p style="font-size:0.86rem; color:var(--ink-500); margin:0;">수업 현장에서 스마트폰·태블릿으로 즉시 펼쳐 핵심 운영 원칙과 즉응 대본을 확인하세요.</p>' +
      '    </div>' +
      '    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
      (!isFolded
        ? '      <button type="button" class="btn btn-outline btn-sm" id="toggle-all-fsc-btn">' +
          (state.showAllSummaryCards ? "🗂️ 선택 카드 집중 보기" : "📋 4장 전체 한눈에 보기") +
          '      </button>'
        : '') +
      '      <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-dash-fold="fieldSummary">' + (isFolded ? "▼ 카드 펼치기" : "▲ 접어 두기") + '</button>' +
      '    </div>' +
      '  </div>' +

      (!isFolded
        ? (!state.showAllSummaryCards
          ? '<div class="fsc-tab-grid" role="tablist" aria-label="현장 요약 카드 1~4번 선택">' +
            cards.map(function (c) {
              var isAct = c.id === activeCard.id;
              return (
                '<button type="button" role="tab" aria-selected="' + (isAct ? "true" : "false") + '" class="fsc-tab-btn ' + escapeHtml(c.accentClass || "") + (isAct ? " active" : "") + '" data-fsc-id="' + escapeHtml(c.id) + '">' +
                '  <span class="fsc-tab-num">카드 ' + escapeHtml(c.num) + '</span>' +
                '  <strong>' + escapeHtml(c.shortTitle) + '</strong>' +
                '</button>'
              );
            }).join("") +
            '</div>' +
            renderSingleCardBody(activeCard)
          : '<div class="fsc-all-grid">' +
            cards.map(function (c) { return renderSingleCardBody(c); }).join("") +
            '</div>')
        : '<div style="margin-top:8px; font-size:0.84rem; color:var(--ink-600);">현장 요약 카드 ①~④가 접혀 있습니다. 필요할 때 [▼ 카드 펼치기]를 누르세요.</div>') +
      '</section>'
    );
  }

  function render(container) {
    hydrateOnce();
    mountedContainer = container;

    var schedules = (window.KGAB.platformData && window.KGAB.platformData.dashboardSchedules) || {};
    var schedKeys = ["week1", "week2to9", "week10"];
    var activeSchedule = getScheduleObj(state.scheduleMode);
    var phases = activeSchedule.phases || [];
    var phase = getActivePhase();
    var rem = Math.max(0, TOTAL_SEC - state.elapsedSec);
    var phaseRem = phase ? Math.max(0, (phase.startSec + phase.durationSec) - state.elapsedSec) : 0;

    var weekObj = window.KGAB.curriculumData.find(function (w) { return w.week === state.selectedWeek; }) || window.KGAB.curriculumData[0];
    var series01Meta = (window.KGAB.platformData && window.KGAB.platformData.series01PageMap && window.KGAB.platformData.series01PageMap[weekObj.week]) || { chapter: "제" + weekObj.week + "주", pages: "시리즈 01 수록", worksheet: "활동지" };
    var checklistItems = window.KGAB.platformData.preClassChecklist || [];
    var checkedCount = checklistItems.filter(function (c) { return state.checklist[c.id]; }).length;
    var rubricItems = window.KGAB.platformData.rubricE3 || [];
    var totalScore = getTotalScore();
    var isPass = totalScore >= 15;

    container.innerHTML =
      '<div class="studio-hero">' +
      '  <div class="container">' +
      '    <span class="badge badge-gold" style="margin-bottom:8px;">시리즈 02 · 시리즈 03 연동 · INSTRUCTOR COMMAND DASHBOARD</span>' +
      '    <h1>⏱️ 강사 120분 대시보드 · 현장 요약 카드 & 부록 E-3 수료 평가표</h1>' +
      '    <p>1·2~9·10주차 120분 표준 시간표 전환, 시리즈 03 현장 요약 카드 ①~④, 주차별 강의 대본·지뢰밭 주의사항 카드, 시리즈 02 부록 E-3 성찰형 관찰표 및 7대 영역 21점 수료 평가표를 통합 제공합니다.</p>' +
      '  </div>' +
      '</div>' +

      '<div class="container" style="padding-bottom:56px;">' +

      '  <div class="workspace-fold-toolbar" style="margin-top:18px;" role="toolbar" aria-label="강사 대시보드 섹션 일괄 접기 및 펼치기">' +
      '    <span style="font-size:0.82rem; font-weight:700; color:var(--navy-800);">🪟 강사 화면 정리: 수업 단계에 필요한 패널만 넓게 펼쳐 보실 수 있습니다.</span>' +
      '    <div style="display:flex; gap:6px; flex-wrap:wrap;">' +
      '      <button type="button" class="btn btn-outline btn-sm" id="dash-expand-all-btn">📂 전체 펼치기</button>' +
      '      <button type="button" class="btn btn-primary btn-sm" id="dash-focus-mode-btn">⏱️ 타이머·요약 카드 집중 보기</button>' +
      '    </div>' +
      '  </div>' +

      /* TOP GRID: 120-min Multi-Mode Timer + Pre-class Checklist */
      '  <div class="dash-grid-top">' +
      '    <section class="timer-card">' +
      '      <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">' +
      '        <span style="font-size:0.82rem; font-weight:800; color:#F7E4BA;">⏱️ 120분 표준 시간표 & 타이머</span>' +
      '        <button type="button" class="btn btn-ghost btn-sm section-fold-btn" style="color:#FFFFFF; border-color:rgba(255,255,255,0.32);" data-dash-fold="timerSection">' + (state.collapsedSections.timerSection ? "▼ 타이머 펼치기" : "▲ 접어 두기") + '</button>' +
      '      </div>' +
      (!state.collapsedSections.timerSection
        ? '      <div class="schedule-mode-tabs" role="tablist" aria-label="120분 표준 시간표 모드 선택">' +
                 schedKeys.map(function (k) {
                   var sc = schedules[k];
                   if (!sc) return "";
                   var isAct = state.scheduleMode === k;
                   return (
                     '<button type="button" role="tab" aria-selected="' + (isAct ? "true" : "false") + '" class="schedule-mode-btn ' + (isAct ? "active" : "") + '" data-schedule-mode="' + k + '">' +
                     escapeHtml(sc.tabLabel) +
                     '</button>'
                   );
                 }).join("") +
          '      </div>' +

          '      <div class="timer-top-row">' +
          '        <div>' +
          '          <span class="badge badge-gold">' + escapeHtml(activeSchedule.badgeText) + '</span>' +
          '          <div class="timer-clock" id="dash-main-clock">' + formatMMSS(rem) + '</div>' +
          '          <div class="timer-phase-label" id="dash-phase-label">' + (phase ? (phase.group + ' · ' + phase.label + ' (현재 구간 잔여 ' + formatMMSS(phaseRem) + ')') : '') + '</div>' +
          '        </div>' +
          '        <div style="text-align:right;">' +
          '          <div style="font-size:0.78rem; color:rgba(255,255,255,0.74);">시연용 구간 점프: 아래 타임라인 클릭</div>' +
          '          <div style="font-size:0.84rem; color:#9FE2C6; font-weight:700; margin-top:4px;">' + escapeHtml(activeSchedule.flexNote) + '</div>' +
          '        </div>' +
          '      </div>' +

          '      <div class="timeline-segments">' +
                 phases.map(function (p, idx) {
                   var cls = "timeline-seg " + p.segClass;
                   if (phase && p.id === phase.id) cls += " active";
                   else if (state.elapsedSec >= p.startSec + p.durationSec) cls += " done";
                   return '<button type="button" class="' + cls + '" data-phase-idx="' + idx + '" title="클릭하여 ' + escapeHtml(p.label) + ' 구간으로 즉시 이동">' + escapeHtml(p.label) + '<br>' + (p.durationSec / 60) + '분</button>';
                 }).join("") +
          '      </div>' +
          '      <div id="dash-phase-tip" style="font-size:0.86rem; color:rgba(255,255,255,0.88); background:rgba(255,255,255,0.08); padding:10px 14px; border-radius:10px;">💡 ' + escapeHtml(phase ? phase.tip : "") + '</div>' +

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
          '          <strong>🔄 2인 1조 시간차 핑퐁 구술 (음향 간섭 최소화)</strong>' +
          '          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
          '            <span style="font-size:0.9rem; font-weight:700; color:#FFFFFF;">현재: <span style="color:#6EE7B7;">' + (state.pingPongTurn === "A" ? "A조 구술(10분) / B조 경청" : "B조 구술(10분) / A조 경청") + '</span></span>' +
          '            <button type="button" class="btn btn-sm btn-emerald" id="swap-pingpong-btn">교대 전환</button>' +
          '          </div>' +
          '        </div>' +
          '        <div class="mini-tool-box">' +
          '          <strong>🎙️ 1분 원석(Raw Stone) 낭독 스톱워치</strong>' +
          '          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
          '            <div>' +
          '              <span id="raw-stone-clock" style="font-size:1.35rem; font-weight:800; color:#F7E4BA;">' + state.rawStoneSec + '초</span>' +
          '              <span id="raw-stone-hint" style="display:block; font-size:0.74rem; color:#9FE2C6;">' + escapeHtml(getRawStonePhaseHint(state.rawStoneSec)) + '</span>' +
          '            </div>' +
          '            <div style="display:flex; gap:6px; flex-wrap:wrap;">' +
          '              <button type="button" class="btn btn-sm ' + (state.rawStoneRunning ? "btn-redpen" : "btn-gold") + '" id="raw-stone-toggle">' + (state.rawStoneRunning ? "정지" : "1분 시작") + '</button>' +
          '              <button type="button" class="btn btn-sm btn-ghost" style="color:#fff; border-color:rgba(255,255,255,0.28);" id="raw-stone-reset">리셋</button>' +
          '            </div>' +
          '          </div>' +
          '        </div>' +
          '      </div>'
        : '<div style="font-size:0.86rem; color:rgba(255,255,255,0.86);">' + escapeHtml(activeSchedule.tabLabel) + ' · 잔여 <strong style="color:#F7E4BA;">' + formatMMSS(rem) + '</strong> (' + (phase ? escapeHtml(phase.label) : '') + ')</div>') +
      '    </section>' +

      /* Right: Series 02 Appendix E-1 4-Step Pre-Class Checklist + 3-Bul Nameplate */
      '    <section class="card" style="display:flex; flex-direction:column; justify-content:space-between; gap:14px;">' +
      '      <div>' +
      '        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '          <span class="badge badge-emerald">시리즈 02 부록 E-1 · 수업 준비 점검표</span>' +
      '          <div style="display:flex; align-items:center; gap:6px;">' +
      '            <strong style="font-size:0.86rem; color:var(--emerald-700);">' + checkedCount + ' / ' + checklistItems.length + '</strong>' +
      '            <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-dash-fold="checklistSection">' + (state.collapsedSections.checklistSection ? "▼ 펼치기" : "▲ 접기") + '</button>' +
      '          </div>' +
      '        </div>' +
      '        <h3 style="margin-top:10px; font-size:1.1rem;">현장 개강 전 필수 윤리·안전 체크</h3>' +
      (!state.collapsedSections.checklistSection
        ? '        <div style="display:flex; flex-direction:column; gap:10px; margin-top:12px;">' +
                 checklistItems.map(function (item) {
                   var checked = Boolean(state.checklist[item.id]);
                   return (
                     '<label style="display:flex; align-items:flex-start; gap:10px; padding:10px 12px; border-radius:10px; border:1px solid ' + (checked ? "var(--emerald-200)" : "var(--border-subtle)") + '; background:' + (checked ? "var(--emerald-100)" : "var(--bg-paper)") + '; cursor:pointer; font-size:0.86rem;">' +
                     '  <input type="checkbox" class="dash-chk" data-chk-id="' + item.id + '" ' + (checked ? "checked" : "") + ' style="width:18px; height:18px; margin-top:2px; accent-color:var(--emerald-600); flex-shrink:0;">' +
                     '  <span style="color:var(--ink-900); font-weight:' + (checked ? "700" : "500") + ';">' + escapeHtml(item.text) + '</span>' +
                     '</label>'
                   );
                 }).join("") +
          '        </div>'
        : '<p style="margin:6px 0 0; font-size:0.84rem; color:var(--ink-600);">' + checkedCount + '/' + checklistItems.length + '개 점검 완료 · [▼ 펼치기]로 항목 확인</p>') +
      '      </div>' +
      '      <button type="button" class="btn btn-primary" style="width:100%;" id="open-3bul-btn">🪧 교실용 ‘3불 원칙 삼각 명패’ 전체화면 송출</button>' +
      '    </section>' +
      '  </div>' +

      /* SECTION 2: Series 03 Field Summary Cards ①~④ Interactive View */
      renderFieldSummaryCardsHtml() +

      /* SECTION 3: 1~10 Week Teaching Script & Minefield Warning Cards (Series 03 · Series 01 Sync) */
      '  <section class="card" style="margin-top:24px;" id="week-script-section">' +
      '    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; margin-bottom:' + (state.collapsedSections.weekScript ? "0" : "14px") + ';">' +
      '      <div>' +
      '        <span class="badge badge-navy">시리즈 03 『강사용 10주 교안』 · 시리즈 01 『수강생용 교재』 연계</span>' +
      '        <h2 style="font-size:1.25rem; margin-top:6px;">주차별 핵심 길잡이 질문 · 강의 대본 · 지뢰밭 주의사항 카드</h2>' +
      '      </div>' +
      '      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '        <span class="badge badge-gold">' + escapeHtml(weekObj.block) + ' · 시리즈 01 ' + escapeHtml(series01Meta.pages) + '</span>' +
      '        <button type="button" class="btn btn-outline btn-sm" id="dash-open-studio-week-btn">✍️ ' + weekObj.week + '주차 저자 집필실 열기 →</button>' +
      '        <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-dash-fold="weekScript">' + (state.collapsedSections.weekScript ? "▼ 교안 카드 펼치기" : "▲ 접어 두기") + '</button>' +
      '      </div>' +
      '    </div>' +
      (!state.collapsedSections.weekScript
        ? '    <div class="week-tabs">' +
               window.KGAB.curriculumData.map(function (w) {
                 return '<button type="button" class="week-tab ' + (w.week === state.selectedWeek ? "active" : "") + '" data-dash-week="' + w.week + '">' + w.week + '주차</button>';
               }).join("") +
          '    </div>' +
          '    <div class="week-cards-grid">' +
          '      <div style="background:var(--bg-paper); border:1px solid var(--border-subtle); border-radius:14px; padding:20px;">' +
          '        <h3 style="font-family:var(--font-serif); font-size:1.2rem;">' + weekObj.week + '주차 (시리즈 03 교안 ' + weekObj.week + '주차 · 시리즈 01 ' + escapeHtml(series01Meta.chapter) + '). ' + escapeHtml(weekObj.title) + '</h3>' +
          '        <p style="font-size:0.88rem; color:var(--ink-500); margin:4px 0 12px;">🎯 <strong>차시 목표:</strong> ' + escapeHtml(weekObj.goal) + ' <span style="color:var(--navy-700); font-weight:700;">(' + escapeHtml(series01Meta.worksheet) + ')</span></p>' +
          '        <strong style="font-size:0.88rem; color:var(--navy-800); display:block; margin-bottom:6px;">📌 핵심 길잡이 질문 5선 (주제 점화 및 구술 마중물 · 심화·오감 5종 연동)</strong>' +
          '        <ol style="margin:0; padding-left:20px; font-size:0.9rem; color:var(--ink-900);">' +
                   weekObj.questions.map(function (q) { return '<li style="margin-bottom:6px;">' + escapeHtml(q) + '</li>'; }).join("") +
          '        </ol>' +
          '        <div class="script-callout">' +
          '          <strong style="font-family:var(--font-sans); font-style:normal; font-size:0.76rem; display:block; color:var(--navy-700); margin-bottom:4px;">🗣️ 강사 실전 발화 대본 (시리즈 03 기준)</strong>' +
                     escapeHtml(weekObj.script) +
          '        </div>' +
          '      </div>' +
          '      <div style="display:flex; flex-direction:column; gap:14px;">' +
          '        <div class="minefield-box">' +
          '          <h4>🚨 지뢰밭 피하기 (심리적 안전감 필수 주의사항)</h4>' +
          '          <p style="font-size:0.92rem; color:var(--ink-900); font-weight:600; margin:8px 0 0;">' + escapeHtml(weekObj.minefield) + '</p>' +
          '        </div>' +
          '        <div style="background:var(--emerald-100); border:1px solid var(--emerald-200); border-radius:14px; padding:18px;">' +
          '          <strong style="color:var(--emerald-700); font-size:0.9rem; display:block; margin-bottom:6px;">🛡️ 현장 3불 원칙 · 빨간 펜 3단어 수술 · 당일 소재 보태기 수칙</strong>' +
          '          <ul style="margin:0; padding-left:18px; font-size:0.85rem; color:var(--ink-700);">' +
          '            <li><strong>불비판(不批)·불충고(不訓)·불누설(不洩)</strong>: 평가·훈수 금지 및 교실 밖 발설 엄금</li>' +
          '            <li><strong>빨간 펜 3단어 수술</strong>: AI 초고에서 상투적 미화·기계적 번역투·허구의 수식을 걷어내고 화자 입말 복원</li>' +
          '            <li><strong>1분 원석 낭독</strong>: 장면 소개 10초 → 육성 낭독 40초 → 고른 이유 10초</li>' +
          '            <li><strong>당일 소재 보태기</strong>: 포스트잇에는 내 삶에서 떠오른 키워드만 메모(타인 이름·사연 금지)</li>' +
          '          </ul>' +
          '        </div>' +
          '        <div class="dash-db-demo-box" id="dash-4d-db-preview">' +
          '          <span class="badge badge-navy">강사·기관 시연용 · 4D DE-IDENTIFIED DB PREVIEW</span>' +
          '          <h4 style="margin:8px 0 4px; font-size:1rem; color:var(--navy-900);">🏛️ ' + weekObj.week + '주차 인류 생애사 비식별 DB 구조화 미리보기</h4>' +
          '          <p style="font-size:0.8rem; color:var(--ink-500); margin:0 0 8px;">부록 B-2 선택 동의 및 가명화 통과 시 공공·학술 아카이브로 적재되는 4차원 질적 데이터 구조입니다.</p>' +
          '          <div class="db-tag-grid">' +
          '            <div class="db-tag-row"><strong>① 활동 (Activity)</strong>' + escapeHtml(weekObj.dbTags.activity) + '</div>' +
          '            <div class="db-tag-row"><strong>② 사고 (Cognition)</strong>' + escapeHtml(weekObj.dbTags.cognition) + '</div>' +
          '            <div class="db-tag-row"><strong>③ 행동 (Behavior)</strong>' + escapeHtml(weekObj.dbTags.behavior) + '</div>' +
          '            <div class="db-tag-row"><strong>④ 심리 · 정서 (Psychology)</strong>' + escapeHtml(weekObj.dbTags.psychology) + '</div>' +
          '          </div>' +
          '        </div>' +
          '      </div>' +
          '    </div>'
        : '<div style="margin-top:8px; font-size:0.84rem; color:var(--ink-600);">현재 선택: <strong>' + weekObj.week + '주차 「' + escapeHtml(weekObj.title) + '」</strong> · [▼ 교안 카드 펼치기]를 눌러 질문·대본·지뢰밭 카드를 확인하세요.</div>') +
      '  </section>' +

      /* SECTION 4: Series 02 Appendix E-3 Reflective Observation & 7-Domain 21-Point Completion Evaluation */
      '  <section class="card" style="margin-top:24px;" id="rubric-section">' +
      '    <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:' + (state.collapsedSections.rubricSection ? "0" : "18px") + ';">' +
      '      <div>' +
      '        <span class="badge badge-gold">시리즈 02 부록 E-3 · 성찰형 관찰표 & 7대 영역 21점 수료 평가표</span>' +
      '        <h2 style="font-size:1.28rem; margin-top:6px;">부록 E-3 성찰형 관찰 기록 및 7대 영역 21점 수료 평가표</h2>' +
      '        <p style="font-size:0.88rem; color:var(--ink-500); margin:0;">수료 기준: 7대 영역(각 3점 만점) 총 21점 중 <strong>15점 이상 충족</strong> (모든 입력 자동 저장)</p>' +
      '      </div>' +
      '      <div class="no-print" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
      '        <span class="save-status-badge" id="dash-save-badge">' + escapeHtml(formatSaveBadge(state.lastSavedAt)) + '</span>' +
      (!state.collapsedSections.rubricSection
        ? '        <button type="button" class="btn btn-outline btn-sm" id="rubric-demo-pass">✨ 충족 예시(18점) 적용</button>' +
          '        <button type="button" class="btn btn-ghost btn-sm" id="rubric-reset-btn">초기화(14점)</button>' +
          '        <button type="button" class="btn btn-primary btn-sm" onclick="window.print()">🖨️ 평가표 인쇄 / PDF</button>'
        : '') +
      '        <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-dash-fold="rubricSection">' + (state.collapsedSections.rubricSection ? "▼ 관찰·평가표 펼치기" : "▲ 접어 두기") + '</button>' +
      '      </div>' +
      '    </div>' +

      (!state.collapsedSections.rubricSection
        ? '    <div class="form-grid" style="margin-bottom:18px;">' +
          '      <div class="form-group"><label for="eval-candidate">수료 대상자(발표 강사) 성명 / 기수</label><input id="eval-candidate" class="form-control" value="' + escapeHtml(state.candidateName) + '"></div>' +
          '      <div class="form-group"><label for="eval-judge">관찰 강사(평가자) 성명 / 소속</label><input id="eval-judge" class="form-control" value="' + escapeHtml(state.evaluatorName) + '"></div>' +
          '    </div>' +

          /* Reflective Observation 3-Box Record (성찰형 관찰 기록) */
          '    <div class="reflection-obs-grid">' +
          '      <div class="reflection-obs-box">' +
          '        <label for="refl-strength">✨ ① 성찰형 관찰 · 빛난 장면 및 강점</label>' +
          '        <textarea id="refl-strength" class="form-control" rows="2" placeholder="예: 3불 원칙 안내가 따뜻했고, 1분 원석 낭독 후 침묵을 지켜 주며 안전한 분위기를 이끎">' + escapeHtml(state.reflectionStrength) + '</textarea>' +
          '      </div>' +
          '      <div class="reflection-obs-box">' +
          '        <label for="refl-coaching">🧭 ② 성찰형 관찰 · 현장 보완 및 코칭 포인트</label>' +
          '        <textarea id="refl-coaching" class="form-control" rows="2" placeholder="예: 핑퐁 구술 전환 2분 안내를 1분 전 미리 예고하면 기기 조작 여유가 더 생김">' + escapeHtml(state.reflectionCoaching) + '</textarea>' +
          '      </div>' +
          '      <div class="reflection-obs-box">' +
          '        <label for="refl-self">🪞 ③ 발표 강사 자기 성찰 메모</label>' +
          '        <textarea id="refl-self" class="form-control" rows="2" placeholder="예: 다음 모의수업에서는 빨간 펜 3단어 수술 예시를 큰 글씨로 먼저 보여 주고 시작할 것">' + escapeHtml(state.reflectionSelf) + '</textarea>' +
          '      </div>' +
          '    </div>' +

          '    <div class="rubric-layout">' +
          '      <div style="overflow-x:auto;">' +
          '        <table class="rubric-table">' +
          '          <thead><tr><th>수료 평가 영역 (시리즈 02 부록 E-3)</th><th>세부 관찰 기준</th><th style="width:150px; text-align:center;">척도 (1~3점)</th></tr></thead>' +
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
                                  return '<button type="button" class="score-btn ' + (sc === val ? "active" : "") + '" data-rubric-id="' + r.id + '" data-score="' + val + '" title="' + (val === 1 ? "보완 필요" : val === 2 ? "충족" : "우수") + '">' + val + '</button>';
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
          '          <div style="font-size:0.82rem; font-weight:800; letter-spacing:0.04em;">시리즈 02 부록 E-3 · 7대 영역 자동 집계</div>' +
          '          <div class="verdict-score">' + totalScore + ' <span style="font-size:1.15rem; font-weight:600;">/ 21점</span></div>' +
          '          <div style="font-weight:800; font-size:0.98rem; margin-top:6px;">' + (isPass ? "✅ 수료 기준 충족 — 강사 양성과정 모의수업 통과" : "⚠️ 보완 필요 — 15점 미만 (성찰 후 재관찰 권고)") + '</div>' +
          '          <div style="font-size:0.78rem; margin-top:4px; opacity:0.85;">기준: 7대 영역(각 3점 만점) 합계 15점 이상</div>' +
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
          '          <label for="eval-notes">관찰 강사 종합 의견</label>' +
          '          <textarea id="eval-notes" class="form-control" rows="3" placeholder="모의수업 종합 강평 및 다음 회차 코칭 의견을 입력하세요.">' + escapeHtml(state.evalNotes) + '</textarea>' +
          '        </div>' +
          '        <button type="button" class="btn btn-emerald no-print" style="width:100%; margin-top:10px;" id="save-rubric-btn">💾 수료 평가표 · 성찰 기록 저장</button>' +
          '      </div>' +
          '    </div>' +

          (state.savedRecords.length > 0
            ? '<div class="saved-eval-records no-print">' +
              '  <strong style="font-size:0.9rem; color:var(--navy-900); display:block; margin-bottom:8px;">🗂️ 저장된 수료 평가표 · 성찰형 관찰 기록 (' + state.savedRecords.length + '건)</strong>' +
              '  <div class="saved-eval-list">' +
                 state.savedRecords.slice(0, 6).map(function (rec) {
                   return (
                     '<div class="saved-eval-item">' +
                     '  <div>' +
                     '    <span class="badge ' + (rec.passed ? "badge-emerald" : "badge-red") + '">' + rec.totalScore + '/21점 · ' + (rec.passed ? "충족" : "보완") + '</span>' +
                     '    <strong style="margin-left:8px; font-size:0.88rem; color:var(--navy-900);">' + escapeHtml(rec.candidate) + '</strong>' +
                     '    <span style="margin-left:8px; font-size:0.78rem; color:var(--ink-500);">' + escapeHtml(rec.savedAt) + '</span>' +
                     '  </div>' +
                     '  <div style="display:flex; gap:6px;">' +
                     '    <button type="button" class="btn btn-outline btn-sm" data-load-eval="' + escapeHtml(rec.id) + '">불러오기</button>' +
                     '    <button type="button" class="btn btn-ghost btn-sm" data-del-eval="' + escapeHtml(rec.id) + '">삭제</button>' +
                     '  </div>' +
                     '</div>'
                   );
                 }).join("") +
              '  </div>' +
              '</div>'
            : "")
        : '<div style="margin-top:8px; font-size:0.84rem; color:var(--ink-600);">부록 E-3 성찰형 관찰표가 접혀 있습니다. (현재 집계: <strong>' + totalScore + '/21점</strong> · 저장 기록 ' + state.savedRecords.length + '건)</div>') +
      '  </section>' +
      '</div>';

    bindEvents(container);
  }

  function confirmRubricOverwrite(actionTitle, message, onConfirm) {
    var html =
      '<div class="confirm-overwrite-box">' +
      '  <strong style="color:var(--redpen-700); font-size:1rem; display:block; margin-bottom:6px;">⚠️ ' + escapeHtml(message) + '</strong>' +
      '  <p style="margin:0; font-size:0.88rem; color:var(--ink-700);">직접 작성한 성찰형 관찰 기록과 종합 의견이 교체됩니다. 계속 진행하시겠습니까?</p>' +
      '</div>' +
      '<div style="display:flex; justify-content:flex-end; gap:10px;">' +
      '  <button type="button" class="btn btn-primary" id="rubric-ov-cancel">↩ 취소 (내 기록 유지)</button>' +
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
    /* 0. Global Dashboard Fold / Unfold Controls */
    container.querySelectorAll("[data-dash-fold]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-dash-fold");
        if (!key || state.collapsedSections[key] === undefined) return;
        state.collapsedSections[key] = !state.collapsedSections[key];
        persistDashboardState();
        render(container);
      });
    });

    var dashExpandAll = document.getElementById("dash-expand-all-btn");
    if (dashExpandAll) {
      dashExpandAll.addEventListener("click", function () {
        Object.keys(state.collapsedSections).forEach(function (k) { state.collapsedSections[k] = false; });
        persistDashboardState();
        render(container);
        window.KGAB.app.toast("📂 대시보드의 모든 패널을 펼쳤습니다.", "emerald");
      });
    }

    var dashFocusMode = document.getElementById("dash-focus-mode-btn");
    if (dashFocusMode) {
      dashFocusMode.addEventListener("click", function () {
        state.collapsedSections.timerSection = false;
        state.collapsedSections.checklistSection = true;
        state.collapsedSections.fieldSummary = false;
        state.collapsedSections.weekScript = true;
        state.collapsedSections.rubricSection = true;
        persistDashboardState();
        render(container);
        window.KGAB.app.toast("⏱️ 120분 타이머와 현장 요약 카드만 집중 보기로 정리했습니다.", "emerald");
      });
    }

    /* 1. 1·2~9·10주차 120분 표준 시간표 모드 전환 (주차 교안 카드와 양방향 동기화) */
    container.querySelectorAll("[data-schedule-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mode = btn.getAttribute("data-schedule-mode");
        if (!mode || mode === state.scheduleMode) return;
        pauseMainTimer();
        state.scheduleMode = mode;
        state.elapsedSec = 0;
        if (mode === "week1") state.selectedWeek = 1;
        else if (mode === "week10") state.selectedWeek = 10;
        else if (state.selectedWeek === 1 || state.selectedWeek === 10) state.selectedWeek = 2;
        persistDashboardState();
        render(container);
        var sc = getScheduleObj(mode);
        window.KGAB.app.toast("⏱️ " + sc.tabLabel + " 120분 표준 시간표로 전환했습니다.", "emerald");
      });
    });

    /* 2. Timer Controls */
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
        var phases = getActivePhases();
        if (phases[idx]) {
          state.elapsedSec = phases[idx].startSec;
          render(container);
        }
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

    /* 3. Pre-Class Checklist & 3-Bul Nameplate */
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

    /* 4. Field Summary Cards ①~④ Interactive Tabs & View-All Toggle */
    container.querySelectorAll("[data-fsc-id]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.activeSummaryCard = btn.getAttribute("data-fsc-id");
        state.showAllSummaryCards = false;
        persistDashboardState();
        render(container);
      });
    });

    var toggleAllFsc = document.getElementById("toggle-all-fsc-btn");
    if (toggleAllFsc) {
      toggleAllFsc.addEventListener("click", function () {
        state.showAllSummaryCards = !state.showAllSummaryCards;
        persistDashboardState();
        render(container);
      });
    }

    /* 5. Week Tabs (auto-sync 120-min schedule mode between 1주차 / 2~9주차 / 10주차) */
    container.querySelectorAll(".week-tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        var nextWeek = parseInt(tab.getAttribute("data-dash-week"), 10);
        if (!nextWeek) return;
        state.selectedWeek = nextWeek;
        var nextMode = getScheduleModeForWeek(nextWeek);
        if (nextMode !== state.scheduleMode) {
          pauseMainTimer();
          state.scheduleMode = nextMode;
          state.elapsedSec = 0;
        }
        persistDashboardState();
        render(container);
      });
    });

    var openStudioWeekBtn = document.getElementById("dash-open-studio-week-btn");
    if (openStudioWeekBtn) {
      openStudioWeekBtn.addEventListener("click", function () {
        window.KGAB.app.navigate("studio", { week: state.selectedWeek });
      });
    }

    /* 6. Appendix E-3 7-Domain 21-Point Completion Evaluation & Reflective Observation */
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
          state.reflectionStrength = "3불 원칙 삼각 명패 안내가 자연스럽고, 1분 원석 낭독과 당일 소재 보태기에서 참여자 존중 태도가 돋보임.";
          state.reflectionCoaching = "2인 1조 핑퐁 구술 전환 2분 전에 예고 신호를 주면 스마트폰 조작이 한결 여유로워짐.";
          state.reflectionSelf = "다음 모의수업에서는 빨간 펜 3단어 수술(상투·번역·허구) 시범을 먼저 보여 준 뒤 실습을 열 계획임.";
          state.evalNotes = "120분 표준 시간표(탄력 구간 조절)와 AI 비학습 전수 점검이 안정적이며, 지능형 필사 비서와 빨간 펜 3단어 수술 코칭이 매우 우수함.";
          state.notesUserEdited = false;
          persistDashboardState();
          render(container);
          window.KGAB.app.toast("충족 예시(18/21점) 및 성찰형 관찰 예시가 적용·저장되었습니다.", "emerald");
        }
        if (hasCustomReflectionNotes()) {
          confirmRubricOverwrite("⚠️ 충족 예시 적용 확인", "직접 입력한 성찰형 관찰 기록 또는 종합 의견이 있습니다.", applyDemo);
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
          state.reflectionStrength = "";
          state.reflectionCoaching = "";
          state.reflectionSelf = "";
          state.evalNotes = "";
          state.notesUserEdited = false;
          persistDashboardState();
          render(container);
          window.KGAB.app.toast("수료 평가표를 기본값(14점)으로 초기화했습니다.", "emerald");
        }
        if (hasCustomReflectionNotes()) {
          confirmRubricOverwrite("⚠️ 평가표 초기화 확인", "직접 입력한 성찰형 관찰 기록 또는 종합 의견이 있습니다.", doReset);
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

    function bindReflectionInput(elId, stateKey) {
      var el = document.getElementById(elId);
      if (!el) return;
      el.addEventListener("input", function () {
        state[stateKey] = el.value;
        state.notesUserEdited = true;
        persistDashboardState();
        updateDashSaveBadgeDom();
      });
    }
    bindReflectionInput("refl-strength", "reflectionStrength");
    bindReflectionInput("refl-coaching", "reflectionCoaching");
    bindReflectionInput("refl-self", "reflectionSelf");
    bindReflectionInput("eval-notes", "evalNotes");

    var saveBtn = document.getElementById("save-rubric-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var total = getTotalScore();
        var record = {
          id: "eval-" + Date.now(),
          candidate: state.candidateName || "수료 대상자",
          evaluator: state.evaluatorName || "관찰 강사",
          totalScore: total,
          passed: total >= 15,
          scores: JSON.parse(JSON.stringify(state.scores)),
          reflectionStrength: state.reflectionStrength,
          reflectionCoaching: state.reflectionCoaching,
          reflectionSelf: state.reflectionSelf,
          notes: state.evalNotes,
          savedAt: new Date().toLocaleString("ko-KR")
        };
        state.savedRecords.unshift(record);
        if (state.savedRecords.length > 20) state.savedRecords = state.savedRecords.slice(0, 20);
        writeSavedRecords(state.savedRecords);
        try {
          window.localStorage.setItem("kgab_last_rubric_eval", JSON.stringify(record));
        } catch (e) {}
        persistDashboardState();
        render(container);
        window.KGAB.app.toast("💾 수료 평가표 저장 완료 (" + record.candidate + ": " + total + "/21점 · " + (record.passed ? "수료 기준 충족" : "보완 필요") + ")", record.passed ? "emerald" : "red");
      });
    }

    container.querySelectorAll("[data-load-eval]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-load-eval");
        var rec = state.savedRecords.find(function (r) { return r.id === id; });
        if (!rec) return;
        function doLoad() {
          state.candidateName = sanitizeLegacyCandidateName(rec.candidate);
          state.evaluatorName = rec.evaluator || state.evaluatorName;
          state.scores = JSON.parse(JSON.stringify(rec.scores || state.scores));
          state.reflectionStrength = rec.reflectionStrength || "";
          state.reflectionCoaching = rec.reflectionCoaching || "";
          state.reflectionSelf = rec.reflectionSelf || "";
          state.evalNotes = rec.notes || "";
          state.notesUserEdited = false;
          persistDashboardState();
          render(container);
          window.KGAB.app.toast("📂 " + state.candidateName + "의 성찰형 관찰표·수료 평가표를 불러왔습니다.", "emerald");
        }
        if (hasCustomReflectionNotes()) {
          confirmRubricOverwrite("⚠️ 저장된 평가표 불러오기 확인", "현재 작성 중인 성찰형 관찰 기록이 있습니다.", doLoad);
        } else {
          doLoad();
        }
      });
    });

    container.querySelectorAll("[data-del-eval]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del-eval");
        state.savedRecords = state.savedRecords.filter(function (r) { return r.id !== id; });
        writeSavedRecords(state.savedRecords);
        render(container);
        window.KGAB.app.toast("저장된 평가 기록을 삭제했습니다.", "emerald");
      });
    });
  }

  return {
    render: render
  };
})();
