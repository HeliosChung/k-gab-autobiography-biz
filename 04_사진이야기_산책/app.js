/* ==========================================================================
   K-GAB 사진·이야기 산책 — 모바일 HCD 고도화 통합 로직
   Zero-Build ES5/Vanilla JS (file:// & HTTPS 100% 호환)
   - 56px 슬림 1줄 헤더 · 왼쪽 [☰ 메뉴] 통합 서랍 · 3단계 글씨 순환(보통/크게/아주 크게)
   - 가로 1줄 슬림 장면 바([1번]~[6번] [+]): 빈 장면 재터치 시 앨범 즉시 열기,
     다른 장면 전환 시 ① 업로드 카드로 부드러운 자동 스크롤
   - 말하기·글쓰기 사전 선택 및 조건부 UI 분리 · Screen Wake Lock 화면 꺼짐 방지
   - 음성 받아쓰기(SpeechRecognition) 누적 이어붙이기(Append-Only) 버퍼 &
     침묵 자동 종료(onend) 시 임시 문장 보존 + 조용한 자동 재시작 (유실 0건)
   - 오감 질문 크게 다시 듣기(모바일 음성 출력 잠금 자동 해제)
   - 모바일 우선 공유: 예쁜 편지 그림(엽서 이미지) 저장 · 카카오톡 바로 보내기
   ========================================================================== */
window.KGAB_WALK = window.KGAB_WALK || {};

/* --------------------------------------------------------------------------
   독립 검증 가능한 Append-Only 음성 받아쓰기 버퍼 (중간 유실·덮어쓰기 원천 차단)
   -------------------------------------------------------------------------- */
