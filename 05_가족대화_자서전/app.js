/* ==========================================================
   K-GAB 가족대화 자서전 — 모바일 HCD 완전체 v2 (HCC · HCD · HCAI 합의판)
   - 첫 화면 역할 2원화 (자녀 질문 보내기 / 부모 이야기 들려주기)
   - 초대 링크 접속 시 분기 생략 · 대화방 직행 · 어르신 전용 단순 UI 잠금
   - 이름 바인딩 버그 원천 차단 (프리셋은 말투 전용 · 세션 완전 격리)
   - 자녀 10초 안부 육성(Netlify Blobs 선택) + 무서버 링크 자동 폴백
   - Append-Only 음성 받아쓰기(committedText/interimText) & 침묵 onend 복구
   - 공식 서지 주체 표기(저자 · 인터뷰어) & 편지 그림 PNG 바로 공유
   Vanilla ES5 전용
   ========================================================== */
(function (global, doc) {
  'use strict';

  var STORAGE_KEY = 'kgab_family_talk_v1';
  var FONT_LEVELS = ['normal', 'large', 'xlarge'];
  var FONT_LABELS = {
    normal: '보통',
    large: '크게',
    xlarge: '아주 크게'
  };

  var DATA = global.KGAB_FAMILY_DATA;
  var INVITE = global.KGAB_FAMILY_INVITE;
  var SCRIBE = global.KGAB_FAMILY_SCRIBE;

  var state = createDefaultState();
  var saveTimer = null;
  var toastTimer = null;
  var lastRedPenResult = null;
  var lastPiiMsgId = null;

  /* 어르신 음성 받아쓰기(1회 터치 토글 · 누적 이어붙이기 Append-Only 버퍼) 런타임 */
  var recognition = null;
  var isRecordingDesired = false;
  var committedText = '';
  var interimText = '';
  var lastProcessedFinalIndex = -1;
  var voiceConfidenceSum = 0;
  var voiceConfidenceCount = 0;
  var voiceSilenceTimer = null;
  var voiceRestartTimer = null;

  /* 모드 2(소중한 분께 질문 보내기) 30초 기준 목소리 1회 녹음 & 목소리 전달 카드 (기본값: 선택 카드 C 'ai_tts') */
  var creatorRole = 'child';
  var creatorVoiceMode = 'ai_tts'; /* 'local_idb' | 'cloud_supabase' | 'ai_tts' */
  var creatorQuestions = ['', '', ''];
  var creatorRefVoiceDataUrl = '';
  var creatorRefVoiceSec = 0;
  var isCreatorRecordingRef = false;
  var creatorDropdownInitializedRole = '';
  var creatorAvatarDataUrl = '';
  var creatorMediaRecorder = null;
  var creatorMediaStream = null;
  var creatorAudioChunks = [];
  var creatorRecSeconds = 0;
  var creatorRecInterval = null;
  var isCreatorPreviewMode = false;
  var adminTapCount = 0;
  var adminTapTimer = null;

  /* 대화방 육성 오디오 런타임 캐시 (30초 기준 목소리 + 하위 호환 질문별 음성) */
  var sessionQuestionAudios = [];
  var greetingAudioPlayer = null;
  var questionAudioPlayer = null;

  /* 대형 TV 스피커 하울링(메아리 받아쓰기) 자동 차단(Echo Guard) 상태 */
  var isSystemAudioPlaying = false;
  var micPausedForEchoGuard = false;
  var echoGuardResumeTimer = null;
  var ttsSafetyTimer = null;

  /* Screen Wake Lock 핸들 */
  var wakeLockSentinel = null;

  function createDefaultState() {
    return {
      version: 3,
      view: 'gate', /* 'gate' | 'creator' | 'start' | 'chat' | 'manuscript' */
      fontLevel: 'normal',
      tvMode: false,
      inputMode: 'voice',
      ttsAutoRead: true,
      isRecipientLocked: false,
      partnerName: '',
      authorHonorific: '',
      authorName: '',
      authorBookName: '',
      role: 'chronicler',
      avatarDataUrl: '',
      partnerAvatar: '',
      currentWeek: 1,
      activeSessionKey: '',
      inviteArrivalMessage: '',
      sessions: {}
    };
  }

  function saveStateImmediately() {
    if (saveTimer) {
      global.clearTimeout(saveTimer);
      saveTimer = null;
    }
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      updateAutosaveLabel('✓ 방금 자동 저장됨');
    } catch (e) {
      updateAutosaveLabel('저장 공간 확인 필요');
    }
  }

  function encodeKeyPart(str) {
    return String(str || '').replace(/\s+/g, '').replace(/[^가-힣a-zA-Z0-9_-]/g, '').slice(0, 24) || 'default';
  }

  function makeDirectSessionKey(partnerName, authorName, weekNum) {
    return 'direct_' + encodeKeyPart(partnerName) + '_' + encodeKeyPart(authorName) + '_w' + (parseInt(weekNum, 10) || 1);
  }

  function ensureSession(sessionKey, initMeta) {
    var key = sessionKey || makeDirectSessionKey(state.partnerName, state.authorName, state.currentWeek);
    if (!state.sessions[key]) {
      var m = initMeta || {};
      var effRole = m.role || state.role || 'child';
      var roleMeta = DATA.getRoleMeta(effRole);
      var resolvedHonorific = DATA.formatHonorificCall(
        m.authorHonorific || state.authorHonorific || m.authorName || state.authorName || roleMeta.defaultAuthor,
        effRole
      );
      var resolvedBookName = m.authorBookName || m.authorName || state.authorBookName || state.authorName || resolvedHonorific;
      state.sessions[key] = {
        key: key,
        week: parseInt(m.week || state.currentWeek, 10) || 1,
        partnerName: m.partnerName || state.partnerName || roleMeta.defaultPartner,
        authorHonorific: resolvedHonorific,
        authorName: resolvedBookName,
        authorBookName: resolvedBookName,
        role: effRole,
        avatarDataUrl: typeof m.avatarDataUrl === 'string' ? m.avatarDataUrl : (typeof m.partnerAvatar === 'string' ? m.partnerAvatar : (state.avatarDataUrl || state.partnerAvatar || '')),
        partnerAvatar: typeof m.avatarDataUrl === 'string' ? m.avatarDataUrl : (typeof m.partnerAvatar === 'string' ? m.partnerAvatar : (state.avatarDataUrl || state.partnerAvatar || '')),
        voiceGreetingDataUrl: m.voiceGreetingDataUrl || '',
        localVoicePackId: m.localVoicePackId || '',
        cloudAudioId: m.cloudAudioId || '',
        supabasePublicBase: m.supabasePublicBase || '',
        setIndex: 0,
        stageIndex: 0,
        customQuestions: Array.isArray(m.customQuestions) ? m.customQuestions.slice(0, 5) : [],
        customIndex: 0,
        customCompleted: false,
        messages: [],
        manuscript: {
          title: '',
          text: '',
          suggestions: [],
          userEditedTitle: false,
          userEditedText: false
        }
      };
    }
    if (!state.sessions[key].manuscript) {
      state.sessions[key].manuscript = {
        title: '',
        text: '',
        suggestions: [],
        userEditedTitle: false,
        userEditedText: false
      };
    }
    state.activeSessionKey = key;
    return state.sessions[key];
  }

  function getActiveSession() {
    if (state.activeSessionKey && state.sessions[state.activeSessionKey]) {
      return state.sessions[state.activeSessionKey];
    }
    var fallbackKey = makeDirectSessionKey(state.partnerName, state.authorName, state.currentWeek);
    return ensureSession(fallbackKey);
  }

  function $(id) {
    return doc.getElementById(id);
  }

  function nowTimeLabel() {
    var d = new Date();
    var h = d.getHours();
    var m = d.getMinutes();
    var ampm = h < 12 ? '오전' : '오후';
    var h12 = h % 12;
    if (h12 === 0) {
      h12 = 12;
    }
    return ampm + ' ' + h12 + ':' + (m < 10 ? '0' + m : m);
  }

  function formatTodayKorean() {
    var d = new Date();
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }

  function showToast(msg) {
    var el = $('toastBanner');
    if (!el) {
      return;
    }
    el.textContent = msg;
    el.classList.remove('hidden');
    if (toastTimer) {
      global.clearTimeout(toastTimer);
    }
    toastTimer = global.setTimeout(function () {
      el.classList.add('hidden');
    }, 3000);
  }

  function updateAutosaveLabel(text) {
    var el1 = $('autosaveStatus');
    var el2 = $('chatAutosaveInline');
    if (el1) {
      el1.textContent = text;
    }
    if (el2) {
      el2.textContent = text;
    }
  }

  /* ==========================================================
     0.5초 단위 localStorage(kgab_family_talk_v1) 자동 저장
     ========================================================== */
  function scheduleSave() {
    updateAutosaveLabel('저장 중…');
    if (saveTimer) {
      global.clearTimeout(saveTimer);
    }
    saveTimer = global.setTimeout(function () {
      try {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        updateAutosaveLabel('✓ 방금 자동 저장됨');
      } catch (e) {
        updateAutosaveLabel('저장 공간 확인 필요');
      }
    }, 500);
  }

  function loadSavedState() {
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return;
      }
      state.fontLevel = (parsed.fontLevel && FONT_LABELS[parsed.fontLevel]) ? parsed.fontLevel : 'normal';
      state.tvMode = !!parsed.tvMode;
      state.inputMode = parsed.inputMode === 'keyboard' ? 'keyboard' : 'voice';
      state.ttsAutoRead = typeof parsed.ttsAutoRead === 'boolean' ? parsed.ttsAutoRead : true;
      state.isRecipientLocked = !!parsed.isRecipientLocked;
      state.partnerName = parsed.partnerName || '';
      state.authorHonorific = parsed.authorHonorific || '';
      state.authorName = parsed.authorName || '';
      state.authorBookName = parsed.authorBookName || parsed.authorName || '';
      state.role = parsed.role || 'chronicler';
      state.avatarDataUrl = parsed.avatarDataUrl || parsed.partnerAvatar || '';
      state.partnerAvatar = state.avatarDataUrl;
      creatorAvatarDataUrl = state.avatarDataUrl;
      state.currentWeek = parseInt(parsed.currentWeek, 10) || 1;
      state.activeSessionKey = parsed.activeSessionKey || '';
      state.inviteArrivalMessage = parsed.inviteArrivalMessage || '';
      state.view = parsed.view || 'gate';
      if (parsed.sessions && typeof parsed.sessions === 'object') {
        state.sessions = parsed.sessions;
      } else {
        /* 구버전(v1) 캐시로 인한 유령 이름 오염 방지: v2 세션으로 깨끗하게 시작 */
        state.sessions = {};
        state.activeSessionKey = '';
        state.view = 'gate';
      }
    } catch (e) {
      state = createDefaultState();
    }
  }

  /* ==========================================================
     Screen Wake Lock API (구술 중 스마트폰 화면 꺼짐 방지)
     ========================================================== */
  function acquireWakeLock() {
    if (!global.navigator || !global.navigator.wakeLock || !global.navigator.wakeLock.request) {
      return;
    }
    if (wakeLockSentinel) {
      return;
    }
    try {
      global.navigator.wakeLock.request('screen').then(function (sentinel) {
        wakeLockSentinel = sentinel;
        if (sentinel && sentinel.addEventListener) {
          sentinel.addEventListener('release', function () {
            wakeLockSentinel = null;
          });
        }
      }, function () {
        wakeLockSentinel = null;
      });
    } catch (e) {
      wakeLockSentinel = null;
    }
  }

  function releaseWakeLock() {
    if (wakeLockSentinel && wakeLockSentinel.release) {
      try {
        wakeLockSentinel.release();
      } catch (e) {
        /* ignore */
      }
    }
    wakeLockSentinel = null;
  }

  /* ==========================================================
     글씨 크기 3단계 순환 (보통 → 크게 → 아주 크게)
     ========================================================== */
  function applyFontLevel(level, shouldSave) {
    var lv = FONT_LABELS[level] ? level : 'normal';
    state.fontLevel = lv;

    doc.documentElement.classList.remove('font-large', 'font-xlarge');
    if (lv === 'large') {
      doc.documentElement.classList.add('font-large');
    } else if (lv === 'xlarge') {
      doc.documentElement.classList.add('font-xlarge');
    }

    var btn = $('btnCycleFont');
    if (btn) {
      btn.textContent = lv === 'normal' ? '가+ 글씨' : ('가+ ' + FONT_LABELS[lv]);
    }
    var badge = $('fontSizeBadge');
    if (badge) {
      badge.textContent = '글씨: ' + FONT_LABELS[lv];
    }

    if (shouldSave) {
      scheduleSave();
    }
  }

  function cycleFontLevel() {
    var idx = FONT_LEVELS.indexOf(state.fontLevel);
    var next = FONT_LEVELS[(idx + 1) % FONT_LEVELS.length];
    applyFontLevel(next, true);
    showToast('글씨 크기를 "' + FONT_LABELS[next] + '" 단계로 바꿨어요.');
  }

  /* ==========================================================
     통합 서랍 메뉴 ([☰ 메뉴]) — 수신자(어머니) 잠금 모드 반영
     ========================================================== */
  function openDrawer() {
    updateDrawerContents();
    $('drawerBackdrop').classList.remove('hidden');
    $('drawerPanel').classList.remove('hidden');
    $('btnOpenDrawer').setAttribute('aria-expanded', 'true');
  }

  function closeDrawer() {
    $('drawerBackdrop').classList.add('hidden');
    $('drawerPanel').classList.add('hidden');
    $('btnOpenDrawer').setAttribute('aria-expanded', 'false');
  }

  function updateHeaderTitle() {
    var el = $('headerCenterTitle');
    if (!el) {
      return;
    }
    if (state.view === 'gate') {
      el.textContent = '가족대화 자서전';
    } else if (state.view === 'creator') {
      el.textContent = '질문 링크 보내기';
    } else if (state.view === 'start') {
      el.textContent = '이야기 시작하기';
    } else {
      var sess = getActiveSession();
      el.textContent = sess.partnerName || state.partnerName || '가족대화 자서전';
    }
  }

  /* ==========================================================
     카카오톡 인앱 브라우저 감지 배너 & 3중 안전 외부 브라우저 열기
     ========================================================== */
  function initKakaoDetector() {
    var ua = (global.navigator && global.navigator.userAgent) ? global.navigator.userAgent : '';
    var banner = $('kakaoBanner');
    if (/KAKAOTALK/i.test(ua) && banner) {
      banner.classList.remove('hidden');
    }

    $('btnOpenExternalBrowser').addEventListener('click', function () {
      var currentUrl = global.location.href;
      /* 1단계: 카카오톡 공식 외부 브라우저 스킴 즉시 실행 */
      try {
        global.location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(currentUrl);
      } catch (e1) {
        /* ignore */
      }

      /* 2단계: 0.6초 후 안드로이드 크롬 인텐트 폴백 */
      global.setTimeout(function () {
        if (doc.visibilityState !== 'hidden' && /Android/i.test(ua)) {
          var noProto = currentUrl.replace(/^https?:\/\//i, '');
          try {
            global.location.href = 'intent://' + noProto + '#Intent;scheme=https;package=com.android.chrome;end';
          } catch (e2) {
            /* ignore */
          }
        }
      }, 600);

      /* 3단계: 1.2초 후 iOS·기타 기기 클립보드 자동 복사 + 큰 글씨 안내 토스트 */
      global.setTimeout(function () {
        if (doc.visibilityState !== 'hidden') {
          copyTextToClipboard(currentUrl, function () {
            showToast('주소가 자동으로 복사되었습니다! 오른쪽 아래 점 세 개(⋮) → \'다른 브라우저로 열기\'를 누르시거나 사파리·크롬 주소창에 붙여넣기 해 주세요.');
          });
        }
      }, 1200);
    });

    $('btnDismissKakao').addEventListener('click', function () {
      if (banner) {
        banner.classList.add('hidden');
      }
    });
  }

  /* ==========================================================
     음성 출력(speechSynthesis 0.92배속) & 자녀 육성 오디오 재생
     ========================================================== */
  function stopGreetingAudio() {
    if (greetingAudioPlayer) {
      try {
        greetingAudioPlayer.pause();
        greetingAudioPlayer.currentTime = 0;
      } catch (e) {
        /* ignore */
      }
      greetingAudioPlayer = null;
    }
  }

  /* ==========================================================
     대형 TV(16:9 와이드) 시네마 모드 전환 & Echo Guard 하울링 차단
     ========================================================== */
  function applyTvMode(isTv, shouldSave) {
    state.tvMode = !!isTv;
    doc.documentElement.classList.toggle('tv-cinema-mode', state.tvMode);
    if (doc.body) {
      doc.body.classList.toggle('tv-cinema-mode', state.tvMode);
    }

    var hdrBtn = $('btnToggleTvHeader');
    if (hdrBtn) {
      hdrBtn.classList.toggle('is-tv-on', state.tvMode);
      hdrBtn.setAttribute('aria-pressed', state.tvMode ? 'true' : 'false');
      hdrBtn.innerHTML = state.tvMode
        ? '📱 <span class="tv-btn-text">휴대폰 화면</span>'
        : '📺 <span class="tv-btn-text">TV</span>';
    }

    var drwBtn = $('btnToggleTvDrawer');
    if (drwBtn) {
      drwBtn.classList.toggle('is-tv-on', state.tvMode);
      drwBtn.setAttribute('aria-pressed', state.tvMode ? 'true' : 'false');
      drwBtn.textContent = state.tvMode
        ? '📱 휴대폰 세로 화면으로 돌아가기'
        : '📺 TV 큰 화면으로 보기 (16:9 와이드)';
    }

    if (state.view === 'chat') {
      renderTvStage(getActiveSession());
    }
    if (shouldSave) {
      saveStateImmediately();
    }
  }

  function toggleTvMode() {
    applyTvMode(!state.tvMode, true);
    showToast(state.tvMode
      ? '📺 16:9 대형 TV 큰 화면(2단 분할 시네마)으로 전환했어요!'
      : '📱 휴대폰 세로 화면으로 돌아왔어요.');
  }

  function clearEchoGuardTimers() {
    if (echoGuardResumeTimer) {
      global.clearTimeout(echoGuardResumeTimer);
      echoGuardResumeTimer = null;
    }
    if (ttsSafetyTimer) {
      global.clearTimeout(ttsSafetyTimer);
      ttsSafetyTimer = null;
    }
  }

  /* Echo Guard 시작: TV/스피커로 질문 음성 재생 중 마이크 자동 일시 정지 (하울링 원천 차단) */
  function beginEchoGuard() {
    clearEchoGuardTimers();
    isSystemAudioPlaying = true;

    if (isRecordingDesired) {
      micPausedForEchoGuard = true;
      flushInterimToCommitted();
      clearVoiceRestartTimer();
      if (recognition) {
        try {
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
          recognition.abort ? recognition.abort() : recognition.stop();
        } catch (e) {
          /* ignore */
        }
        recognition = null;
      }
      var hintEl = $('listeningSubHint');
      if (hintEl) {
        hintEl.textContent = '🛡️ 질문 음성이 나오는 동안 하울링 방지를 위해 마이크를 잠시 쉬고 있어요...';
      }
    }
  }

  /* Echo Guard 종료: 음성 재생 완료 후 0.4초(400ms) 뒤 마이크 자동 재활성화 */
  function endEchoGuardWithDelay() {
    clearEchoGuardTimers();
    echoGuardResumeTimer = global.setTimeout(function () {
      echoGuardResumeTimer = null;
      isSystemAudioPlaying = false;
      if (micPausedForEchoGuard && isRecordingDesired) {
        micPausedForEchoGuard = false;
        var SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;
        var hintEl = $('listeningSubHint');
        if (hintEl) {
          hintEl.textContent = '🎤 이제 편하게 말씀해 주세요! 앞서 하신 말씀 뒤에 이어 적힙니다.';
        }
        if (SpeechRec) {
          launchRecognitionInstance(SpeechRec);
        }
      }
    }, 400);
  }

  function stopSpeaking() {
    clearEchoGuardTimers();
    isSystemAudioPlaying = false;
    micPausedForEchoGuard = false;
    stopGreetingAudio();
    if (global.speechSynthesis && global.speechSynthesis.cancel) {
      try {
        global.speechSynthesis.cancel();
      } catch (e) {
        /* ignore */
      }
    }
    if (questionAudioPlayer) {
      try {
        questionAudioPlayer.pause();
        questionAudioPlayer.currentTime = 0;
      } catch (e3) {
        /* ignore */
      }
      questionAudioPlayer = null;
    }
  }

  /* 질문별 실제 녹음 육성 우선 재생 (IndexedDB / Supabase) -> 없으면 한국어 AI 목소리(0.92배속) 자동 폴백 + Echo Guard */
  function playQuestionVoiceOrTts(questionText, customIdx, forceSpeak) {
    var hasRecorded = (typeof customIdx === 'number' && customIdx >= 0 && sessionQuestionAudios && sessionQuestionAudios[customIdx]);
    if (hasRecorded && typeof global.Audio === 'function') {
      stopSpeaking();
      beginEchoGuard();
      try {
        var audio = new global.Audio(sessionQuestionAudios[customIdx]);
        questionAudioPlayer = audio;
        audio.onended = function () {
          questionAudioPlayer = null;
          endEchoGuardWithDelay();
        };
        audio.onerror = function () {
          questionAudioPlayer = null;
          unlockAndSpeakKorean(questionText, forceSpeak);
        };
        var p = audio.play();
        if (p && p['catch']) {
          p['catch'](function () {
            questionAudioPlayer = null;
            unlockAndSpeakKorean(questionText, forceSpeak);
          });
        }
        return;
      } catch (e) {
        questionAudioPlayer = null;
      }
    }
    unlockAndSpeakKorean(questionText, forceSpeak);
  }

  function cleanSpeechText(text) {
    return String(text || '')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/[📖💬💌🔊🎙️⌨️🔄✨💛😊👦👩🔴✅🎉]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function unlockAndSpeakKorean(text, forceSpeak) {
    if (!forceSpeak && !state.ttsAutoRead) {
      return;
    }
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance === 'undefined') {
      if (forceSpeak) {
        showToast('이 기기에서는 소리 내어 읽기가 지원되지 않습니다.');
      }
      return;
    }
    var clean = cleanSpeechText(text);
    if (!clean) {
      return;
    }

    try {
      global.speechSynthesis.cancel();
      if (global.speechSynthesis.resume) {
        global.speechSynthesis.resume();
      }
      beginEchoGuard();
      var utter = new global.SpeechSynthesisUtterance(clean);
      utter.lang = 'ko-KR';
      utter.rate = 0.92;
      utter.pitch = 1.02;
      utter.volume = 1.0;

      utter.onstart = function () {
        beginEchoGuard();
      };
      utter.onend = function () {
        endEchoGuardWithDelay();
      };
      utter.onerror = function () {
        endEchoGuardWithDelay();
      };

      /* 일부 모바일 브라우저에서 onend 미발생 시 안전 해제 타이머 */
      var estMs = Math.max(3000, Math.min(25000, clean.length * 220));
      ttsSafetyTimer = global.setTimeout(function () {
        if (isSystemAudioPlaying) {
          endEchoGuardWithDelay();
        }
      }, estMs);

      var voices = global.speechSynthesis.getVoices ? global.speechSynthesis.getVoices() : [];
      var i;
      for (i = 0; i < voices.length; i++) {
        if (voices[i].lang && voices[i].lang.toLowerCase().indexOf('ko') === 0) {
          utter.voice = voices[i];
          break;
        }
      }
      global.speechSynthesis.speak(utter);
    } catch (e) {
      endEchoGuardWithDelay();
    }
  }

  /* 자녀의 육성 안부 먼저 재생 -> 끝나면 자연스럽게 첫 질문 낭독 (+ Echo Guard) */
  function playVoiceGreetingThenQuestion(voiceDataUrl, followUpQuestionText) {
    stopSpeaking();
    if (!voiceDataUrl || typeof global.Audio !== 'function') {
      if (followUpQuestionText) {
        unlockAndSpeakKorean(followUpQuestionText, true);
      }
      return;
    }
    try {
      beginEchoGuard();
      var audio = new global.Audio(voiceDataUrl);
      greetingAudioPlayer = audio;
      audio.onended = function () {
        greetingAudioPlayer = null;
        if (followUpQuestionText && state.ttsAutoRead) {
          unlockAndSpeakKorean(followUpQuestionText, true);
        } else {
          endEchoGuardWithDelay();
        }
      };
      audio.onerror = function () {
        greetingAudioPlayer = null;
        if (followUpQuestionText) {
          unlockAndSpeakKorean(followUpQuestionText, true);
        }
      };
      var p = audio.play();
      if (p && typeof p['catch'] === 'function') {
        p['catch'](function () {
          if (followUpQuestionText) {
            unlockAndSpeakKorean(followUpQuestionText, true);
          }
        });
      }
    } catch (e) {
      if (followUpQuestionText) {
        unlockAndSpeakKorean(followUpQuestionText, true);
      }
    }
  }

  function getLatestQuestionText(sess) {
    var msgs = (sess && sess.messages) ? sess.messages : [];
    var i;
    for (i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].sender === 'partner' && msgs[i].kind === 'question') {
        return msgs[i].text;
      }
    }
    return '';
  }

  /* ==========================================================
     클립보드 복사 (최신 + ES5 폴백)
     ========================================================== */
  function copyTextToClipboard(text, onSuccess) {
    if (global.navigator && global.navigator.clipboard && global.navigator.clipboard.writeText) {
      global.navigator.clipboard.writeText(text).then(function () {
        if (onSuccess) {
          onSuccess();
        }
      }, function () {
        fallbackCopy(text, onSuccess);
      });
    } else {
      fallbackCopy(text, onSuccess);
    }
  }

  function fallbackCopy(text, onSuccess) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    doc.body.appendChild(ta);
    ta.select();
    try {
      doc.execCommand('copy');
      if (onSuccess) {
        onSuccess();
      }
    } catch (e) {
      showToast('복사가 제한되었어요. 화면 글자를 길게 눌러 복사해 주세요.');
    }
    doc.body.removeChild(ta);
  }

  /* ==========================================================
     화면 전환 & Wake Lock 관리
     ========================================================== */
  function switchView(nextView, shouldSave) {
    stopVoiceListening(false);
    stopCreatorRecording();
    state.view = nextView;

    $('viewRoleGate').classList.toggle('hidden', nextView !== 'gate');
    $('viewCreator').classList.toggle('hidden', nextView !== 'creator');
    $('viewStart').classList.toggle('hidden', nextView !== 'start');
    $('viewChat').classList.toggle('hidden', nextView !== 'chat');
    $('viewManuscript').classList.toggle('hidden', nextView !== 'manuscript');

    updateHeaderTitle();

    if (nextView === 'chat') {
      acquireWakeLock();
      renderChatView();
    } else {
      releaseWakeLock();
      stopSpeaking();
      if (nextView === 'start') {
        syncStartFormFromState();
      } else if (nextView === 'creator') {
        syncCreatorForm();
      } else if (nextView === 'manuscript') {
        renderManuscriptView(false);
      }
    }

    if (shouldSave) {
      scheduleSave();
    }
    global.scrollTo(0, 0);
  }

  /* ==========================================================
     고화질 사진 240x240 정사각형 중앙 크롭(Cover) + JPEG 0.82 자동 압축
     (3~10MB 스마트폰 사진도 ~15~25KB로 가볍게 압축해 localStorage 보존)
     ========================================================== */
  function compressPhotoFile(file, onDone) {
    if (!file || (file.type && file.type.indexOf('image/') !== 0)) {
      showToast('사진 파일(이미지)을 선택해 주세요.');
      return;
    }
    var reader = new global.FileReader();
    reader.onload = function (ev) {
      var img = new global.Image();
      img.onload = function () {
        var size = 240;
        var canvas = doc.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext('2d');
        var minSide = Math.min(img.width, img.height);
        var sx = (img.width - minSide) / 2;
        var sy = (img.height - minSide) / 2;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        try {
          var compressed = canvas.toDataURL('image/jpeg', 0.82);
          onDone(compressed);
        } catch (e) {
          showToast('사진을 압축하는 중 문제가 생겼어요.');
        }
      };
      img.onerror = function () {
        showToast('선택하신 사진을 읽지 못했어요. 다른 사진을 골라 주세요.');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function renderAvatarInto(el, avatarDataUrl, role) {
    if (!el) {
      return;
    }
    el.innerHTML = '';
    if (avatarDataUrl) {
      var img = doc.createElement('img');
      img.className = 'avatar-photo-img';
      img.src = avatarDataUrl;
      img.alt = '상대방 프로필 사진';
      el.appendChild(img);
    } else {
      el.textContent = DATA.getRoleMeta(role).emoji;
    }
  }

  function applyUploadedAvatar(dataUrl) {
    var clean = String(dataUrl || '');
    state.avatarDataUrl = clean;
    state.partnerAvatar = clean;
    creatorAvatarDataUrl = clean;

    renderAvatarInto($('startAvatarPreview'), clean, state.role);
    renderAvatarInto($('creatorAvatarPreview'), clean, creatorRole);
    if ($('btnRemovePhoto')) {
      $('btnRemovePhoto').classList.toggle('hidden', !clean);
    }
    if ($('btnCreatorRemovePhoto')) {
      $('btnCreatorRemovePhoto').classList.toggle('hidden', !clean);
    }
    if (state.activeSessionKey && state.sessions[state.activeSessionKey]) {
      state.sessions[state.activeSessionKey].avatarDataUrl = clean;
      state.sessions[state.activeSessionKey].partnerAvatar = clean;
    }
    saveStateImmediately();
  }

  function clearUploadedAvatar() {
    applyUploadedAvatar('');
    showToast('등록된 상대방 사진을 지웠어요.');
  }

  /* ==========================================================
     화면 1-A: 모드 2 — 소중한 분께 질문 링크 보내기
     - 1단계(위): 관계 3버튼 클릭 -> 2단계 드롭다운 즉시 자동 채움 (입력 없이 바로 진행 가능)
     - 성함(책 표지용) vs 호칭(대화·낭독·30초 대본용) 완전 분리
     - 4단계: 30초 기준 목소리 1회 녹음 엔진 + 발음·억양 가이드 대본 (20px+ 말줄임 ZERO)
     ========================================================== */
  function escapeHtmlText(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function populateCreatorDropdowns(role, forceResetToDefaults) {
    var preset = DATA.getRoleDropdownPreset(role);
    var senderSel = $('invSenderSelect');
    var honSel = $('invHonorificSelect');
    var senderInp = $('invSenderName');
    var honInp = $('invHonorificCustom');
    var i, opt;

    if (senderSel) {
      var prevSender = senderSel.value;
      senderSel.innerHTML = '';
      for (i = 0; i < preset.senderOptions.length; i++) {
        opt = doc.createElement('option');
        opt.value = preset.senderOptions[i].value;
        opt.textContent = preset.senderOptions[i].label;
        senderSel.appendChild(opt);
      }
      if (!forceResetToDefaults && prevSender && senderSel.querySelector('option[value="' + prevSender.replace(/"/g, '') + '"]')) {
        senderSel.value = prevSender;
      } else {
        senderSel.value = preset.defaultSender;
      }
    }

    if (honSel) {
      var prevHon = honSel.value;
      honSel.innerHTML = '';
      for (i = 0; i < preset.honorificOptions.length; i++) {
        opt = doc.createElement('option');
        opt.value = preset.honorificOptions[i].value;
        opt.textContent = preset.honorificOptions[i].label;
        honSel.appendChild(opt);
      }
      if (!forceResetToDefaults && prevHon && honSel.querySelector('option[value="' + prevHon.replace(/"/g, '') + '"]')) {
        honSel.value = prevHon;
      } else {
        honSel.value = preset.defaultHonorific;
      }
    }

    if (senderInp && senderSel) {
      senderInp.classList.toggle('hidden', senderSel.value !== '__custom__');
    }
    if (honInp && honSel) {
      honInp.classList.toggle('hidden', honSel.value !== '__custom__');
    }

    creatorDropdownInitializedRole = role;
    updateCreatorSentencePreview();
    renderRefVoicePanels();
  }

  function getCreatorSenderValue() {
    var preset = DATA.getRoleDropdownPreset(creatorRole);
    var sel = $('invSenderSelect');
    if (!sel) {
      return preset.defaultSender;
    }
    if (sel.value === '__custom__') {
      var typed = ($('invSenderName') ? $('invSenderName').value : '').trim();
      return typed || preset.defaultSender;
    }
    return sel.value || preset.defaultSender;
  }

  function getCreatorHonorificValue() {
    var preset = DATA.getRoleDropdownPreset(creatorRole);
    var sel = $('invHonorificSelect');
    if (!sel) {
      return preset.defaultHonorific;
    }
    if (sel.value === '__custom__') {
      var typed = ($('invHonorificCustom') ? $('invHonorificCustom').value : '').trim();
      return typed ? DATA.formatHonorificCall(typed, creatorRole) : preset.defaultHonorific;
    }
    return sel.value || preset.defaultHonorific;
  }

  function getCreatorBookNameValue() {
    var typed = ($('invAuthorBookName') ? $('invAuthorBookName').value : '').trim();
    return typed;
  }

  function updateCreatorSentencePreview() {
    var sender = getCreatorSenderValue();
    var honorific = getCreatorHonorificValue();
    var previewEl = $('creatorSentencePreview');
    if (previewEl) {
      var senderWithJosa = DATA.attachJosa ? DATA.attachJosa(sender, '이/가') : (sender + DATA.josa(sender, '이', '가'));
      previewEl.innerHTML = escapeHtmlText(senderWithJosa) + ' <strong>' + escapeHtmlText(honorific) + '</strong>에게 묻는 이야기';
    }
  }

  function buildRefVoiceScriptHtml(honorific) {
    var h = escapeHtmlText(honorific || '어머니');
    return '“<strong>' + h + '</strong><span class="script-pitch-up">↗</span> ' +
      '<span class="script-pause">/</span> 오늘도 <strong>건강하게</strong> 잘 지내셨어요?<span class="script-pitch-down">↘</span> ' +
      '<span class="script-pause-long">//</span> 어릴 적 고향 집에서 <strong>제일</strong> 맛있게 드셨던 음식이나,<span class="script-pitch-up">↗</span> ' +
      '<span class="script-pause">/</span> 스무 살 무렵 <strong>가장</strong> 아끼셨던 물건 이야기를 ' +
      '<span class="script-pause">/</span> 저한테 <strong>천천히</strong> 들려주세요.<span class="script-pitch-down">↘</span> ' +
      '<span class="script-pause-long">//</span> <strong>' + h + '</strong>의 소중한 기억 하나하나가 ' +
      '<span class="script-pause">/</span> 세상에서 <strong>가장 따뜻한</strong> 한 권의 책이 됩니다.<span class="script-pitch-down">↘</span>”';
  }

  function renderCreatorQuestionInputs() {
    var list = $('inviteQuestionsList');
    if (!list) {
      return;
    }
    list.innerHTML = '';
    var i;
    for (i = 0; i < creatorQuestions.length; i++) {
      (function (idx) {
        var row = doc.createElement('div');
        row.className = 'invite-q-row';

        var num = doc.createElement('span');
        num.className = 'invite-q-num';
        num.textContent = (idx + 1) + '.';
        row.appendChild(num);

        var inp = doc.createElement('input');
        inp.type = 'text';
        inp.className = 'invite-q-input';
        inp.value = creatorQuestions[idx];
        inp.placeholder = '예: 어릴 때 제일 맛있게 드셨던 음식은 뭐였어요?';
        inp.addEventListener('input', function () {
          creatorQuestions[idx] = inp.value;
        });
        row.appendChild(inp);

        if (creatorQuestions.length > 3) {
          var rm = doc.createElement('button');
          rm.type = 'button';
          rm.className = 'btn-remove-q';
          rm.textContent = '✕';
          rm.setAttribute('aria-label', '질문 삭제');
          rm.addEventListener('click', function () {
            creatorQuestions.splice(idx, 1);
            renderCreatorQuestionInputs();
          });
          row.appendChild(rm);
        }

        list.appendChild(row);
      })(i);
    }
    $('btnAddInviteQuestion').disabled = creatorQuestions.length >= 5;
  }

  function renderRefVoicePanelInto(containerId) {
    var host = $(containerId);
    if (!host) {
      return;
    }
    var honorific = getCreatorHonorificValue();
    var hasAudio = !!creatorRefVoiceDataUrl;
    var isRec = !!isCreatorRecordingRef;
    var shownSec = isRec ? creatorRecSeconds : creatorRefVoiceSec;
    var pct = Math.min(100, Math.round((shownSec / 30) * 100));
    var isOptimal = shownSec >= 15;

    host.innerHTML = '';

    var card = doc.createElement('div');
    card.className = 'ref-script-card';

    var head = doc.createElement('div');
    head.className = 'ref-script-head';

    var badge = doc.createElement('span');
    badge.className = 'ref-script-badge';
    badge.textContent = '🎙️ 30초 기준 목소리 표준 대본 (1회 녹음)';
    head.appendChild(badge);

    var pill = doc.createElement('span');
    pill.className = 'ref-rec-status-pill' + (isRec ? ' is-recording' : (hasAudio ? ' has-audio' : ''));
    pill.textContent = isRec
      ? ('🔴 녹음 중 (' + creatorRecSeconds + '초 / 30초)')
      : (hasAudio ? ('✓ 녹음 완료 (' + (creatorRefVoiceSec || 1) + '초)') : '미녹음 · 선택 사항');
    head.appendChild(pill);
    card.appendChild(head);

    var legend = doc.createElement('div');
    legend.className = 'ref-script-legend';
    legend.innerHTML =
      '<span class="legend-chip"><strong>/</strong> 짧게 쉬기</span>' +
      '<span class="legend-chip"><strong>//</strong> 한 숨 쉬기</span>' +
      '<span class="legend-chip"><strong>↗</strong> 다정히 올리기</span>' +
      '<span class="legend-chip"><strong>↘</strong> 따뜻히 내리기</span>' +
      '<span class="legend-chip"><strong>굵은 글씨</strong> 또렷이 강조</span>';
    card.appendChild(legend);

    var scriptP = doc.createElement('p');
    scriptP.className = 'ref-script-text';
    scriptP.innerHTML = buildRefVoiceScriptHtml(honorific);
    card.appendChild(scriptP);

    var timerRow = doc.createElement('div');
    timerRow.className = 'ref-timer-row';

    var timerMeta = doc.createElement('div');
    timerMeta.className = 'ref-timer-meta';
    var leftMeta = doc.createElement('span');
    leftMeta.textContent = isRec
      ? ('녹음 경과: ' + creatorRecSeconds + '초 / 권장 30초 (15~30초면 충분해요)')
      : (hasAudio ? ('저장된 목소리 길이: ' + (creatorRefVoiceSec || 1) + '초') : '차분한 목소리로 끝까지 읽어 주세요 (권장 20~30초)');
    var rightMeta = doc.createElement('span');
    rightMeta.textContent = shownSec + '초 / 30초';
    timerMeta.appendChild(leftMeta);
    timerMeta.appendChild(rightMeta);
    timerRow.appendChild(timerMeta);

    var track = doc.createElement('div');
    track.className = 'ref-progress-track';
    var fill = doc.createElement('div');
    fill.className = 'ref-progress-fill' + (isOptimal ? ' is-optimal' : '');
    fill.style.width = pct + '%';
    track.appendChild(fill);
    timerRow.appendChild(track);
    card.appendChild(timerRow);

    var actions = doc.createElement('div');
    actions.className = 'ref-rec-actions';

    var startBtn = doc.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'btn-ref-rec-start';
    startBtn.textContent = hasAudio ? '🔴 30초 기준 목소리 다시 녹음' : '🔴 30초 기준 목소리 녹음 시작';
    startBtn.disabled = isRec;
    startBtn.addEventListener('click', startRefVoiceRecording);
    actions.appendChild(startBtn);

    var stopBtn = doc.createElement('button');
    stopBtn.type = 'button';
    stopBtn.className = 'btn-ref-rec-stop';
    stopBtn.textContent = '⏹️ 녹음 마침';
    stopBtn.disabled = !isRec;
    stopBtn.addEventListener('click', stopCreatorRecording);
    actions.appendChild(stopBtn);

    var playBtn = doc.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'btn-ref-rec-play';
    playBtn.textContent = '▶️ 내 목소리 들어보기';
    playBtn.disabled = !hasAudio || isRec;
    playBtn.addEventListener('click', playRefVoicePreview);
    actions.appendChild(playBtn);

    card.appendChild(actions);
    host.appendChild(card);
  }

  function renderRefVoicePanels() {
    if (creatorVoiceMode === 'local_idb') {
      renderRefVoicePanelInto('refVoicePanelA');
    } else if (creatorVoiceMode === 'cloud_supabase') {
      renderRefVoicePanelInto('refVoicePanelB');
    }
  }

  function selectCreatorVoiceMode(mode) {
    var next = (mode === 'local_idb' || mode === 'cloud_supabase') ? mode : 'ai_tts';
    if (isCreatorRecordingRef && next === 'ai_tts') {
      stopCreatorRecording();
    }
    creatorVoiceMode = next;

    var cards = [
      { id: 'voiceCardA', mode: 'local_idb', body: 'voiceCardBodyA' },
      { id: 'voiceCardB', mode: 'cloud_supabase', body: 'voiceCardBodyB' },
      { id: 'voiceCardC', mode: 'ai_tts', body: '' }
    ];
    var i;
    for (i = 0; i < cards.length; i++) {
      var c = cards[i];
      var cardEl = $(c.id);
      var isSel = (c.mode === creatorVoiceMode);
      if (cardEl) {
        cardEl.classList.toggle('is-selected', isSel);
        var btn = cardEl.querySelector('.voice-card-header-btn');
        if (btn) {
          btn.setAttribute('aria-pressed', isSel ? 'true' : 'false');
        }
      }
      if (c.body && $(c.body)) {
        $(c.body).classList.toggle('hidden', !isSel);
      }
    }

    /* 선택 카드 A는 같은 기기 시작 중심, 선택 카드 B/C는 카톡 링크 발송 중심 */
    var shareCta = $('creatorShareCtaGroup');
    if (shareCta) {
      shareCta.classList.toggle('hidden', creatorVoiceMode === 'local_idb');
    }

    renderRefVoicePanels();
  }

  function syncCreatorForm(forceDropdownReset) {
    var btns = doc.querySelectorAll('.btn-creator-role');
    var i;
    for (i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-selected', btns[i].getAttribute('data-role') === creatorRole);
    }
    if (forceDropdownReset || creatorDropdownInitializedRole !== creatorRole) {
      populateCreatorDropdowns(creatorRole, true);
    } else {
      updateCreatorSentencePreview();
    }

    var activeAvatar = creatorAvatarDataUrl || state.avatarDataUrl || state.partnerAvatar || '';
    renderAvatarInto($('creatorAvatarPreview'), activeAvatar, creatorRole);
    $('btnCreatorRemovePhoto').classList.toggle('hidden', !activeAvatar);

    renderCreatorQuestionInputs();
    selectCreatorVoiceMode(creatorVoiceMode);
  }

  /* 30초 기준 목소리 1회 녹음 (MediaRecorder -> DataURL -> IndexedDB/Supabase) */
  function stopCreatorRecording() {
    if (creatorRecInterval) {
      global.clearInterval(creatorRecInterval);
      creatorRecInterval = null;
    }
    if (creatorMediaRecorder && creatorMediaRecorder.state !== 'inactive') {
      try {
        creatorMediaRecorder.stop();
      } catch (e) {
        /* ignore */
      }
    }
    if (creatorMediaStream && creatorMediaStream.getTracks) {
      var tracks = creatorMediaStream.getTracks();
      var i;
      for (i = 0; i < tracks.length; i++) {
        tracks[i].stop();
      }
      creatorMediaStream = null;
    }
    isCreatorRecordingRef = false;
    renderRefVoicePanels();
  }

  function startRefVoiceRecording() {
    if (isCreatorRecordingRef) {
      stopCreatorRecording();
    }
    if (!global.navigator || !global.navigator.mediaDevices || !global.navigator.mediaDevices.getUserMedia || typeof global.MediaRecorder === 'undefined') {
      showToast('이 기기에서는 마이크 녹음이 지원되지 않습니다. 선택 카드 C(AI 목소리)로 바로 진행하실 수 있어요.');
      return;
    }

    global.navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      creatorMediaStream = stream;
      creatorAudioChunks = [];
      creatorRecSeconds = 0;
      isCreatorRecordingRef = true;

      var options = {};
      if (global.MediaRecorder.isTypeSupported) {
        if (global.MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          options.mimeType = 'audio/webm;codecs=opus';
          options.audioBitsPerSecond = 24000;
        } else if (global.MediaRecorder.isTypeSupported('audio/mp4')) {
          options.mimeType = 'audio/mp4';
          options.audioBitsPerSecond = 24000;
        }
      }

      try {
        creatorMediaRecorder = new global.MediaRecorder(stream, options);
      } catch (e1) {
        creatorMediaRecorder = new global.MediaRecorder(stream);
      }

      creatorMediaRecorder.ondataavailable = function (ev) {
        if (ev.data && ev.data.size > 0) {
          creatorAudioChunks.push(ev.data);
        }
      };

      creatorMediaRecorder.onstop = function () {
        var finalSec = Math.max(1, creatorRecSeconds);
        if (creatorAudioChunks.length === 0) {
          renderRefVoicePanels();
          return;
        }
        var mime = (creatorMediaRecorder && creatorMediaRecorder.mimeType) ? creatorMediaRecorder.mimeType : 'audio/webm';
        var blob = new Blob(creatorAudioChunks, { type: mime });
        var reader = new global.FileReader();
        reader.onloadend = function () {
          creatorRefVoiceDataUrl = String(reader.result || '');
          creatorRefVoiceSec = finalSec;
          renderRefVoicePanels();
          showToast('🎙️ 30초 기준 목소리가 안전하게 녹음되었어요(' + finalSec + '초)! [▶️ 내 목소리 들어보기]로 확인해 보세요.');
        };
        reader.readAsDataURL(blob);
      };

      creatorMediaRecorder.start();
      renderRefVoicePanels();

      creatorRecInterval = global.setInterval(function () {
        creatorRecSeconds += 1;
        renderRefVoicePanels();
        if (creatorRecSeconds >= 35) {
          stopCreatorRecording();
        }
      }, 1000);
    }, function () {
      isCreatorRecordingRef = false;
      renderRefVoicePanels();
      showToast('마이크 권한을 허용해 주시면 30초 기준 목소리를 녹음할 수 있어요.');
    });
  }

  function playRefVoicePreview() {
    if (!creatorRefVoiceDataUrl) {
      showToast('아직 녹음된 30초 기준 목소리가 없어요.');
      return;
    }
    stopSpeaking();
    try {
      questionAudioPlayer = new global.Audio(creatorRefVoiceDataUrl);
      questionAudioPlayer.play()['catch'](function () {
        showToast('소리를 재생하지 못했어요. 기기 볼륨을 확인해 주세요.');
      });
    } catch (e) {
      showToast('소리를 재생하는 중 문제가 생겼어요.');
    }
  }

  function collectCreatorPayload() {
    var resolvedSender = getCreatorSenderValue();
    var resolvedHonorific = getCreatorHonorificValue();
    var bookCoverName = getCreatorBookNameValue();
    var week = parseInt($('invWeekSelect').value, 10) || 1;
    var qs = [];
    var i;
    for (i = 0; i < creatorQuestions.length; i++) {
      var t = String(creatorQuestions[i] || '').trim();
      if (t) {
        qs.push(t);
      }
    }
    if (qs.length === 0) {
      qs = INVITE.getSampleFilialQuestions(creatorRole, resolvedHonorific).slice(0, 3);
    }

    return {
      partnerName: resolvedSender,
      authorHonorific: resolvedHonorific,
      authorName: bookCoverName,
      authorBookName: bookCoverName || resolvedHonorific,
      role: creatorRole,
      week: week,
      questions: qs,
      voiceDataUrl: creatorRefVoiceDataUrl || '',
      refVoiceDurationSec: creatorRefVoiceSec || 0,
      avatarDataUrl: creatorAvatarDataUrl || state.avatarDataUrl || state.partnerAvatar || ''
    };
  }

  /* 선택 카드 A: 30초 기준 목소리를 브라우저 IndexedDB에 저장 후 이 기기에서 바로 대화 시작 */
  function startLocalIndexedDbConversation() {
    stopCreatorRecording();
    var payload = collectCreatorPayload();
    if (!payload) {
      return;
    }
    var packId = INVITE.generateAudioId();
    INVITE.saveLocalVoicePack(packId, {
      refVoiceDataUrl: payload.voiceDataUrl || '',
      durationSec: payload.refVoiceDurationSec || 0
    }, function (savedId) {
      payload.localVoicePackId = savedId;
      payload.inviteId = 'local_idb_' + savedId;
      sessionQuestionAudios = [];
      applyInviteArrival(payload, { isPreview: false, userInitiated: true, keepUnlocked: true });
      if (payload.voiceDataUrl) {
        showToast('🎙️ 30초 기준 목소리를 기기에 저장하고 대화방을 열었어요!');
      } else {
        showToast('대화방을 열었어요! 다정한 AI 목소리로 전체 대화를 읽어 드립니다.');
      }
    });
  }

  /* 무설정 자동 발송 파이프라인 (Self-Contained Automation)
     - 내부 공용 저장소가 등록돼 있고 30초 녹음이 있으면 백그라운드 자동 업로드
     - 미등록 기본 상태에서는 에러/설정 요구 없이 관계·호칭·질문·말투를 ?invite=...로 즉시 자동 압축 생성 */
  function buildHybridInviteLink(payload, onReady) {
    var cfg = INVITE.getSupabaseConfig();
    var hasSharedCloud = !!(cfg && cfg.url && cfg.anonKey);

    if (creatorVoiceMode === 'cloud_supabase' && payload.voiceDataUrl && hasSharedCloud) {
      showToast('☁️ 녹음하신 30초 기준 목소리를 안전하게 링크에 담고 있어요…');
      INVITE.uploadVoicePackToSupabase({
        refVoiceDataUrl: payload.voiceDataUrl,
        durationSec: payload.refVoiceDurationSec || 0
      }, cfg, function (cloudMeta) {
        var cloudLink = INVITE.createInviteUrl(payload, null, cloudMeta);
        onReady(cloudLink, true);
      }, function () {
        /* 업로드 실패 시에도 에러 없이 자급자족 초대 링크로 자동 전환 */
        var safeUrl = INVITE.createInviteUrl(payload);
        onReady(safeUrl, false);
      });
      return;
    }

    var selfContainedUrl = INVITE.createInviteUrl(payload);
    onReady(selfContainedUrl, false);
  }

  /* 녹음된 30초 육성 DataURL -> File 객체 변환 및 카톡 첨부(navigator.share) / 파일 다운로드 */
  function dataUrlToAudioFile(dataUrl, baseName) {
    try {
      var parts = String(dataUrl || '').split(',');
      if (parts.length < 2) {
        return null;
      }
      var mimeMatch = parts[0].match(/data:([^;]+);/i);
      var mime = mimeMatch ? mimeMatch[1] : 'audio/webm';
      var ext = 'webm';
      if (mime.indexOf('mp4') !== -1 || mime.indexOf('m4a') !== -1) {
        ext = 'm4a';
      } else if (mime.indexOf('ogg') !== -1) {
        ext = 'ogg';
      } else if (mime.indexOf('wav') !== -1) {
        ext = 'wav';
      }
      var binStr = global.atob(parts[1]);
      var len = binStr.length;
      var bytes = new Uint8Array(len);
      var i;
      for (i = 0; i < len; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      var filename = (baseName || '가족안부목소리_30초') + '.' + ext;
      var blob = new Blob([bytes], { type: mime });
      if (typeof global.File === 'function') {
        return { file: new global.File([blob], filename, { type: mime }), blob: blob, filename: filename };
      }
      return { file: null, blob: blob, filename: filename };
    } catch (e) {
      return null;
    }
  }

  function handleAttachRecordedVoiceFile() {
    if (!creatorRefVoiceDataUrl) {
      showToast('먼저 30초 기준 목소리를 녹음해 주세요.');
      return;
    }
    var sender = getCreatorSenderValue();
    var safeSender = String(sender || '가족').replace(/[^가-힣a-zA-Z0-9]/g, '') || '가족';
    var audioInfo = dataUrlToAudioFile(creatorRefVoiceDataUrl, safeSender + '_30초안부목소리');
    if (!audioInfo) {
      showToast('목소리 파일을 준비하는 중 문제가 생겼어요.');
      return;
    }

    if (audioInfo.file && global.navigator && global.navigator.share && global.navigator.canShare) {
      try {
        if (global.navigator.canShare({ files: [audioInfo.file] })) {
          global.navigator.share({
            title: sender + '의 30초 안부 목소리',
            text: sender + '의 따뜻한 안부 목소리 파일입니다.',
            files: [audioInfo.file]
          }).then(function () {
            showToast('📎 녹음한 30초 목소리 파일을 공유했어요!');
          }, function () {
            triggerAudioBlobDownload(audioInfo.blob, audioInfo.filename);
          });
          return;
        }
      } catch (eShare) {
        /* fallback to download */
      }
    }

    triggerAudioBlobDownload(audioInfo.blob, audioInfo.filename);
  }

  function triggerAudioBlobDownload(blob, filename) {
    try {
      var objUrl = global.URL && global.URL.createObjectURL ? global.URL.createObjectURL(blob) : creatorRefVoiceDataUrl;
      var a = doc.createElement('a');
      a.href = objUrl;
      a.download = filename || '가족안부목소리_30초.webm';
      doc.body.appendChild(a);
      a.click();
      doc.body.removeChild(a);
      if (global.URL && global.URL.revokeObjectURL && objUrl !== creatorRefVoiceDataUrl) {
        global.setTimeout(function () {
          global.URL.revokeObjectURL(objUrl);
        }, 1500);
      }
      showToast('📎 녹음한 목소리 파일을 저장했어요! 카카오톡 대화방에서 파일로 바로 첨부해 주세요.');
    } catch (eDl) {
      showToast('이 브라우저에서는 파일 자동 저장이 제한되어 있어요.');
    }
  }

  /* 관리자 전용 숨김 모달 열기/닫기 (서랍 하단 버전 텍스트 5회 연속 탭) */
  function openAdminConfigModal() {
    var sbCfg = INVITE.getSupabaseConfig();
    if ($('inputSupabaseUrl')) {
      $('inputSupabaseUrl').value = sbCfg.url || '';
    }
    if ($('inputSupabaseAnonKey')) {
      $('inputSupabaseAnonKey').value = sbCfg.anonKey || '';
    }
    if ($('inputSupabaseBucket')) {
      $('inputSupabaseBucket').value = sbCfg.bucket || 'kgab-voice-notes';
    }
    closeDrawer();
    $('adminConfigModal').classList.remove('hidden');
  }

  function closeAdminConfigModal() {
    if ($('adminConfigModal')) {
      $('adminConfigModal').classList.add('hidden');
    }
  }

  function finishCreatorShare(mode) {
    stopCreatorRecording();
    var payload = collectCreatorPayload();
    if (!payload) {
      return;
    }
    buildHybridInviteLink(payload, function (finalUrl, hasCloudVoice) {
      var msg = INVITE.buildKakaoShareMessage(payload, finalUrl, hasCloudVoice);
      $('inviteGeneratedUrl').value = finalUrl;
      $('inviteResultBox').classList.remove('hidden');

      var attachBtn = $('btnAttachVoiceFile');
      if (attachBtn) {
        attachBtn.classList.toggle('hidden', !creatorRefVoiceDataUrl);
      }

      var tipEl = $('inviteShareTipText');
      if (hasCloudVoice) {
        tipEl.textContent = '☁️ 30초 기준 목소리와 질문이 링크에 안전하게 담겼어요! 받으시는 분이 링크를 누르면 바로 들립니다.';
      } else if (creatorRefVoiceDataUrl) {
        tipEl.textContent = '💌 "' + payload.authorHonorific + '" 호칭과 질문·말투가 링크에 자동 압축되었어요! 아래 보조 버튼으로 녹음한 목소리 파일도 카톡에 바로 첨부할 수 있어요.';
      } else {
        tipEl.textContent = '🔊 링크를 누르시면 설정 화면 없이 즉시 대화방이 열리고 "' + payload.authorHonorific + '" 호칭으로 다정하게 읽어 드립니다.';
      }

      if (mode === 'share' && global.navigator && global.navigator.share) {
        try {
          global.navigator.share({
            title: payload.partnerName + '의 가족대화 자서전 초대',
            text: msg
          }).then(function () {
            showToast('소중한 분께 질문 링크를 보냈어요!');
          }, function () {
            copyTextToClipboard(msg, function () {
              showToast('초대 링크와 안내 문구를 복사했어요! 카카오톡에 붙여넣기 하세요.');
            });
          });
          return;
        } catch (e) {
          /* fallback to copy */
        }
      }

      copyTextToClipboard(msg, function () {
        showToast(hasCloudVoice ? '30초 기준 목소리가 담긴 초대 링크를 복사했어요!' : '카카오톡 공유용 초대 링크를 복사했어요! 대화방에 붙여넣기 하세요.');
      });
    });
  }

  /* ==========================================================
     화면 1-B: 모드 1 — 내가 직접 내 자서전 쓰기 (대화 호칭 · 책 표지 성함 완전 분리)
     ========================================================== */
  function updatePartnerParticle() {
    var val = ($('inputPartnerName').value || '').trim();
    var p = $('partnerParticle');
    if (p) {
      p.textContent = val ? DATA.josa(val, '이', '가') : '가';
    }
  }

  function syncStartFormFromState() {
    var meta = DATA.getRoleMeta(state.role);
    $('inputPartnerName').value = state.partnerName || '';
    if ($('inputAuthorHonorific')) {
      $('inputAuthorHonorific').value = state.authorHonorific || '';
      $('inputAuthorHonorific').placeholder = '예: ' + (meta.defaultAuthor || '저자님') + ', 선생님';
    }
    $('inputAuthorName').value = state.authorName || '';
    $('inputPartnerName').placeholder = meta.placeholderPartner || '예: 다정한 기록가';
    $('inputAuthorName').placeholder = '예: 정승일 (책 표지와 원고 저자란에 표기돼요)';
    updatePartnerParticle();

    var btns = doc.querySelectorAll('.btn-preset');
    var i;
    for (i = 0; i < btns.length; i++) {
      var r = btns[i].getAttribute('data-role');
      btns[i].classList.toggle('is-selected', r === state.role);
    }

    var activeAvatar = state.avatarDataUrl || state.partnerAvatar || '';
    renderAvatarInto($('startAvatarPreview'), activeAvatar, state.role);
    $('btnRemovePhoto').classList.toggle('hidden', !activeAvatar);
  }

  function startConversationFromForm() {
    /* DOM input.value를 최우선으로 읽어 성함(책 표지)과 호칭(대화·낭독)을 완전 분리 */
    var typedPartner = ($('inputPartnerName').value || '').trim();
    var typedHonorific = ($('inputAuthorHonorific') ? $('inputAuthorHonorific').value : '').trim();
    var typedBookName = ($('inputAuthorName').value || '').trim();

    if (!typedHonorific && !typedBookName) {
      showToast('대화 호칭(예: 어머니, 저자님) 또는 저자님 성함을 적어 주세요.');
      if ($('inputAuthorHonorific')) {
        $('inputAuthorHonorific').focus();
      } else {
        $('inputAuthorName').focus();
      }
      return;
    }

    var activeRole = state.role || 'chronicler';
    var resolvedPartner = typedPartner || DATA.getRoleMeta(activeRole).defaultPartner;
    if (typedPartner) {
      activeRole = DATA.detectRoleFromName(typedPartner, activeRole);
    }
    /* 성함만 적은 경우에도 대화에서는 절대 이름만 부르지 않고 정중한 호칭으로 자동 결합 */
    var resolvedHonorific = typedHonorific
      ? DATA.formatHonorificCall(typedHonorific, activeRole)
      : DATA.formatHonorificCall(typedBookName, activeRole);
    var resolvedBookName = typedBookName || resolvedHonorific;

    var preservedAvatar = state.avatarDataUrl || state.partnerAvatar || creatorAvatarDataUrl || '';
    state.role = activeRole;
    state.partnerName = typedPartner;
    state.authorHonorific = resolvedHonorific;
    state.authorName = typedBookName;
    state.authorBookName = resolvedBookName;
    state.avatarDataUrl = preservedAvatar;
    state.partnerAvatar = preservedAvatar;
    state.inviteArrivalMessage = '';
    state.isRecipientLocked = false;
    isCreatorPreviewMode = false;
    sessionQuestionAudios = [];

    var sessionKey = makeDirectSessionKey(resolvedPartner, resolvedBookName + '_' + resolvedHonorific, state.currentWeek);
    var sess = ensureSession(sessionKey, {
      week: state.currentWeek,
      partnerName: resolvedPartner,
      authorHonorific: resolvedHonorific,
      authorName: resolvedBookName,
      authorBookName: resolvedBookName,
      role: state.role,
      avatarDataUrl: preservedAvatar,
      partnerAvatar: preservedAvatar
    });

    sess.partnerName = resolvedPartner;
    sess.authorHonorific = resolvedHonorific;
    sess.authorName = resolvedBookName;
    sess.authorBookName = resolvedBookName;
    sess.role = state.role;
    sess.avatarDataUrl = preservedAvatar;
    sess.partnerAvatar = preservedAvatar;

    if (!sess.messages || sess.messages.length === 0) {
      postOpeningQuestionForSession(sess, true);
    }

    saveStateImmediately();

    var firstQ = getLatestQuestionText(sess);
    if (firstQ) {
      unlockAndSpeakKorean(firstQ, false);
    }

    switchView('chat', false);
  }

  /* ==========================================================
     초대 링크 도착 처리 (30초 기준 목소리 IndexedDB / Supabase / AI 자동 폴백 + 성함/호칭 완전 분리)
     ========================================================== */
  function hydrateVoicePackIntoSession(sess, pack) {
    if (!sess || !pack) {
      return false;
    }
    var updated = false;
    if (Array.isArray(pack)) {
      if (pack.length > 0) {
        sessionQuestionAudios = pack.slice(0);
        updated = true;
      }
    } else if (typeof pack === 'object') {
      if (pack.refVoiceDataUrl) {
        sess.voiceGreetingDataUrl = pack.refVoiceDataUrl;
        updated = true;
      }
      if (Array.isArray(pack.questionsAudio) && pack.questionsAudio.length > 0) {
        sessionQuestionAudios = pack.questionsAudio.slice(0);
        updated = true;
      }
    }
    return updated;
  }

  function applyInviteArrival(payload, options) {
    var opts = options || {};
    var isPreview = !!opts.isPreview;
    var userInitiated = !!opts.userInitiated;
    var keepUnlocked = !!opts.keepUnlocked;

    isCreatorPreviewMode = isPreview;
    state.isRecipientLocked = !isPreview && !keepUnlocked;
    state.partnerName = payload.partnerName || '가족';
    var resolvedRole = DATA.detectRoleFromName(state.partnerName, payload.role || 'child');
    var resolvedHonorific = DATA.formatHonorificCall(payload.authorHonorific || payload.authorName || DATA.getRoleMeta(resolvedRole).defaultAuthor, resolvedRole);
    var resolvedBookName = (payload.authorBookName || payload.authorName || '').trim() || resolvedHonorific;

    state.role = resolvedRole;
    state.authorHonorific = resolvedHonorific;
    state.authorName = (payload.authorName || '').trim();
    state.authorBookName = resolvedBookName;
    state.currentWeek = parseInt(payload.week, 10) || 1;
    var resolvedAvatar = payload.avatarDataUrl || state.avatarDataUrl || state.partnerAvatar || creatorAvatarDataUrl || '';
    if (resolvedAvatar) {
      state.avatarDataUrl = resolvedAvatar;
      state.partnerAvatar = resolvedAvatar;
    }

    var sessionKey = isPreview
      ? ('preview_' + encodeKeyPart(state.partnerName) + '_' + Date.now())
      : (payload.inviteId || INVITE.hashInviteKey(state.partnerName + '|' + resolvedHonorific + '|' + resolvedBookName + '|' + (payload.questions || []).join('|')));

    var existingSess = state.sessions[sessionKey];
    var sess = ensureSession(sessionKey, {
      week: state.currentWeek,
      partnerName: state.partnerName,
      authorHonorific: resolvedHonorific,
      authorName: resolvedBookName,
      authorBookName: resolvedBookName,
      role: state.role,
      avatarDataUrl: resolvedAvatar,
      partnerAvatar: resolvedAvatar,
      voiceGreetingDataUrl: payload.voiceDataUrl || '',
      localVoicePackId: payload.localVoicePackId || '',
      cloudAudioId: payload.audioId || '',
      supabasePublicBase: payload.supabasePublicBase || '',
      customQuestions: (payload.questions && payload.questions.length > 0) ? payload.questions.slice(0, 5) : []
    });
    sess.authorHonorific = resolvedHonorific;
    sess.authorBookName = resolvedBookName;
    if (resolvedAvatar) {
      sess.avatarDataUrl = resolvedAvatar;
      sess.partnerAvatar = resolvedAvatar;
    }

    sessionQuestionAudios = [];
    if (Array.isArray(payload.questionsAudio) && payload.questionsAudio.length > 0) {
      sessionQuestionAudios = payload.questionsAudio.slice(0);
    } else if (sess.localVoicePackId && !sess.voiceGreetingDataUrl) {
      INVITE.loadLocalVoicePack(sess.localVoicePackId, function (pack) {
        if (hydrateVoicePackIntoSession(sess, pack)) {
          renderChatMessages(sess);
        }
      });
    } else if (sess.cloudAudioId) {
      INVITE.fetchVoicePackFromSupabase(sess.cloudAudioId, sess.supabasePublicBase, function (pack) {
        if (hydrateVoicePackIntoSession(sess, pack)) {
          renderChatMessages(sess);
          showToast('☁️ ' + sess.partnerName + '의 30초 기준 목소리를 불러왔어요!');
        }
      }, function () {
        /* 클라우드 실패 시 다정한 AI 목소리로 자동 폴백 */
      });
    }

    /* 동일 링크 재접속 시 기존 대화가 이미 있다면 절대 지우지 않고 이어서 진행 */
    if (!existingSess || !sess.messages || sess.messages.length === 0) {
      sess.customQuestions = (payload.questions && payload.questions.length > 0) ? payload.questions.slice(0, 5) : [];
      sess.customIndex = 0;
      sess.customCompleted = false;
      sess.voiceGreetingDataUrl = payload.voiceDataUrl || sess.voiceGreetingDataUrl || '';
      postOpeningQuestionForSession(sess, true);
      var hasAnyVoice = !!(sess.voiceGreetingDataUrl || sess.localVoicePackId || sess.cloudAudioId || (sessionQuestionAudios && sessionQuestionAudios[0]));
      state.inviteArrivalMessage = hasAnyVoice
        ? (sess.partnerName + '의 따뜻한 목소리와 질문이 도착했습니다')
        : (sess.partnerName + '에게서 안부 질문이 도착했습니다');
    } else {
      state.inviteArrivalMessage = '';
      showToast('이전에 나누시던 ' + sess.partnerName + '과의 대화를 이어서 열었어요.');
    }

    if (userInitiated) {
      var firstQ = getLatestQuestionText(sess);
      if (sess.voiceGreetingDataUrl) {
        playVoiceGreetingThenQuestion(sess.voiceGreetingDataUrl, firstQ);
      } else if (sessionQuestionAudios && sessionQuestionAudios[0]) {
        playQuestionVoiceOrTts(firstQ, 0, true);
      } else if (firstQ) {
        unlockAndSpeakKorean(state.inviteArrivalMessage + '. ' + firstQ, false);
      }
    }

    switchView('chat', !isPreview);
  }

  /* ==========================================================
     서랍 메뉴 & 10주 주제 선택기
     ========================================================== */
  function countAuthorReplies(sess) {
    var msgs = (sess && sess.messages) ? sess.messages : [];
    var c = 0;
    var i;
    for (i = 0; i < msgs.length; i++) {
      if (msgs[i].sender === 'author' && !msgs[i].isUnclear) {
        c += 1;
      }
    }
    return c;
  }

  function populateWeekSelectors() {
    var targets = [$('selectWeek'), $('invWeekSelect')];
    var t, i, opt;
    for (t = 0; t < targets.length; t++) {
      var sel = targets[t];
      if (!sel) {
        continue;
      }
      sel.innerHTML = '';
      for (i = 0; i < DATA.WEEKS.length; i++) {
        var w = DATA.WEEKS[i];
        opt = doc.createElement('option');
        opt.value = String(w.week);
        opt.textContent = w.title;
        sel.appendChild(opt);
      }
    }
  }

  function updateDrawerContents() {
    /* 어머니(수신자) 링크 접속 잠금 모드에서는 자녀용·설정용 버튼을 숨겨 오조작 차단 */
    var locked = !!state.isRecipientLocked;
    $('btnGoCreatorDrawer').classList.toggle('hidden', locked);
    $('btnChangePartnerDrawer').classList.toggle('hidden', locked);
    $('drawerDemoSection').classList.toggle('hidden', locked);

    var sel = $('selectWeek');
    var list = $('drawerWeekList');
    if (sel) {
      sel.value = String(state.currentWeek);
    }
    if (list) {
      list.innerHTML = '';
      var i;
      for (i = 0; i < DATA.WEEKS.length; i++) {
        (function (w) {
          var key = makeDirectSessionKey(state.partnerName, state.authorName, w.week);
          var s = state.sessions[key];
          var cnt = s ? countAuthorReplies(s) : 0;
          var btn = doc.createElement('button');
          btn.type = 'button';
          btn.className = 'drawer-week-btn' + (w.week === state.currentWeek ? ' is-active' : '');
          btn.innerHTML = '<span>' + w.title + '</span><span>' + (cnt > 0 ? cnt + '회' : '') + '</span>';
          btn.addEventListener('click', function () {
            selectWeekAndOpenChat(w.week);
            closeDrawer();
          });
          list.appendChild(btn);
        })(DATA.WEEKS[i]);
      }
    }

    var toggleBtn = $('btnToggleAutoRead');
    if (toggleBtn) {
      toggleBtn.classList.toggle('is-on', !!state.ttsAutoRead);
      toggleBtn.setAttribute('aria-pressed', state.ttsAutoRead ? 'true' : 'false');
      toggleBtn.textContent = state.ttsAutoRead ? '🔊 새 질문 목소리 자동 읽기: 켜짐' : '🔇 새 질문 목소리 자동 읽기: 꺼짐';
    }
  }

  function selectWeekAndOpenChat(weekNum) {
    stopVoiceListening(false);
    state.currentWeek = parseInt(weekNum, 10) || 1;
    var meta = DATA.getRoleMeta(state.role);
    if (!state.partnerName) {
      state.partnerName = meta.defaultPartner;
    }
    if (!state.authorHonorific) {
      state.authorHonorific = DATA.formatHonorificCall(state.authorName || meta.defaultAuthor, state.role);
    }
    var resolvedBookName = state.authorBookName || state.authorName || state.authorHonorific;
    var key = makeDirectSessionKey(state.partnerName, resolvedBookName + '_' + state.authorHonorific, state.currentWeek);
    var sess = ensureSession(key, {
      week: state.currentWeek,
      partnerName: state.partnerName,
      authorHonorific: state.authorHonorific,
      authorName: resolvedBookName,
      authorBookName: resolvedBookName,
      role: state.role,
      avatarDataUrl: state.avatarDataUrl || state.partnerAvatar,
      partnerAvatar: state.avatarDataUrl || state.partnerAvatar
    });
    if (sess.messages.length === 0) {
      postOpeningQuestionForSession(sess, true);
    }
    var latestQ = getLatestQuestionText(sess);
    if (latestQ) {
      unlockAndSpeakKorean(latestQ, false);
    }
    switchView('chat', true);
  }

  function getSessionHonorific(sess) {
    if (!sess) {
      return '저자님';
    }
    return DATA.formatHonorificCall(sess.authorHonorific || sess.authorName || state.authorHonorific || '', sess.role);
  }

  /* ==========================================================
     화면 2: 단일 카톡방 렌더링 & 3단 깔때기 질문 진행
     ========================================================== */
  function postOpeningQuestionForSession(sess, isFirstGreeting) {
    var weekObj = DATA.getWeekByNumber(sess.week);
    var callName = getSessionHonorific(sess);
    var msgText = '';
    var stageTag = '';
    var isCustom = false;
    var customIdx = -1;

    if (sess.customQuestions && sess.customQuestions.length > 0 && sess.customIndex < sess.customQuestions.length) {
      var cq = sess.customQuestions[sess.customIndex];
      msgText = DATA.formatQuestionByRole(cq, sess.role, callName, sess.partnerName, isFirstGreeting);
      stageTag = '가족 맞춤 질문 💌 (' + (sess.customIndex + 1) + '/' + sess.customQuestions.length + ')';
      isCustom = true;
      customIdx = sess.customIndex;
    } else {
      var setObj = weekObj.sets[sess.setIndex % weekObj.sets.length];
      var stObj = setObj.stages[sess.stageIndex % setObj.stages.length];
      msgText = DATA.formatQuestionByRole(stObj.core, sess.role, callName, sess.partnerName, isFirstGreeting);
      stageTag = stObj.tag;
    }

    sess.messages.push({
      id: 'm_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      sender: 'partner',
      kind: 'question',
      stageTag: stageTag,
      isCustom: isCustom,
      customQuestionIndex: customIdx,
      text: msgText,
      time: nowTimeLabel()
    });
  }

  function renderDockMode() {
    if (isRecordingDesired) {
      $('dockVoiceIdle').classList.add('hidden');
      $('dockKeyboardMode').classList.add('hidden');
      $('dockVoiceRecording').classList.remove('hidden');
      return;
    }
    $('dockVoiceRecording').classList.add('hidden');
    if (state.inputMode === 'keyboard') {
      $('dockVoiceIdle').classList.add('hidden');
      $('dockKeyboardMode').classList.remove('hidden');
    } else {
      $('dockKeyboardMode').classList.add('hidden');
      $('dockVoiceIdle').classList.remove('hidden');
    }
  }

  function renderChatView() {
    var sess = getActiveSession();
    if (sess.messages.length === 0) {
      postOpeningQuestionForSession(sess, true);
    }

    if (sess.localVoicePackId && !sess.voiceGreetingDataUrl && (!sessionQuestionAudios || sessionQuestionAudios.length === 0)) {
      INVITE.loadLocalVoicePack(sess.localVoicePackId, function (pack) {
        if (hydrateVoicePackIntoSession(sess, pack)) {
          renderChatMessages(sess);
        }
      });
    }

    state.currentWeek = sess.week;
    state.partnerName = sess.partnerName;
    state.authorHonorific = getSessionHonorific(sess);
    state.authorName = sess.authorName;
    state.role = sess.role;

    var weekObj = DATA.getWeekByNumber(sess.week);
    $('chatCurrentWeekPill').textContent = '📚 ' + weekObj.title;
    updateHeaderTitle();

    /* 미리보기 복귀 바 */
    $('previewReturnBar').classList.toggle('hidden', !isCreatorPreviewMode);

    /* 초대 링크 도착 환영 배너 (시니어 선택지 0개 — 버튼 1개로 육성 또는 첫 질문 재생) */
    var arrivalBanner = $('inviteArrivalBanner');
    if (state.inviteArrivalMessage) {
      $('inviteArrivalText').textContent = state.inviteArrivalMessage;
      if (sess.voiceGreetingDataUrl || sess.localVoicePackId || sess.cloudAudioId || (sessionQuestionAudios && sessionQuestionAudios[0])) {
        $('inviteArrivalSub').textContent = '아래 큰 버튼을 누르시면 ' + sess.partnerName + '의 녹음된 목소리로 첫 질문이 들립니다.';
        $('btnArrivalHearFirst').textContent = '🔊 ' + sess.partnerName + ' 목소리로 첫 질문 듣기';
      } else {
        $('inviteArrivalSub').textContent = '아래 큰 버튼을 누르시면 첫 질문을 다정한 목소리로 읽어 드립니다.';
        $('btnArrivalHearFirst').textContent = '🔊 첫 질문 소리 듣기';
      }
      arrivalBanner.classList.remove('hidden');
    } else {
      arrivalBanner.classList.add('hidden');
    }

    /* 대화 횟수 -> 원고 엮기 활성화 */
    var replies = countAuthorReplies(sess);
    var weaveBtn = $('btnWeaveManuscript');
    var weaveRow = $('weaveBarRow');
    var progEl = $('turnProgressLabel');

    if (replies >= 2) {
      weaveBtn.disabled = false;
      weaveRow.classList.add('is-ready');
      progEl.textContent = '🎉 ' + replies + '번의 이야기가 모였어요! 한 편의 글로 엮어 보세요.';
    } else {
      weaveBtn.disabled = true;
      weaveRow.classList.remove('is-ready');
      progEl.textContent = '💬 대화를 2번 이상 나누면 글로 엮어드려요 (' + replies + '/2회)';
    }

    /* 가족 맞춤 질문 완주 완료 카드 */
    var doneCard = $('customDoneCard');
    if (sess.customCompleted) {
      $('customDoneTitle').textContent = '🎉 ' + sess.partnerName + DATA.josa(sess.partnerName, '이', '가') + ' 보낸 질문에 모두 답하셨어요!';
      doneCard.classList.remove('hidden');
    } else {
      doneCard.classList.add('hidden');
    }

    renderDockMode();
    renderChatMessages(sess);
    renderTvStage(sess);
  }

  function getLatestQuestionEntry(sess) {
    var msgs = (sess && sess.messages) ? sess.messages : [];
    var i;
    for (i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].sender === 'partner' && (msgs[i].kind === 'question' || msgs[i].kind === 'completion')) {
        return { msg: msgs[i], index: i };
      }
    }
    return null;
  }

  function renderTvStage(sess) {
    if (!sess) {
      return;
    }
    var weekObj = DATA.getWeekByNumber(sess.week);
    var avatarSrc = sess.avatarDataUrl || sess.partnerAvatar || state.avatarDataUrl || state.partnerAvatar || '';
    renderAvatarInto($('tvPartnerAvatar'), avatarSrc, sess.role);

    if ($('tvWeekLabel')) {
      $('tvWeekLabel').textContent = '📚 ' + weekObj.title;
    }
    if ($('tvPartnerNameLabel')) {
      $('tvPartnerNameLabel').textContent = sess.partnerName || DATA.getRoleMeta(sess.role).defaultPartner;
    }

    var latest = getLatestQuestionEntry(sess);
    if ($('tvQuestionStageTag')) {
      $('tvQuestionStageTag').textContent = (latest && latest.msg && latest.msg.stageTag) ? latest.msg.stageTag : '현재 진행 중인 질문';
    }
    if ($('tvCurrentQuestionText')) {
      $('tvCurrentQuestionText').textContent = (latest && latest.msg && latest.msg.text) ? latest.msg.text : '오늘의 이야기를 함께 시작해 보세요.';
    }

    var isFinished = !!(sess.cycleCompleted || sess.customCompleted);
    if ($('btnTvSwapQuestion')) {
      $('btnTvSwapQuestion').classList.toggle('hidden', isFinished);
    }

    var replies = countAuthorReplies(sess);
    if ($('btnTvWeaveBtn')) {
      $('btnTvWeaveBtn').disabled = replies < 2;
    }
  }

  function renderChatMessages(sess) {
    var feed = $('chatMessages');
    feed.innerHTML = '';

    var weekObj = DATA.getWeekByNumber(sess.week);
    var divider = doc.createElement('div');
    divider.className = 'chat-week-divider';
    divider.textContent = '📚 ' + weekObj.title + ' · 인터뷰어: ' + sess.partnerName;
    feed.appendChild(divider);

    /* 자녀 10초 안부 육성이 담긴 경우 언제든 다시 들을 수 있는 상단 말풍선 카드 */
    if (sess.voiceGreetingDataUrl) {
      var vRow = doc.createElement('div');
      vRow.className = 'msg-row is-partner';
      var vAv = doc.createElement('div');
      vAv.className = 'msg-avatar';
      renderAvatarInto(vAv, sess.avatarDataUrl || sess.partnerAvatar || state.avatarDataUrl || state.partnerAvatar || '', sess.role);
      vRow.appendChild(vAv);

      var vCol = doc.createElement('div');
      vCol.className = 'msg-col';
      var vName = doc.createElement('div');
      vName.className = 'msg-sender-name';
      vName.textContent = sess.partnerName;
      vCol.appendChild(vName);

      var vBtn = doc.createElement('button');
      vBtn.type = 'button';
      vBtn.className = 'btn-voice-greeting-replay';
      vBtn.textContent = '🔊 ' + sess.partnerName + '의 30초 기준 목소리(안부) 듣기';
      vBtn.addEventListener('click', function () {
        playVoiceGreetingThenQuestion(sess.voiceGreetingDataUrl, '');
      });
      vCol.appendChild(vBtn);
      vRow.appendChild(vCol);
      feed.appendChild(vRow);
    }

    var msgs = sess.messages || [];
    var i;
    for (i = 0; i < msgs.length; i++) {
      var m = msgs[i];
      var row = doc.createElement('div');
      row.className = 'msg-row ' + (m.sender === 'author' ? 'is-author' : 'is-partner');

      if (m.sender === 'partner') {
        var av = doc.createElement('div');
        av.className = 'msg-avatar';
        renderAvatarInto(av, sess.avatarDataUrl || sess.partnerAvatar || state.avatarDataUrl || state.partnerAvatar || '', sess.role);
        row.appendChild(av);
      }

      var col = doc.createElement('div');
      col.className = 'msg-col';

      if (m.sender === 'partner') {
        var sName = doc.createElement('div');
        sName.className = 'msg-sender-name';
        sName.textContent = sess.partnerName;
        col.appendChild(sName);
      }

      var bubble = doc.createElement('div');
      bubble.className = 'msg-bubble' +
        (m.kind === 'empathy' ? ' is-empathy' : '') +
        (m.kind === 'completion' || m.isCompletion ? ' is-completion' : '');

      if (m.stageTag) {
        var tagEl = doc.createElement('span');
        tagEl.className = 'msg-stage-tag' + (m.isCustom ? ' is-custom' : '');
        tagEl.textContent = m.stageTag;
        bubble.appendChild(tagEl);
        bubble.appendChild(doc.createElement('br'));
      }

      bubble.appendChild(doc.createTextNode(m.text));

      /* '오늘 이야기 완주' 말풍선 바로 내부에 [📖 지금 바로 한 편의 자서전 글로 엮기] 직통 버튼 배치 */
      if (m.kind === 'completion' || m.isCompletion) {
        var directWeaveBtn = doc.createElement('button');
        directWeaveBtn.type = 'button';
        directWeaveBtn.className = 'btn-bubble-weave-direct';
        directWeaveBtn.textContent = '📖 지금 바로 한 편의 자서전 글로 엮기';
        directWeaveBtn.addEventListener('click', function () {
          switchView('manuscript', true);
        });
        bubble.appendChild(directWeaveBtn);
      }

      col.appendChild(bubble);

      var timeEl = doc.createElement('span');
      timeEl.className = 'msg-time';
      timeEl.textContent = m.time || '';
      col.appendChild(timeEl);

      /* 완주 말풍선에는 불필요한 '다른 쉬운 질문' 버튼을 절대 표시하지 않음 */
      var isSessionFinished = !!(sess.cycleCompleted || sess.customCompleted);
      if (m.sender === 'partner' && m.kind === 'question' && !m.isCompletion) {
        (function (questionText, msgIndex, qCustomIdx) {
          var actions = doc.createElement('div');
          actions.className = 'question-thumb-actions';

          var hasRecordedVoice = (typeof qCustomIdx === 'number' && qCustomIdx >= 0 && sessionQuestionAudios && sessionQuestionAudios[qCustomIdx]);
          var replayBtn = doc.createElement('button');
          replayBtn.type = 'button';
          replayBtn.className = 'btn-thumb-replay';
          replayBtn.textContent = hasRecordedVoice ? '🔊 녹음된 실제 목소리로 듣기' : '🔊 질문 크게 다시 듣기';
          replayBtn.addEventListener('click', function () {
            playQuestionVoiceOrTts(questionText, qCustomIdx, true);
          });
          actions.appendChild(replayBtn);

          if (!isSessionFinished) {
            var swapBtn = doc.createElement('button');
            swapBtn.type = 'button';
            swapBtn.className = 'btn-thumb-swap';
            swapBtn.textContent = '🔄 다른 쉬운 질문으로 바꿀래요';
            swapBtn.addEventListener('click', function () {
              handleSwapEasierQuestion(msgIndex);
            });
            actions.appendChild(swapBtn);
          }

          col.appendChild(actions);
        })(m.text, i, typeof m.customQuestionIndex === 'number' ? m.customQuestionIndex : -1);
      }

      row.appendChild(col);
      feed.appendChild(row);
    }

    global.setTimeout(function () {
      global.scrollTo(0, doc.body.scrollHeight);
    }, 40);
  }

  /* 다른 쉬운 질문으로 교체 */
  function handleSwapEasierQuestion(targetIndex) {
    var sess = getActiveSession();
    var callName = getSessionHonorific(sess);
    var weekObj = DATA.getWeekByNumber(sess.week);
    var nextText = '';
    var nextTag = '';
    var isCustom = false;

    if (sess.customQuestions && sess.customQuestions.length > 0 && sess.customIndex + 1 < sess.customQuestions.length) {
      sess.customIndex += 1;
      nextText = DATA.formatQuestionByRole(sess.customQuestions[sess.customIndex], sess.role, callName, sess.partnerName, false);
      nextTag = '가족 맞춤 질문 💌 (' + (sess.customIndex + 1) + '/' + sess.customQuestions.length + ')';
      isCustom = true;
    } else {
      if (sess.customQuestions && sess.customQuestions.length > 0) {
        sess.customIndex = sess.customQuestions.length;
      }
      sess.setIndex = (sess.setIndex + 1) % weekObj.sets.length;
      var setObj = weekObj.sets[sess.setIndex];
      var stObj = setObj.stages[sess.stageIndex % setObj.stages.length];
      nextText = DATA.formatQuestionByRole(stObj.core, sess.role, callName, sess.partnerName, false);
      nextTag = stObj.tag + ' (다른 질문)';
    }

    var newMsg = {
      id: 'm_' + Date.now() + '_swap',
      sender: 'partner',
      kind: 'question',
      stageTag: nextTag,
      isCustom: isCustom,
      text: nextText,
      time: nowTimeLabel()
    };

    var msgs = sess.messages;
    if (typeof targetIndex === 'number' && targetIndex === msgs.length - 1 && msgs[targetIndex].kind === 'question') {
      msgs[targetIndex] = newMsg;
    } else {
      msgs.push(newMsg);
    }

    unlockAndSpeakKorean(nextText, false);
    renderChatView();
    scheduleSave();
    showToast('다른 쉬운 질문으로 바꿔 드렸어요.');
  }

  /* 저자님 답변 전송 -> 발음 오인식 보정 -> 모호 시 되묻기 / 명확 시 종합 요약 공감 -> 다음 질문 */
  function submitAuthorReply(rawText, replyMeta) {
    var text = String(rawText || '').trim();
    if (!text) {
      showToast('대답을 먼저 말씀하시거나 글자로 적어 주세요.');
      return;
    }

    var meta = replyMeta || {};
    var avgConfidence = typeof meta.avgConfidence === 'number' ? meta.avgConfidence : -1;
    var sess = getActiveSession();
    var callName = getSessionHonorific(sess);
    var currentQuestionText = getLatestQuestionText(sess);

    /* 1. 문맥 기반 발음 오인식 보정 + 전체 문장 의미 종합 분석 + 모호 발화 감지 (반드시 저자 호칭 사용) */
    var analysis = DATA.analyzeAndBuildResponse({
      answerText: text,
      role: sess.role,
      authorCallName: callName,
      questionText: currentQuestionText,
      weekNum: sess.week,
      avgConfidence: avgConfidence
    });

    var finalAuthorText = analysis.correctedText || text;
    var msgId = 'a_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    sess.messages.push({
      id: msgId,
      sender: 'author',
      kind: 'answer',
      isUnclear: !!analysis.needsClarification,
      text: finalAuthorText,
      time: nowTimeLabel()
    });

    /* 전화번호·상세 주소·주민번호 실시간 감지 */
    var piiCheck = SCRIBE.detectPersonalInfo(finalAuthorText);
    if (piiCheck.found) {
      lastPiiMsgId = msgId;
      $('piiChatAlertText').textContent = '방금 내용에 ' + piiCheck.types.join('·') + ' 정보가 들어간 것 같아요. 책이나 공유 글에는 가려 두시는 편이 안전해요.';
      $('piiChatAlert').classList.remove('hidden');
    } else {
      $('piiChatAlert').classList.add('hidden');
    }

    /* 2. 이해 불가·모호한 발화 감지 시: 아는 척 감동 금지 + 다음 질문으로 넘기지 않고 정중하게 되묻기 */
    if (analysis.needsClarification) {
      sess.messages.push({
        id: 'c_' + Date.now() + '_clarify',
        sender: 'partner',
        kind: 'empathy',
        text: analysis.empathyText,
        time: nowTimeLabel()
      });
      unlockAndSpeakKorean(analysis.empathyText, false);
      renderChatView();
      scheduleSave();
      return;
    }

    /* 3. 문장 전체 종합 요약 + 질문 주제 맞춤 따뜻한 공감 맞장구 */
    var empathyText = analysis.empathyText;
    sess.messages.push({
      id: 'e_' + Date.now() + '_emp',
      sender: 'partner',
      kind: 'empathy',
      text: empathyText,
      time: nowTimeLabel()
    });

    /* 2. 맞춤 질문 진행 중 마지막 질문에 방금 답한 경우 -> 완주 카드 표시 (기계적 점프 방지) */
    if (sess.customQuestions && sess.customQuestions.length > 0 && sess.customIndex < sess.customQuestions.length) {
      if (sess.customIndex + 1 < sess.customQuestions.length) {
        sess.customIndex += 1;
        var nextCustomQ = DATA.formatQuestionByRole(sess.customQuestions[sess.customIndex], sess.role, callName, sess.partnerName, false);
        sess.messages.push({
          id: 'q_' + Date.now() + '_next',
          sender: 'partner',
          kind: 'question',
          stageTag: '가족 맞춤 질문 💌 (' + (sess.customIndex + 1) + '/' + sess.customQuestions.length + ')',
          isCustom: true,
          customQuestionIndex: sess.customIndex,
          text: nextCustomQ,
          time: nowTimeLabel()
        });
        if (sessionQuestionAudios && sessionQuestionAudios[sess.customIndex]) {
          playQuestionVoiceOrTts(nextCustomQ, sess.customIndex, false);
        } else {
          unlockAndSpeakKorean(empathyText + ' ' + nextCustomQ, false);
        }
      } else {
        /* 맞춤 질문 전부 완주! */
        sess.customIndex = sess.customQuestions.length;
        sess.customCompleted = true;
        var doneSpeech = empathyText + ' ' + sess.partnerName + DATA.josa(sess.partnerName, '이', '가') + ' 보낸 질문에 모두 답하셨어요! 지금 한 편의 글로 엮어 보세요.';
        unlockAndSpeakKorean(doneSpeech, false);
      }
      renderChatView();
      scheduleSave();
      return;
    }

    /* 3. 일반 K-GAB 10주 3단 깔때기 질문 진행 */
    var weekObj = DATA.getWeekByNumber(sess.week);
    sess.stageIndex += 1;
    var currentSet = weekObj.sets[sess.setIndex % weekObj.sets.length];
    var nextQuestionText = '';
    var nextTag = '';

    if (sess.stageIndex < currentSet.stages.length) {
      var stObj = currentSet.stages[sess.stageIndex];
      nextQuestionText = DATA.formatQuestionByRole(stObj.core, sess.role, callName, sess.partnerName, false);
      nextTag = stObj.tag;
      sess.messages.push({
        id: 'q_' + Date.now() + '_next',
        sender: 'partner',
        kind: 'question',
        stageTag: nextTag,
        isCustom: false,
        text: nextQuestionText,
        time: nowTimeLabel()
      });
    } else {
      nextQuestionText = DATA.buildCycleClosingQuestion(sess.role, callName, weekObj);
      nextTag = '오늘 이야기 완주 ✨';
      sess.cycleCompleted = true;
      sess.setIndex = (sess.setIndex + 1) % weekObj.sets.length;
      sess.stageIndex = 0;
      sess.messages.push({
        id: 'q_' + Date.now() + '_done',
        sender: 'partner',
        kind: 'completion',
        isCompletion: true,
        stageTag: nextTag,
        isCustom: false,
        text: nextQuestionText,
        time: nowTimeLabel()
      });
    }

    unlockAndSpeakKorean(empathyText + ' ' + nextQuestionText, false);
    renderChatView();
    scheduleSave();
  }

  /* ==========================================================
     1회 터치 토글(Toggle) 음성 녹음 + 누적 이어붙이기(Append-Only)
     - committedText(확정 원고)와 interimText(인식 중 임시 문장) 완전 분리
     - 침묵으로 onend 발생 시 interimText 즉시 합산 보존 + UI 고정 + 마이크만 조용히 재시작
     ========================================================== */
  function joinTextAppendOnly(base, addition) {
    var left = String(base || '').replace(/\s+/g, ' ').trim();
    var right = String(addition || '').replace(/\s+/g, ' ').trim();
    if (!right) {
      return left;
    }
    if (!left) {
      return right;
    }
    return left + ' ' + right;
  }

  function syncVoiceDraftDisplay() {
    var ta = $('voiceDraftTextarea');
    if (!ta) {
      return;
    }
    ta.value = joinTextAppendOnly(committedText, interimText);
    ta.scrollTop = ta.scrollHeight;
  }

  function flushInterimToCommitted() {
    if (interimText && interimText.trim()) {
      committedText = joinTextAppendOnly(committedText, interimText);
      interimText = '';
      syncVoiceDraftDisplay();
    }
  }

  function clearVoiceRestartTimer() {
    if (voiceRestartTimer) {
      global.clearTimeout(voiceRestartTimer);
      voiceRestartTimer = null;
    }
  }

  function startVoiceListening() {
    stopSpeaking();
    acquireWakeLock();
    clearVoiceRestartTimer();

    var SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;

    var existing = ($('voiceDraftTextarea').value || '').trim();
    if (existing) {
      committedText = existing;
    }
    interimText = '';
    lastProcessedFinalIndex = -1;
    voiceConfidenceSum = 0;
    voiceConfidenceCount = 0;

    isRecordingDesired = true;
    renderDockMode();
    syncVoiceDraftDisplay();
    $('listeningStatusText').textContent = '🔴 말씀하고 계십니다... 다 하시면 아래 초록 버튼을 눌러주세요';
    $('listeningSubHint').textContent = '중간에 천천히 기억을 떠올리셔도 글자를 지우지 않고 기다려 드려요.';

    if (!SpeechRec) {
      $('listeningSubHint').textContent = '이 브라우저에서는 음성 받아쓰기가 제한되어 있어요. 아래 칸에 직접 쓰시거나 자판 마이크를 눌러 주세요.';
      $('voiceDraftTextarea').focus();
      return;
    }

    launchRecognitionInstance(SpeechRec);
    resetSilenceReassuranceTimer();
  }

  function resetSilenceReassuranceTimer() {
    if (voiceSilenceTimer) {
      global.clearTimeout(voiceSilenceTimer);
    }
    voiceSilenceTimer = global.setTimeout(function () {
      if (isRecordingDesired) {
        $('listeningSubHint').textContent = '천천히 기억을 떠올려 보세요, 앞서 하신 말씀을 그대로 두고 기다리고 있어요...';
      }
    }, 3500);
  }

  function quietRestartMicrophone(SpeechRec) {
    clearVoiceRestartTimer();
    if (!isRecordingDesired || isSystemAudioPlaying) {
      return;
    }
    voiceRestartTimer = global.setTimeout(function () {
      voiceRestartTimer = null;
      if (!isRecordingDesired || isSystemAudioPlaying) {
        return;
      }
      lastProcessedFinalIndex = -1;
      if (recognition) {
        try {
          recognition.start();
          return;
        } catch (eStart) {
          /* fallback below */
        }
      }
      launchRecognitionInstance(SpeechRec);
    }, 180);
  }

  function launchRecognitionInstance(SpeechRec) {
    try {
      if (recognition) {
        try {
          recognition.onresult = null;
          recognition.onerror = null;
          recognition.onend = null;
          recognition.stop();
        } catch (e0) {
          /* ignore */
        }
      }
      lastProcessedFinalIndex = -1;
      recognition = new SpeechRec();
      recognition.lang = 'ko-KR';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = function (event) {
        if (isSystemAudioPlaying) {
          return;
        }
        var newFinalChunk = '';
        var nextInterim = '';
        var i;
        for (i = event.resultIndex; i < event.results.length; i++) {
          var transcript = String(event.results[i][0].transcript || '').trim();
          if (!transcript) {
            continue;
          }
          if (event.results[i].isFinal) {
            if (i <= lastProcessedFinalIndex) {
              continue;
            }
            lastProcessedFinalIndex = i;
            if (typeof event.results[i][0].confidence === 'number' && event.results[i][0].confidence > 0) {
              voiceConfidenceSum += event.results[i][0].confidence;
              voiceConfidenceCount += 1;
            }
            newFinalChunk = joinTextAppendOnly(newFinalChunk, transcript);
          } else {
            nextInterim = joinTextAppendOnly(nextInterim, transcript);
          }
        }

        if (newFinalChunk) {
          committedText = joinTextAppendOnly(committedText, newFinalChunk);
        }
        interimText = nextInterim;
        syncVoiceDraftDisplay();
        $('listeningSubHint').textContent = '잘 듣고 있어요! 천천히 이어서 말씀하셔도 됩니다.';
        resetSilenceReassuranceTimer();
      };

      recognition.onerror = function (event) {
        var err = event && event.error ? event.error : '';
        flushInterimToCommitted();
        if (err === 'no-speech' || err === 'aborted') {
          if (isRecordingDesired) {
            $('listeningSubHint').textContent = '천천히 기억을 떠올려 보세요, 앞서 하신 말씀을 그대로 두고 기다리고 있어요...';
          }
          return;
        }
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          isRecordingDesired = false;
          clearVoiceRestartTimer();
          $('listeningSubHint').textContent = '마이크 권한이 꺼져 있어요. 권한을 켜거나 아래 칸에 이어서 적어 주세요.';
        }
      };

      recognition.onend = function () {
        flushInterimToCommitted();
        lastProcessedFinalIndex = -1;
        if (isRecordingDesired) {
          quietRestartMicrophone(SpeechRec);
        }
      };

      recognition.start();
    } catch (e) {
      $('listeningSubHint').textContent = '아래 칸에 직접 적어 보내실 수도 있어요.';
    }
  }

  function stopVoiceListening(clearText) {
    flushInterimToCommitted();
    isRecordingDesired = false;
    clearVoiceRestartTimer();
    if (voiceSilenceTimer) {
      global.clearTimeout(voiceSilenceTimer);
      voiceSilenceTimer = null;
    }
    if (recognition) {
      try {
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition.stop();
      } catch (e) {
        /* ignore */
      }
      recognition = null;
    }
    lastProcessedFinalIndex = -1;
    if (clearText) {
      committedText = '';
      interimText = '';
      $('voiceDraftTextarea').value = '';
    }
    renderDockMode();
  }

  /* ==========================================================
     화면 3: 원고 완성 · 공식 서지 표기(저자/인터뷰어) · 편지 그림 공유
     ========================================================== */
  function getEffectiveAuthorBookName(sess) {
    var typed = ($('inputAuthorBookName') ? $('inputAuthorBookName').value : '').trim();
    return typed || sess.authorBookName || sess.authorName || '저자님';
  }

  function renderManuscriptView(forceRegenerate) {
    var sess = getActiveSession();
    var weekObj = DATA.getWeekByNumber(sess.week);
    var ms = sess.manuscript;
    var bookAuthor = sess.authorBookName || sess.authorName || '저자님';

    $('msWeekBadge').textContent = weekObj.title + ' · ' + sess.partnerName + DATA.josa(sess.partnerName, '과', '와') + ' 나눈 이야기';
    $('inputAuthorBookName').value = bookAuthor;
    $('msInterviewerDisplay').textContent = sess.partnerName;
    $('btnShareKakao').textContent = '💌 ' + sess.partnerName + '에게 편지 그림·원고 바로 보내기';
    $('redPenPanel').classList.add('hidden');
    $('familyReplyPreviewBox').classList.add('hidden');
    $('postcardPreviewWrap').classList.add('hidden');

    if (forceRegenerate || !ms.text) {
      var woven = SCRIBE.weaveManuscript({
        weekObj: weekObj,
        partnerName: sess.partnerName,
        authorName: bookAuthor,
        messages: sess.messages
      });
      ms.suggestions = woven.titleSuggestions;
      if (!ms.userEditedTitle || !ms.title) {
        ms.title = woven.defaultTitle;
      }
      if (!ms.userEditedText || forceRegenerate) {
        ms.text = woven.text;
        ms.userEditedText = false;
      }
      scheduleSave();
    }

    $('inputManuscriptTitle').value = ms.title || '';
    $('textareaManuscriptBody').value = ms.text || '';
    renderTitleSuggestions(ms.suggestions || []);
    updateManuscriptCharCount();
    checkManuscriptPii();
  }

  function renderTitleSuggestions(list) {
    var wrap = $('msTitleSuggestions');
    wrap.innerHTML = '';
    if (!list || list.length === 0) {
      return;
    }
    var i;
    for (i = 0; i < list.length; i++) {
      (function (titleText) {
        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'btn-title-chip';
        btn.textContent = '✨ ' + titleText;
        btn.addEventListener('click', function () {
          var sess = getActiveSession();
          if (sess.manuscript.userEditedTitle && $('inputManuscriptTitle').value.trim() && $('inputManuscriptTitle').value.trim() !== titleText) {
            if (!global.confirm('직접 고쳐 쓰신 제목을 이 추천 제목으로 바꿀까요?')) {
              return;
            }
          }
          sess.manuscript.title = titleText;
          sess.manuscript.userEditedTitle = false;
          $('inputManuscriptTitle').value = titleText;
          scheduleSave();
          showToast('추천 제목으로 바꿨어요.');
        });
        wrap.appendChild(btn);
      })(list[i]);
    }
  }

  function updateManuscriptCharCount() {
    var text = $('textareaManuscriptBody').value || '';
    var len = text.length;
    var status = (len >= 400 && len <= 1200) ? '적정 분량 ✓' : (len < 400 ? '적정 400~1,200자' : '풍성한 분량 ✓');
    $('msCharCount').textContent = '공백 포함 ' + len + '자 · ' + status;
  }

  function checkManuscriptPii() {
    var text = $('textareaManuscriptBody').value || '';
    var check = SCRIBE.detectPersonalInfo(text);
    if (check.found) {
      $('piiMsAlertText').textContent = '원고 안에 ' + check.types.join('·') + ' 정보가 보입니다. 공유 전에 가려 두시겠어요?';
      $('piiMsAlert').classList.remove('hidden');
    } else {
      $('piiMsAlert').classList.add('hidden');
    }
  }

  function buildCurrentPostcardDataUrl() {
    var sess = getActiveSession();
    var weekObj = DATA.getWeekByNumber(sess.week);
    var title = ($('inputManuscriptTitle').value || '').trim() || (weekObj.shortTitle + ' 이야기');
    var body = ($('textareaManuscriptBody').value || '').trim();
    var bookAuthor = getEffectiveAuthorBookName(sess);

    return SCRIBE.generatePostcardImage({
      partnerName: sess.partnerName || '사랑하는 가족',
      authorName: bookAuthor,
      weekTitle: weekObj.title,
      title: title,
      body: body,
      dateStr: formatTodayKorean()
    });
  }

  /* [🖼️ 갤러리에 예쁜 편지 그림 저장] */
  function handleSavePostcardImage() {
    var body = ($('textareaManuscriptBody').value || '').trim();
    if (!body) {
      showToast('편지 그림으로 만들 이야기가 아직 비어 있어요.');
      return;
    }
    var sess = getActiveSession();
    var weekObj = DATA.getWeekByNumber(sess.week);
    var bookAuthor = getEffectiveAuthorBookName(sess);
    var dataUrl = buildCurrentPostcardDataUrl();
    if (!dataUrl) {
      showToast('편지 그림을 만드는 중 문제가 생겼어요.');
      return;
    }

    $('postcardPreviewImg').src = dataUrl;
    $('postcardPreviewWrap').classList.remove('hidden');

    try {
      var safeAuthor = String(bookAuthor).replace(/[^가-힣a-zA-Z0-9]/g, '') || '저자님';
      var a = doc.createElement('a');
      a.href = dataUrl;
      a.download = '가족편지_' + safeAuthor + '_' + weekObj.week + '주.png';
      doc.body.appendChild(a);
      a.click();
      doc.body.removeChild(a);
      showToast('예쁜 편지 그림을 저장했어요!');
    } catch (e) {
      showToast('아래 편지 그림을 길게 눌러 사진함에 저장해 주세요.');
    }
  }

  /* [💌 가족에게 편지 그림·원고 바로 보내기] — 편지 그림 PNG 파일 공유 우선 -> 전체 원고 텍스트 폴백 */
  function handleShareToKakao() {
    var sess = getActiveSession();
    var weekObj = DATA.getWeekByNumber(sess.week);
    var title = ($('inputManuscriptTitle').value || '').trim() || (weekObj.shortTitle + ' 이야기');
    var body = ($('textareaManuscriptBody').value || '').trim();
    var bookAuthor = getEffectiveAuthorBookName(sess);

    var cardText = SCRIBE.buildFamilyReplyCard({
      partnerName: sess.partnerName,
      authorName: bookAuthor,
      role: sess.role,
      weekTitle: weekObj.title,
      title: title,
      body: body
    });

    $('familyReplyPreviewText').textContent = cardText;
    $('familyReplyPreviewBox').classList.remove('hidden');

    var dataUrl = buildCurrentPostcardDataUrl();
    if (dataUrl) {
      $('postcardPreviewImg').src = dataUrl;
      $('postcardPreviewWrap').classList.remove('hidden');
    }

    if (global.navigator && global.navigator.share) {
      /* 1순위: 편지 그림 PNG 파일 + 감사 인사 동시 공유 */
      if (dataUrl && SCRIBE.dataUrlToPngFile && global.navigator.canShare) {
        var pngFile = SCRIBE.dataUrlToPngFile(dataUrl, '가족편지_' + weekObj.week + '주.png');
        if (pngFile) {
          try {
            if (global.navigator.canShare({ files: [pngFile] })) {
              global.navigator.share({
                title: '[K-GAB 가족대화] ' + title,
                text: cardText,
                files: [pngFile]
              }).then(function () {
                showToast(sess.partnerName + '에게 예쁜 편지 그림을 보냈어요!');
              }, function () {
                copyTextToClipboard(cardText, function () {
                  showToast('답장 원고 전체를 복사해 두었어요. 카톡에 바로 붙여넣기 하세요!');
                });
              });
              return;
            }
          } catch (eFile) {
            /* fallback to text share */
          }
        }
      }

      /* 2순위: 전체 원고 텍스트 공유 */
      try {
        global.navigator.share({
          title: '[K-GAB 가족대화] ' + title,
          text: cardText
        }).then(function () {
          showToast(sess.partnerName + '에게 이야기를 보냈어요!');
        }, function () {
          copyTextToClipboard(cardText, function () {
            showToast('답장 원고 전체를 복사해 두었어요. 카톡에 붙여넣기 하세요!');
          });
        });
        return;
      } catch (eText) {
        /* fallback below */
      }
    }

    copyTextToClipboard(cardText, function () {
      showToast('카카오톡에 보낼 답장 원고 전체를 복사했어요! 대화창에 붙여넣기 하세요.');
    });
  }

  function handleRunRedPen() {
    var body = $('textareaManuscriptBody').value || '';
    if (!body.trim()) {
      showToast('다듬을 원고 본문이 비어 있어요.');
      return;
    }
    var res = SCRIBE.runRedPenSurgery(body);
    lastRedPenResult = res;

    var dialectBox = $('preservedDialectBox');
    dialectBox.innerHTML = '';
    var dTitle = doc.createElement('div');
    dTitle.innerHTML = '<strong>🛡️ 지켜낸 저자님 고유의 사투리와 정겨운 입말</strong>';
    dialectBox.appendChild(dTitle);

    if (res.preservedDialects.length > 0) {
      var dDesc = doc.createElement('div');
      dDesc.textContent = '아래 정겨운 표현은 고치지 않고 저자님 목소리 그대로 살려 두었습니다:';
      dialectBox.appendChild(dDesc);
      var i;
      for (i = 0; i < res.preservedDialects.length; i++) {
        var chip = doc.createElement('span');
        chip.className = 'dialect-chip';
        chip.textContent = '"' + res.preservedDialects[i] + '"';
        dialectBox.appendChild(chip);
      }
    } else {
      var dEmpty = doc.createElement('div');
      dEmpty.textContent = '구수한 사투리나 정겨운 입말을 넣으셔도 기계적으로 고치지 않고 소중히 살려 둡니다.';
      dialectBox.appendChild(dEmpty);
    }

    var findingsWrap = $('redPenFindings');
    findingsWrap.innerHTML = '';

    if (res.findings.length === 0) {
      var cleanDiv = doc.createElement('div');
      cleanDiv.className = 'rp-clean-box';
      cleanDiv.textContent = '✅ 상투적 미화, 기계적 번역투, 허구의 수식이 보이지 않는 담백하고 진솔한 글입니다!';
      findingsWrap.appendChild(cleanDiv);
      $('btnApplyRedPen').classList.add('hidden');
    } else {
      var j;
      for (j = 0; j < res.findings.length; j++) {
        var f = res.findings[j];
        var item = doc.createElement('div');
        item.className = 'rp-item';

        var cat = doc.createElement('span');
        cat.className = 'rp-cat';
        cat.textContent = f.category;
        item.appendChild(cat);

        var diff = doc.createElement('div');
        diff.className = 'rp-diff';
        var delEl = doc.createElement('del');
        delEl.className = 'rp-del';
        delEl.textContent = f.before;
        var arrow = doc.createTextNode('  →  ');
        var insEl = doc.createElement('ins');
        insEl.className = 'rp-ins';
        insEl.textContent = f.after;
        diff.appendChild(delEl);
        diff.appendChild(arrow);
        diff.appendChild(insEl);
        item.appendChild(diff);

        var rsn = doc.createElement('div');
        rsn.style.fontSize = '0.84rem';
        rsn.style.color = '#655D54';
        rsn.style.marginTop = '4px';
        rsn.textContent = f.reason;
        item.appendChild(rsn);

        findingsWrap.appendChild(item);
      }
      $('btnApplyRedPen').classList.remove('hidden');
    }

    $('redPenPanel').classList.remove('hidden');
  }

  function handleApplyRedPen() {
    if (!lastRedPenResult || !lastRedPenResult.hasChanges) {
      return;
    }
    var sess = getActiveSession();
    if (sess.manuscript.userEditedText) {
      if (!global.confirm('직접 고쳐 쓰신 본문에 빨간 펜 다듬기 내용을 적용할까요?')) {
        return;
      }
    }
    sess.manuscript.text = lastRedPenResult.revised;
    $('textareaManuscriptBody').value = sess.manuscript.text;
    updateManuscriptCharCount();
    checkManuscriptPii();
    scheduleSave();
    $('redPenPanel').classList.add('hidden');
    showToast('빨간 펜 3단어 수술 내용을 깔끔하게 적용했어요.');
  }

  function handlePrintLargeManuscript() {
    var sess = getActiveSession();
    var weekObj = DATA.getWeekByNumber(sess.week);
    var title = ($('inputManuscriptTitle').value || '').trim() || (weekObj.shortTitle + ' 이야기');
    var body = ($('textareaManuscriptBody').value || '').trim();
    var bookAuthor = getEffectiveAuthorBookName(sess);
    if (!body) {
      showToast('인쇄할 원고 내용이 비어 있어요.');
      return;
    }
    $('printTitle').textContent = title;
    $('printWeek').textContent = weekObj.title;
    $('printAuthor').textContent = '저자: ' + bookAuthor + ' · 인터뷰어: ' + sess.partnerName;
    $('printDate').textContent = formatTodayKorean();

    var printBody = $('printBody');
    printBody.innerHTML = '';
    var paras = body.split(/\n+/);
    var i;
    for (i = 0; i < paras.length; i++) {
      var line = paras[i].trim();
      if (!line) {
        continue;
      }
      var p = doc.createElement('p');
      p.textContent = line;
      printBody.appendChild(p);
    }
    global.print();
  }

  /* ==========================================================
     공용 기기 2단계 확인 초기화 & 강사 시연 도구
     ========================================================== */
  function openResetModal() {
    closeDrawer();
    $('resetStep1').classList.remove('hidden');
    $('resetStep2').classList.add('hidden');
    $('resetModal').classList.remove('hidden');
  }

  function performFullReset() {
    stopVoiceListening(true);
    stopCreatorRecording();
    stopSpeaking();
    releaseWakeLock();
    try {
      global.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* ignore */
    }
    if (global.history && global.history.replaceState && global.location.search) {
      try {
        global.history.replaceState({}, doc.title, global.location.pathname);
      } catch (e2) {
        /* ignore */
      }
    }
    INVITE.clearAllLocalVoicePacks();
    creatorVoiceMode = 'ai_tts';
    creatorRefVoiceDataUrl = '';
    creatorRefVoiceSec = 0;
    isCreatorRecordingRef = false;
    creatorDropdownInitializedRole = '';
    creatorAvatarDataUrl = '';
    creatorQuestions = ['', '', ''];
    sessionQuestionAudios = [];
    isCreatorPreviewMode = false;
    state = createDefaultState();
    applyFontLevel('normal', false);
    applyTvMode(false, false);
    $('resetModal').classList.add('hidden');
    switchView('gate', false);
    updateAutosaveLabel('✓ 새 저자님 준비됨');
    showToast('모든 기록을 비웠습니다. 처음 화면에서 새로 시작해 보세요.');
  }

  function loadInstructorDemoSample() {
    var sample = DATA.getDemoSampleData();
    isCreatorPreviewMode = false;
    state.isRecipientLocked = false;
    state.partnerName = sample.partnerName;
    state.authorHonorific = sample.authorName;
    state.authorName = '홍길동';
    state.authorBookName = '홍길동';
    state.role = sample.role;
    state.partnerAvatar = '';
    state.currentWeek = sample.week;
    state.inviteArrivalMessage = '';

    var key = 'demo_hong_minjun_w1';
    state.sessions[key] = {
      key: key,
      week: sample.week,
      partnerName: sample.partnerName,
      authorHonorific: sample.authorName,
      authorName: '홍길동',
      authorBookName: '홍길동',
      role: sample.role,
      partnerAvatar: '',
      voiceGreetingDataUrl: '',
      setIndex: sample.setIndex,
      stageIndex: sample.stageIndex,
      customQuestions: [],
      customIndex: 0,
      customCompleted: false,
      messages: JSON.parse(JSON.stringify(sample.messages)),
      manuscript: {
        title: '',
        text: '',
        suggestions: [],
        userEditedTitle: false,
        userEditedText: false
      }
    };
    state.activeSessionKey = key;

    var det = $('instructorDemoDetails');
    if (det) {
      det.open = false;
    }
    closeDrawer();
    switchView('chat', true);
    showToast('시연용 대화(홍길동 · 시연용 손자)를 채웠어요.');
  }

  /* ==========================================================
     이벤트 바인딩 및 초기화
     ========================================================== */
  function bindEvents() {
    /* 56px 슬림 헤더 · 서랍 메뉴 · 대형 TV(16:9) 전환 */
    $('btnOpenDrawer').addEventListener('click', openDrawer);
    $('btnCloseDrawer').addEventListener('click', closeDrawer);
    $('drawerBackdrop').addEventListener('click', closeDrawer);
    $('btnCycleFont').addEventListener('click', cycleFontLevel);
    $('btnToggleTvHeader').addEventListener('click', toggleTvMode);
    $('btnToggleTvDrawer').addEventListener('click', function () {
      closeDrawer();
      toggleTvMode();
    });

    /* TV 좌측 스테이지 컨트롤 */
    $('btnTvReplayQuestion').addEventListener('click', function () {
      var sess = getActiveSession();
      var latest = getLatestQuestionEntry(sess);
      if (latest && latest.msg) {
        var cIdx = typeof latest.msg.customQuestionIndex === 'number' ? latest.msg.customQuestionIndex : -1;
        playQuestionVoiceOrTts(latest.msg.text, cIdx, true);
      }
    });

    $('btnTvSwapQuestion').addEventListener('click', function () {
      var sess = getActiveSession();
      var latest = getLatestQuestionEntry(sess);
      handleSwapEasierQuestion(latest ? latest.index : undefined);
    });

    $('btnTvWeaveBtn').addEventListener('click', function () {
      switchView('manuscript', true);
    });

    doc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        closeDrawer();
      }
    });

    doc.addEventListener('visibilitychange', function () {
      if (doc.visibilityState === 'visible' && state.view === 'chat') {
        acquireWakeLock();
      }
    });

    /* 서랍 메뉴 컨트롤 */
    $('selectWeek').addEventListener('change', function () {
      selectWeekAndOpenChat($('selectWeek').value);
      closeDrawer();
    });

    $('btnToggleAutoRead').addEventListener('click', function () {
      state.ttsAutoRead = !state.ttsAutoRead;
      if (!state.ttsAutoRead) {
        stopSpeaking();
      }
      updateDrawerContents();
      scheduleSave();
      showToast(state.ttsAutoRead ? '새 질문이 오면 목소리로 읽어 드려요.' : '목소리 자동 읽기를 껐어요.');
    });

    $('btnGoCreatorDrawer').addEventListener('click', function () {
      closeDrawer();
      switchView('creator', false);
    });

    $('btnChangePartnerDrawer').addEventListener('click', function () {
      closeDrawer();
      switchView('gate', false);
    });

    var currentFamilyLink = doc.querySelector('.drawer-link-current');
    if (currentFamilyLink) {
      currentFamilyLink.addEventListener('click', function (ev) {
        ev.preventDefault();
        closeDrawer();
      });
    }

    /* 공용 기기 2단계 초기화 */
    $('btnOpenResetModal').addEventListener('click', openResetModal);
    $('btnCloseResetModal').addEventListener('click', function () { $('resetModal').classList.add('hidden'); });
    $('btnCancelReset1').addEventListener('click', function () { $('resetModal').classList.add('hidden'); });
    $('btnCancelReset2').addEventListener('click', function () { $('resetModal').classList.add('hidden'); });
    $('btnProceedResetStep2').addEventListener('click', function () {
      $('resetStep1').classList.add('hidden');
      $('resetStep2').classList.remove('hidden');
    });
    $('btnConfirmResetFinal').addEventListener('click', performFullReset);

    /* 강사 시연 도구 */
    $('btnLoadDemoSample').addEventListener('click', loadInstructorDemoSample);
    $('btnDemoInvitePreview').addEventListener('click', function () {
      var det = $('instructorDemoDetails');
      if (det) {
        det.open = false;
      }
      closeDrawer();
      applyInviteArrival({
        inviteId: 'demo_invite_jang',
        partnerName: '장정업',
        authorHonorific: '어머니',
        authorName: '김현순',
        role: 'child',
        week: 1,
        questions: INVITE.getSampleFilialQuestions('child', '어머니')
      }, { isPreview: false, userInitiated: true });
    });

    /* 화면 0: 첫 화면 주체 2원화 게이트 */
    $('btnChooseRoleChild').addEventListener('click', function () {
      state.isRecipientLocked = false;
      isCreatorPreviewMode = false;
      switchView('creator', false);
    });

    $('btnChooseRoleParent').addEventListener('click', function () {
      state.isRecipientLocked = false;
      isCreatorPreviewMode = false;
      if (!state.role) {
        state.role = 'chronicler';
      }
      switchView('start', false);
    });

    /* 화면 1-A: 모드 2 — 소중한 분께 질문 링크 보내기 (1단계 클릭 -> 2단계 드롭다운 즉시 자동 채움 + 30초 대본 실시간 반영) */
    $('btnCreatorBackGate').addEventListener('click', function () {
      switchView('gate', false);
    });

    $('invSenderSelect').addEventListener('change', function () {
      var isCustom = $('invSenderSelect').value === '__custom__';
      $('invSenderName').classList.toggle('hidden', !isCustom);
      if (isCustom) {
        $('invSenderName').focus();
      }
      updateCreatorSentencePreview();
    });

    $('invHonorificSelect').addEventListener('change', function () {
      var isCustom = $('invHonorificSelect').value === '__custom__';
      $('invHonorificCustom').classList.toggle('hidden', !isCustom);
      if (isCustom) {
        $('invHonorificCustom').focus();
      }
      updateCreatorSentencePreview();
      renderRefVoicePanels();
    });

    $('invSenderName').addEventListener('input', updateCreatorSentencePreview);
    $('invSenderName').addEventListener('change', updateCreatorSentencePreview);
    $('invHonorificCustom').addEventListener('input', function () {
      updateCreatorSentencePreview();
      renderRefVoicePanels();
    });
    $('invHonorificCustom').addEventListener('change', function () {
      updateCreatorSentencePreview();
      renderRefVoicePanels();
    });

    var creatorRoleBtns = doc.querySelectorAll('.btn-creator-role');
    var ci;
    for (ci = 0; ci < creatorRoleBtns.length; ci++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          creatorRole = btn.getAttribute('data-role') || 'child';
          syncCreatorForm(true);
          var preset = DATA.getRoleDropdownPreset(creatorRole);
          showToast('"' + preset.defaultSender + ' → ' + preset.defaultHonorific + '" 기본 호칭을 자동으로 채워 드렸어요!');
        });
      })(creatorRoleBtns[ci]);
    }

    $('btnAddInviteQuestion').addEventListener('click', function () {
      if (creatorQuestions.length < 5) {
        creatorQuestions.push('');
        renderCreatorQuestionInputs();
      }
    });

    $('btnFillSampleInviteQ').addEventListener('click', function () {
      var chosenHonorific = getCreatorHonorificValue();
      creatorQuestions = INVITE.getSampleFilialQuestions(creatorRole, chosenHonorific);
      renderCreatorQuestionInputs();
      showToast('선택하신 호칭("' + chosenHonorific + '")에 맞춰 추천 질문 4개를 채워 드렸어요.');
    });

    /* 목소리 전달 방식 3종 선택 카드 (A: IndexedDB / B: Supabase / C: AI 기본) */
    var voiceModeBtns = doc.querySelectorAll('[data-select-voice-mode]');
    var vi;
    for (vi = 0; vi < voiceModeBtns.length; vi++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var mode = btn.getAttribute('data-select-voice-mode') || 'ai_tts';
          selectCreatorVoiceMode(mode);
        });
      })(voiceModeBtns[vi]);
    }

    $('btnStartLocalVoiceChat').addEventListener('click', startLocalIndexedDbConversation);
    $('btnAttachVoiceFile').addEventListener('click', handleAttachRecordedVoiceFile);

    /* 관리자 전용 숨김 설정 (서랍 하단 버전 텍스트 5회 연속 탭) */
    $('drawerVersionTap').addEventListener('click', function () {
      adminTapCount += 1;
      if (adminTapTimer) {
        global.clearTimeout(adminTapTimer);
      }
      adminTapTimer = global.setTimeout(function () {
        adminTapCount = 0;
        adminTapTimer = null;
      }, 3000);
      if (adminTapCount >= 5) {
        adminTapCount = 0;
        if (adminTapTimer) {
          global.clearTimeout(adminTapTimer);
          adminTapTimer = null;
        }
        openAdminConfigModal();
      }
    });

    $('btnCloseAdminModal').addEventListener('click', closeAdminConfigModal);

    $('btnSaveSupabaseCfg').addEventListener('click', function () {
      var saved = INVITE.saveSupabaseConfig({
        url: $('inputSupabaseUrl').value,
        anonKey: $('inputSupabaseAnonKey').value,
        bucket: $('inputSupabaseBucket').value
      });
      if (saved.url && saved.anonKey) {
        closeAdminConfigModal();
        showToast('⚙️ 관리자 공용 음성 저장소 연결 설정을 저장했어요.');
      } else {
        showToast('URL과 Anon Key를 모두 입력하거나 [연결 해제]를 눌러 주세요.');
      }
    });

    $('btnClearSupabaseCfg').addEventListener('click', function () {
      INVITE.saveSupabaseConfig({ url: '', anonKey: '', bucket: 'kgab-voice-notes' });
      $('inputSupabaseUrl').value = '';
      $('inputSupabaseAnonKey').value = '';
      $('inputSupabaseBucket').value = 'kgab-voice-notes';
      closeAdminConfigModal();
      showToast('공용 저장소 연결을 해제하고 기본 무설정 모드로 복귀했어요.');
    });

    $('inputCreatorPhoto').addEventListener('change', function (ev) {
      var files = ev.target.files;
      var picked = (files && files[0]) ? files[0] : null;
      ev.target.value = '';
      if (picked) {
        compressPhotoFile(picked, function (dataUrl) {
          applyUploadedAvatar(dataUrl);
          showToast('📷 상대방 사진이 가볍게 압축되어 등록되었어요!');
        });
      }
    });

    $('btnCreatorRemovePhoto').addEventListener('click', clearUploadedAvatar);

    $('btnSendInviteKakao').addEventListener('click', function () {
      finishCreatorShare('share');
    });

    $('btnPreviewInviteLink').addEventListener('click', function () {
      var payload = collectCreatorPayload();
      if (!payload) {
        return;
      }
      applyInviteArrival(payload, { isPreview: true, userInitiated: true });
    });

    /* 화면 1-B: 모드 1 — 내가 직접 내 자서전 쓰기 (대화 호칭 · 책 표지 성함 완전 분리, 덮어쓰기 금지!) */
    $('btnStartBackGate').addEventListener('click', function () {
      switchView('gate', false);
    });

    function syncSelfAuthorInputsToState() {
      updatePartnerParticle();
      state.partnerName = ($('inputPartnerName').value || '').trim();
      state.authorHonorific = ($('inputAuthorHonorific') ? $('inputAuthorHonorific').value : '').trim();
      state.authorName = ($('inputAuthorName').value || '').trim();
      state.authorBookName = state.authorName || state.authorHonorific;
      renderAvatarInto($('startAvatarPreview'), state.avatarDataUrl || state.partnerAvatar, state.role);
      scheduleSave();
    }

    $('inputPartnerName').addEventListener('input', syncSelfAuthorInputsToState);
    $('inputPartnerName').addEventListener('change', syncSelfAuthorInputsToState);
    if ($('inputAuthorHonorific')) {
      $('inputAuthorHonorific').addEventListener('input', syncSelfAuthorInputsToState);
      $('inputAuthorHonorific').addEventListener('change', syncSelfAuthorInputsToState);
    }
    $('inputAuthorName').addEventListener('input', syncSelfAuthorInputsToState);
    $('inputAuthorName').addEventListener('change', syncSelfAuthorInputsToState);

    var presetBtns = doc.querySelectorAll('.btn-preset');
    var i;
    for (i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var nextRole = btn.getAttribute('data-role') || 'chronicler';
          var nextLabel = btn.getAttribute('data-label') || DATA.getRoleMeta(nextRole).defaultPartner;
          /* 현재 입력창의 DOM value를 최우선 보존하고, 오직 말투(role)만 변경! */
          state.partnerName = ($('inputPartnerName').value || '').trim();
          state.authorHonorific = ($('inputAuthorHonorific') ? $('inputAuthorHonorific').value : '').trim();
          state.authorName = ($('inputAuthorName').value || '').trim();
          state.authorBookName = state.authorName || state.authorHonorific;
          state.role = nextRole;
          syncStartFormFromState();
          saveStateImmediately();
          showToast(nextLabel + ' 말투로 바꿨어요. 적어 두신 호칭과 성함은 그대로 유지됩니다.');
        });
      })(presetBtns[i]);
    }

    $('inputPartnerPhoto').addEventListener('change', function (ev) {
      var files = ev.target.files;
      var picked = (files && files[0]) ? files[0] : null;
      ev.target.value = '';
      if (picked) {
        compressPhotoFile(picked, function (dataUrl) {
          applyUploadedAvatar(dataUrl);
          showToast('📷 상대방 사진이 등록되었어요! 대화방 말풍선에도 함께 표시됩니다.');
        });
      }
    });

    $('btnRemovePhoto').addEventListener('click', clearUploadedAvatar);

    $('btnStartChat').addEventListener('click', startConversationFromForm);

    /* 화면 2: 대화방 & 모바일 엄지 하단 바 */
    $('btnReturnToCreator').addEventListener('click', function () {
      isCreatorPreviewMode = false;
      switchView('creator', false);
    });

    $('btnArrivalHearFirst').addEventListener('click', function () {
      var sess = getActiveSession();
      var q = getLatestQuestionText(sess);
      if (sess.voiceGreetingDataUrl) {
        playVoiceGreetingThenQuestion(sess.voiceGreetingDataUrl, q);
      } else if (sessionQuestionAudios && sessionQuestionAudios[0]) {
        playQuestionVoiceOrTts(q, 0, true);
      } else {
        unlockAndSpeakKorean(state.inviteArrivalMessage + '. ' + q, true);
      }
      state.inviteArrivalMessage = '';
      $('inviteArrivalBanner').classList.add('hidden');
      scheduleSave();
    });

    $('btnWeaveManuscript').addEventListener('click', function () {
      switchView('manuscript', true);
    });

    $('btnCustomDoneWeave').addEventListener('click', function () {
      switchView('manuscript', true);
    });

    $('btnCustomDoneMore').addEventListener('click', function () {
      var sess = getActiveSession();
      sess.customCompleted = false;
      sess.stageIndex = 0;
      postOpeningQuestionForSession(sess, false);
      var q = getLatestQuestionText(sess);
      if (q) {
        unlockAndSpeakKorean(q, false);
      }
      renderChatView();
      scheduleSave();
    });

    $('btnMaskChatPii').addEventListener('click', function () {
      var sess = getActiveSession();
      var k;
      for (k = 0; k < sess.messages.length; k++) {
        if (sess.messages[k].id === lastPiiMsgId) {
          sess.messages[k].text = SCRIBE.maskPersonalInfo(sess.messages[k].text);
          break;
        }
      }
      $('piiChatAlert').classList.add('hidden');
      renderChatMessages(sess);
      scheduleSave();
      showToast('개인정보를 안전하게 가렸어요.');
    });
    $('btnDismissChatPii').addEventListener('click', function () {
      $('piiChatAlert').classList.add('hidden');
    });

    /* 80% 말하기 버튼(1회 터치 토글) + 20% 자판 전환 */
    $('btnStartVoice').addEventListener('click', function () {
      startVoiceListening();
    });

    $('btnSwitchToKeyboard').addEventListener('click', function () {
      stopVoiceListening(false);
      state.inputMode = 'keyboard';
      renderDockMode();
      scheduleSave();
      $('inputChatText').focus();
    });

    $('btnBackToVoice').addEventListener('click', function () {
      state.inputMode = 'voice';
      renderDockMode();
      scheduleSave();
    });

    $('voiceDraftTextarea').addEventListener('input', function () {
      committedText = ($('voiceDraftTextarea').value || '').trim();
      interimText = '';
    });

    $('btnVoiceCancel').addEventListener('click', function () {
      stopVoiceListening(true);
    });

    $('btnVoiceSend').addEventListener('click', function () {
      flushInterimToCommitted();
      var avgConf = voiceConfidenceCount > 0 ? (voiceConfidenceSum / voiceConfidenceCount) : -1;
      var spoken = (committedText || ($('voiceDraftTextarea').value || '').trim()).trim();
      stopVoiceListening(true);
      voiceConfidenceSum = 0;
      voiceConfidenceCount = 0;
      if (spoken) {
        submitAuthorReply(spoken, { avgConfidence: avgConf });
      } else {
        showToast('전송할 말씀이 아직 비어 있어요.');
      }
    });

    $('btnSendText').addEventListener('click', function () {
      var val = ($('inputChatText').value || '').trim();
      if (!val) {
        $('inputChatText').focus();
        return;
      }
      $('inputChatText').value = '';
      submitAuthorReply(val);
    });

    $('inputChatText').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) {
        ev.preventDefault();
        $('btnSendText').click();
      }
    });

    /* 화면 3: 완성 원고 · 서지 주체 표기 · 빨간 펜 수술 · 편지 그림 공유 */
    $('btnBackToChat').addEventListener('click', function () {
      switchView('chat', true);
    });

    $('inputAuthorBookName').addEventListener('input', function () {
      var sess = getActiveSession();
      sess.authorBookName = $('inputAuthorBookName').value.trim() || sess.authorName;
      state.authorBookName = sess.authorBookName;
      scheduleSave();
    });

    $('btnSavePostcard').addEventListener('click', handleSavePostcardImage);
    $('btnClosePostcard').addEventListener('click', function () {
      $('postcardPreviewWrap').classList.add('hidden');
    });
    $('btnShareKakao').addEventListener('click', handleShareToKakao);
    $('btnCloseReplyPreview').addEventListener('click', function () {
      $('familyReplyPreviewBox').classList.add('hidden');
    });

    $('inputManuscriptTitle').addEventListener('input', function () {
      var sess = getActiveSession();
      sess.manuscript.title = $('inputManuscriptTitle').value;
      sess.manuscript.userEditedTitle = true;
      scheduleSave();
    });

    $('textareaManuscriptBody').addEventListener('input', function () {
      var sess = getActiveSession();
      sess.manuscript.text = $('textareaManuscriptBody').value;
      sess.manuscript.userEditedText = true;
      updateManuscriptCharCount();
      checkManuscriptPii();
      scheduleSave();
    });

    $('btnRegenerateMs').addEventListener('click', function () {
      var sess = getActiveSession();
      if (sess.manuscript.userEditedText) {
        if (!global.confirm('직접 고쳐 쓰신 원고가 있어요. 최신 대화 내용으로 새로 다시 엮을까요?')) {
          return;
        }
      }
      renderManuscriptView(true);
      showToast('최신 대화로 원고를 새로 엮었어요.');
    });

    $('btnRunRedPen').addEventListener('click', handleRunRedPen);
    $('btnApplyRedPen').addEventListener('click', handleApplyRedPen);
    $('btnCloseRedPen').addEventListener('click', function () {
      $('redPenPanel').classList.add('hidden');
    });

    $('btnMaskMsPii').addEventListener('click', function () {
      var sess = getActiveSession();
      sess.manuscript.text = SCRIBE.maskPersonalInfo($('textareaManuscriptBody').value);
      $('textareaManuscriptBody').value = sess.manuscript.text;
      $('piiMsAlert').classList.add('hidden');
      updateManuscriptCharCount();
      scheduleSave();
      showToast('원고 속 개인정보를 안전하게 가렸어요.');
    });
    $('btnDismissMsPii').addEventListener('click', function () {
      $('piiMsAlert').classList.add('hidden');
    });

    $('btnCopyFullManuscript').addEventListener('click', function () {
      var sess = getActiveSession();
      var weekObj = DATA.getWeekByNumber(sess.week);
      var title = ($('inputManuscriptTitle').value || '').trim();
      var body = ($('textareaManuscriptBody').value || '').trim();
      var bookAuthor = getEffectiveAuthorBookName(sess);
      var full = '[' + weekObj.title + '] ' + title + '\n' +
        '저자: ' + bookAuthor + ' · 인터뷰어: ' + sess.partnerName + '\n\n' +
        body;
      copyTextToClipboard(full, function () {
        showToast('완성된 원고 전체를 복사했어요!');
      });
    });

    $('btnPrintLarge').addEventListener('click', handlePrintLargeManuscript);
  }

  function initApp() {
    populateWeekSelectors();
    initKakaoDetector();
    loadSavedState();
    applyFontLevel(state.fontLevel, false);
    applyTvMode(state.tvMode, false);
    bindEvents();

    /* 1. 클라우드 보관함 초대 링크 (?id=...) 접속 시 분기 생략 -> 즉시 대화방 */
    var cloudId = INVITE.getCloudInviteIdFromLocation();
    if (cloudId) {
      showToast('가족이 보낸 안부 목소리와 질문을 불러오는 중이에요…');
      INVITE.fetchInviteFromCloud(cloudId, function (payload) {
        applyInviteArrival(payload, { isPreview: false, userInitiated: false });
      }, function (errMsg) {
        showToast(errMsg || '초대 정보를 찾지 못해 첫 화면을 열었어요.');
        switchView('gate', false);
      });
      return;
    }

    /* 2. 무서버 초대 링크 (?invite=...) 접속 시 분기 생략 -> 즉시 대화방 */
    var invitePayload = INVITE.parseInviteFromLocation();
    if (invitePayload) {
      applyInviteArrival(invitePayload, { isPreview: false, userInitiated: false });
      return;
    }

    /* 3. 저장된 진행 화면 복원 또는 2원화 역할 선택 게이트 표시 */
    if ((state.view === 'chat' || state.view === 'manuscript') && state.activeSessionKey && state.sessions[state.activeSessionKey]) {
      switchView(state.view, false);
    } else if (state.view === 'creator') {
      switchView('creator', false);
    } else if (state.view === 'start') {
      switchView('start', false);
    } else {
      switchView('gate', false);
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window, document);
