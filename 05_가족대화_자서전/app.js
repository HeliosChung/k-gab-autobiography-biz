/* ==========================================================
   K-GAB 가족대화 자서전 — 모바일 HCD 완전체 메인 컨트롤러
   - 56px 1줄 헤더 & 통합 서랍 메뉴
   - iOS Safari / Android Chrome 음성 출력(speechSynthesis) 즉시 잠금 해제
   - Screen Wake Lock API (구술 중 화면 꺼짐 방지)
   - 1회 터치 녹음 전환(Toggle) & 3~5초 침묵 인내 대기
   - Canvas 편지 그림 저장 & 모바일 기본 공유(Web Share)
   - 0.5초 단위 localStorage(kgab_family_talk_v1) 자동 저장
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

  /* 음성 받아쓰기(1회 터치 토글 · 누적 이어붙이기 Append-Only 버퍼) 런타임 */
  var recognition = null;
  var isRecordingDesired = false;
  var committedText = '';
  var interimText = '';
  var lastProcessedFinalIndex = -1;
  var voiceSilenceTimer = null;
  var voiceRestartTimer = null;

  /* Screen Wake Lock 핸들 */
  var wakeLockSentinel = null;

  function createDefaultState() {
    return {
      view: 'start', /* 'start' | 'chat' | 'manuscript' */
      fontLevel: 'normal', /* 'normal' | 'large' | 'xlarge' */
      inputMode: 'voice', /* 'voice' | 'keyboard' */
      ttsAutoRead: true,
      partnerName: '',
      authorName: '',
      role: 'grandchild',
      partnerAvatar: '',
      currentWeek: 1,
      inviteArrivalMessage: '',
      weeks: {}
    };
  }

  function ensureWeekState(weekNum) {
    var key = String(parseInt(weekNum, 10) || 1);
    if (!state.weeks[key]) {
      state.weeks[key] = {
        setIndex: 0,
        stageIndex: 0,
        customQuestions: [],
        customIndex: 0,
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
    if (!state.weeks[key].manuscript) {
      state.weeks[key].manuscript = {
        title: '',
        text: '',
        suggestions: [],
        userEditedTitle: false,
        userEditedText: false
      };
    }
    return state.weeks[key];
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
    }, 2800);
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
      state.view = parsed.view || 'start';
      if (parsed.fontLevel && FONT_LABELS[parsed.fontLevel]) {
        state.fontLevel = parsed.fontLevel;
      } else if (parsed.zoom && parsed.zoom >= 200) {
        state.fontLevel = 'xlarge';
      } else if (parsed.zoom && parsed.zoom >= 130) {
        state.fontLevel = 'large';
      }
      state.inputMode = parsed.inputMode === 'keyboard' ? 'keyboard' : 'voice';
      state.ttsAutoRead = typeof parsed.ttsAutoRead === 'boolean' ? parsed.ttsAutoRead : true;
      state.partnerName = parsed.partnerName || '';
      state.authorName = parsed.authorName || '';
      state.role = parsed.role || 'grandchild';
      state.partnerAvatar = parsed.partnerAvatar || '';
      state.currentWeek = parseInt(parsed.currentWeek, 10) || 1;
      state.inviteArrivalMessage = parsed.inviteArrivalMessage || '';
      state.weeks = parsed.weeks && typeof parsed.weeks === 'object' ? parsed.weeks : {};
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
     통합 서랍 메뉴 ([☰ 메뉴]) 열기·닫기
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
    if (state.view === 'start') {
      el.textContent = '가족대화 자서전';
    } else {
      el.textContent = state.partnerName || DATA.getRoleMeta(state.role).defaultPartner;
    }
  }

  /* ==========================================================
     카카오톡 인앱 브라우저 감지 배너
     ========================================================== */
  function initKakaoDetector() {
    var ua = (global.navigator && global.navigator.userAgent) ? global.navigator.userAgent : '';
    var banner = $('kakaoBanner');
    if (/KAKAOTALK/i.test(ua) && banner) {
      banner.classList.remove('hidden');
    }

    $('btnOpenExternalBrowser').addEventListener('click', function () {
      var currentUrl = global.location.href;
      if (/Android/i.test(ua)) {
        var noProto = currentUrl.replace(/^https?:\/\//i, '');
        global.location.href = 'intent://' + noProto + '#Intent;scheme=https;package=com.android.chrome;end';
      } else {
        showToast('화면 오른쪽 아래 점 세 개(⋮) → 사파리로 열기를 눌러 주세요.');
      }
    });

    $('btnDismissKakao').addEventListener('click', function () {
      if (banner) {
        banner.classList.add('hidden');
      }
    });
  }

  /* ==========================================================
     모바일 음성 출력(speechSynthesis) 잠금 해제 & 0.92배속 낭독
     ========================================================== */
  function stopSpeaking() {
    if (global.speechSynthesis && global.speechSynthesis.cancel) {
      try {
        global.speechSynthesis.cancel();
      } catch (e) {
        /* ignore */
      }
    }
  }

  function cleanSpeechText(text) {
    return String(text || '')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/[📖💬💌🔊🎙️⌨️🔄✨💛😊👦👩🔴✅]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* 사용자 터치 직후 동기적으로 호출해 iOS Safari / Android Chrome 음성 잠금 해제 */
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
      var utter = new global.SpeechSynthesisUtterance(clean);
      utter.lang = 'ko-KR';
      utter.rate = 0.92;
      utter.pitch = 1.02;
      utter.volume = 1.0;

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
      /* ignore */
    }
  }

  function getLatestQuestionText(ws) {
    var msgs = (ws && ws.messages) ? ws.messages : [];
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
    state.view = nextView;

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
     화면 1: 극단적으로 단순화된 첫 시작 화면
     ========================================================== */
  function renderAvatarInto(el, avatarDataUrl, role) {
    if (!el) {
      return;
    }
    el.innerHTML = '';
    if (avatarDataUrl) {
      var img = doc.createElement('img');
      img.src = avatarDataUrl;
      img.alt = '상대방 사진';
      el.appendChild(img);
    } else {
      el.textContent = DATA.getRoleMeta(role).emoji;
    }
  }

  function updatePartnerParticle() {
    var val = ($('inputPartnerName').value || '').trim();
    var p = $('partnerParticle');
    if (p) {
      p.textContent = val ? DATA.josa(val, '이', '가') : '가';
    }
  }

  function syncStartFormFromState() {
    $('inputPartnerName').value = state.partnerName || '';
    $('inputAuthorName').value = state.authorName || '';
    updatePartnerParticle();

    var btns = doc.querySelectorAll('.btn-preset');
    var i;
    for (i = 0; i < btns.length; i++) {
      var r = btns[i].getAttribute('data-role');
      btns[i].classList.toggle('is-selected', r === state.role);
    }

    renderAvatarInto($('startAvatarPreview'), state.partnerAvatar, state.role);
    $('btnRemovePhoto').classList.toggle('hidden', !state.partnerAvatar);
  }

  function handlePartnerPhotoUpload(file) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) {
      showToast('사진 파일을 선택해 주세요.');
      return;
    }
    var reader = new global.FileReader();
    reader.onload = function (ev) {
      var img = new global.Image();
      img.onload = function () {
        var size = 160;
        var canvas = doc.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext('2d');
        var minSide = Math.min(img.width, img.height);
        var sx = (img.width - minSide) / 2;
        var sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        try {
          state.partnerAvatar = canvas.toDataURL('image/jpeg', 0.82);
          renderAvatarInto($('startAvatarPreview'), state.partnerAvatar, state.role);
          $('btnRemovePhoto').classList.remove('hidden');
          scheduleSave();
          showToast('상대방 사진이 등록되었어요.');
        } catch (e) {
          showToast('사진을 처리하는 중 문제가 생겼어요.');
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  /* [💬 대화 시작하기] 클릭 시 iOS/Android 음성 잠금 즉시 해제 + 첫 질문 바로 낭독 */
  function startConversationFromForm() {
    var typedPartner = ($('inputPartnerName').value || '').trim();
    var typedAuthor = ($('inputAuthorName').value || '').trim();
    var meta = DATA.getRoleMeta(state.role);

    if (typedPartner) {
      state.role = DATA.detectRoleFromName(typedPartner, state.role);
      meta = DATA.getRoleMeta(state.role);
      state.partnerName = typedPartner;
    } else {
      state.partnerName = meta.defaultPartner;
    }

    state.authorName = typedAuthor || meta.defaultAuthor;
    state.inviteArrivalMessage = '';

    var ws = ensureWeekState(state.currentWeek);
    if (!ws.messages || ws.messages.length === 0) {
      postOpeningQuestionForWeek(state.currentWeek, true);
    }

    var firstQ = getLatestQuestionText(ws);
    /* 사용자 클릭 이벤트 콜스택 안에서 동기 호출하여 모바일 브라우저 음성 잠금 자동 해제 */
    if (firstQ) {
      unlockAndSpeakKorean(firstQ, false);
    }

    switchView('chat', true);
  }

  /* ==========================================================
     서랍 메뉴 & 10주 주제 선택기
     ========================================================== */
  function countAuthorReplies(ws) {
    var msgs = (ws && ws.messages) ? ws.messages : [];
    var c = 0;
    var i;
    for (i = 0; i < msgs.length; i++) {
      if (msgs[i].sender === 'author') {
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
          var ws = state.weeks[String(w.week)];
          var cnt = ws ? countAuthorReplies(ws) : 0;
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
    if (!state.partnerName) {
      var meta = DATA.getRoleMeta(state.role);
      state.partnerName = meta.defaultPartner;
      state.authorName = state.authorName || meta.defaultAuthor;
    }
    var ws = ensureWeekState(state.currentWeek);
    if (ws.messages.length === 0) {
      postOpeningQuestionForWeek(state.currentWeek, true);
    }
    var latestQ = getLatestQuestionText(ws);
    if (latestQ) {
      unlockAndSpeakKorean(latestQ, false);
    }
    switchView('chat', true);
  }

  /* ==========================================================
     화면 2: 단일 카톡방 렌더링 & 3단 깔때기 질문 진행
     ========================================================== */
  function postOpeningQuestionForWeek(weekNum, isFirstGreeting) {
    var ws = ensureWeekState(weekNum);
    var weekObj = DATA.getWeekByNumber(weekNum);
    var msgText = '';
    var stageTag = '';
    var isCustom = false;

    if (ws.customQuestions && ws.customQuestions.length > 0 && ws.customIndex < ws.customQuestions.length) {
      var cq = ws.customQuestions[ws.customIndex];
      msgText = DATA.formatQuestionByRole(cq, state.role, state.authorName, state.partnerName, isFirstGreeting);
      stageTag = '가족 맞춤 질문 💌 (' + (ws.customIndex + 1) + '/' + ws.customQuestions.length + ')';
      isCustom = true;
    } else {
      var setObj = weekObj.sets[ws.setIndex % weekObj.sets.length];
      var stObj = setObj.stages[ws.stageIndex % setObj.stages.length];
      msgText = DATA.formatQuestionByRole(stObj.core, state.role, state.authorName, state.partnerName, isFirstGreeting);
      stageTag = stObj.tag;
    }

    ws.messages.push({
      id: 'm_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      sender: 'partner',
      kind: 'question',
      stageTag: stageTag,
      isCustom: isCustom,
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
    var ws = ensureWeekState(state.currentWeek);
    if (ws.messages.length === 0) {
      postOpeningQuestionForWeek(state.currentWeek, true);
    }

    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    $('chatCurrentWeekPill').textContent = '📚 ' + weekObj.title;
    updateHeaderTitle();

    /* 초대 링크 도착 환영 배너 */
    var arrivalBanner = $('inviteArrivalBanner');
    if (state.inviteArrivalMessage) {
      $('inviteArrivalText').textContent = state.inviteArrivalMessage;
      arrivalBanner.classList.remove('hidden');
    } else {
      arrivalBanner.classList.add('hidden');
    }

    /* 대화 횟수 -> 원고 엮기 활성화 */
    var replies = countAuthorReplies(ws);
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

    renderDockMode();
    renderChatMessages(ws);
  }

  function renderChatMessages(ws) {
    var feed = $('chatMessages');
    feed.innerHTML = '';

    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var divider = doc.createElement('div');
    divider.className = 'chat-week-divider';
    divider.textContent = '📚 ' + weekObj.title + ' · ' + weekObj.subtitle;
    feed.appendChild(divider);

    var msgs = ws.messages || [];
    var i;
    for (i = 0; i < msgs.length; i++) {
      var m = msgs[i];
      var row = doc.createElement('div');
      row.className = 'msg-row ' + (m.sender === 'author' ? 'is-author' : 'is-partner');

      if (m.sender === 'partner') {
        var av = doc.createElement('div');
        av.className = 'msg-avatar';
        renderAvatarInto(av, state.partnerAvatar, state.role);
        row.appendChild(av);
      }

      var col = doc.createElement('div');
      col.className = 'msg-col';

      if (m.sender === 'partner') {
        var sName = doc.createElement('div');
        sName.className = 'msg-sender-name';
        sName.textContent = state.partnerName || DATA.getRoleMeta(state.role).defaultPartner;
        col.appendChild(sName);
      }

      var bubble = doc.createElement('div');
      bubble.className = 'msg-bubble' + (m.kind === 'empathy' ? ' is-empathy' : '');

      if (m.stageTag) {
        var tagEl = doc.createElement('span');
        tagEl.className = 'msg-stage-tag' + (m.isCustom ? ' is-custom' : '');
        tagEl.textContent = m.stageTag;
        bubble.appendChild(tagEl);
        bubble.appendChild(doc.createElement('br'));
      }

      bubble.appendChild(doc.createTextNode(m.text));
      col.appendChild(bubble);

      var timeEl = doc.createElement('span');
      timeEl.className = 'msg-time';
      timeEl.textContent = m.time || '';
      col.appendChild(timeEl);

      /* 각 질문 말풍선 바로 아래 엄지손가락 버튼 2종: [🔊 질문 크게 다시 듣기] + [🔄 다른 쉬운 질문으로 바꿀래요] */
      if (m.sender === 'partner' && m.kind === 'question') {
        (function (questionText, msgIndex) {
          var actions = doc.createElement('div');
          actions.className = 'question-thumb-actions';

          var replayBtn = doc.createElement('button');
          replayBtn.type = 'button';
          replayBtn.className = 'btn-thumb-replay';
          replayBtn.textContent = '🔊 질문 크게 다시 듣기';
          replayBtn.addEventListener('click', function () {
            unlockAndSpeakKorean(questionText, true);
          });
          actions.appendChild(replayBtn);

          var swapBtn = doc.createElement('button');
          swapBtn.type = 'button';
          swapBtn.className = 'btn-thumb-swap';
          swapBtn.textContent = '🔄 다른 쉬운 질문으로 바꿀래요';
          swapBtn.addEventListener('click', function () {
            handleSwapEasierQuestion(msgIndex);
          });
          actions.appendChild(swapBtn);

          col.appendChild(actions);
        })(m.text, i);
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
    var ws = ensureWeekState(state.currentWeek);
    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var nextText = '';
    var nextTag = '';
    var isCustom = false;

    if (ws.customQuestions && ws.customQuestions.length > 0 && ws.customIndex + 1 < ws.customQuestions.length) {
      ws.customIndex += 1;
      nextText = DATA.formatQuestionByRole(ws.customQuestions[ws.customIndex], state.role, state.authorName, state.partnerName, false);
      nextTag = '가족 맞춤 질문 💌 (' + (ws.customIndex + 1) + '/' + ws.customQuestions.length + ')';
      isCustom = true;
    } else {
      if (ws.customQuestions && ws.customQuestions.length > 0) {
        ws.customIndex = ws.customQuestions.length;
      }
      ws.setIndex = (ws.setIndex + 1) % weekObj.sets.length;
      var setObj = weekObj.sets[ws.setIndex];
      var stObj = setObj.stages[ws.stageIndex % setObj.stages.length];
      nextText = DATA.formatQuestionByRole(stObj.core, state.role, state.authorName, state.partnerName, false);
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

    var msgs = ws.messages;
    if (typeof targetIndex === 'number' && targetIndex === msgs.length - 1 && msgs[targetIndex].kind === 'question') {
      msgs[targetIndex] = newMsg;
    } else {
      msgs.push(newMsg);
    }

    /* 사용자 터치 직후 즉시 낭독 */
    unlockAndSpeakKorean(nextText, false);
    renderChatView();
    scheduleSave();
    showToast('다른 쉬운 질문으로 바꿔 드렸어요.');
  }

  /* 저자님 답변 전송 -> 핵심 단어 공감 맞장구 -> 다음 질문 -> 자동 낭독 */
  function submitAuthorReply(rawText) {
    var text = String(rawText || '').trim();
    if (!text) {
      showToast('대답을 먼저 말씀하시거나 글자로 적어 주세요.');
      return;
    }

    var ws = ensureWeekState(state.currentWeek);
    var msgId = 'a_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
    ws.messages.push({
      id: msgId,
      sender: 'author',
      kind: 'answer',
      text: text,
      time: nowTimeLabel()
    });

    /* 전화번호·상세 주소·주민번호 실시간 감지 */
    var piiCheck = SCRIBE.detectPersonalInfo(text);
    if (piiCheck.found) {
      lastPiiMsgId = msgId;
      $('piiChatAlertText').textContent = '방금 내용에 ' + piiCheck.types.join('·') + ' 정보가 들어간 것 같아요. 책이나 공유 글에는 가려 두시는 편이 안전해요.';
      $('piiChatAlert').classList.remove('hidden');
    } else {
      $('piiChatAlert').classList.add('hidden');
    }

    /* 1. 핵심 단어 인용 따뜻한 공감 맞장구 말풍선 */
    var turns = countAuthorReplies(ws);
    var empathyText = DATA.buildEmpathyBubble(text, state.role, state.authorName, turns - 1);
    ws.messages.push({
      id: 'e_' + Date.now() + '_emp',
      sender: 'partner',
      kind: 'empathy',
      text: empathyText,
      time: nowTimeLabel()
    });

    /* 2. 다음 3단 깔때기 질문 */
    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var nextQuestionText = '';
    var nextTag = '';
    var isCustom = false;

    if (ws.customQuestions && ws.customQuestions.length > 0 && ws.customIndex + 1 < ws.customQuestions.length) {
      ws.customIndex += 1;
      nextQuestionText = DATA.formatQuestionByRole(ws.customQuestions[ws.customIndex], state.role, state.authorName, state.partnerName, false);
      nextTag = '가족 맞춤 질문 💌 (' + (ws.customIndex + 1) + '/' + ws.customQuestions.length + ')';
      isCustom = true;
    } else {
      if (ws.customQuestions && ws.customQuestions.length > 0 && ws.customIndex < ws.customQuestions.length) {
        ws.customIndex = ws.customQuestions.length;
        ws.stageIndex = 0;
      } else {
        ws.stageIndex += 1;
      }

      var currentSet = weekObj.sets[ws.setIndex % weekObj.sets.length];
      if (ws.stageIndex < currentSet.stages.length) {
        var stObj = currentSet.stages[ws.stageIndex];
        nextQuestionText = DATA.formatQuestionByRole(stObj.core, state.role, state.authorName, state.partnerName, false);
        nextTag = stObj.tag;
      } else {
        nextQuestionText = DATA.buildCycleClosingQuestion(state.role, state.authorName, weekObj);
        nextTag = '오늘 이야기 완주 ✨';
        ws.setIndex = (ws.setIndex + 1) % weekObj.sets.length;
        ws.stageIndex = 0;
      }
    }

    ws.messages.push({
      id: 'q_' + Date.now() + '_next',
      sender: 'partner',
      kind: 'question',
      stageTag: nextTag,
      isCustom: isCustom,
      text: nextQuestionText,
      time: nowTimeLabel()
    });

    /* 사용자 전송 클릭 콜스택 안에서 즉시 낭독 */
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

    /* 기존 입력창에 이미 작성된 내용이 있다면 절대 지우지 않고 committedText로 승계 */
    var existing = ($('voiceDraftTextarea').value || '').trim();
    if (existing) {
      committedText = existing;
    }
    interimText = '';
    lastProcessedFinalIndex = -1;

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
    if (!isRecordingDesired) {
      return;
    }
    /* 기존 녹음 화면과 입력 텍스트를 전혀 리셋하지 않고 마이크만 조용히 재시작 */
    voiceRestartTimer = global.setTimeout(function () {
      voiceRestartTimer = null;
      if (!isRecordingDesired) {
        return;
      }
      lastProcessedFinalIndex = -1;
      if (recognition) {
        try {
          recognition.start();
          return;
        } catch (eStart) {
          /* 일부 모바일 브라우저에서 재사용 start() 실패 시 새 인스턴스로 조용히 이어받기 */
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
            newFinalChunk = joinTextAppendOnly(newFinalChunk, transcript);
          } else {
            nextInterim = joinTextAppendOnly(nextInterim, transcript);
          }
        }

        if (newFinalChunk) {
          /* 기존 확정 원고(committedText) 뒤에 공백과 함께 누적 이어붙이기 */
          committedText = joinTextAppendOnly(committedText, newFinalChunk);
        }
        interimText = nextInterim;
        syncVoiceDraftDisplay();
        $('listeningSubHint').textContent = '잘 듣고 있어요! 천천히 이어서 말씀하셔도 됩니다.';
        resetSilenceReassuranceTimer();
      };

      recognition.onerror = function (event) {
        var err = event && event.error ? event.error : '';
        /* 오류 시에도 작성 중인 임시 문장을 즉시 확정 원고에 합산해 유실 차단 */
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
        /* 1. 미완성 임시 문장(interimText)이 남아 있다면 즉시 committedText에 합산해 유실 원천 차단 */
        flushInterimToCommitted();
        lastProcessedFinalIndex = -1;

        /* 2. 사용자가 [✅ 다 말했어요]를 누르기 전까지는 UI·텍스트를 절대 초기화하지 않고 마이크만 조용히 재시작 */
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
    /* 종료 직전 남아 있던 임시 문장도 먼저 확정 버퍼로 안전하게 합산 */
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
     화면 3: 원고 완성 · 빨간 펜 수술 · 편지 그림 저장 · 카톡 공유
     ========================================================== */
  function renderManuscriptView(forceRegenerate) {
    var ws = ensureWeekState(state.currentWeek);
    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var ms = ws.manuscript;

    $('msWeekBadge').textContent = weekObj.title + ' · ' + state.partnerName + '와 나눈 이야기';
    $('redPenPanel').classList.add('hidden');
    $('familyReplyPreviewBox').classList.add('hidden');
    $('postcardPreviewWrap').classList.add('hidden');

    if (forceRegenerate || !ms.text) {
      var woven = SCRIBE.weaveManuscript({
        weekObj: weekObj,
        partnerName: state.partnerName,
        authorName: state.authorName,
        messages: ws.messages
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
          var ws = ensureWeekState(state.currentWeek);
          if (ws.manuscript.userEditedTitle && $('inputManuscriptTitle').value.trim() && $('inputManuscriptTitle').value.trim() !== titleText) {
            if (!global.confirm('직접 고쳐 쓰신 제목을 이 추천 제목으로 바꿀까요?')) {
              return;
            }
          }
          ws.manuscript.title = titleText;
          ws.manuscript.userEditedTitle = false;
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

  /* [🖼️ 가족에게 보낼 예쁜 편지 그림 저장] */
  function handleSavePostcardImage() {
    var body = ($('textareaManuscriptBody').value || '').trim();
    if (!body) {
      showToast('편지 그림으로 만들 이야기가 아직 비어 있어요.');
      return;
    }
    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var title = ($('inputManuscriptTitle').value || '').trim() || (weekObj.shortTitle + ' 이야기');

    var dataUrl = SCRIBE.generatePostcardImage({
      partnerName: state.partnerName || '사랑하는 가족',
      authorName: state.authorName || '저자님',
      weekTitle: weekObj.title,
      title: title,
      body: body,
      dateStr: formatTodayKorean()
    });

    if (!dataUrl) {
      showToast('편지 그림을 만드는 중 문제가 생겼어요.');
      return;
    }

    $('postcardPreviewImg').src = dataUrl;
    $('postcardPreviewWrap').classList.remove('hidden');

    /* 자동 파일 다운로드 (스마트폰 갤러리·다운로드 폴더 저장) */
    try {
      var safeAuthor = String(state.authorName || '저자님').replace(/[^가-힣a-zA-Z0-9]/g, '');
      var a = doc.createElement('a');
      a.href = dataUrl;
      a.download = '가족편지_' + safeAuthor + '_' + weekObj.week + '주.png';
      doc.body.appendChild(a);
      a.click();
      doc.body.removeChild(a);
      showToast('예쁜 편지 그림을 저장했어요! 가족에게 바로 보내 보세요.');
    } catch (e) {
      showToast('아래 편지 그림을 길게 눌러 사진함에 저장해 주세요.');
    }
  }

  /* [💌 카카오톡으로 바로 보내기] (모바일 기본 공유창 우선 -> 클립보드 폴백) */
  function handleShareToKakao() {
    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var title = ($('inputManuscriptTitle').value || '').trim() || (weekObj.shortTitle + ' 이야기');
    var body = ($('textareaManuscriptBody').value || '').trim();
    var cardText = SCRIBE.buildFamilyReplyCard({
      partnerName: state.partnerName,
      authorName: state.authorName,
      weekTitle: weekObj.title,
      title: title,
      body: body
    });

    $('familyReplyPreviewText').textContent = cardText;
    $('familyReplyPreviewBox').classList.remove('hidden');

    if (global.navigator && global.navigator.share) {
      try {
        global.navigator.share({
          title: '[K-GAB 가족대화] ' + title,
          text: cardText
        }).then(function () {
          showToast('가족에게 이야기를 보냈어요!');
        }, function () {
          /* 공유창 닫기 시에도 복사해 두어 바로 붙여넣기 가능하게 배려 */
          copyTextToClipboard(cardText, function () {
            showToast('답장 글을 복사해 두었어요. 카카오톡에 바로 붙여넣기 하세요!');
          });
        });
        return;
      } catch (e) {
        /* fallback below */
      }
    }

    copyTextToClipboard(cardText, function () {
      showToast('카카오톡에 보낼 답장 글을 복사했어요! 대화창에 붙여넣기 하세요.');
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
    var ws = ensureWeekState(state.currentWeek);
    if (ws.manuscript.userEditedText) {
      if (!global.confirm('직접 고쳐 쓰신 본문에 빨간 펜 다듬기 내용을 적용할까요?')) {
        return;
      }
    }
    ws.manuscript.text = lastRedPenResult.revised;
    $('textareaManuscriptBody').value = ws.manuscript.text;
    updateManuscriptCharCount();
    checkManuscriptPii();
    scheduleSave();
    $('redPenPanel').classList.add('hidden');
    showToast('빨간 펜 3단어 수술 내용을 깔끔하게 적용했어요.');
  }

  function handlePrintLargeManuscript() {
    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var title = ($('inputManuscriptTitle').value || '').trim() || (weekObj.shortTitle + ' 이야기');
    var body = ($('textareaManuscriptBody').value || '').trim();
    if (!body) {
      showToast('인쇄할 원고 내용이 비어 있어요.');
      return;
    }
    $('printTitle').textContent = title;
    $('printWeek').textContent = weekObj.title;
    $('printAuthor').textContent = '지은이: ' + (state.authorName || '저자님') + ' (대화 상대: ' + (state.partnerName || '가족') + ')';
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
     모달 1: 자녀·손주용 효도 질문 링크 만들기
     ========================================================== */
  var inviteQuestionValues = ['', '', ''];

  function renderInviteQuestionInputs() {
    var list = $('inviteQuestionsList');
    list.innerHTML = '';
    var i;
    for (i = 0; i < inviteQuestionValues.length; i++) {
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
        inp.value = inviteQuestionValues[idx];
        inp.placeholder = '예: 어릴 때 제일 좋아하셨던 음식은 뭐였어요?';
        inp.addEventListener('input', function () {
          inviteQuestionValues[idx] = inp.value;
        });
        row.appendChild(inp);

        if (inviteQuestionValues.length > 3) {
          var rm = doc.createElement('button');
          rm.type = 'button';
          rm.className = 'btn-remove-q';
          rm.textContent = '✕';
          rm.setAttribute('aria-label', '질문 삭제');
          rm.addEventListener('click', function () {
            inviteQuestionValues.splice(idx, 1);
            renderInviteQuestionInputs();
          });
          row.appendChild(rm);
        }

        list.appendChild(row);
      })(i);
    }
    $('btnAddInviteQuestion').disabled = inviteQuestionValues.length >= 5;
  }

  function openInviteModal() {
    $('invSenderName').value = ($('inputPartnerName').value || state.partnerName || '').trim();
    $('invAuthorName').value = ($('inputAuthorName').value || state.authorName || '').trim();
    $('invRoleSelect').value = (state.role === 'grandchild' || state.role === 'child' || state.role === 'chronicler') ? state.role : 'child';
    $('invWeekSelect').value = String(state.currentWeek || 1);
    $('inviteResultBox').classList.add('hidden');
    renderInviteQuestionInputs();
    $('inviteModal').classList.remove('hidden');
  }

  function collectInvitePayload() {
    var sender = ($('invSenderName').value || '').trim() || '큰딸 예지';
    var author = ($('invAuthorName').value || '').trim() || '엄마';
    var role = $('invRoleSelect').value || 'child';
    var week = parseInt($('invWeekSelect').value, 10) || 1;
    var qs = [];
    var i;
    for (i = 0; i < inviteQuestionValues.length; i++) {
      var t = String(inviteQuestionValues[i] || '').trim();
      if (t) {
        qs.push(t);
      }
    }
    if (qs.length === 0) {
      qs = INVITE.getSampleFilialQuestions(role).slice(0, 3);
    }
    return {
      partnerName: sender,
      authorName: author,
      role: role,
      week: week,
      questions: qs
    };
  }

  function applyInviteArrival(payload, userInitiated) {
    state.partnerName = payload.partnerName || '큰딸 예지';
    state.authorName = payload.authorName || '엄마';
    state.role = DATA.detectRoleFromName(state.partnerName, payload.role || 'child');
    state.currentWeek = parseInt(payload.week, 10) || 1;
    state.inviteArrivalMessage = state.partnerName + '에게서 안부 대화가 도착했습니다';

    var ws = ensureWeekState(state.currentWeek);
    ws.customQuestions = (payload.questions && payload.questions.length > 0) ? payload.questions.slice(0, 5) : [];
    ws.customIndex = 0;
    ws.messages = [];
    ws.stageIndex = 0;

    postOpeningQuestionForWeek(state.currentWeek, true);
    var firstQ = getLatestQuestionText(ws);
    if (userInitiated && firstQ) {
      unlockAndSpeakKorean(state.inviteArrivalMessage + '. ' + firstQ, false);
    }
    switchView('chat', true);
  }

  /* ==========================================================
     모달 2: 공용 기기용 2단계 확인 초기화
     ========================================================== */
  function openResetModal() {
    closeDrawer();
    $('resetStep1').classList.remove('hidden');
    $('resetStep2').classList.add('hidden');
    $('resetModal').classList.remove('hidden');
  }

  function performFullReset() {
    stopVoiceListening(true);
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
    state = createDefaultState();
    applyFontLevel('normal', false);
    $('resetModal').classList.add('hidden');
    switchView('start', false);
    updateAutosaveLabel('✓ 새 저자님 준비됨');
    showToast('모든 기록을 비웠습니다. 새 저자님 이야기를 시작해 보세요.');
  }

  /* ==========================================================
     강사 시연 도구 (홍길동 & 손자 민준이)
     ========================================================== */
  function loadInstructorDemoSample() {
    var sample = DATA.getDemoSampleData();
    state.partnerName = sample.partnerName;
    state.authorName = sample.authorName;
    state.role = sample.role;
    state.partnerAvatar = '';
    state.currentWeek = sample.week;
    state.inviteArrivalMessage = '';

    var ws = ensureWeekState(sample.week);
    ws.setIndex = sample.setIndex;
    ws.stageIndex = sample.stageIndex;
    ws.customQuestions = [];
    ws.customIndex = 0;
    ws.messages = JSON.parse(JSON.stringify(sample.messages));
    ws.manuscript = {
      title: '',
      text: '',
      suggestions: [],
      userEditedTitle: false,
      userEditedText: false
    };

    var det = $('instructorDemoDetails');
    if (det) {
      det.open = false;
    }
    closeDrawer();
    switchView('chat', true);
    showToast('시연용 대화(홍길동 · 손자 민준이)를 채웠어요.');
  }

  /* ==========================================================
     이벤트 바인딩 및 초기화
     ========================================================== */
  function bindEvents() {
    /* 1줄 슬림 헤더 & 서랍 메뉴 */
    $('btnOpenDrawer').addEventListener('click', openDrawer);
    $('btnCloseDrawer').addEventListener('click', closeDrawer);
    $('drawerBackdrop').addEventListener('click', closeDrawer);
    $('btnCycleFont').addEventListener('click', cycleFontLevel);

    doc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        closeDrawer();
      }
    });

    /* Wake Lock 탭 복귀 시 자동 재요청 */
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

    $('btnChangePartnerDrawer').addEventListener('click', function () {
      closeDrawer();
      switchView('start', true);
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
        partnerName: '큰딸 예지',
        authorName: '엄마',
        role: 'child',
        week: 1,
        questions: INVITE.getSampleFilialQuestions('child')
      }, true);
    });

    /* 화면 1: 첫 시작 화면 */
    $('inputPartnerName').addEventListener('input', function () {
      updatePartnerParticle();
      state.partnerName = $('inputPartnerName').value.trim();
      state.role = DATA.detectRoleFromName(state.partnerName, state.role);
      renderAvatarInto($('startAvatarPreview'), state.partnerAvatar, state.role);
      scheduleSave();
    });

    $('inputAuthorName').addEventListener('input', function () {
      state.authorName = $('inputAuthorName').value.trim();
      scheduleSave();
    });

    var presetBtns = doc.querySelectorAll('.btn-preset');
    var i;
    for (i = 0; i < presetBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var role = btn.getAttribute('data-role');
          var defPartner = btn.getAttribute('data-partner');
          var defAuthor = btn.getAttribute('data-author');
          state.role = role;
          state.partnerName = defPartner;
          var curAuth = $('inputAuthorName').value.trim();
          if (!curAuth || curAuth === '할머니' || curAuth === '엄마' || curAuth === '저자님') {
            state.authorName = defAuthor;
          }
          syncStartFormFromState();
          scheduleSave();
        });
      })(presetBtns[i]);
    }

    $('inputPartnerPhoto').addEventListener('change', function (ev) {
      var files = ev.target.files;
      if (files && files[0]) {
        handlePartnerPhotoUpload(files[0]);
      }
      ev.target.value = '';
    });

    $('btnRemovePhoto').addEventListener('click', function () {
      state.partnerAvatar = '';
      renderAvatarInto($('startAvatarPreview'), '', state.role);
      $('btnRemovePhoto').classList.add('hidden');
      scheduleSave();
    });

    $('btnStartChat').addEventListener('click', startConversationFromForm);

    /* 효도 질문 초대 링크 모달 */
    $('btnOpenInviteModal').addEventListener('click', openInviteModal);
    $('btnCloseInviteModal').addEventListener('click', function () { $('inviteModal').classList.add('hidden'); });
    $('btnAddInviteQuestion').addEventListener('click', function () {
      if (inviteQuestionValues.length < 5) {
        inviteQuestionValues.push('');
        renderInviteQuestionInputs();
      }
    });
    $('btnFillSampleInviteQ').addEventListener('click', function () {
      inviteQuestionValues = INVITE.getSampleFilialQuestions($('invRoleSelect').value);
      renderInviteQuestionInputs();
      showToast('추천 효도 질문을 채워 드렸어요.');
    });
    $('btnCopyInviteLink').addEventListener('click', function () {
      var payload = collectInvitePayload();
      var url = INVITE.createInviteUrl(payload);
      var msg = INVITE.buildKakaoShareMessage(payload, url);
      $('inviteGeneratedUrl').value = url;
      $('inviteResultBox').classList.remove('hidden');
      copyTextToClipboard(msg, function () {
        showToast('카카오톡 공유용 초대 링크를 복사했어요!');
      });
    });
    $('btnPreviewInviteLink').addEventListener('click', function () {
      var payload = collectInvitePayload();
      $('inviteModal').classList.add('hidden');
      applyInviteArrival(payload, true);
    });

    /* 화면 2: 대화방 & 모바일 엄지 하단 바 */
    $('btnArrivalHearFirst').addEventListener('click', function () {
      var ws = ensureWeekState(state.currentWeek);
      var q = getLatestQuestionText(ws);
      unlockAndSpeakKorean(state.inviteArrivalMessage + '. ' + q, true);
      state.inviteArrivalMessage = '';
      $('inviteArrivalBanner').classList.add('hidden');
      scheduleSave();
    });

    $('btnWeaveManuscript').addEventListener('click', function () {
      switchView('manuscript', true);
    });

    $('btnMaskChatPii').addEventListener('click', function () {
      var ws = ensureWeekState(state.currentWeek);
      var k;
      for (k = 0; k < ws.messages.length; k++) {
        if (ws.messages[k].id === lastPiiMsgId) {
          ws.messages[k].text = SCRIBE.maskPersonalInfo(ws.messages[k].text);
          break;
        }
      }
      $('piiChatAlert').classList.add('hidden');
      renderChatMessages(ws);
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
      /* 저자님이 직접 고치신 텍스트도 committedText에 즉시 반영해 다음 음성 인식 시 덮어쓰기 방지 */
      committedText = ($('voiceDraftTextarea').value || '').trim();
      interimText = '';
    });

    $('btnVoiceCancel').addEventListener('click', function () {
      stopVoiceListening(true);
    });

    $('btnVoiceSend').addEventListener('click', function () {
      flushInterimToCommitted();
      var spoken = (committedText || ($('voiceDraftTextarea').value || '').trim()).trim();
      stopVoiceListening(true);
      if (spoken) {
        submitAuthorReply(spoken);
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

    /* 화면 3: 완성 원고 · 빨간 펜 수술 · 편지 그림 저장 */
    $('btnBackToChat').addEventListener('click', function () {
      switchView('chat', true);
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
      var ws = ensureWeekState(state.currentWeek);
      ws.manuscript.title = $('inputManuscriptTitle').value;
      ws.manuscript.userEditedTitle = true;
      scheduleSave();
    });

    $('textareaManuscriptBody').addEventListener('input', function () {
      var ws = ensureWeekState(state.currentWeek);
      ws.manuscript.text = $('textareaManuscriptBody').value;
      ws.manuscript.userEditedText = true;
      updateManuscriptCharCount();
      checkManuscriptPii();
      scheduleSave();
    });

    $('btnRegenerateMs').addEventListener('click', function () {
      var ws = ensureWeekState(state.currentWeek);
      if (ws.manuscript.userEditedText) {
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
      var ws = ensureWeekState(state.currentWeek);
      ws.manuscript.text = SCRIBE.maskPersonalInfo($('textareaManuscriptBody').value);
      $('textareaManuscriptBody').value = ws.manuscript.text;
      $('piiMsAlert').classList.add('hidden');
      updateManuscriptCharCount();
      scheduleSave();
      showToast('원고 속 개인정보를 안전하게 가렸어요.');
    });
    $('btnDismissMsPii').addEventListener('click', function () {
      $('piiMsAlert').classList.add('hidden');
    });

    $('btnCopyFullManuscript').addEventListener('click', function () {
      var weekObj = DATA.getWeekByNumber(state.currentWeek);
      var title = ($('inputManuscriptTitle').value || '').trim();
      var body = ($('textareaManuscriptBody').value || '').trim();
      var full = '[' + weekObj.title + '] ' + title + '\n\n' + body + '\n\n— ' + (state.authorName || '저자님');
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
    bindEvents();

    /* ?invite=... 접속 시 설정 화면 건너뛰고 즉시 대화방 열기 */
    var invitePayload = INVITE.parseInviteFromLocation();
    if (invitePayload) {
      applyInviteArrival(invitePayload, false);
      return;
    }

    if (state.view === 'chat' && state.partnerName) {
      switchView('chat', false);
    } else if (state.view === 'manuscript' && state.partnerName) {
      switchView('manuscript', false);
    } else {
      switchView('start', false);
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})(window, document);