window.KGAB_WALK.createAppendOnlySpeechBuffer = function (initialText) {
  var committedText = String(initialText || "").trim();
  var interimText = "";

  function joinSafe(a, b) {
    var left = String(a || "").trim();
    var right = String(b || "").trim();
    if (!left) return right;
    if (!right) return left;
    return (left + " " + right).replace(/\s{2,}/g, " ").trim();
  }

  return {
    reset: function (baseText) {
      committedText = String(baseText || "").trim();
      interimText = "";
    },
    syncManualEdit: function (manualText) {
      committedText = String(manualText || "").trim();
      interimText = "";
    },
    pushResult: function (newFinalText, newInterimText) {
      if (newFinalText && String(newFinalText).trim()) {
        committedText = joinSafe(committedText, newFinalText);
      }
      interimText = String(newInterimText || "").trim();
      return joinSafe(committedText, interimText);
    },
    flushInterimOnPause: function () {
      if (interimText) {
        committedText = joinSafe(committedText, interimText);
        interimText = "";
      }
      return committedText;
    },
    getCommitted: function () {
      return committedText;
    },
    getInterim: function () {
      return interimText;
    },
    getDisplayText: function () {
      return joinSafe(committedText, interimText);
    }
  };
};

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     상수 및 표준 문구 정의
     ------------------------------------------------------------------------ */
  var FONT_ZOOM_MODES = [
    { pct: 100, label: "보통" },
    { pct: 140, label: "크게" },
    { pct: 185, label: "아주 크게" }
  ];
  var STORAGE_KEY = "kgab_photo_walk_state_v1";
  var STAGE3_READY_KEY = "kgab_photo_walk_stage3_ready_v1";
  var ZOOM_STORAGE_KEY = "kgab_photo_walk_zoom_v2";

  var INITIAL_SCENE_COUNT = 6;            // [1번] [2번] [3번] [4번] [5번] [6번] [+]
  var MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20메가 이하
  var MAX_IMAGE_WIDTH = 1920;             // 풀HD 가로 최대 1920px
  var MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50메가 이하
  var MAX_VIDEO_SECONDS = 30;             // 30초 이내
  var TARGET_VOICE_SECONDS = 15;          // 내 목소리 15초 기준
  var MAX_VOICE_SECONDS = 240;            // 자유 구술 안전 한도 4분
  var MIN_SCENES_FOR_WEAVE = 3;           // 3장 완주 관문 기준
  var AUTO_SAVE_DELAY_MS = 500;           // 0.5초 실시간 자동 저장

  var SENSORY_PROMPTS = {
    whenWhere: {
      tag: "① 언제·어디서 찍은 장면인가요?",
      main: "정확한 날짜가 기억나지 않아도 괜찮습니다. '큰아이 초등학교 입학하던 봄날', '고향 앞마당 장독대 옆'처럼 떠오르는 계절과 장소만 편하게 들려주세요.",
      example: "💬 말문 열기 예시: \"아마 1978년 가을쯤이었을 거예요. 시골집 마당 감나무 아래에서 가족들이 모였을 때 찍은 사진이에요.\""
    },
    whoWith: {
      tag: "② 함께 있는 분은 누구인가요?",
      main: "사진이나 영상 속에 함께 있는 분의 이름이나 별명, 그날 그분이 어떤 표정을 짓고 있었는지 떠올려 보세요. 혼자 찍은 장면이라면 사진을 찍어 준 분을 떠올려도 좋습니다.",
      example: "💬 말문 열기 예시: \"내 옆에 활짝 웃고 있는 사람이 막내 동생 순희예요. 그날따라 새 구두를 신고 나와서 얼마나 좋아했는지 몰라요.\""
    },
    senses: {
      tag: "③ 그날의 냄새·소리·날씨는 어땠나요?",
      main: "그날의 공기 냄새, 바람 온도, 들려오던 웃음소리나 골목 소리를 하나만 떠올려 보세요. 오감의 기억 하나가 들어가면 이야기가 살아 움직입니다.",
      example: "💬 말문 열기 예시: \"가을 햇살이 따사로웠고 부엌에서 구수한 된장찌개 끓는 냄새가 마당까지 솔솔 풍겨 나왔어요.\""
    }
  };

  var DEMO_STORIES = [
    {
      title: "봄날 감나무 아래 가족 사진",
      badge: "1978년 봄 · 고향 마당",
      palette: ["#E8D5B7", "#C29B6B", "#4A5D4E"],
      story: "1978년 봄에 우리 식구가 고향집 마당 감나무 아래에 모여 찍은 사진이에요. 그날은 막내아들이 초등학교에 입학해서 온 식구가 오랜만에 한자리에 모였지요. 마당에는 어머니가 끓이시던 구수한 미역국 냄새가 가득했고, 봄바람이 살랑살랑 불어서 참말로 따뜻했던 기억이 지금도 생생합니다."
    },
    {
      title: "부산 바닷가 첫 가족 나들이",
      badge: "1984년 여름 · 바닷가",
      palette: ["#B8D8E8", "#5E8CA8", "#E6C79C"],
      story: "1984년 여름 휴가 때 완행열차를 타고 처음 바닷가에 갔던 날이에요. 짭조름한 바닷바람 냄새랑 철썩이는 파도 소리에 아이들이 신발도 벗어 던지고 물가로 뛰어갔지요. 남편이 수박을 쪼개 주며 활짝 웃던 모습이 아직도 눈에 선합니다."
    },
    {
      title: "첫 직장 작업실과 낡은 재봉틀",
      badge: "1972년 가을 · 골목 공방",
      palette: ["#D8C8B8", "#8A6D53", "#3B4A5E"],
      story: "스물두 살 가을, 처음 일하던 골목 양장점에서 찍은 장면이에요. 드르륵거리는 재봉틀 소리와 다림질할 때 올라오던 뜨거운 김 냄새가 늘 가득했지요. 손끝은 아팠어도 첫 월급 봉투를 받아 어머니께 빨간 내복을 사 드렸을 때가 제일 뿌듯했습니다."
    },
    {
      title: "명절날 부엌의 전 부치는 소리",
      badge: "1991년 추석 · 큰집 부엌",
      palette: ["#F0D8B8", "#C47D44", "#5C3D2E"],
      story: "추석 전날 밤 부엌에 둘러앉아 동그랑땡이랑 호박전을 부치던 때예요. 기름 지글거리는 소리와 고소한 냄새가 집 안 구석구석 퍼졌고, 시누이랑 밤새 웃고 떠들며 송편을 빚었지요. 힘들었지만 사람 온기가 넘치던 시절이었습니다."
    },
    {
      title: "손주와 함께 걸은 동네 벚꽃길",
      badge: "2022년 봄 · 동네 공원",
      palette: ["#F7DCE0", "#D98C9B", "#52796F"],
      story: "작년 봄에 손주 손을 잡고 집 앞 공원 벚꽃길을 천천히 걸었던 날이에요. 바람이 불 때마다 분홍 꽃잎이 눈처럼 흩날렸고, 손주가 '천천히 걸어도 돼요' 하며 내 손을 꼭 잡아 주었지요. 그 작은 손의 온기가 내 인생의 큰 선물이었습니다."
    },
    {
      title: "겨울 새벽 골목 시장의 뜨거운 팥죽",
      badge: "1988년 겨울 · 동네 시장",
      palette: ["#D9C5B2", "#7E5A49", "#2F3E46"],
      story: "겨울 새벽 찬바람을 뚫고 동네 시장에 나갔다가 어머니와 나란히 앉아 팥죽 한 그릇을 나눠 먹던 날이에요. 하얀 김이 모락모락 피어오르고 달콤한 팥 냄새가 추운 손끝까지 녹여 주었지요. 그 한 그릇의 온기가 아직도 마음에 남아 있습니다."
    }
  ];

  /* ------------------------------------------------------------------------
     상태 관리
     ------------------------------------------------------------------------ */
  function createEmptyScene(index) {
    return {
      id: "scene_" + Date.now() + "_" + index + "_" + Math.random().toString(36).slice(2, 6),
      promptId: "",
      story: "",
      media: null,
      audio: null,
      savedAt: ""
    };
  }

  function createEmptyManuscript() {
    return {
      isOpen: false,
      recommendedTitles: [],
      title: "",
      titleUserEdited: false,
      episodes: [],
      text: "",
      textUserEdited: false,
      surgery: null,
      surgeryApplied: false,
      finalized: false,
      finalizedAt: "",
      episodesExpanded: true
    };
  }

  function createInitialState() {
    var list = [];
    for (var i = 1; i <= INITIAL_SCENE_COUNT; i++) {
      list.push(createEmptyScene(i));
    }
    return {
      fontZoomIdx: 0,
      authorName: "",
      authorHonorific: "저자님",
      voiceConsent: false,
      inputMode: "voice",
      skipVoiceSample: false,
      activeIndex: 0,
      scenes: list,
      manuscript: createEmptyManuscript(),
      voiceReference: null
    };
  }

  var state = createInitialState();

  /* 음성 받아쓰기(Append-Only) · 녹음 · Screen Wake Lock 런타임 */
  var speechBuffer = window.KGAB_WALK.createAppendOnlySpeechBuffer("");
  var recRuntime = {
    isRecording: false,
    userStopped: false,
    mode: "voice",
    sceneIndex: 0,
    startedAt: 0,
    elapsedSec: 0,
    timerId: null,
    restartTimerId: null,
    mediaRecorder: null,
    mediaStream: null,
    audioChunks: [],
    recognition: null,
    milestoneNotified: false,
    wakeLockSentinel: null
  };

  var autoSaveTimerId = null;
  var mobileSpeechUnlocked = false;
  var latestLetterBlob = null;

  /* ------------------------------------------------------------------------
     DOM 참조 헬퍼
     ------------------------------------------------------------------------ */
  function $(id) {
    return document.getElementById(id);
  }

  /* ------------------------------------------------------------------------
     Screen Wake Lock API (구술·녹음 중 스마트폰 화면 꺼짐 방지)
     ------------------------------------------------------------------------ */
  function requestScreenWakeLock() {
    if (!navigator.wakeLock || !navigator.wakeLock.request) return;
    try {
      navigator.wakeLock.request("screen").then(function (sentinel) {
        recRuntime.wakeLockSentinel = sentinel;
        sentinel.addEventListener("release", function () {
          if (recRuntime.wakeLockSentinel === sentinel) {
            recRuntime.wakeLockSentinel = null;
          }
        });
      }).catch(function () {});
    } catch (e) {}
  }

  function releaseScreenWakeLock() {
    if (recRuntime.wakeLockSentinel) {
      try {
        recRuntime.wakeLockSentinel.release();
      } catch (e) {}
      recRuntime.wakeLockSentinel = null;
    }
  }

  /* ------------------------------------------------------------------------
     모바일 브라우저 음성 출력 제한 자동 해제 + 질문 크게 다시 듣기
     ------------------------------------------------------------------------ */
  function unlockMobileSpeech() {
    if (mobileSpeechUnlocked || typeof window.speechSynthesis === "undefined") return;
    mobileSpeechUnlocked = true;
    try {
      var silent = new SpeechSynthesisUtterance(" ");
      silent.volume = 0;
      silent.lang = "ko-KR";
      window.speechSynthesis.speak(silent);
    } catch (e) {}
  }

  function speakCurrentPromptAloud() {
    unlockMobileSpeech();
    if (typeof window.speechSynthesis === "undefined") {
      toast("이 브라우저에서는 음성 읽어주기 기능을 지원하지 않습니다.", "warn");
      return;
    }

    var sc = state.scenes[state.activeIndex];
    var promptObj = sc && sc.promptId && SENSORY_PROMPTS[sc.promptId];
    var textToRead = promptObj
      ? promptObj.tag.replace(/^[①②③]\s*/, "") + " " + promptObj.main
      : "정확한 연도나 이름이 기억나지 않아도 괜찮습니다. 언제 어디서 찍은 장면인지, 함께 있는 분은 누구인지, 그날의 냄새와 소리, 날씨는 어땠는지 떠오르는 느낌만 편하게 들려주세요.";

    try {
      window.speechSynthesis.cancel();
      var utter = new SpeechSynthesisUtterance(textToRead);
      utter.lang = "ko-KR";
      utter.rate = 0.88;
      utter.pitch = 1.0;
      window.speechSynthesis.speak(utter);
      toast("🔊 질문을 크고 또렷하게 읽어 드립니다.", "emerald");
    } catch (e) {
      toast("질문 읽어주기를 시작하지 못했습니다. 기기 음량을 확인해 주세요.", "warn");
    }
  }

  /* ------------------------------------------------------------------------
     모달 & 토스트
     ------------------------------------------------------------------------ */
  var modalConfirmHandler = null;

  function openModal(options) {
    var backdrop = $("app-modal");
    var titleEl = $("modal-title");
    var bodyEl = $("modal-body");
    var footerEl = $("modal-footer");
    if (!backdrop || !titleEl || !bodyEl || !footerEl) return;

    titleEl.textContent = options.title || "안내 말씀";
    bodyEl.innerHTML = "";

    var contentWrap = document.createElement("div");
    if (options.isPiiWarning) {
      contentWrap.className = "modal-pii-box";
    } else if (options.isAlert) {
      contentWrap.className = "modal-alert-box";
    }
    contentWrap.textContent = options.message || "";
    bodyEl.appendChild(contentWrap);

    if (options.detail) {
      var detailP = document.createElement("p");
      detailP.style.marginTop = "12px";
      detailP.style.marginBottom = "0";
      detailP.style.fontSize = "0.96rem";
      detailP.style.color = "#3A3530";
      detailP.textContent = options.detail;
      bodyEl.appendChild(detailP);
    }

    footerEl.innerHTML = "";
    modalConfirmHandler = null;

    if (options.confirmText) {
      var cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = options.cancelClass || "btn btn-ghost btn-action";
      cancelBtn.textContent = options.cancelText || "취소";
      cancelBtn.addEventListener("click", function () {
        var onCancel = options.onCancel;
        closeModal();
        if (typeof onCancel === "function") onCancel();
      });
      footerEl.appendChild(cancelBtn);

      var confirmBtn = document.createElement("button");
      confirmBtn.type = "button";
      confirmBtn.className = options.confirmClass || "btn btn-navy btn-action";
      confirmBtn.textContent = options.confirmText;
      modalConfirmHandler = options.onConfirm || null;
      confirmBtn.addEventListener("click", function () {
        var fn = modalConfirmHandler;
        closeModal();
        if (typeof fn === "function") fn();
      });
      footerEl.appendChild(confirmBtn);
    } else {
      var okBtn = document.createElement("button");
      okBtn.type = "button";
      okBtn.className = "btn btn-navy btn-action";
      okBtn.textContent = options.okText || "확인했습니다";
      okBtn.addEventListener("click", closeModal);
      footerEl.appendChild(okBtn);
    }

    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    var backdrop = $("app-modal");
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    modalConfirmHandler = null;
  }

  function toast(message, variant) {
    var host = $("toast-container");
    if (!host) return;
    var el = document.createElement("div");
    el.className = "toast" + (variant ? " toast-" + variant : "");
    el.textContent = message;
    host.appendChild(el);
    setTimeout(function () {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "all 0.25s ease";
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 260);
    }, 3400);
  }

  /* ------------------------------------------------------------------------
     왼쪽 통합 서랍 메뉴 ([☰ 메뉴]) 열기/닫기
     ------------------------------------------------------------------------ */
  function openDrawer() {
    var drawer = $("app-drawer");
    var backdrop = $("drawer-backdrop");
    var btn = $("menu-drawer-open-btn");
    if (drawer) {
      drawer.classList.add("open");
      drawer.setAttribute("aria-hidden", "false");
    }
    if (backdrop) {
      backdrop.classList.add("open");
      backdrop.setAttribute("aria-hidden", "false");
    }
    if (btn) btn.setAttribute("aria-expanded", "true");
  }

  function closeDrawer() {
    var drawer = $("app-drawer");
    var backdrop = $("drawer-backdrop");
    var btn = $("menu-drawer-open-btn");
    if (drawer) {
      drawer.classList.remove("open");
      drawer.setAttribute("aria-hidden", "true");
    }
    if (backdrop) {
      backdrop.classList.remove("open");
      backdrop.setAttribute("aria-hidden", "true");
    }
    if (btn) btn.setAttribute("aria-expanded", "false");
  }

  /* ------------------------------------------------------------------------
     카카오톡 인앱 브라우저 감지 배너 & 3중 안전 외부 브라우저 열기
     ------------------------------------------------------------------------ */
  function copyTextForExternalFallback(text, onDone) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (onDone) onDone();
      }).catch(function () {
        try {
          var ta = document.createElement("textarea");
          ta.value = text;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
        } catch (e) {}
        if (onDone) onDone();
      });
      return;
    }
    try {
      var ta2 = document.createElement("textarea");
      ta2.value = text;
      ta2.style.position = "fixed";
      ta2.style.opacity = "0";
      document.body.appendChild(ta2);
      ta2.focus();
      ta2.select();
      document.execCommand("copy");
      document.body.removeChild(ta2);
    } catch (e2) {}
    if (onDone) onDone();
  }

  function openExternalBrowserSafe() {
    var ua = navigator.userAgent || "";
    var currentUrl = window.location.href;
    /* 1단계: 카카오톡 외부 브라우저 스킴 즉시 실행 */
    try {
      window.location.href = "kakaotalk://web/openExternal?url=" + encodeURIComponent(currentUrl);
    } catch (e1) {}

    /* 2단계: 0.6초 후 안드로이드 크롬 인텐트 폴백 */
    setTimeout(function () {
      if (document.visibilityState !== "hidden" && /Android/i.test(ua)) {
        try {
          window.location.href = "intent://" + currentUrl.replace(/^https?:\/\//i, "") + "#Intent;scheme=https;package=com.android.chrome;end";
        } catch (e2) {}
      }
    }, 600);

    /* 3단계: 1.2초 후 iOS·기타 기기 클립보드 자동 복사 + 큰 글씨 안내 토스트 */
    setTimeout(function () {
      if (document.visibilityState !== "hidden") {
        copyTextForExternalFallback(currentUrl, function () {
          toast("주소가 자동으로 복사되었습니다! 오른쪽 아래 점 세 개(⋮) → '다른 브라우저로 열기'를 누르시거나 사파리·크롬 주소창에 붙여넣기 해 주세요.", "emerald");
        });
      }
    }, 1200);
  }

  function detectKakaoInAppBrowser() {
    var ua = (navigator.userAgent || "").toUpperCase();
    var isKakao = ua.indexOf("KAKAOTALK") !== -1;
    var banner = $("kakao-inapp-banner");
    if (banner && isKakao) {
      banner.classList.remove("hidden");
    }
  }

  /* ------------------------------------------------------------------------
     3단계 순환 글씨 크기 ([가+ 글씨]: 보통 → 크게 → 아주 크게)
     ------------------------------------------------------------------------ */
  function applyFontZoom(idx, announce) {
    var safeIdx = ((Number(idx) || 0) % FONT_ZOOM_MODES.length + FONT_ZOOM_MODES.length) % FONT_ZOOM_MODES.length;
    state.fontZoomIdx = safeIdx;
    var mode = FONT_ZOOM_MODES[safeIdx];
    var px = Math.round(((16 * mode.pct) / 100) * 10) / 10;

    document.documentElement.style.fontSize = px + "px";
    document.documentElement.setAttribute("data-font-zoom", String(mode.pct));
    document.documentElement.classList.toggle("large-text", safeIdx > 0);
    document.documentElement.classList.toggle("ultra-zoom", safeIdx >= 2);

    var labelEl = $("font-zoom-label");
    if (labelEl) labelEl.textContent = mode.label;

    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(safeIdx));
    } catch (e) {}

    if (announce) {
      toast("🔎 글씨 크기를 '" + mode.label + "' 단계로 맞추었습니다.", "emerald");
    }
  }

  /* ------------------------------------------------------------------------
     0.5초 실시간 자동 저장 및 복원
     ------------------------------------------------------------------------ */
  function formatTimeNow() {
    var d = new Date();
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    return hh + ":" + mm;
  }

  function updateSaveBadge(text) {
    var badge = $("save-status-badge");
    if (badge) badge.textContent = text;
    var msBadge = $("manuscript-save-badge");
    if (msBadge && text) msBadge.textContent = text;
  }

  function scheduleAutoSave() {
    if (autoSaveTimerId) clearTimeout(autoSaveTimerId);
    autoSaveTimerId = setTimeout(function () {
      autoSaveTimerId = null;
      persistState(true);
    }, AUTO_SAVE_DELAY_MS);
  }

  function saveVoiceBlobAsReference(blob, durationSec, isDemo, sceneNumber, callback) {
    if (!blob || typeof FileReader === "undefined") {
      if (typeof callback === "function") callback(null);
      return;
    }
    var reader = new FileReader();
    reader.onloadend = function () {
      var dataUrl = typeof reader.result === "string" ? reader.result : "";
      var refObj = {
        dataUrl: dataUrl.length < 1400000 ? dataUrl : "",
        mimeType: blob.type || "audio/wav",
        durationSec: durationSec,
        isDemo: Boolean(isDemo),
        sceneNumber: sceneNumber,
        capturedAt: formatTimeNow()
      };
      if (!state.voiceReference || durationSec >= TARGET_VOICE_SECONDS || durationSec >= (state.voiceReference.durationSec || 0)) {
        state.voiceReference = refObj;
      }
      state.skipVoiceSample = false;
      persistState(true);
      syncStage3ReadyStorage();
      renderStage3ReadyCard();
      if (theaterRuntime.isOpen) {
        renderTheaterVoiceBridge();
      }
      if (typeof callback === "function") callback(refObj);
    };
    try {
      reader.readAsDataURL(blob);
    } catch (e) {
      if (typeof callback === "function") callback(null);
    }
  }

  function syncStage3ReadyStorage() {
    var ms = state.manuscript;
    if (!ms || (!ms.text && !ms.finalized)) return;

    var stage3Payload = {
      version: "stage2-to-stage3-v1",
      title: (ms.title || "저자님의 사진·이야기 자서전").trim(),
      finalManuscript: (ms.text || "").trim(),
      charCount: (ms.text || "").trim().length,
      sceneCount: (ms.episodes || []).length,
      episodes: (ms.episodes || []).map(function (ep) {
        return {
          sceneId: ep.sceneId,
          sceneNumber: ep.sceneNumber,
          subtitle: ep.subtitle,
          mediaType: ep.mediaType,
          mediaUrl: ep.mediaType === "image" && ep.mediaUrl && ep.mediaUrl.length < 400000 ? ep.mediaUrl : "",
          text: ep.text
        };
      }),
      surgeryApplied: Boolean(ms.surgeryApplied),
      surgerySummary: ms.surgery ? ms.surgery.summary : "",
      voiceConsent: Boolean(state.voiceConsent),
      skipVoiceSample: Boolean(state.skipVoiceSample),
      voiceReference: state.voiceReference || null,
      finalized: Boolean(ms.finalized),
      finalizedAt: ms.finalizedAt || formatTimeNow()
    };

    try {
      window.localStorage.setItem(STAGE3_READY_KEY, JSON.stringify(stage3Payload));
    } catch (e) {
      try {
        stage3Payload.episodes = stage3Payload.episodes.map(function (ep) {
          return {
            sceneId: ep.sceneId,
            sceneNumber: ep.sceneNumber,
            subtitle: ep.subtitle,
            mediaType: ep.mediaType,
            mediaUrl: "",
            text: ep.text
          };
        });
        window.localStorage.setItem(STAGE3_READY_KEY, JSON.stringify(stage3Payload));
      } catch (err) {}
    }
  }

  function persistState(showSavedBadge) {
    var serializableScenes = state.scenes.map(function (sc) {
      var savedMedia = null;
      if (sc.media && sc.media.type === "image" && sc.media.url && sc.media.url.indexOf("data:image/") === 0 && sc.media.url.length < 450000) {
        savedMedia = {
          type: "image",
          url: sc.media.url,
          name: sc.media.name,
          metaText: sc.media.metaText,
          isObjectUrl: false
        };
      }
      var savedAudio = null;
      if (sc.audio && sc.audio.dataUrl && sc.audio.dataUrl.length < 450000) {
        savedAudio = {
          url: sc.audio.dataUrl,
          dataUrl: sc.audio.dataUrl,
          durationSec: sc.audio.durationSec,
          isDemo: Boolean(sc.audio.isDemo),
          isObjectUrl: false
        };
      }
      return {
        id: sc.id,
        promptId: sc.promptId || "",
        story: sc.story || "",
        media: savedMedia,
        audio: savedAudio,
        savedAt: sc.savedAt || ""
      };
    });

    var serializableManuscript = {
      isOpen: Boolean(state.manuscript.isOpen),
      recommendedTitles: state.manuscript.recommendedTitles || [],
      title: state.manuscript.title || "",
      titleUserEdited: Boolean(state.manuscript.titleUserEdited),
      episodes: (state.manuscript.episodes || []).map(function (ep) {
        return {
          sceneId: ep.sceneId,
          sceneNumber: ep.sceneNumber,
          orderIndex: ep.orderIndex,
          mediaType: ep.mediaType,
          mediaUrl: ep.mediaType === "image" && ep.mediaUrl && ep.mediaUrl.length < 300000 ? ep.mediaUrl : "",
          subtitle: ep.subtitle,
          rawStory: ep.rawStory,
          text: ep.text,
          charCount: ep.charCount,
          facts: ep.facts
        };
      }),
      text: state.manuscript.text || "",
      textUserEdited: Boolean(state.manuscript.textUserEdited),
      surgery: state.manuscript.surgery || null,
      surgeryApplied: Boolean(state.manuscript.surgeryApplied),
      finalized: Boolean(state.manuscript.finalized),
      finalizedAt: state.manuscript.finalizedAt || "",
      episodesExpanded: state.manuscript.episodesExpanded !== false
    };

    var payload = {
      authorName: state.authorName || "",
      authorHonorific: state.authorHonorific || "저자님",
      voiceConsent: state.voiceConsent,
      inputMode: state.inputMode === "text" ? "text" : "voice",
      skipVoiceSample: Boolean(state.skipVoiceSample),
      activeIndex: state.activeIndex,
      scenes: serializableScenes,
      manuscript: serializableManuscript,
      voiceReference: state.voiceReference || null
    };

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) {
      try {
        payload.scenes = payload.scenes.map(function (sc) {
          return {
            id: sc.id,
            promptId: sc.promptId,
            story: sc.story,
            media: null,
            audio: null,
            savedAt: sc.savedAt
          };
        });
        payload.manuscript.episodes = payload.manuscript.episodes.map(function (ep) {
          ep.mediaUrl = "";
          return ep;
        });
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch (err) {
        try {
          if (payload.voiceReference) {
            payload.voiceReference = {
              dataUrl: "",
              mimeType: payload.voiceReference.mimeType,
              durationSec: payload.voiceReference.durationSec,
              isDemo: payload.voiceReference.isDemo,
              sceneNumber: payload.voiceReference.sceneNumber,
              capturedAt: payload.voiceReference.capturedAt
            };
          }
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        } catch (err2) {}
      }
    }

    if (state.manuscript.isOpen || state.manuscript.finalized) {
      syncStage3ReadyStorage();
    }

    if (showSavedBadge) {
      updateSaveBadge("✓ 방금 자동 저장됨");
    }
  }

  function restoreState() {
    try {
      var rawZoom = window.localStorage.getItem(ZOOM_STORAGE_KEY);
      if (rawZoom !== null) {
        state.fontZoomIdx = parseInt(rawZoom, 10) || 0;
      }
    } catch (e) {}

    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        state.authorName = String(parsed.authorName || "").trim();
        state.authorHonorific = String(parsed.authorHonorific || "저자님").trim() || "저자님";
      }
      if (parsed && Array.isArray(parsed.scenes) && parsed.scenes.length >= 5) {
        state.voiceConsent = Boolean(parsed.voiceConsent);
        state.inputMode = parsed.inputMode === "text" ? "text" : "voice";
        state.skipVoiceSample = Boolean(parsed.skipVoiceSample);
        state.scenes = parsed.scenes.map(function (sc, i) {
          return {
            id: sc.id || createEmptyScene(i + 1).id,
            promptId: sc.promptId || "",
            story: typeof sc.story === "string" ? sc.story : "",
            media: sc.media || null,
            audio: sc.audio || null,
            savedAt: sc.savedAt || ""
          };
        });
        while (state.scenes.length < INITIAL_SCENE_COUNT) {
          state.scenes.push(createEmptyScene(state.scenes.length + 1));
        }
        state.activeIndex = Math.max(0, Math.min(state.scenes.length - 1, Number(parsed.activeIndex) || 0));
      }
      if (parsed && parsed.manuscript && typeof parsed.manuscript === "object") {
        var base = createEmptyManuscript();
        Object.keys(base).forEach(function (k) {
          if (typeof parsed.manuscript[k] !== "undefined") {
            base[k] = parsed.manuscript[k];
          }
        });
        state.manuscript = base;
      }
      if (parsed && parsed.voiceReference && typeof parsed.voiceReference === "object") {
        state.voiceReference = parsed.voiceReference;
      }
    } catch (e) {}
  }

  /* ------------------------------------------------------------------------
     공용 기기 2단계 안전 초기화 ([🔄 새 저자님 시작(비우기)])
     ------------------------------------------------------------------------ */
  function handleNewAuthorTwoStepReset() {
    closeDrawer();
    openModal({
      title: "🔄 새 저자님 시작 확인 (1/2단계)",
      message: "현재 저자님의 사진과 이야기가 모두 지워집니다. 새 분이 시작하시겠습니까?",
      detail: "공용 태블릿이나 교육 현장에서 다음 저자님이 사용하실 때 이전 기록을 안전하게 지우는 기능입니다.",
      confirmText: "네, 다음 확인으로 이동",
      cancelText: "아니요, 유지하기",
      confirmClass: "btn btn-danger-ghost btn-action",
      onConfirm: function () {
        openModal({
          title: "⚠️ 최종 확인 — 모든 기록을 비울까요? (2/2단계)",
          message: "확인을 누르시면 지금까지 올린 사진·영상, 이야기, 녹음된 목소리, 완성 원고가 모두 깨끗이 지워집니다.",
          detail: "필요한 편지 그림이나 영상 파일은 먼저 저장해 두셨는지 한 번 더 확인해 주세요.",
          confirmText: "✅ 모두 비우고 새 저자님 시작",
          cancelText: "취소",
          confirmClass: "btn btn-redpen-run btn-action",
          isAlert: true,
          onConfirm: performFullReset
        });
      }
    });
  }

  function performFullReset() {
    if (recRuntime.isRecording) {
      stopVoiceCapture(true);
    }
    if (theaterRuntime.player) {
      theaterRuntime.player.stop();
    }
    if (autoSaveTimerId) {
      clearTimeout(autoSaveTimerId);
      autoSaveTimerId = null;
    }

    state.scenes.forEach(function (sc) {
      cleanupSceneObjectUrls(sc);
    });
    if (theaterRuntime.aiVoice && theaterRuntime.aiVoice.url) {
      try { URL.revokeObjectURL(theaterRuntime.aiVoice.url); } catch (e) {}
    }
    if (theaterRuntime.exportedUrl) {
      try { URL.revokeObjectURL(theaterRuntime.exportedUrl); } catch (e) {}
    }

    var keepZoom = state.fontZoomIdx;
    state = createInitialState();
    state.fontZoomIdx = keepZoom;
    lastTappedSceneIdx = -1;
    speechBuffer.reset("");
    latestLetterBlob = null;

    theaterRuntime.isOpen = false;
    theaterRuntime.aiVoice = null;
    theaterRuntime.exportedUrl = "";
    theaterRuntime.kakaoEdited = false;
    theaterRuntime.currentTimeline = null;

    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(STAGE3_READY_KEY);
    } catch (e) {}

    var theaterEl = $("theater-studio");
    if (theaterEl) theaterEl.classList.add("hidden");
    var exportBanner = $("export-complete-banner");
    if (exportBanner) exportBanner.classList.add("hidden");
    var letterWrap = $("letter-preview-wrap");
    if (letterWrap) letterWrap.classList.add("hidden");

    renderAll();
    updateSaveBadge("✓ 새 저자님 준비 완료");
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast("🔄 모든 기록을 깨끗이 비웠습니다. 새 저자님, 반갑습니다!", "emerald");
  }

  /* ------------------------------------------------------------------------
     장면 완료 판별 & 가로 1줄 슬림 장면 바 ([1번] [2번] [3번] [4번] [5번] [6번] [+])
     - 빈 장면 재터치 시 앨범 즉시 열기 (무반응 혼돈 해결!)
     - 다른 장면 전환 시 ① 업로드 카드로 부드럽게 자동 스크롤!
     ------------------------------------------------------------------------ */
  function hasMedia(scene) {
    return Boolean(scene && scene.media && scene.media.url);
  }

  function hasStory(scene) {
    return Boolean(scene && ((scene.story && scene.story.trim().length > 0) || (scene.audio && scene.audio.url)));
  }

  function isSceneCompleted(scene) {
    return hasMedia(scene) && hasStory(scene);
  }

  function getCompletedSceneEntries() {
    var list = [];
    state.scenes.forEach(function (sc, idx) {
      if (isSceneCompleted(sc)) {
        list.push({ scene: sc, sceneNumber: idx + 1 });
      }
    });
    return list;
  }

  var lastTappedSceneIdx = -1;
  var hcaiNextActionFn = null;

  function spotlightElement(el) {
    if (!el) return;
    el.classList.remove("attention-pulse");
    // 강제 리플로우로 연속 터치 시 애니메이션 재실행 보장
    void el.offsetWidth;
    el.classList.add("attention-pulse");
    setTimeout(function () {
      el.classList.remove("attention-pulse");
    }, 1900);
  }

  function scrollToMediaCard(withSpotlight) {
    var card = $("card-media");
    if (card && card.scrollIntoView) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (withSpotlight) {
      var uploadZone = $("media-upload-zone");
      var pickBtn = $("pick-media-btn");
      if (uploadZone && !uploadZone.classList.contains("hidden")) {
        spotlightElement(uploadZone);
      }
      if (pickBtn) {
        spotlightElement(pickBtn);
      }
    }
  }

  function scrollToVoiceCard(withSpotlight) {
    var card = $("card-voice");
    if (card && card.scrollIntoView) {
      card.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (withSpotlight && card) {
      spotlightElement(card);
    }
  }

  function openMediaAlbumPicker(sceneNum) {
    var fileInput = $("media-file-input");
    if (!fileInput) return;
    toast("📁 " + sceneNum + "번 장면에 넣을 사진이나 짧은 영상을 골라 주세요.", "emerald");
    fileInput.click();
  }

  function handleSceneTabTap(targetIdx) {
    unlockMobileSpeech();
    var targetScene = state.scenes[targetIdx];
    if (!targetScene) return;

    var sceneNum = targetIdx + 1;
    var isSameAsLastTap = (targetIdx === state.activeIndex && targetIdx === lastTappedSceneIdx);

    // [HCD 2단계 터치 규칙]
    // 1번째 터치: 해당 장면 선택 + 사진 올리기 카드로 이동 & 버튼 강조
    // 2번째 터치: (사진이 비어 있으면) 즉시 스마트폰 앨범 열기 / (사진만 있으면) 이야기 카드로 이동
    if (isSameAsLastTap) {
      if (!hasMedia(targetScene)) {
        openMediaAlbumPicker(sceneNum);
      } else if (!hasStory(targetScene)) {
        scrollToVoiceCard(true);
        toast("🎙️ " + sceneNum + "번 장면 이야기 담기 위치로 이동했습니다!", "emerald");
      } else {
        scrollToMediaCard(false);
      }
      return;
    }

    lastTappedSceneIdx = targetIdx;
    if (targetIdx !== state.activeIndex) {
      switchScene(targetIdx, false);
    }

    if (!hasMedia(targetScene)) {
      scrollToMediaCard(true);
      toast("👇 " + sceneNum + "번 사진 올리기 위치로 이동했어요! 아래 버튼·점선 상자를 누르거나 " + sceneNum + "번을 한 번 더 누르면 앨범이 열립니다.", "emerald");
    } else if (!hasStory(targetScene)) {
      scrollToVoiceCard(true);
      toast("👇 " + sceneNum + "번 장면의 사진은 담겼어요! 이제 이야기를 들려주세요.", "emerald");
    } else {
      scrollToMediaCard(false);
    }
  }

  function findNextIncompleteSceneIndex(excludeIdx) {
    // 이야기는 이미 있는데 사진만 빈 장면을 최우선 안내 (스크린샷 #2 상황 즉각 해소!)
    for (var i = 0; i < state.scenes.length; i++) {
      if (i !== excludeIdx && hasStory(state.scenes[i]) && !hasMedia(state.scenes[i])) {
        return i;
      }
    }
    for (var j = 0; j < state.scenes.length; j++) {
      if (j !== excludeIdx && !isSceneCompleted(state.scenes[j])) {
        return j;
      }
    }
    return -1;
  }

  function renderHcaiNextActionBar(completedCount) {
    var bar = $("hcai-next-action-bar");
    var textEl = $("hcai-next-action-text");
    if (!bar || !textEl) return;

    var activeIdx = state.activeIndex;
    var activeSc = state.scenes[activeIdx];
    var num = activeIdx + 1;
    var isStageReady = false;

    if (activeSc && hasStory(activeSc) && !hasMedia(activeSc)) {
      // 이야기만 담겼고 사진이 비어 있는 경우
      textEl.textContent = "📷 " + num + "번 장면 사진만 올리면 완료! 여기를 누르세요 →";
      hcaiNextActionFn = function () {
        lastTappedSceneIdx = activeIdx;
        openMediaAlbumPicker(num);
      };
    } else if (activeSc && !hasMedia(activeSc)) {
      // 아직 사진·이야기 모두 비어 있는 경우
      textEl.textContent = "📷 " + num + "번 장면 사진·영상부터 올려 볼까요? 여기를 누르세요 →";
      hcaiNextActionFn = function () {
        lastTappedSceneIdx = activeIdx;
        openMediaAlbumPicker(num);
      };
    } else if (activeSc && hasMedia(activeSc) && !hasStory(activeSc)) {
      // 사진은 올라갔고 이야기만 남았을 때
      textEl.textContent = "🎙️ " + num + "번 장면 이야기만 들려주시면 완료! 여기를 누르세요 →";
      hcaiNextActionFn = function () {
        scrollToVoiceCard(true);
      };
    } else if (completedCount < MIN_SCENES_FOR_WEAVE) {
      // 현재 장면은 완료되었지만 3장 완주 전
      var nextIdx = findNextIncompleteSceneIndex(activeIdx);
      if (nextIdx !== -1) {
        var nextNum = nextIdx + 1;
        var nextSc = state.scenes[nextIdx];
        textEl.textContent = hasStory(nextSc) && !hasMedia(nextSc)
          ? "✅ " + num + "번 완료! 이제 " + nextNum + "번 장면 사진만 올리면 돼요 →"
          : "✅ " + num + "번 완료! 이제 " + nextNum + "번 장면으로 이동할까요? →";
        hcaiNextActionFn = function () {
          handleSceneTabTap(nextIdx);
        };
      } else {
        textEl.textContent = "➕ 새 장면을 추가해 계속 산책해 보세요 →";
        hcaiNextActionFn = addNewScene;
      }
    } else if (!state.manuscript.isOpen) {
      // 3장 완주 달성 & 원고 엮기 전
      isStageReady = true;
      textEl.textContent = "🎉 총 " + completedCount + "장 완성! 여기를 눌러 한 편의 원고로 엮어 보세요 →";
      hcaiNextActionFn = function () {
        weaveManuscript(true);
      };
    } else if (!state.manuscript.finalized) {
      // 원고실 열림 & 최종 확정 전
      isStageReady = true;
      textEl.textContent = "🖊️ 원고실로 이동해 빨간 펜 수술·최종 확정하기 →";
      hcaiNextActionFn = function () {
        var msEl = $("manuscript-studio");
        if (msEl) msEl.scrollIntoView({ behavior: "smooth", block: "start" });
      };
    } else {
      // 3단계 영상 자서전 극장 & 가족 편지 그림 준비 완료
      isStageReady = true;
      textEl.textContent = "🎬 영상 자서전 극장 & 가족 편지 그림 보러 가기 →";
      hcaiNextActionFn = function () {
        openTheaterStudio(true, false);
      };
    }

    bar.classList.toggle("is-ready-stage", isStageReady);
  }

  function renderStampBar() {
    var tabsHost = $("stamp-tabs");
    if (!tabsHost) return;
    tabsHost.innerHTML = "";

    var completedCount = 0;

    state.scenes.forEach(function (scene, idx) {
      var done = isSceneCompleted(scene);
      if (done) completedCount += 1;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = "slim-scene-pill" + (idx === state.activeIndex ? " active" : "") + (done ? " completed" : "");
      btn.setAttribute("aria-selected", idx === state.activeIndex ? "true" : "false");

      var iconSuffix = "";
      if (done) {
        iconSuffix = " ✅";
      } else if (hasMedia(scene)) {
        iconSuffix = " 📷";
      } else if (hasStory(scene)) {
        iconSuffix = " ✍️";
      }

      btn.textContent = (idx + 1) + "번" + iconSuffix;
      btn.setAttribute(
        "aria-label",
        (idx + 1) + "번 장면" + (done ? " 완료됨" : (!hasMedia(scene) ? " 누르면 사진 올리기" : " 이야기 대기 중"))
      );

      btn.addEventListener("click", function () {
        handleSceneTabTap(idx);
      });

      tabsHost.appendChild(btn);
    });

    var addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "slim-scene-add";
    addBtn.id = "add-scene-btn";
    addBtn.setAttribute("aria-label", (state.scenes.length + 1) + "번 장면 더 추가하기");
    addBtn.title = "장면 더 추가하기";
    addBtn.textContent = "+";
    addBtn.addEventListener("click", addNewScene);
    tabsHost.appendChild(addBtn);

    // 직관적 1줄 행동 안내 문구 ('○ 비어 있음' 제거 → '👇 아래에서 사진 올리기')
    var activeSc = state.scenes[state.activeIndex];
    var summaryEl = $("walk-progress-summary");
    if (summaryEl && activeSc) {
      var num = state.activeIndex + 1;
      if (isSceneCompleted(activeSc)) {
        summaryEl.textContent = num + "번 장면 ✅ 완료 · 전체 " + completedCount + "장 완성";
      } else if (!hasMedia(activeSc)) {
        summaryEl.textContent = num + "번 장면 · 👇 아래에서 사진 올리기" + (completedCount > 0 ? " (완성 " + completedCount + "장)" : "");
      } else {
        summaryEl.textContent = num + "번 장면 · 👇 아래에서 이야기 담기" + (completedCount > 0 ? " (완성 " + completedCount + "장)" : "");
      }
    }

    var completeBanner = $("walk-complete-banner");
    if (completeBanner) {
      completeBanner.classList.toggle("hidden", completedCount < MIN_SCENES_FOR_WEAVE);
    }
    renderHcaiNextActionBar(completedCount);
    renderStage2Gate(completedCount);
  }

  function renderStage2Gate(completedCount) {
    var gateCard = $("stage2-gate-card");
    var gatePill = $("stage2-gate-pill");
    var gateDesc = $("stage2-gate-desc");
    var weaveBtn = $("weave-manuscript-btn");
    if (!gateCard || !weaveBtn) return;

    var unlocked = completedCount >= MIN_SCENES_FOR_WEAVE;
    gateCard.classList.toggle("is-unlocked", unlocked);
    weaveBtn.disabled = !unlocked;

    if (unlocked) {
      if (gatePill) {
        gatePill.textContent = "🔓 산책 완주 달성 · 총 " + completedCount + "개 장면 통합 준비 완료";
      }
      if (gateDesc) {
        gateDesc.innerHTML =
          "축하합니다, 저자님! 사진·영상과 이야기가 담긴 <strong>" + completedCount + "개 장면</strong>이 모였습니다. 아래 버튼을 누르면 <strong>지능형 필사 비서</strong>가 한 편의 생애사 원고로 엮어 드립니다.";
      }
      weaveBtn.textContent = state.manuscript.isOpen
        ? "📖 지능형 필사 비서로 내 이야기 엮기 (" + completedCount + "장 반영)"
        : "📖 지능형 필사 비서로 내 이야기 엮기";
    } else {
      var remain = MIN_SCENES_FOR_WEAVE - completedCount;
      if (gatePill) {
        gatePill.textContent = "🔒 2단계 관문 · 3장 완주까지 " + remain + "장 남음";
      }
      if (gateDesc) {
        gateDesc.innerHTML =
          "현재 <strong>" + completedCount + "장</strong> 완성되었습니다. 사진·영상과 이야기가 담긴 장면이 <strong>3개 이상</strong> 모이면 원고 엮기 버튼이 열립니다.";
      }
      weaveBtn.textContent = "📖 지능형 필사 비서로 내 이야기 엮기 (" + completedCount + "/3장)";
    }
  }

  function addNewScene() {
    if (recRuntime.isRecording) {
      stopVoiceCapture(true);
    }
    var newIdx = state.scenes.length;
    state.scenes.push(createEmptyScene(newIdx + 1));
    state.activeIndex = newIdx;
    persistState(true);
    renderAll();
    scrollToMediaCard();
    toast("➕ " + (newIdx + 1) + "번 장면이 추가되었습니다!", "emerald");
  }

  function removeCurrentExtraScene() {
    var idx = state.activeIndex;
    if (idx < INITIAL_SCENE_COUNT) return;
    var sc = state.scenes[idx];
    var doRemove = function () {
      if (recRuntime.isRecording) stopVoiceCapture(true);
      cleanupSceneObjectUrls(sc);
      state.scenes.splice(idx, 1);
      state.activeIndex = Math.max(0, idx - 1);
      persistState(true);
      renderAll();
      toast("추가 장면을 정리했습니다.", "");
    };

    if (hasMedia(sc) || hasStory(sc)) {
      openModal({
        title: (idx + 1) + "번 추가 장면을 삭제할까요?",
        message: "이 장면에 담아 두신 사진·영상이나 이야기가 함께 지워집니다.",
        confirmText: "네, 삭제할게요",
        cancelText: "아니요, 유지할게요",
        confirmClass: "btn btn-danger-ghost btn-action",
        onConfirm: doRemove
      });
    } else {
      doRemove();
    }
  }

  function cleanupMediaObjectUrl(scene) {
    if (!scene || !scene.media) return;
    try {
      if (scene.media.isObjectUrl && scene.media.url) {
        URL.revokeObjectURL(scene.media.url);
      }
    } catch (e) {}
  }

  function cleanupAudioObjectUrl(scene) {
    if (!scene || !scene.audio) return;
    try {
      if (scene.audio.isObjectUrl && scene.audio.url) {
        URL.revokeObjectURL(scene.audio.url);
      }
    } catch (e) {}
  }

  function cleanupSceneObjectUrls(scene) {
    cleanupMediaObjectUrl(scene);
    cleanupAudioObjectUrl(scene);
  }

  function switchScene(targetIndex, autoScrollToMedia) {
    if (targetIndex < 0 || targetIndex >= state.scenes.length) return;
    if (targetIndex === state.activeIndex) return;

    if (recRuntime.isRecording) {
      stopVoiceCapture(true);
      toast("장면을 옮겨서 진행 중이던 녹음을 안전하게 저장했습니다.", "");
    }

    state.activeIndex = targetIndex;
    persistState(false);
    renderAll();

    if (autoScrollToMedia) {
      scrollToMediaCard();
    }
  }

  /* ------------------------------------------------------------------------
     입력 방식 전환 ([🎙️ 말로 편하게 답하기] ↔ [✍️ 글자로 직접 쓰기])
     ------------------------------------------------------------------------ */
  function setInputMode(mode, announce) {
    var nextMode = mode === "text" ? "text" : "voice";
    if (state.inputMode === nextMode && announce) return;

    if (recRuntime.isRecording) {
      stopVoiceCapture(true);
    }

    state.inputMode = nextMode;
    persistState(true);
    renderVoiceSection(state.scenes[state.activeIndex]);

    if (announce) {
      toast(
        nextMode === "voice"
          ? "🎙️ '말로 편하게 답하기' 방식으로 전환했습니다."
          : "✍️ '글자로 직접 쓰기' 방식으로 전환했습니다.",
        "emerald"
      );
    }
  }

  /* ------------------------------------------------------------------------
     현재 장면 작업 카드 렌더링
     ------------------------------------------------------------------------ */
  function renderActiveScene() {
    var idx = state.activeIndex;
    var scene = state.scenes[idx];
    if (!scene) return;

    var titleEl = $("active-scene-title");
    var hintEl = $("active-scene-action-hint");
    var removeBtn = $("remove-extra-scene-btn");

    if (titleEl) {
      titleEl.textContent = (idx + 1) + "번 장면";
    }
    if (hintEl) {
      if (isSceneCompleted(scene)) {
        hintEl.textContent = "✅ 사진·영상과 이야기가 모두 담겼습니다!";
      } else if (!hasMedia(scene)) {
        hintEl.textContent = "👇 아래에서 사진 올리기 (사진 20메가 이하 · 영상 30초 이내)";
      } else {
        hintEl.textContent = "📷 사진·영상이 담겼어요! 이제 아래에서 이야기를 들려주세요.";
      }
    }
    if (removeBtn) {
      removeBtn.classList.toggle("hidden", idx < INITIAL_SCENE_COUNT);
    }

    renderMediaSection(scene);
    renderPromptSection(scene);
    renderVoiceSection(scene);

    var nextBtn = $("next-scene-btn");
    if (nextBtn) {
      if (idx < state.scenes.length - 1) {
        nextBtn.textContent = (idx + 2) + "번 장면으로 이동 →";
      } else {
        nextBtn.textContent = "➕ " + (idx + 2) + "번 장면 추가하고 계속하기";
      }
    }
  }

  function renderMediaSection(scene) {
    var uploadZone = $("media-upload-zone");
    var previewBox = $("media-preview-box");
    var imgEl = $("preview-image");
    var vidEl = $("preview-video");
    var metaEl = $("media-meta-info");

    if (!scene.media || !scene.media.url) {
      uploadZone.classList.remove("hidden");
      previewBox.classList.add("hidden");
      imgEl.classList.add("hidden");
      imgEl.removeAttribute("src");
      vidEl.classList.add("hidden");
      vidEl.pause();
      vidEl.removeAttribute("src");
      return;
    }

    uploadZone.classList.add("hidden");
    previewBox.classList.remove("hidden");
    metaEl.innerHTML = "";

    if (scene.media.type === "image") {
      vidEl.classList.add("hidden");
      vidEl.pause();
      vidEl.removeAttribute("src");

      imgEl.src = scene.media.url;
      imgEl.alt = (state.activeIndex + 1) + "번 장면 사진 미리보기";
      imgEl.classList.remove("hidden");

      var imgPill = document.createElement("span");
      imgPill.className = "meta-pill meta-pill-emerald";
      imgPill.textContent = "✅ 사진 정리 완료";
      metaEl.appendChild(imgPill);

      var infoSpan = document.createElement("span");
      infoSpan.textContent = scene.media.metaText || scene.media.name || "사진 준비됨";
      metaEl.appendChild(infoSpan);
    } else {
      imgEl.classList.add("hidden");
      imgEl.removeAttribute("src");

      vidEl.src = scene.media.url;
      vidEl.muted = true;
      vidEl.setAttribute("muted", "");
      vidEl.classList.remove("hidden");

      var vidPill = document.createElement("span");
      vidPill.className = "meta-pill meta-pill-emerald";
      vidPill.textContent = "✅ 짧은 영상 (" + (scene.media.duration || "30초 이내") + ")";
      metaEl.appendChild(vidPill);

      var mutePill = document.createElement("span");
      mutePill.className = "meta-pill meta-pill-mute";
      mutePill.textContent = "🔇 기본 음소거 적용";
      metaEl.appendChild(mutePill);

      if (scene.media.metaText) {
        var vInfo = document.createElement("span");
        vInfo.textContent = scene.media.metaText;
        metaEl.appendChild(vInfo);
      }
    }
  }

  function renderPromptSection(scene) {
    var btns = document.querySelectorAll(".prompt-big-btn");
    btns.forEach(function (btn) {
      var pid = btn.getAttribute("data-prompt-id");
      var isActive = scene.promptId === pid;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    var guideCard = $("prompt-guide-card");
    var tagEl = $("prompt-guide-tag");
    var mainEl = $("prompt-guide-main");
    var exEl = $("prompt-guide-example");

    var data = scene.promptId && SENSORY_PROMPTS[scene.promptId];
    if (data) {
      guideCard.classList.add("is-highlighted");
      tagEl.textContent = "✨ " + data.tag;
      mainEl.textContent = data.main;
      exEl.textContent = data.example;
      exEl.classList.remove("hidden");
    } else {
      guideCard.classList.remove("is-highlighted");
      tagEl.textContent = "💡 마중물 안내";
      mainEl.textContent = "위의 3가지 버튼 중 마음에 끌리는 질문을 눌러 보세요. 말문을 여는 다정한 안내 문구가 크게 나타납니다.";
      exEl.classList.add("hidden");
    }
  }

  function renderVoiceSection(scene) {
    var isVoiceMode = state.inputMode !== "text";

    var voiceTab = $("mode-voice-tab");
    var textTab = $("mode-text-tab");
    if (voiceTab) {
      voiceTab.classList.toggle("active", isVoiceMode);
      voiceTab.setAttribute("aria-selected", isVoiceMode ? "true" : "false");
    }
    if (textTab) {
      textTab.classList.toggle("active", !isVoiceMode);
      textTab.setAttribute("aria-selected", !isVoiceMode ? "true" : "false");
    }

    var voicePanel = $("voice-mode-panel");
    var textVoicePanel = $("text-mode-voice-panel");
    if (voicePanel) voicePanel.classList.toggle("hidden", !isVoiceMode);
    if (textVoicePanel) textVoicePanel.classList.toggle("hidden", isVoiceMode);

    var skipBtn = $("skip-voice-sample-btn");
    var skipBanner = $("skip-voice-banner");
    if (skipBtn) {
      skipBtn.setAttribute("aria-pressed", state.skipVoiceSample ? "true" : "false");
      skipBtn.classList.toggle("btn-emerald-outline", state.skipVoiceSample);
      skipBtn.classList.toggle("btn-ghost", !state.skipVoiceSample);
    }
    if (skipBanner) {
      skipBanner.classList.toggle("hidden", !state.skipVoiceSample);
    }

    var editorLabel = $("story-editor-label");
    var textarea = $("story-textarea");
    if (editorLabel) {
      editorLabel.textContent = isVoiceMode
        ? "✍️ 음성 받아쓰기로 담긴 저자님의 이야기 (터치하면 키보드로 바로 고칠 수 있어요)"
        : "✍️ [2단계] 사진 속 이야기 적기";
    }
    if (textarea) {
      textarea.placeholder = isVoiceMode
        ? "마이크 버튼을 눌러 말씀하시면 기존 글 뒤에 차곡차곡 이어 적힙니다. 글자 영역을 터치해 키보드로 바로 고칠 수도 있어요."
        : "사진이나 영상을 보며 떠오르는 이야기를 저자님만의 정겨운 말투로 천천히 적어 주세요. 사투리도 그대로 살려 드립니다.";
      // 녹음 중에는 Append-Only 버퍼 값을 덮어쓰지 않도록 보호
      if (!recRuntime.isRecording && textarea.value !== (scene.story || "")) {
        textarea.value = scene.story || "";
      }
    }
    updateCharCount(scene.story || "");

    var consentChk = $("voice-consent-checkbox");
    var consentBox = $("voice-consent-box");
    if (consentChk) consentChk.checked = state.voiceConsent;
    if (consentBox) {
      consentBox.classList.toggle("is-checked", state.voiceConsent);
      if (state.voiceConsent) consentBox.classList.remove("needs-attention");
    }

    var audioCard = $("audio-result-card");
    var audioPlayer = $("recorded-audio-player");
    var audioBadge = $("audio-status-badge");
    var audioTitle = $("audio-title-text");
    var audioNote = $("audio-helper-note");

    if (scene.audio && scene.audio.url) {
      audioCard.classList.remove("hidden");
      if (audioPlayer.src !== scene.audio.url) {
        audioPlayer.src = scene.audio.url;
      }
      var dur = Math.max(1, Math.round(scene.audio.durationSec || 0));
      if (dur >= TARGET_VOICE_SECONDS) {
        audioBadge.textContent = "✅ 영상 낭독용 내 목소리 충분히 담김";
        audioNote.textContent = scene.audio.isDemo
          ? "강사 시연용 예시 목소리가 준비되었습니다. 재생 버튼을 눌러 확인해 보세요."
          : "저자님의 목소리가 충분히 담겼습니다! 재생 버튼을 눌러 따뜻하게 들어 보세요.";
      } else {
        audioBadge.textContent = "✅ 내 목소리 보관됨";
        audioNote.textContent = "목소리가 잘 보관되었습니다. 다음 장면에서도 편하게 말씀해 주시면 영상 낭독이 더욱 또렷해집니다.";
      }
      audioTitle.textContent = (state.activeIndex + 1) + "번 장면 " + (scene.audio.isDemo ? "시연용 예시 목소리" : "저자님 내 목소리");
    } else {
      audioCard.classList.add("hidden");
      audioPlayer.pause();
      audioPlayer.removeAttribute("src");
    }

    syncMicButtonUI();
  }

  function updateCharCount(text) {
    var countEl = $("story-char-count");
    if (countEl) {
      countEl.textContent = String((text || "").length) + "자";
    }
  }

  function renderAll() {
    renderStampBar();
    renderActiveScene();
    renderManuscriptStudio();
  }

  /* ------------------------------------------------------------------------
     ① 사진·짧은 영상 혼합 업로드 및 용량·30초 안전장치
     ------------------------------------------------------------------------ */
  function setMediaLoading(isLoading, message) {
    var loadingEl = $("media-loading");
    var uploadZone = $("media-upload-zone");
    var previewBox = $("media-preview-box");
    var textEl = $("media-loading-text");
    if (textEl && message) textEl.textContent = message;

    if (isLoading) {
      loadingEl.classList.remove("hidden");
      uploadZone.classList.add("hidden");
      previewBox.classList.add("hidden");
    } else {
      loadingEl.classList.add("hidden");
    }
  }

  function formatFriendlySize(bytes) {
    if (bytes < 1024 * 1024) {
      return Math.max(1, Math.round(bytes / 1024)) + "킬로바이트";
    }
    return (bytes / (1024 * 1024)).toFixed(1) + "메가";
  }

  function handleMediaFileSelected(file) {
    var input = $("media-file-input");
    if (input) input.value = "";
    if (!file) return;

    var mime = (file.type || "").toLowerCase();
    var isImage = mime.indexOf("image/") === 0 || /\.(jpe?g|png|webp|gif|bmp|heic)$/i.test(file.name);
    var isVideo = mime.indexOf("video/") === 0 || /\.(mp4|mov|webm|m4v|ogg)$/i.test(file.name);

    if (!isImage && !isVideo) {
      openModal({
        title: "사진이나 영상 파일만 올릴 수 있어요",
        message: "앨범에서 사진 파일이나 30초 이내 짧은 동영상 파일을 선택해 주세요.",
        isAlert: true
      });
      return;
    }

    if (isImage) {
      processImageUpload(file);
    } else {
      processVideoUpload(file);
    }
  }

  function processImageUpload(file) {
    if (file.size > MAX_IMAGE_BYTES) {
      openModal({
        title: "사진 용량이 너무 커요 (20메가 초과)",
        message: "사진 크기가 20메가보다 크면 화면이 느려질 수 있어요. 20메가 이하의 사진으로 골라 주세요!",
        detail: "선택하신 사진 크기: " + formatFriendlySize(file.size),
        isAlert: true
      });
      return;
    }

    setMediaLoading(true, "사진을 선명하고 가볍게 다듬고 있어요...");

    var reader = new FileReader();
    reader.onerror = function () {
      setMediaLoading(false);
      renderMediaSection(state.scenes[state.activeIndex]);
      openModal({
        title: "사진을 불러오지 못했어요",
        message: "다른 사진을 선택하거나 다시 한 번 시도해 주세요.",
        isAlert: true
      });
    };

    reader.onload = function (ev) {
      var img = new Image();
      img.onerror = function () {
        setMediaLoading(false);
        renderMediaSection(state.scenes[state.activeIndex]);
        openModal({
          title: "지원하지 않는 사진 형식이에요",
          message: "스마트폰 앨범의 일반 사진으로 선택해 주세요.",
          isAlert: true
        });
      };

      img.onload = function () {
        try {
          var origW = img.naturalWidth || img.width;
          var origH = img.naturalHeight || img.height;
          var targetW = origW;
          var targetH = origH;

          if (origW > MAX_IMAGE_WIDTH) {
            var ratio = MAX_IMAGE_WIDTH / origW;
            targetW = MAX_IMAGE_WIDTH;
            targetH = Math.round(origH * ratio);
          }

          var canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, targetW, targetH);
          ctx.drawImage(img, 0, 0, targetW, targetH);

          var compressedDataUrl = canvas.toDataURL("image/jpeg", 0.85);
          var approxCompressedBytes = Math.round((compressedDataUrl.length * 3) / 4);

          var scene = state.scenes[state.activeIndex];
          cleanupMediaObjectUrl(scene);
          scene.media = {
            type: "image",
            url: compressedDataUrl,
            name: file.name,
            metaText: formatFriendlySize(approxCompressedBytes) + " · 선명한 화면 자동 정리",
            isObjectUrl: false
          };
          scene.savedAt = formatTimeNow();

          setMediaLoading(false);
          persistState(true);
          renderAll();
          toast("✅ 사진이 가볍고 선명하게 담겼습니다!", "emerald");
        } catch (err) {
          setMediaLoading(false);
          renderMediaSection(state.scenes[state.activeIndex]);
          openModal({
            title: "사진 정리 중 문제가 생겼어요",
            message: "조금 더 작은 사진으로 다시 시도해 주세요.",
            isAlert: true
          });
        }
      };

      img.src = ev.target.result;
    };

    reader.readAsDataURL(file);
  }

  function processVideoUpload(file) {
    if (file.size > MAX_VIDEO_BYTES) {
      openModal({
        title: "영상 용량이 너무 커요 (50메가 초과)",
        message: "영상이 너무 크면 화면이 느려질 수 있어요. 50메가 이하의 30초 이내 짧은 영상으로 골라 주세요!",
        detail: "선택하신 영상 크기: " + formatFriendlySize(file.size),
        isAlert: true
      });
      return;
    }

    setMediaLoading(true, "영상 길이가 30초 이내인지 안전하게 확인하고 있어요...");

    var objectUrl = URL.createObjectURL(file);
    var probeVideo = document.createElement("video");
    probeVideo.preload = "metadata";
    probeVideo.muted = true;
    probeVideo.playsInline = true;

    probeVideo.onloadedmetadata = function () {
      var duration = probeVideo.duration;
      setMediaLoading(false);

      if (!isFinite(duration) || duration > MAX_VIDEO_SECONDS) {
        URL.revokeObjectURL(objectUrl);
        renderMediaSection(state.scenes[state.activeIndex]);
        var secText = isFinite(duration) ? Math.round(duration) + "초" : "확인 불가";
        openModal({
          title: "30초 이내의 짧은 영상으로 골라 주세요",
          message: "영상이 너무 길면 화면이 느려질 수 있어요. 30초 이내의 짧은 영상으로 골라 주세요!",
          detail: "선택하신 영상 길이: " + secText + " (허용 기준: 최대 30초 · 50메가 이하)",
          isAlert: true
        });
        return;
      }

      var roundedSec = Math.max(1, Math.round(duration));
      var scene = state.scenes[state.activeIndex];
      cleanupMediaObjectUrl(scene);
      scene.media = {
        type: "video",
        url: objectUrl,
        name: file.name,
        duration: roundedSec + "초",
        metaText: formatFriendlySize(file.size) + " · " + file.name,
        isObjectUrl: true
      };
      scene.savedAt = formatTimeNow();

      persistState(true);
      renderAll();
      toast("✅ " + roundedSec + "초 짧은 영상이 기본 음소거로 안전하게 담겼습니다!", "emerald");
    };

    probeVideo.onerror = function () {
      URL.revokeObjectURL(objectUrl);
      setMediaLoading(false);
      renderMediaSection(state.scenes[state.activeIndex]);
      openModal({
        title: "영상을 재생할 수 없어요",
        message: "스마트폰에서 촬영한 30초 이내 짧은 영상으로 다시 선택해 주세요.",
        isAlert: true
      });
    };

    probeVideo.src = objectUrl;
  }

  /* 강사 시연용 옛 사진 생성 */
  function fillDemoPhoto() {
    closeDrawer();
    var idx = state.activeIndex;
    var scene = state.scenes[idx];
    var preset = DEMO_STORIES[idx % DEMO_STORIES.length];

    var doFill = function () {
      var canvas = document.createElement("canvas");
      canvas.width = 1280;
      canvas.height = 800;
      var ctx = canvas.getContext("2d");

      var grad = ctx.createLinearGradient(0, 0, 1280, 800);
      grad.addColorStop(0, preset.palette[0]);
      grad.addColorStop(0.55, preset.palette[1]);
      grad.addColorStop(1, preset.palette[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1280, 800);

      ctx.strokeStyle = "rgba(255, 253, 248, 0.85)";
      ctx.lineWidth = 28;
      ctx.strokeRect(26, 26, 1228, 748);

      ctx.fillStyle = "rgba(255, 250, 238, 0.22)";
      ctx.beginPath();
      ctx.arc(980, 210, 180, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(19, 32, 58, 0.72)";
      ctx.fillRect(88, 520, 1104, 195);

      ctx.fillStyle = "#F7DF9C";
      ctx.font = "bold 34px 'Noto Sans KR', sans-serif";
      ctx.fillText("📷 K-GAB 시연용 추억 사진 · " + preset.badge, 130, 585);

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 54px 'Noto Serif KR', serif";
      ctx.fillText(preset.title, 130, 668);

      var dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      cleanupMediaObjectUrl(scene);
      scene.media = {
        type: "image",
        url: dataUrl,
        name: "시연용_추억사진_" + (idx + 1) + ".jpg",
        metaText: "강사 시연용 예시 사진",
        isObjectUrl: false
      };
      scene.savedAt = formatTimeNow();
      persistState(true);
      renderAll();
      toast("🖼️ 시연용 옛 사진이 담겼습니다!", "emerald");
    };

    if (hasMedia(scene)) {
      openModal({
        title: "이미 올라간 사진·영상을 바꿀까요?",
        message: "현재 장면에 담긴 사진·영상 대신 시연용 예시 사진을 넣으시겠습니까?",
        confirmText: "네, 예시 사진 넣기",
        cancelText: "취소",
        onConfirm: doFill
      });
    } else {
      doFill();
    }
  }

  /* ------------------------------------------------------------------------
     ③ 음성 받아쓰기(Append-Only 누적 버퍼) + 백그라운드 목소리 채집 + Wake Lock
     - 침묵으로 onend가 발생해도 UI 리셋·글 유실 0건!
     - 임시 문장(interimText) 즉시 committedText에 합산 후 마이크만 조용히 재시작!
     ------------------------------------------------------------------------ */
  function syncMicButtonUI() {
    var micBtn = $("big-mic-btn");
    var iconEl = $("mic-btn-icon");
    var mainEl = $("mic-btn-main");
    var subEl = $("mic-btn-sub");
    var meterEl = $("recording-meter");

    var textMicBtn = $("text-mode-mic-btn");
    var textMeterEl = $("text-recording-meter");

    var recVoiceMode = recRuntime.isRecording && recRuntime.mode === "voice";
    var recSampleMode = recRuntime.isRecording && recRuntime.mode === "sampleOnly";

    if (micBtn) {
      micBtn.classList.toggle("is-recording", recVoiceMode);
      micBtn.setAttribute("aria-pressed", recVoiceMode ? "true" : "false");
      if (iconEl) iconEl.textContent = recVoiceMode ? "✅" : "🎙️";
      if (mainEl) {
        mainEl.textContent = recVoiceMode ? "✅ 다 말했어요 (저장하기)" : "🎙️ 질문 말로 답하기";
      }
      if (subEl) {
        subEl.textContent = recVoiceMode
          ? "지금 편하게 말씀하세요 · 잠시 쉬어도 글이 지워지지 않고 이어 적힙니다"
          : "한 번 눌러 말씀 시작 · 다 말씀하시면 [✅ 다 말했어요]를 눌러 주세요";
      }
    }
    if (meterEl) meterEl.classList.toggle("hidden", !recVoiceMode);

    if (textMicBtn) {
      textMicBtn.classList.toggle("btn-voice-recording-active", recSampleMode);
      textMicBtn.setAttribute("aria-pressed", recSampleMode ? "true" : "false");
      textMicBtn.textContent = recSampleMode ? "✅ 다 말했어요 (목소리 저장)" : "🎙️ 내 목소리 15초만 담기";
    }
    if (textMeterEl) textMeterEl.classList.toggle("hidden", !recSampleMode);
  }

  function updateCalmGaugeUI() {
    var sec = recRuntime.elapsedSec;
    var pct = Math.min(100, Math.round((sec / TARGET_VOICE_SECONDS) * 100));
    var reached = sec >= TARGET_VOICE_SECONDS;

    if (recRuntime.mode === "voice") {
      var barFill = $("rec-bar-fill");
      var reassure = $("rec-reassurance-msg");
      var statusEl = $("rec-calm-status");
      if (barFill) barFill.style.width = pct + "%";
      if (reassure) reassure.classList.toggle("hidden", !reached);
      if (statusEl) {
        statusEl.textContent = reached
          ? "저자님의 목소리가 아주 잘 담기고 있습니다 (화면 꺼짐 방지 켜짐)"
          : "저자님의 이야기를 편안히 듣고 있습니다 (화면 꺼짐 방지 켜짐)";
      }
    } else {
      var tBar = $("text-rec-bar-fill");
      var tReassure = $("text-rec-reassurance-msg");
      var tStatus = $("text-rec-calm-status");
      if (tBar) tBar.style.width = pct + "%";
      if (tReassure) tReassure.classList.toggle("hidden", !reached);
      if (tStatus) {
        tStatus.textContent = reached
          ? "저자님의 목소리가 충분히 담겼습니다"
          : "저자님의 목소리를 따뜻하게 담고 있습니다";
      }
    }
  }

  function ensureVoiceConsentThen(onAllowed) {
    if (state.voiceConsent) {
      onAllowed();
      return;
    }
    var consentBox = $("voice-consent-box");
    if (consentBox) {
      consentBox.classList.add("needs-attention");
      consentBox.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    openModal({
      title: "저자님 목소리 보호에 먼저 동의해 주세요",
      message: "녹음된 목소리는 오직 본인의 영상 자서전 낭독에만 사용되며 외부 인공지능 학습에 절대 쓰이지 않습니다.",
      detail: "아래 '동의하고 바로 시작하기' 버튼을 누르시면 바로 마이크가 켜집니다.",
      confirmText: "✅ 동의하고 바로 시작하기",
      cancelText: "닫기",
      confirmClass: "btn btn-emerald btn-action",
      onConfirm: function () {
        state.voiceConsent = true;
        persistState(true);
        renderVoiceSection(state.scenes[state.activeIndex]);
        onAllowed();
      }
    });
  }

  function handleVoiceModeMicClick() {
    unlockMobileSpeech();
    if (recRuntime.isRecording) {
      stopVoiceCapture(false);
      return;
    }
    ensureVoiceConsentThen(function () {
      startVoiceCapture("voice");
    });
  }

  function handleTextModeSampleMicClick() {
    unlockMobileSpeech();
    if (recRuntime.isRecording) {
      stopVoiceCapture(false);
      return;
    }
    ensureVoiceConsentThen(function () {
      state.skipVoiceSample = false;
      startVoiceCapture("sampleOnly");
    });
  }

  function startVoiceCapture(captureMode) {
    var SpeechRecognitionCtor = captureMode === "voice"
      ? (window.SpeechRecognition || window.webkitSpeechRecognition)
      : null;
    var canRecordAudio = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof window.MediaRecorder !== "undefined");

    if (!canRecordAudio && !SpeechRecognitionCtor) {
      openModal({
        title: "이 브라우저에서는 마이크 녹음을 지원하지 않아요",
        message: "크롬·엣지·사파리 최신 브라우저에서 열어 주시거나, '글자로 직접 쓰기' 탭에서 이야기를 적어 주세요.",
        isAlert: true
      });
      return;
    }

    var currentScene = state.scenes[state.activeIndex];
    recRuntime.mode = captureMode;
    recRuntime.sceneIndex = state.activeIndex;
    recRuntime.userStopped = false;
    recRuntime.audioChunks = [];
    recRuntime.elapsedSec = 0;
    recRuntime.milestoneNotified = false;

    // 기존 작성·확정된 원고를 Append-Only 버퍼의 시작점으로 고정
    speechBuffer.reset(currentScene.story || "");

    if (canRecordAudio) {
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
        recRuntime.mediaStream = stream;
        beginActiveRecordingSession(stream, SpeechRecognitionCtor);
      }).catch(function () {
        openModal({
          title: "마이크 사용 허용이 필요해요",
          message: "화면 위쪽의 마이크 사용 안내에서 '허용'을 눌러 주세요. 카카오톡에서 여셨다면 오른쪽 아래 [⋮] → [다른 브라우저로 열기]를 눌러 주세요.",
          isAlert: true
        });
      });
    } else {
      beginActiveRecordingSession(null, SpeechRecognitionCtor);
    }
  }

  function startSpeechRecognitionEngine(SpeechRecognitionCtor) {
    if (!SpeechRecognitionCtor || recRuntime.mode !== "voice") return;

    var attachAndStart = function () {
      if (!recRuntime.isRecording || recRuntime.userStopped) return;
      try {
        var recognition = new SpeechRecognitionCtor();
        recognition.lang = "ko-KR";
        recognition.continuous = true;
        recognition.interimResults = true;
        recRuntime.recognition = recognition;
        var lastProcessedFinalIndex = -1;
        recRuntime.confSum = 0;
        recRuntime.confCount = 0;

        recognition.onresult = function (event) {
          var newFinal = "";
          var newInterim = "";
          var startIdx = typeof event.resultIndex === "number" ? event.resultIndex : 0;
          for (var i = startIdx; i < event.results.length; i++) {
            var res = event.results[i];
            var transcript = res && res[0] && res[0].transcript ? String(res[0].transcript) : "";
            if (!transcript) continue;
            if (res.isFinal) {
              if (i <= lastProcessedFinalIndex) continue;
              lastProcessedFinalIndex = i;
              if (typeof res[0].confidence === "number" && res[0].confidence > 0) {
                recRuntime.confSum += res[0].confidence;
                recRuntime.confCount += 1;
              }
              newFinal += (newFinal ? " " : "") + transcript.trim();
            } else {
              newInterim += transcript;
            }
          }

          // 누적 이어붙이기(Append-Only): 기존 committedText 절대 덮어쓰지 않음!
          var displayText = speechBuffer.pushResult(newFinal, newInterim);
          var sc = state.scenes[recRuntime.sceneIndex];
          if (sc) {
            sc.story = displayText;
            if (recRuntime.sceneIndex === state.activeIndex) {
              var ta = $("story-textarea");
              if (ta) ta.value = displayText;
              updateCharCount(displayText);
            }
            scheduleAutoSave();
          }

          var interimNode = $("rec-interim-text");
          if (interimNode) {
            var liveInterim = speechBuffer.getInterim();
            interimNode.textContent = liveInterim
              ? "✍️ 이어 적는 중: \"" + liveInterim + "\""
              : "✍️ 저자님의 이야기를 차곡차곡 이어 적고 있습니다...";
          }
        };

        recognition.onerror = function (event) {
          var interimNode = $("rec-interim-text");
          if (interimNode && event && event.error !== "aborted" && event.error !== "no-speech") {
            interimNode.textContent = "🎙️ 목소리 보관은 그대로 유지되고 있습니다. 천천히 이어 말씀해 주세요.";
          }
        };

        // 핵심: 침묵으로 브라우저가 자동 종료(onend)되어도 UI 리셋·글 삭제 절대 금지!
        recognition.onend = function () {
          // 1) 미완성 임시 문장(interimText)이 남아 있으면 즉시 committedText에 합산 보존
          var preserved = speechBuffer.flushInterimOnPause();
          var sc = state.scenes[recRuntime.sceneIndex];
          if (sc && preserved) {
            sc.story = preserved;
            if (recRuntime.sceneIndex === state.activeIndex) {
              var ta = $("story-textarea");
              if (ta) ta.value = preserved;
              updateCharCount(preserved);
            }
            persistState(true);
          }

          // 2) 사용자가 직접 [✅ 다 말했어요]를 누르기 전까지는 UI 유지 + 마이크만 조용히 재시작
          if (recRuntime.isRecording && !recRuntime.userStopped && recRuntime.recognition === recognition) {
            var interimNode = $("rec-interim-text");
            if (interimNode) {
              interimNode.textContent = "🎤 잠시 쉬셔도 괜찮아요. 말씀하시면 기존 글 뒤에 바로 이어 적힙니다...";
            }
            if (recRuntime.restartTimerId) clearTimeout(recRuntime.restartTimerId);
            recRuntime.restartTimerId = setTimeout(function () {
              recRuntime.restartTimerId = null;
              if (recRuntime.isRecording && !recRuntime.userStopped) {
                attachAndStart();
              }
            }, 180);
          }
        };

        recognition.start();
      } catch (e) {
        recRuntime.recognition = null;
      }
    };

    attachAndStart();
  }

  function beginActiveRecordingSession(stream, SpeechRecognitionCtor) {
    recRuntime.isRecording = true;
    recRuntime.userStopped = false;
    recRuntime.startedAt = Date.now();
    requestScreenWakeLock();
    syncMicButtonUI();
    updateCalmGaugeUI();

    var interimEl = $("rec-interim-text");
    if (interimEl) interimEl.textContent = "🎤 잠시 쉬며 생각하셔도 글이 지워지지 않아요. 천천히 말씀해 주세요...";

    // 1) 백그라운드 MediaRecorder (영상 자서전 낭독용 기준 목소리)
    if (stream && typeof window.MediaRecorder !== "undefined") {
      try {
        var mimeType = "";
        if (window.MediaRecorder.isTypeSupported) {
          if (window.MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) mimeType = "audio/webm;codecs=opus";
          else if (window.MediaRecorder.isTypeSupported("audio/webm")) mimeType = "audio/webm";
          else if (window.MediaRecorder.isTypeSupported("audio/mp4")) mimeType = "audio/mp4";
        }
        var recorder = mimeType ? new MediaRecorder(stream, { mimeType: mimeType }) : new MediaRecorder(stream);
        recRuntime.mediaRecorder = recorder;

        recorder.ondataavailable = function (event) {
          if (event.data && event.data.size > 0) {
            recRuntime.audioChunks.push(event.data);
          }
        };

        var capturedSceneIdx = recRuntime.sceneIndex;
        recorder.onstop = function () {
          var durSec = Math.max(1, Math.round((Date.now() - recRuntime.startedAt) / 1000));
          if (recRuntime.audioChunks.length > 0) {
            var blobType = recorder.mimeType || "audio/webm";
            var audioBlob = new Blob(recRuntime.audioChunks, { type: blobType });
            var audioUrl = URL.createObjectURL(audioBlob);
            var targetScene = state.scenes[capturedSceneIdx];
            if (targetScene) {
              cleanupAudioObjectUrl(targetScene);
              targetScene.audio = {
                url: audioUrl,
                dataUrl: "",
                durationSec: durSec,
                isDemo: false,
                isObjectUrl: true
              };
              targetScene.savedAt = formatTimeNow();
              saveVoiceBlobAsReference(audioBlob, durSec, false, capturedSceneIdx + 1, function (refObj) {
                if (refObj && refObj.dataUrl && targetScene.audio) {
                  targetScene.audio.dataUrl = refObj.dataUrl;
                  persistState(true);
                }
              });
              persistState(true);
              renderAll();
              toast("✅ 저자님의 목소리와 이야기가 안전하게 저장되었습니다!", "emerald");
            }
          }
          recRuntime.audioChunks = [];
        };

        recorder.start(500);
      } catch (err) {
        recRuntime.mediaRecorder = null;
      }
    }

    // 2) Append-Only 음성 받아쓰기 동시 시작
    if (recRuntime.mode === "voice" && SpeechRecognitionCtor) {
      startSpeechRecognitionEngine(SpeechRecognitionCtor);
    } else if (recRuntime.mode === "voice" && interimEl) {
      interimEl.textContent = "🎙️ 목소리를 잘 담고 있어요! 이 브라우저는 자동 받아쓰기를 지원하지 않아 아래 글상자에 직접 보태어 적으실 수 있습니다.";
    }

    // 3) 초록 안심 게이지 진행
    recRuntime.timerId = setInterval(function () {
      recRuntime.elapsedSec = (Date.now() - recRuntime.startedAt) / 1000;
      updateCalmGaugeUI();

      if (recRuntime.elapsedSec >= TARGET_VOICE_SECONDS && !recRuntime.milestoneNotified) {
        recRuntime.milestoneNotified = true;
        toast("🌿 목소리가 충분히 담겼어요! 하실 말씀이 더 있으면 편하게 이어가세요.", "emerald");
      }

      if (recRuntime.elapsedSec >= MAX_VOICE_SECONDS) {
        stopVoiceCapture(false);
        toast("✅ 4분 분량의 이야기가 길게 잘 담겨 자동으로 저장했습니다.", "emerald");
      }
    }, 300);
  }

  function stopVoiceCapture(silent) {
    if (!recRuntime.isRecording) return;
    recRuntime.userStopped = true;
    recRuntime.isRecording = false;
    releaseScreenWakeLock();

    if (recRuntime.timerId) {
      clearInterval(recRuntime.timerId);
      recRuntime.timerId = null;
    }
    if (recRuntime.restartTimerId) {
      clearTimeout(recRuntime.restartTimerId);
      recRuntime.restartTimerId = null;
    }

    // 종료 시점 미완성 임시 문장도 끝까지 합산 보존
    var finalText = speechBuffer.flushInterimOnPause();

    if (recRuntime.recognition) {
      try {
        var r = recRuntime.recognition;
        recRuntime.recognition = null;
        r.onend = null;
        r.stop();
      } catch (e) {}
    }

    var hadActiveRecorder = Boolean(recRuntime.mediaRecorder && recRuntime.mediaRecorder.state !== "inactive");
    if (hadActiveRecorder) {
      try {
        recRuntime.mediaRecorder.stop();
      } catch (e) {}
    }
    recRuntime.mediaRecorder = null;

    if (recRuntime.mediaStream) {
      try {
        recRuntime.mediaStream.getTracks().forEach(function (track) {
          track.stop();
        });
      } catch (e) {}
      recRuntime.mediaStream = null;
    }

    var sc = state.scenes[recRuntime.sceneIndex];
    var voiceAnalysis = null;
    var avgConf = recRuntime.confCount > 0 ? (recRuntime.confSum / recRuntime.confCount) : -1;
    recRuntime.confSum = 0;
    recRuntime.confCount = 0;

    if (sc) {
      if (recRuntime.mode === "voice" && finalText) {
        if (window.KGAB_WALK && window.KGAB_WALK.scribeEngine && window.KGAB_WALK.scribeEngine.analyzeVoiceUtterance) {
          var effectiveHonorific = window.KGAB_WALK.scribeEngine.formatAuthorHonorific
            ? window.KGAB_WALK.scribeEngine.formatAuthorHonorific(state.authorName, state.authorHonorific)
            : (state.authorHonorific || "저자님");
          voiceAnalysis = window.KGAB_WALK.scribeEngine.analyzeVoiceUtterance(finalText, avgConf, effectiveHonorific);
          sc.story = voiceAnalysis.correctedText || finalText;
          speechBuffer.syncManualEdit(sc.story);
        } else {
          sc.story = finalText;
        }
      }
      sc.savedAt = formatTimeNow();
      persistState(true);
    }

    syncMicButtonUI();
    renderStampBar();
    renderActiveScene();

    if (!silent) {
      if (voiceAnalysis && voiceAnalysis.needsClarification) {
        toast("🎙️ " + voiceAnalysis.clarificationText, "");
      } else if (voiceAnalysis && voiceAnalysis.summaryReply) {
        toast(voiceAnalysis.summaryReply, "emerald");
      } else if (!hadActiveRecorder) {
        toast("✅ 말씀하신 이야기가 안전하게 저장되었습니다.", "emerald");
      }
    }
  }

  /* ------------------------------------------------------------------------
     강사 시연용 15초 합성 소리 파일 + 예시 이야기 채우기 (서랍 내부 도구 전용)
     ------------------------------------------------------------------------ */
  function createDemoWavBlob(durationSec) {
    var sampleRate = 8000;
    var numSamples = sampleRate * durationSec;
    var buffer = new ArrayBuffer(44 + numSamples * 2);
    var view = new DataView(buffer);

    function writeString(offset, str) {
      for (var i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    }

    writeString(0, "RIFF");
    view.setUint32(4, 36 + numSamples * 2, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, "data");
    view.setUint32(40, numSamples * 2, true);

    var notes = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 261.63, 329.63, 392.0, 523.25, 440.0, 392.0, 329.63];
    for (var i = 0; i < numSamples; i++) {
      var t = i / sampleRate;
      var noteIdx = Math.min(notes.length - 1, Math.floor(t));
      var localT = t - Math.floor(t);
      var freq = notes[noteIdx];
      var env = Math.sin(Math.min(1, localT * 8) * Math.PI * 0.5) * Math.exp(-localT * 2.4);
      var sample = (Math.sin(2 * Math.PI * freq * t) * 0.65 + Math.sin(2 * Math.PI * freq * 2 * t) * 0.18) * env * 0.25;
      var int16 = Math.max(-32768, Math.min(32767, Math.round(sample * 32767)));
      view.setInt16(44 + i * 2, int16, true);
    }

    return new Blob([buffer], { type: "audio/wav" });
  }

  function fillDemoStoryAndVoice() {
    closeDrawer();
    if (recRuntime.isRecording) {
      stopVoiceCapture(true);
    }

    var idx = state.activeIndex;
    var scene = state.scenes[idx];
    var preset = DEMO_STORIES[idx % DEMO_STORIES.length];

    var doFill = function () {
      state.voiceConsent = true;
      state.skipVoiceSample = false;
      scene.story = preset.story;
      if (!scene.promptId) scene.promptId = "senses";

      cleanupAudioObjectUrl(scene);
      var wavBlob = createDemoWavBlob(TARGET_VOICE_SECONDS);
      scene.audio = {
        url: URL.createObjectURL(wavBlob),
        dataUrl: "",
        durationSec: TARGET_VOICE_SECONDS,
        isDemo: true,
        isObjectUrl: true
      };
      scene.savedAt = formatTimeNow();

      saveVoiceBlobAsReference(wavBlob, TARGET_VOICE_SECONDS, true, idx + 1, function (refObj) {
        if (refObj && refObj.dataUrl && scene.audio) {
          scene.audio.dataUrl = refObj.dataUrl;
          persistState(true);
        }
      });

      persistState(true);
      renderAll();
      toast("✨ 시연용 예시 이야기와 15초 예시 목소리가 채워졌습니다!", "emerald");
    };

    if ((scene.story && scene.story.trim().length > 0) || (scene.audio && scene.audio.url)) {
      openModal({
        title: "직접 적어 두신 이야기를 예시로 바꿀까요?",
        message: "현재 장면에 담긴 이야기와 목소리가 시연용 예시로 바뀝니다. 계속하시겠습니까?",
        confirmText: "네, 시연용 예시로 채우기",
        cancelText: "아니요, 내 이야기 지키기",
        onConfirm: doFill
      });
    } else {
      doFill();
    }
  }

  /* ------------------------------------------------------------------------
     민감정보(개인정보: 전화번호·상세 주소·주민등록번호) 사전 점검
     ------------------------------------------------------------------------ */
  function updatePiiBannerUI(text) {
    var engine = window.KGAB_WALK && window.KGAB_WALK.scribeEngine;
    var banner = $("pii-warning-banner");
    var detail = $("pii-warning-detail");
    if (!engine || !engine.detectSensitiveInfo || !banner || !detail) return null;

    var res = engine.detectSensitiveInfo(text || "");
    if (res.hasSensitive) {
      detail.textContent = res.summary + " — 가족이나 지인께 공유하시기 전에 꼭 필요한 정보가 아니라면 지우거나 부드럽게 고쳐 주시면 더욱 안전합니다.";
      banner.classList.remove("hidden");
    } else {
      banner.classList.add("hidden");
    }
    return res;
  }

  function guardSensitiveInfoBeforeAction(text, onProceed) {
    var engine = window.KGAB_WALK && window.KGAB_WALK.scribeEngine;
    if (!engine || !engine.detectSensitiveInfo) {
      onProceed();
      return;
    }
    var check = engine.detectSensitiveInfo(text || "");
    if (!check.hasSensitive) {
      onProceed();
      return;
    }
    openModal({
      title: "⚠️ 개인정보 보호 알림 (전화번호·주소·주민번호 확인)",
      message: "저자님의 원고에 개인정보로 보이는 내용이 들어 있습니다. 영상이나 편지에 그대로 들어가도 괜찮은지 한 번 확인해 주세요.",
      detail: check.summary + " — 원고 편집창에서 해당 부분을 가볍게 지우거나 '우리 집', '동네'처럼 바꾸시면 더욱 안전합니다.",
      isPiiWarning: true,
      cancelText: "✍️ 원고로 돌아가 수정하기",
      confirmText: "괜찮습니다, 그대로 진행하기",
      confirmClass: "btn btn-navy btn-action",
      onCancel: function () {
        var ta = $("final-manuscript-textarea");
        if (ta) {
          ta.scrollIntoView({ behavior: "smooth", block: "center" });
          ta.focus();
        }
      },
      onConfirm: onProceed
    });
  }

  /* ------------------------------------------------------------------------
     2단계: 지능형 필사 비서 원고 엮기 & 빨간 펜 3단어 수술
     ------------------------------------------------------------------------ */
  function weaveManuscript(shouldScroll) {
    var engine = window.KGAB_WALK && window.KGAB_WALK.scribeEngine;
    if (!engine) {
      toast("지능형 필사 비서를 불러오지 못했습니다. 페이지를 새로 열어 주세요.", "warn");
      return;
    }

    var completed = getCompletedSceneEntries();
    if (completed.length < MIN_SCENES_FOR_WEAVE) {
      openModal({
        title: "3개 이상의 장면이 필요해요",
        message: "사진·영상과 이야기가 모두 담긴 장면이 3개 이상 모이면 한 편의 생애사 원고로 엮을 수 있습니다.",
        detail: "현재 완성 장면: " + completed.length + "장 (남은 장면: " + (MIN_SCENES_FOR_WEAVE - completed.length) + "장)",
        isAlert: true
      });
      return;
    }

    var runCompose = function () {
      if (recRuntime.isRecording) {
        stopVoiceCapture(true);
      }

      var result = engine.composeFullManuscript(completed);
      var prevTitle = state.manuscript.title;
      var keepUserTitle = Boolean(state.manuscript.titleUserEdited && prevTitle && prevTitle.trim());

      state.manuscript.isOpen = true;
      state.manuscript.recommendedTitles = result.recommendedTitles;
      state.manuscript.title = keepUserTitle ? prevTitle : result.selectedTitle;
      state.manuscript.episodes = result.episodes;
      state.manuscript.text = result.draftText;
      state.manuscript.textUserEdited = false;
      state.manuscript.surgery = null;
      state.manuscript.surgeryApplied = false;
      state.manuscript.finalized = false;

      if (!state.voiceReference) {
        var bestAudio = null;
        var bestNum = 1;
        state.scenes.forEach(function (sc, i) {
          if (sc.audio && (sc.audio.dataUrl || sc.audio.url)) {
            if (!bestAudio || (sc.audio.durationSec || 0) > (bestAudio.durationSec || 0)) {
              bestAudio = sc.audio;
              bestNum = i + 1;
            }
          }
        });
        if (bestAudio) {
          state.voiceReference = {
            dataUrl: bestAudio.dataUrl || "",
            mimeType: "audio/wav",
            durationSec: bestAudio.durationSec || TARGET_VOICE_SECONDS,
            isDemo: Boolean(bestAudio.isDemo),
            sceneNumber: bestNum,
            capturedAt: formatTimeNow()
          };
        }
      }

      persistState(true);
      syncStage3ReadyStorage();
      renderAll();

      toast("📖 총 " + result.sceneCount + "개 장면이 " + result.charCount + "자 자서전 원고로 엮였습니다!", "emerald");

      if (shouldScroll) {
        var studioEl = $("manuscript-studio");
        if (studioEl) {
          studioEl.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
    };

    if (state.manuscript.isOpen && state.manuscript.textUserEdited) {
      openModal({
        title: "직접 고쳐 쓰신 통합 원고를 새로 엮을까요?",
        message: "1단계 이야기 내용으로 원고를 새로 엮으면, 저자님이 직접 고쳐 쓰신 본문이 새 초고로 바뀝니다.",
        detail: "직접 수정해 두신 자서전 제목은 그대로 지켜 드립니다.",
        confirmText: "네, 새로 엮기",
        cancelText: "아니요, 지금 원고 지키기",
        onConfirm: runCompose
      });
    } else {
      runCompose();
    }
  }

  function renderManuscriptStudio() {
    var studioEl = $("manuscript-studio");
    if (!studioEl) return;

    var ms = state.manuscript;
    if (!ms || !ms.isOpen) {
      studioEl.classList.add("hidden");
      return;
    }

    studioEl.classList.remove("hidden");

    var summaryEl = $("manuscript-meta-summary");
    if (summaryEl) {
      var charLen = (ms.text || "").length;
      summaryEl.textContent =
        "통합 장면 " + (ms.episodes || []).length + "개 · 전체 원고 " + charLen + "자" +
        (ms.surgeryApplied ? " · ✅ 빨간 펜 3단어 수술 완료" : " · 🖊️ 빨간 펜 3단어 수술 권장");
    }

    var titleGrid = $("title-choices-grid");
    if (titleGrid) {
      titleGrid.innerHTML = "";
      (ms.recommendedTitles || []).forEach(function (item) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "title-choice-btn" + (ms.title === item.title ? " selected" : "");
        btn.innerHTML =
          '<span class="title-choice-tag">' + item.label + "</span>" +
          '<span class="title-choice-text">' + item.title + "</span>";
        btn.addEventListener("click", function () {
          ms.title = item.title;
          ms.titleUserEdited = false;
          persistState(true);
          syncStage3ReadyStorage();
          renderManuscriptStudio();
          toast("🏷️ 자서전 제목이 선택되었습니다.", "emerald");
        });
        titleGrid.appendChild(btn);
      });
    }

    var titleInput = $("manuscript-title-input");
    if (titleInput && titleInput.value !== (ms.title || "")) {
      titleInput.value = ms.title || "";
    }

    var epHost = $("episode-cards-list");
    var toggleBtn = $("toggle-episodes-btn");
    if (toggleBtn) {
      var expanded = ms.episodesExpanded !== false;
      toggleBtn.textContent = expanded ? "접어 두기 ▲" : "펼쳐 보기 ▼";
      toggleBtn.setAttribute("aria-expanded", expanded ? "true" : "false");
    }
    if (epHost) {
      epHost.classList.toggle("hidden", ms.episodesExpanded === false);
      epHost.innerHTML = "";
      (ms.episodes || []).forEach(function (ep) {
        var card = document.createElement("div");
        card.className = "episode-card";

        var liveScene = state.scenes.find(function (s) { return s.id === ep.sceneId; });
        var mediaUrl = (liveScene && liveScene.media && liveScene.media.url) || ep.mediaUrl || "";
        var mediaType = (liveScene && liveScene.media && liveScene.media.type) || ep.mediaType || "image";

        var thumbHtml = "";
        if (mediaUrl && mediaType === "video") {
          thumbHtml = '<video src="' + mediaUrl + '" muted playsinline preload="metadata"></video><span class="episode-media-tag">🎬 ' + ep.sceneNumber + "번 영상</span>";
        } else if (mediaUrl) {
          thumbHtml = '<img src="' + mediaUrl + '" alt="' + ep.sceneNumber + '번 장면 미리보기"><span class="episode-media-tag">📷 ' + ep.sceneNumber + "번 사진</span>";
        } else {
          thumbHtml = '<span class="episode-media-tag">' + ep.sceneNumber + "번 장면</span>";
        }

        card.innerHTML =
          '<div class="episode-thumb-box">' + thumbHtml + "</div>" +
          '<div class="episode-body">' +
            '<div class="episode-body-head">' +
              '<h4 class="episode-subtitle">' + ep.subtitle + "</h4>" +
              '<span class="episode-len-pill">' + (ep.text || "").length + "자</span>" +
            "</div>" +
            '<p class="episode-text"></p>' +
          "</div>";
        card.querySelector(".episode-text").textContent = ep.text || "";
        epHost.appendChild(card);
      });
    }

    renderSurgeryPanel();

    var finalTa = $("final-manuscript-textarea");
    if (finalTa && finalTa.value !== (ms.text || "")) {
      finalTa.value = ms.text || "";
    }
    var finalCharEl = $("final-char-count");
    if (finalCharEl) {
      finalCharEl.textContent = String((ms.text || "").length) + "자";
    }

    updatePiiBannerUI(ms.text || "");

    var factsHost = $("preserved-facts-chips");
    if (factsHost) {
      factsHost.innerHTML = "";
      var engine = window.KGAB_WALK && window.KGAB_WALK.scribeEngine;
      var anchors = (ms.surgery && ms.surgery.preservedFacts && ms.surgery.preservedFacts.length)
        ? ms.surgery.preservedFacts
        : (engine ? engine.extractSceneFacts(ms.text || "").anchors : []);
      if (anchors.length === 0) {
        var emptyChip = document.createElement("span");
        emptyChip.className = "fact-chip";
        emptyChip.textContent = "저자님의 실제 기억과 입말 보존 중";
        factsHost.appendChild(emptyChip);
      } else {
        anchors.forEach(function (anchor) {
          var chip = document.createElement("span");
          chip.className = "fact-chip";
          chip.textContent = "#" + anchor;
          factsHost.appendChild(chip);
        });
      }
    }

    var saveBadge = $("manuscript-save-badge");
    if (saveBadge) {
      saveBadge.textContent = ms.finalized && ms.finalizedAt
        ? "✅ 최종 확정 저장됨 (" + ms.finalizedAt + ")"
        : "✓ 방금 자동 저장됨";
    }

    renderStage3ReadyCard();
    renderHcaiNextActionBar(getCompletedSceneEntries().length);
  }

  function renderSurgeryPanel() {
    var panel = $("surgery-result-panel");
    var ms = state.manuscript;
    if (!panel) return;

    if (!ms || !ms.surgery) {
      panel.classList.add("hidden");
      return;
    }

    var s = ms.surgery;
    panel.classList.remove("hidden");

    var summaryEl = $("surgery-summary-text");
    if (summaryEl) summaryEl.textContent = s.summary;

    var c1 = $("count-cliche");
    var c2 = $("count-trans");
    var c3 = $("count-fiction");
    if (c1) c1.textContent = "① 상투적 미화 " + (s.counts["상투적 미화"] || 0) + "건";
    if (c2) c2.textContent = "② 기계적 번역투 " + (s.counts["기계적 번역투"] || 0) + "건";
    if (c3) c3.textContent = "③ 허구의 수식 " + (s.counts["허구의 수식"] || 0) + "건";

    var beforeEl = $("surgery-before-diff");
    var afterEl = $("surgery-after-diff");
    if (beforeEl) beforeEl.innerHTML = s.beforeDiffHtml;
    if (afterEl) afterEl.innerHTML = s.afterDiffHtml;

    var opsList = $("surgery-ops-list");
    if (opsList) {
      opsList.innerHTML = "";
      if (!s.operations || s.operations.length === 0) {
        var liEmpty = document.createElement("li");
        liEmpty.textContent = "상투적 미화·기계적 번역투·허구의 수식이 발견되지 않았습니다. 저자님의 정겨운 입말과 사투리가 그대로 살아 있습니다!";
        opsList.appendChild(liEmpty);
      } else {
        s.operations.forEach(function (op) {
          var li = document.createElement("li");
          li.innerHTML =
            "<strong>[" + op.category + "]</strong> " +
            '<del class="rp-del">' + op.removedWord + "</del> → " +
            '<ins class="rp-ins">' + op.replacedWith + "</ins> " +
            '<span style="color:#5E574F;">(' + op.reason + ")</span>";
          opsList.appendChild(li);
        });
      }
    }

    var applyBtn = $("apply-surgery-btn");
    var appliedPill = $("surgery-applied-pill");
    if (applyBtn) {
      applyBtn.disabled = Boolean(ms.surgeryApplied || s.totalCount === 0);
      applyBtn.textContent = ms.surgeryApplied
        ? "✅ 빨간 펜 수술 결과 적용 완료"
        : "✅ 빨간 펜 수술 결과 원클릭 적용하기";
    }
    if (appliedPill) {
      appliedPill.classList.toggle("hidden", !ms.surgeryApplied);
    }
  }

  function handleRunSurgery() {
    var engine = window.KGAB_WALK && window.KGAB_WALK.scribeEngine;
    var ms = state.manuscript;
    if (!engine || !ms) return;

    var finalTa = $("final-manuscript-textarea");
    var currentText = (finalTa ? finalTa.value : ms.text) || "";
    if (!currentText.trim()) {
      toast("먼저 원고를 엮거나 내용을 입력해 주세요.", "warn");
      return;
    }

    ms.text = currentText;
    var rawStories = (ms.episodes || []).map(function (ep) { return ep.rawStory || ""; });
    var result = engine.runThreeWordSurgery(currentText, rawStories);
    ms.surgery = result;
    ms.surgeryApplied = false;

    persistState(true);
    renderManuscriptStudio();

    var panel = $("surgery-result-panel");
    if (panel) {
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    toast("🖊️ 빨간 펜 3단어 수술 완료! 총 " + result.totalCount + "곳을 짚어 드렸습니다.", "emerald");
  }

  function handleApplySurgery() {
    var ms = state.manuscript;
    if (!ms || !ms.surgery || !ms.surgery.afterText) return;

    ms.text = ms.surgery.afterText;
    ms.surgeryApplied = true;
    ms.finalized = false;

    persistState(true);
    syncStage3ReadyStorage();
    renderManuscriptStudio();

    var ta = $("final-manuscript-textarea");
    if (ta) {
      ta.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    toast("✅ 빨간 펜 수술 결과가 본문 편집창에 적용되었습니다!", "emerald");
  }

  function finalizeManuscriptForStage3() {
    var ms = state.manuscript;
    var ta = $("final-manuscript-textarea");
    var titleInput = $("manuscript-title-input");
    if (!ms) return;

    var text = (ta ? ta.value : ms.text || "").trim();
    if (!text) {
      toast("확정 저장할 원고 내용이 비어 있습니다.", "warn");
      return;
    }

    ms.text = text;
    if (titleInput && titleInput.value.trim()) {
      ms.title = titleInput.value.trim();
    }
    ms.finalized = true;
    ms.finalizedAt = formatTimeNow();

    persistState(true);
    syncStage3ReadyStorage();
    renderManuscriptStudio();

    var card = $("stage3-ready-card");
    if (card) {
      card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    toast("💾 최종 확정 원고가 안전 보관함에 저장되었습니다!", "emerald");
  }

  function getActiveVoiceReferenceForStage3() {
    if (state.voiceReference && (state.voiceReference.dataUrl || state.voiceReference.durationSec)) {
      return state.voiceReference;
    }
    for (var i = 0; i < state.scenes.length; i++) {
      var sc = state.scenes[i];
      if (sc.audio && (sc.audio.dataUrl || sc.audio.url)) {
        return {
          dataUrl: sc.audio.dataUrl || sc.audio.url,
          durationSec: sc.audio.durationSec || TARGET_VOICE_SECONDS,
          isDemo: Boolean(sc.audio.isDemo),
          sceneNumber: i + 1,
          capturedAt: sc.savedAt || ""
        };
      }
    }
    return null;
  }

  function renderStage3ReadyCard() {
    var ms = state.manuscript;
    var pill = $("stage3-status-pill");
    var msCheck = $("s3-check-manuscript");
    var msInfo = $("s3-manuscript-info");
    var voiceCheck = $("s3-check-voice");
    var voiceInfo = $("s3-voice-info");
    var voicePlayer = $("stage3-voice-player");
    if (!pill || !msInfo || !voiceInfo) return;

    var hasFinalText = Boolean(ms && ms.finalized && ms.text && ms.text.trim());
    var voiceRef = getActiveVoiceReferenceForStage3();
    var hasVoice = Boolean(voiceRef && (voiceRef.dataUrl || voiceRef.durationSec));
    var voiceReady = hasVoice || state.skipVoiceSample;

    if (msCheck) msCheck.classList.toggle("is-ok", hasFinalText);
    if (hasFinalText) {
      msInfo.textContent =
        "✅ 확정 완료 · 「" + (ms.title || "저자님의 사진·이야기 자서전") + "」 (" + ms.text.length + "자" +
        (ms.surgeryApplied ? " · 빨간 펜 수술 완료" : "") + ")";
    } else if (ms && ms.text) {
      msInfo.textContent = "편집 중 (" + ms.text.length + "자) · 위 [💾 최종 확정 원고 저장] 버튼을 눌러 주세요.";
    } else {
      msInfo.textContent = "아직 최종 확정 전입니다.";
    }

    if (voiceCheck) voiceCheck.classList.toggle("is-ok", voiceReady);
    if (hasVoice) {
      voiceInfo.textContent =
        "✅ " + (voiceRef.sceneNumber || 1) + "번 장면 기준 목소리 보관됨" +
        (voiceRef.isDemo ? " (시연용 예시 목소리)" : " (저자님 실제 목소리)");
      if (voicePlayer && voiceRef.dataUrl) {
        if (voicePlayer.src !== voiceRef.dataUrl) {
          voicePlayer.src = voiceRef.dataUrl;
        }
        voicePlayer.classList.remove("hidden");
      } else if (voicePlayer) {
        voicePlayer.classList.add("hidden");
      }
    } else if (state.skipVoiceSample) {
      voiceInfo.textContent = "✅ 목소리 녹음 없이 기본 낭독으로 진행하도록 설정되었습니다.";
      if (voicePlayer) voicePlayer.classList.add("hidden");
    } else {
      voiceInfo.textContent = "1단계에서 목소리를 담으시거나, 기본 낭독 모드로도 바로 영상을 만들 수 있습니다.";
      if (voicePlayer) voicePlayer.classList.add("hidden");
    }

    var allReady = hasFinalText && voiceReady;
    pill.classList.toggle("is-ready", allReady);
    pill.textContent = allReady
      ? "✅ 3단계(내 목소리 영상 자서전 극장) 즉시 연결 준비 완료!"
      : (hasFinalText ? "🎬 원고 확정 완료 · 3단계 극장을 바로 열 수 있습니다" : "⏳ 최종 확정 저장 대기 중");
  }

  /* ------------------------------------------------------------------------
     3단계: 예쁜 편지 그림 저장 · 카톡 바로 보내기 · 영상 자서전 극장
     ------------------------------------------------------------------------ */
  var theaterRuntime = {
    isOpen: false,
    player: null,
    aspect: "16:9",
    bgmEnabled: true,
    bgmVolume: 0.35,
    aiVoice: null,
    exportedUrl: "",
    kakaoEdited: false,
    currentTimeline: null
  };

  function formatMMSS(sec) {
    var total = Math.max(0, Math.floor(sec || 0));
    var mm = String(Math.floor(total / 60)).padStart(2, "0");
    var ss = String(total % 60).padStart(2, "0");
    return mm + ":" + ss;
  }

  function sanitizeFilename(name) {
    return String(name || "KGAB_영상자서전")
      .replace(/[\\/:*?"<>|]/g, "")
      .replace(/\s+/g, "_")
      .slice(0, 42) || "KGAB_영상자서전";
  }

  function copyTextToClipboard(text) {
    return new Promise(function (resolve, reject) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(resolve).catch(function () {
          fallbackCopy(text, resolve, reject);
        });
      } else {
        fallbackCopy(text, resolve, reject);
      }
    });
  }

  function fallbackCopy(text, resolve, reject) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) resolve();
      else reject(new Error("복사에 실패했습니다."));
    } catch (e) {
      reject(e);
    }
  }

  function readStage3ReadyData() {
    var stored = null;
    try {
      var raw = window.localStorage.getItem(STAGE3_READY_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch (e) {}

    var ms = state.manuscript;
    if (ms && ms.text && ms.text.trim()) {
      return {
        title: (ms.title || (stored && stored.title) || "내 목소리로 남기는 영상 자서전").trim(),
        finalManuscript: ms.text.trim(),
        episodes: (ms.episodes && ms.episodes.length) ? ms.episodes : ((stored && stored.episodes) || []),
        voiceReference: getActiveVoiceReferenceForStage3() || (stored && stored.voiceReference) || null,
        finalized: Boolean(ms.finalized || (stored && stored.finalized))
      };
    }
    return stored;
  }

  function ensureTheaterPlayer() {
    if (theaterRuntime.player) return theaterRuntime.player;
    var canvas = $("theater-canvas");
    var engine = window.KGAB_WALK && window.KGAB_WALK.theaterEngine;
    if (!canvas || !engine) return null;
    theaterRuntime.player = engine.createTheaterPlayer(canvas);
    return theaterRuntime.player;
  }

  function buildDefaultKakaoMessage(stage3Data, chapterCount) {
    var title = (stage3Data && stage3Data.title) || "내 목소리로 남기는 영상 자서전";
    return (
      "사랑하는 우리 가족에게 🌿\n\n" +
      "오늘 옛 사진과 기억을 천천히 꺼내어 내 목소리로 짧은 영상 자서전을 만들어 보았단다.\n" +
      "제목은 「" + title + "」이고, 총 " + Math.max(1, chapterCount) + "개의 장면에 내 이야기를 고스란히 담았어.\n\n" +
      "함께 보내는 편지 그림과 영상을 편할 때 천천히 보면서, 우리가 함께 걸어온 따뜻한 날들을 떠올려 주면 좋겠구나. 늘 건강하고 고맙다!"
    );
  }

  /* ------------------------------------------------------------------------
     가족에게 보낼 예쁜 편지 그림(따뜻한 엽서 PNG) 생성 & 갤러리 저장
     ------------------------------------------------------------------------ */
  function wrapCanvasLines(ctx, text, maxWidth, maxLines) {
    var words = String(text || "").replace(/\s+/g, " ").trim().split(" ");
    var lines = [];
    var current = "";
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var next = current ? current + " " + w : w;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = w;
        if (lines.length >= maxLines - 1) break;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines;
  }

  function findFirstPhotoUrl(stage3Data) {
    for (var i = 0; i < state.scenes.length; i++) {
      var sc = state.scenes[i];
      if (sc && sc.media && sc.media.type === "image" && sc.media.url) {
        return sc.media.url;
      }
    }
    if (stage3Data && Array.isArray(stage3Data.episodes)) {
      for (var j = 0; j < stage3Data.episodes.length; j++) {
        var ep = stage3Data.episodes[j];
        if (ep && ep.mediaType === "image" && ep.mediaUrl) return ep.mediaUrl;
      }
    }
    return "";
  }

  function renderLetterPostcardToCanvas(stage3Data, callback) {
    var canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1520;
    var ctx = canvas.getContext("2d");

    var drawCard = function (heroImg) {
      // 따뜻한 한지 배경 그라데이션
      var bg = ctx.createLinearGradient(0, 0, 1080, 1520);
      bg.addColorStop(0, "#FFFDF7");
      bg.addColorStop(0.5, "#FAF4E6");
      bg.addColorStop(1, "#F3E8D2");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 1080, 1520);

      // 이중 금빛 편지지 액자 테두리
      ctx.strokeStyle = "#C89A3E";
      ctx.lineWidth = 6;
      ctx.strokeRect(36, 36, 1008, 1448);
      ctx.strokeStyle = "rgba(19, 32, 58, 0.25)";
      ctx.lineWidth = 2;
      ctx.strokeRect(52, 52, 976, 1416);

      // 상단 머리말 배지
      ctx.fillStyle = "#1E6B52";
      ctx.font = "800 30px 'Noto Sans KR', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("🌿 지시적 자서전(K-GAB) · 가족에게 보내는 편지", 540, 118);

      // 자서전 제목
      ctx.fillStyle = "#13203A";
      ctx.font = "900 46px 'Noto Serif KR', serif";
      var titleLines = wrapCanvasLines(ctx, "「" + (stage3Data.title || "나의 사진·이야기 자서전") + "」", 900, 2);
      titleLines.forEach(function (line, i) {
        ctx.fillText(line, 540, 192 + i * 62);
      });

      // 사진 프레임 영역 (폴라로이드 감성 액자)
      var photoY = 300;
      var photoW = 860;
      var photoH = 490;
      var photoX = (1080 - photoW) / 2;

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(photoX - 18, photoY - 18, photoW + 36, photoH + 36);
      ctx.strokeStyle = "#DDD2BE";
      ctx.lineWidth = 3;
      ctx.strokeRect(photoX - 18, photoY - 18, photoW + 36, photoH + 36);

      if (heroImg) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(photoX, photoY, photoW, photoH);
        ctx.clip();
        var scale = Math.max(photoW / heroImg.width, photoH / heroImg.height);
        var dw = heroImg.width * scale;
        var dh = heroImg.height * scale;
        ctx.drawImage(heroImg, photoX + (photoW - dw) / 2, photoY + (photoH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        var cardGrad = ctx.createLinearGradient(photoX, photoY, photoX + photoW, photoY + photoH);
        cardGrad.addColorStop(0, "#1B2A4A");
        cardGrad.addColorStop(1, "#1E6B52");
        ctx.fillStyle = cardGrad;
        ctx.fillRect(photoX, photoY, photoW, photoH);
        ctx.fillStyle = "#FDE7B0";
        ctx.font = "800 44px 'Noto Serif KR', serif";
        ctx.fillText("사진과 목소리로 담은 나의 이야기", 540, photoY + photoH / 2 + 12);
      }

      // 확정 원고 핵심 문단 본문 박스
      var cleanBody = String(stage3Data.finalManuscript || "")
        .replace(/\[[^\]]+\]\s*/g, "")
        .replace(/\n+/g, " ")
        .trim();
      var excerpt = cleanBody.length > 260 ? cleanBody.slice(0, 260) + "…" : cleanBody;

      ctx.fillStyle = "rgba(255, 255, 255, 0.82)";
      ctx.fillRect(92, 845, 896, 470);
      ctx.strokeStyle = "#E2D5BE";
      ctx.lineWidth = 2;
      ctx.strokeRect(92, 845, 896, 470);

      ctx.fillStyle = "#1E1C1A";
      ctx.font = "600 32px 'Noto Serif KR', serif";
      ctx.textAlign = "left";
      var bodyLines = wrapCanvasLines(ctx, excerpt, 810, 8);
      bodyLines.forEach(function (line, i) {
        ctx.fillText(line, 136, 916 + i * 50);
      });

      // 하단 서명 및 날짜
      ctx.textAlign = "center";
      ctx.fillStyle = "#7D5714";
      ctx.font = "800 28px 'Noto Sans KR', sans-serif";
      ctx.fillText("사랑하는 가족에게 마음을 담아 · K-GAB 사진·이야기 산책", 540, 1412);

      var dataUrl = canvas.toDataURL("image/png");
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) {
          callback(dataUrl, blob);
        }, "image/png");
      } else {
        callback(dataUrl, null);
      }
    };

    var photoUrl = findFirstPhotoUrl(stage3Data);
    if (photoUrl) {
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () { drawCard(img); };
      img.onerror = function () { drawCard(null); };
      img.src = photoUrl;
    } else {
      drawCard(null);
    }
  }

  function handleSaveLetterPostcard() {
    var data = readStage3ReadyData();
    if (!data || !data.finalManuscript) {
      toast("먼저 2단계에서 이야기를 엮어 주세요.", "warn");
      return;
    }

    guardSensitiveInfoBeforeAction(data.finalManuscript, function () {
      toast("🖼️ 저자님의 사진과 이야기로 예쁜 편지 그림을 만들고 있습니다...", "");
      renderLetterPostcardToCanvas(data, function (dataUrl, blob) {
        latestLetterBlob = blob || null;
        var filename = sanitizeFilename("가족편지_" + data.title) + ".png";

        var a = document.createElement("a");
        a.href = dataUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        var wrap = $("letter-preview-wrap");
        var previewImg = $("letter-preview-img");
        var caption = $("letter-preview-caption");
        if (previewImg) previewImg.src = dataUrl;
        if (caption) {
          caption.textContent = "✅ 예쁜 편지 그림이 사진첩(내려받기)에 저장되었습니다! 그림을 길게 눌러 저장하실 수도 있어요.";
        }
        if (wrap) {
          wrap.classList.remove("hidden");
          wrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        toast("✅ 가족에게 보낼 예쁜 편지 그림이 저장되었습니다!", "emerald");
      });
    });
  }

  function handleShareKakaoDirect() {
    var data = readStage3ReadyData();
    var ta = $("kakao-share-textarea");
    var shareText = (ta && ta.value.trim()) || buildDefaultKakaoMessage(data, (data && data.episodes && data.episodes.length) || 3);
    var shareTitle = (data && data.title) || "K-GAB 사진·이야기 산책";

    guardSensitiveInfoBeforeAction(shareText + "\n" + ((data && data.finalManuscript) || ""), function () {
      // 모바일 기본 공유창(카카오톡 바로 선택 가능!) 우선 호출
      if (navigator.share) {
        var sharePayload = {
          title: shareTitle,
          text: shareText
        };
        if (latestLetterBlob && typeof File !== "undefined") {
          try {
            var letterFile = new File([latestLetterBlob], sanitizeFilename("가족편지_" + shareTitle) + ".png", { type: "image/png" });
            if (navigator.canShare && navigator.canShare({ files: [letterFile] })) {
              sharePayload.files = [letterFile];
            }
          } catch (e) {}
        }

        navigator.share(sharePayload).then(function () {
          toast("💌 가족 공유 창을 열었습니다!", "emerald");
        }).catch(function (err) {
          // 사용자가 공유 창을 취소한 경우가 아니라면 클립보드 복사 폴백
          if (err && err.name === "AbortError") return;
          fallbackCopyKakaoGreeting(shareText);
        });
      } else {
        fallbackCopyKakaoGreeting(shareText);
      }
    });
  }

  function fallbackCopyKakaoGreeting(text) {
    copyTextToClipboard(text).then(function () {
      var badge = $("kakao-copied-badge");
      if (badge) badge.classList.remove("hidden");
      toast("💌 인사말이 복사되었습니다! 카카오톡 가족방을 열어 바로 붙여넣기 하세요.", "emerald");
    }).catch(function () {
      toast("복사에 실패했습니다. 글상자 내용을 직접 선택해 복사해 주세요.", "warn");
    });
  }

  function refreshTheaterTimelineAndPreview() {
    var engine = window.KGAB_WALK && window.KGAB_WALK.theaterEngine;
    var player = ensureTheaterPlayer();
    if (!engine || !player) return null;

    var data = readStage3ReadyData();
    if (!data || !data.finalManuscript) return null;

    var parsed = engine.parseChaptersFromStage3Data(data, state.scenes);
    var timeline = engine.buildTimeline(parsed, {
      aiAudioDurationSec: theaterRuntime.aiVoice ? theaterRuntime.aiVoice.durationSec : 0
    });
    theaterRuntime.currentTimeline = timeline;

    player.setAspect(theaterRuntime.aspect);
    player.setBgmEnabled(theaterRuntime.bgmEnabled);
    player.setBgmVolume(theaterRuntime.bgmVolume);
    player.drawStaticPreview(timeline);

    var metaEl = $("theater-meta-summary");
    if (metaEl) {
      metaEl.textContent =
        "제목 「" + timeline.title + "」 · 시간순 " + timeline.chapterCount + "개 장면 · 예상 상영 시간 " +
        formatMMSS(timeline.totalDuration) + " (" + theaterRuntime.aspect + ")";
    }

    var timeEl = $("theater-time-label");
    if (timeEl) {
      timeEl.textContent = "00:00 / " + formatMMSS(timeline.totalDuration);
    }

    var kakaoTa = $("kakao-share-textarea");
    if (kakaoTa && (!theaterRuntime.kakaoEdited || !kakaoTa.value.trim())) {
      kakaoTa.value = buildDefaultKakaoMessage(data, timeline.chapterCount);
    }

    return timeline;
  }

  function renderTheaterVoiceBridge() {
    var data = readStage3ReadyData();
    var refVoice = (data && data.voiceReference) || getActiveVoiceReferenceForStage3();
    var refStatus = $("theater-ref-voice-status");
    var refPlayer = $("theater-ref-voice-player");
    var dlBtn = $("download-ref-wav-btn");

    if (refVoice && (refVoice.dataUrl || refVoice.durationSec)) {
      if (refStatus) {
        refStatus.textContent =
          "✅ " + (refVoice.sceneNumber || 1) + "번 장면에서 담아 둔 저자님의 기준 목소리가 준비되었습니다." +
          (refVoice.isDemo ? " (시연용 예시 목소리)" : " (저자님 실제 목소리)");
      }
      if (refPlayer && refVoice.dataUrl) {
        if (refPlayer.src !== refVoice.dataUrl) refPlayer.src = refVoice.dataUrl;
        refPlayer.classList.remove("hidden");
      } else if (refPlayer) {
        refPlayer.classList.add("hidden");
      }
      if (dlBtn) dlBtn.disabled = !refVoice.dataUrl;
    } else {
      if (refStatus) {
        refStatus.textContent = state.skipVoiceSample
          ? "기본 낭독으로 진행 중입니다. 언제든 1단계에서 목소리를 담아 바꾸실 수 있습니다."
          : "1단계에서 목소리를 담으시면 이곳에서 내 목소리 파일로 저장하실 수 있습니다.";
      }
      if (refPlayer) refPlayer.classList.add("hidden");
      if (dlBtn) dlBtn.disabled = true;
    }

    var loadedBox = $("ai-voice-loaded-box");
    var aiFileLabel = $("ai-voice-file-label");
    var aiPlayer = $("theater-ai-voice-player");
    var modeBadge = $("narration-mode-badge");

    if (theaterRuntime.aiVoice && theaterRuntime.aiVoice.url) {
      if (loadedBox) loadedBox.classList.remove("hidden");
      if (aiFileLabel) {
        aiFileLabel.textContent =
          "✅ " + theaterRuntime.aiVoice.name + " (" + formatMMSS(theaterRuntime.aiVoice.durationSec) + ")";
      }
      if (aiPlayer && aiPlayer.src !== theaterRuntime.aiVoice.url) {
        aiPlayer.src = theaterRuntime.aiVoice.url;
      }
      if (modeBadge) {
        modeBadge.textContent = "✨ 저자님 전체 낭독 목소리 파일 장착됨";
        modeBadge.classList.add("is-ai-voice");
      }
    } else {
      if (loadedBox) loadedBox.classList.add("hidden");
      if (aiPlayer) {
        aiPlayer.pause();
        aiPlayer.removeAttribute("src");
      }
      if (modeBadge) {
        modeBadge.textContent = "🎙️ 기본 상영: 첫 인사 실제 내 목소리 + 장면별 자동 낭독";
        modeBadge.classList.remove("is-ai-voice");
      }
    }
  }

  function openTheaterStudio(shouldScroll, skipPiiCheck) {
    var ms = state.manuscript;
    if (ms && ms.text && !ms.finalized) {
      finalizeManuscriptForStage3();
    }

    var data = readStage3ReadyData();
    if (!data || !data.finalManuscript) {
      openModal({
        title: "2단계 통합 원고가 먼저 필요해요",
        message: "3개 이상의 장면을 모아 2단계 [지능형 필사 비서로 내 이야기 엮기]와 최종 확정을 마친 뒤 극장을 열어 주세요.",
        isAlert: true
      });
      return;
    }

    var doOpen = function () {
      theaterRuntime.isOpen = true;
      var studio = $("theater-studio");
      if (studio) studio.classList.remove("hidden");

      renderTheaterVoiceBridge();
      refreshTheaterTimelineAndPreview();

      if (shouldScroll && studio) {
        studio.scrollIntoView({ behavior: "smooth", block: "start" });
        toast("🎬 3단계 내 목소리 영상 자서전 극장이 열렸습니다!", "emerald");
      }
    };

    if (shouldScroll && !skipPiiCheck) {
      guardSensitiveInfoBeforeAction(data.finalManuscript, doOpen);
    } else {
      doOpen();
    }
  }

  function handleDownloadReferenceWav() {
    var engine = window.KGAB_WALK && window.KGAB_WALK.theaterEngine;
    var data = readStage3ReadyData();
    var refVoice = (data && data.voiceReference) || getActiveVoiceReferenceForStage3();

    if (!engine || !refVoice || !refVoice.dataUrl) {
      openModal({
        title: "내려받을 15초 기준 목소리가 없어요",
        message: "1단계에서 목소리를 먼저 담아 주시면 내 목소리 파일로 저장하실 수 있습니다.",
        isAlert: true
      });
      return;
    }

    toast("🎙️ 저자님의 15초 기준 목소리 파일을 정갈하게 준비하고 있습니다...", "");
    engine.convertAudioUrlToWavBlob(refVoice.dataUrl).then(function (wavBlob) {
      var dlUrl = URL.createObjectURL(wavBlob);
      var a = document.createElement("a");
      a.href = dlUrl;
      a.download = "K-GAB_저자님_내목소리_15초기준.wav";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        try { URL.revokeObjectURL(dlUrl); } catch (e) {}
      }, 4000);
      toast("✅ 내 목소리 파일 저장이 시작되었습니다!", "emerald");
    }).catch(function () {
      openModal({
        title: "목소리 파일 저장 중 문제가 생겼어요",
        message: "1단계에서 목소리를 다시 한 번 담은 뒤 시도해 주세요.",
        isAlert: true
      });
    });
  }

  function handleAiVoiceFileSelected(file) {
    var input = $("ai-voice-file-input");
    if (input) input.value = "";
    if (!file) return;

    var mime = (file.type || "").toLowerCase();
    var isAudio = mime.indexOf("audio/") === 0 || /\.(mp3|wav|m4a|ogg|aac|webm)$/i.test(file.name);
    if (!isAudio) {
      openModal({
        title: "소리 파일만 입힐 수 있어요",
        message: "저자님 목소리로 만들어진 소리(음성) 파일을 선택해 주세요.",
        isAlert: true
      });
      return;
    }

    var objUrl = URL.createObjectURL(file);
    var probe = document.createElement("audio");
    probe.preload = "metadata";
    probe.onloadedmetadata = function () {
      var dur = isFinite(probe.duration) && probe.duration > 0 ? probe.duration : 30;
      if (theaterRuntime.aiVoice && theaterRuntime.aiVoice.url) {
        try { URL.revokeObjectURL(theaterRuntime.aiVoice.url); } catch (e) {}
      }
      theaterRuntime.aiVoice = {
        url: objUrl,
        name: file.name,
        durationSec: dur
      };
      renderTheaterVoiceBridge();
      refreshTheaterTimelineAndPreview();
      toast("🔊 저자님의 전체 낭독 목소리 파일(" + formatMMSS(dur) + ")이 입혀졌습니다!", "emerald");
    };
    probe.onerror = function () {
      URL.revokeObjectURL(objUrl);
      openModal({
        title: "소리 파일을 읽지 못했어요",
        message: "정상적인 음성 파일인지 한 번 더 확인해 주세요.",
        isAlert: true
      });
    };
    probe.src = objUrl;
  }

  function syncTheaterTransportButtons(isPlaying, isRecording) {
    var playBtn = $("theater-play-btn");
    var stopBtn = $("theater-stop-btn");
    var exportBtn = $("theater-export-btn");

    if (playBtn) {
      playBtn.disabled = isPlaying;
      playBtn.textContent = isPlaying && !isRecording ? "▶️ 상영 중..." : "▶️ 영상 자서전 상영하기";
    }
    if (stopBtn) {
      stopBtn.disabled = !isPlaying;
    }
    if (exportBtn) {
      exportBtn.disabled = isPlaying;
      exportBtn.textContent = isRecording ? "⏺️ 영상 자서전 파일 만드는 중..." : "🎬 영상 자서전 파일로 저장하기";
    }
  }

  function startTheaterPlayback(recordToFile) {
    unlockMobileSpeech();
    var data = readStage3ReadyData();
    if (!data || !data.finalManuscript) {
      toast("상영할 확정 원고가 없습니다. 2단계 원고 엮기를 먼저 진행해 주세요.", "warn");
      return;
    }

    var launch = function () {
      var player = ensureTheaterPlayer();
      var timeline = refreshTheaterTimelineAndPreview();
      if (!player || !timeline) return;

      var refVoice = (data && data.voiceReference) || getActiveVoiceReferenceForStage3();
      var exportBanner = $("export-complete-banner");
      if (recordToFile && exportBanner) {
        exportBanner.classList.add("hidden");
      }

      syncTheaterTransportButtons(true, Boolean(recordToFile));
      if (recordToFile) {
        toast("🎬 영상 자서전 파일(화면·목소리·피아노 배경음악)을 만들고 있습니다. 끝까지 잠시만 기다려 주세요!", "emerald");
      }

      player.play({
        timeline: timeline,
        aspect: theaterRuntime.aspect,
        aiVoiceUrl: theaterRuntime.aiVoice ? theaterRuntime.aiVoice.url : "",
        openingVoiceUrl: refVoice && refVoice.dataUrl ? refVoice.dataUrl : "",
        recordToFile: Boolean(recordToFile),
        onProgress: function (elapsed, total, label) {
          var fill = $("theater-progress-fill");
          var chLabel = $("theater-chapter-label");
          var tLabel = $("theater-time-label");
          var pct = Math.min(100, Math.round((elapsed / Math.max(0.1, total)) * 100));
          if (fill) fill.style.width = pct + "%";
          if (chLabel) {
            chLabel.textContent = (recordToFile ? "⏺️ 파일 저장 중 · " : "▶️ 상영 중 · ") + label;
          }
          if (tLabel) {
            tLabel.textContent = formatMMSS(elapsed) + " / " + formatMMSS(total);
          }
        },
        onRecorded: function (videoBlob, ext) {
          if (theaterRuntime.exportedUrl) {
            try { URL.revokeObjectURL(theaterRuntime.exportedUrl); } catch (e) {}
          }
          var dlUrl = URL.createObjectURL(videoBlob);
          theaterRuntime.exportedUrl = dlUrl;
          var filename = sanitizeFilename(timeline.title) + "_" + theaterRuntime.aspect.replace(":", "x") + "." + ext;

          var a = document.createElement("a");
          a.href = dlUrl;
          a.download = filename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);

          var banner = $("export-complete-banner");
          var titleEl = $("export-complete-title");
          var descEl = $("export-complete-desc");
          var redl = $("export-redownload-link");
          if (titleEl) {
            titleEl.textContent = "🎉 영상 자서전 파일(" + filename + ", " + formatFriendlySize(videoBlob.size) + ") 저장 완료!";
          }
          if (descEl) {
            descEl.textContent = "내 기기 내려받기 폴더에 저장되었습니다. 위의 [💌 카카오톡으로 바로 보내기] 버튼으로 전해 보세요!";
          }
          if (redl) {
            redl.href = dlUrl;
            redl.download = filename;
          }
          if (banner) {
            banner.classList.remove("hidden");
            banner.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
          toast("🎉 저자님의 영상 자서전 파일이 성공적으로 저장되었습니다!", "emerald");
        },
        onError: function (msg) {
          openModal({
            title: "영상 파일 저장 안내",
            message: msg || "이 브라우저에서는 동영상 파일 저장을 지원하지 않을 수 있습니다. 크롬 또는 엣지 최신 브라우저에서 시도해 주세요.",
            isAlert: true
          });
        },
        onComplete: function () {
          syncTheaterTransportButtons(false, false);
          var chLabel = $("theater-chapter-label");
          if (chLabel) chLabel.textContent = "✨ 상영 완료 · 다시 보시려면 재생 버튼을 눌러 주세요";
        }
      });
    };

    if (recordToFile) {
      guardSensitiveInfoBeforeAction(data.finalManuscript, launch);
    } else {
      launch();
    }
  }

  /* ------------------------------------------------------------------------
     이벤트 바인딩 및 앱 초기화
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // 첫 터치 시 모바일 음성 출력 제한 자동 해제
    document.addEventListener("touchstart", unlockMobileSpeech, { once: true, passive: true });
    document.addEventListener("click", unlockMobileSpeech, { once: true });

    // 화면 복귀 시 녹음 중이면 Screen Wake Lock 재획득
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && recRuntime.isRecording) {
        requestScreenWakeLock();
      }
    });

    // 카톡 인앱 브라우저 외부 열기 & 안내 닫기
    var kakaoOpenExt = $("kakao-open-external-btn");
    if (kakaoOpenExt) {
      kakaoOpenExt.addEventListener("click", openExternalBrowserSafe);
    }
    var kakaoClose = $("kakao-inapp-close-btn");
    if (kakaoClose) {
      kakaoClose.addEventListener("click", function () {
        var b = $("kakao-inapp-banner");
        if (b) b.classList.add("hidden");
      });
    }

    // 슬림 헤더: [☰ 메뉴] 서랍 열기/닫기 & [가+ 글씨] 3단계 순환
    $("menu-drawer-open-btn").addEventListener("click", openDrawer);
    $("menu-drawer-close-btn").addEventListener("click", closeDrawer);
    $("drawer-backdrop").addEventListener("click", closeDrawer);
    var curPhotoLink = $("drawer-photo-current-link");
    if (curPhotoLink) {
      curPhotoLink.addEventListener("click", function (e) {
        e.preventDefault();
        closeDrawer();
      });
    }

    $("font-zoom-cycle-btn").addEventListener("click", function () {
      applyFontZoom((state.fontZoomIdx + 1) % FONT_ZOOM_MODES.length, true);
    });

    // 공용 기기 2단계 안전 초기화 & 저자 성함/호칭 분리 입력
    $("new-author-reset-btn").addEventListener("click", handleNewAuthorTwoStepReset);
    var authorCoverInp = $("author-cover-name-input");
    var authorHonInp = $("author-honorific-input");
    if (authorCoverInp) {
      authorCoverInp.value = state.authorName || "";
      authorCoverInp.addEventListener("input", function () {
        state.authorName = authorCoverInp.value.trim();
        scheduleAutoSave();
      });
    }
    if (authorHonInp) {
      authorHonInp.value = state.authorHonorific || "저자님";
      authorHonInp.addEventListener("input", function () {
        state.authorHonorific = authorHonInp.value.trim() || "저자님";
        scheduleAutoSave();
      });
    }

    // 추가 장면 삭제
    $("remove-extra-scene-btn").addEventListener("click", removeCurrentExtraScene);

    // ① 사진·영상 업로드 (점선 상자 전체 어디를 눌러도 앨범 즉시 열기!)
    var fileInput = $("media-file-input");
    var dropZone = $("media-upload-zone");
    $("pick-media-btn").addEventListener("click", function (ev) {
      ev.stopPropagation();
      fileInput.click();
    });
    dropZone.addEventListener("click", function () {
      fileInput.click();
    });
    dropZone.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        fileInput.click();
      }
    });
    $("change-media-btn").addEventListener("click", function () {
      fileInput.click();
    });
    fileInput.addEventListener("change", function (ev) {
      var file = ev.target.files && ev.target.files[0];
      handleMediaFileSelected(file);
    });

    // HCAI '지금 할 일 1개' 원터치 스마트 안내 바 클릭
    var hcaiBar = $("hcai-next-action-bar");
    if (hcaiBar) {
      hcaiBar.addEventListener("click", function () {
        unlockMobileSpeech();
        if (typeof hcaiNextActionFn === "function") {
          hcaiNextActionFn();
        }
      });
    }

    $("demo-photo-btn").addEventListener("click", fillDemoPhoto);

    $("clear-media-btn").addEventListener("click", function () {
      var sc = state.scenes[state.activeIndex];
      if (!hasMedia(sc)) return;
      openModal({
        title: "올린 사진·영상을 비울까요?",
        message: "현재 장면의 사진·영상만 지워지고, 적어 두신 이야기는 그대로 남습니다.",
        confirmText: "네, 비우기",
        cancelText: "취소",
        confirmClass: "btn btn-danger-ghost btn-action",
        onConfirm: function () {
          cleanupMediaObjectUrl(sc);
          sc.media = null;
          sc.savedAt = formatTimeNow();
          persistState(true);
          renderAll();
          toast("사진·영상을 비웠습니다.", "");
        }
      });
    });

    // 드래그 앤 드롭 지원
    ["dragenter", "dragover"].forEach(function (evName) {
      dropZone.addEventListener(evName, function (e) {
        e.preventDefault();
        dropZone.classList.add("drag-over");
      });
    });
    ["dragleave", "drop"].forEach(function (evName) {
      dropZone.addEventListener(evName, function (e) {
        e.preventDefault();
        dropZone.classList.remove("drag-over");
      });
    });
    dropZone.addEventListener("drop", function (e) {
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) handleMediaFileSelected(file);
    });

    // ② 3가지 오감 마중물 질문 & [🔊 질문 크게 다시 듣기]
    document.querySelectorAll(".prompt-big-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var pid = btn.getAttribute("data-prompt-id");
        var sc = state.scenes[state.activeIndex];
        sc.promptId = pid;
        scheduleAutoSave();
        renderPromptSection(sc);
        var guideCard = $("prompt-guide-card");
        if (guideCard) {
          guideCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    });

    $("speak-prompt-btn").addEventListener("click", speakCurrentPromptAloud);

    // ③ 대형 2지선다 입력 방식 선택 탭
    $("mode-voice-tab").addEventListener("click", function () {
      setInputMode("voice", true);
    });
    $("mode-text-tab").addEventListener("click", function () {
      setInputMode("text", true);
    });

    // 목소리 보호 동의 체크박스
    $("voice-consent-checkbox").addEventListener("change", function (e) {
      state.voiceConsent = Boolean(e.target.checked);
      persistState(true);
      renderVoiceSection(state.scenes[state.activeIndex]);
      if (state.voiceConsent) {
        toast("🔒 저자님 목소리 보호 동의가 완료되었습니다.", "emerald");
      }
    });

    // 말하기 모드 1회 터치 토글 마이크 & [✅ 다 말했어요] 버튼
    $("big-mic-btn").addEventListener("click", handleVoiceModeMicClick);
    $("voice-done-btn").addEventListener("click", function () {
      stopVoiceCapture(false);
    });

    // 글쓰기 모드 [1단계] 내 목소리 15초만 담기 & [✅ 다 말했어요] & 기본 낭독 선택
    $("text-mode-mic-btn").addEventListener("click", handleTextModeSampleMicClick);
    $("text-voice-done-btn").addEventListener("click", function () {
      stopVoiceCapture(false);
    });
    $("skip-voice-sample-btn").addEventListener("click", function () {
      if (recRuntime.isRecording) stopVoiceCapture(true);
      state.skipVoiceSample = !state.skipVoiceSample;
      persistState(true);
      renderVoiceSection(state.scenes[state.activeIndex]);
      renderStage3ReadyCard();
      toast(
        state.skipVoiceSample
          ? "🔊 목소리 녹음 없이 기본 낭독으로 진행하도록 맞추었습니다."
          : "🎙️ 언제든 내 목소리 15초를 담아 보실 수 있습니다.",
        "emerald"
      );
    });

    // 강사 시연 도구: 예시 이야기·목소리 채우기
    $("demo-story-voice-btn").addEventListener("click", fillDemoStoryAndVoice);

    // 보관된 목소리 지우기
    $("clear-audio-btn").addEventListener("click", function () {
      var sc = state.scenes[state.activeIndex];
      if (!sc || !sc.audio) return;
      openModal({
        title: "담아 둔 목소리를 지우고 다시 녹음할까요?",
        message: "보관된 목소리 파일만 지워지며, 아래 적어 두신 이야기는 그대로 유지됩니다.",
        confirmText: "네, 목소리 지우기",
        cancelText: "취소",
        confirmClass: "btn btn-danger-ghost btn-action",
        onConfirm: function () {
          cleanupAudioObjectUrl(sc);
          sc.audio = null;
          persistState(true);
          renderAll();
          toast("목소리 파일을 비웠습니다. 다시 편하게 담아 보세요.", "");
        }
      });
    });

    // 구술·글쓰기 텍스트 직접 수정 동기화 (녹음 중에도 수동 편집본 보호!)
    var storyTextarea = $("story-textarea");
    storyTextarea.addEventListener("input", function () {
      var sc = state.scenes[state.activeIndex];
      sc.story = storyTextarea.value;
      sc.savedAt = formatTimeNow();
      if (recRuntime.isRecording && recRuntime.sceneIndex === state.activeIndex) {
        speechBuffer.syncManualEdit(storyTextarea.value);
      }
      updateCharCount(sc.story);
      scheduleAutoSave();
      renderStampBar();
    });

    // 이 장면 저장하기 버튼
    $("save-scene-btn").addEventListener("click", function () {
      var sc = state.scenes[state.activeIndex];
      sc.story = storyTextarea.value;
      sc.savedAt = formatTimeNow();
      persistState(true);
      renderAll();
      if (isSceneCompleted(sc)) {
        toast("✅ " + (state.activeIndex + 1) + "번 장면이 완성 저장되었습니다!", "emerald");
      } else {
        toast("💾 " + (state.activeIndex + 1) + "번 장면이 안전하게 저장되었습니다.", "emerald");
      }
    });

    // 다음 장면으로 이동
    $("next-scene-btn").addEventListener("click", function () {
      if (state.activeIndex < state.scenes.length - 1) {
        switchScene(state.activeIndex + 1, true);
      } else {
        addNewScene();
      }
    });

    // 2단계 관문 & 지능형 필사 비서 · 빨간 펜 3단어 수술
    $("banner-jump-weave-btn").addEventListener("click", function () {
      var gate = $("stage2-gate-card");
      if (gate) gate.scrollIntoView({ behavior: "smooth", block: "center" });
    });

    $("weave-manuscript-btn").addEventListener("click", function () {
      weaveManuscript(true);
    });

    $("reweave-manuscript-btn").addEventListener("click", function () {
      weaveManuscript(false);
    });

    $("back-to-walk-btn").addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    $("toggle-episodes-btn").addEventListener("click", function () {
      state.manuscript.episodesExpanded = state.manuscript.episodesExpanded === false;
      persistState(false);
      renderManuscriptStudio();
    });

    $("manuscript-title-input").addEventListener("input", function (e) {
      state.manuscript.title = e.target.value;
      state.manuscript.titleUserEdited = true;
      scheduleAutoSave();
      renderStage3ReadyCard();
    });

    $("run-surgery-btn").addEventListener("click", handleRunSurgery);
    $("apply-surgery-btn").addEventListener("click", handleApplySurgery);

    $("final-manuscript-textarea").addEventListener("input", function (e) {
      state.manuscript.text = e.target.value;
      state.manuscript.textUserEdited = true;
      state.manuscript.finalized = false;
      var charEl = $("final-char-count");
      if (charEl) charEl.textContent = String(state.manuscript.text.length) + "자";
      updatePiiBannerUI(state.manuscript.text);
      scheduleAutoSave();
      renderStage3ReadyCard();
    });

    $("finalize-manuscript-btn").addEventListener("click", finalizeManuscriptForStage3);
    $("stage3-handoff-btn").addEventListener("click", function () {
      openTheaterStudio(true, false);
    });

    // 3단계 모바일 우선 가족 공유 (예쁜 편지 그림 저장 · 카톡 바로 보내기 · 글자 복사)
    $("back-to-stage2-btn").addEventListener("click", function () {
      var msStudio = $("manuscript-studio");
      if (msStudio) msStudio.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("save-letter-card-btn").addEventListener("click", handleSaveLetterPostcard);
    $("share-kakao-direct-btn").addEventListener("click", handleShareKakaoDirect);

    $("kakao-share-textarea").addEventListener("input", function () {
      theaterRuntime.kakaoEdited = true;
    });

    $("copy-kakao-btn").addEventListener("click", function () {
      var ta = $("kakao-share-textarea");
      var text = ta ? ta.value.trim() : "";
      if (!text) {
        toast("복사할 인사말이 비어 있습니다.", "warn");
        return;
      }
      fallbackCopyKakaoGreeting(text);
    });

    // 3단계 목소리 파일 저장 · 낭독 파일 입히기 · 극장 컨트롤
    $("download-ref-wav-btn").addEventListener("click", handleDownloadReferenceWav);

    $("copy-manuscript-for-tts-btn").addEventListener("click", function () {
      var data = readStage3ReadyData();
      if (!data || !data.finalManuscript) {
        toast("복사할 확정 원고가 없습니다.", "warn");
        return;
      }
      copyTextToClipboard(data.finalManuscript).then(function () {
        toast("📋 낭독용 확정 원고 글자가 복사되었습니다!", "emerald");
      }).catch(function () {
        toast("복사에 실패했습니다. 2단계 편집창에서 직접 복사해 주세요.", "warn");
      });
    });

    var aiVoiceInput = $("ai-voice-file-input");
    $("upload-ai-voice-btn").addEventListener("click", function () {
      aiVoiceInput.click();
    });
    aiVoiceInput.addEventListener("change", function (ev) {
      var file = ev.target.files && ev.target.files[0];
      handleAiVoiceFileSelected(file);
    });

    $("clear-ai-voice-btn").addEventListener("click", function () {
      if (theaterRuntime.aiVoice && theaterRuntime.aiVoice.url) {
        try { URL.revokeObjectURL(theaterRuntime.aiVoice.url); } catch (e) {}
      }
      theaterRuntime.aiVoice = null;
      renderTheaterVoiceBridge();
      refreshTheaterTimelineAndPreview();
      toast("기본 상영 모드(첫 인사 실제 내 목소리 + 장면별 자동 낭독)로 전환했습니다.", "");
    });

    document.querySelectorAll(".aspect-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var aspect = btn.getAttribute("data-aspect") || "16:9";
        theaterRuntime.aspect = aspect;
        document.querySelectorAll(".aspect-btn").forEach(function (b) {
          var isMatch = b === btn;
          b.classList.toggle("active", isMatch);
          b.setAttribute("aria-pressed", isMatch ? "true" : "false");
        });
        var frame = $("theater-canvas-frame");
        if (frame) {
          frame.classList.toggle("ratio-16-9", aspect === "16:9");
          frame.classList.toggle("ratio-9-16", aspect === "9:16");
        }
        var player = ensureTheaterPlayer();
        if (player) player.setAspect(aspect);
        refreshTheaterTimelineAndPreview();
        toast("🖼️ 화면 비율을 " + (aspect === "9:16" ? "세로형 9:16 (스마트폰·카톡용)" : "가로형 16:9 (텔레비전·컴퓨터용)") + "으로 맞추었습니다.", "emerald");
      });
    });

    $("bgm-toggle-btn").addEventListener("click", function () {
      theaterRuntime.bgmEnabled = !theaterRuntime.bgmEnabled;
      var btn = $("bgm-toggle-btn");
      if (btn) {
        btn.textContent = theaterRuntime.bgmEnabled ? "🎹 피아노 배경음악 켜짐" : "🔇 피아노 배경음악 꺼짐";
        btn.setAttribute("aria-pressed", theaterRuntime.bgmEnabled ? "true" : "false");
      }
      var player = ensureTheaterPlayer();
      if (player) player.setBgmEnabled(theaterRuntime.bgmEnabled);
    });

    $("bgm-volume-slider").addEventListener("input", function (e) {
      var val = Math.max(0, Math.min(100, parseInt(e.target.value, 10) || 0));
      theaterRuntime.bgmVolume = val / 100;
      var lbl = $("bgm-volume-label");
      if (lbl) lbl.textContent = val + "%";
      var player = ensureTheaterPlayer();
      if (player) player.setBgmVolume(theaterRuntime.bgmVolume);
    });

    $("theater-play-btn").addEventListener("click", function () {
      startTheaterPlayback(false);
    });

    $("theater-stop-btn").addEventListener("click", function () {
      var player = ensureTheaterPlayer();
      if (player) {
        player.stop(function () {
          syncTheaterTransportButtons(false, false);
          var chLabel = $("theater-chapter-label");
          if (chLabel) chLabel.textContent = "⏹️ 상영을 멈추었습니다 · 다시 보시려면 재생 버튼을 눌러 주세요";
        });
      }
    });

    $("theater-export-btn").addEventListener("click", function () {
      startTheaterPlayback(true);
    });

    // 모달 및 서랍 닫기
    $("modal-close-btn").addEventListener("click", closeModal);
    $("app-modal").addEventListener("click", function (e) {
      if (e.target === $("app-modal")) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeModal();
        closeDrawer();
      }
    });
  }

  function init() {
    detectKakaoInAppBrowser();
    restoreState();
    applyFontZoom(state.fontZoomIdx, false);
    bindEvents();
    renderAll();

    var savedStage3 = readStage3ReadyData();
    if (savedStage3 && savedStage3.finalized && savedStage3.finalManuscript) {
      openTheaterStudio(false, true);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
