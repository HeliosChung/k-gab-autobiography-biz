/* ==========================================================================
   K-GAB 사진·이야기 산책 — 통합 핵심 로직 (1~3단계 + 입력 모드 분리 + HCD 8대 개선)
   Zero-Build ES5/Vanilla JS (file:// & HTTPS 100% 호환)
   - 말하기·글쓰기 2지선다 입력 모드 분리 및 장면 간 자동 유지
   - 말하기 모드: 대형 [질문 말로 답하기] 1버튼 + 음성 받아쓰기 + 백그라운드 목소리 동시 채집
   - 글쓰기 모드: [1단계] 내 목소리 15초만 담기(+기본 낭독 선택) + [2단계] 이야기 적기
   - 카운트다운 압박 없는 초록 안심 게이지(15초 달성 안심 문구·끊김 없는 연속 녹음)
   - 카카오톡 인앱 브라우저 감지 배너 · 0.5초 실시간 자동 저장 · 공용 태블릿 2단계 초기화
   - 민감정보(전화번호·상세 주소·주민등록번호) 노란색 사전 알림 · '저자님' 호칭 통일
   ========================================================================== */
(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     상수 및 표준 문구 정의
     ------------------------------------------------------------------------ */
  var FONT_ZOOM_STEPS = [100, 130, 165, 200, 230];
  var STORAGE_KEY = "kgab_photo_walk_state_v1";
  var STAGE3_READY_KEY = "kgab_photo_walk_stage3_ready_v1";
  var ZOOM_STORAGE_KEY = "kgab_photo_walk_zoom_v1";

  var MAX_IMAGE_BYTES = 20 * 1024 * 1024; // 20MB
  var MAX_IMAGE_WIDTH = 1920;             // 풀HD 가로 최대 1920px
  var MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50MB
  var MAX_VIDEO_SECONDS = 30;             // 30초 이내
  var TARGET_VOICE_SECONDS = 15;          // 내 목소리 15초 기준
  var MAX_VOICE_SECONDS = 180;            // 끊김 없는 자유 구술 안전 한도 3분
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
    return {
      fontZoomIdx: 0,
      voiceConsent: false,
      inputMode: "voice",       // "voice" (말로 편하게 답하기) | "text" (글자로 직접 쓰기)
      skipVoiceSample: false,   // 글쓰기 모드에서 기본 낭독 선택 여부
      activeIndex: 0,
      scenes: [
        createEmptyScene(1),
        createEmptyScene(2),
        createEmptyScene(3),
        createEmptyScene(4),
        createEmptyScene(5)
      ],
      manuscript: createEmptyManuscript(),
      voiceReference: null
    };
  }

  var state = createInitialState();

  /* 녹음 및 음성 받아쓰기 런타임 핸들 */
  var recRuntime = {
    isRecording: false,
    mode: "voice", // "voice" (구술+백그라운드 녹음) | "sampleOnly" (글쓰기 1단계 15초 목소리만 담기)
    sceneIndex: 0,
    startedAt: 0,
    elapsedSec: 0,
    timerId: null,
    mediaRecorder: null,
    mediaStream: null,
    audioChunks: [],
    recognition: null,
    baseStoryAtStart: "",
    finalTranscript: "",
    interimTranscript: "",
    milestoneNotified: false
  };

  /* 0.5초 실시간 자동 저장 타이머 */
  var autoSaveTimerId = null;

  /* ------------------------------------------------------------------------
     DOM 참조 헬퍼
     ------------------------------------------------------------------------ */
  function $(id) {
    return document.getElementById(id);
  }

  /* ------------------------------------------------------------------------
     저자님 친화 큰 글씨 모달 & 토스트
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
     카카오톡 인앱 브라우저 감지 배너
     ------------------------------------------------------------------------ */
  function detectKakaoInAppBrowser() {
    var ua = (navigator.userAgent || "").toUpperCase();
    var isKakao = ua.indexOf("KAKAOTALK") !== -1;
    var banner = $("kakao-inapp-banner");
    if (banner && isKakao) {
      banner.classList.remove("hidden");
    }
  }

  /* ------------------------------------------------------------------------
     5단계 연속 글씨 확대 (100% → 130% → 165% → 200% → 230%)
     ------------------------------------------------------------------------ */
  function applyFontZoom(idx, announce) {
    var clamped = Math.max(0, Math.min(FONT_ZOOM_STEPS.length - 1, Number(idx) || 0));
    state.fontZoomIdx = clamped;
    var pct = FONT_ZOOM_STEPS[clamped];
    var px = Math.round(((16 * pct) / 100) * 10) / 10;

    document.documentElement.style.fontSize = px + "px";
    document.documentElement.setAttribute("data-font-zoom", String(pct));
    document.documentElement.classList.toggle("large-text", clamped > 0);
    document.documentElement.classList.toggle("ultra-zoom", pct >= 200);

    var levelEl = $("font-zoom-level");
    var downBtn = $("font-zoom-down");
    var upBtn = $("font-zoom-up");
    var resetBtn = $("font-zoom-reset");
    if (levelEl) levelEl.textContent = pct + "%";
    if (downBtn) downBtn.disabled = clamped <= 0;
    if (upBtn) upBtn.disabled = clamped >= FONT_ZOOM_STEPS.length - 1;
    if (resetBtn) resetBtn.disabled = clamped === 0;

    try {
      window.localStorage.setItem(ZOOM_STORAGE_KEY, String(clamped));
    } catch (e) {}

    if (announce) {
      toast("🔎 글씨 크기를 " + pct + "% (" + (clamped + 1) + "/" + FONT_ZOOM_STEPS.length + "단계)로 맞추었습니다.", "emerald");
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
     공용 태블릿용 2단계 안전 초기화 ([🔄 새 저자님 시작(비우기)])
     ------------------------------------------------------------------------ */
  function handleNewAuthorTwoStepReset() {
    // 1단계 확인창
    openModal({
      title: "🔄 새 저자님 시작 확인 (1/2단계)",
      message: "현재 저자님의 사진과 이야기가 모두 지워집니다. 새 분이 시작하시겠습니까?",
      detail: "공용 태블릿이나 교육 현장에서 다음 저자님이 사용하실 때 이전 기록을 안전하게 지우는 기능입니다.",
      confirmText: "네, 다음 확인으로 이동",
      cancelText: "아니요, 유지하기",
      confirmClass: "btn btn-danger-ghost btn-action",
      onConfirm: function () {
        // 2단계 최종 확인창
        openModal({
          title: "⚠️ 최종 확인 — 모든 기록을 비울까요? (2/2단계)",
          message: "확인을 누르시면 지금까지 올린 사진·영상, 이야기, 녹음된 목소리, 완성 원고가 모두 깨끗이 지워집니다.",
          detail: "필요한 영상 자서전이나 목소리 파일은 먼저 저장해 두셨는지 한 번 더 확인해 주세요.",
          confirmText: "✓ 모두 비우고 새 저자님 시작",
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

    renderAll();
    updateSaveBadge("✓ 새 저자님 준비 완료");
    window.scrollTo({ top: 0, behavior: "smooth" });
    toast("🔄 모든 기록을 깨끗이 비웠습니다. 새 저자님, 반갑습니다!", "emerald");
  }

  /* ------------------------------------------------------------------------
     장면 완료 상태 판별 및 스탬프 바 렌더링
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

  function getSceneTierInfo(idx) {
    if (idx < 3) {
      return { key: "min", shortLabel: "최소 완주", fullLabel: "1~3장 · 최소 완주 구간" };
    }
    if (idx < 5) {
      return { key: "std", shortLabel: "표준 추천", fullLabel: "4~5장 · 표준 추천 구간" };
    }
    return { key: "ext", shortLabel: "추가 장면", fullLabel: "6장+ · 자유 확장 구간" };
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

  function renderStampBar() {
    var tabsHost = $("stamp-tabs");
    if (!tabsHost) return;
    tabsHost.innerHTML = "";

    var completedCount = 0;

    state.scenes.forEach(function (scene, idx) {
      var done = isSceneCompleted(scene);
      if (done) completedCount += 1;

      var tier = getSceneTierInfo(idx);
      var btn = document.createElement("button");
      btn.type = "button";
      btn.role = "tab";
      btn.className = "stamp-tab tier-" + tier.key + (idx === state.activeIndex ? " active" : "") + (done ? " completed" : "");
      btn.setAttribute("aria-selected", idx === state.activeIndex ? "true" : "false");

      var sealText = "○ 비어 있음";
      if (done) {
        sealText = "💮 스탬프 완료";
      } else if (hasMedia(scene)) {
        sealText = "🖼️ 사진·영상 담김";
      } else if (hasStory(scene)) {
        sealText = "🎙️ 이야기 담김";
      }

      btn.innerHTML =
        '<span class="stamp-tab-tier">' + tier.shortLabel + "</span>" +
        '<span class="stamp-tab-num">' + (idx + 1) + "번 장면</span>" +
        '<span class="stamp-tab-seal">' + sealText + "</span>";

      btn.addEventListener("click", function () {
        switchScene(idx);
      });

      tabsHost.appendChild(btn);
    });

    var addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "stamp-add-btn";
    addBtn.id = "add-scene-btn";
    addBtn.innerHTML = "<span>➕ 장면 더 추가하기</span><small style='font-weight:700;opacity:0.85;'>(" + (state.scenes.length + 1) + "번 만들기)</small>";
    addBtn.addEventListener("click", addNewScene);
    tabsHost.appendChild(addBtn);

    var summaryEl = $("walk-progress-summary");
    var fillEl = $("milestone-progress-fill");
    var minLabel = $("milestone-min-label");
    var stdLabel = $("milestone-std-label");

    if (summaryEl) {
      if (completedCount === 0) {
        summaryEl.textContent = "현재 완성 0 / " + state.scenes.length + "장 · 1장만 담아도 산책이 시작되고, 3장이면 미니 영상 자서전 완주입니다!";
      } else if (completedCount < 3) {
        summaryEl.textContent = "💮 " + completedCount + "장 완성! 최소 완주(3장)까지 " + (3 - completedCount) + "장 남았습니다.";
      } else if (completedCount < 5) {
        summaryEl.textContent = "🎉 " + completedCount + "장 완성! 최소 완주(3장) 달성! 표준 추천(5장)까지 " + (5 - completedCount) + "장 남았습니다.";
      } else {
        summaryEl.textContent = "🏆 " + completedCount + " / " + state.scenes.length + "장 완성! 저자님만의 훌륭한 영상 자서전 산책이 완성되고 있습니다.";
      }
    }

    var denom = Math.max(5, state.scenes.length);
    var pct = Math.min(100, Math.round((completedCount / denom) * 100));
    if (fillEl) fillEl.style.width = pct + "%";
    if (minLabel) minLabel.classList.toggle("achieved", completedCount >= 3);
    if (stdLabel) stdLabel.classList.toggle("achieved", completedCount >= 5);

    var completeBanner = $("walk-complete-banner");
    if (completeBanner) {
      completeBanner.classList.toggle("hidden", completedCount < MIN_SCENES_FOR_WEAVE);
    }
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
          "축하합니다, 저자님! 미디어와 이야기가 담긴 <strong>" + completedCount + "개 장면</strong>이 모두 모였습니다. 아래 버튼을 누르면 <strong>지능형 필사 비서</strong>가 한 편의 생애사 원고로 엮어 드립니다.";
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
          "현재 <strong>" + completedCount + "장</strong> 완성되었습니다. 사진·영상과 이야기가 담긴 장면이 <strong>3개 이상</strong> 모이면 <strong>지능형 필사 비서</strong> 원고 엮기 버튼이 열립니다.";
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
    toast("➕ " + (newIdx + 1) + "번 장면이 추가되었습니다. 원하시는 만큼 계속 늘릴 수 있습니다.", "emerald");
  }

  function removeCurrentExtraScene() {
    var idx = state.activeIndex;
    if (idx < 5) return;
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

  function switchScene(targetIndex) {
    if (targetIndex < 0 || targetIndex >= state.scenes.length) return;
    if (targetIndex === state.activeIndex) return;

    if (recRuntime.isRecording) {
      stopVoiceCapture(true);
      toast("장면을 옮겨서 진행 중이던 녹음을 안전하게 마무리했습니다.", "");
    }

    state.activeIndex = targetIndex;
    persistState(false);
    renderAll();
  }

  /* ------------------------------------------------------------------------
     입력 방식 전환 ([🎙️ 말로 편하게 답하기] ↔ [✍️ 글자로 직접 쓰기])
     - 선택한 방식은 2·3·4번 등 다음 장면 이동 시에도 그대로 유지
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
          ? "🎙️ '말로 편하게 답하기' 방식으로 전환했습니다. 다음 장면에서도 그대로 유지됩니다."
          : "✍️ '글자로 직접 쓰기' 방식으로 전환했습니다. 다음 장면에서도 그대로 유지됩니다.",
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

    var tier = getSceneTierInfo(idx);
    var tierEl = $("active-scene-tier");
    var titleEl = $("active-scene-title");
    var stampPill = $("active-scene-stamp-pill");
    var removeBtn = $("remove-extra-scene-btn");

    if (tierEl) {
      tierEl.textContent = tier.fullLabel;
      tierEl.className = "scene-tier-badge tier-" + tier.key;
    }
    if (titleEl) {
      titleEl.textContent = (idx + 1) + "번째 장면 산책";
    }
    if (stampPill) {
      var done = isSceneCompleted(scene);
      stampPill.textContent = done ? "💮 스탬프 완료!" : (hasMedia(scene) || hasStory(scene) ? "⏳ 하나만 더 담으면 스탬프 완료" : "스탬프 대기 중");
      stampPill.classList.toggle("is-done", done);
    }
    if (removeBtn) {
      removeBtn.classList.toggle("hidden", idx < 5);
    }

    renderMediaSection(scene);
    renderPromptSection(scene);
    renderVoiceSection(scene);

    var nextBtn = $("next-scene-btn");
    if (nextBtn) {
      if (idx < state.scenes.length - 1) {
        nextBtn.textContent = (idx + 2) + "번째 장면으로 이동 →";
      } else {
        nextBtn.textContent = "➕ " + (idx + 2) + "번째 장면 추가하고 계속하기";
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
      imgEl.alt = (state.activeIndex + 1) + "번째 장면 사진 미리보기";
      imgEl.classList.remove("hidden");

      var imgPill = document.createElement("span");
      imgPill.className = "meta-pill meta-pill-emerald";
      imgPill.textContent = "📷 사진 정리 완료";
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
      vidPill.textContent = "🎬 짧은 영상 (" + (scene.media.duration || "30초 이내") + ")";
      metaEl.appendChild(vidPill);

      var mutePill = document.createElement("span");
      mutePill.className = "meta-pill meta-pill-mute";
      mutePill.textContent = "🔇 기본 음소거 적용 (내 목소리 낭독 보호)";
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

    // 대형 2지선다 탭 상태 동기화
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

    // 조건부 영역 전환 (말하기 모드에서는 별도 15초 상자 완전 숨김, 글쓰기 모드에서는 구술 마이크 완전 숨김)
    var voicePanel = $("voice-mode-panel");
    var textVoicePanel = $("text-mode-voice-panel");
    if (voicePanel) voicePanel.classList.toggle("hidden", !isVoiceMode);
    if (textVoicePanel) textVoicePanel.classList.toggle("hidden", isVoiceMode);

    // 글쓰기 모드: 기본 낭독 선택 배너 동기화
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

    // 이야기 입력창 라벨·안내문 동기화
    var editorLabel = $("story-editor-label");
    var textarea = $("story-textarea");
    if (editorLabel) {
      editorLabel.textContent = isVoiceMode
        ? "✍️ 음성 받아쓰기로 담긴 저자님의 이야기 (터치하면 키보드로 바로 고칠 수 있어요)"
        : "✍️ [2단계] 사진 속 이야기 적기";
    }
    if (textarea) {
      textarea.placeholder = isVoiceMode
        ? "위의 빨간 마이크 버튼을 눌러 말씀하시면 이곳에 자동으로 받아 적힙니다. 글자 영역을 터치하면 키보드로 바로 고칠 수도 있어요."
        : "사진이나 영상을 보며 떠오르는 이야기를 저자님만의 정겨운 말투로 천천히 적어 주세요. 사투리도 그대로 살려 드립니다.";
      if (textarea.value !== (scene.story || "")) {
        textarea.value = scene.story || "";
      }
    }
    updateCharCount(scene.story || "");

    // 동의 체크박스 동기화
    var consentChk = $("voice-consent-checkbox");
    var consentBox = $("voice-consent-box");
    if (consentChk) consentChk.checked = state.voiceConsent;
    if (consentBox) {
      consentBox.classList.toggle("is-checked", state.voiceConsent);
      if (state.voiceConsent) consentBox.classList.remove("needs-attention");
    }

    // 보관된 내 목소리 미리듣기 카드 동기화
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
        audioBadge.textContent = "✓ 영상 낭독용 내 목소리 충분히 담김";
        audioNote.textContent = scene.audio.isDemo
          ? "강사 시연용 예시 목소리가 준비되었습니다. 재생 버튼을 눌러 확인해 보세요."
          : "저자님의 목소리가 충분히 담겼습니다! 재생 버튼을 눌러 따뜻하게 들어 보세요.";
      } else {
        audioBadge.textContent = "✓ 내 목소리 보관됨";
        audioNote.textContent = "목소리가 잘 보관되었습니다. 다음 장면에서도 편하게 말씀해 주시면 영상 낭독이 더욱 또렷해집니다.";
      }
      audioTitle.textContent = (state.activeIndex + 1) + "번째 장면 " + (scene.audio.isDemo ? "시연용 예시 목소리" : "저자님 내 목소리");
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
            metaText: formatFriendlySize(approxCompressedBytes) + " · 선명한 화면 크기 자동 정리",
            isObjectUrl: false
          };
          scene.savedAt = formatTimeNow();

          setMediaLoading(false);
          persistState(true);
          renderAll();
          toast("📷 사진이 가볍고 선명하게 담겼습니다!", "emerald");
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
      toast("🎬 " + roundedSec + "초 짧은 영상이 기본 음소거로 안전하게 담겼습니다!", "emerald");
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
     ③ 말하기 모드(구술+백그라운드 목소리) & 글쓰기 모드(15초 목소리만 담기)
     - 카운트다운 초시계 압박 제거 → 초록 안심 게이지 + 15초 달성 안심 문구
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
      if (iconEl) iconEl.textContent = recVoiceMode ? "⏹️" : "🎙️";
      if (mainEl) {
        mainEl.textContent = recVoiceMode ? "⏹️ 말씀 마치고 저장하기" : "🎙️ 질문 말로 답하기";
      }
      if (subEl) {
        subEl.textContent = recVoiceMode
          ? "지금 편하게 말씀하세요 · 말씀을 다 하신 뒤 버튼을 누르면 저장됩니다"
          : "누르고 편하게 말씀하세요 · 음성 받아쓰기와 영상용 내 목소리가 함께 담깁니다";
      }
    }
    if (meterEl) meterEl.classList.toggle("hidden", !recVoiceMode);

    if (textMicBtn) {
      textMicBtn.classList.toggle("btn-voice-recording-active", recSampleMode);
      textMicBtn.setAttribute("aria-pressed", recSampleMode ? "true" : "false");
      textMicBtn.textContent = recSampleMode ? "⏹️ 목소리 담기 마치고 저장하기" : "🎙️ 내 목소리 15초만 담기";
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
          ? "저자님의 목소리가 아주 잘 담기고 있습니다"
          : "저자님의 이야기를 편안히 듣고 있습니다";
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
      confirmText: "✓ 동의하고 바로 시작하기",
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
    if (recRuntime.isRecording) {
      stopVoiceCapture(false);
      return;
    }
    ensureVoiceConsentThen(function () {
      startVoiceCapture("voice");
    });
  }

  function handleTextModeSampleMicClick() {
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
    recRuntime.baseStoryAtStart = (currentScene.story || "").trim();
    recRuntime.finalTranscript = "";
    recRuntime.interimTranscript = "";
    recRuntime.audioChunks = [];
    recRuntime.elapsedSec = 0;
    recRuntime.milestoneNotified = false;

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

  function beginActiveRecordingSession(stream, SpeechRecognitionCtor) {
    recRuntime.isRecording = true;
    recRuntime.startedAt = Date.now();
    syncMicButtonUI();
    updateCalmGaugeUI();

    var interimEl = $("rec-interim-text");
    if (interimEl) interimEl.textContent = "🎤 천천히 생각나는 대로 말씀해 주세요...";

    // 1) 백그라운드 MediaRecorder (영상 자서전 낭독용 기준 목소리 조용히 자동 채집)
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
              toast("🎙️ 저자님의 목소리와 이야기가 안전하게 저장되었습니다!", "emerald");
            }
          }
          recRuntime.audioChunks = [];
        };

        recorder.start(500);
      } catch (err) {
        recRuntime.mediaRecorder = null;
      }
    }

    // 2) 말하기 모드일 때 음성 받아쓰기 동시 실행
    if (recRuntime.mode === "voice" && SpeechRecognitionCtor) {
      try {
        var recognition = new SpeechRecognitionCtor();
        recognition.lang = "ko-KR";
        recognition.continuous = true;
        recognition.interimResults = true;
        recRuntime.recognition = recognition;

        recognition.onresult = function (event) {
          var interim = "";
          for (var i = event.resultIndex; i < event.results.length; i++) {
            var text = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              recRuntime.finalTranscript += (recRuntime.finalTranscript ? " " : "") + text.trim();
            } else {
              interim += text;
            }
          }
          recRuntime.interimTranscript = interim.trim();

          var combined = [recRuntime.baseStoryAtStart, recRuntime.finalTranscript, recRuntime.interimTranscript]
            .filter(Boolean)
            .join(" ")
            .replace(/\s{2,}/g, " ")
            .trim();

          var sc = state.scenes[recRuntime.sceneIndex];
          if (sc) {
            sc.story = combined;
            if (recRuntime.sceneIndex === state.activeIndex) {
              var ta = $("story-textarea");
              if (ta) ta.value = combined;
              updateCharCount(combined);
            }
            scheduleAutoSave();
          }

          var interimNode = $("rec-interim-text");
          if (interimNode) {
            interimNode.textContent = recRuntime.interimTranscript
              ? "✍️ 받아 적는 중: \"" + recRuntime.interimTranscript + "\""
              : "✍️ 지능형 필사 비서가 저자님의 이야기를 잘 받아 적고 있습니다...";
          }
        };

        recognition.onerror = function (event) {
          var interimNode = $("rec-interim-text");
          if (interimNode && event && event.error !== "aborted") {
            interimNode.textContent = "🎙️ 목소리 보관은 계속 진행 중입니다. 편하게 이어서 말씀해 주세요.";
          }
        };

        recognition.onend = function () {
          if (recRuntime.isRecording && recRuntime.recognition === recognition) {
            try { recognition.start(); } catch (e) {}
          }
        };

        recognition.start();
      } catch (e) {
        recRuntime.recognition = null;
      }
    } else if (recRuntime.mode === "voice" && interimEl) {
      interimEl.textContent = "🎙️ 목소리를 잘 담고 있어요! 이 브라우저는 자동 받아쓰기를 지원하지 않아 아래 글상자에 직접 보태어 적으실 수 있습니다.";
    }

    // 3) 부드러운 초록 안심 게이지 진행 (15초 도달 시 안심 문구 점등, 끊김 없이 계속 녹음)
    recRuntime.timerId = setInterval(function () {
      recRuntime.elapsedSec = (Date.now() - recRuntime.startedAt) / 1000;
      updateCalmGaugeUI();

      if (recRuntime.elapsedSec >= TARGET_VOICE_SECONDS && !recRuntime.milestoneNotified) {
        recRuntime.milestoneNotified = true;
        toast("🌿 목소리가 충분히 담겼어요! 하실 말씀이 더 있으면 편하게 이어가세요.", "emerald");
      }

      if (recRuntime.elapsedSec >= MAX_VOICE_SECONDS) {
        stopVoiceCapture(false);
        toast("✓ 3분 분량의 이야기가 길게 잘 담겨 자동으로 저장했습니다.", "emerald");
      }
    }, 300);
  }

  function stopVoiceCapture(silent) {
    if (!recRuntime.isRecording) return;
    recRuntime.isRecording = false;

    if (recRuntime.timerId) {
      clearInterval(recRuntime.timerId);
      recRuntime.timerId = null;
    }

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
    if (sc) {
      sc.savedAt = formatTimeNow();
      persistState(true);
    }

    syncMicButtonUI();
    renderStampBar();
    renderActiveScene();

    if (!silent && !hadActiveRecorder) {
      toast("✓ 말씀하신 이야기가 안전하게 저장되었습니다.", "emerald");
    }
  }

  /* ------------------------------------------------------------------------
     강사 시연용 15초 합성 소리 파일 + 예시 이야기 채우기 (하단 강사 도구 전용)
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
      detail.textContent = res.summary + " — 영상 자서전을 가족이나 지인께 공유하시기 전에 꼭 필요한 정보가 아니라면 지우거나 부드럽게 고쳐 주시면 더욱 안전합니다.";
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
      message: "저자님의 원고에 개인정보로 보이는 내용이 들어 있습니다. 영상에 그대로 들어가도 괜찮은지 한 번 확인해 주세요.",
      detail: check.summary + " — 원고 편집창에서 해당 부분을 가볍게 지우거나 '우리 집', '동네'처럼 바꾸시면 더욱 안전합니다.",
      isPiiWarning: true,
      cancelText: "✍️ 원고로 돌아가 수정하기",
      confirmText: "괜찮습니다, 그대로 영상 만들기",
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
     2단계: 지능형 필사 비서 원고 엮기 & 빨간 펜 3단어 수술 & 3단계 연결 준비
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
        (ms.surgeryApplied ? " · 🖊️ 빨간 펜 3단어 수술 적용 완료" : " · 🖊️ 빨간 펜 3단어 수술 권장");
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
        ? "✓ 최종 확정 저장됨 (" + ms.finalizedAt + ")"
        : "✓ 방금 자동 저장됨";
    }

    renderStage3ReadyCard();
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
        ? "✓ 빨간 펜 수술 결과 적용 완료"
        : "✓ 빨간 펜 수술 결과 원클릭 적용하기";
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
    toast("✓ 빨간 펜 수술 결과가 본문 편집창에 적용되었습니다!", "emerald");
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
        "✓ 확정 완료 · 「" + (ms.title || "저자님의 사진·이야기 자서전") + "」 (" + ms.text.length + "자" +
        (ms.surgeryApplied ? " · 빨간 펜 수술 완료" : "") + ")";
    } else if (ms && ms.text) {
      msInfo.textContent = "편집 중 (" + ms.text.length + "자) · 위 [💾 최종 확정 원고 저장] 버튼을 눌러 주세요.";
    } else {
      msInfo.textContent = "아직 최종 확정 전입니다.";
    }

    if (voiceCheck) voiceCheck.classList.toggle("is-ok", voiceReady);
    if (hasVoice) {
      voiceInfo.textContent =
        "✓ " + (voiceRef.sceneNumber || 1) + "번 장면 기준 목소리 보관됨" +
        (voiceRef.isDemo ? " (시연용 예시 목소리)" : " (저자님 실제 목소리)") +
        " · 안전 보관함 동기화 완료";
      if (voicePlayer && voiceRef.dataUrl) {
        if (voicePlayer.src !== voiceRef.dataUrl) {
          voicePlayer.src = voiceRef.dataUrl;
        }
        voicePlayer.classList.remove("hidden");
      } else if (voicePlayer) {
        voicePlayer.classList.add("hidden");
      }
    } else if (state.skipVoiceSample) {
      voiceInfo.textContent = "✓ 목소리 녹음 없이 기본 낭독으로 진행하도록 설정되었습니다.";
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
     3단계: 내 목소리 파일 저장 · 영상 자서전 극장 · 가족 카톡 공유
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
      "함께 보내는 영상을 편할 때 천천히 보면서, 우리가 함께 걸어온 따뜻한 날들을 떠올려 주면 좋겠구나. 늘 건강하고 고맙다!"
    );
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
          "✓ " + (refVoice.sceneNumber || 1) + "번 장면에서 담아 둔 저자님의 기준 목소리가 준비되었습니다." +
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
          "✓ " + theaterRuntime.aiVoice.name + " (" + formatMMSS(theaterRuntime.aiVoice.durationSec) + ")";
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
        toast("🎬 3단계 내 목소리 영상 자서전 극장이 열렸습니다! 바로 상영하거나 파일로 저장해 보세요.", "emerald");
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
      toast("✓ 내 목소리 파일 저장이 시작되었습니다!", "emerald");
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
            descEl.textContent = "내 기기 내려받기 폴더에 저장되었습니다. 아래 [💌 가족 카톡 공유 문구 복사]를 눌러 자녀·손주에게 전해 보세요!";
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

  function configureCrossAppLinks() {
    var isLocal = window.location.protocol === "file:" || /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname);
    var targetHref = isLocal ? "../03_플랫폼_MVP/index.html" : "https://k-gab-autobiography-biz.netlify.app";
    var headerLink = $("return-mvp-link");
    var footerLink = $("footer-mvp-link");
    if (headerLink) headerLink.setAttribute("href", targetHref);
    if (footerLink) footerLink.setAttribute("href", targetHref);
  }

  /* ------------------------------------------------------------------------
     이벤트 바인딩 및 앱 초기화
     ------------------------------------------------------------------------ */
  function bindEvents() {
    // 카톡 인앱 브라우저 안내 닫기
    var kakaoClose = $("kakao-inapp-close-btn");
    if (kakaoClose) {
      kakaoClose.addEventListener("click", function () {
        var b = $("kakao-inapp-banner");
        if (b) b.classList.add("hidden");
      });
    }

    // 글씨 크기 5단계 연속 조절
    $("font-zoom-up").addEventListener("click", function () {
      if (state.fontZoomIdx < FONT_ZOOM_STEPS.length - 1) {
        applyFontZoom(state.fontZoomIdx + 1, true);
      }
    });
    $("font-zoom-down").addEventListener("click", function () {
      if (state.fontZoomIdx > 0) {
        applyFontZoom(state.fontZoomIdx - 1, true);
      }
    });
    $("font-zoom-reset").addEventListener("click", function () {
      applyFontZoom(0, true);
    });

    // 공용 태블릿 2단계 안전 초기화
    $("new-author-reset-btn").addEventListener("click", handleNewAuthorTwoStepReset);

    // 추가 장면 삭제
    $("remove-extra-scene-btn").addEventListener("click", removeCurrentExtraScene);

    // ① 사진·영상 업로드
    var fileInput = $("media-file-input");
    $("pick-media-btn").addEventListener("click", function () {
      fileInput.click();
    });
    $("change-media-btn").addEventListener("click", function () {
      fileInput.click();
    });
    fileInput.addEventListener("change", function (ev) {
      var file = ev.target.files && ev.target.files[0];
      handleMediaFileSelected(file);
    });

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
    var dropZone = $("media-upload-zone");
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

    // ② 3가지 오감 마중물 질문 버튼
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

    // 말하기 모드 대형 빨간 마이크 버튼
    $("big-mic-btn").addEventListener("click", handleVoiceModeMicClick);

    // 글쓰기 모드 [1단계] 내 목소리 15초만 담기 & 기본 낭독 선택
    $("text-mode-mic-btn").addEventListener("click", handleTextModeSampleMicClick);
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

    // 구술·글쓰기 텍스트 0.5초 실시간 자동 저장
    var storyTextarea = $("story-textarea");
    storyTextarea.addEventListener("input", function () {
      var sc = state.scenes[state.activeIndex];
      sc.story = storyTextarea.value;
      sc.savedAt = formatTimeNow();
      updateCharCount(sc.story);
      scheduleAutoSave();
      renderStampBar();
      var stampPill = $("active-scene-stamp-pill");
      if (stampPill) {
        var done = isSceneCompleted(sc);
        stampPill.textContent = done ? "💮 스탬프 완료!" : (hasMedia(sc) || hasStory(sc) ? "⏳ 하나만 더 담으면 스탬프 완료" : "스탬프 대기 중");
        stampPill.classList.toggle("is-done", done);
      }
    });

    // 이 장면 저장하기 버튼
    $("save-scene-btn").addEventListener("click", function () {
      var sc = state.scenes[state.activeIndex];
      sc.story = storyTextarea.value;
      sc.savedAt = formatTimeNow();
      persistState(true);
      renderAll();
      if (isSceneCompleted(sc)) {
        toast("💮 " + (state.activeIndex + 1) + "번째 장면이 저장되고 산책 스탬프가 켜졌습니다!", "emerald");
      } else {
        toast("💾 " + (state.activeIndex + 1) + "번째 장면이 안전하게 저장되었습니다.", "emerald");
      }
    });

    // 다음 장면으로 이동
    $("next-scene-btn").addEventListener("click", function () {
      if (state.activeIndex < state.scenes.length - 1) {
        switchScene(state.activeIndex + 1);
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        addNewScene();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });

    // 2단계 관문 & 지능형 필사 비서 · 빨간 펜 3단어 수술 이벤트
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

    // 3단계 내 목소리 파일 저장 & 영상 자서전 극장 이벤트
    $("back-to-stage2-btn").addEventListener("click", function () {
      var msStudio = $("manuscript-studio");
      if (msStudio) msStudio.scrollIntoView({ behavior: "smooth", block: "start" });
    });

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
      copyTextToClipboard(text).then(function () {
        var badge = $("kakao-copied-badge");
        if (badge) badge.classList.remove("hidden");
        toast("💌 가족 카톡 공유 문구가 복사되었습니다! 카카오톡에 바로 붙여넣기 하세요.", "emerald");
      }).catch(function () {
        toast("복사에 실패했습니다. 글상자 내용을 직접 선택해 복사해 주세요.", "warn");
      });
    });

    // 모달 닫기
    $("modal-close-btn").addEventListener("click", closeModal);
    $("app-modal").addEventListener("click", function (e) {
      if (e.target === $("app-modal")) closeModal();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });
  }

  function init() {
    detectKakaoInAppBrowser();
    configureCrossAppLinks();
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
