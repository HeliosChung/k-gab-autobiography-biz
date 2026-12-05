/* View 2: Student AI Autobiography Studio (v1.1 Living Studio)
 * Upgraded Architecture (Design Council Consensus):
 * 1. Living Studio Co-Evolution Banner (v1.1)
 * 2. Read-Only Reference Example Panel (completely separated from user input/storage)
 * 3. 5+ Questions per Week + Hybrid Checkbox & [질문 바꾸기] Pool Dropdown + Per-Question Completion Checklist
 * 4. Custom Question Proposal -> AI Open-Question Polish & Auto Week Routing -> Direct Registration into Target Week
 * 5. Spontaneous Story ("💡 떠오른 다른 이야기 즉시 기록") -> AI Chapter Classification -> Auto-Registered in Target Week & Step 4 Red Pen
 * 6. Step 4 Source Attribution Badges + Immediate Red Pen Recheck on Added Sentences + Pre-Save Auto-Proofread Gate
 */
window.KGAB = window.KGAB || {};

window.KGAB.studioView = (function () {
  var STORAGE_KEY = "KGAB_STUDIO_AUTOSAVE_V2";
  var GEMINI_KEY_STORAGE = "KGAB_GEMINI_API_KEY";
  var DEFAULT_AUTHOR_FALLBACK = "홍길동";
  var mountedContainer = null;
  var autoSaveTimer = null;
  var unloadHooksBound = false;
  var wakeLockSentinel = null;
  var voiceSession = null; // { target, container, committedText, interimText, paraPrefix, paraSuffix, userStopped, restartTimer }

  function getWeekObjByNum(weekNum) {
    var list = window.KGAB.curriculumData || [];
    return list.find(function (w) { return w.week === Number(weekNum); }) || list[0];
  }

  function createDefaultQuestionState(weekObj) {
    var w = weekObj || getWeekObjByNum(1);
    var baseQs = (w && Array.isArray(w.questions) ? w.questions.slice(0, 5) : []);
    while (baseQs.length < 5) baseQs.push("");
    return {
      activeQuestions: baseQs,
      selected: baseQs.map(function (_, i) { return i === 0; }),
      answers: baseQs.map(function () { return ""; }),
      customQuestions: []
    };
  }

  function normalizeQuestionState(savedQa, weekObj) {
    var w = weekObj || getWeekObjByNum(1);
    var baseQs = (w && Array.isArray(w.questions) ? w.questions.slice(0, 5) : []);
    var qa = savedQa && typeof savedQa === "object" ? savedQa : {};
    var customQuestions = Array.isArray(qa.customQuestions) ? qa.customQuestions.slice() : [];

    var activeQuestions;
    if (Array.isArray(qa.activeQuestions) && qa.activeQuestions.length >= 5) {
      activeQuestions = qa.activeQuestions.slice();
    } else if (Array.isArray(qa.activeQuestions) && qa.activeQuestions.length > 0) {
      activeQuestions = qa.activeQuestions.slice();
      for (var k = activeQuestions.length; k < baseQs.length; k++) {
        activeQuestions.push(baseQs[k]);
      }
    } else {
      activeQuestions = baseQs.slice();
      customQuestions.forEach(function (cq) {
        if (cq && cq.text && activeQuestions.indexOf(cq.text) === -1) {
          activeQuestions.push(cq.text);
        }
      });
    }

    var selected = Array.isArray(qa.selected) ? qa.selected.slice() : [true];
    var answers = Array.isArray(qa.answers) ? qa.answers.slice() : [""];

    while (selected.length < activeQuestions.length) selected.push(false);
    while (answers.length < activeQuestions.length) answers.push("");
    if (selected.length > activeQuestions.length) selected = selected.slice(0, activeQuestions.length);
    if (answers.length > activeQuestions.length) answers = answers.slice(0, activeQuestions.length);

    return {
      activeQuestions: activeQuestions,
      selected: selected,
      answers: answers,
      customQuestions: customQuestions
    };
  }

  var state = {
    hydrated: false,
    selectedWeek: 1,
    privacyChecked: true,
    showReferencePanel: false,
    qa: createDefaultQuestionState(null),
    extraStories: [],
    extraFreeText: "",
    checklistManualDone: {},
    customQuestionDraft: "",
    customQuestionReview: null,
    sparkStoryDraft: "",
    sparkStoryResult: null,
    integratedDraftText: "",
    integratedManualOverride: false,
    lastCleanReport: null,
    showCleanDetails: false,
    isRecording: false,
    recordingTarget: null, // { type: 'question', index } | { type: 'integrated' } | { type: 'para-insert', paraId, offset } | { type: 'supplement' } | { type: 'spark' }
    recognition: null,
    isNormalizing: false,
    processingMode: "polish", // "expand" | "polish" | "deepen"
    essayTitle: "",
    titleUserEdited: false,
    titleCandidates: [],
    showTitleSuggestions: false,
    paragraphs: [],
    selectedParaId: null,
    paraViewMode: "side",
    activeSentenceEdit: null,
    activeSupplementIdx: null,
    supplementAnswer: "",
    cursorByPara: {},
    undoStack: [],
    editHistory: [],
    authorName: "",
    authorHonorific: "",
    lastSavedAt: null,
    finalSavedAt: null,
    energyDiagnosis: {
      emotion: 4,
      energy: 4,
      diagnosed: false,
      collapsed: false
    },
    collapsedSections: {
      livingBanner: false,
      energyDiag: false,
      themePicker: false,
      questionGuide: false,
      sparkWidget: false,
      redPenStudio: false
    }
  };

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getWeekObj() {
    return getWeekObjByNum(state.selectedWeek);
  }

  function getEngine() {
    return window.KGAB.redPenEngine;
  }

  function getGeminiApiKey() {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        return (window.localStorage.getItem(GEMINI_KEY_STORAGE) || "").trim();
      }
    } catch (e) {}
    return "";
  }

  function setGeminiApiKey(key) {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        var clean = String(key || "").trim();
        if (clean) window.localStorage.setItem(GEMINI_KEY_STORAGE, clean);
        else window.localStorage.removeItem(GEMINI_KEY_STORAGE);
      }
    } catch (e) {}
  }

  function getEffectiveAuthorName() {
    var trimmed = String(state.authorName || "").trim();
    return trimmed || DEFAULT_AUTHOR_FALLBACK;
  }

  function getEffectiveAuthorHonorific() {
    var eng = getEngine();
    if (eng && eng.formatAuthorHonorific) {
      return eng.formatAuthorHonorific(state.authorName, state.authorHonorific);
    }
    var hon = String(state.authorHonorific || "").trim();
    if (hon) return hon;
    var nm = String(state.authorName || "").trim();
    return nm ? (nm + " 저자님") : "저자님";
  }

  function getEffectiveTitle(weekObj) {
    var trimmed = String(state.essayTitle || "").trim();
    if (trimmed) return trimmed;
    var w = weekObj || getWeekObj();
    return w.week + "주차 · " + w.title.split(":")[0].trim() + " 나의 기록";
  }

  function readAllStorage() {
    try {
      if (typeof window === "undefined" || !window.localStorage) return { byWeek: {} };
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { byWeek: {} };
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : { byWeek: {} };
    } catch (e) {
      return { byWeek: {} };
    }
  }

  function readWeekRecord(weekNum) {
    var wObj = getWeekObjByNum(weekNum);
    var store = readAllStorage();
    var saved = store.byWeek && store.byWeek[String(weekNum)];
    if (saved && typeof saved === "object") {
      return {
        qa: normalizeQuestionState(saved.qa, wObj),
        extraStories: Array.isArray(saved.extraStories) ? saved.extraStories : [],
        extraFreeText: saved.extraFreeText || "",
        checklistManualDone: saved.checklistManualDone && typeof saved.checklistManualDone === "object" ? saved.checklistManualDone : {},
        integratedDraftText: saved.integratedDraftText || "",
        integratedManualOverride: Boolean(saved.integratedManualOverride),
        lastCleanReport: saved.lastCleanReport || null,
        essayTitle: saved.essayTitle || "",
        titleUserEdited: Boolean(saved.titleUserEdited),
        titleCandidates: Array.isArray(saved.titleCandidates) ? saved.titleCandidates : [],
        showTitleSuggestions: Boolean(saved.showTitleSuggestions),
        paragraphs: Array.isArray(saved.paragraphs) ? saved.paragraphs : [],
        selectedParaId: saved.selectedParaId || null,
        paraViewMode: saved.paraViewMode || "side",
        editHistory: Array.isArray(saved.editHistory) ? saved.editHistory : [],
        lastSavedAt: saved.lastSavedAt || null,
        finalSavedAt: saved.finalSavedAt || null
      };
    }
    return {
      qa: createDefaultQuestionState(wObj),
      extraStories: [],
      extraFreeText: "",
      checklistManualDone: {},
      integratedDraftText: "",
      integratedManualOverride: false,
      lastCleanReport: null,
      essayTitle: "",
      titleUserEdited: false,
      titleCandidates: [],
      showTitleSuggestions: false,
      paragraphs: [],
      selectedParaId: null,
      paraViewMode: "side",
      editHistory: [],
      lastSavedAt: null,
      finalSavedAt: null
    };
  }

  function writeWeekRecord(weekNum, record) {
    var now = Date.now();
    record.lastSavedAt = now;
    try {
      if (typeof window === "undefined" || !window.localStorage) return now;
      var store = readAllStorage();
      if (!store.byWeek) store.byWeek = {};
      store.byWeek[String(weekNum)] = record;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
    return now;
  }

  function persistState() {
    var now = Date.now();
    state.lastSavedAt = now;
    try {
      if (typeof window === "undefined" || !window.localStorage) return now;
      var store = readAllStorage();
      if (!store.byWeek) store.byWeek = {};
      store.lastWeek = state.selectedWeek;
      store.authorName = state.authorName;
    store.authorHonorific = state.authorHonorific;
      store.energyDiagnosis = state.energyDiagnosis;
      store.studioCollapsed = state.collapsedSections;
      store.byWeek[String(state.selectedWeek)] = {
        qa: state.qa,
        extraStories: state.extraStories,
        extraFreeText: state.extraFreeText,
        checklistManualDone: state.checklistManualDone,
        integratedDraftText: state.integratedDraftText,
        integratedManualOverride: state.integratedManualOverride,
        lastCleanReport: state.lastCleanReport,
        essayTitle: state.essayTitle,
        titleUserEdited: state.titleUserEdited,
        titleCandidates: state.titleCandidates,
        showTitleSuggestions: state.showTitleSuggestions,
        paragraphs: state.paragraphs,
        selectedParaId: state.selectedParaId,
        paraViewMode: state.paraViewMode,
        editHistory: state.editHistory,
        lastSavedAt: now,
        finalSavedAt: state.finalSavedAt
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {}
    return now;
  }

  function loadWeekState(weekNum) {
    var store = readAllStorage();
    if (store.authorName !== undefined) {
      state.authorName = store.authorName === "\uAE40\uC601\uC219" ? "" : String(store.authorName || "");
    }
    if (store.authorHonorific !== undefined) {
      state.authorHonorific = String(store.authorHonorific || "");
    }
    var rec = readWeekRecord(weekNum);
    state.qa = rec.qa;
    state.extraStories = rec.extraStories;
    state.extraFreeText = rec.extraFreeText;
    state.checklistManualDone = rec.checklistManualDone;
    state.integratedDraftText = rec.integratedDraftText;
    state.integratedManualOverride = rec.integratedManualOverride;
    state.lastCleanReport = rec.lastCleanReport;
    state.essayTitle = rec.essayTitle;
    state.titleUserEdited = rec.titleUserEdited;
    state.titleCandidates = rec.titleCandidates;
    state.showTitleSuggestions = rec.showTitleSuggestions;
    state.paragraphs = rec.paragraphs;
    state.selectedParaId = rec.selectedParaId || (state.paragraphs[0] ? state.paragraphs[0].id : null);
    state.paraViewMode = rec.paraViewMode || "side";
    state.editHistory = rec.editHistory;
    state.lastSavedAt = rec.lastSavedAt;
    state.finalSavedAt = rec.finalSavedAt;

    state.showReferencePanel = false;
    state.showCleanDetails = false;
    state.activeSentenceEdit = null;
    state.activeSupplementIdx = null;
    state.supplementAnswer = "";
    state.cursorByPara = {};
    state.undoStack = [];
  }

  function hydrateOnce() {
    if (state.hydrated) return;
    state.hydrated = true;
    var store = readAllStorage();
    if (store.lastWeek) {
      state.selectedWeek = store.lastWeek;
    }
    if (store.energyDiagnosis && typeof store.energyDiagnosis === "object") {
      state.energyDiagnosis = {
        emotion: Number(store.energyDiagnosis.emotion) || 4,
        energy: Number(store.energyDiagnosis.energy) || 4,
        diagnosed: Boolean(store.energyDiagnosis.diagnosed),
        collapsed: Boolean(store.energyDiagnosis.collapsed)
      };
    }
    if (store.studioCollapsed && typeof store.studioCollapsed === "object") {
      Object.keys(state.collapsedSections).forEach(function (k) {
        if (store.studioCollapsed[k] !== undefined) {
          state.collapsedSections[k] = Boolean(store.studioCollapsed[k]);
        }
      });
      state.energyDiagnosis.collapsed = state.collapsedSections.energyDiag;
    }
    loadWeekState(state.selectedWeek);
  }

  function formatSaveBadgeText(savedAt) {
    if (!savedAt) return "✓ 자동 저장 대기";
    var diffSec = Math.floor((Date.now() - savedAt) / 1000);
    if (diffSec < 60) return "✓ 저장됨 (방금 전)";
    var d = new Date(savedAt);
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    return "✓ 저장됨 (" + hh + ":" + mm + ")";
  }

  function pushUndoSnapshot(actionLabel) {
    state.undoStack.push({
      label: actionLabel || "편집",
      paragraphs: JSON.parse(JSON.stringify(state.paragraphs)),
      selectedParaId: state.selectedParaId,
      editHistory: JSON.parse(JSON.stringify(state.editHistory))
    });
    if (state.undoStack.length > 20) state.undoStack.shift();
  }

  function addEditLog(type, summary) {
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, "0");
    var mm = String(now.getMinutes()).padStart(2, "0");
    state.editHistory.unshift({
      time: hh + ":" + mm,
      type: type,
      summary: summary
    });
    if (state.editHistory.length > 25) state.editHistory.pop();
  }

  function updateAutoSavePillDom(statusText, isSaving) {
    if (typeof document === "undefined") return;
    var pills = document.querySelectorAll(".studio-autosave-pill");
    pills.forEach(function (el) {
      el.textContent = statusText;
      el.classList.toggle("saving", Boolean(isSaving));
    });
  }

  function scheduleAutoSave() {
    updateAutoSavePillDom("⏳ 자동 저장 중...", true);
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(function () {
      autoSaveTimer = null;
      persistState();
      updateAutoSavePillDom("✓ 방금 자동 저장됨", false);
      updateLivePaperBookDom();
    }, 500);
  }

  function flushAutoSaveNow() {
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
    }
    if (state.hydrated) {
      persistState();
      updateAutoSavePillDom("✓ 방금 자동 저장됨", false);
    }
  }

  function acquireWakeLock() {
    try {
      if (typeof navigator !== "undefined" && navigator.wakeLock && typeof navigator.wakeLock.request === "function") {
        navigator.wakeLock.request("screen").then(function (sentinel) {
          wakeLockSentinel = sentinel;
          if (sentinel && sentinel.addEventListener) {
            sentinel.addEventListener("release", function () {
              wakeLockSentinel = null;
            });
          }
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function releaseWakeLock() {
    if (wakeLockSentinel) {
      try { wakeLockSentinel.release(); } catch (e) {}
      wakeLockSentinel = null;
    }
  }

  function bindUnloadSafetyHooksOnce() {
    if (unloadHooksBound || typeof document === "undefined" || typeof window === "undefined") return;
    unloadHooksBound = true;
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        flushAutoSaveNow();
      } else if (document.visibilityState === "visible" && state.isRecording) {
        acquireWakeLock();
      }
    });
    window.addEventListener("pagehide", flushAutoSaveNow);
  }

  function detectThreeElements(text) {
    var t = (text || "").trim();
    var hasFact = /(년|시절|때|공장|집|학교|시장|기차|회사|부엌|마당|아침|새벽|겨울|봄|월급|장사|봉사|도마|무릎|어머니|아버지|고향)/.test(t) || t.length >= 25;
    var hasSensory = /(냄새|향기|소리|목소리|손|촉감|따뜻|차갑|뜨겁|서늘|누런|하얀|흑백|시큰|반질|고소|매캐|김이|바람|눈물|모락|빛|얼음|얼굴)/.test(t);
    var hasEmotion = /(기분|마음|가슴|뿌듯|뭉클|미안|고맙|서럽|원망|기쁘|행복|벅차|울었|웃었|설레|안도|떳떳|축복|감사|한이|아프|든든|그립|좋았)/.test(t);
    var hasPhone = /(01[016789][-\s]?\d{3,4}[-\s]?\d{4}|0[2-6]\d?[-\s]?\d{3,4}[-\s]?\d{4}|\d{6}-\d{7})/.test(t);
    var hasAddress = /([가-힣]+(?:시|군|구)\s+[가-힣0-9]+(?:동|읍|면|로|길)\s*\d+|\d+동\s*\d+호|아파트\s*\d+동|\d+-\d+번지)/.test(t);
    return { fact: hasFact, sensory: hasSensory, emotion: hasEmotion, pii: hasPhone || hasAddress, hasPhone: hasPhone, hasAddress: hasAddress };
  }

  function getDynamicTargetSpec() {
    var energy = (state.energyDiagnosis && Number(state.energyDiagnosis.energy)) || 4;
    if (energy <= 2) {
      return {
        min: 300,
        max: 500,
        badgeClass: "badge-emerald",
        label: "오늘의 맞춤 목표: 300~500자 짧은 한 토막",
        hint: "기력이 낮은 날입니다. 무리하지 않고 짧은 한 토막만 남겨도 멋진 기록이 됩니다."
      };
    }
    if (energy === 3) {
      return {
        min: 700,
        max: 1000,
        badgeClass: "badge-navy",
        label: "오늘의 맞춤 목표: 700~1,000자 편안한 한 편",
        hint: "고른 숨결에 맞춰 편안한 호흡으로 한 편을 이어 가 보세요."
      };
    }
    return {
      min: 1200,
      max: 1500,
      badgeClass: "badge-gold",
      label: "오늘의 맞춤 목표: 1,200자 책 한 꼭지",
      hint: "활력이 좋은 날입니다. 신국판 종이책 한 꼭지(1,200~1,500자)를 풍성하게 엮어 보세요."
    };
  }

  function compileIntegratedFromQA() {
    var parts = [];
    for (var i = 0; i < state.qa.selected.length; i++) {
      if (state.qa.selected[i]) {
        var ans = String(state.qa.answers[i] || "").trim();
        if (ans) parts.push(ans);
      }
    }
    (state.extraStories || []).forEach(function (st) {
      if (st && st.included !== false && String(st.text || "").trim()) {
        parts.push(String(st.text).trim());
      }
    });
    var extra = String(state.extraFreeText || "").trim();
    if (extra) parts.push(extra);
    return parts.join("\n\n");
  }

  function syncIntegratedDraft(force) {
    if (force || !state.integratedManualOverride) {
      state.integratedDraftText = compileIntegratedFromQA();
      if (force) state.integratedManualOverride = false;
    }
  }

  function getActiveUserDraftText() {
    if (state.integratedDraftText.trim()) return state.integratedDraftText;
    return compileIntegratedFromQA();
  }

  function buildSourceEntriesForRedPen() {
    var entries = [];
    if (!state.integratedManualOverride) {
      for (var i = 0; i < state.qa.selected.length; i++) {
        if (state.qa.selected[i]) {
          var ans = String(state.qa.answers[i] || "").trim();
          if (ans) {
            entries.push({
              label: "질문 " + (i + 1) + " 답변",
              sourceKey: "q-" + i,
              sourceBadgeType: "question",
              text: ans
            });
          }
        }
      }
      (state.extraStories || []).forEach(function (st, sIdx) {
        if (st && st.included !== false && String(st.text || "").trim()) {
          entries.push({
            label: state.extraStories.length > 1 ? "추가 이야기 " + (sIdx + 1) : "추가 이야기",
            sourceKey: st.id || ("extra-story-" + sIdx),
            sourceBadgeType: "extra",
            text: String(st.text).trim()
          });
        }
      });
      var extra = String(state.extraFreeText || "").trim();
      if (extra) {
        entries.push({
          label: "추가 이야기",
          sourceKey: "extra-free",
          sourceBadgeType: "extra",
          text: extra
        });
      }
    }
    if (entries.length === 0 && state.integratedDraftText.trim()) {
      var paras = getEngine().splitParagraphs(state.integratedDraftText);
      paras.forEach(function (p, idx) {
        entries.push({
          label: (idx + 1) + "문단",
          sourceKey: "manual-" + idx,
          sourceBadgeType: "manual",
          text: p
        });
      });
    }
    return entries;
  }

  function getAvailableSwapQuestions(weekObj, slotIdx) {
    var w = weekObj || getWeekObj();
    var allCandidates = [];
    var seen = {};

    function pushCandidate(text, tag) {
      var clean = String(text || "").trim();
      if (!clean || seen[clean]) return;
      seen[clean] = true;
      allCandidates.push({ text: clean, tag: tag });
    }

    (w.questionPool || []).forEach(function (q) { pushCandidate(q, "예비"); });
    (state.qa.customQuestions || []).forEach(function (cq) {
      if (cq && cq.text) pushCandidate(cq.text, "내 제안");
    });
    (w.questions || []).forEach(function (q) { pushCandidate(q, "기본"); });

    /* Exclude questions currently displayed in OTHER slots so slots stay distinct */
    var active = state.qa.activeQuestions || [];
    return allCandidates.filter(function (cand) {
      for (var i = 0; i < active.length; i++) {
        if (i !== slotIdx && active[i] === cand.text) return false;
      }
      return cand.text !== active[slotIdx];
    });
  }

  function isCustomQuestionText(text) {
    return (state.qa.customQuestions || []).some(function (cq) {
      return cq && cq.text === text;
    });
  }

  function getLinkedParagraphsForChecklistKey(itemKey, labelPrefix) {
    return (state.paragraphs || []).filter(function (p) {
      if (p.sourceKey && p.sourceKey === itemKey) return true;
      if (labelPrefix && p.sourceLabel && p.sourceLabel.indexOf(labelPrefix) === 0) return true;
      return false;
    });
  }

  function buildCompletionChecklistItems() {
    var items = [];
    var activeQs = state.qa.activeQuestions || [];

    for (var i = 0; i < activeQs.length; i++) {
      if (!state.qa.selected[i]) continue;
      var qKey = "q-" + i;
      var ans = String(state.qa.answers[i] || "").trim();
      var linked = getLinkedParagraphsForChecklistKey(qKey, "질문 " + (i + 1) + " 답변");
      var hasRedPen = linked.length > 0;
      var allConfirmed = hasRedPen && linked.every(function (p) {
        return p.status === "accepted" || p.status === "kept" || p.status === "edited";
      });
      var manual = state.checklistManualDone && state.checklistManualDone[qKey];

      var statusKey = "empty";
      var statusLabel = "미작성";
      if (allConfirmed) {
        statusKey = "redpen";
        statusLabel = "Red Pen 확정";
      } else if (ans.length > 0 || hasRedPen) {
        statusKey = "written";
        statusLabel = "작성완료";
      }

      items.push({
        key: qKey,
        type: "question",
        qIndex: i,
        label: "질문 " + (i + 1),
        shortText: activeQs[i] || "",
        statusKey: statusKey,
        statusLabel: statusLabel,
        linkedParaId: linked[0] ? linked[0].id : null,
        linkedCount: linked.length,
        checkedStep2: manual !== undefined ? Boolean(manual) : (statusKey === "written" || statusKey === "redpen"),
        checkedStep4: allConfirmed
      });
    }

    (state.extraStories || []).forEach(function (st, sIdx) {
      if (!st || st.included === false) return;
      var sKey = st.id || ("extra-story-" + sIdx);
      var linkedExtra = getLinkedParagraphsForChecklistKey(sKey, "추가 이야기");
      var allExtraConfirmed = linkedExtra.length > 0 && linkedExtra.every(function (p) {
        return p.status === "accepted" || p.status === "kept" || p.status === "edited";
      });
      var manualEx = state.checklistManualDone && state.checklistManualDone[sKey];

      var stStatusKey = allExtraConfirmed ? "redpen" : (String(st.text || "").trim() ? "written" : "empty");
      var stStatusLabel = allExtraConfirmed ? "Red Pen 확정" : (String(st.text || "").trim() ? "작성완료" : "미작성");

      items.push({
        key: sKey,
        type: "extra",
        extraIndex: sIdx,
        label: state.extraStories.length > 1 ? "추가 이야기 " + (sIdx + 1) : "추가 이야기",
        shortText: String(st.text || "").slice(0, 42),
        statusKey: stStatusKey,
        statusLabel: stStatusLabel,
        linkedParaId: linkedExtra[0] ? linkedExtra[0].id : null,
        linkedCount: linkedExtra.length,
        checkedStep2: manualEx !== undefined ? Boolean(manualEx) : (stStatusKey === "written" || stStatusKey === "redpen"),
        checkedStep4: allExtraConfirmed
      });
    });

    /* Include any extra-story paragraphs that exist directly in Step 4 even if not in extraStories */
    (state.paragraphs || []).forEach(function (p) {
      if ((p.sourceBadgeType === "extra" || p.slotType === "extra-story") && !items.some(function (it) { return it.key === p.sourceKey; })) {
        var isConf = p.status === "accepted" || p.status === "kept" || p.status === "edited";
        items.push({
          key: p.sourceKey || p.id,
          type: "extra",
          label: p.sourceLabel || "추가 이야기",
          shortText: String(p.currentText || "").slice(0, 42),
          statusKey: isConf ? "redpen" : "written",
          statusLabel: isConf ? "Red Pen 확정" : "작성완료",
          linkedParaId: p.id,
          linkedCount: 1,
          checkedStep2: true,
          checkedStep4: isConf
        });
      }
    });

    return items;
  }

  function getTotalManuscriptChars() {
    if (state.paragraphs.length > 0) {
      return state.paragraphs.map(function (p) { return (p.currentText || "").trim(); }).filter(Boolean).join("").length;
    }
    return getActiveUserDraftText().replace(/\n/g, "").length;
  }

  function getResolvedParaCount() {
    return state.paragraphs.filter(function (p) {
      return p.status === "accepted" || p.status === "kept" || p.status === "edited";
    }).length;
  }

  function getUnproofreadInfo() {
    var dirtyParas = state.paragraphs.filter(function (p) {
      var last = p.lastProofreadText !== undefined ? String(p.lastProofreadText).trim() : String(p.originalText || "").trim();
      return Boolean(p.needsProofread) || String(p.currentText || "").trim() !== last;
    });
    var report = dirtyParas.length > 0 ? getEngine().proofreadParagraphs(state.paragraphs) : { hasIssues: false, items: [], summary: { totalChanges: 0 } };
    return {
      dirtyCount: dirtyParas.length,
      hasUnproofread: dirtyParas.length > 0 || report.hasIssues,
      report: report
    };
  }

  function findParaById(id) {
    return state.paragraphs.find(function (p) { return p.id === id; }) || null;
  }

  function getCurrentStep() {
    if (state.paragraphs.length > 0) return 4;
    if (state.isNormalizing) return 3;
    if (getActiveUserDraftText().trim().length > 0) return 2;
    return 1;
  }

  function getCaretOffsetsInElement(el) {
    var sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.rangeCount === 0) return null;
    var range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return null;

    var preRange = range.cloneRange();
    preRange.selectNodeContents(el);
    preRange.setEnd(range.startContainer, range.startOffset);
    var start = preRange.toString().length;
    var selectedText = range.toString();
    var end = start + selectedText.length;
    return { start: start, end: end, selectedText: selectedText };
  }

  function updateLiveMetricsDom(container) {
    var rangeSpec = window.KGAB.ESSAY_RANGE || { min: 1200, max: 1500 };
    var chars = getTotalManuscriptChars();
    var isOpt = chars >= rangeSpec.min && chars <= rangeSpec.max;

    var charEl = container.querySelector("#metric-char-count");
    if (charEl) {
      charEl.textContent = chars.toLocaleString() + "자";
      charEl.style.color = chars > 0 ? (isOpt ? "var(--emerald-600)" : "var(--gold-700)") : "var(--navy-900)";
    }
    var charSub = container.querySelector("#metric-char-sub");
    if (charSub) {
      charSub.textContent = chars > 0 ? (isOpt ? "✓ 1,200~1,500자 적정" : (chars < rangeSpec.min ? "목표까지 " + (rangeSpec.min - chars) + "자 부족" : "권장 1,200~1,500자")) : "표준 1,200~1,500자";
    }
    var msChar = container.querySelector("#manuscript-char-count");
    if (msChar) msChar.textContent = chars.toLocaleString() + "자";

    var expandBtn = container.querySelector("#expand-more-btn");
    if (expandBtn) {
      expandBtn.textContent = "📖 1,200~1,500자 분량으로 더 확장하기 (현재 " + chars.toLocaleString() + "자)";
    }

    var resolved = getResolvedParaCount();
    var total = state.paragraphs.length;
    var rpEl = container.querySelector("#metric-para-count");
    if (rpEl) {
      rpEl.textContent = total > 0 ? (resolved + " / " + total) : "0 / 0";
      rpEl.style.color = total > 0 && resolved === total ? "var(--emerald-600)" : "var(--redpen-600)";
    }

    /* Live reveal/update of Added-Text Proofread Alert Banner without re-rendering */
    var alertHost = container.querySelector("#proofread-alert-host");
    if (alertHost && state.paragraphs.length > 0) {
      var info = getUnproofreadInfo();
      if (info.hasUnproofread) {
        alertHost.innerHTML = renderProofreadAlertHtml(info);
        var btn = alertHost.querySelector("#proofread-all-added-btn");
        if (btn) btn.addEventListener("click", function () { runProofreadAllAdded(container); });
      } else {
        alertHost.innerHTML = "";
      }
    }
  }

  function updateParagraphLiveBadgesDom(container, block) {
    var statusBadgeEl = container.querySelector('[data-para-status-badge="' + block.id + '"]');
    if (statusBadgeEl && block.status === "edited") {
      statusBadgeEl.className = "badge badge-emerald";
      statusBadgeEl.textContent = "✓ 직접 수정 완료";
    }
    var saveBadgeEl = container.querySelector('[data-save-badge="' + block.id + '"]');
    if (saveBadgeEl) {
      saveBadgeEl.className = "save-status-badge";
      saveBadgeEl.textContent = formatSaveBadgeText(block.savedAt);
    }
    var lenEl = container.querySelector('[data-para-len="' + block.id + '"]');
    if (lenEl) {
      lenEl.textContent = (block.currentText || "").length + "자";
    }
    var cardEl = container.querySelector('.rp-para-card[data-para-id="' + block.id + '"]');
    if (cardEl && block.status === "edited") {
      cardEl.classList.remove("status-pending", "status-accepted", "status-kept");
      cardEl.classList.add("status-edited");
    }
  }

  function updateTitlesFromBody(weekObj, fullText) {
    var candidates = getEngine().generateTitlesFromContent(weekObj, fullText);
    state.titleCandidates = candidates;
    if (!state.titleUserEdited) {
      state.essayTitle = candidates[0] ? candidates[0].title : "";
      state.showTitleSuggestions = true;
    } else {
      state.showTitleSuggestions = false;
    }
  }

  function renderProofreadAlertHtml(info) {
    if (!info || !info.hasUnproofread) return "";
    var totalIssues = info.report && info.report.summary ? info.report.summary.totalChanges : 0;
    var detailText = totalIssues > 0
      ? "오탈자·어벽·반복어·문맥 보정 대상 " + totalIssues + "건이 감지되었습니다."
      : "새로 추가·수정된 문장의 오탈자와 문맥을 한 번에 점검할 수 있습니다.";
    return (
      '<div class="proofread-alert-banner" id="unproofread-banner">' +
      '  <div>' +
      '    <span class="badge badge-gold">🔍 새로 추가·수정된 문장 감지됨</span>' +
      '    <strong style="margin-left:6px; font-size:0.92rem; color:var(--navy-900);">' + escapeHtml(detailText) + '</strong>' +
      '  </div>' +
      '  <button type="button" class="btn btn-primary btn-sm" id="proofread-all-added-btn">✨ 새로 추가된 문장 포함 전체 오탈자·문맥 다듬기</button>' +
      '</div>'
    );
  }

  function renderExpandLoopBannerHtml(chars) {
    var rangeSpec = window.KGAB.ESSAY_RANGE || { min: 1200, max: 1500 };
    var pct = Math.min(100, Math.round((chars / rangeSpec.min) * 100));
    var isReached = chars >= rangeSpec.min;
    var remaining = Math.max(0, rangeSpec.min - chars);
    var hasGemini = Boolean(getGeminiApiKey());

    return (
      '<div class="expand-loop-banner" id="expand-more-banner">' +
      '  <div class="expand-loop-top">' +
      '    <div>' +
      '      <span class="badge ' + (isReached ? "badge-emerald" : "badge-navy") + '">' +
      (isReached ? "✓ 1,200~1,500자 출판 표준 분량 달성" : "📏 출판 표준 1,200~1,500자 목표 달성 가이드") +
      '      </span>' +
      '      <strong style="display:block; margin-top:5px; font-size:0.98rem; color:var(--navy-900);">' +
      (isReached
        ? "현재 공백 포함 " + chars.toLocaleString() + "자로 신국판 1편 표준 분량을 충족했습니다!"
        : "현재 " + chars.toLocaleString() + "자입니다. 약 " + remaining.toLocaleString() + "자만 더 채우면 1,200~1,500자 한 편이 완성됩니다!") +
      '      </strong>' +
      '    </div>' +
      '    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
      '      <button type="button" class="btn btn-ghost btn-sm" id="open-gemini-settings-btn">' +
      (hasGemini ? "🔑 Gemini API 연결됨" : "🔑 Gemini API 연동 (선택)") +
      '      </button>' +
      (!isReached
        ? '<button type="button" class="btn btn-primary" id="expand-more-btn">📖 1,200~1,500자 분량으로 더 확장하기 (현재 ' + chars.toLocaleString() + '자)</button>'
        : '') +
      '    </div>' +
      '  </div>' +
      '  <div class="expand-gauge-track"><div class="expand-gauge-fill ' + (isReached ? "optimal" : "") + '" style="width:' + pct + '%;"></div></div>' +
      '</div>'
    );
  }

  function renderSupplementCardHtml(weekObj, chars) {
    var rangeSpec = window.KGAB.ESSAY_RANGE || { min: 1200, max: 1500 };
    if (chars >= rangeSpec.min) return "";

    var fullText = state.paragraphs.map(function (p) { return p.currentText; }).join(" ");
    var supQuestions = getEngine().getSupplementaryQuestions(weekObj, fullText);
    var activeIdx = state.activeSupplementIdx;
    var activeQ = activeIdx !== null && supQuestions[activeIdx] ? supQuestions[activeIdx] : null;
    var isRecSup = state.isRecording && state.recordingTarget && state.recordingTarget.type === "supplement";

    return (
      '<div class="supplement-card" id="supplement-card">' +
      '  <span class="badge badge-gold">✨ 원클릭 분량 보충 가이드</span>' +
      '  <h3 style="margin:6px 0 4px; font-size:1.12rem; color:var(--navy-900);">💡 이 질문을 클릭해 한 줄만 더 답하면 1,300자가 완성됩니다</h3>' +
      '  <p style="margin:0; font-size:0.86rem; color:var(--ink-700);">재료가 조금 부족할 때는 아래 질문 중 하나를 눌러 짧게 한두 문장만 보태 보세요. 기존 본문 문맥에 자연스럽게 녹여 1,200~1,500자로 완성해 드립니다.</p>' +
      '  <div class="supplement-q-list">' +
      supQuestions.map(function (sq, idx) {
        return (
          '<button type="button" class="supplement-q-btn ' + (activeIdx === idx ? "active" : "") + '" data-sup-q-idx="' + idx + '">' +
          '  <small>' + escapeHtml(sq.tag) + ' · 클릭해서 답하기</small>' +
          '  <strong>Q. ' + escapeHtml(sq.question) + '</strong>' +
          '</button>'
        );
      }).join("") +
      '  </div>' +
      (activeQ
        ? '<div class="supplement-answer-panel">' +
          '  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:8px;">' +
          '    <strong style="font-size:0.9rem; color:var(--navy-900);">✍️ 선택 질문: ' + escapeHtml(activeQ.question) + '</strong>' +
          '    <button type="button" class="mic-btn mic-btn-xs ' + (isRecSup ? "recording" : "") + '" id="sup-mic-btn">' +
          (isRecSup ? "⏹️ 말하기 중지" : "🎙️ 말로 답하기") +
          '    </button>' +
          '  </div>' +
          '  <textarea id="supplement-answer-input" class="form-control" rows="2" style="width:100%; font-size:0.95rem;" placeholder="한 줄만 편하게 입력하거나 말씀해 주세요. (예: 그때 어머니 손이 유난히 따뜻했던 기억이 아직도 납니다.)">' + escapeHtml(state.supplementAnswer) + '</textarea>' +
          '  <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px; flex-wrap:wrap;">' +
          '    <button type="button" class="btn btn-ghost btn-sm" id="cancel-supplement-btn">닫기</button>' +
          '    <button type="button" class="btn btn-primary" id="apply-supplement-btn">✨ 본문에 녹여 1,300자로 확장하기</button>' +
          '  </div>' +
          '</div>'
        : "") +
      '</div>'
    );
  }

  function renderTitleEditorCardHtml(weekObj) {
    var hasCandidates = state.titleCandidates && state.titleCandidates.length > 0;
    var placeholder = weekObj.week + "주차 원고 제목 입력 (미입력 시 확장·다듬기 후 본문 맞춤 제목 자동 추천)";

    var chipsToRender = [];
    if (hasCandidates) {
      if (!state.titleUserEdited) {
        chipsToRender = state.titleCandidates.filter(function (c) {
          return c.title !== state.essayTitle;
        });
      } else if (state.showTitleSuggestions) {
        chipsToRender = state.titleCandidates;
      }
    }

    return (
      '<div class="title-editor-card">' +
      '  <div class="title-editor-top">' +
      '    <label for="manuscript-title-input" style="font-size:0.9rem; font-weight:800; color:var(--navy-900);">🏷️ 원고 제목 (클릭하여 직접 수정 가능)</label>' +
      '    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
      (state.titleUserEdited
        ? '<span class="badge badge-emerald" id="title-status-badge">✓ 직접 입력한 제목 보호됨</span>'
        : (hasCandidates
          ? '<span class="badge badge-gold" id="title-status-badge">✨ 본문 맞춤 1순위 자동 반영됨</span>'
          : '<span class="badge badge-navy" id="title-status-badge">기본 안내 상태</span>')) +
      (state.lastSavedAt
        ? '<span class="save-status-badge" id="title-save-badge">' + escapeHtml(formatSaveBadgeText(state.lastSavedAt)) + '</span>'
        : "") +
      '    </div>' +
      '  </div>' +
      '  <input id="manuscript-title-input" type="text" class="title-input-field" placeholder="' + escapeHtml(placeholder) + '" value="' + escapeHtml(state.essayTitle) + '">' +

      (hasCandidates
        ? '<div class="title-suggestions-wrap">' +
          (state.titleUserEdited
            ? '<div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">' +
              '  <span style="font-size:0.82rem; color:var(--ink-500);">저자님이 직접 입력하신 제목을 보호하고 있습니다.</span>' +
              '  <button type="button" class="btn btn-outline btn-sm" id="toggle-title-suggestions-btn">' +
              (state.showTitleSuggestions ? "▲ 본문 맞춤 제목 제안 접기" : "💡 본문 맞춤 제목 제안 보기 (3종)") +
              '  </button>' +
              '</div>'
            : '<div style="font-size:0.82rem; font-weight:700; color:var(--navy-800);">💡 본문 핵심 내용으로 만든 다른 추천 제목 (클릭 시 즉시 적용)</div>') +
          (chipsToRender.length > 0
            ? '<div class="title-chip-grid">' +
              chipsToRender.map(function (cand) {
                var isApplied = cand.title === state.essayTitle;
                return (
                  '<button type="button" class="title-suggest-chip ' + (isApplied ? "applied" : "") + '" data-apply-title="' + escapeHtml(cand.title) + '">' +
                  '  <small>' + escapeHtml(cand.badge) + ' · ' + escapeHtml(cand.desc) + '</small>' +
                  '  <strong>' + escapeHtml(cand.title) + '</strong>' +
                  '</button>'
                );
              }).join("") +
              '</div>'
            : "") +
          '</div>'
        : "") +
      '</div>'
    );
  }

  function renderElementDetectorHtml(text) {
    var el = detectThreeElements(text);
    var piiTypes = [];
    if (el.hasPhone) piiTypes.push("전화번호");
    if (el.hasAddress) piiTypes.push("상세 주소");
    return (
      '<span class="el-pill ' + (el.fact ? "met" : "") + '">' + (el.fact ? "✓" : "○") + ' 사건 기억</span>' +
      '<span class="el-pill ' + (el.sensory ? "met" : "") + '">' + (el.sensory ? "✓" : "○") + ' 오감 기억</span>' +
      '<span class="el-pill ' + (el.emotion ? "met" : "") + '">' + (el.emotion ? "✓" : "○") + ' 마음 감정</span>' +
      (el.pii
        ? '<span class="badge badge-yellow-warn">⚠️ 개인정보(' + piiTypes.join("·") + ') 감지됨</span>'
        : '<span class="badge badge-emerald">✓ 개인정보(전화·주소) 안전 확인됨</span>') +
      (el.pii
        ? '<div class="privacy-yellow-alert" role="alert">' +
          '  <strong>🛡️ 개인정보 보호 알림 (' + piiTypes.join(" · ") + ' 감지됨)</strong>' +
          '  <span>책으로 출간되거나 공유될 때 저자님의 안전을 위해 전화번호나 상세 주소(동·호수·번지)는 지우시거나 동네 이름까지만 적어 주시는 것이 안전합니다.</span>' +
          '</div>'
        : "")
    );
  }

  function renderTenWeekBookMapHtml() {
    var list = window.KGAB.curriculumData || [];
    var completedCount = 0;
    var itemsHtml = list.map(function (w) {
      var isCurrent = w.week === state.selectedWeek;
      var rec = isCurrent
        ? {
            paragraphs: state.paragraphs,
            integratedDraftText: getActiveUserDraftText(),
            finalSavedAt: state.finalSavedAt
          }
        : readWeekRecord(w.week);

      var pChars = Array.isArray(rec.paragraphs) && rec.paragraphs.length > 0
        ? rec.paragraphs.map(function (p) { return (p.currentText || "").trim(); }).join("").length
        : String(rec.integratedDraftText || "").trim().length;
      var isDone = Boolean(rec.finalSavedAt || pChars >= 1000);
      var isInProgress = !isDone && pChars > 0;
      if (isDone) completedCount += 1;

      var statusClass = isDone ? "stamp-done" : (isInProgress ? "stamp-progress" : "stamp-empty");
      var stampText = isDone ? "🏆 완료" : (isInProgress ? "✍️ " + pChars + "자" : "○ 대기");
      var shortTitle = String(w.title || "").split(":")[0].trim();

      return (
        '<button type="button" class="book-map-stamp ' + statusClass + (isCurrent ? " is-current" : "") + '" data-bookmap-week="' + w.week + '" title="' + w.week + '주차 ' + escapeHtml(w.title) + '">' +
        '  <span class="book-map-wk">' + w.week + '주</span>' +
        '  <strong class="book-map-ttl">' + escapeHtml(shortTitle) + '</strong>' +
        '  <span class="book-map-status">' + stampText + '</span>' +
        '</button>'
      );
    }).join("");

    return (
      '<section class="card book-map-card" id="ten-week-book-map" aria-label="1~10주 나의 책 집필 지도">' +
      '  <div class="book-map-head">' +
      '    <div>' +
      '      <span class="badge badge-gold">🗺️ 나의 한 권 집필 지도</span>' +
      '      <strong style="margin-left:8px; font-size:1.02rem; color:var(--navy-900);">1~10주 나의 책 집필 지도 (주차별 완료 스탬프)</strong>' +
      '    </div>' +
      '    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '      <span class="badge badge-emerald">완료 스탬프 ' + completedCount + ' / 10주</span>' +
      '      <span class="studio-autosave-pill" id="studio-autosave-pill">✓ 방금 자동 저장됨</span>' +
      '    </div>' +
      '  </div>' +
      '  <div class="book-map-grid">' + itemsHtml + '</div>' +
      '</section>'
    );
  }

  function renderEmotionalSafetyCardHtml(weekObj) {
    var nextWeek = weekObj.week < 10 ? weekObj.week + 1 : 1;
    return (
      '<div class="emotional-safety-card" role="note" aria-label="정서 안전 안내">' +
      '  <div class="emotional-safety-body">' +
      '    <span class="emotional-safety-icon" aria-hidden="true">🤍</span>' +
      '    <div>' +
      '      <strong>저자님의 마음을 먼저 살피는 정서 안전 안내</strong>' +
      '      <p style="margin:3px 0 0;">마음이 무거운 기억은 억지로 꺼내지 않으셔도 됩니다. 오늘 다룰 수 있는 만큼만 적거나 다른 주제로 건너뛰셔도 좋습니다.</p>' +
      '    </div>' +
      '  </div>' +
      '  <button type="button" class="btn btn-outline btn-sm" id="skip-to-other-week-btn" data-skip-week="' + nextWeek + '">🌿 다른 주제로 건너뛰기 (' + nextWeek + '주차)</button>' +
      '</div>'
    );
  }

  function buildPaperBookPreviewData(weekObj) {
    var w = weekObj || getWeekObj();
    var title = getEffectiveTitle(w);
    var author = getEffectiveAuthorName();
    var bodyParas = state.paragraphs.length > 0
      ? state.paragraphs.map(function (p) { return (p.currentText || "").trim(); }).filter(Boolean)
      : String(getActiveUserDraftText() || "").split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean);
    var totalChars = bodyParas.join("").length;
    var estPages = totalChars > 0 ? Math.max(1, Math.ceil(totalChars / 650)) : 0;
    return {
      week: w.week,
      weekTitle: w.title,
      title: title,
      author: author,
      paragraphs: bodyParas,
      totalChars: totalChars,
      estPages: estPages
    };
  }

  function renderLivePaperBookPreviewHtml(weekObj) {
    var info = buildPaperBookPreviewData(weekObj);
    var previewParas = info.paragraphs.slice(0, 3);
    return (
      '<div class="card live-book-preview-card" id="live-paper-book-card">' +
      '  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">' +
      '    <span class="badge badge-gold">시리즈 01·02·03 단행본 판형</span>' +
      '    <span style="font-size:0.76rem; font-weight:700; color:var(--emerald-700);" id="live-book-pages-badge">' + (info.estPages > 0 ? ("약 " + info.estPages + "쪽 분량 쌓이는 중") : "첫 문장을 기다리는 중") + '</span>' +
      '  </div>' +
      '  <h3 style="margin-top:8px; font-size:1.08rem; color:var(--navy-900);">📖 내 종이책 한 페이지 미리보기</h3>' +
      '  <p style="font-size:0.8rem; color:var(--ink-500); margin:3px 0 10px;">저자님이 적으신 글이 실제 신국판(152×225mm) 종이책 한 페이지로 차곡차곡 쌓이는 모습입니다.</p>' +
      '  <div class="paper-book-sheet" id="live-paper-book-sheet">' +
      '    <div class="paper-book-running-head"><span>제' + info.week + '장 · ' + escapeHtml(info.weekTitle.split(":")[0].trim()) + '</span><span>' + escapeHtml(info.author) + ' 지음</span></div>' +
      '    <h4 class="paper-book-chapter-title" id="live-book-title">' + escapeHtml(info.title) + '</h4>' +
      '    <div class="paper-book-body" id="live-book-body">' +
      (previewParas.length > 0
        ? previewParas.map(function (p) { return '<p>' + escapeHtml(p) + '</p>'; }).join("") +
          (info.paragraphs.length > 3 ? '<div class="paper-book-more">… 외 ' + (info.paragraphs.length - 3) + '문단 이어짐 (총 ' + info.totalChars.toLocaleString() + '자)</div>' : '')
        : '<p class="paper-book-empty">왼쪽에서 질문에 답하시거나 마이크로 한 문장만 말씀해 보시면, 이곳 종이책 페이지에 저자님의 이야기가 인쇄되듯 바로 나타납니다.</p>') +
      '    </div>' +
      '    <div class="paper-book-folio">— ' + (info.week * 12) + ' —</div>' +
      '  </div>' +
      '  <div class="live-book-actions" style="display:flex; flex-direction:column; gap:14px; margin-top:14px;">' +
      '    <button type="button" class="btn btn-gold btn-sm" id="save-family-letter-btn" style="width:100%;">🖼️ 가족에게 보낼 예쁜 편지 그림 저장</button>' +
      '    <button type="button" class="btn btn-kakao-share btn-sm" id="share-kakao-btn" style="width:100%;">💌 카카오톡으로 바로 보내기</button>' +
      '    <button type="button" class="btn btn-primary btn-sm" id="print-large-16pt-btn" style="width:100%;">🖨️ 수업 지참용 큰 글씨(16pt) 인쇄하기</button>' +
      '    <button type="button" class="btn btn-outline btn-sm" id="sidebar-pod-preview-btn" style="width:100%;">📖 책 표지·펼침면 전체 미리보기</button>' +
      '  </div>' +
      '</div>'
    );
  }

  function updateLivePaperBookDom() {
    if (typeof document === "undefined") return;
    var bodyEl = document.getElementById("live-book-body");
    var titleEl = document.getElementById("live-book-title");
    var pagesEl = document.getElementById("live-book-pages-badge");
    if (!bodyEl) return;
    var info = buildPaperBookPreviewData(getWeekObj());
    var previewParas = info.paragraphs.slice(0, 3);
    if (titleEl) titleEl.textContent = info.title;
    if (pagesEl) pagesEl.textContent = info.estPages > 0 ? ("약 " + info.estPages + "쪽 분량 쌓이는 중") : "첫 문장을 기다리는 중";
    bodyEl.innerHTML = previewParas.length > 0
      ? previewParas.map(function (p) { return "<p>" + escapeHtml(p) + "</p>"; }).join("") +
        (info.paragraphs.length > 3 ? '<div class="paper-book-more">… 외 ' + (info.paragraphs.length - 3) + '문단 이어짐 (총 ' + info.totalChars.toLocaleString() + '자)</div>' : "")
      : '<p class="paper-book-empty">왼쪽에서 질문에 답하시거나 마이크로 한 문장만 말씀해 보시면, 이곳 종이책 페이지에 저자님의 이야기가 인쇄되듯 바로 나타납니다.</p>';
  }

  function saveFamilyLetterImage() {
    var info = buildPaperBookPreviewData(getWeekObj());
    if (info.paragraphs.length === 0) {
      window.KGAB.app.toast("편지 그림으로 만들 원고가 아직 없습니다. 먼저 이야기를 적어 주세요.", "red");
      return;
    }

    var dataUrl = "";
    try {
      if (typeof document !== "undefined") {
        var canvas = document.createElement("canvas");
        canvas.width = 1080;
        canvas.height = 1440;
        var ctx = canvas.getContext ? canvas.getContext("2d") : null;
        if (ctx) {
          /* Warm Hanji Paper Background */
          ctx.fillStyle = "#FAF5EB";
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          /* Outer & Inner Gold Editorial Frames */
          ctx.strokeStyle = "#B8862D";
          ctx.lineWidth = 10;
          ctx.strokeRect(42, 42, canvas.width - 84, canvas.height - 84);
          ctx.strokeStyle = "#DFC48C";
          ctx.lineWidth = 3;
          ctx.strokeRect(64, 64, canvas.width - 128, canvas.height - 128);

          /* Top Header */
          ctx.fillStyle = "#8E651C";
          ctx.font = "700 28px 'Noto Sans KR', sans-serif";
          ctx.fillText("💌 사랑하는 가족에게 보내는 나의 한 페이지 · K-GAB", 104, 138);

          ctx.fillStyle = "#1B2A4A";
          ctx.font = "700 46px 'Noto Serif KR', serif";
          var titleLines = [];
          var tChars = info.title.split("");
          var tBuf = "";
          tChars.forEach(function (ch) {
            if (ctx.measureText(tBuf + ch).width > 860) {
              titleLines.push(tBuf);
              tBuf = ch;
            } else {
              tBuf += ch;
            }
          });
          if (tBuf) titleLines.push(tBuf);
          var y = 212;
          titleLines.slice(0, 2).forEach(function (line) {
            ctx.fillText(line, 104, y);
            y += 62;
          });

          ctx.strokeStyle = "#C0392B";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(104, y + 6);
          ctx.lineTo(220, y + 6);
          ctx.stroke();

          /* Body Paragraphs (wrapped nicely for senior readability) */
          y += 64;
          ctx.fillStyle = "#2A2724";
          ctx.font = "500 32px 'Noto Serif KR', serif";
          var maxY = 1230;
          var fullBody = info.paragraphs.join("\n\n");
          var bodyParas = fullBody.split("\n");
          for (var pi = 0; pi < bodyParas.length; pi++) {
            var para = bodyParas[pi].trim();
            if (!para) {
              y += 26;
              continue;
            }
            var buf = "";
            for (var ci = 0; ci < para.length; ci++) {
              var c = para[ci];
              if (ctx.measureText(buf + c).width > 868) {
                if (y <= maxY) ctx.fillText(buf, 104, y);
                y += 52;
                buf = c;
                if (y > maxY) break;
              } else {
                buf += c;
              }
            }
            if (buf && y <= maxY) {
              ctx.fillText(buf, 104, y);
              y += 52;
            }
            if (y > maxY) break;
          }

          /* Signature Footer */
          ctx.strokeStyle = "#DFC48C";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(104, 1278);
          ctx.lineTo(976, 1278);
          ctx.stroke();

          var todayStr = new Date().toLocaleDateString("ko-KR");
          ctx.fillStyle = "#1B2A4A";
          ctx.font = "700 34px 'Noto Serif KR', serif";
          ctx.fillText(info.author + " 드림", 104, 1338);
          ctx.fillStyle = "#69625A";
          ctx.font = "500 24px 'Noto Sans KR', sans-serif";
          ctx.fillText(todayStr + " · 제" + info.week + "장 " + info.weekTitle.split(":")[0].trim(), 560, 1338);

          dataUrl = canvas.toDataURL("image/png");
        }
      }
    } catch (e) {}

    var fileName = "KGAB_가족편지_" + info.week + "주차_" + info.author + ".png";
    if (dataUrl) {
      try {
        var dl = document.createElement("a");
        dl.href = dataUrl;
        dl.download = fileName;
        if (document.body) {
          document.body.appendChild(dl);
          dl.click();
          document.body.removeChild(dl);
        }
      } catch (err) {}
    }

    var previewHtml =
      '<p style="font-size:0.9rem; color:var(--ink-700); margin-bottom:12px;">가족에게 카카오톡이나 문자로 바로 보내실 수 있는 <strong>예쁜 한지 편지 그림(PNG)</strong>을 만들었습니다. 스마트폰에서는 아래 그림을 <strong>길게 눌러 [이미지 저장]</strong>하셔도 됩니다.</p>' +
      (dataUrl
        ? '<div style="text-align:center; background:var(--bg-paper); padding:12px; border-radius:12px; border:1px solid var(--border-subtle);"><img src="' + dataUrl + '" alt="가족에게 보낼 예쁜 편지 그림" style="max-width:100%; max-height:420px; border-radius:8px; box-shadow:var(--shadow-md);"></div>'
        : '<div class="paper-book-sheet"><h4 class="paper-book-chapter-title">' + escapeHtml(info.title) + '</h4><div class="paper-book-body">' + info.paragraphs.slice(0, 3).map(function (p) { return "<p>" + escapeHtml(p) + "</p>"; }).join("") + '</div><div class="paper-book-folio">' + escapeHtml(info.author) + ' 드림</div></div>') +
      '<div style="display:flex; justify-content:flex-end; gap:14px; flex-wrap:wrap; margin-top:14px;">' +
      (dataUrl ? '<a href="' + dataUrl + '" download="' + escapeHtml(fileName) + '" class="btn btn-gold">💾 편지 그림 다시 저장 (.png)</a>' : '') +
      '  <button type="button" class="btn btn-kakao-share" id="modal-share-kakao-btn">💌 카카오톡으로 바로 보내기</button>' +
      '  <button type="button" class="btn btn-primary" onclick="window.KGAB.app.closeModal()">확인</button>' +
      '</div>';

    window.KGAB.app.openModal("🖼️ 가족에게 보낼 예쁜 편지 그림", previewHtml, false);
    var modalKakaoBtn = document.getElementById("modal-share-kakao-btn");
    if (modalKakaoBtn) {
      modalKakaoBtn.addEventListener("click", shareManuscriptToKakao);
    }
    window.KGAB.app.toast("🖼️ 가족에게 보낼 예쁜 편지 그림을 준비했습니다!", "emerald");
  }

  function shareManuscriptToKakao() {
    var info = buildPaperBookPreviewData(getWeekObj());
    if (info.paragraphs.length === 0) {
      window.KGAB.app.toast("공유할 원고가 아직 없습니다. 먼저 이야기를 적어 주세요.", "red");
      return;
    }

    var snippet = info.paragraphs.join("\n\n");
    if (snippet.length > 600) {
      snippet = snippet.slice(0, 600) + "…";
    }
    var shareText =
      "💌 [" + info.author + " 저자님의 자서전 한 페이지]\n\n" +
      "제목: " + info.title + "\n" +
      "(" + info.week + "주차 · " + info.weekTitle + ")\n\n" +
      snippet + "\n\n" +
      "— K-GAB 살아있는 AI 자서전 교과서 (https://helioschung.github.io/k-gab-autobiography-biz/03_플랫폼_MVP/)";

    if (typeof navigator !== "undefined" && navigator.share) {
      navigator.share({
        title: info.title + " — " + info.author + " 자서전",
        text: shareText
      }).then(function () {
        window.KGAB.app.toast("💌 가족에게 보낼 공유 창을 열었습니다!", "emerald");
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        copyTextWithFallback(shareText, "💌 카카오톡에 바로 붙여넣을 수 있도록 편지 글을 복사했습니다!");
      });
      return;
    }

    copyTextWithFallback(shareText, "💌 카카오톡에 바로 붙여넣을 수 있도록 편지 글을 복사했습니다!");
  }

  function printLarge16ptSheet() {
    var info = buildPaperBookPreviewData(getWeekObj());
    if (info.paragraphs.length === 0) {
      window.KGAB.app.toast("인쇄할 원고가 아직 없습니다. 먼저 질문에 답하시거나 이야기를 적어 주세요.", "red");
      return;
    }
    var sheet = document.getElementById("kgab-16pt-print-sheet");
    if (!sheet && typeof document !== "undefined" && document.body) {
      sheet = document.createElement("div");
      sheet.id = "kgab-16pt-print-sheet";
      sheet.className = "print-only-sheet";
      document.body.appendChild(sheet);
    }
    if (sheet) {
      sheet.innerHTML =
        '<div style="font-size:12pt; color:#555; margin-bottom:8pt;">K-GAB 내 삶의 열 가지 무늬 · ' + info.week + '주차 (' + escapeHtml(info.weekTitle) + ')</div>' +
        '<h1>' + escapeHtml(info.title) + '</h1>' +
        '<div style="font-size:13pt; font-weight:700; margin-bottom:18pt; padding-bottom:10pt; border-bottom:1px solid #999;">저자: ' + escapeHtml(info.author) + ' · 분량: ' + info.totalChars.toLocaleString() + '자 (수업 지참용 큰 글씨 16pt)</div>' +
        info.paragraphs.map(function (p) { return "<p>" + escapeHtml(p) + "</p>"; }).join("");
    }
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.add("print-large-16pt");
    }
    if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
    }
    setTimeout(function () {
      if (typeof document !== "undefined" && document.body) {
        document.body.classList.remove("print-large-16pt");
      }
    }, 600);
    window.KGAB.app.toast("🖨️ 수업 지참용 큰 글씨(16pt) 인쇄 화면을 준비했습니다.", "emerald");
  }

  function renderReferencePanelHtml(weekObj) {
    return (
      '<div class="ref-sample-box ' + (state.showReferencePanel ? "open" : "") + '">' +
      '  <div class="ref-sample-header">' +
      '    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '      <span class="badge badge-gold">읽기 전용 참고 패널</span>' +
      '      <strong style="font-size:0.96rem; color:var(--navy-900);">💡 ' + weekObj.week + '주차 구술 참고 예시 (내 글에 섞이지 않음)</strong>' +
      '    </div>' +
      '    <button type="button" class="btn btn-outline btn-sm" id="toggle-ref-panel-btn" aria-expanded="' + (state.showReferencePanel ? "true" : "false") + '">' +
      (state.showReferencePanel ? "▲ 참고 예시 접기" : "▼ 구술 참고 예시 보기") +
      '    </button>' +
      '  </div>' +
      (state.showReferencePanel
        ? '<div class="ref-sample-body" aria-readonly="true">' +
          '  <p class="ref-sample-notice">※ 이 예시는 어떻게 말하면 좋을지 감을 잡는 <strong>읽기 전용 참고자료</strong>입니다. 마이크 구술이나 본문 저장·첨삭에는 오직 저자님이 직접 말하고 입력한 내용만 기록됩니다.</p>' +
          '  <blockquote class="ref-sample-quote">“' + escapeHtml(weekObj.sampleVoice) + '”</blockquote>' +
          '  <div class="ref-sample-tips">' +
          '    <span>✓ 사건: 언제·어디서 있었던 일인가요?</span>' +
          '    <span>✓ 감각: 그때 냄새·소리·촉감은 어땠나요?</span>' +
          '    <span>✓ 감정: 그 순간 마음속 기분은 어땠나요?</span>' +
          '  </div>' +
          '</div>'
        : "") +
      '</div>'
    );
  }

  function getSeries01SyncMeta(weekNum) {
    var map = (window.KGAB.platformData && window.KGAB.platformData.series01PageMap) || {};
    return map[weekNum] || { chapter: "제" + weekNum + "주", pages: "시리즈 01 교재 수록", worksheet: "활동지 " + weekNum + "-1 ~ " + weekNum + "-4", focus: "10주 생애 회고" };
  }

  function getEnergyProfile25(emotion, energy) {
    var eVal = Math.max(1, Math.min(5, Number(emotion) || 4));
    var gVal = Math.max(1, Math.min(5, Number(energy) || 4));
    var matrix = (window.KGAB.platformData && window.KGAB.platformData.energyMatrix25) || {};
    var key = eVal + "-" + gVal;
    if (matrix[key]) return matrix[key];
    return {
      coordName: "잔잔한 수면의 균형 나침반",
      badgeClass: "badge-emerald",
      empathyDiag: "차분한 호흡으로 나의 이야기를 정직하게 꺼내어 기록할 수 있는 상태입니다.",
      rxPrescription: "1,200~1,500자 표준 완결 · 질문 2개 선택 후 지능형 필사 비서 정돈",
      recommendedWeeks: [1, 2, 4],
      warmupQuestion: "오늘 이 자리에 앉아 가장 먼저 떠오른 따뜻한 기억의 소리나 냄새는 무엇인가요?"
    };
  }

  function renderCoEvolutionBannerHtml(weekObj) {
    var w = weekObj || getWeekObj();
    var meta = getSeries01SyncMeta(w.week);
    var isFolded = Boolean(state.collapsedSections.livingBanner);
    return (
      '<div class="co-evolve-banner living-textbook-banner" id="living-studio-banner" role="region" aria-label="시리즈 01 살아있는 교과서 실시간 동기화 배너">' +
      '  <div class="co-evolve-banner-main">' +
      '    <span class="co-evolve-icon" aria-hidden="true">📘</span>' +
      '    <div class="co-evolve-text">' +
      '      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:' + (isFolded ? "0" : "4px") + ';">' +
      '        <span class="badge badge-navy">시리즈 01 실시간 동기화</span>' +
      '        <span class="badge badge-gold">' + escapeHtml(meta.chapter) + ' · ' + escapeHtml(meta.pages) + ' · ' + escapeHtml(meta.worksheet) + '</span>' +
      '      </div>' +
      (!isFolded
        ? '      <strong>『누구나 쉽게 쓰는 AI 자서전 수업』 살아있는 교과서</strong> — 현재 <strong>' + w.week + '주차 「' + escapeHtml(w.title) + '」</strong> 교재와 웹 체험관이 1:1로 연동되어 있습니다.'
        : '') +
      '    </div>' +
      '  </div>' +
      '  <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '    <button type="button" class="btn btn-outline btn-sm" id="back-to-landing-roadmap-btn">← 10주 로드맵</button>' +
      '    <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-studio-fold="livingBanner">' + (isFolded ? "▼ 배너 펼치기" : "▲ 접어 두기") + '</button>' +
      '  </div>' +
      '</div>'
    );
  }

  function renderEnergyDiagnosisCardHtml() {
    var ed = state.energyDiagnosis || { emotion: 4, energy: 4, diagnosed: false, collapsed: false };
    var isCollapsed = Boolean(state.collapsedSections.energyDiag || ed.collapsed);
    var axes = (window.KGAB.platformData && window.KGAB.platformData.energyAxes) || {};
    var emotionSteps = axes.emotion || [
      { value: 1, short: "꽁꽁 언 새벽" },
      { value: 2, short: "흐린 늦가을" },
      { value: 3, short: "잔잔한 봄호수" },
      { value: 4, short: "따스한 햇살" },
      { value: 5, short: "벅찬 한낮" }
    ];
    var energySteps = axes.energy || [
      { value: 1, short: "방전 직전" },
      { value: 2, short: "느린 걸음" },
      { value: 3, short: "고른 숨결" },
      { value: 4, short: "활기찬 발걸음" },
      { value: 5, short: "솟구치는 힘" }
    ];
    var profile = getEnergyProfile25(ed.emotion, ed.energy);
    var curEmotionObj = emotionSteps[ed.emotion - 1] || emotionSteps[3];
    var curEnergyObj = energySteps[ed.energy - 1] || energySteps[3];
    var dotX = Math.round(((ed.emotion - 1) / 4) * 80 + 10);
    var dotY = Math.round((1 - (ed.energy - 1) / 4) * 80 + 10);

    return (
      '<section class="card energy-diag-card" id="energy-diagnosis-card" aria-label="3분 에너지 좌표 진단 (5×5 25조합)">' +
      '  <div class="energy-diag-header">' +
      '    <div>' +
      '      <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '        <span class="badge badge-emerald">🧭 5×5 (25조합) 3분 점검</span>' +
      '        <strong style="font-size:1.08rem; color:var(--navy-900);">3분 에너지 좌표 진단 — 오늘 나의 생애 에너지 좌표 찾기</strong>' +
      '      </div>' +
      '      <p style="margin:4px 0 0; font-size:0.84rem; color:var(--ink-500);">오늘 마음의 온도(5단계)와 기력(5단계)의 25가지 조합에 맞춰 고유 좌표명, 구술 분량·호흡 처방, 추천 주차, 오감 워밍업 질문을 즉시 처방합니다.</p>' +
      '    </div>' +
      '    <button type="button" class="btn btn-ghost btn-sm section-fold-btn" id="toggle-energy-diag-btn" data-studio-fold="energyDiag">' +
      (isCollapsed ? "▼ 진단 펼치기" : "▲ 접어 두기") +
      '    </button>' +
      '  </div>' +
      (!isCollapsed
        ? '<div class="energy-diag-grid">' +
          '  <div class="energy-controls">' +
          '    <div class="energy-axis-block">' +
          '      <div class="energy-axis-label"><strong>① 오늘 마음의 온도 (5단계)</strong><span>선택: ' + ed.emotion + '단계 · ' + escapeHtml(curEmotionObj.short) + '</span></div>' +
          '      <div class="energy-scale-row" role="group" aria-label="오늘 마음의 온도 5단계 선택">' +
                 emotionSteps.map(function (st) {
                   return '<button type="button" class="energy-scale-btn ' + (ed.emotion === st.value ? "active" : "") + '" data-energy-axis="emotion" data-energy-val="' + st.value + '"><small>' + st.value + '단계</small><span>' + escapeHtml(st.short) + '</span></button>';
                 }).join("") +
          '      </div>' +
          '    </div>' +
          '    <div class="energy-axis-block">' +
          '      <div class="energy-axis-label"><strong>② 오늘의 기력 (5단계)</strong><span>선택: ' + ed.energy + '단계 · ' + escapeHtml(curEnergyObj.short) + '</span></div>' +
          '      <div class="energy-scale-row" role="group" aria-label="오늘의 기력 5단계 선택">' +
                 energySteps.map(function (st) {
                   return '<button type="button" class="energy-scale-btn ' + (ed.energy === st.value ? "active" : "") + '" data-energy-axis="energy" data-energy-val="' + st.value + '"><small>' + st.value + '단계</small><span>' + escapeHtml(st.short) + '</span></button>';
                 }).join("") +
          '      </div>' +
          '    </div>' +
          '    <button type="button" class="btn btn-primary" id="run-energy-diag-btn" style="width:100%;">🧭 좌표 (' + ed.emotion + ',' + ed.energy + ') 진단 기록 저장</button>' +
          '  </div>' +

          '  <div class="energy-visual-result">' +
          '    <div class="energy-quad-map" aria-label="5×5 에너지 좌표 지도">' +
          '      <span class="eq-label eq-tl">깊은 성찰</span>' +
          '      <span class="eq-label eq-tr">벅찬 활력</span>' +
          '      <span class="eq-label eq-bl">안전 쉼터</span>' +
          '      <span class="eq-label eq-br">따스한 쉼</span>' +
          '      <div class="eq-axis-x"></div>' +
          '      <div class="eq-axis-y"></div>' +
          '      <div class="eq-dot" style="left:' + dotX + '%; top:' + dotY + '%;" title="현재 좌표 (' + ed.emotion + ', ' + ed.energy + ')"></div>' +
          '    </div>' +
          '    <div class="energy-result-box" id="energy-result-box">' +
          '      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
          '        <span class="badge ' + escapeHtml(profile.badgeClass || "badge-emerald") + '">좌표 (' + ed.emotion + '×' + ed.energy + ') · ' + escapeHtml(profile.coordName) + '</span>' +
          '      </div>' +
          '      <p style="margin:8px 0 8px; font-size:0.88rem; color:var(--ink-900); line-height:1.6;">' + escapeHtml(profile.empathyDiag) + '</p>' +
          '      <div class="energy-rx-box"><strong>🩺 맞춤형 구술 분량·호흡 처방:</strong> ' + escapeHtml(profile.rxPrescription) + '</div>' +
          '      <div class="energy-warmup-box">' +
          '        <strong>🌿 맞춤 오감 워밍업 질문:</strong>' +
          '        <p style="margin:4px 0 8px; font-size:0.86rem; color:var(--navy-900); font-weight:700;">“' + escapeHtml(profile.warmupQuestion) + '”</p>' +
          '        <button type="button" class="btn btn-outline btn-sm" id="apply-warmup-question-btn" data-warmup-q="' + escapeHtml(profile.warmupQuestion) + '">🎙️ 이 워밍업 질문으로 구술 시작하기</button>' +
          '      </div>' +
          '      <div class="energy-rec-weeks">' +
          '        <span style="font-size:0.78rem; font-weight:800; color:var(--navy-800); width:100%;">🎯 이 컨디션에 어울리는 추천 주차 (클릭 시 즉시 이동):</span>' +
                   (profile.recommendedWeeks || []).map(function (wNum) {
                     var wObj = getWeekObjByNum(wNum);
                     var shortTitle = wObj ? wObj.title.split(":")[0].trim() : (wNum + "주차");
                     return '<button type="button" class="btn ' + (state.selectedWeek === wNum ? "btn-emerald" : "btn-outline") + ' btn-sm" data-energy-goto-week="' + wNum + '">👉 ' + wNum + '주차 · ' + escapeHtml(shortTitle) + '</button>';
                   }).join("") +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          '</div>'
        : '<div style="margin-top:10px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; font-size:0.84rem; color:var(--ink-700);">' +
          '  <span>현재 좌표: <strong style="color:var(--navy-900);">(' + ed.emotion + '×' + ed.energy + ') ' + escapeHtml(profile.coordName) + '</strong> · ' + escapeHtml(curEmotionObj.short) + ' × ' + escapeHtml(curEnergyObj.short) + '</span>' +
          '  <span style="color:var(--emerald-700); font-weight:700;">추천 주차: ' + (profile.recommendedWeeks || []).map(function (n) { return n + "주차"; }).join(" · ") + '</span>' +
          '</div>') +
      '</section>'
    );
  }

  function renderQuestionCompletionChecklistHtml(weekObj, context) {
    var items = buildCompletionChecklistItems();
    var isStep4 = context === "step4";
    var doneCount = items.filter(function (it) {
      return isStep4 ? it.checkedStep4 : (it.statusKey === "written" || it.statusKey === "redpen" || it.checkedStep2);
    }).length;
    var redPenCount = items.filter(function (it) { return it.statusKey === "redpen"; }).length;

    return (
      '<div class="q-completion-checklist" id="question-completion-checklist-' + context + '">' +
      '  <div class="q-completion-head">' +
      '    <div>' +
      '      <strong style="font-size:0.94rem; color:var(--navy-900);">☑ 질문별 완료 체크리스트</strong>' +
      '      <span style="font-size:0.8rem; color:var(--ink-500); margin-left:8px;">' +
      (isStep4
        ? "선택한 질문·추가 이야기별 Red Pen 확정 상태를 한눈에 확인하고 개별 체크할 수 있습니다."
        : "선택한 질문과 추가 이야기의 작성·교정 상태를 실시간으로 확인하고 개별 체크할 수 있습니다.") +
      '      </span>' +
      '    </div>' +
      '    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
      '      <span class="badge badge-navy">' + doneCount + ' / ' + items.length + ' 완료</span>' +
      '      <span class="badge badge-emerald">Red Pen 확정 ' + redPenCount + '건</span>' +
      '    </div>' +
      '  </div>' +
      (items.length === 0
        ? '<p style="margin:0; font-size:0.84rem; color:var(--ink-500);">아래에서 이야기하고 싶은 질문을 1개 이상 체크하면 이곳에 항목별 진행 체크리스트가 표시됩니다.</p>'
        : '<div class="q-completion-grid">' +
          items.map(function (it) {
            var isChecked = isStep4 ? it.checkedStep4 : it.checkedStep2;
            var tagClass = it.statusKey === "redpen" ? "redpen" : (it.statusKey === "written" ? "written" : "empty");
            return (
              '<div class="q-check-pill st-' + it.statusKey + '">' +
              '  <input type="checkbox" data-cl-check="' + escapeHtml(it.key) + '" data-cl-context="' + context + '" ' + (isChecked ? "checked" : "") + ' aria-label="' + escapeHtml(it.label) + ' 완료 체크">' +
              '  <button type="button" class="q-check-jump" data-cl-jump="' + escapeHtml(it.key) + '" data-cl-context="' + context + '" data-cl-para="' + escapeHtml(it.linkedParaId || "") + '" title="' + escapeHtml(it.shortText) + '">' +
              escapeHtml(it.label) +
              '  </button>' +
              '  <span class="q-state-tag ' + tagClass + '">' + escapeHtml(it.statusLabel) + '</span>' +
              '</div>'
            );
          }).join("") +
          '</div>') +
      '</div>'
    );
  }

  function renderCustomQuestionPanelHtml(weekObj) {
    var rev = state.customQuestionReview;
    return (
      '<div class="custom-question-panel" id="custom-question-panel">' +
      '  <div class="custom-question-header">' +
      '    <div>' +
      '      <strong style="font-size:0.98rem; color:var(--navy-900); display:block;">➕ 나만의 새 질문 제안하기</strong>' +
      '      <span style="font-size:0.82rem; color:var(--ink-500);">쓰고 싶은 주제를 자유롭게 적어 보세요. AI가 열린 구술 질문으로 다듬고 10주 중 가장 어울리는 주차에 자동 배치해 드립니다.</span>' +
      '    </div>' +
      '    <span class="badge badge-navy">AI 질문 점검 · 적합 주차 자동 이동</span>' +
      '  </div>' +
      '  <div class="custom-question-input-row">' +
      '    <input type="text" id="custom-question-input" class="form-control" placeholder="예: 첫 월급으로 부모님께 빨간 내복 사 드렸던 이야기 / 비 오는 날 생각나는 어릴 적 기억" value="' + escapeHtml(state.customQuestionDraft) + '">' +
      '    <button type="button" class="btn btn-primary" id="analyze-custom-question-btn">✨ AI 질문 점검 및 적합 주차 배치</button>' +
      '  </div>' +
      (rev
        ? '<div class="custom-question-review-card" id="custom-question-review-card">' +
          '  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
          '    <span class="badge badge-gold">✓ AI 질문 점검 및 적합 주차 판별 완료</span>' +
          '    <span style="font-size:0.8rem; color:var(--ink-500);">신뢰도: <strong>' + escapeHtml(rev.confidence) + '</strong></span>' +
          '  </div>' +
          '  <div class="custom-question-review-grid">' +
          '    <div class="cq-refined-box">' +
          '      <label for="cq-refined-input" style="display:block; font-size:0.82rem; font-weight:800; color:var(--navy-800); margin-bottom:6px;">📝 보완 추천 질문 (필요하면 직접 수정 가능)</label>' +
          '      <textarea id="cq-refined-input" class="form-control" rows="2" style="width:100%; font-size:0.93rem;">' + escapeHtml(rev.refinedQuestion) + '</textarea>' +
          '      <div style="font-size:0.78rem; color:var(--emerald-700); margin-top:6px;">• ' + escapeHtml((rev.improvements || []).join(" · ")) + '</div>' +
          '    </div>' +
          '    <div class="cq-route-box">' +
          '      <div style="flex:1; min-width:220px;">' +
          '        <strong style="font-size:0.88rem; color:var(--emerald-700); display:block;">🎯 추천 배치 주차: ' + rev.targetWeek + '주차 · ' + escapeHtml(getWeekObjByNum(rev.targetWeek).title) + '</strong>' +
          '        <span style="font-size:0.8rem; color:var(--ink-700);">' + escapeHtml(rev.reason) + '</span>' +
          '      </div>' +
          '      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
          '        <label for="cq-target-week-select" style="font-size:0.78rem; font-weight:700; color:var(--navy-800);">주차 선택:</label>' +
          '        <select id="cq-target-week-select" class="qa-swap-select" style="max-width:200px;">' +
          window.KGAB.curriculumData.map(function (w) {
            return '<option value="' + w.week + '" ' + (w.week === rev.targetWeek ? "selected" : "") + '>' + w.week + '주차 · ' + escapeHtml(w.title.split(":")[0].trim()) + '</option>';
          }).join("") +
          '        </select>' +
          '      </div>' +
          '    </div>' +
          '  </div>' +
          '  <div style="display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap;">' +
          '    <button type="button" class="btn btn-ghost btn-sm" id="cancel-custom-question-btn">닫기</button>' +
          '    <button type="button" class="btn btn-emerald" id="confirm-custom-question-btn">✓ 확인 및 해당 주차로 이동 등록</button>' +
          '  </div>' +
          '</div>'
        : "") +
      '</div>'
    );
  }

  function renderExtraStoriesBoxHtml() {
    var list = state.extraStories || [];
    if (list.length === 0) return "";
    return (
      '<div class="extra-stories-box" id="extra-stories-box">' +
      '  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">' +
      '    <strong style="font-size:0.95rem; color:var(--navy-900);">💡 이 주차에 편입된 ‘추가 자유 구술 이야기’ (' + list.length + '건)</strong>' +
      '    <span class="badge badge-gold">4단계 Red Pen 자동 연동됨</span>' +
      '  </div>' +
      list.map(function (st, idx) {
        return (
          '<div class="extra-story-item">' +
          '  <div style="flex:1; min-width:200px;">' +
          '    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:4px;">' +
          '      <span class="source-origin-badge origin-extra">💡 추가 이야기 ' + (list.length > 1 ? (idx + 1) : "") + '</span>' +
          '      <span style="font-size:0.76rem; color:var(--ink-500);">' + escapeHtml(st.reason || (st.fromWeek + "주차 집필 중 자동 분류됨")) + '</span>' +
          '    </div>' +
          '    <div style="font-size:0.9rem; color:var(--ink-900); line-height:1.6;">' + escapeHtml(st.text) + '</div>' +
          '  </div>' +
          '  <button type="button" class="btn btn-ghost btn-sm" data-extra-story-del="' + escapeHtml(st.id) + '">삭제</button>' +
          '</div>'
        );
      }).join("") +
      '</div>'
    );
  }

  function renderSparkStoryWidgetHtml() {
    var isRecSpark = state.isRecording && state.recordingTarget && state.recordingTarget.type === "spark";
    var res = state.sparkStoryResult;
    var isFolded = Boolean(state.collapsedSections.sparkWidget);
    return (
      '<div class="card spark-story-card" id="spark-story-widget">' +
      '  <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">' +
      '    <span class="badge badge-gold">✨ 번뜩이는 기억 즉시 캡처</span>' +
      '    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
      (!isFolded
        ? '    <button type="button" class="mic-btn mic-btn-xs ' + (isRecSpark ? "recording" : "") + '" id="spark-mic-btn">' +
          (isRecSpark ? "⏹️ 중지" : "🎙️ 말로 기록") +
          '    </button>'
        : '') +
      '      <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-studio-fold="sparkWidget">' + (isFolded ? "▼ 펼치기" : "▲ 접기") + '</button>' +
      '    </div>' +
      '  </div>' +
      '  <h3 style="margin-top:8px; font-size:1.05rem; color:var(--navy-900);">💡 떠오른 다른 이야기 즉시 기록</h3>' +
      (!isFolded
        ? '  <p style="margin:4px 0 0; font-size:0.81rem; color:var(--ink-600); line-height:1.55;">지금 주차와 다른 기억이 갑자기 떠올라도 놓치지 마세요. AI가 10개 챕터 중 알맞은 주차의 <strong>추가 자유 구술 이야기</strong>와 <strong>4단계 빨간 펜 3단어 수술 목록</strong>에 자동 등록합니다.</p>' +
          '  <textarea id="spark-story-input" class="spark-story-textarea" placeholder="예: 비 오는 날이면 무릎이 시큰거려서 어머니 파스를 붙여 드리던 기억이 갑자기 떠올랐어요...">' + escapeHtml(state.sparkStoryDraft) + '</textarea>' +
          '  <button type="button" class="btn btn-primary" id="submit-spark-story-btn" style="width:100%; margin-top:10px;">✨ AI 챕터 자동 분류 및 Red Pen 등록</button>' +
          (res
            ? '<div class="spark-result-box" id="spark-result-box">' +
              '  <strong style="display:block; color:var(--emerald-700); margin-bottom:4px;">✓ ' + res.targetWeek + '주차 ‘' + escapeHtml(res.weekTitle) + '’에 자동 편입 완료!</strong>' +
              '  <div style="font-size:0.8rem; color:var(--ink-700); margin-bottom:8px;">' + escapeHtml(res.reason) + ' 해당 주차의 <strong>추가 자유 구술 이야기</strong> 및 <strong>4단계 빨간 펜 교정</strong> 목록에 바로 추가되었습니다.</div>' +
              '  <button type="button" class="btn btn-emerald btn-sm" id="goto-spark-week-btn" data-target-week="' + res.targetWeek + '" data-target-para="' + escapeHtml(res.paraId || "") + '" style="width:100%;">' +
              (res.targetWeek === state.selectedWeek
                ? "🖍️ 4단계 빨간 펜 카드로 바로 이동"
                : "👉 " + res.targetWeek + "주차로 이동해 교정 보기") +
              '  </button>' +
              '</div>'
            : "")
        : '<p style="margin:6px 0 0; font-size:0.8rem; color:var(--ink-500);">접혀 있습니다. 갑자기 다른 시기의 기억이 떠오르면 [▼ 펼치기]를 눌러 즉시 기록하세요.</p>') +
      '</div>'
    );
  }

  function renderSourceOriginBadgeHtml(block) {
    var label = String((block && block.sourceLabel) || "문단");
    var type = (block && block.sourceBadgeType) || "";
    if (!type) {
      if (label.indexOf("추가") !== -1 || (block && block.slotType === "extra-story")) type = "extra";
      else if (label.indexOf("질문") !== -1) type = "question";
      else if (block && ["intro", "sensory", "meaning", "outro", "legacy"].indexOf(block.slotType) !== -1) type = "generated";
      else type = "manual";
    }
    var icon = type === "question" ? "📌" : (type === "extra" ? "💡" : (type === "generated" ? "✨" : "✍️"));
    return '<span class="source-origin-badge origin-' + type + '">' + icon + " " + escapeHtml(label) + '</span>';
  }

  function renderQuestionChecklistHtml(weekObj) {
    var activeQs = state.qa.activeQuestions || [];
    var checkedCount = state.qa.selected.filter(Boolean).length;
    var answeredCount = state.qa.selected.filter(function (sel, idx) {
      return sel && String(state.qa.answers[idx] || "").trim().length > 0;
    }).length;
    var coreCount = weekObj.questions ? weekObj.questions.length : 5;
    var poolCount = weekObj.questionPool ? weekObj.questionPool.length : 5;
    var customCount = state.qa.customQuestions ? state.qa.customQuestions.length : 0;
    var totalPoolCount = coreCount + poolCount + customCount;
    var isFolded = Boolean(state.collapsedSections.questionGuide);

    return (
      '<div class="qa-guide-section">' +
      '  <div class="qa-guide-header">' +
      '    <div>' +
      '      <strong style="font-size:1.05rem; color:var(--navy-900); display:block;">📋 구술 전 질문 선택 & 교체 가이드 (' + weekObj.week + '주차 엄선 ' + (coreCount + poolCount) + '문항: 기본 추천 ' + coreCount + '종 + 심화·오감 교체 ' + poolCount + '종' + (customCount > 0 ? ' + 내 제안 ' + customCount + '종' : '') + ')</strong>' +
      '      <span style="font-size:0.86rem; color:var(--ink-500);">핵심 길잡이 질문 중 <strong>1~2개만 체크</strong>하거나 <strong>전체 체크</strong>해 답할 수 있으며, <strong>[질문 바꾸기 ▾]</strong>로 심화·오감 자극 질문과 즉시 교체할 수 있습니다.</span>' +
      '    </div>' +
      '    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
      '      <span class="badge badge-navy">' + checkedCount + '/' + activeQs.length + '개 선택 · ' + answeredCount + '개 답변</span>' +
      (!isFolded
        ? '      <button type="button" class="btn btn-ghost btn-sm" id="qa-select-all-btn">' + (checkedCount === activeQs.length ? "전체 해제" : "전체 선택 (" + activeQs.length + "개)") + '</button>'
        : '') +
      '      <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-studio-fold="questionGuide">' + (isFolded ? "▼ 질문 가이드 펼치기" : "▲ 접어 두기") + '</button>' +
      '    </div>' +
      '  </div>' +
      (!isFolded
        ? renderQuestionCompletionChecklistHtml(weekObj, "step2") +
          '  <div class="qa-quick-dropdown-bar">' +
          '    <label for="qa-quick-select-dropdown" style="font-size:0.84rem; font-weight:800; color:var(--navy-800); white-space:nowrap;">📌 드롭다운으로 ' + weekObj.week + '주차 10문항 바로 고르기:</label>' +
          '    <select id="qa-quick-select-dropdown" class="form-control qa-quick-dropdown" aria-label="주차별 엄선 10문항 드롭다운 빠른 선택">' +
          '      <option value="">— ' + weekObj.week + '주차 엄선 ' + totalPoolCount + '문항 중 하나를 선택해 바로 열기 —</option>' +
                 activeQs.map(function (q, idx) {
                   var prev = q.length > 42 ? q.slice(0, 42) + "..." : q;
                   return '<option value="active:' + idx + '">[기본 추천 ' + (idx + 1) + '] ' + escapeHtml(prev) + '</option>';
                 }).join("") +
                 (weekObj.questionPool || []).map(function (pq, pIdx) {
                   var prev = pq.length > 42 ? pq.slice(0, 42) + "..." : pq;
                   return '<option value="pool:' + pIdx + '">[심화·오감 ' + (pIdx + 1) + '] ' + escapeHtml(prev) + '</option>';
                 }).join("") +
          '    </select>' +
          '  </div>' +
          '  <div class="qa-list">' +
          activeQs.map(function (q, idx) {
            var isChecked = Boolean(state.qa.selected[idx]);
            var ans = state.qa.answers[idx] || "";
            var isRecThis = state.isRecording && state.recordingTarget && state.recordingTarget.type === "question" && state.recordingTarget.index === idx;
            var swapOptions = getAvailableSwapQuestions(weekObj, idx);
            var isCustom = isCustomQuestionText(q);
            return (
              '<div class="qa-card ' + (isChecked ? "checked" : "") + (ans.trim() ? " answered" : "") + '" id="qa-card-' + idx + '">' +
              '  <div class="qa-card-top-bar">' +
              '    <label class="qa-check-row">' +
              '      <input type="checkbox" class="qa-checkbox" data-q-idx="' + idx + '" ' + (isChecked ? "checked" : "") + '>' +
              '      <div class="qa-question-meta">' +
              '        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:3px;">' +
              '          <span class="qa-q-num">질문 ' + (idx + 1) + '</span>' +
              (isCustom ? '<span class="qa-custom-pill">✨ 내 제안 질문</span>' : "") +
              (ans.trim() ? '<span class="badge badge-emerald">✓ 작성완료 (' + ans.trim().length + '자)</span>' : (isChecked ? '<span class="badge badge-gold">답변 입력 가능</span>' : '<span style="font-size:0.78rem; color:var(--ink-400);">체크하면 답변 입력창이 열립니다</span>')) +
              '        </div>' +
              '        <span class="qa-q-text">' + escapeHtml(q) + '</span>' +
              '      </div>' +
              '    </label>' +
              '    <div class="qa-swap-wrap">' +
              '      <select class="qa-swap-select" data-q-swap="' + idx + '" aria-label="질문 ' + (idx + 1) + ' 심화·오감 질문으로 바꾸기">' +
              '        <option value="">질문 바꾸기 ▾</option>' +
              swapOptions.map(function (opt) {
                var preview = opt.text.length > 34 ? opt.text.slice(0, 34) + "..." : opt.text;
                return '<option value="' + escapeHtml(opt.text) + '">[' + opt.tag + '] ' + escapeHtml(preview) + '</option>';
              }).join("") +
              '      </select>' +
              '    </div>' +
              '  </div>' +
              (isChecked
                ? '<div class="qa-answer-box">' +
                  '  <div class="qa-answer-toolbar">' +
                  '    <button type="button" class="mic-btn mic-btn-sm ' + (isRecThis ? "recording" : "") + '" data-q-mic="' + idx + '">' +
                  (isRecThis ? "⏹️ 말하기 중지 (받아쓰기 중...)" : "🎙️ 질문 " + (idx + 1) + " 말로 답하기") +
                  '    </button>' +
                  '    <button type="button" class="btn btn-ghost btn-sm" data-q-clear="' + idx + '">답변 지우기</button>' +
                  '  </div>' +
                  '  <textarea class="qa-textarea" data-q-input="' + idx + '" rows="3" placeholder="이 질문에 대한 저자님의 기억을 마이크 버튼으로 편하게 말씀하시거나 직접 입력해 주세요.">' + escapeHtml(ans) + '</textarea>' +
                  '</div>'
                : "") +
              '</div>'
            );
          }).join("") +
          '  </div>' +
          renderCustomQuestionPanelHtml(weekObj) +
          renderExtraStoriesBoxHtml()
        : '<div style="margin-top:8px; font-size:0.84rem; color:var(--ink-600);">질문 선택 가이드가 접혀 있습니다. (' + checkedCount + '개 선택 · ' + answeredCount + '개 답변 완료 — 아래 초고 통합 본문에서 바로 작업하거나 [▼ 질문 가이드 펼치기]를 누르세요.)</div>') +
      '</div>'
    );
  }

  function renderCleanReportHtml() {
    var rep = state.lastCleanReport;
    if (!rep) return "";
    var s = rep.stats;
    return (
      '<div class="clean-report-box">' +
      '  <div class="clean-report-top">' +
      '    <div>' +
      '      <span class="badge badge-emerald">🧹 1차 구술 자동 정제 완료</span>' +
      '      <strong style="margin-left:8px; font-size:0.94rem; color:var(--navy-900);">' +
      (s.totalChanges > 0
        ? "간투사 " + s.fillersRemoved + "건 제거 · 반복어 " + s.repeatsCollapsed + "건 통합 · 오탈자/띄어쓰기 " + s.typosFixed + "건 보정"
        : "구술 노이즈가 감지되지 않아 원문 그대로 깔끔하게 유지되었습니다.") +
      '      </strong>' +
      '    </div>' +
      (rep.logs && rep.logs.length > 0
        ? '<button type="button" class="btn btn-ghost btn-sm" id="toggle-clean-details-btn">' + (state.showCleanDetails ? "내역 접기" : "정제 내역 보기 (" + rep.logs.length + ")") + '</button>'
        : "") +
      '  </div>' +
      (state.showCleanDetails && rep.logs && rep.logs.length > 0
        ? '<div class="clean-log-list">' +
          rep.logs.slice(0, 14).map(function (item) {
            return (
              '<span class="clean-log-chip">' +
              '  <strong>' + escapeHtml(item.label) + '</strong>: ' +
              '  <span class="redpen-strike">' + escapeHtml(item.before) + '</span> ➔ ' +
              '  <span class="clean-after">' + escapeHtml(item.after) + '</span>' +
              '</span>'
            );
          }).join("") +
          '</div>'
        : "") +
      '</div>'
    );
  }

  function renderThreeWordSurgeryReportHtml(block) {
    var rep = block && block.surgeryReport;
    if (!rep) return "";
    var c = rep.counts || { "상투적 미화": 0, "기계적 번역투": 0, "허구의 수식": 0 };
    var ops = Array.isArray(rep.operations) ? rep.operations : [];
    var facts = Array.isArray(rep.preservedFacts) ? rep.preservedFacts : [];
    var hasDiff = rep.afterText && rep.afterText !== rep.beforeText;
    return (
      '<div class="surgery-report-panel" data-surgery-report="' + block.id + '" role="region" aria-label="빨간 펜 3단어 수술 비교 리포트">' +
      '  <div class="surgery-report-head">' +
      '    <div>' +
      '      <strong style="font-size:0.94rem; color:var(--redpen-700); display:block;">🖍️ 빨간 펜 3단어 수술 교정 전/후 비교 리포트</strong>' +
      '      <span style="font-size:0.8rem; color:var(--ink-700);">' + escapeHtml(rep.summary) + '</span>' +
      '    </div>' +
      '    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
      '      <span class="badge badge-red">상투적 미화 ' + c["상투적 미화"] + '</span>' +
      '      <span class="badge badge-navy">기계적 번역투 ' + c["기계적 번역투"] + '</span>' +
      '      <span class="badge badge-gold">허구의 수식 ' + c["허구의 수식"] + '</span>' +
      '      <button type="button" class="btn btn-ghost btn-sm" data-surgery-close="' + block.id + '">닫기</button>' +
      '    </div>' +
      '  </div>' +
      (ops.length > 0
        ? '<div class="surgery-ops-list">' +
          ops.map(function (op) {
            return (
              '<div class="surgery-op-item">' +
              '  <span class="surgery-op-cat">' + escapeHtml(op.category) + '</span>' +
              '  <span class="redpen-strike">' + escapeHtml(op.removedWord) + '</span>' +
              '  <span aria-hidden="true">➔</span>' +
              '  <strong style="color:var(--emerald-700);">' + escapeHtml(op.replacedWith) + '</strong>' +
              '  <span class="surgery-op-reason">' + escapeHtml(op.reason) + '</span>' +
              '</div>'
            );
          }).join("") +
          '</div>'
        : '<div style="font-size:0.82rem; color:var(--emerald-700); background:var(--emerald-100); padding:8px 12px; border-radius:8px; margin-top:8px;">✓ 상투적 미화·기계적 번역투·허구의 수식이 없는 담백한 화자 본인의 문장입니다.</div>') +
      (facts.length > 0
        ? '<div class="surgery-facts-bar">' +
          '  <strong>🌿 지켜 낸 저자님의 구체적 사실 · 감각 어휘:</strong>' +
          facts.map(function (f) { return '<span class="surgery-fact-chip">' + escapeHtml(f) + '</span>'; }).join("") +
          '</div>'
        : "") +
      '<div class="dialect-preserve-note">' +
      '  <strong>🗣️ 사투리·입말 보존 원칙:</strong> 저자님 고유의 구수한 사투리와 정겨운 입말은 고치지 않고 소중히 살려 둡니다.' +
      (Array.isArray(rep.preservedDialects) && rep.preservedDialects.length > 0
        ? ' <span class="badge badge-emerald" style="margin-left:6px;">보존됨: ' + escapeHtml(rep.preservedDialects.join(" · ")) + '</span>'
        : '') +
      '</div>' +
      '  <div class="surgery-compare-grid">' +
      '    <div class="surgery-compare-col before">' +
      '      <div class="rp-col-label">교정 전 (AI 초고 · 현 본문)</div>' +
      '      <div class="rp-col-text">' + escapeHtml(rep.beforeText) + '</div>' +
      '    </div>' +
      '    <div class="surgery-compare-col after">' +
      '      <div class="rp-col-label" style="color:var(--emerald-700);">교정 후 (빨간 펜 3단어 수술본)</div>' +
      '      <div class="rp-col-text">' + escapeHtml(rep.afterText) + '</div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="surgery-report-actions">' +
      '    <span style="font-size:0.78rem; color:var(--ink-500);">상투적 미화·기계적 번역투·허구의 수식을 걷어내고 화자의 실제 목소리와 감각을 보존합니다.</span>' +
      (hasDiff
        ? '<button type="button" class="btn btn-redpen btn-sm" data-surgery-apply="' + block.id + '">✓ 3단어 수술 결과 본문에 적용</button>'
        : '<span class="badge badge-emerald">✓ 원문 진정성 확인 완료</span>') +
      '  </div>' +
      '</div>'
    );
  }

  function renderParagraphCardHtml(block, idx, total) {
    var engine = getEngine();
    var isSelected = state.selectedParaId === block.id;
    var isRecInsert = state.isRecording && state.recordingTarget && state.recordingTarget.type === "para-insert" && state.recordingTarget.paraId === block.id;
    var sentences = engine.splitSentences(block.currentText);

    var statusBadgeClass =
      block.status === "accepted" || block.status === "edited"
        ? "badge badge-emerald"
        : block.status === "kept"
          ? "badge badge-navy"
          : "badge badge-red";
    var statusBadgeLabel =
      block.status === "accepted"
        ? "✓ 교정 제안 수락됨"
        : block.status === "kept"
          ? "↩ 원문 유지됨"
          : block.status === "edited"
            ? "✓ 직접 수정 완료"
            : "🖍️ 검토 대기";
    var statusBadge = '<span class="' + statusBadgeClass + '" data-para-status-badge="' + block.id + '">' + statusBadgeLabel + '</span>';

    var diffHtml = engine.buildInlineDiffHtml(block.originalText, block.suggestedText, escapeHtml);
    var suggHighlightHtml = engine.buildSuggestionHighlightHtml
      ? engine.buildSuggestionHighlightHtml(block.originalText, block.suggestedText, escapeHtml)
      : escapeHtml(block.suggestedText);
    var activeSent = state.activeSentenceEdit && state.activeSentenceEdit.paraId === block.id ? state.activeSentenceEdit : null;

    var cleanBadge = "";
    if (block.cleaningStats && block.cleaningStats.totalChanges > 0) {
      cleanBadge = '<span class="badge badge-emerald" title="1차 구술 자동 정제 적용">🧹 1차 정제 ' + block.cleaningStats.totalChanges + '건</span>';
    }

    var saveBadgeText = formatSaveBadgeText(block.savedAt || state.lastSavedAt);

    return (
      '<div class="rp-para-card ' + (isSelected ? "selected" : "") + ' status-' + block.status + '" data-para-id="' + block.id + '">' +
      '  <div class="rp-para-header" data-select-para="' + block.id + '">' +
      '    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '      <button type="button" class="para-select-pill ' + (isSelected ? "active" : "") + '" data-select-para="' + block.id + '">' +
      (isSelected ? "✓ 선택됨 · " : "") + (idx + 1) + '문단' +
      '      </button>' +
      renderSourceOriginBadgeHtml(block) +
      statusBadge +
      cleanBadge +
      (block.needsProofread ? '<span class="badge badge-gold">🔍 교정 검토 대기</span>' : "") +
      '    </div>' +
      '    <span data-para-len="' + block.id + '" style="font-size:0.8rem; color:var(--ink-500);">' + (block.currentText || "").length + '자</span>' +
      '  </div>' +

      (isSelected
        ? '<div class="inline-toolbar" role="toolbar" aria-label="문단 직접 편집 도구">' +
          '  <div class="inline-toolbar-group">' +
          '    <button type="button" class="btn btn-outline btn-sm" data-para-move-up="' + block.id + '" ' + (idx === 0 ? "disabled" : "") + '>↑ 위로</button>' +
          '    <button type="button" class="btn btn-outline btn-sm" data-para-move-down="' + block.id + '" ' + (idx === total - 1 ? "disabled" : "") + '>↓ 아래로</button>' +
          '    <button type="button" class="btn btn-outline btn-sm" data-para-copy="' + block.id + '">📋 복사</button>' +
          '    <button type="button" class="btn btn-outline btn-sm" data-para-recritique="' + block.id + '">✨ 재첨삭</button>' +
          '    <button type="button" class="btn btn-redpen btn-sm" data-para-delete="' + block.id + '">🗑️ 문단 삭제</button>' +
          '  </div>' +
          '  <div class="inline-toolbar-group">' +
          '    <button type="button" class="mic-btn mic-btn-xs ' + (isRecInsert ? "recording" : "") + '" data-para-voice-insert="' + block.id + '">' +
          (isRecInsert ? "⏹️ 음성 삽입 중지" : "🎙️ 커서 위치 음성 삽입") +
          '    </button>' +
          '    <button type="button" class="btn btn-primary btn-sm" data-para-rewrite-sel="' + block.id + '">🖍️ 선택 구간 고쳐쓰기</button>' +
          '  </div>' +
          '</div>'
        : "") +

      '  <div class="rp-compare-wrap">' +
      '    <div class="rp-compare-bar">' +
      '      <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
      '        <strong style="font-size:0.86rem; color:var(--redpen-700);">🖍️ 문단 단위 Red Pen 제안</strong>' +
      '        <span style="font-size:0.78rem; color:var(--ink-500);">(' + escapeHtml((block.diffReasons || []).join(" · ")) + ')</span>' +
      '      </div>' +
      '      <div class="rp-style-pills">' +
      '        <button type="button" class="rp-style-pill ' + (block.styleMode === "memoir" ? "active" : "") + '" data-para-style="' + block.id + '" data-style="memoir">담백한 회고체</button>' +
      '        <button type="button" class="rp-style-pill ' + (block.styleMode === "warm" ? "active" : "") + '" data-para-style="' + block.id + '" data-style="warm">따뜻한 구술체</button>' +
      '        <button type="button" class="rp-style-pill ' + (block.styleMode === "concise" ? "active" : "") + '" data-para-style="' + block.id + '" data-style="concise">간결한 정리</button>' +
      '      </div>' +
      '    </div>' +

      (state.paraViewMode === "side"
        ? '<div class="rp-side-grid">' +
          '  <div class="rp-col rp-col-orig">' +
          '    <div class="rp-col-label">원문 (1차 정제 기준)</div>' +
          '    <div class="rp-col-text">' + escapeHtml(block.originalText) + '</div>' +
          '  </div>' +
          '  <div class="rp-col rp-col-sugg">' +
          '    <div class="sugg-edit-hint">' +
          '      <div class="rp-col-label" style="margin:0;">Red Pen 교정 제안 (클릭해 바로 단어 수정 가능)</div>' +
          '      <span class="badge badge-gold" data-sugg-edited-badge="' + block.id + '" style="display:' + (block.suggestionEdited ? "inline-flex" : "none") + ';">✏️ 제안 다듬음</span>' +
          '    </div>' +
          '    <div class="rp-col-text rp-sugg-editor" contenteditable="true" spellcheck="false" data-sugg-editor="' + block.id + '" aria-label="' + (idx + 1) + '문단 Red Pen 교정 제안 직접 편집">' + suggHighlightHtml + '</div>' +
          '  </div>' +
          '</div>'
        : '<div class="rp-inline-diff-box">' +
          '  <div class="rp-col-label">인라인 비교 (<del class="diff-del">원문</del> ➔ <ins class="diff-ins">교정 제안</ins>)</div>' +
          '  <div class="rp-col-text" style="margin-bottom:10px;">' + diffHtml + '</div>' +
          '  <div class="sugg-edit-hint">' +
          '    <div class="rp-col-label" style="margin:0; color:var(--redpen-700);">✍️ 교정 제안 바로 다듬기 (수정 후 [문단 전체 수락] 시 반영)</div>' +
          '    <span class="badge badge-gold" data-sugg-edited-badge="' + block.id + '" style="display:' + (block.suggestionEdited ? "inline-flex" : "none") + ';">✏️ 제안 다듬음</span>' +
          '  </div>' +
          '  <div class="rp-col-text rp-sugg-editor" contenteditable="true" spellcheck="false" data-sugg-editor="' + block.id + '" aria-label="' + (idx + 1) + '문단 Red Pen 교정 제안 직접 편집">' + escapeHtml(block.suggestedText) + '</div>' +
          '</div>') +

      '    <div class="rp-decision-row">' +
      '      <button type="button" class="btn btn-redpen btn-sm" data-para-surgery="' + block.id + '">🖍️ 빨간 펜 3단어 수술 (상투·번역·허구 제거)</button>' +
      '      <button type="button" class="btn ' + (block.status === "accepted" ? "btn-emerald" : "btn-primary") + ' btn-sm" data-para-accept="' + block.id + '">✓ 문단 전체 수락</button>' +
      '      <button type="button" class="btn btn-outline btn-sm" data-para-keep="' + block.id + '">↩ 원문 유지</button>' +
      '      <span style="font-size:0.8rem; color:var(--ink-500); margin-left:auto;">질문별 3단어 수술로 비교 리포트를 보거나 아래 본문을 직접 고쳐 저장하세요.</span>' +
      '    </div>' +
      renderThreeWordSurgeryReportHtml(block) +
      '  </div>' +

      '  <div class="inline-editor-wrap">' +
      '    <div class="inline-editor-label">' +
      '      <div>' +
      '        <strong style="display:block;">✍️ 현재 반영된 본문 (클릭하여 즉시 글자 삽입 · 삭제 · 덮어쓰기)</strong>' +
      '        <span style="font-size:0.78rem; color:var(--ink-500);">새로운 문장을 추가하면 자동으로 오탈자·문맥 다듬기 안내가 켜집니다.</span>' +
      '      </div>' +
      '      <div class="inline-save-controls">' +
      '        <span class="save-status-badge" data-save-badge="' + block.id + '">' + escapeHtml(saveBadgeText) + '</span>' +
      '        <button type="button" class="btn btn-instant-recheck btn-sm" data-para-instant-recheck="' + block.id + '">🔍 추가 문장 Red Pen 즉시 점검</button>' +
      '        <button type="button" class="btn btn-emerald btn-sm" data-para-save="' + block.id + '">💾 수정 내용 저장</button>' +
      '      </div>' +
      '    </div>' +
      '    <div class="para-inline-editor" contenteditable="true" spellcheck="false" data-inline-editor="' + block.id + '" aria-label="' + (idx + 1) + '문단 직접 편집창">' + escapeHtml(block.currentText) + '</div>' +

      (isSelected
        ? '<div class="inline-subtools">' +
          '  <div class="cursor-insert-row">' +
          '    <input type="text" class="form-control cursor-insert-input" data-cursor-input="' + block.id + '" placeholder="커서 위치에 바로 끼워 넣을 말 입력 (예: 그날 저녁 바람이 참 시렸는데,)">' +
          '    <button type="button" class="btn btn-outline btn-sm" data-cursor-insert-btn="' + block.id + '">➕ 커서 위치 삽입</button>' +
          '  </div>' +
          '  <div class="sentence-block-bar">' +
          '    <div style="font-size:0.8rem; font-weight:700; color:var(--navy-800); margin-bottom:6px;">🧩 문장 단위 빠른 편집 (원클릭 삭제 · 문장만 고쳐쓰기 · 즉시 자동 저장)</div>' +
          '    <div class="sentence-chip-list">' +
          sentences.map(function (sent, sIdx) {
            var isEditingSent = activeSent && activeSent.sentenceIdx === sIdx;
            return (
              '<div class="sentence-chip ' + (isEditingSent ? "editing" : "") + '">' +
              '  <span class="sentence-chip-text"><strong>' + (sIdx + 1) + '.</strong> ' + escapeHtml(sent) + '</span>' +
              '  <div class="sentence-chip-actions">' +
              '    <button type="button" class="btn-chip-edit" data-sent-edit="' + block.id + '" data-sent-idx="' + sIdx + '" title="이 문장만 고쳐쓰기">✏️ 고쳐쓰기</button>' +
              '    <button type="button" class="btn-chip-del" data-sent-del="' + block.id + '" data-sent-idx="' + sIdx + '" title="이 문장 한 번에 삭제">× 삭제</button>' +
              '  </div>' +
              '</div>'
            );
          }).join("") +
          '    </div>' +
          '  </div>' +

          (activeSent
            ? '<div class="partial-rewrite-drawer">' +
              '  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">' +
              '    <strong style="color:var(--redpen-700); font-size:0.92rem;">🖍️ 선택 문장 부분 고쳐쓰기 (AI 다듬기 또는 직접 덮어쓰기)</strong>' +
              '    <button type="button" class="btn btn-ghost btn-sm" id="close-sent-edit-btn">닫기</button>' +
              '  </div>' +
              '  <div class="partial-orig-preview"><strong>원래 문장:</strong> ' + escapeHtml(activeSent.original) + '</div>' +
              '  <div style="display:flex; gap:8px; flex-wrap:wrap; margin:8px 0;">' +
              '    <button type="button" class="btn btn-outline btn-sm" data-sent-ai-mode="memoir">✨ AI 회고체 다듬기</button>' +
              '    <button type="button" class="btn btn-outline btn-sm" data-sent-ai-mode="warm">💬 AI 따뜻한 말투 다듬기</button>' +
              '    <button type="button" class="btn btn-outline btn-sm" data-sent-ai-mode="concise">✂️ AI 간결하게 다듬기</button>' +
              '  </div>' +
              '  <textarea id="partial-rewrite-input" class="form-control" rows="2" style="width:100%; font-size:0.95rem;">' + escapeHtml(activeSent.draft) + '</textarea>' +
              '  <div style="display:flex; gap:8px; justify-content:flex-end; margin-top:8px;">' +
              '    <button type="button" class="btn btn-ghost btn-sm" id="cancel-sent-edit-btn">취소</button>' +
              '    <button type="button" class="btn btn-redpen btn-sm" id="apply-sent-edit-btn">✓ 이 문장 덮어쓰기 & 저장</button>' +
              '  </div>' +
              '</div>'
            : "") +
          '</div>'
        : "") +
      '  </div>' +
      '</div>'
    );
  }

  function render(container) {
    mountedContainer = container;
    hydrateOnce();
    bindUnloadSafetyHooksOnce();
    var weekObj = getWeekObj();
    var step = getCurrentStep();
    var userDraft = getActiveUserDraftText();
    var chars = getTotalManuscriptChars();
    var dynamicTarget = getDynamicTargetSpec();
    var rangeSpec = window.KGAB.ESSAY_RANGE || { min: 1200, max: 1500 };
    var isOptimalRange = chars >= dynamicTarget.min && chars <= Math.max(dynamicTarget.max, rangeSpec.max);
    var totalParas = state.paragraphs.length;
    var resolvedParas = getResolvedParaCount();
    var masteryPct = totalParas > 0 ? Math.round((resolvedParas / totalParas) * 100) : 0;
    var masteryComplete = totalParas > 0 && resolvedParas === totalParas;
    var isRecIntegrated = state.isRecording && state.recordingTarget && state.recordingTarget.type === "integrated";
    var unproofreadInfo = totalParas > 0 ? getUnproofreadInfo() : { hasUnproofread: false };

    container.innerHTML =
      '<div class="studio-hero">' +
      '  <div class="container">' +
      '    <span class="badge badge-gold" style="margin-bottom:8px;">시리즈 01 연동 · K-GAB LIVING TEXTBOOK STUDIO</span>' +
      '    <h1>✍️ 저자 집필실 (나의 한 권 쓰기)</h1>' +
      '    <p>저자님의 3분 에너지 좌표 진단 ➔ 주차별 엄선 10문항·새 질문 제안 & 떠오른 이야기 자동 분류 ➔ 지능형 필사 비서 원고 엮기·소제목 3종 ➔ 질문별 빨간 펜 3단어 수술(사투리·입말 보존)까지 한 번에 완성합니다.</p>' +
      '  </div>' +
      '</div>' +

      '<div class="container">' +
      '  <div class="workspace-fold-toolbar" role="toolbar" aria-label="화면 섹션 일괄 접기 및 펼치기">' +
      '    <span style="font-size:0.82rem; font-weight:700; color:var(--navy-800);">🪟 화면 정리 도우미: 저자님이 원하는 작업창만 넓게 펼쳐 보실 수 있습니다.</span>' +
      '    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
      '      <span class="studio-autosave-pill">✓ 방금 자동 저장됨</span>' +
      '      <button type="button" class="btn btn-outline btn-sm" id="studio-expand-all-btn">📂 모든 창 펼치기</button>' +
      '      <button type="button" class="btn btn-primary btn-sm" id="studio-focus-mode-btn">🎯 글쓰기 창만 집중 보기</button>' +
      '    </div>' +
      '  </div>' +
      renderTenWeekBookMapHtml() +
      renderCoEvolutionBannerHtml(weekObj) +
      renderEnergyDiagnosisCardHtml() +
      '  <div class="wizard-steps">' +
      '    <div class="wizard-step ' + (step > 1 ? "done" : "active") + '"><div class="wizard-step-num">' + (step > 1 ? "✓" : "1") + '</div><div><strong style="font-size:0.88rem; display:block;">에너지 진단 & 10주 테마</strong><span style="font-size:0.75rem; color:var(--ink-500);">5×5 좌표 · 비학습 보호</span></div></div>' +
      '    <div class="wizard-step ' + (step > 2 ? "done" : (step === 2 ? "active" : "")) + '"><div class="wizard-step-num">' + (step > 2 ? "✓" : "2") + '</div><div><strong style="font-size:0.88rem; display:block;">엄선 10문항 & 음성 말하기</strong><span style="font-size:0.75rem; color:var(--ink-500);">예시 분리 · 새 질문·단상 분류</span></div></div>' +
      '    <div class="wizard-step ' + (step > 3 ? "done" : (step === 3 ? "active" : "")) + '"><div class="wizard-step-num">' + (step > 3 ? "✓" : "3") + '</div><div><strong style="font-size:0.88rem; display:block;">지능형 필사 비서 확장</strong><span style="font-size:0.75rem; color:var(--ink-500);">1,200~1,500자 · 소제목 3종</span></div></div>' +
      '    <div class="wizard-step ' + (masteryComplete ? "done" : (step === 4 ? "active" : "")) + '"><div class="wizard-step-num">' + (masteryComplete ? "✓" : "4") + '</div><div><strong style="font-size:0.88rem; display:block;">빨간 펜 3단어 수술 & 저장</strong><span style="font-size:0.75rem; color:var(--ink-500);">' + resolvedParas + '/' + totalParas + ' 문단 확정</span></div></div>' +
      '  </div>' +

      '  <div class="studio-grid">' +
      '    <div style="display:flex; flex-direction:column; gap:20px;">' +

      /* Card 1: 10-Week Theme Selection + Privacy Gate */
      '      <section class="card">' +
      '        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:' + (state.collapsedSections.themePicker ? "0" : "14px") + ';">' +
      '          <h2 style="font-size:1.18rem; margin:0;">1단계. 10주 생애 테마 선택 (4대 블록)</h2>' +
      '          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">' +
      '            <span class="badge badge-navy">' + escapeHtml(weekObj.block) + ' · ' + weekObj.week + '주차 선택됨</span>' +
      '            <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-studio-fold="themePicker">' + (state.collapsedSections.themePicker ? "▼ 테마 목록 펼치기" : "▲ 접어 두기") + '</button>' +
      '          </div>' +
      '        </div>' +
      (!state.collapsedSections.themePicker
        ? '        <div class="theme-grid">' +
          window.KGAB.curriculumData.map(function (w) {
            return (
              '<button type="button" class="theme-btn ' + (w.week === state.selectedWeek ? "selected" : "") + '" data-week="' + w.week + '">' +
              '  <small>' + w.week + '주차 · ' + escapeHtml(w.block) + '</small>' +
              '  <strong>' + escapeHtml(w.title) + '</strong>' +
              '  <span>' + escapeHtml(w.subtitle) + '</span>' +
              '</button>'
            );
          }).join("") +
          '        </div>' +
          '        <div class="privacy-gate-box">' +
          '          <label class="privacy-check-label">' +
          '            <input type="checkbox" id="studio-privacy-check" ' + (state.privacyChecked ? "checked" : "") + '>' +
          '            <span>[필수] AI 학습 데이터 비학습 설정 전수 점검 완료 — 입력된 음성·구술 원고는 외부 상용 AI 모델 학습에 일절 사용되지 않으며, 미동의 원천 자료는 부록 B-2 규정에 따라 6개월 내 파기됩니다.</span>' +
          '          </label>' +
          '        </div>'
        : '<div style="margin-top:8px; font-size:0.84rem; color:var(--ink-600);">현재 선택: <strong>' + weekObj.week + '주차 「' + escapeHtml(weekObj.title) + '」</strong> · AI 학습 차단 보호 ' + (state.privacyChecked ? "점검 완료" : "미확인") + '</div>') +
      '      </section>' +

      /* Card 2: Read-Only Reference Box + Question Checklist + Integrated User Draft */
      '      <section class="card">' +
      '        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:14px;">' +
      '          <h2 style="font-size:1.18rem; margin:0;">2단계. 질문 선택 구술 & 나의 초고 통합 본문</h2>' +
      '          <span class="badge badge-emerald">내 구술 원문만 기록 · 예시문 완전 분리</span>' +
      '        </div>' +

      renderEmotionalSafetyCardHtml(weekObj) +
      renderReferencePanelHtml(weekObj) +
      renderQuestionChecklistHtml(weekObj) +

      (totalParas === 0 ? renderTitleEditorCardHtml(weekObj) : "") +

      '        <div class="integrated-draft-box">' +
      '          <div class="integrated-draft-header">' +
      '            <div>' +
      '              <strong style="font-size:1.02rem; color:var(--navy-900);">📝 나의 초고 통합 본문 (질문별 답변 자동 취합)</strong>' +
      '              <span style="display:block; font-size:0.82rem; color:var(--ink-500);">선택한 질문 답변이 순서대로 모입니다. 아래에서 직접 수정하거나 마이크로 자유롭게 이어 말할 수 있습니다.</span>' +
      '            </div>' +
      '            <div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      (state.integratedManualOverride
        ? '<button type="button" class="btn btn-outline btn-sm" id="resync-qa-btn">🔄 질문 답변 다시 모으기</button>'
        : "") +
      '              <button type="button" class="btn btn-ghost btn-sm" id="clear-voice-btn">전체 비우기</button>' +
      '            </div>' +
      '          </div>' +

      '          <div class="stt-guide-box" role="note" aria-label="스마트폰 음성 말하기 안내 (초고 본문과 완전 격리)">' +
      '            <strong>🎙️ 스마트폰 음성 말하기 안내 — 실제 초고 영역과 완전 격리됨</strong>' +
      '            <span>마이크 버튼을 한 번만 누르고 손을 뗀 채 <strong>“언제 · 어디서 · 누구와 · 어떤 냄새/소리였는지”</strong>를 편하게 말씀해 주세요. 잠시 숨을 고르셔도 글이 지워지지 않고 이어집니다.</span>' +
      '          </div>' +

      '          <div class="stt-toolbar" style="margin-top:10px;">' +
      '            <button type="button" class="mic-btn ' + (isRecIntegrated ? "recording" : "") + '" id="stt-mic-btn">' +
      (isRecIntegrated ? "⏹️ 음성 구술 중지 (통합 본문 받아쓰기 중...)" : "🎙️ 통합 본문에 마이크로 이어 말하기") +
      '            </button>' +
      '            <button type="button" class="btn btn-outline" id="run-preclean-btn" ' + (!userDraft.trim() ? "disabled" : "") + '>🧹 1차 구술 자동 정제 (간투사·반복어·오탈자)</button>' +
      '          </div>' +

      '          <textarea id="voice-input-area" class="dictation-area" placeholder="이곳은 오직 나의 실제 구술 초고 영역입니다. 위 질문에 체크하고 답하시거나 마이크로 자유롭게 말씀해 주세요.">' + escapeHtml(userDraft) + '</textarea>' +

      renderCleanReportHtml() +

      '          <div class="element-detector" id="studio-element-detector">' +
      renderElementDetectorHtml(userDraft) +
      '          </div>' +

      '          <div class="dynamic-goal-banner" id="studio-dynamic-goal-banner">' +
      '            <span class="badge ' + escapeHtml(dynamicTarget.badgeClass) + '">' + escapeHtml(dynamicTarget.label) + '</span>' +
      '            <span>' + escapeHtml(dynamicTarget.hint) + '</span>' +
      '          </div>' +

      '          <div class="studio-action-bar">' +
      '            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">' +
      '              <label for="studio-author-name" style="font-size:0.86rem; font-weight:700; color:var(--navy-800);">책 표지 성함:</label>' +
      '              <input id="studio-author-name" class="form-control" style="padding:8px 12px; width:136px;" value="' + escapeHtml(state.authorName) + '" placeholder="예: 홍길동">' +
      '              <label for="studio-author-honorific" style="font-size:0.86rem; font-weight:700; color:var(--navy-800);">대화·낭독 호칭:</label>' +
      '              <input id="studio-author-honorific" class="form-control" style="padding:8px 12px; width:136px;" value="' + escapeHtml(state.authorHonorific) + '" placeholder="예: 저자님, 어머니">' +
      '              <button type="button" class="btn btn-ghost btn-sm" id="view-prompt-btn">📄 원고 다듬기 원칙</button>' +
      '            </div>' +
      '            <div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      '              <button type="button" class="btn btn-outline" id="polish-voice-btn" ' + (!state.privacyChecked || state.isNormalizing ? "disabled" : "") + '>✨ 지능형 필사 비서 말투 다듬기</button>' +
      '              <button type="button" class="btn btn-primary" id="expand-essay-btn" ' + (!state.privacyChecked || state.isNormalizing ? "disabled" : "") + '>📖 한 편의 책 원고로 풍성하게 엮기</button>' +
      '            </div>' +
      '          </div>' +
      '        </div>' +
      '      </section>' +

      /* Card 3: Loader */
      (state.isNormalizing
        ? '<div class="norm-loader" id="norm-loader">' +
          '  <strong style="color:#F7E4BA; font-size:1.05rem; display:block; margin-bottom:10px;">⚙️ ' +
          (state.processingMode === "polish" ? "말투 살려 다듬기(1차 정제 · 문단 Red Pen) & 맞춤 제목 3종 생성 중..." : "기승전결 1,200~1,500자 자서전 심화 확장 & 맞춤 제목 3종 생성 중...") +
          '</strong>' +
          '  <div class="norm-step-row active" id="ns-1">① 간투사 제거, 반복어 통합, 음성 받아쓰기 오탈자·띄어쓰기 1차 자동 정제 중...</div>' +
          '  <div class="norm-step-row" id="ns-2">② 사실 왜곡 금지 검증 및 기승전결 4~5문단 심화 확장(Gemini API / 로컬 엔진) 중...</div>' +
          '  <div class="norm-step-row" id="ns-3">③ 본문 맞춤 제목 3종 생성 및 문단 Red Pen·인라인 편집기 준비 중...</div>' +
          '</div>'
        : "") +

      /* Card 4: Paragraph-Unit Red Pen & Direct Inline Editing Studio */
      (totalParas > 0
        ? '<section class="card" id="mastery-section">' +
          '  <div class="mastery-bar-card ' + (masteryComplete ? "complete" : "") + '">' +
          '    <div class="mastery-header">' +
          '      <div>' +
          '        <span class="badge ' + (masteryComplete ? "badge-emerald" : "badge-red") + '">' + (masteryComplete ? "🏆 전 문단 검토 및 소유권(Mastery) 확정 완료!" : "🖍️ 3~4단계 · 맞춤 제목 · 1,200~1,500자 확장 · 문단 Red Pen & 최종 저장") + '</span>' +
          '        <h3 style="margin:6px 0 2px; font-size:1.18rem;">문단별 교정 수락 · 직접 편집 (' + resolvedParas + ' / ' + totalParas + ' 문단 확정)</h3>' +
          '        <p style="margin:0; font-size:0.86rem; color:var(--ink-700);">직접 문장을 추가하면 자동 오탈자·문맥 검토 안내가 켜지며, <strong>[💾 최종 저장]</strong> 시 저장 직전 안전 검토를 거쳐 저장됩니다.</p>' +
          '      </div>' +
          '      <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
          (state.undoStack.length > 0
            ? '<button type="button" class="btn btn-outline btn-sm" id="undo-para-btn">↩ 실행 취소 (' + state.undoStack.length + ')</button>'
            : "") +
          '        <button type="button" class="btn btn-emerald" id="final-save-all-btn">💾 최종 저장</button>' +
          '        <button type="button" class="btn btn-gold btn-sm" id="step4-letter-img-btn">🖼️ 가족에게 보낼 예쁜 편지 그림 저장</button>' +
          '        <button type="button" class="btn btn-kakao-share btn-sm" id="step4-share-kakao-btn">💌 카카오톡으로 바로 보내기</button>' +
          '        <button type="button" class="btn btn-outline btn-sm" id="step4-print-16pt-btn">🖨️ 수업 지참용 큰 글씨(16pt) 인쇄하기</button>' +
          '        <button type="button" class="btn btn-outline btn-sm" id="export-txt-btn">📥 내보내기 (.txt)</button>' +
          '        <button type="button" class="btn ' + (masteryComplete ? "btn-primary" : "btn-outline") + ' btn-sm" id="open-pod-preview-btn">📖 책 펼침면 미리보기</button>' +
          '        <button type="button" class="btn btn-ghost btn-sm section-fold-btn" data-studio-fold="redPenStudio">' + (state.collapsedSections.redPenStudio ? "▼ 수술·교정 창 펼치기" : "▲ 접어 두기") + '</button>' +
          '      </div>' +
          '    </div>' +
          '    <div class="mastery-progress-track"><div class="mastery-progress-fill" style="width:' + masteryPct + '%;"></div></div>' +
          '    <div class="dialect-preserve-note" style="margin-top:10px;">' +
          '      <strong>🗣️ 사투리·입말 보존 원칙:</strong> 저자님 고유의 구수한 사투리와 정겨운 입말은 고치지 않고 소중히 살려 둡니다.' +
          '    </div>' +
          '  </div>' +

          (!state.collapsedSections.redPenStudio
            ? /* Per-Question Completion Checklist at top of Step 4 */
              renderQuestionCompletionChecklistHtml(weekObj, "step4") +

              /* 1,200~1,500 Multi-Stage Expansion Loop Banner */
              renderExpandLoopBannerHtml(chars) +

              /* Single Editable Title Card + 3-Style Title Recommendations */
              renderTitleEditorCardHtml(weekObj) +

              /* Added-Text Auto-Proofread Alert Host (updates live on typing) */
              '<div id="proofread-alert-host">' + renderProofreadAlertHtml(unproofreadInfo) + '</div>' +

              '  <div class="rp-studio-controls">' +
              '    <div class="view-mode-toggle">' +
              '      <button type="button" class="vm-btn ' + (state.paraViewMode === "side" ? "active" : "") + '" data-view-mode="side">나란히 비교</button>' +
              '      <button type="button" class="vm-btn ' + (state.paraViewMode === "inline" ? "active" : "") + '" data-view-mode="inline">인라인 비교</button>' +
              '    </div>' +
              '    <div style="display:flex; gap:6px; flex-wrap:wrap; align-items:center;">' +
              '      <button type="button" class="btn btn-redpen btn-sm" id="run-all-surgery-btn">🖍️ 전 문단 빨간 펜 3단어 수술</button>' +
              '      <button type="button" class="btn btn-instant-recheck btn-sm" id="instant-recheck-all-btn">🔍 추가 문장 맞춤법·호흡 점검</button>' +
              '      <button type="button" class="btn btn-emerald btn-sm" id="accept-all-paras-btn">✓ 모든 문단 수락</button>' +
              '      <button type="button" class="btn btn-outline btn-sm" id="add-new-para-btn">+ 새 문단 추가</button>' +
              '    </div>' +
              '  </div>' +

              '  <div class="manuscript-meta-strip">' +
              '    <span>' + weekObj.week + '주차 · ' + escapeHtml(weekObj.title) + ' · 저자: <strong>' + escapeHtml(getEffectiveAuthorName()) + '</strong></span>' +
              '    <span>공백 포함 <strong id="manuscript-char-count">' + chars.toLocaleString() + '자</strong> ' +
              (isOptimalRange ? '<span class="badge badge-emerald" style="margin-left:4px;">✓ 표준 분량 충족 (1,200~1,500자)</span>' : '<span class="badge badge-gold" style="margin-left:4px;">표준 범위 1,200~1,500자 권장</span>') +
              '    </span>' +
              '  </div>' +

              '  <div class="rp-para-list">' +
              state.paragraphs.map(function (block, idx) {
                return renderParagraphCardHtml(block, idx, state.paragraphs.length);
              }).join("") +
              '  </div>' +

              /* 1-Click Supplementary Question Card when < 1,200 chars */
              renderSupplementCardHtml(weekObj, chars)
            : '<div style="margin-top:10px; font-size:0.86rem; color:var(--ink-600);">지능형 필사 비서 & 빨간 펜 3단어 수술 영역이 접혀 있습니다. (' + chars.toLocaleString() + '자 · ' + resolvedParas + '/' + totalParas + ' 문단 확정 — [▼ 수술·교정 창 펼치기]를 눌러 이어서 작업하세요.)</div>') +
          '</section>'
        : "") +
      '    </div>' +

      /* RIGHT SIDEBAR: Live Paper Book Preview (4D DB Preview moved to #dashboard for instructor/institution demo) */
      '    <aside class="sidebar-stack">' +
      renderLivePaperBookPreviewHtml(weekObj) +
      renderSparkStoryWidgetHtml() +
      '      <div class="card">' +
      '        <span class="badge badge-navy">집필 현황 · 저자 소유권</span>' +
      '        <h3 style="margin-top:8px; font-size:1.05rem;">내 원고 현황 & 자동 저장 상태</h3>' +
      '        <div style="background:var(--bg-paper); padding:10px 12px; border-radius:8px; margin-top:10px; font-size:0.84rem;">' +
      '          <span style="display:block; font-size:0.74rem; color:var(--ink-500);">현재 원고 제목</span>' +
      '          <strong id="sidebar-title-preview" style="font-family:var(--font-serif); color:var(--navy-900);">' + escapeHtml(getEffectiveTitle(weekObj)) + '</strong>' +
      '        </div>' +
      '        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:10px;">' +
      '          <div style="background:var(--bg-paper); padding:12px; border-radius:10px; text-align:center;">' +
      '            <strong id="metric-char-count" style="font-size:1.3rem; color:' + (chars > 0 ? (isOptimalRange ? "var(--emerald-600)" : "var(--gold-700)") : "var(--navy-900)") + '; display:block;">' + chars.toLocaleString() + '자</strong>' +
      '            <span id="metric-char-sub" style="font-size:0.75rem; color:var(--ink-500);">' + escapeHtml(dynamicTarget.label.replace("오늘의 맞춤 목표: ", "")) + '</span>' +
      '          </div>' +
      '          <div style="background:var(--bg-paper); padding:12px; border-radius:10px; text-align:center;">' +
      '            <strong id="metric-para-count" style="font-size:1.3rem; color:' + (masteryComplete ? "var(--emerald-600)" : "var(--redpen-600)") + '; display:block;">' + resolvedParas + ' / ' + totalParas + '</strong>' +
      '            <span style="font-size:0.75rem; color:var(--ink-500);">문단 3단어 수술 확정</span>' +
      '          </div>' +
      '        </div>' +
      (state.finalSavedAt
        ? '<div style="margin-top:10px; padding:8px 12px; border-radius:8px; background:var(--emerald-100); color:var(--emerald-700); font-size:0.82rem; font-weight:700;">✓ 최종 저장 완료 (' + escapeHtml(formatSaveBadgeText(state.finalSavedAt).replace("✓ 저장됨 ", "")) + ')</div>'
        : "") +
      '        <div style="margin-top:10px; font-size:0.8rem; color:var(--ink-500); background:var(--bg-paper); padding:10px 12px; border-radius:8px;">' +
      '          ✓ 입력 중인 글은 0.5초마다 자동 저장되어 전화가 오거나 화면을 나가셔도 안전하게 보관됩니다.' +
      '        </div>' +
      '      </div>' +

      '      <div class="card">' +
      '        <span class="badge badge-red">저자님 직접 편집 이력</span>' +
      '        <h3 style="margin-top:8px; font-size:1.05rem;">빨간 펜 & 직접 수정 이력</h3>' +
      (state.editHistory.length === 0
        ? '<p style="font-size:0.84rem; color:var(--ink-500); margin:6px 0 0;">1차 정제, 원고 엮기, 빨간 펜 3단어 수술, 최종 저장 이력이 이곳에 기록됩니다.</p>'
        : '<div style="margin-top:10px; max-height:260px; overflow-y:auto;">' +
          state.editHistory.map(function (item) {
            return (
              '<div class="diff-log-item">' +
              '  <span><strong>[' + escapeHtml(item.time) + ']</strong> ' + escapeHtml(item.summary) + '</span>' +
              '</div>'
            );
          }).join("") +
          '</div>') +
      '      </div>' +
      '    </aside>' +
      '  </div>' +
      '</div>';

    bindEvents(container);
  }

  /* Sync any live DOM edits inside contenteditable before save/expand/proofread */
  function syncLiveEditorsFromDom(container) {
    container.querySelectorAll(".para-inline-editor").forEach(function (ed) {
      var pid = ed.getAttribute("data-inline-editor");
      var blk = findParaById(pid);
      if (!blk) return;
      var latest = ed.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
      if (latest !== blk.currentText) {
        blk.currentText = latest;
        blk.userEdited = true;
        blk.status = "edited";
        blk.needsProofread = true;
      }
    });
  }

  function runExpandOrPolish(container, mode) {
    if (!state.privacyChecked) {
      window.KGAB.app.toast("AI 학습 데이터 비학습 설정 전수 점검을 먼저 체크해 주세요.", "red");
      return;
    }
    stopRecording();
    var entries = buildSourceEntriesForRedPen();
    if (entries.length === 0) {
      window.KGAB.app.toast("먼저 질문을 체크해 답하시거나 본문에 내 이야기를 입력해 주세요. (참고 예시는 본문에 자동 삽입되지 않습니다.)", "red");
      return;
    }
    if (!String(state.authorName || "").trim()) {
      state.authorName = DEFAULT_AUTHOR_FALLBACK;
      persistState();
    }

    var weekObj = getWeekObj();
    var engine = getEngine();
    var combinedRaw = entries.map(function (e) { return e.text; }).join("\n\n");
    var report = engine.preprocessDictation(combinedRaw);
    state.lastCleanReport = report;
    state.processingMode = mode;
    state.isNormalizing = true;
    state.paragraphs = [];
    state.selectedParaId = null;
    state.activeSentenceEdit = null;
    render(container);

    setTimeout(function () {
      var s1 = document.getElementById("ns-1");
      var s2 = document.getElementById("ns-2");
      if (s1) s1.classList.add("done");
      if (s2) s2.classList.add("active");
    }, 280);

    setTimeout(function () {
      var s2 = document.getElementById("ns-2");
      var s3 = document.getElementById("ns-3");
      if (s2) s2.classList.add("done");
      if (s3) s3.classList.add("active");
    }, 620);

    var apiKey = mode === "expand" ? getGeminiApiKey() : "";

    setTimeout(function () {
      var finalize = function (generatedBlocks, engineNote) {
        var now = Date.now();
        state.isNormalizing = false;
        state.paragraphs = generatedBlocks.map(function (b) {
          b.savedAt = now;
          b.lastProofreadText = b.currentText;
          b.needsProofread = false;
          return b;
        });
        if (state.paragraphs.length > 0) {
          state.selectedParaId = state.paragraphs[0].id;
        }
        var fullText = state.paragraphs.map(function (p) { return p.currentText; }).join("\n\n");
        var totalChars = getTotalManuscriptChars();
        updateTitlesFromBody(weekObj, fullText);
        addEditLog(
          mode,
          (mode === "expand" ? "1,200~1,500자 자서전 확장" : "말투 살려 다듬기") +
            " (" + totalChars.toLocaleString() + "자 · " + state.paragraphs.length + "문단 · 맞춤 제목 3종)"
        );
        persistState();
        render(container);

        var baseToast = engineNote ? engineNote + " (" + totalChars.toLocaleString() + "자)" : "✓ 완료 (" + totalChars.toLocaleString() + "자)!";
        var titleToast = state.titleUserEdited
          ? " 직접 입력하신 제목은 유지되었습니다."
          : " 본문 맞춤 1순위 제목을 자동 반영했습니다.";
        window.KGAB.app.toast(baseToast + titleToast, "emerald");

        var sec = document.getElementById("mastery-section");
        if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
      };

      if (mode === "expand") {
        var initialBlocks = engine.polishKeepingVoice(weekObj, entries);
        engine.expandWithGeminiOrLocal(weekObj, initialBlocks, apiKey).then(function (res) {
          finalize(res.blocks, res.note);
        });
      } else {
        finalize(engine.polishKeepingVoice(weekObj, entries), "✨ 말투를 살려 문단별로 다듬었습니다");
      }
    }, 950);
  }

  /* Multi-stage additional expansion when current manuscript is still < 1,200 chars */
  function runDeepenMore(container) {
    syncLiveEditorsFromDom(container);
    if (state.paragraphs.length === 0) return;
    pushUndoSnapshot("1,200~1,500자 추가 확장");

    var weekObj = getWeekObj();
    var engine = getEngine();
    var apiKey = getGeminiApiKey();

    state.processingMode = "deepen";
    state.isNormalizing = true;
    render(container);

    engine.expandWithGeminiOrLocal(weekObj, state.paragraphs, apiKey).then(function (res) {
      var now = Date.now();
      state.isNormalizing = false;
      state.paragraphs = res.blocks.map(function (b) {
        b.savedAt = now;
        if (!b.lastProofreadText) b.lastProofreadText = b.currentText;
        b.needsProofread = false;
        return b;
      });
      var fullText = state.paragraphs.map(function (p) { return p.currentText; }).join("\n\n");
      var totalChars = getTotalManuscriptChars();
      updateTitlesFromBody(weekObj, fullText);
      addEditLog("expand-more", "추가 심화 확장 완료 (" + totalChars.toLocaleString() + "자 · " + state.paragraphs.length + "문단)");
      persistState();
      render(container);
      window.KGAB.app.toast("📖 " + res.note + " — 공백 포함 " + totalChars.toLocaleString() + "자 분량으로 확장되었습니다!", "emerald");
    });
  }

  /* Proofread all newly added / edited text across paragraphs */
  function runProofreadAllAdded(container) {
    syncLiveEditorsFromDom(container);
    var engine = getEngine();
    var report = engine.proofreadParagraphs(state.paragraphs);
    var now = Date.now();

    if (!report.hasIssues) {
      state.paragraphs.forEach(function (p) {
        p.lastProofreadText = p.currentText;
        p.needsProofread = false;
        p.savedAt = now;
      });
      persistState();
      render(container);
      window.KGAB.app.toast("✓ 새로 추가된 문장 포함 전체 오탈자·문맥 검토 완료 — 수정할 노이즈가 없습니다!", "emerald");
      return;
    }

    pushUndoSnapshot("추가 문장 전체 오탈자·문맥 다듬기");
    report.items.forEach(function (item) {
      var blk = findParaById(item.paraId);
      if (!blk) return;
      var polished = engine.polishTextBlock(item.after, blk.styleMode || "memoir");
      blk.originalText = item.after;
      blk.suggestedText = polished.text;
      blk.currentText = item.after;
      blk.lastProofreadText = item.after;
      blk.needsProofread = false;
      blk.diffReasons = polished.changes;
      blk.cleaningStats = {
        fillersRemoved: item.stats.fillersRemoved,
        repeatsCollapsed: item.stats.repeatsCollapsed,
        typosFixed: item.stats.typosFixed,
        totalChanges: item.stats.totalChanges
      };
      blk.status = "edited";
      blk.savedAt = now;
    });

    state.paragraphs.forEach(function (p) {
      p.lastProofreadText = p.currentText;
      p.needsProofread = false;
    });

    var fullText = state.paragraphs.map(function (p) { return p.currentText; }).join("\n\n");
    updateTitlesFromBody(getWeekObj(), fullText);
    var s = report.summary;
    addEditLog(
      "proofread",
      "추가 문장 전체 교정 (간투사 " + s.fillersRemoved + " · 반복어 " + s.repeatsCollapsed + " · 오탈자/문맥 " + (s.typosFixed + s.flowFixed) + "건)"
    );
    persistState();
    render(container);
    window.KGAB.app.toast(
      "✨ 추가 문장 포함 총 " + s.totalChanges + "건(간투사·반복어·오탈자·문맥)을 자동 교정하고 저장했습니다!",
      "emerald"
    );
  }

  /* Final Save with Pre-Save Automatic Proofread Gate */
  function runFinalSaveWithAutoProofread(container) {
    syncLiveEditorsFromDom(container);
    if (state.paragraphs.length === 0) {
      window.KGAB.app.toast("저장할 문단이 아직 없습니다.", "red");
      return;
    }

    var info = getUnproofreadInfo();
    var report = info.report;

    if (report && report.hasIssues) {
      var s = report.summary;
      var html =
        '<div class="confirm-overwrite-box" style="background:var(--gold-100); border-color:var(--gold-200);">' +
        '  <strong style="color:var(--navy-900); font-size:1.02rem; display:block; margin-bottom:5px;">✨ 최종 저장 전, 새로 추가·수정된 문장에서 교정할 부분 ' + s.totalChanges + '건을 찾았습니다.</strong>' +
        '  <p style="margin:0; font-size:0.88rem; color:var(--ink-700);">간투사 ' + s.fillersRemoved + '건 · 반복어 ' + s.repeatsCollapsed + '건 · 오탈자/문맥 ' + (s.typosFixed + s.flowFixed) + '건을 깔끔하게 다듬은 뒤 최종 저장할까요?</p>' +
        '</div>' +
        '<div style="max-height:280px; overflow-y:auto; margin-bottom:16px;">' +
        report.items.map(function (it) {
          return (
            '<div class="presave-diff-item">' +
            '  <strong style="display:block; color:var(--navy-800); font-size:0.82rem; margin-bottom:6px;">' + it.paraNum + '문단 (' + escapeHtml(it.sourceLabel) + ')</strong>' +
            '  <div style="margin-bottom:5px;"><span class="badge badge-red">수정 전</span> ' + escapeHtml(it.before) + '</div>' +
            '  <div><span class="badge badge-emerald">자동 보정</span> <strong>' + escapeHtml(it.after) + '</strong></div>' +
            '</div>'
          );
        }).join("") +
        '</div>' +
        '<div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">' +
        '  <button type="button" class="btn btn-outline" id="presave-keep-raw-btn">↩ 교정 없이 원문 그대로 저장</button>' +
        '  <button type="button" class="btn btn-emerald" id="presave-apply-and-save-btn">✓ 자동 교정 반영 후 최종 저장 (권장)</button>' +
        '</div>';

      window.KGAB.app.openModal("✨ 저장 직전 자동 오탈자·문맥 검토", html, false);

      var applyBtn = document.getElementById("presave-apply-and-save-btn");
      if (applyBtn) {
        applyBtn.addEventListener("click", function () {
          window.KGAB.app.closeModal();
          pushUndoSnapshot("최종 저장 전 자동 교정");
          var now = Date.now();
          report.items.forEach(function (it) {
            var blk = findParaById(it.paraId);
            if (!blk) return;
            blk.currentText = it.after;
            blk.originalText = it.after;
            blk.suggestedText = getEngine().polishTextBlock(it.after, blk.styleMode || "memoir").text;
            blk.lastProofreadText = it.after;
            blk.needsProofread = false;
            blk.status = "edited";
            blk.savedAt = now;
          });
          state.paragraphs.forEach(function (p) {
            p.lastProofreadText = p.currentText;
            p.needsProofread = false;
            p.savedAt = now;
          });
          state.finalSavedAt = now;
          addEditLog("final-save", "저장 전 자동 교정(" + s.totalChanges + "건) 반영 후 최종 저장 완료");
          persistState();
          render(container);
          window.KGAB.app.toast("💾 자동 교정(" + s.totalChanges + "건) 반영 후 제목과 전체 원고를 최종 저장했습니다!", "emerald");
        });
      }

      var keepRawBtn = document.getElementById("presave-keep-raw-btn");
      if (keepRawBtn) {
        keepRawBtn.addEventListener("click", function () {
          window.KGAB.app.closeModal();
          var now = Date.now();
          state.paragraphs.forEach(function (p) {
            p.lastProofreadText = p.currentText;
            p.needsProofread = false;
            p.savedAt = now;
          });
          state.finalSavedAt = now;
          addEditLog("final-save", "원문 그대로 최종 저장 완료 (" + getTotalManuscriptChars() + "자)");
          persistState();
          render(container);
          window.KGAB.app.toast("💾 저자님이 입력하신 원문 그대로 최종 저장했습니다.", "emerald");
        });
      }
      return;
    }

    var now = Date.now();
    state.paragraphs.forEach(function (p) {
      p.lastProofreadText = p.currentText;
      p.needsProofread = false;
      p.savedAt = now;
    });
    state.finalSavedAt = now;
    addEditLog("final-save", "오탈자·문맥 검토 이상 없음 · 최종 저장 완료 (" + getTotalManuscriptChars() + "자)");
    persistState();
    render(container);
    window.KGAB.app.toast("💾 자동 오탈자·문맥 검토 이상 없음! 원고 제목과 본문이 최종 저장되었습니다.", "emerald");
  }

  function openGeminiSettingsModal(container) {
    var currentKey = getGeminiApiKey();
    var html =
      '<p style="font-size:0.9rem; color:var(--ink-700); margin-bottom:12px;">Gemini API 키를 입력해 두면 <strong>1,200~1,500자 맞춤형 자서전 확장</strong> 시 실제 Gemini 2.5 Flash 모델이 원저자의 사실만 바탕으로 산문을 확장합니다. 키가 없거나 오프라인 환경에서는 내장된 <strong>로컬 심화 폴백 엔진</strong>이 자동으로 작동합니다.</p>' +
      '<div class="form-group" style="margin-bottom:14px;">' +
      '  <label for="gemini-api-key-input">Gemini API Key (브라우저 로컬 전용 · 외부 서버 미전송)</label>' +
      '  <input id="gemini-api-key-input" type="password" class="form-control" placeholder="AIza..." value="' + escapeHtml(currentKey) + '">' +
      '</div>' +
      '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
      '  <button type="button" class="btn btn-ghost btn-sm" id="clear-gemini-key-btn">키 삭제 (로컬 엔진 사용)</button>' +
      '  <div style="display:flex; gap:8px;">' +
      '    <button type="button" class="btn btn-outline" onclick="window.KGAB.app.closeModal()">닫기</button>' +
      '    <button type="button" class="btn btn-primary" id="save-gemini-key-btn">💾 API 키 저장</button>' +
      '  </div>' +
      '</div>';

    window.KGAB.app.openModal("🔑 Gemini API 연동 설정 (선택)", html, false);

    var saveBtn = document.getElementById("save-gemini-key-btn");
    if (saveBtn) {
      saveBtn.addEventListener("click", function () {
        var inp = document.getElementById("gemini-api-key-input");
        var val = inp ? inp.value.trim() : "";
        setGeminiApiKey(val);
        window.KGAB.app.closeModal();
        render(container);
        window.KGAB.app.toast(val ? "🔑 Gemini API 키가 브라우저에 저장되었습니다." : "로컬 심화 확장 엔진 모드로 설정되었습니다.", "emerald");
      });
    }
    var clearBtn = document.getElementById("clear-gemini-key-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        setGeminiApiKey("");
        window.KGAB.app.closeModal();
        render(container);
        window.KGAB.app.toast("API 키를 삭제했습니다. 로컬 심화 확장 엔진으로 작동합니다.", "emerald");
      });
    }
  }

  function exportFinalManuscriptTxt() {
    var weekObj = getWeekObj();
    var finalParagraphs = state.paragraphs.length > 0
      ? state.paragraphs.map(function (p) { return (p.currentText || "").trim(); }).filter(Boolean)
      : getEngine().splitParagraphs(getActiveUserDraftText());

    if (finalParagraphs.length === 0) {
      window.KGAB.app.toast("내보낼 원고가 아직 없습니다. 먼저 본문을 작성해 주세요.", "red");
      return;
    }

    var title = getEffectiveTitle(weekObj);
    var totalChars = finalParagraphs.join("").length;
    var lines = [
      "============================================================",
      "K-GAB 한국형 지시적 자서전 최종 원고",
      "============================================================",
      "제목: " + title,
      "저자: " + getEffectiveAuthorName(),
      "주차: 제" + weekObj.week + "주 · " + weekObj.title,
      "분량: 공백 포함 " + totalChars.toLocaleString() + "자 (" + finalParagraphs.length + "문단)",
      "저장일시: " + new Date().toLocaleString("ko-KR"),
      "------------------------------------------------------------",
      "",
      finalParagraphs.join("\n\n"),
      ""
    ];
    var content = lines.join("\n");

    try {
      var blob = new Blob(["\uFEFF" + content], { type: "text/plain;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      var safeName = title.replace(/[\\/:*?"<>|]/g, "").slice(0, 30) || ("K-GAB_" + weekObj.week + "주차");
      a.download = safeName + "_" + getEffectiveAuthorName() + ".txt";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      addEditLog("export", "최종 원고 내보내기 (“" + title.slice(0, 18) + "” · " + totalChars + "자)");
      persistState();
      window.KGAB.app.toast("📥 원고 제목과 최종 본문을 텍스트(.txt) 파일로 내보냈습니다.", "emerald");
    } catch (err) {
      window.KGAB.app.toast("파일 다운로드를 지원하지 않는 환경입니다. [📖 POD 미리보기]의 인쇄/PDF 기능을 이용해 주세요.", "red");
    }
  }

  function applyParagraphAccept(container, block) {
    pushUndoSnapshot(block.sourceLabel + " 교정 수락");
    block.currentText = block.suggestedText;
    block.lastProofreadText = block.suggestedText;
    block.needsProofread = false;
    block.userEdited = false;
    block.status = "accepted";
    block.savedAt = persistState();
    state.selectedParaId = block.id;
    addEditLog("accept", block.sourceLabel + (block.suggestionEdited ? " — 다듬은 교정 제안 수락" : " — Red Pen 교정 제안 수락"));
    persistState();
    render(container);
    window.KGAB.app.toast(
      block.suggestionEdited
        ? "✓ 직접 다듬은 Red Pen 교정 제안을 하단 본문에 반영하고 저장했습니다."
        : "✓ " + block.sourceLabel + " 교정 제안을 하단 본문에 반영하고 저장했습니다.",
      "emerald"
    );
  }

  function openOverwriteConfirmModal(container, block) {
    var html =
      '<div class="confirm-overwrite-box">' +
      '  <strong style="color:var(--redpen-700); font-size:1.04rem; display:block; margin-bottom:6px;">⚠️ 직접 수정한 내용이 있습니다. AI 교정 제안 문장으로 덮어쓰시겠습니까?</strong>' +
      '  <p style="margin:0; font-size:0.9rem; color:var(--ink-700);">덮어쓰기를 선택하면 현재 본문에 직접 고쳐 저장한 문장이 위쪽 교정 제안 문장으로 교체됩니다. (언제든 [↩ 실행 취소]로 되돌릴 수 있습니다.)</p>' +
      '</div>' +
      '<div class="confirm-compare-grid">' +
      '  <div class="confirm-compare-card">' +
      '    <strong style="display:block; color:var(--emerald-700); font-size:0.84rem; margin-bottom:6px;">✍️ 현재 내가 직접 수정한 본문 (유지 대상)</strong>' +
      '    <div>' + escapeHtml(block.currentText) + '</div>' +
      '  </div>' +
      '  <div class="confirm-compare-card" style="border-color:var(--redpen-200); background:#FFFBF9;">' +
      '    <strong style="display:block; color:var(--redpen-700); font-size:0.84rem; margin-bottom:6px;">🖍️ 덮어쓸 Red Pen 교정 제안</strong>' +
      '    <div>' + escapeHtml(block.suggestedText) + '</div>' +
      '  </div>' +
      '</div>' +
      '<div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">' +
      '  <button type="button" class="btn btn-primary" id="cancel-overwrite-btn">↩ 취소 (내 수정본 유지)</button>' +
      '  <button type="button" class="btn btn-redpen" id="confirm-overwrite-btn">✓ 덮어쓰기 (교정 제안 적용)</button>' +
      '</div>';

    window.KGAB.app.openModal("⚠️ 덮어쓰기 확인 — " + block.sourceLabel, html, false);

    var cancelBtn = document.getElementById("cancel-overwrite-btn");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", function () {
        window.KGAB.app.closeModal();
        window.KGAB.app.toast("직접 수정한 본문을 그대로 지켰습니다.", "emerald");
      });
    }
    var confirmBtn = document.getElementById("confirm-overwrite-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        window.KGAB.app.closeModal();
        applyParagraphAccept(container, block);
      });
    }
  }

  function openBulkOverwriteConfirmModal(container, editedParas) {
    var html =
      '<div class="confirm-overwrite-box">' +
      '  <strong style="color:var(--redpen-700); font-size:1.04rem; display:block; margin-bottom:6px;">⚠️ 직접 수정한 문단이 ' + editedParas.length + '개 있습니다. AI 교정 제안 문장으로 덮어쓰시겠습니까?</strong>' +
      '  <p style="margin:0; font-size:0.9rem; color:var(--ink-700);">직접 수정한 문단을 보호하면서 나머지 문단만 수락하거나, 모든 문단을 교정 제안으로 덮어쓸 수 있습니다.</p>' +
      '</div>' +
      '<div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">' +
      '  <button type="button" class="btn btn-ghost" id="bulk-cancel-btn">취소</button>' +
      '  <button type="button" class="btn btn-emerald" id="bulk-safe-accept-btn">✓ 수정 안 한 문단만 수락 (내 수정본 보호)</button>' +
      '  <button type="button" class="btn btn-redpen" id="bulk-force-overwrite-btn">⚠️ 전체 덮어쓰기</button>' +
      '</div>';

    window.KGAB.app.openModal("⚠️ 전체 수락 덮어쓰기 확인", html, false);

    var cBtn = document.getElementById("bulk-cancel-btn");
    if (cBtn) cBtn.addEventListener("click", window.KGAB.app.closeModal);

    var safeBtn = document.getElementById("bulk-safe-accept-btn");
    if (safeBtn) {
      safeBtn.addEventListener("click", function () {
        window.KGAB.app.closeModal();
        pushUndoSnapshot("미수정 문단만 일괄 수락");
        var count = 0;
        var now = Date.now();
        state.paragraphs.forEach(function (p) {
          if (!p.userEdited && p.status !== "edited") {
            p.currentText = p.suggestedText;
            p.lastProofreadText = p.suggestedText;
            p.needsProofread = false;
            p.status = "accepted";
            p.savedAt = now;
            count += 1;
          }
        });
        addEditLog("accept", "직접 수정본 보호 · 나머지 " + count + "개 문단 수락");
        persistState();
        render(container);
        window.KGAB.app.toast("✓ 직접 수정한 문단은 유지하고, 나머지 " + count + "개 문단만 수락·저장했습니다.", "emerald");
      });
    }

    var forceBtn = document.getElementById("bulk-force-overwrite-btn");
    if (forceBtn) {
      forceBtn.addEventListener("click", function () {
        window.KGAB.app.closeModal();
        pushUndoSnapshot("모든 문단 덮어쓰기 수락");
        var now = Date.now();
        state.paragraphs.forEach(function (p) {
          p.currentText = p.suggestedText;
          p.lastProofreadText = p.suggestedText;
          p.needsProofread = false;
          p.userEdited = false;
          p.status = "accepted";
          p.savedAt = now;
        });
        addEditLog("accept", "전체 " + state.paragraphs.length + "개 문단 교정 제안 일괄 덮어쓰기");
        persistState();
        render(container);
        window.KGAB.app.toast("✓ 모든 문단에 Red Pen 교정 제안을 덮어쓰고 저장했습니다.", "emerald");
      });
    }
  }

  function openClearAllConfirmModal(container) {
    var html =
      '<div class="confirm-overwrite-box">' +
      '  <strong style="color:var(--redpen-700); font-size:1.04rem; display:block; margin-bottom:6px;">⚠️ 작성 중인 ' + state.selectedWeek + '주차 제목과 본문을 모두 비우시겠습니까?</strong>' +
      '  <p style="margin:0; font-size:0.9rem; color:var(--ink-700);">전체 비우기를 누르면 현재 주차의 질문 답변, 원고 제목, 문단 편집 내용이 초기화됩니다.</p>' +
      '</div>' +
      '<div style="display:flex; justify-content:flex-end; gap:10px; flex-wrap:wrap;">' +
      '  <button type="button" class="btn btn-primary" id="cancel-clear-all-btn">↩ 취소 (내 글 유지)</button>' +
      '  <button type="button" class="btn btn-redpen" id="confirm-clear-all-btn">🗑️ 전체 비우기</button>' +
      '</div>';

    window.KGAB.app.openModal("⚠️ 전체 비우기 확인", html, false);

    var cancelBtn = document.getElementById("cancel-clear-all-btn");
    if (cancelBtn) cancelBtn.addEventListener("click", window.KGAB.app.closeModal);

    var confirmBtn = document.getElementById("confirm-clear-all-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        window.KGAB.app.closeModal();
        stopRecording();
        state.qa.answers = state.qa.activeQuestions.map(function () { return ""; });
        state.extraStories = [];
        state.extraFreeText = "";
        state.checklistManualDone = {};
        state.integratedDraftText = "";
        state.integratedManualOverride = false;
        state.lastCleanReport = null;
        state.showCleanDetails = false;
        state.essayTitle = "";
        state.titleUserEdited = false;
        state.titleCandidates = [];
        state.showTitleSuggestions = false;
        state.paragraphs = [];
        state.selectedParaId = null;
        state.activeSentenceEdit = null;
        state.activeSupplementIdx = null;
        state.supplementAnswer = "";
        state.editHistory = [];
        state.finalSavedAt = null;
        persistState();
        render(container);
        window.KGAB.app.toast("현재 주차의 초고와 제목을 깔끔하게 비웠습니다.", "emerald");
      });
    }
  }

  function bindEvents(container) {
    /* 0-0. 1~10 Week Book Map Stamps, Emotional Safety Skip & Large 16pt Print */
    container.querySelectorAll("[data-bookmap-week]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var w = parseInt(btn.getAttribute("data-bookmap-week"), 10);
        if (w && w !== state.selectedWeek) selectWeek(w);
      });
    });

    var skipWeekBtn = document.getElementById("skip-to-other-week-btn");
    if (skipWeekBtn) {
      skipWeekBtn.addEventListener("click", function () {
        var w = parseInt(skipWeekBtn.getAttribute("data-skip-week"), 10);
        if (w) {
          selectWeek(w);
          window.KGAB.app.toast("🌿 마음이 편안한 " + w + "주차 주제로 가볍게 옮겨 왔습니다.", "emerald");
        }
      });
    }

    var print16Btn = document.getElementById("print-large-16pt-btn");
    var step4Print16Btn = document.getElementById("step4-print-16pt-btn");
    [print16Btn, step4Print16Btn].forEach(function (b) {
      if (b) b.addEventListener("click", printLarge16ptSheet);
    });

    var letterImgBtn = document.getElementById("save-family-letter-btn");
    var step4LetterImgBtn = document.getElementById("step4-letter-img-btn");
    [letterImgBtn, step4LetterImgBtn].forEach(function (b) {
      if (b) b.addEventListener("click", saveFamilyLetterImage);
    });

    var shareKakaoBtn = document.getElementById("share-kakao-btn");
    var step4ShareKakaoBtn = document.getElementById("step4-share-kakao-btn");
    [shareKakaoBtn, step4ShareKakaoBtn].forEach(function (b) {
      if (b) b.addEventListener("click", shareManuscriptToKakao);
    });

    var sidebarPodBtn = document.getElementById("sidebar-pod-preview-btn");
    if (sidebarPodBtn) {
      sidebarPodBtn.addEventListener("click", function () {
        if (state.paragraphs.length === 0 && !getActiveUserDraftText().trim()) {
          window.KGAB.app.toast("먼저 질문에 답하시거나 이야기를 적어 주시면 종이책 펼침면을 보여 드립니다.", "red");
          return;
        }
        openPodPreviewModal();
      });
    }

    /* 0. Living Textbook Banner Back to Landing Roadmap */
    var backLandingBtn = document.getElementById("back-to-landing-roadmap-btn");
    if (backLandingBtn) {
      backLandingBtn.addEventListener("click", function () {
        if (window.KGAB.app && window.KGAB.app.navigate) {
          window.KGAB.app.navigate("landing");
        }
      });
    }

    /* 0-A. Global Studio Fold / Unfold Controls */
    container.querySelectorAll("[data-studio-fold]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-studio-fold");
        if (!key || state.collapsedSections[key] === undefined) return;
        state.collapsedSections[key] = !state.collapsedSections[key];
        if (key === "energyDiag") state.energyDiagnosis.collapsed = state.collapsedSections[key];
        persistState();
        render(container);
      });
    });

    var expandAllStudioBtn = document.getElementById("studio-expand-all-btn");
    if (expandAllStudioBtn) {
      expandAllStudioBtn.addEventListener("click", function () {
        Object.keys(state.collapsedSections).forEach(function (k) { state.collapsedSections[k] = false; });
        state.energyDiagnosis.collapsed = false;
        persistState();
        render(container);
        window.KGAB.app.toast("📂 체험관의 모든 작업창을 펼쳤습니다.", "emerald");
      });
    }

    var focusModeStudioBtn = document.getElementById("studio-focus-mode-btn");
    if (focusModeStudioBtn) {
      focusModeStudioBtn.addEventListener("click", function () {
        state.collapsedSections.livingBanner = true;
        state.collapsedSections.energyDiag = true;
        state.collapsedSections.themePicker = true;
        state.collapsedSections.questionGuide = false;
        state.collapsedSections.sparkWidget = true;
        state.collapsedSections.redPenStudio = false;
        state.energyDiagnosis.collapsed = true;
        persistState();
        render(container);
        window.KGAB.app.toast("🎯 안내·진단 창을 접고 글쓰기·빨간 펜 수술 창만 넓게 펼쳤습니다.", "emerald");
      });
    }

    /* 0-B. 3-Minute Energy Coordinate Diagnosis (5x5 = 25 Combinations) Interactions */
    container.querySelectorAll("[data-energy-axis]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var axis = btn.getAttribute("data-energy-axis");
        var val = parseInt(btn.getAttribute("data-energy-val"), 10);
        if (!val || val < 1 || val > 5) return;
        if (axis === "emotion") state.energyDiagnosis.emotion = val;
        if (axis === "energy") state.energyDiagnosis.energy = val;
        state.energyDiagnosis.diagnosed = true;
        persistState();
        render(container);
      });
    });

    var runEnergyBtn = document.getElementById("run-energy-diag-btn");
    if (runEnergyBtn) {
      runEnergyBtn.addEventListener("click", function () {
        state.energyDiagnosis.diagnosed = true;
        var prof = getEnergyProfile25(state.energyDiagnosis.emotion, state.energyDiagnosis.energy);
        addEditLog("energy-diagnosis", "5×5 에너지 좌표 (" + state.energyDiagnosis.emotion + "," + state.energyDiagnosis.energy + ") " + prof.coordName);
        persistState();
        render(container);
        if (window.KGAB.app && window.KGAB.app.toast) {
          window.KGAB.app.toast("🧭 좌표 (" + state.energyDiagnosis.emotion + "×" + state.energyDiagnosis.energy + ") 「" + prof.coordName + "」 진단 저장 완료!", "emerald");
        }
      });
    }

    var warmupBtn = document.getElementById("apply-warmup-question-btn");
    if (warmupBtn) {
      warmupBtn.addEventListener("click", function () {
        var qText = String(warmupBtn.getAttribute("data-warmup-q") || "").trim();
        if (!qText) return;
        var existing = state.qa.activeQuestions.indexOf(qText);
        if (existing !== -1) {
          state.qa.selected[existing] = true;
        } else {
          state.qa.activeQuestions.push(qText);
          state.qa.selected.push(true);
          state.qa.answers.push("");
          if (!Array.isArray(state.qa.customQuestions)) state.qa.customQuestions = [];
          state.qa.customQuestions.push({ text: qText, addedAt: Date.now() });
        }
        state.collapsedSections.questionGuide = false;
        addEditLog("warmup", "에너지 맞춤 오감 워밍업 질문 선택 (“" + qText.slice(0, 22) + "...”)");
        persistState();
        render(container);
        window.KGAB.app.toast("🌿 맞춤 오감 워밍업 질문을 질문 목록에 추가하고 답변창을 열었습니다.", "emerald");
      });
    }

    container.querySelectorAll("[data-energy-goto-week]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var w = parseInt(btn.getAttribute("data-energy-goto-week"), 10);
        if (!w || w < 1 || w > 10) return;
        selectWeek(w);
        var wObj = getWeekObjByNum(w);
        if (window.KGAB.app && window.KGAB.app.toast && wObj) {
          window.KGAB.app.toast("🧭 에너지 추천 주차 " + w + "주차 「" + wObj.title.split(":")[0].trim() + "」로 이동했습니다.", "emerald");
        }
      });
    });

    /* 1. Theme Buttons */
    container.querySelectorAll(".theme-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var w = parseInt(btn.getAttribute("data-week"), 10);
        if (w !== state.selectedWeek) {
          stopRecording();
          persistState();
          state.selectedWeek = w;
          loadWeekState(w);
          render(container);
        }
      });
    });

    /* 2. Privacy Gate Checkbox */
    var privChk = document.getElementById("studio-privacy-check");
    if (privChk) {
      privChk.addEventListener("change", function () {
        state.privacyChecked = privChk.checked;
        var polishBtn = document.getElementById("polish-voice-btn");
        var expandBtn = document.getElementById("expand-essay-btn");
        if (polishBtn) polishBtn.disabled = !state.privacyChecked || state.isNormalizing;
        if (expandBtn) expandBtn.disabled = !state.privacyChecked || state.isNormalizing;
      });
    }

    /* 3. Read-Only Reference Panel Toggle */
    var toggleRefBtn = document.getElementById("toggle-ref-panel-btn");
    if (toggleRefBtn) {
      toggleRefBtn.addEventListener("click", function () {
        state.showReferencePanel = !state.showReferencePanel;
        render(container);
      });
    }

    /* 4. Editable Title Input & Recommendation Chips */
    var titleInp = document.getElementById("manuscript-title-input");
    if (titleInp) {
      titleInp.addEventListener("input", function () {
        state.essayTitle = titleInp.value;
        state.titleUserEdited = titleInp.value.trim().length > 0;
        var savedAt = persistState();
        var statusBadge = document.getElementById("title-status-badge");
        if (statusBadge) {
          statusBadge.className = state.titleUserEdited ? "badge badge-emerald" : "badge badge-navy";
          statusBadge.textContent = state.titleUserEdited ? "✓ 직접 입력한 제목 보호됨" : "기본 안내 상태";
        }
        var saveBadge = document.getElementById("title-save-badge");
        if (saveBadge) saveBadge.textContent = formatSaveBadgeText(savedAt);
        var sidePreview = document.getElementById("sidebar-title-preview");
        if (sidePreview) sidePreview.textContent = getEffectiveTitle();
      });
    }

    var toggleTitleSuggBtn = document.getElementById("toggle-title-suggestions-btn");
    if (toggleTitleSuggBtn) {
      toggleTitleSuggBtn.addEventListener("click", function () {
        state.showTitleSuggestions = !state.showTitleSuggestions;
        persistState();
        render(container);
      });
    }

    container.querySelectorAll("[data-apply-title]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var chosen = btn.getAttribute("data-apply-title");
        if (!chosen) return;
        state.essayTitle = chosen;
        state.titleUserEdited = true;
        addEditLog("title", "추천 원고 제목 적용 (“" + chosen + "”)");
        persistState();
        render(container);
        window.KGAB.app.toast("🏷️ 원고 제목을 “" + chosen + "”으로 적용하고 저장했습니다.", "emerald");
      });
    });

    /* 5. Question Checklist Select All / Checkboxes / Per-Question Inputs & Mic */
    var selectAllBtn = document.getElementById("qa-select-all-btn");
    if (selectAllBtn) {
      selectAllBtn.addEventListener("click", function () {
        var allSelected = state.qa.selected.every(Boolean);
        state.qa.selected = state.qa.selected.map(function () { return !allSelected; });
        syncIntegratedDraft(false);
        persistState();
        render(container);
      });
    }

    container.querySelectorAll(".qa-checkbox").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var idx = parseInt(chk.getAttribute("data-q-idx"), 10);
        state.qa.selected[idx] = chk.checked;
        syncIntegratedDraft(false);
        persistState();
        render(container);
      });
    });

    /* 5-A. Quick Question Dropdown Selector */
    var quickDropdown = document.getElementById("qa-quick-select-dropdown");
    if (quickDropdown) {
      quickDropdown.addEventListener("change", function () {
        var rawVal = String(quickDropdown.value || "");
        if (!rawVal) return;
        var weekObjNow = getWeekObj();
        if (rawVal.indexOf("active:") === 0) {
          var aIdx = parseInt(rawVal.slice(7), 10);
          if (!isNaN(aIdx) && state.qa.activeQuestions[aIdx]) {
            state.qa.selected[aIdx] = true;
            syncIntegratedDraft(false);
            persistState();
            render(container);
            window.KGAB.app.toast("📌 질문 " + (aIdx + 1) + "을 선택해 답변 입력창을 열었습니다.", "emerald");
          }
        } else if (rawVal.indexOf("pool:") === 0) {
          var pIdx = parseInt(rawVal.slice(5), 10);
          var poolQ = weekObjNow && weekObjNow.questionPool && weekObjNow.questionPool[pIdx];
          if (poolQ) {
            var existingIdx = state.qa.activeQuestions.indexOf(poolQ);
            if (existingIdx !== -1) {
              state.qa.selected[existingIdx] = true;
            } else {
              state.qa.activeQuestions.push(poolQ);
              state.qa.selected.push(true);
              state.qa.answers.push("");
            }
            addEditLog("question-pool", "예비 질문 드롭다운 추가 (“" + poolQ.slice(0, 22) + "...”)");
            syncIntegratedDraft(false);
            persistState();
            render(container);
            window.KGAB.app.toast("📌 예비 질문을 질문 목록에 추가하고 답변 입력창을 열었습니다.", "emerald");
          }
        }
      });
    }

    /* 5-A. Question Swap Dropdown (Combobox) */
    container.querySelectorAll("[data-q-swap]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        var idx = parseInt(sel.getAttribute("data-q-swap"), 10);
        var nextQuestion = String(sel.value || "").trim();
        if (!nextQuestion) return;
        state.qa.activeQuestions[idx] = nextQuestion;
        state.qa.selected[idx] = true;
        addEditLog("question-swap", "질문 " + (idx + 1) + " 교체 (“" + nextQuestion.slice(0, 22) + "...”)");
        persistState();
        render(container);
        window.KGAB.app.toast(
          state.qa.answers[idx] && state.qa.answers[idx].trim()
            ? "🔄 질문 " + (idx + 1) + "을 교체했습니다. 기존에 적으신 답변 내용은 안전하게 유지되었습니다."
            : "🔄 질문 " + (idx + 1) + "을 예비 질문으로 교체했습니다.",
          "emerald"
        );
      });
    });

    /* 5-B. Per-Question Completion Checklist (Step 2 & Step 4) */
    container.querySelectorAll("[data-cl-check]").forEach(function (chk) {
      chk.addEventListener("change", function () {
        var itemKey = chk.getAttribute("data-cl-check");
        var ctx = chk.getAttribute("data-cl-context");
        var checked = chk.checked;
        if (!state.checklistManualDone) state.checklistManualDone = {};
        state.checklistManualDone[itemKey] = checked;

        if (ctx === "step4") {
          var labelPrefix = "";
          if (itemKey.indexOf("q-") === 0) {
            var qNum = parseInt(itemKey.slice(2), 10) + 1;
            labelPrefix = "질문 " + qNum + " 답변";
          } else if (itemKey.indexOf("extra") === 0) {
            labelPrefix = "추가 이야기";
          }
          var linked = getLinkedParagraphsForChecklistKey(itemKey, labelPrefix);
          if (linked.length > 0) {
            pushUndoSnapshot("질문별 Red Pen 확정 체크");
            var now = Date.now();
            linked.forEach(function (p) {
              if (checked) {
                if (p.status === "pending") {
                  p.currentText = p.suggestedText || p.currentText;
                  p.status = "accepted";
                }
                p.lastProofreadText = p.currentText;
                p.needsProofread = false;
                p.savedAt = now;
              } else {
                p.status = "pending";
              }
            });
            addEditLog("checklist", itemKey + (checked ? " Red Pen 확정 체크" : " 검토 대기로 전환"));
          }
        }
        persistState();
        render(container);
      });
    });

    container.querySelectorAll("[data-cl-jump]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var itemKey = btn.getAttribute("data-cl-jump");
        var ctx = btn.getAttribute("data-cl-context");
        var paraId = btn.getAttribute("data-cl-para");
        if (ctx === "step4" && paraId) {
          state.selectedParaId = paraId;
          persistState();
          render(container);
          var card = container.querySelector('.rp-para-card[data-para-id="' + paraId + '"]');
          if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "center" });
        } else if (itemKey && itemKey.indexOf("q-") === 0) {
          var qIdx = parseInt(itemKey.slice(2), 10);
          var qCard = document.getElementById("qa-card-" + qIdx);
          if (qCard && qCard.scrollIntoView) qCard.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
          var exBox = document.getElementById("extra-stories-box");
          if (exBox && exBox.scrollIntoView) exBox.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      });
    });

    /* 5-C. Custom Question Proposal -> AI Polish -> Route & Register into Target Week */
    var customQInp = document.getElementById("custom-question-input");
    if (customQInp) {
      customQInp.addEventListener("input", function () {
        state.customQuestionDraft = customQInp.value;
      });
      customQInp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          var analyzeBtnEl = document.getElementById("analyze-custom-question-btn");
          if (analyzeBtnEl) analyzeBtnEl.click();
        }
      });
    }

    var analyzeCustomQBtn = document.getElementById("analyze-custom-question-btn");
    if (analyzeCustomQBtn) {
      analyzeCustomQBtn.addEventListener("click", function () {
        var raw = String(state.customQuestionDraft || (customQInp ? customQInp.value : "") || "").trim();
        if (raw.length < 3) {
          window.KGAB.app.toast("제안하실 질문이나 주제를 3글자 이상 입력해 주세요.", "red");
          if (customQInp) customQInp.focus();
          return;
        }
        var res = getEngine().evaluateAndRouteCustomQuestion(raw, window.KGAB.curriculumData, state.selectedWeek);
        if (!res) return;
        state.customQuestionReview = {
          originalQuestion: res.originalQuestion,
          refinedQuestion: res.refinedQuestion,
          targetWeek: res.recommendedWeek,
          improvements: res.improvements,
          matchedKeywords: res.matchedKeywords,
          reason: res.reason,
          confidence: res.confidence
        };
        render(container);
        window.KGAB.app.toast("✨ AI가 열린 구술 질문으로 다듬고 " + res.recommendedWeek + "주차를 최적 주차로 판별했습니다.", "emerald");
      });
    }

    var cqRefinedInp = document.getElementById("cq-refined-input");
    if (cqRefinedInp) {
      cqRefinedInp.addEventListener("input", function () {
        if (state.customQuestionReview) {
          state.customQuestionReview.refinedQuestion = cqRefinedInp.value;
        }
      });
    }

    var cqTargetSel = document.getElementById("cq-target-week-select");
    if (cqTargetSel) {
      cqTargetSel.addEventListener("change", function () {
        if (state.customQuestionReview) {
          state.customQuestionReview.targetWeek = parseInt(cqTargetSel.value, 10) || state.selectedWeek;
          render(container);
        }
      });
    }

    var cancelCustomQBtn = document.getElementById("cancel-custom-question-btn");
    if (cancelCustomQBtn) {
      cancelCustomQBtn.addEventListener("click", function () {
        state.customQuestionReview = null;
        render(container);
      });
    }

    var confirmCustomQBtn = document.getElementById("confirm-custom-question-btn");
    if (confirmCustomQBtn) {
      confirmCustomQBtn.addEventListener("click", function () {
        if (!state.customQuestionReview) return;
        var finalQ = String((cqRefinedInp ? cqRefinedInp.value : state.customQuestionReview.refinedQuestion) || "").trim();
        var targetWeek = parseInt((cqTargetSel ? cqTargetSel.value : state.customQuestionReview.targetWeek), 10) || state.selectedWeek;
        if (!finalQ) {
          window.KGAB.app.toast("등록할 질문 문장을 입력해 주세요.", "red");
          return;
        }

        stopRecording();
        persistState();

        var rec = readWeekRecord(targetWeek);
        if (!Array.isArray(rec.qa.customQuestions)) rec.qa.customQuestions = [];
        var alreadyInCustom = rec.qa.customQuestions.some(function (item) { return item && item.text === finalQ; });
        if (!alreadyInCustom) {
          rec.qa.customQuestions.push({
            id: "cq-" + Date.now(),
            text: finalQ,
            originalPrompt: state.customQuestionReview.originalQuestion,
            createdAt: Date.now()
          });
        }
        var existingSlot = rec.qa.activeQuestions.indexOf(finalQ);
        var newSlotIdx;
        if (existingSlot === -1) {
          rec.qa.activeQuestions.push(finalQ);
          rec.qa.selected.push(true);
          rec.qa.answers.push("");
          newSlotIdx = rec.qa.activeQuestions.length - 1;
        } else {
          rec.qa.selected[existingSlot] = true;
          newSlotIdx = existingSlot;
        }
        rec.editHistory = rec.editHistory || [];
        var now = new Date();
        rec.editHistory.unshift({
          time: String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0"),
          type: "custom-question",
          summary: "나만의 새 질문 등록 (" + targetWeek + "주차 질문 " + (newSlotIdx + 1) + ")"
        });

        writeWeekRecord(targetWeek, rec);
        state.selectedWeek = targetWeek;
        state.customQuestionDraft = "";
        state.customQuestionReview = null;
        loadWeekState(targetWeek);
        persistState();
        render(container);

        var targetCard = document.getElementById("qa-card-" + newSlotIdx);
        if (targetCard && targetCard.scrollIntoView) {
          targetCard.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        window.KGAB.app.toast("✓ " + targetWeek + "주차 질문 목록(체크리스트·드롭다운)에 추가하고 이동했습니다! 바로 답변해 보세요.", "emerald");
      });
    }

    /* 5-D. Spontaneous Spark Story Widget -> Auto Chapter Routing + Auto Red Pen Registration */
    var sparkInp = document.getElementById("spark-story-input");
    if (sparkInp) {
      sparkInp.addEventListener("input", function () {
        state.sparkStoryDraft = sparkInp.value;
      });
    }

    var sparkMicBtn = document.getElementById("spark-mic-btn");
    if (sparkMicBtn) {
      sparkMicBtn.addEventListener("click", function () {
        if (state.isRecording && state.recordingTarget && state.recordingTarget.type === "spark") {
          stopRecording();
          render(container);
        } else {
          stopRecording();
          startRecording(container, { type: "spark" });
        }
      });
    }

    var submitSparkBtn = document.getElementById("submit-spark-story-btn");
    if (submitSparkBtn) {
      submitSparkBtn.addEventListener("click", function () {
        var rawStory = String(state.sparkStoryDraft || (sparkInp ? sparkInp.value : "") || "").trim();
        if (rawStory.length < 5) {
          window.KGAB.app.toast("떠오른 이야기를 한 문장(5자) 이상 입력하거나 말씀해 주세요.", "red");
          if (sparkInp) sparkInp.focus();
          return;
        }
        stopRecording();
        syncLiveEditorsFromDom(container);
        persistState();

        var res = getEngine().classifyFreeStoryToChapter(rawStory, window.KGAB.curriculumData, state.selectedWeek);
        if (!res) return;

        var targetWeek = res.targetWeek;
        var rec = readWeekRecord(targetWeek);
        if (!Array.isArray(rec.extraStories)) rec.extraStories = [];
        rec.extraStories.push({
          id: res.storyId,
          text: res.cleanedText,
          rawText: rawStory,
          fromWeek: state.selectedWeek,
          targetWeek: targetWeek,
          reason: res.reason,
          createdAt: Date.now(),
          included: true
        });
        if (!Array.isArray(rec.paragraphs)) rec.paragraphs = [];
        rec.paragraphs.push(res.redPenBlock);
        rec.selectedParaId = res.redPenBlock.id;

        if (!rec.integratedManualOverride) {
          rec.integratedDraftText = rec.integratedDraftText
            ? (rec.integratedDraftText + "\n\n" + res.cleanedText)
            : res.cleanedText;
        }

        rec.editHistory = rec.editHistory || [];
        var now = new Date();
        rec.editHistory.unshift({
          time: String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0"),
          type: "spark-story",
          summary: "떠오른 추가 이야기 자동 분류·Red Pen 등록 (" + targetWeek + "주차)"
        });

        writeWeekRecord(targetWeek, rec);

        if (targetWeek === state.selectedWeek) {
          loadWeekState(targetWeek);
          persistState();
        }

        state.sparkStoryDraft = "";
        state.sparkStoryResult = {
          targetWeek: targetWeek,
          weekTitle: res.weekObj ? res.weekObj.title.split(":")[0].trim() : (targetWeek + "주차"),
          reason: res.reason,
          matchedKeywords: res.matchedKeywords,
          storyId: res.storyId,
          paraId: res.redPenBlock.id
        };
        render(container);
        window.KGAB.app.toast(
          "💡 " + targetWeek + "주차 ‘" + state.sparkStoryResult.weekTitle + "’의 추가 자유 구술 이야기 & 4단계 Red Pen 교정 목록에 자동 등록되었습니다!",
          "emerald"
        );
      });
    }

    var gotoSparkBtn = document.getElementById("goto-spark-week-btn");
    if (gotoSparkBtn) {
      gotoSparkBtn.addEventListener("click", function () {
        var tw = parseInt(gotoSparkBtn.getAttribute("data-target-week"), 10);
        var pid = gotoSparkBtn.getAttribute("data-target-para");
        if (!tw) return;
        stopRecording();
        persistState();
        if (tw !== state.selectedWeek) {
          state.selectedWeek = tw;
          loadWeekState(tw);
        }
        if (pid) state.selectedParaId = pid;
        persistState();
        render(container);
        var card = pid ? container.querySelector('.rp-para-card[data-para-id="' + pid + '"]') : document.getElementById("mastery-section");
        if (card && card.scrollIntoView) card.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }

    container.querySelectorAll("[data-extra-story-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sid = btn.getAttribute("data-extra-story-del");
        state.extraStories = (state.extraStories || []).filter(function (st) { return st.id !== sid; });
        state.paragraphs = (state.paragraphs || []).filter(function (p) { return p.sourceKey !== sid; });
        syncIntegratedDraft(false);
        addEditLog("delete", "추가 자유 구술 이야기 삭제");
        persistState();
        render(container);
        window.KGAB.app.toast("추가 자유 구술 이야기를 목록에서 제거했습니다.", "emerald");
      });
    });

    container.querySelectorAll(".qa-textarea").forEach(function (ta) {
      ta.addEventListener("input", function () {
        var idx = parseInt(ta.getAttribute("data-q-input"), 10);
        state.qa.answers[idx] = ta.value;
        syncIntegratedDraft(false);
        persistState();

        var voiceArea = document.getElementById("voice-input-area");
        if (voiceArea && !state.integratedManualOverride) {
          voiceArea.value = state.integratedDraftText;
        }
        var det = document.getElementById("studio-element-detector");
        if (det) det.innerHTML = renderElementDetectorHtml(getActiveUserDraftText());
        var preBtn = document.getElementById("run-preclean-btn");
        if (preBtn) preBtn.disabled = !getActiveUserDraftText().trim();

        /* Live-sync Step 2 per-question completion checklist pill without losing textarea focus */
        var hasVal = ta.value.trim().length > 0;
        var clStep2Chk = container.querySelector('[data-cl-check="q-' + idx + '"][data-cl-context="step2"]');
        if (clStep2Chk) {
          var pill = clStep2Chk.closest(".q-check-pill");
          if (pill && !pill.classList.contains("st-redpen")) {
            pill.classList.toggle("st-written", hasVal);
            pill.classList.toggle("st-empty", !hasVal);
            clStep2Chk.checked = hasVal;
            var tag = pill.querySelector(".q-state-tag");
            if (tag) {
              tag.className = "q-state-tag " + (hasVal ? "written" : "empty");
              tag.textContent = hasVal ? "작성완료" : "미작성";
            }
          }
        }
        updateLiveMetricsDom(container);
        scheduleAutoSave();
        updateLivePaperBookDom();
      });
    });

    container.querySelectorAll("[data-q-mic]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-q-mic"), 10);
        if (state.isRecording && state.recordingTarget && state.recordingTarget.type === "question" && state.recordingTarget.index === idx) {
          stopRecording();
          render(container);
        } else {
          stopRecording();
          startRecording(container, { type: "question", index: idx });
        }
      });
    });

    container.querySelectorAll("[data-q-clear]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-q-clear"), 10);
        state.qa.answers[idx] = "";
        syncIntegratedDraft(false);
        persistState();
        render(container);
      });
    });

    /* 6. Integrated Draft Textarea, 0.5s Debounced Auto-Save, Resync, Clear & Mic */
    var voiceArea = document.getElementById("voice-input-area");
    if (voiceArea) {
      voiceArea.addEventListener("input", function () {
        state.integratedDraftText = voiceArea.value;
        state.integratedManualOverride = true;
        if (voiceSession && voiceSession.target && voiceSession.target.type === "integrated") {
          voiceSession.committedText = voiceArea.value.trim();
          voiceSession.interimText = "";
        }
        scheduleAutoSave();
        var det = document.getElementById("studio-element-detector");
        if (det) det.innerHTML = renderElementDetectorHtml(state.integratedDraftText);
        var preBtn = document.getElementById("run-preclean-btn");
        if (preBtn) preBtn.disabled = !state.integratedDraftText.trim();
        updateLiveMetricsDom(container);
        updateLivePaperBookDom();
      });
    }

    var resyncBtn = document.getElementById("resync-qa-btn");
    if (resyncBtn) {
      resyncBtn.addEventListener("click", function () {
        syncIntegratedDraft(true);
        persistState();
        render(container);
        window.KGAB.app.toast("체크된 질문 답변들을 순서대로 다시 취합했습니다.", "emerald");
      });
    }

    var clearBtn = document.getElementById("clear-voice-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        var hasContent = Boolean(getActiveUserDraftText().trim() || state.paragraphs.length > 0 || state.essayTitle.trim());
        if (hasContent) {
          openClearAllConfirmModal(container);
        } else {
          window.KGAB.app.toast("이미 비어 있습니다.", "emerald");
        }
      });
    }

    var micBtn = document.getElementById("stt-mic-btn");
    if (micBtn) {
      micBtn.addEventListener("click", function () {
        if (state.isRecording && state.recordingTarget && state.recordingTarget.type === "integrated") {
          stopRecording();
          render(container);
        } else {
          stopRecording();
          startRecording(container, { type: "integrated" });
        }
      });
    }

    /* 7. 1st-Pass Auto Cleaning Button */
    var preCleanBtn = document.getElementById("run-preclean-btn");
    if (preCleanBtn) {
      preCleanBtn.addEventListener("click", function () {
        stopRecording();
        var engine = getEngine();
        var raw = getActiveUserDraftText();
        if (!raw.trim()) {
          window.KGAB.app.toast("먼저 질문에 답하거나 구술 내용을 입력해 주세요.", "red");
          return;
        }
        if (!state.integratedManualOverride) {
          for (var i = 0; i < state.qa.answers.length; i++) {
            if (state.qa.answers[i].trim()) {
              state.qa.answers[i] = engine.preprocessDictation(state.qa.answers[i]).cleaned;
            }
          }
        }
        var report = engine.preprocessDictation(raw);
        state.lastCleanReport = report;
        state.integratedDraftText = report.cleaned;
        addEditLog("clean", "1차 구술 자동 정제 (간투사 " + report.stats.fillersRemoved + " · 반복어 " + report.stats.repeatsCollapsed + " · 오탈자 " + report.stats.typosFixed + ")");
        persistState();
        render(container);
        window.KGAB.app.toast(
          report.stats.totalChanges > 0
            ? "🧹 1차 자동 정제 완료: 총 " + report.stats.totalChanges + "건의 구술 노이즈를 깔끔하게 정리했습니다."
            : "✓ 구술 문장이 이미 깔끔합니다! 확장 또는 말투 다듬기를 실행해 보세요.",
          "emerald"
        );
      });
    }

    var toggleCleanBtn = document.getElementById("toggle-clean-details-btn");
    if (toggleCleanBtn) {
      toggleCleanBtn.addEventListener("click", function () {
        state.showCleanDetails = !state.showCleanDetails;
        render(container);
      });
    }

    var authorInput = document.getElementById("studio-author-name");
    if (authorInput) {
      authorInput.addEventListener("input", function () {
        state.authorName = authorInput.value.trim();
        persistState();
        updateLivePaperBookDom();
      });
    }

    var honorificInput = document.getElementById("studio-author-honorific");
    if (honorificInput) {
      honorificInput.addEventListener("input", function () {
        state.authorHonorific = honorificInput.value.trim();
        persistState();
      });
    }

    var viewPromptBtn = document.getElementById("view-prompt-btn");
    if (viewPromptBtn) {
      viewPromptBtn.addEventListener("click", function () {
        var weekObj = getWeekObj();
        var promptText = getEngine().buildRedPenPrompt(weekObj, getActiveUserDraftText() || "(여기에 저자님이 직접 구술·입력한 본문이 들어갑니다)");
        var html =
          '<p style="font-size:0.88rem; color:var(--ink-700); margin-bottom:12px;">K-GAB 지능형 필사 비서는 <strong>1차 구술 자동 정제</strong>와 <strong>빨간 펜 3단어 수술(상투적 미화·기계적 번역투·허구의 수식 제거)</strong>, 그리고 <strong>사투리·입말 보존 원칙</strong>을 함께 지킵니다.</p>' +
          '<pre style="background:var(--bg-paper); border:1px solid var(--border-strong); border-radius:10px; padding:16px; white-space:pre-wrap; font-family:var(--font-sans); font-size:0.86rem; line-height:1.7; max-height:420px; overflow-y:auto;">' + escapeHtml(promptText) + '</pre>';
        window.KGAB.app.openModal("📄 K-GAB 원고 다듬기 원칙 (사투리 보존 · 사실 왜곡 금지)", html, false);
      });
    }

    /* 8. Expand / Polish / Deepen More / Gemini Settings / Final Save / Proofread All */
    var polishBtn = document.getElementById("polish-voice-btn");
    if (polishBtn) polishBtn.addEventListener("click", function () { runExpandOrPolish(container, "polish"); });

    var expandBtn = document.getElementById("expand-essay-btn");
    if (expandBtn) expandBtn.addEventListener("click", function () { runExpandOrPolish(container, "expand"); });

    var expandMoreBtn = document.getElementById("expand-more-btn");
    if (expandMoreBtn) expandMoreBtn.addEventListener("click", function () { runDeepenMore(container); });

    var geminiBtn = document.getElementById("open-gemini-settings-btn");
    if (geminiBtn) geminiBtn.addEventListener("click", function () { openGeminiSettingsModal(container); });

    var proofreadAllBtn = document.getElementById("proofread-all-added-btn");
    if (proofreadAllBtn) proofreadAllBtn.addEventListener("click", function () { runProofreadAllAdded(container); });

    var finalSaveBtn = document.getElementById("final-save-all-btn");
    if (finalSaveBtn) finalSaveBtn.addEventListener("click", function () { runFinalSaveWithAutoProofread(container); });

    var exportTxtBtn = document.getElementById("export-txt-btn");
    if (exportTxtBtn) exportTxtBtn.addEventListener("click", exportFinalManuscriptTxt);

    /* 9. 1-Click Supplementary Question Cards */
    container.querySelectorAll("[data-sup-q-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var idx = parseInt(btn.getAttribute("data-sup-q-idx"), 10);
        state.activeSupplementIdx = state.activeSupplementIdx === idx ? null : idx;
        state.supplementAnswer = "";
        render(container);
        var ta = document.getElementById("supplement-answer-input");
        if (ta) ta.focus();
      });
    });

    var supTa = document.getElementById("supplement-answer-input");
    if (supTa) {
      supTa.addEventListener("input", function () {
        state.supplementAnswer = supTa.value;
      });
    }

    var supMicBtn = document.getElementById("sup-mic-btn");
    if (supMicBtn) {
      supMicBtn.addEventListener("click", function () {
        if (state.isRecording && state.recordingTarget && state.recordingTarget.type === "supplement") {
          stopRecording();
          render(container);
        } else {
          stopRecording();
          startRecording(container, { type: "supplement" });
        }
      });
    }

    var cancelSupBtn = document.getElementById("cancel-supplement-btn");
    if (cancelSupBtn) {
      cancelSupBtn.addEventListener("click", function () {
        state.activeSupplementIdx = null;
        state.supplementAnswer = "";
        render(container);
      });
    }

    var applySupBtn = document.getElementById("apply-supplement-btn");
    if (applySupBtn) {
      applySupBtn.addEventListener("click", function () {
        var answer = String(state.supplementAnswer || "").trim();
        if (!answer) {
          window.KGAB.app.toast("보충 질문에 한 줄 이상 답변을 입력하거나 말씀해 주세요.", "red");
          return;
        }
        syncLiveEditorsFromDom(container);
        pushUndoSnapshot("보충 질문 답변 반영 및 재확장");
        var weekObj = getWeekObj();
        var engine = getEngine();
        var supQs = engine.getSupplementaryQuestions(weekObj, "");
        var qText = (supQs[state.activeSupplementIdx] && supQs[state.activeSupplementIdx].question) || "보충 질문";

        var merged = engine.integrateSupplementAndExpand(weekObj, state.paragraphs, qText, answer);
        var now = Date.now();
        state.paragraphs = merged.map(function (b) {
          b.savedAt = now;
          b.lastProofreadText = b.currentText;
          b.needsProofread = false;
          return b;
        });
        state.activeSupplementIdx = null;
        state.supplementAnswer = "";
        var fullText = state.paragraphs.map(function (p) { return p.currentText; }).join("\n\n");
        updateTitlesFromBody(weekObj, fullText);
        var totalChars = getTotalManuscriptChars();
        addEditLog("supplement", "보충 질문 답변 통합 및 " + totalChars.toLocaleString() + "자로 확장 완료");
        persistState();
        render(container);
        window.KGAB.app.toast("✨ 보충 답변을 본문에 자연스럽게 녹여 " + totalChars.toLocaleString() + "자로 완성했습니다!", "emerald");
      });
    }

    /* 10. Paragraph Red Pen Studio Global Controls */
    container.querySelectorAll("[data-view-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.paraViewMode = btn.getAttribute("data-view-mode");
        persistState();
        render(container);
      });
    });

    var instantRecheckAllBtn = document.getElementById("instant-recheck-all-btn");
    if (instantRecheckAllBtn) {
      instantRecheckAllBtn.addEventListener("click", function () {
        syncLiveEditorsFromDom(container);
        if (state.paragraphs.length === 0) return;
        pushUndoSnapshot("추가 문장 Red Pen 즉시 점검");
        var engine = getEngine();
        var updatedCount = 0;
        var now = Date.now();
        state.paragraphs.forEach(function (blk) {
          var rec = engine.recheckParagraphRedPen(blk);
          blk.originalText = rec.originalText || blk.currentText;
          blk.suggestedText = rec.suggestedText || blk.currentText;
          blk.diffReasons = rec.diffReasons;
          blk.cleaningStats = rec.cleaningStats;
          blk.cleaningLogs = rec.cleaningLogs;
          blk.suggestionEdited = false;
          blk.needsProofread = false;
          blk.lastProofreadText = blk.currentText;
          blk.savedAt = now;
          if (rec.hasChanges) {
            blk.status = "pending";
            updatedCount += 1;
          }
        });
        addEditLog("instant-recheck", "전체 문단 추가 문장 Red Pen 즉시 점검 (" + updatedCount + "개 문단 교정 제안 갱신)");
        persistState();
        render(container);
        window.KGAB.app.toast(
          updatedCount > 0
            ? "🔍 추가 입력된 문장을 포함해 " + updatedCount + "개 문단의 새 Red Pen 교정 제안을 즉시 생성했습니다! 위 제안 박스를 확인해 주세요."
            : "✓ 모든 문단의 추가 문장을 점검했습니다. 오탈자·문맥 이상이 없습니다!",
          "emerald"
        );
      });
    }

    var acceptAllBtn = document.getElementById("accept-all-paras-btn");
    if (acceptAllBtn) {
      acceptAllBtn.addEventListener("click", function () {
        var editedParas = state.paragraphs.filter(function (p) {
          return (p.userEdited || p.status === "edited") && p.currentText.trim() !== p.suggestedText.trim();
        });
        if (editedParas.length > 0) {
          openBulkOverwriteConfirmModal(container, editedParas);
          return;
        }
        pushUndoSnapshot("모든 문단 수락");
        var now = Date.now();
        state.paragraphs.forEach(function (p) {
          p.currentText = p.suggestedText;
          p.lastProofreadText = p.suggestedText;
          p.needsProofread = false;
          p.userEdited = false;
          p.status = "accepted";
          p.savedAt = now;
        });
        addEditLog("accept", "전체 " + state.paragraphs.length + "개 문단 교정 제안 일괄 수락");
        persistState();
        render(container);
        window.KGAB.app.toast("✓ 모든 문단의 Red Pen 교정 제안을 본문에 반영하고 저장했습니다.", "emerald");
      });
    }

    var addParaBtn = document.getElementById("add-new-para-btn");
    if (addParaBtn) {
      addParaBtn.addEventListener("click", function () {
        pushUndoSnapshot("새 문단 추가");
        var now = Date.now();
        var newId = "rp-para-" + now + "-new";
        var newBlock = {
          id: newId,
          sourceLabel: "직접 추가 문단",
          slotType: "user",
          rawBeforeClean: "",
          originalText: "여기에 새로 덧붙이고 싶은 이야기를 적어 주세요.",
          suggestedText: "여기에 새로 덧붙이고 싶은 이야기를 적어 주세요.",
          currentText: "여기에 새로 덧붙이고 싶은 이야기를 적어 주세요.",
          lastProofreadText: "",
          needsProofread: true,
          cleaningStats: { fillersRemoved: 0, repeatsCollapsed: 0, typosFixed: 0, totalChanges: 0 },
          cleaningLogs: [],
          diffReasons: ["새로 추가된 문단 (입력 후 상단 [✨ 전체 오탈자·문맥 다듬기] 가능)"],
          styleMode: "memoir",
          status: "edited",
          userEdited: true,
          suggestionEdited: false,
          savedAt: now,
          editLogs: []
        };
        state.paragraphs.push(newBlock);
        state.selectedParaId = newId;
        addEditLog("insert", "새 문단 추가 (" + state.paragraphs.length + "문단)");
        persistState();
        render(container);
        var ed = container.querySelector('[data-inline-editor="' + newId + '"]');
        if (ed) ed.focus();
      });
    }

    var undoBtn = document.getElementById("undo-para-btn");
    if (undoBtn) {
      undoBtn.addEventListener("click", function () {
        var snap = state.undoStack.pop();
        if (!snap) return;
        state.paragraphs = snap.paragraphs;
        state.selectedParaId = snap.selectedParaId;
        state.editHistory = snap.editHistory;
        state.activeSentenceEdit = null;
        persistState();
        render(container);
        window.KGAB.app.toast("↩ ‘" + snap.label + "’ 작업을 되돌렸습니다.", "emerald");
      });
    }

    /* 11. Paragraph Selection & Paragraph-Level Actions */
    container.querySelectorAll("[data-select-para]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        var pid = el.getAttribute("data-select-para");
        if (state.selectedParaId !== pid) {
          state.selectedParaId = pid;
          state.activeSentenceEdit = null;
          persistState();
          render(container);
        }
      });
    });

    container.querySelectorAll("[data-para-style]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-style");
        var style = btn.getAttribute("data-style");
        var block = findParaById(pid);
        if (!block) return;
        var res = getEngine().polishTextBlock(block.originalText, style);
        block.styleMode = style;
        block.suggestedText = res.text;
        block.diffReasons = res.changes;
        block.suggestionEdited = false;
        persistState();
        render(container);
      });
    });

    container.querySelectorAll(".rp-sugg-editor").forEach(function (suggEl) {
      var pid = suggEl.getAttribute("data-sugg-editor");
      suggEl.addEventListener("input", function () {
        var block = findParaById(pid);
        if (!block) return;
        var updated = suggEl.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
        block.suggestedText = updated;
        block.suggestionEdited = true;
        persistState();
        var badge = container.querySelector('[data-sugg-edited-badge="' + pid + '"]');
        if (badge) badge.style.display = "inline-flex";
      });
      suggEl.addEventListener("blur", function () {
        var block = findParaById(pid);
        if (!block) return;
        var updated = suggEl.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
        if (updated !== block.suggestedText) {
          block.suggestedText = updated;
          block.suggestionEdited = true;
        }
        persistState();
      });
    });

    container.querySelectorAll("[data-para-accept]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-accept");
        var block = findParaById(pid);
        if (!block) return;
        var suggEl = container.querySelector('[data-sugg-editor="' + pid + '"]');
        if (suggEl) {
          var liveSugg = suggEl.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
          if (liveSugg) block.suggestedText = liveSugg;
        }
        var hasDirectEdits = Boolean(block.userEdited || block.status === "edited");
        if (hasDirectEdits && block.currentText.trim() !== block.suggestedText.trim()) {
          openOverwriteConfirmModal(container, block);
          return;
        }
        applyParagraphAccept(container, block);
      });
    });

    container.querySelectorAll("[data-para-keep]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-keep");
        var block = findParaById(pid);
        if (!block) return;
        pushUndoSnapshot(block.sourceLabel + " 원문 유지");
        block.currentText = block.originalText;
        block.lastProofreadText = block.originalText;
        block.needsProofread = false;
        block.userEdited = false;
        block.status = "kept";
        block.savedAt = persistState();
        state.selectedParaId = pid;
        addEditLog("keep", block.sourceLabel + " — 내 원문 그대로 유지");
        persistState();
        render(container);
        window.KGAB.app.toast("↩ " + block.sourceLabel + " 원문을 그대로 유지하고 저장했습니다.", "emerald");
      });
    });

    container.querySelectorAll("[data-para-instant-recheck]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-instant-recheck");
        var block = findParaById(pid);
        if (!block) return;
        var editor = container.querySelector('[data-inline-editor="' + pid + '"]');
        if (editor) {
          block.currentText = editor.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
        }
        pushUndoSnapshot(block.sourceLabel + " 추가 문장 Red Pen 즉시 점검");
        var rec = getEngine().recheckParagraphRedPen(block);
        block.originalText = rec.originalText || block.currentText;
        block.suggestedText = rec.suggestedText || block.currentText;
        block.diffReasons = rec.diffReasons;
        block.cleaningStats = rec.cleaningStats;
        block.cleaningLogs = rec.cleaningLogs;
        block.suggestionEdited = false;
        block.needsProofread = false;
        block.lastProofreadText = block.currentText;
        block.status = rec.hasChanges ? "pending" : "edited";
        block.savedAt = persistState();
        state.selectedParaId = pid;
        addEditLog("instant-recheck", block.sourceLabel + " — 추가 문장 Red Pen 즉시 점검");
        persistState();
        render(container);
        window.KGAB.app.toast(
          rec.hasChanges
            ? "🔍 " + block.sourceLabel + " 추가 문장의 Red Pen 교정 제안을 즉시 생성했습니다! 위 제안 박스에서 확인 후 [✓ 문단 전체 수락]을 누르세요."
            : "✓ " + block.sourceLabel + " 추가 문장 점검 완료 — 오탈자와 문맥이 깔끔합니다!",
          "emerald"
        );
      });
    });

    container.querySelectorAll("[data-para-save]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-save");
        var block = findParaById(pid);
        if (!block) return;
        var editor = container.querySelector('[data-inline-editor="' + pid + '"]');
        if (editor) {
          block.currentText = editor.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
        }
        var singleReport = getEngine().proofreadParagraphs([block]);
        if (singleReport.hasIssues) {
          block.needsProofread = true;
          runFinalSaveWithAutoProofread(container);
          return;
        }
        block.userEdited = true;
        block.status = "edited";
        block.lastProofreadText = block.currentText;
        block.needsProofread = false;
        block.savedAt = persistState();
        addEditLog("save", block.sourceLabel + " — 직접 수정 내용 저장 완료");
        persistState();
        render(container);
        window.KGAB.app.toast("💾 " + block.sourceLabel + " 수정 내용이 저장되었습니다. (상단 상태: ✓ 직접 수정 완료)", "emerald");
      });
    });

    container.querySelectorAll("[data-para-move-up]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-move-up");
        var idx = state.paragraphs.findIndex(function (p) { return p.id === pid; });
        if (idx <= 0) return;
        pushUndoSnapshot("문단 위로 이동");
        var tmp = state.paragraphs[idx - 1];
        state.paragraphs[idx - 1] = state.paragraphs[idx];
        state.paragraphs[idx] = tmp;
        addEditLog("move", (idx + 1) + "문단을 위로 이동");
        persistState();
        render(container);
      });
    });

    container.querySelectorAll("[data-para-move-down]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-move-down");
        var idx = state.paragraphs.findIndex(function (p) { return p.id === pid; });
        if (idx === -1 || idx >= state.paragraphs.length - 1) return;
        pushUndoSnapshot("문단 아래로 이동");
        var tmp = state.paragraphs[idx + 1];
        state.paragraphs[idx + 1] = state.paragraphs[idx];
        state.paragraphs[idx] = tmp;
        addEditLog("move", (idx + 1) + "문단을 아래로 이동");
        persistState();
        render(container);
      });
    });

    container.querySelectorAll("[data-para-copy]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-copy");
        var block = findParaById(pid);
        if (!block) return;
        var textToCopy = block.currentText || "";
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(textToCopy).then(function () {
            window.KGAB.app.toast("📋 선택한 문단을 클립보드에 복사했습니다.", "emerald");
          }).catch(function () {
            fallbackCopyText(textToCopy);
          });
        } else {
          fallbackCopyText(textToCopy);
        }
        addEditLog("copy", block.sourceLabel + " 문단 복사");
        persistState();
      });
    });

    container.querySelectorAll("[data-para-recritique]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-recritique");
        var block = findParaById(pid);
        if (!block) return;
        pushUndoSnapshot("문단 재첨삭");
        var engine = getEngine();
        var cleanRes = engine.preprocessDictation(block.currentText);
        var nextModes = { memoir: "warm", warm: "concise", concise: "memoir" };
        var nextStyle = block.currentText === block.originalText ? (nextModes[block.styleMode] || "memoir") : block.styleMode;
        var polished = engine.polishTextBlock(cleanRes.cleaned || block.currentText, nextStyle);
        block.originalText = cleanRes.cleaned || block.currentText;
        block.suggestedText = polished.text;
        block.cleaningStats = cleanRes.stats;
        block.diffReasons = polished.changes;
        block.styleMode = nextStyle;
        block.suggestionEdited = false;
        block.needsProofread = false;
        block.lastProofreadText = block.currentText;
        block.status = "pending";
        block.savedAt = persistState();
        addEditLog("recritique", block.sourceLabel + " 문단 재첨삭 실행");
        persistState();
        render(container);
        window.KGAB.app.toast("✨ 현재 수정된 본문을 기준으로 새 Red Pen 교정 제안을 생성했습니다.", "emerald");
      });
    });

    container.querySelectorAll("[data-para-delete]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-delete");
        var idx = state.paragraphs.findIndex(function (p) { return p.id === pid; });
        if (idx === -1) return;
        var removed = state.paragraphs[idx];
        pushUndoSnapshot(removed.sourceLabel + " 삭제");
        state.paragraphs.splice(idx, 1);
        state.selectedParaId = state.paragraphs[Math.max(0, idx - 1)] ? state.paragraphs[Math.max(0, idx - 1)].id : null;
        state.activeSentenceEdit = null;
        addEditLog("delete", removed.sourceLabel + " 문단 삭제");
        persistState();
        render(container);
        window.KGAB.app.toast("🗑️ 문단을 삭제했습니다. 실수라면 상단 [↩ 실행 취소]로 바로 복원하세요.", "emerald");
      });
    });

    /* 12. Direct Inline Contenteditable Paragraph Editing + Added-Text Detection + Auto-Save */
    container.querySelectorAll(".para-inline-editor").forEach(function (editor) {
      var pid = editor.getAttribute("data-inline-editor");

      editor.addEventListener("focus", function () {
        if (state.selectedParaId !== pid) {
          state.selectedParaId = pid;
          state.activeSentenceEdit = null;
          render(container);
          var newEd = container.querySelector('[data-inline-editor="' + pid + '"]');
          if (newEd) newEd.focus();
        }
      });

      function trackCaret() {
        var info = getCaretOffsetsInElement(editor);
        if (info) state.cursorByPara[pid] = info;
      }

      editor.addEventListener("keyup", trackCaret);
      editor.addEventListener("mouseup", trackCaret);

      editor.addEventListener("input", function () {
        var block = findParaById(pid);
        if (!block) return;
        block.currentText = editor.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
        block.userEdited = true;
        block.status = "edited";
        block.needsProofread = true;
        block.savedAt = persistState();
        trackCaret();
        updateLiveMetricsDom(container);
        updateParagraphLiveBadgesDom(container, block);
      });

      editor.addEventListener("blur", function () {
        var block = findParaById(pid);
        if (!block) return;
        var latest = editor.innerText.replace(/\r/g, "").replace(/\n+/g, " ").trim();
        if (latest !== block.currentText) {
          block.currentText = latest;
          block.userEdited = true;
          block.status = "edited";
          block.needsProofread = true;
        }
        block.savedAt = persistState();
        updateLiveMetricsDom(container);
        updateParagraphLiveBadgesDom(container, block);

        var card = editor.closest(".rp-para-card");
        var chipList = card ? card.querySelector(".sentence-chip-list") : null;
        if (chipList) {
          var sents = getEngine().splitSentences(block.currentText);
          chipList.innerHTML = sents.map(function (sent, sIdx) {
            return (
              '<div class="sentence-chip">' +
              '  <span class="sentence-chip-text"><strong>' + (sIdx + 1) + '.</strong> ' + escapeHtml(sent) + '</span>' +
              '  <div class="sentence-chip-actions">' +
              '    <button type="button" class="btn-chip-edit" data-sent-edit="' + block.id + '" data-sent-idx="' + sIdx + '" title="이 문장만 고쳐쓰기">✏️ 고쳐쓰기</button>' +
              '    <button type="button" class="btn-chip-del" data-sent-del="' + block.id + '" data-sent-idx="' + sIdx + '" title="이 문장 한 번에 삭제">× 삭제</button>' +
              '  </div>' +
              '</div>'
            );
          }).join("");
          bindSentenceChipEvents(container, chipList);
        }
      });
    });

    /* 13. Cursor-Position Text & Voice Insertion */
    container.querySelectorAll("[data-cursor-insert-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-cursor-insert-btn");
        var inp = container.querySelector('[data-cursor-input="' + pid + '"]');
        var insertText = inp ? inp.value.trim() : "";
        if (!insertText) {
          window.KGAB.app.toast("삽입할 문구를 먼저 입력해 주세요.", "red");
          if (inp) inp.focus();
          return;
        }
        insertTextAtParagraphCursor(container, pid, insertText);
      });
    });

    container.querySelectorAll(".cursor-insert-input").forEach(function (inp) {
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          var pid = inp.getAttribute("data-cursor-input");
          var val = inp.value.trim();
          if (val) insertTextAtParagraphCursor(container, pid, val);
        }
      });
    });

    container.querySelectorAll("[data-para-voice-insert]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-voice-insert");
        if (state.isRecording && state.recordingTarget && state.recordingTarget.type === "para-insert" && state.recordingTarget.paraId === pid) {
          stopRecording();
          render(container);
        } else {
          stopRecording();
          var block = findParaById(pid);
          var cursor = state.cursorByPara[pid];
          var offset = cursor ? cursor.start : (block ? block.currentText.length : 0);
          startRecording(container, { type: "para-insert", paraId: pid, offset: offset });
        }
      });
    });

    /* 14. Rewrite Highlighted Span or Sentence */
    container.querySelectorAll("[data-para-rewrite-sel]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-para-rewrite-sel");
        var block = findParaById(pid);
        if (!block) return;
        var cursor = state.cursorByPara[pid];
        if (cursor && cursor.selectedText && cursor.selectedText.trim().length >= 2) {
          var selText = cursor.selectedText.trim();
          var polished = getEngine().polishTextBlock(selText, "memoir").text;
          state.activeSentenceEdit = {
            paraId: pid,
            sentenceIdx: -1,
            spanStart: cursor.start,
            spanEnd: cursor.end,
            original: selText,
            draft: polished
          };
          render(container);
          return;
        }
        var sents = getEngine().splitSentences(block.currentText);
        if (sents.length > 0) {
          var firstPolished = getEngine().polishTextBlock(sents[0], "memoir").text;
          state.activeSentenceEdit = {
            paraId: pid,
            sentenceIdx: 0,
            original: sents[0],
            draft: firstPolished
          };
          render(container);
          window.KGAB.app.toast("선택한 문장의 부분 고쳐쓰기 창을 열었습니다. 원하시는 문장의 [✏️ 고쳐쓰기]를 누르셔도 됩니다.", "emerald");
        }
      });
    });

    /* 14-B. Red Pen 3-Word Surgery (Per-Question/Paragraph & All Paragraphs) */
    function executeApplySurgeryToBlock(block) {
      if (!block || !block.surgeryReport || !block.surgeryReport.afterText) return;
      pushUndoSnapshot("빨간 펜 3단어 수술 반영");
      block.currentText = block.surgeryReport.afterText;
      block.suggestedText = block.surgeryReport.afterText;
      block.status = "accepted";
      block.userEdited = false;
      block.needsProofread = false;
      block.lastProofreadText = block.currentText;
      block.savedAt = persistState();
      addEditLog("surgery-apply", (block.sourceLabel || "문단") + " 빨간 펜 3단어 수술 반영 (" + block.surgeryReport.totalCount + "곳)");
      persistState();
      render(container);
      if (window.KGAB.app && window.KGAB.app.toast) {
        window.KGAB.app.toast("🖍️ 빨간 펜 3단어 수술 결과를 본문에 안전하게 반영했습니다.", "emerald");
      }
    }

    container.querySelectorAll("[data-para-surgery]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        syncLiveEditorsFromDom(container);
        var pid = btn.getAttribute("data-para-surgery");
        var block = findParaById(pid);
        if (!block) return;
        var report = getEngine().runThreeWordSurgery(block, getWeekObj());
        block.surgeryReport = report;
        state.selectedParaId = pid;
        addEditLog("surgery-run", (block.sourceLabel || "문단") + " 빨간 펜 3단어 수술 점검 (" + report.totalCount + "곳 검출)");
        persistState();
        render(container);
        if (window.KGAB.app && window.KGAB.app.toast) {
          window.KGAB.app.toast("🖍️ " + report.summary, report.totalCount > 0 ? "emerald" : "");
        }
      });
    });

    var runAllSurgeryBtn = document.getElementById("run-all-surgery-btn");
    if (runAllSurgeryBtn) {
      runAllSurgeryBtn.addEventListener("click", function () {
        syncLiveEditorsFromDom(container);
        var weekObjNow = getWeekObj();
        var totalHits = 0;
        state.paragraphs.forEach(function (blk) {
          var rep = getEngine().runThreeWordSurgery(blk, weekObjNow);
          blk.surgeryReport = rep;
          totalHits += rep.totalCount;
        });
        addEditLog("surgery-all", "전 문단 빨간 펜 3단어 수술 리포트 생성 (총 " + totalHits + "곳 검출)");
        persistState();
        render(container);
        if (window.KGAB.app && window.KGAB.app.toast) {
          window.KGAB.app.toast("🖍️ 전 문단 빨간 펜 3단어 수술 리포트 생성 완료 (총 " + totalHits + "곳 검출). 각 문단 비교 리포트를 확인해 주세요.", "emerald");
        }
      });
    }

    container.querySelectorAll("[data-surgery-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-surgery-close");
        var block = findParaById(pid);
        if (block) {
          block.surgeryReport = null;
          persistState();
          render(container);
        }
      });
    });

    container.querySelectorAll("[data-surgery-apply]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-surgery-apply");
        var block = findParaById(pid);
        if (!block || !block.surgeryReport) return;
        if (block.userEdited) {
          var bodyHtml =
            '<p style="color:var(--ink-700); line-height:1.65;">이 문단에는 직접 수정하신 내용이 있습니다. <strong>빨간 펜 3단어 수술본</strong>으로 덮어쓰시겠습니까?</p>' +
            '<div style="display:flex; justify-content:flex-end; gap:8px; margin-top:16px;">' +
            '  <button type="button" class="btn btn-ghost" onclick="window.KGAB.app.closeModal()">취소 (내 수정본 유지)</button>' +
            '  <button type="button" class="btn btn-redpen" id="confirm-surgery-overwrite-btn">✓ 수술 결과로 반영</button>' +
            '</div>';
          window.KGAB.app.openModal("⚠️ 직접 수정한 문단 보호 확인", bodyHtml, false);
          var confBtn = document.getElementById("confirm-surgery-overwrite-btn");
          if (confBtn) {
            confBtn.addEventListener("click", function () {
              window.KGAB.app.closeModal();
              executeApplySurgeryToBlock(block);
            });
          }
          return;
        }
        executeApplySurgeryToBlock(block);
      });
    });

    bindSentenceChipEvents(container, container);

    var closeSentBtn = document.getElementById("close-sent-edit-btn");
    var cancelSentBtn = document.getElementById("cancel-sent-edit-btn");
    [closeSentBtn, cancelSentBtn].forEach(function (b) {
      if (b) {
        b.addEventListener("click", function () {
          state.activeSentenceEdit = null;
          render(container);
        });
      }
    });

    container.querySelectorAll("[data-sent-ai-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (!state.activeSentenceEdit) return;
        var mode = btn.getAttribute("data-sent-ai-mode");
        var res = getEngine().polishTextBlock(state.activeSentenceEdit.original, mode);
        state.activeSentenceEdit.draft = res.text;
        var ta = document.getElementById("partial-rewrite-input");
        if (ta) ta.value = res.text;
        window.KGAB.app.toast("✨ 선택한 문장만 새 문체로 다듬었습니다. 아래에서 직접 고쳐서 적용할 수 있습니다.", "emerald");
      });
    });

    var applySentBtn = document.getElementById("apply-sent-edit-btn");
    if (applySentBtn) {
      applySentBtn.addEventListener("click", function () {
        if (!state.activeSentenceEdit) return;
        var ta = document.getElementById("partial-rewrite-input");
        var newText = ta ? ta.value.trim() : "";
        if (!newText) {
          window.KGAB.app.toast("고쳐 쓸 문장을 입력해 주세요. 삭제하시려면 문장의 [× 삭제] 버튼을 누르세요.", "red");
          return;
        }
        var block = findParaById(state.activeSentenceEdit.paraId);
        if (!block) return;
        pushUndoSnapshot("선택 문장 고쳐쓰기");

        if (state.activeSentenceEdit.sentenceIdx === -1) {
          var origFull = block.currentText;
          var s = Math.max(0, Math.min(state.activeSentenceEdit.spanStart, origFull.length));
          var e = Math.max(s, Math.min(state.activeSentenceEdit.spanEnd, origFull.length));
          block.currentText = (origFull.slice(0, s) + newText + origFull.slice(e)).replace(/\s{2,}/g, " ").trim();
        } else {
          var sents = getEngine().splitSentences(block.currentText);
          if (sents[state.activeSentenceEdit.sentenceIdx] !== undefined) {
            sents[state.activeSentenceEdit.sentenceIdx] = newText;
            block.currentText = sents.join(" ").trim();
          }
        }
        block.userEdited = true;
        block.status = "edited";
        block.needsProofread = true;
        block.savedAt = persistState();
        addEditLog("rewrite", block.sourceLabel + " — 선택 문장 고쳐쓰기 및 자동 저장");
        persistState();
        state.activeSentenceEdit = null;
        render(container);
        window.KGAB.app.toast("✓ 선택한 문장을 본문에 덮어쓰고 자동 저장했습니다.", "emerald");
      });
    }

    var podBtn = document.getElementById("open-pod-preview-btn");
    if (podBtn) podBtn.addEventListener("click", openPodPreviewModal);
  }

  function bindSentenceChipEvents(container, scopeEl) {
    scopeEl.querySelectorAll("[data-sent-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-sent-del");
        var sIdx = parseInt(btn.getAttribute("data-sent-idx"), 10);
        var block = findParaById(pid);
        if (!block) return;
        var sents = getEngine().splitSentences(block.currentText);
        if (sents.length <= 1) {
          window.KGAB.app.toast("문단에 문장이 하나뿐입니다. 문단 전체를 지우시려면 상단 [🗑️ 문단 삭제]를 눌러 주세요.", "red");
          return;
        }
        pushUndoSnapshot("문장 1개 삭제");
        var removed = sents.splice(sIdx, 1)[0];
        block.currentText = sents.join(" ").trim();
        block.userEdited = true;
        block.status = "edited";
        block.savedAt = persistState();
        state.activeSentenceEdit = null;
        addEditLog("delete", block.sourceLabel + " — 문장 삭제 및 자동 저장 (“" + removed.slice(0, 18) + "...”)");
        persistState();
        render(container);
        window.KGAB.app.toast("✓ 선택한 문장을 삭제하고 자동 저장했습니다.", "emerald");
      });
    });

    scopeEl.querySelectorAll("[data-sent-edit]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-sent-edit");
        var sIdx = parseInt(btn.getAttribute("data-sent-idx"), 10);
        var block = findParaById(pid);
        if (!block) return;
        var sents = getEngine().splitSentences(block.currentText);
        if (sents[sIdx] === undefined) return;
        var polished = getEngine().polishTextBlock(sents[sIdx], "memoir").text;
        state.activeSentenceEdit = {
          paraId: pid,
          sentenceIdx: sIdx,
          original: sents[sIdx],
          draft: polished
        };
        render(container);
        var ta = document.getElementById("partial-rewrite-input");
        if (ta) ta.focus();
      });
    });
  }

  function insertTextAtParagraphCursor(container, pid, insertText) {
    var block = findParaById(pid);
    if (!block) return;
    pushUndoSnapshot("커서 위치 글자 삽입");
    var cursor = state.cursorByPara[pid];
    var orig = block.currentText || "";
    var pos = cursor ? Math.max(0, Math.min(cursor.start, orig.length)) : orig.length;
    var before = orig.slice(0, pos);
    var after = orig.slice(pos);
    var joinLeft = before && !/\s$/.test(before) ? " " : "";
    var joinRight = after && !/^\s/.test(after) ? " " : "";
    block.currentText = (before + joinLeft + insertText + joinRight + after).replace(/\s{2,}/g, " ").trim();
    block.userEdited = true;
    block.status = "edited";
    block.needsProofread = true;
    block.savedAt = persistState();
    state.cursorByPara[pid] = { start: pos + insertText.length + joinLeft.length, end: pos + insertText.length + joinLeft.length, selectedText: "" };
    addEditLog("insert", block.sourceLabel + " — 커서 위치 문구 삽입 및 자동 저장 (“" + insertText.slice(0, 16) + "”)");
    persistState();
    render(container);
    window.KGAB.app.toast("➕ 커서 위치에 문구를 삽입했습니다. 상단에서 오탈자·문맥 다듬기도 바로 실행할 수 있습니다.", "emerald");
  }

  function fallbackCopyText(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      window.KGAB.app.toast("📋 선택한 문단을 클립보드에 복사했습니다.", "emerald");
    } catch (e) {
      window.KGAB.app.toast("복사에 실패했습니다. 문단을 직접 드래그해 복사해 주세요.", "red");
    }
    document.body.removeChild(ta);
  }

  /* Bulletproof Append-Only SpeechRecognition (committedText + interimText + Silent Auto-Restart + Screen Wake Lock) */
  function joinVoiceSpace(base, addition) {
    var a = String(base || "").trim();
    var b = String(addition || "").trim();
    if (!a) return b;
    if (!b) return a;
    return a + " " + b;
  }

  function applyVoiceBufferToTarget(sess, committed, interim) {
    if (!sess || !sess.target) return;
    var target = sess.target;
    var container = sess.container || mountedContainer;
    var displayText = joinVoiceSpace(committed, interim);

    if (target.type === "question") {
      state.qa.answers[target.index] = displayText;
      syncIntegratedDraft(false);
      scheduleAutoSave();
      var qTa = container ? container.querySelector('[data-q-input="' + target.index + '"]') : null;
      if (qTa) qTa.value = displayText;
      var mainTa = document.getElementById("voice-input-area");
      if (mainTa && !state.integratedManualOverride) mainTa.value = state.integratedDraftText;
      var det = document.getElementById("studio-element-detector");
      if (det) det.innerHTML = renderElementDetectorHtml(getActiveUserDraftText());
      if (container) updateLiveMetricsDom(container);
      updateLivePaperBookDom();
    } else if (target.type === "integrated") {
      state.integratedDraftText = displayText;
      state.integratedManualOverride = true;
      scheduleAutoSave();
      var area = document.getElementById("voice-input-area");
      if (area) area.value = displayText;
      var det2 = document.getElementById("studio-element-detector");
      if (det2) det2.innerHTML = renderElementDetectorHtml(displayText);
      if (container) updateLiveMetricsDom(container);
      updateLivePaperBookDom();
    } else if (target.type === "supplement") {
      state.supplementAnswer = displayText;
      var sTa = document.getElementById("supplement-answer-input");
      if (sTa) sTa.value = displayText;
    } else if (target.type === "spark") {
      state.sparkStoryDraft = displayText;
      var spTa = document.getElementById("spark-story-input");
      if (spTa) spTa.value = displayText;
    } else if (target.type === "para-insert") {
      var targetBlk = findParaById(target.paraId);
      if (!targetBlk) return;
      var jL = sess.paraPrefix && !/\s$/.test(sess.paraPrefix) ? " " : "";
      var jR = sess.paraSuffix && !/^\s/.test(sess.paraSuffix) ? " " : "";
      targetBlk.currentText = (sess.paraPrefix + jL + displayText + jR + sess.paraSuffix).replace(/\s{2,}/g, " ").trim();
      targetBlk.userEdited = true;
      targetBlk.status = "edited";
      targetBlk.needsProofread = true;
      scheduleAutoSave();
      var ed = container ? container.querySelector('[data-inline-editor="' + target.paraId + '"]') : null;
      if (ed) ed.textContent = targetBlk.currentText;
      if (container) {
        updateLiveMetricsDom(container);
        updateParagraphLiveBadgesDom(container, targetBlk);
      }
      updateLivePaperBookDom();
    }
  }

  function commitInterimBuffer(sess) {
    if (!sess) return;
    if (String(sess.interimText || "").trim()) {
      sess.committedText = joinVoiceSpace(sess.committedText, sess.interimText);
      sess.interimText = "";
      applyVoiceBufferToTarget(sess, sess.committedText, "");
      flushAutoSaveNow();
    }
  }

  function startRecording(container, target) {
    var SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      window.KGAB.app.toast("현재 브라우저에서 마이크 음성 인식이 제한됩니다. 크롬·사파리 브라우저에서 여시거나 키보드로 직접 입력해 주세요.", "red");
      return;
    }

    stopRecording();

    var initialCommitted = "";
    var paraPrefix = "";
    var paraSuffix = "";

    if (target.type === "question") {
      initialCommitted = (state.qa.answers[target.index] || "").trim();
    } else if (target.type === "integrated") {
      initialCommitted = getActiveUserDraftText().trim();
    } else if (target.type === "supplement") {
      initialCommitted = (state.supplementAnswer || "").trim();
    } else if (target.type === "spark") {
      initialCommitted = (state.sparkStoryDraft || "").trim();
    } else if (target.type === "para-insert") {
      var blk = findParaById(target.paraId);
      if (!blk) return;
      pushUndoSnapshot("커서 위치 음성 삽입");
      var pos = Math.max(0, Math.min(target.offset, blk.currentText.length));
      paraPrefix = blk.currentText.slice(0, pos);
      paraSuffix = blk.currentText.slice(pos);
      initialCommitted = "";
    }

    var sess = {
      target: target,
      container: container,
      committedText: initialCommitted,
      interimText: "",
      paraPrefix: paraPrefix,
      paraSuffix: paraSuffix,
      confSum: 0,
      confCount: 0,
      userStopped: false,
      restartTimer: null
    };
    voiceSession = sess;

    function launchRecognitionInstance() {
      if (!voiceSession || voiceSession !== sess || sess.userStopped) return;
      try {
        var rec = new SpeechRecognition();
        rec.lang = "ko-KR";
        rec.continuous = true;
        rec.interimResults = true;
        var lastProcessedFinalIndex = -1;

        rec.onresult = function (event) {
          if (!voiceSession || voiceSession !== sess) return;
          var newFinalChunk = "";
          var liveInterimChunk = "";
          var startIdx = typeof event.resultIndex === "number" ? event.resultIndex : 0;
          for (var i = startIdx; i < event.results.length; i++) {
            var res = event.results[i];
            var textPart = res && res[0] && res[0].transcript ? String(res[0].transcript).trim() : "";
            if (!textPart) continue;
            if (res.isFinal) {
              if (i <= lastProcessedFinalIndex) continue;
              lastProcessedFinalIndex = i;
              if (typeof res[0].confidence === "number" && res[0].confidence > 0) {
                sess.confSum += res[0].confidence;
                sess.confCount += 1;
              }
              newFinalChunk = joinVoiceSpace(newFinalChunk, textPart);
            } else {
              liveInterimChunk = joinVoiceSpace(liveInterimChunk, textPart);
            }
          }

          if (newFinalChunk) {
            sess.committedText = joinVoiceSpace(sess.committedText, newFinalChunk);
          }
          sess.interimText = liveInterimChunk;
          applyVoiceBufferToTarget(sess, sess.committedText, sess.interimText);
        };

        rec.onerror = function (ev) {
          var errCode = ev && ev.error ? ev.error : "";
          /* Silence or transient mobile interruption: preserve text & let onend silently restart */
          if (errCode === "no-speech" || errCode === "aborted") {
            commitInterimBuffer(sess);
            return;
          }
          sess.userStopped = true;
          commitInterimBuffer(sess);
          state.isRecording = false;
          state.recordingTarget = null;
          state.recognition = null;
          voiceSession = null;
          releaseWakeLock();
          render(container);
          window.KGAB.app.toast("마이크 권한 확인이 필요합니다 (" + errCode + "). 지금까지 말씀하신 내용은 안전하게 보존되었습니다.", "red");
        };

        rec.onend = function () {
          /* Always rescue any unfinalized interimText into committedText before restart or finish */
          commitInterimBuffer(sess);

          /* If user did NOT tap stop, silently restart mic WITHOUT resetting UI or clearing text */
          if (voiceSession === sess && !sess.userStopped && state.isRecording) {
            if (sess.restartTimer) clearTimeout(sess.restartTimer);
            sess.restartTimer = setTimeout(function () {
              sess.restartTimer = null;
              if (voiceSession === sess && !sess.userStopped && state.isRecording) {
                launchRecognitionInstance();
              }
            }, 180);
            return;
          }

          /* User explicitly stopped */
          var wasParaInsert = target && target.type === "para-insert";
          if (wasParaInsert) {
            addEditLog("voice-insert", "커서 위치 음성 이어 말하기 삽입 및 자동 저장");
          }
          flushAutoSaveNow();
          state.isRecording = false;
          state.recordingTarget = null;
          state.recognition = null;
          if (voiceSession === sess) voiceSession = null;
          releaseWakeLock();
          render(container);
        };

        state.recognition = rec;
        rec.start();
      } catch (err) {
        sess.userStopped = true;
        commitInterimBuffer(sess);
        state.isRecording = false;
        state.recordingTarget = null;
        state.recognition = null;
        voiceSession = null;
        releaseWakeLock();
        window.KGAB.app.toast("마이크를 시작할 수 없습니다. 키보드로 직접 입력해 주세요.", "red");
      }
    }

    state.isRecording = true;
    state.recordingTarget = target;
    acquireWakeLock();
    render(container);
    launchRecognitionInstance();

    var msg =
      target.type === "question"
        ? "🎙️ 질문 " + (target.index + 1) + " 말하기를 시작했습니다. 손을 떼고 쉬어가며 말씀하셔도 글이 지워지지 않고 이어집니다!"
        : target.type === "supplement"
          ? "🎙️ 보충 질문 말하기를 시작했습니다. 완료하실 때 중지 버튼을 눌러 주세요!"
          : target.type === "spark"
            ? "🎙️ 떠오른 다른 이야기 말하기를 시작했습니다! 편하게 말씀해 주세요."
            : target.type === "para-insert"
              ? "🎙️ 선택한 문단의 커서 위치에 이어 말하기를 시작했습니다!"
              : "🎙️ 통합 본문 말하기를 시작했습니다. 잠시 멈춰 생각하셔도 글이 그대로 이어집니다!";
    window.KGAB.app.toast(msg, "emerald");
  }

  function stopRecording() {
    var analysisFeedback = null;
    if (voiceSession) {
      var activeSess = voiceSession;
      activeSess.userStopped = true;
      if (activeSess.restartTimer) {
        clearTimeout(activeSess.restartTimer);
        activeSess.restartTimer = null;
      }
      commitInterimBuffer(activeSess);

      if (activeSess.committedText && window.KGAB && window.KGAB.redPenEngine && window.KGAB.redPenEngine.analyzeVoiceUtterance) {
        var avgConf = activeSess.confCount > 0 ? (activeSess.confSum / activeSess.confCount) : -1;
        analysisFeedback = window.KGAB.redPenEngine.analyzeVoiceUtterance(activeSess.committedText, avgConf, getEffectiveAuthorHonorific());
        if (analysisFeedback.correctedText && analysisFeedback.correctedText !== activeSess.committedText) {
          activeSess.committedText = analysisFeedback.correctedText;
          applyVoiceBufferToTarget(activeSess, activeSess.committedText, "");
          flushAutoSaveNow();
        }
      }
      voiceSession = null;
    }
    if (state.recognition) {
      try { state.recognition.stop(); } catch (e) {}
      state.recognition = null;
    }
    releaseWakeLock();
    state.isRecording = false;
    state.recordingTarget = null;
    if (analysisFeedback && window.KGAB && window.KGAB.app && window.KGAB.app.toast) {
      if (analysisFeedback.needsClarification) {
        window.KGAB.app.toast("🎙️ " + analysisFeedback.clarificationText, "gold");
      } else if (analysisFeedback.summaryReply) {
        window.KGAB.app.toast(analysisFeedback.summaryReply, "emerald");
      }
    }
  }

  function openPodPreviewModal() {
    var weekObj = getWeekObj();
    var finalParagraphs = state.paragraphs.length > 0
      ? state.paragraphs.map(function (p) { return (p.currentText || "").trim(); }).filter(Boolean)
      : getEngine().splitParagraphs(getActiveUserDraftText());

    if (finalParagraphs.length === 0) {
      window.KGAB.app.toast("미리보기할 내 원고가 아직 없습니다. 먼저 구술 또는 입력해 주세요.", "red");
      return;
    }

    var title = getEffectiveTitle(weekObj);
    var firstSent = getEngine().splitSentences(finalParagraphs[0])[0] || finalParagraphs[0];
    var totalChars = finalParagraphs.join("").length;

    var bodyHtml =
      '<div class="pod-spread">' +
      '  <div class="pod-cover-side">' +
      '    <div>' +
      '      <span class="badge badge-gold">신국판 152×225mm · 교보 퍼플 / 부크크 POD 규격</span>' +
      '      <div style="font-size:0.82rem; color:rgba(255,255,255,0.75); margin-top:26px;">K-GAB 내 삶의 열 가지 무늬 자서전</div>' +
      '      <h2 class="serif" style="color:#FFFFFF; font-size:1.75rem; margin-top:10px; line-height:1.35;">' + escapeHtml(title) + '</h2>' +
      '      <div style="width:46px; height:3px; background:var(--gold-600); margin:18px 0;"></div>' +
      '      <p style="font-size:0.9rem; color:rgba(255,255,255,0.85);">제' + weekObj.week + '장 · ' + escapeHtml(weekObj.title) + '</p>' +
      '    </div>' +
      '    <div>' +
      '      <div style="font-family:var(--font-serif); font-size:1.1rem; font-weight:700;">' + escapeHtml(getEffectiveAuthorName()) + ' 지음</div>' +
      '      <div style="font-size:0.78rem; color:rgba(255,255,255,0.7); margin-top:4px;">시리즈 01 『누구나 쉽게 쓰는 AI 자서전 수업』 · 도서출판 리부트북스</div>' +
      '      <div style="font-size:0.74rem; color:#9FE2C6; margin-top:6px;">✓ 저자 원문 100% 반영 (' + totalChars.toLocaleString() + '자 · ' + finalParagraphs.length + '문단)</div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="pod-page-side">' +
      '    <div class="raw-stone-quote">' +
      '      <strong style="font-family:var(--font-sans); font-size:0.78rem; color:var(--gold-700); display:block; margin-bottom:4px;">✨ 1분 원석(Raw Stone) 낭독 추천 문장 (내 원고 발췌)</strong>' +
      '      “' + escapeHtml(firstSent) + '”' +
      '    </div>' +
      '    <h3 class="serif" style="font-size:1.25rem; margin-bottom:14px;">' + escapeHtml(title) + '</h3>' +
      finalParagraphs.map(function (p) {
        return '<p style="font-size:0.94rem; line-height:1.95; text-align:justify; margin-bottom:12px;">' + escapeHtml(p) + "</p>";
      }).join("") +
      '  </div>' +
      '</div>' +
      '<div class="no-print" style="margin-top:18px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
      '  <span style="font-size:0.82rem; color:var(--ink-500);">표지 250g 스노우(날개) · 본문 미색 모조 100g · 정식 ISBN & ePub3 병행 유통 규격</span>' +
      '  <div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      '    <button class="btn btn-outline" id="pod-export-txt-btn">📥 텍스트(.txt) 내보내기</button>' +
      '    <button class="btn btn-outline" onclick="window.print()">🖨️ 원고 인쇄 / PDF 저장</button>' +
      '    <button class="btn btn-primary" onclick="window.KGAB.app.closeModal()">확인</button>' +
      '  </div>' +
      '</div>';

    window.KGAB.app.openModal("📖 신국판 POD 실물 출판 조판 미리보기", bodyHtml, true);

    var podExpBtn = document.getElementById("pod-export-txt-btn");
    if (podExpBtn) podExpBtn.addEventListener("click", exportFinalManuscriptTxt);
  }

  function selectWeek(weekNum) {
    var w = parseInt(weekNum, 10);
    if (!w || w < 1 || w > 10) return;
    hydrateOnce();
    if (w !== state.selectedWeek) {
      stopRecording();
      persistState();
      state.selectedWeek = w;
      loadWeekState(w);
    }
    var targetContainer = mountedContainer || (typeof document !== "undefined" ? document.getElementById("view-studio") : null);
    if (targetContainer) {
      render(targetContainer);
    }
  }

  function resetAllForNewAuthor() {
    stopRecording();
    if (autoSaveTimer) {
      clearTimeout(autoSaveTimer);
      autoSaveTimer = null;
    }
    state.hydrated = false;
    state.selectedWeek = 1;
    state.authorName = "";
    state.authorHonorific = "";
    state.qa = createDefaultQuestionState(getWeekObjByNum(1));
    state.extraStories = [];
    state.extraFreeText = "";
    state.checklistManualDone = {};
    state.customQuestionDraft = "";
    state.customQuestionReview = null;
    state.sparkStoryDraft = "";
    state.sparkStoryResult = null;
    state.integratedDraftText = "";
    state.integratedManualOverride = false;
    state.lastCleanReport = null;
    state.essayTitle = "";
    state.titleUserEdited = false;
    state.titleCandidates = [];
    state.showTitleSuggestions = false;
    state.paragraphs = [];
    state.selectedParaId = null;
    state.activeSentenceEdit = null;
    state.undoStack = [];
    state.editHistory = [];
    state.lastSavedAt = null;
    state.finalSavedAt = null;
    state.energyDiagnosis = { emotion: 4, energy: 4, diagnosed: false, collapsed: false };
    Object.keys(state.collapsedSections).forEach(function (k) { state.collapsedSections[k] = false; });
  }

  function runInstructorDemoFill() {
    var weekObj = getWeekObjByNum(1);
    if (!weekObj) return;
    stopRecording();
    state.selectedWeek = 1;
    loadWeekState(1);
    state.privacyChecked = true;
    state.qa.selected[0] = true;
    state.qa.answers[0] = weekObj.sampleVoice || "";
    syncIntegratedDraft(true);
    state.integratedManualOverride = false;
    state.essayTitle = weekObj.essayTitle || "";
    persistState();
    if (mountedContainer) {
      render(mountedContainer);
      updateLivePaperBookDom();
    }
    window.KGAB.app.toast("🎬 강사 시연용 1주차 예시 구술을 채웠습니다 (저자명 미입력 시 내부적으로 '홍길동' 자동 대입).", "emerald");
  }

  return {
    render: render,
    selectWeek: selectWeek,
    startRecording: startRecording,
    stopRecording: stopRecording,
    exportFinalManuscriptTxt: exportFinalManuscriptTxt,
    printLarge16ptSheet: printLarge16ptSheet,
    saveFamilyLetterImage: saveFamilyLetterImage,
    shareManuscriptToKakao: shareManuscriptToKakao,
    runInstructorDemoFill: runInstructorDemoFill,
    resetAllForNewAuthor: resetAllForNewAuthor
  };
})();
