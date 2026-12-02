/* ==========================================================
   K-GAB 가족대화 자서전 — 메인 애플리케이션 컨트롤러
   Vanilla ES5 전용 · Zero-Build · localStorage 0.5초 자동 저장
   ========================================================== */
(function (global, doc) {
  'use strict';

  var STORAGE_KEY = 'kgab_family_talk_v1';
  var ZOOM_STEPS = [100, 130, 165, 200, 230];
  var DATA = global.KGAB_FAMILY_DATA;
  var INVITE = global.KGAB_FAMILY_INVITE;
  var SCRIBE = global.KGAB_FAMILY_SCRIBE;

  /* 앱 상태 */
  var state = createDefaultState();
  var saveTimer = null;
  var toastTimer = null;
  var lastRedPenResult = null;
  var lastPiiMsgId = null;

  /* 음성 받아쓰기(말로 대답하기) 런타임 */
  var recognition = null;
  var isRecordingDesired = false;
  var voiceFinalBuffer = '';
  var voiceSilenceTimer = null;

  function createDefaultState() {
    return {
      view: 'start', /* 'start' | 'chat' | 'manuscript' */
      zoom: 100,
      ttsAutoRead: true,
      partnerName: '',
      authorName: '',
      role: 'grandchild',
      partnerAvatar: '', /* resized JPEG dataURL */
      currentWeek: 1,
      inviteArrivalMessage: '',
      weeks: {} /* weekNum -> { setIndex, stageIndex, customQuestions:[], customIndex:0, messages:[], manuscript:{ title, text, suggestions:[], userEditedTitle, userEditedText } } */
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

  /* ==========================================================
     DOM 유틸 및 저장 (0.5초 단위 자동 저장)
     ========================================================== */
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
    var el = $('autosaveStatus');
    if (el) {
      el.textContent = text;
    }
  }

  function scheduleSave() {
    updateAutosaveLabel('저장하는 중…');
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
      state.zoom = parseInt(parsed.zoom, 10) || 100;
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
      showToast('복사가 제한되었습니다. 글자를 길게 눌러 복사해 주세요.');
    }
    doc.body.removeChild(ta);
  }

  /* ==========================================================
     카카오톡 인앱 브라우저 감지
     ========================================================== */
  function initKakaoDetector() {
    var ua = (global.navigator && global.navigator.userAgent) ? global.navigator.userAgent : '';
    var isKakao = /KAKAOTALK/i.test(ua);
    var banner = $('kakaoBanner');
    if (isKakao && banner) {
      banner.classList.remove('hidden');
    }

    var btnExt = $('btnOpenExternalBrowser');
    if (btnExt) {
      btnExt.addEventListener('click', function () {
        var currentUrl = global.location.href;
        if (/Android/i.test(ua)) {
          var noProto = currentUrl.replace(/^https?:\/\//i, '');
          global.location.href = 'intent://' + noProto + '#Intent;scheme=https;package=com.android.chrome;end';
        } else {
          showToast('화면 오른쪽 아래 점 세 개(⋮) → 사파리(Safari)로 열기를 눌러 주세요.');
        }
      });
    }

    var btnClose = $('btnDismissKakao');
    if (btnClose && banner) {
      btnClose.addEventListener('click', function () {
        banner.classList.add('hidden');
      });
    }
  }

  /* ==========================================================
     5단계 연속 글씨 확대 (100%~230%) + ultra-zoom 보호
     ========================================================== */
  function applyZoom(percent, shouldSave) {
    var clamped = 100;
    var i;
    for (i = 0; i < ZOOM_STEPS.length; i++) {
      if (ZOOM_STEPS[i] === percent) {
        clamped = percent;
        break;
      }
    }
    state.zoom = clamped;
    var rootPx = Math.round((16 * clamped / 100) * 10) / 10;
    doc.documentElement.style.fontSize = rootPx + 'px';
    if (clamped >= 200) {
      doc.documentElement.classList.add('ultra-zoom');
    } else {
      doc.documentElement.classList.remove('ultra-zoom');
    }
    var valEl = $('zoomPercent');
    if (valEl) {
      valEl.textContent = clamped + '%';
    }
    if (shouldSave) {
      scheduleSave();
    }
  }

  function stepZoom(delta) {
    var idx = ZOOM_STEPS.indexOf(state.zoom);
    if (idx === -1) {
      idx = 0;
    }
    var nextIdx = idx + delta;
    if (nextIdx < 0) {
      nextIdx = 0;
    }
    if (nextIdx >= ZOOM_STEPS.length) {
      nextIdx = ZOOM_STEPS.length - 1;
    }
    applyZoom(ZOOM_STEPS[nextIdx], true);
  }

  /* ==========================================================
     한국어 음성 읽기 (speechSynthesis, 속도 0.92배속)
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

  function speakKorean(text, forceSpeak) {
    if (!forceSpeak && !state.ttsAutoRead) {
      return;
    }
    if (!global.speechSynthesis || typeof global.SpeechSynthesisUtterance === 'undefined') {
      if (forceSpeak) {
        showToast('이 기기에서는 소리 내어 읽기가 지원되지 않습니다.');
      }
      return;
    }
    var clean = String(text || '')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/[📖💬💌🔊🎙️⌨️🔄✨💛😊👦👩]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) {
      return;
    }

    stopSpeaking();
    try {
      var utter = new global.SpeechSynthesisUtterance(clean);
      utter.lang = 'ko-KR';
      utter.rate = 0.92;
      utter.pitch = 1.02;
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
      /* ignore autoplay restriction silently unless forced */
    }
  }

  function getLatestQuestionText(weekState) {
    var msgs = weekState.messages || [];
    var i;
    for (i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].sender === 'partner' && msgs[i].kind === 'question') {
        return msgs[i].text;
      }
    }
    return '';
  }

  /* ==========================================================
     화면 전환
     ========================================================== */
  function switchView(nextView, shouldSave) {
    stopVoiceListening(false);
    stopSpeaking();

    state.view = nextView;
    $('viewStart').classList.toggle('hidden', nextView !== 'start');
    $('viewChat').classList.toggle('hidden', nextView !== 'chat');
    $('viewManuscript').classList.toggle('hidden', nextView !== 'manuscript');

    if (nextView === 'start') {
      syncStartFormFromState();
    } else if (nextView === 'chat') {
      renderChatView();
    } else if (nextView === 'manuscript') {
      renderManuscriptView(false);
    }

    if (shouldSave) {
      scheduleSave();
    }
    global.scrollTo(0, 0);
  }

  /* ==========================================================
     화면 1: 극단적으로 단순화된 첫 화면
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
      showToast('사진 파일(JPG, PNG 등)을 선택해 주세요.');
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
          showToast('상대방 사진이 예쁘게 등록되었어요.');
        } catch (e) {
          showToast('사진을 처리하는 중 문제가 생겼어요.');
        }
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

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

    switchView('chat', true);
    var latestQ = getLatestQuestionText(ensureWeekState(state.currentWeek));
    if (latestQ) {
      speakKorean(latestQ, false);
    }
  }

  /* ==========================================================
     화면 2: 대화방 렌더링 & 3단 깔때기 질문 진행
     ========================================================== */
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
        opt.textContent = w.title + ' — ' + w.subtitle;
        sel.appendChild(opt);
      }
    }
  }

  function updateWeekOptionCounts() {
    var sel = $('selectWeek');
    if (!sel) {
      return;
    }
    var i;
    for (i = 0; i < DATA.WEEKS.length; i++) {
      var w = DATA.WEEKS[i];
      var ws = state.weeks[String(w.week)];
      var ansCount = ws ? countAuthorReplies(ws) : 0;
      var suffix = ansCount > 0 ? ' (답변 ' + ansCount + '회)' : '';
      if (sel.options[i]) {
        sel.options[i].textContent = w.title + suffix;
      }
    }
    sel.value = String(state.currentWeek);
  }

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

  function postOpeningQuestionForWeek(weekNum, isFirstGreeting) {
    var ws = ensureWeekState(weekNum);
    var weekObj = DATA.getWeekByNumber(weekNum);
    var msgText = '';
    var stageTag = '';

    if (ws.customQuestions && ws.customQuestions.length > 0 && ws.customIndex < ws.customQuestions.length) {
      var cq = ws.customQuestions[ws.customIndex];
      msgText = DATA.formatQuestionByRole(cq, state.role, state.authorName, state.partnerName, isFirstGreeting);
      stageTag = '가족 맞춤 질문 💌 (' + (ws.customIndex + 1) + '/' + ws.customQuestions.length + ')';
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
      isCustom: !!(ws.customQuestions && ws.customQuestions.length > 0 && ws.customIndex < ws.customQuestions.length),
      text: msgText,
      time: nowTimeLabel()
    });
  }

  function renderChatView() {
    var ws = ensureWeekState(state.currentWeek);
    if (ws.messages.length === 0) {
      postOpeningQuestionForWeek(state.currentWeek, true);
    }

    var meta = DATA.getRoleMeta(state.role);
    renderAvatarInto($('chatPartnerAvatar'), state.partnerAvatar, state.role);
    $('chatPartnerNameDisplay').textContent = state.partnerName || meta.defaultPartner;
    $('chatToneBadge').textContent = meta.badge;
    $('chatAuthorSubDisplay').textContent = (state.authorName || meta.defaultAuthor) + '께 여쭙는 K-GAB 세대공감 대화';

    /* 초대 링크 도착 환영 배너 */
    var arrivalBanner = $('inviteArrivalBanner');
    if (state.inviteArrivalMessage) {
      $('inviteArrivalText').textContent = state.inviteArrivalMessage;
      arrivalBanner.classList.remove('hidden');
    } else {
      arrivalBanner.classList.add('hidden');
    }

    /* 자동 읽기 버튼 상태 */
    var toggleBtn = $('btnToggleAutoRead');
    toggleBtn.classList.toggle('is-on', !!state.ttsAutoRead);
    toggleBtn.setAttribute('aria-pressed', state.ttsAutoRead ? 'true' : 'false');
    toggleBtn.textContent = state.ttsAutoRead ? '목소리 자동 읽기 ON' : '목소리 자동 읽기 OFF';

    /* 10주 선택기 & 대화 횟수 -> 원고 엮기 버튼 상태 */
    updateWeekOptionCounts();
    var replies = countAuthorReplies(ws);
    var weaveBtn = $('btnWeaveManuscript');
    var weaveRow = weaveBtn.parentNode;
    var progEl = $('turnProgressLabel');

    if (replies >= 2) {
      weaveBtn.disabled = false;
      weaveRow.classList.add('is-ready');
      progEl.textContent = '🎉 ' + replies + '번의 소중한 이야기가 모였어요! 지금 바로 자서전 글로 엮어 보세요.';
    } else {
      weaveBtn.disabled = true;
      weaveRow.classList.remove('is-ready');
      progEl.textContent = '💬 대화를 2번 이상 나누면 한 편의 자서전 글로 엮어드려요 (현재 ' + replies + '회)';
    }

    /* 말풍선 피드 렌더링 */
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
    var lastQuestionIdx = -1;
    var i;
    for (i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].sender === 'partner' && msgs[i].kind === 'question') {
        lastQuestionIdx = i;
        break;
      }
    }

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

      var textNode = doc.createTextNode(m.text);
      bubble.appendChild(textNode);
      col.appendChild(bubble);

      var metaRow = doc.createElement('div');
      metaRow.className = 'msg-meta-row';

      var timeEl = doc.createElement('span');
      timeEl.className = 'msg-time';
      timeEl.textContent = m.time || '';
      metaRow.appendChild(timeEl);

      if (m.sender === 'partner') {
        (function (txt) {
          var speakBtn = doc.createElement('button');
          speakBtn.type = 'button';
          speakBtn.className = 'btn-speak-bubble';
          speakBtn.textContent = '🔊 듣기';
          speakBtn.addEventListener('click', function () {
            speakKorean(txt, true);
          });
          metaRow.appendChild(speakBtn);
        })(m.text);
      }
      col.appendChild(metaRow);

      /* 가장 최근 질문 말풍선 바로 아래에 [🔄 다른 쉬운 질문으로 바꿀래요] 배치 */
      if (i === lastQuestionIdx) {
        var swapBtn = doc.createElement('button');
        swapBtn.type = 'button';
        swapBtn.className = 'btn-swap-question';
        swapBtn.textContent = '🔄 다른 쉬운 질문으로 바꿀래요';
        swapBtn.addEventListener('click', handleSwapEasierQuestion);
        col.appendChild(swapBtn);
      }

      row.appendChild(col);
      feed.appendChild(row);
    }

    feed.scrollTop = feed.scrollHeight;
  }

  /* 다른 쉬운 질문으로 즉시 교체 */
  function handleSwapEasierQuestion() {
    var ws = ensureWeekState(state.currentWeek);
    var weekObj = DATA.getWeekByNumber(state.currentWeek);

    /* 가족 맞춤 질문 대기열이 있다면 다음 맞춤 질문으로, 없으면 세트 교체 */
    var nextText = '';
    var nextTag = '';
    var isCustom = false;

    if (ws.customQuestions && ws.customQuestions.length > 0 && ws.customIndex + 1 < ws.customQuestions.length) {
      ws.customIndex += 1;
      nextText = DATA.formatQuestionByRole(ws.customQuestions[ws.customIndex], state.role, state.authorName, state.partnerName, false);
      nextTag = '가족 맞춤 질문 💌 (' + (ws.customIndex + 1) + '/' + ws.customQuestions.length + ')';
      isCustom = true;
    } else {
      /* 맞춤 질문 소진 또는 기본 깔때기 모드 -> 다른 세트의 같은/쉬운 단계로 교체 */
      if (ws.customQuestions && ws.customQuestions.length > 0) {
        ws.customIndex = ws.customQuestions.length;
      }
      ws.setIndex = (ws.setIndex + 1) % weekObj.sets.length;
      var setObj = weekObj.sets[ws.setIndex];
      var stObj = setObj.stages[ws.stageIndex % setObj.stages.length];
      nextText = DATA.formatQuestionByRole(stObj.core, state.role, state.authorName, state.partnerName, false);
      nextTag = stObj.tag + ' (다른 질문)';
    }

    /* 마지막 메시지가 파트너 질문이면 교체, 아니면 새 질문 추가 */
    var msgs = ws.messages;
    var newMsg = {
      id: 'm_' + Date.now() + '_swap',
      sender: 'partner',
      kind: 'question',
      stageTag: nextTag,
      isCustom: isCustom,
      text: nextText,
      time: nowTimeLabel()
    };

    if (msgs.length > 0 && msgs[msgs.length - 1].sender === 'partner' && msgs[msgs.length - 1].kind === 'question') {
      msgs[msgs.length - 1] = newMsg;
    } else {
      msgs.push(newMsg);
    }

    renderChatView();
    scheduleSave();
    speakKorean(nextText, false);
    showToast('다른 쉬운 질문으로 바꿔 드렸어요.');
  }

  /* 저자님 답변 전송 (말하기·글쓰기 공통) */
  function submitAuthorReply(rawText) {
    var text = String(rawText || '').trim();
    if (!text) {
      showToast('대답을 먼저 말씀하시거나 글자로 입력해 주세요.');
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

    /* 개인정보 실시간 점검 */
    var piiCheck = SCRIBE.detectPersonalInfo(text);
    if (piiCheck.found) {
      lastPiiMsgId = msgId;
      $('piiChatAlertText').textContent = '방금 보내신 내용에 ' + piiCheck.types.join('·') + ' 정보가 들어간 것 같아요. 책이나 공유 글에는 가려 두시는 편이 안전해요.';
      $('piiChatAlert').classList.remove('hidden');
    } else {
      $('piiChatAlert').classList.add('hidden');
    }

    /* 1단계: 답변 속 핵심 단어를 인용한 따뜻한 공감 맞장구 말풍선 먼저 추가 */
    var turns = countAuthorReplies(ws);
    var empathyText = DATA.buildEmpathyBubble(text, state.role, state.authorName, turns - 1);
    ws.messages.push({
      id: 'e_' + Date.now() + '_emp',
      sender: 'partner',
      kind: 'empathy',
      text: empathyText,
      time: nowTimeLabel()
    });

    /* 2단계: 다음 질문 이어가기 */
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
        /* 3단 깔때기 1사이클 완주 -> 따뜻한 마무리 안내 + 다음 세트 준비 */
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

    renderChatView();
    scheduleSave();

    /* 공감 맞장구 + 새 질문을 따뜻하게 소리 내어 읽기 */
    speakKorean(empathyText + ' ' + nextQuestionText, false);
  }

  /* ==========================================================
     음성 받아쓰기 (말로 대답하기 — 3~5초 침묵 인내 프로토콜)
     ========================================================== */
  function startVoiceListening() {
    stopSpeaking();
    var SpeechRec = global.SpeechRecognition || global.webkitSpeechRecognition;

    $('voiceListeningPanel').classList.remove('hidden');
    $('btnStartVoice').classList.add('is-recording');
    $('listeningStatusText').textContent = '천천히 기억을 떠올려 보세요, 듣고 있어요...';

    if (!SpeechRec) {
      $('listeningStatusText').textContent = '이 브라우저에서는 음성 받아쓰기가 제한되어 있어요. 아래 칸에 직접 쓰시거나 휴대폰 자판 마이크를 눌러 주세요.';
      $('voiceDraftTextarea').focus();
      return;
    }

    isRecordingDesired = true;
    voiceFinalBuffer = ($('voiceDraftTextarea').value || '').trim();
    if (voiceFinalBuffer) {
      voiceFinalBuffer += ' ';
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
        $('listeningStatusText').textContent = '괜찮아요, 천천히 기억을 떠올려 보세요. 끊지 않고 기다리고 있어요...';
      }
    }, 3500);
  }

  function launchRecognitionInstance(SpeechRec) {
    try {
      if (recognition) {
        try {
          recognition.onend = null;
          recognition.stop();
        } catch (e0) {
          /* ignore */
        }
      }
      recognition = new SpeechRec();
      recognition.lang = 'ko-KR';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = function (event) {
        var interim = '';
        var i;
        for (i = event.resultIndex; i < event.results.length; i++) {
          var transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            voiceFinalBuffer += transcript.trim() + ' ';
          } else {
            interim += transcript;
          }
        }
        $('voiceDraftTextarea').value = (voiceFinalBuffer + interim).trim();
        $('listeningStatusText').textContent = '잘 듣고 있어요! 천천히 이어서 말씀하셔도 됩니다...';
        resetSilenceReassuranceTimer();
      };

      recognition.onerror = function (event) {
        var err = event && event.error ? event.error : '';
        if (err === 'no-speech') {
          /* 어르신이 3~5초 이상 침묵해도 절대 끊지 않고 부드럽게 대기 */
          $('listeningStatusText').textContent = '천천히 기억을 떠올려 보세요, 듣고 있어요...';
          return;
        }
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          isRecordingDesired = false;
          $('listeningStatusText').textContent = '마이크 사용 권한이 꺼져 있어요. 주소창 옆 마이크 허용을 켜거나 오른쪽 글자 입력을 이용해 주세요.';
        }
      };

      recognition.onend = function () {
        /* 어르신이 [다 말했어요 · 보내기]를 누르기 전까지는 침묵으로 끊겨도 자동 재시작 */
        if (isRecordingDesired) {
          global.setTimeout(function () {
            if (isRecordingDesired) {
              launchRecognitionInstance(SpeechRec);
            }
          }, 250);
        }
      };

      recognition.start();
    } catch (e) {
      $('listeningStatusText').textContent = '천천히 기억을 떠올려 보세요. 아래 칸에 직접 입력하셔도 바로 보낼 수 있어요.';
    }
  }

  function stopVoiceListening(clearText) {
    isRecordingDesired = false;
    if (voiceSilenceTimer) {
      global.clearTimeout(voiceSilenceTimer);
      voiceSilenceTimer = null;
    }
    if (recognition) {
      try {
        recognition.onend = null;
        recognition.stop();
      } catch (e) {
        /* ignore */
      }
      recognition = null;
    }
    $('voiceListeningPanel').classList.add('hidden');
    $('btnStartVoice').classList.remove('is-recording');
    if (clearText) {
      $('voiceDraftTextarea').value = '';
      voiceFinalBuffer = '';
    }
  }

  /* ==========================================================
     화면 3: 대화 원고 통합 (지능형 필사 비서 & 빨간 펜 3단어 수술)
     ========================================================== */
  function renderManuscriptView(forceRegenerate) {
    var ws = ensureWeekState(state.currentWeek);
    var weekObj = DATA.getWeekByNumber(state.currentWeek);
    var ms = ws.manuscript;

    $('msWeekBadge').textContent = weekObj.title + ' · ' + state.partnerName + '와 나눈 이야기';
    $('redPenPanel').classList.add('hidden');
    $('familyReplyPreviewBox').classList.add('hidden');

    var shouldGenerate = forceRegenerate || !ms.text;
    if (shouldGenerate) {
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
          showToast('추천 제목으로 적용했어요.');
        });
        wrap.appendChild(btn);
      })(list[i]);
    }
  }

  function updateManuscriptCharCount() {
    var text = $('textareaManuscriptBody').value || '';
    var len = text.length;
    var badge = $('msCharCount');
    var status = (len >= 400 && len <= 1200) ? '적정 분량 달성 ✓' : (len < 400 ? '적정 400~1,200자' : '풍성한 분량 ✓');
    badge.textContent = '공백 포함 ' + len + '자 · ' + status;
  }

  function checkManuscriptPii() {
    var text = $('textareaManuscriptBody').value || '';
    var check = SCRIBE.detectPersonalInfo(text);
    if (check.found) {
      $('piiMsAlertText').textContent = '원고 안에 ' + check.types.join('·') + ' 정보가 보입니다. 인쇄나 가족 공유 전에 가려 두시겠어요?';
      $('piiMsAlert').classList.remove('hidden');
    } else {
      $('piiMsAlert').classList.add('hidden');
    }
  }

  function handleRunRedPen() {
    var body = $('textareaManuscriptBody').value || '';
    if (!body.trim()) {
      showToast('다듬을 원고 본문이 아직 비어 있어요.');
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
      dDesc.textContent = '아래 정겨운 표현은 고치지 않고 저자님의 목소리 그대로 소중히 살려 두었습니다:';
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
      dEmpty.textContent = '저자님의 구수한 사투리나 정겨운 입말을 넣으셔도 절대 기계적으로 고치지 않고 그대로 살려 둡니다.';
      dialectBox.appendChild(dEmpty);
    }

    var findingsWrap = $('redPenFindings');
    findingsWrap.innerHTML = '';

    if (res.findings.length === 0) {
      var cleanDiv = doc.createElement('div');
      cleanDiv.className = 'rp-clean-box';
      cleanDiv.textContent = '✅ 상투적 미화, 기계적 번역투, 허구의 수식이 보이지 않는 담백하고 진솔한 원고입니다!';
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
        rsn.style.fontSize = '0.86rem';
        rsn.style.color = '#665E55';
        rsn.style.marginTop = '0.25rem';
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
      if (!global.confirm('직접 고쳐 쓰신 본문에 빨간 펜 다듬기 내용을 반영할까요?')) {
        return;
      }
    }
    ws.manuscript.text = lastRedPenResult.revised;
    $('textareaManuscriptBody').value = ws.manuscript.text;
    updateManuscriptCharCount();
    checkManuscriptPii();
    scheduleSave();
    $('redPenPanel').classList.add('hidden');
    showToast('빨간 펜 3단어 수술 내용을 깔끔하게 반영했어요.');
  }

  function handlePrintLargeManuscript() {
    var ws = ensureWeekState(state.currentWeek);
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
        inp.placeholder = '예: 어릴 때 제일 맛있게 드셨던 음식은 뭐였어요?';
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

  function applyInviteArrival(payload, shouldSpeak) {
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
    switchView('chat', true);

    if (shouldSpeak) {
      var firstQ = getLatestQuestionText(ws);
      if (firstQ) {
        speakKorean(state.inviteArrivalMessage + '. ' + firstQ, false);
      }
    }
  }

  /* ==========================================================
     모달 2: 공용 태블릿용 2단계 확인 초기화
     ========================================================== */
  function openResetModal() {
    $('resetStep1').classList.remove('hidden');
    $('resetStep2').classList.add('hidden');
    $('resetModal').classList.remove('hidden');
  }

  function performFullReset() {
    stopVoiceListening(true);
    stopSpeaking();
    try {
      global.localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      /* ignore */
    }
    /* 주소창에 ?invite= 파라미터가 남아 있으면 깨끗이 정리 */
    if (global.history && global.history.replaceState && global.location.search) {
      try {
        global.history.replaceState({}, doc.title, global.location.pathname);
      } catch (e2) {
        /* ignore */
      }
    }
    state = createDefaultState();
    applyZoom(100, false);
    $('resetModal').classList.add('hidden');
    switchView('start', false);
    updateAutosaveLabel('✓ 새 저자님 준비 완료');
    showToast('모든 기록을 깨끗이 비웠습니다. 새 저자님 이야기를 시작해 보세요.');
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

    switchView('chat', true);
    showToast('시연용 대화(홍길동 할아버지 · 손자 민준이)를 불러왔어요.');
  }

  /* ==========================================================
     이벤트 바인딩 및 초기화
     ========================================================== */
  function bindEvents() {
    /* 확대/축소 */
    $('btnZoomIn').addEventListener('click', function () { stepZoom(1); });
    $('btnZoomOut').addEventListener('click', function () { stepZoom(-1); });
    $('btnZoomReset').addEventListener('click', function () { applyZoom(100, true); });

    /* 공용 태블릿 2단계 초기화 모달 */
    $('btnOpenResetModal').addEventListener('click', openResetModal);
    $('btnCloseResetModal').addEventListener('click', function () { $('resetModal').classList.add('hidden'); });
    $('btnCancelReset1').addEventListener('click', function () { $('resetModal').classList.add('hidden'); });
    $('btnCancelReset2').addEventListener('click', function () { $('resetModal').classList.add('hidden'); });
    $('btnProceedResetStep2').addEventListener('click', function () {
      $('resetStep1').classList.add('hidden');
      $('resetStep2').classList.remove('hidden');
    });
    $('btnConfirmResetFinal').addEventListener('click', performFullReset);

    /* 화면 1 이벤트 */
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
          if (!$('inputAuthorName').value.trim() || $('inputAuthorName').value.trim() === '할머니' || $('inputAuthorName').value.trim() === '엄마' || $('inputAuthorName').value.trim() === '저자님') {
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

    /* 초대 링크 모달 */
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
      showToast('추천 효도 질문 4개를 채워 드렸어요.');
    });
    $('btnCopyInviteLink').addEventListener('click', function () {
      var payload = collectInvitePayload();
      var url = INVITE.createInviteUrl(payload);
      var msg = INVITE.buildKakaoShareMessage(payload, url);
      $('inviteGeneratedUrl').value = url;
      $('inviteResultBox').classList.remove('hidden');
      copyTextToClipboard(msg, function () {
        showToast('카카오톡 공유용 초대 링크와 안내 문구를 복사했어요!');
      });
    });
    $('btnPreviewInviteLink').addEventListener('click', function () {
      var payload = collectInvitePayload();
      $('inviteModal').classList.add('hidden');
      applyInviteArrival(payload, true);
    });

    /* 화면 2 대화방 이벤트 */
    $('btnBackToStart').addEventListener('click', function () {
      switchView('start', true);
    });
    $('btnCloseArrivalBanner').addEventListener('click', function () {
      state.inviteArrivalMessage = '';
      $('inviteArrivalBanner').classList.add('hidden');
      scheduleSave();
    });
    $('selectWeek').addEventListener('change', function () {
      stopVoiceListening(false);
      stopSpeaking();
      state.currentWeek = parseInt($('selectWeek').value, 10) || 1;
      var ws = ensureWeekState(state.currentWeek);
      if (ws.messages.length === 0) {
        postOpeningQuestionForWeek(state.currentWeek, true);
      }
      renderChatView();
      scheduleSave();
      var latestQ = getLatestQuestionText(ws);
      if (latestQ) {
        speakKorean(latestQ, false);
      }
    });

    $('btnReplayQuestion').addEventListener('click', function () {
      var ws = ensureWeekState(state.currentWeek);
      var latestQ = getLatestQuestionText(ws);
      if (latestQ) {
        speakKorean(latestQ, true);
      } else {
        showToast('읽어 드릴 질문이 아직 없습니다.');
      }
    });

    $('btnToggleAutoRead').addEventListener('click', function () {
      state.ttsAutoRead = !state.ttsAutoRead;
      if (!state.ttsAutoRead) {
        stopSpeaking();
      }
      renderChatView();
      scheduleSave();
      showToast(state.ttsAutoRead ? '새 질문이 오면 자동으로 읽어 드립니다.' : '목소리 자동 읽기를 잠시 껐습니다.');
    });

    $('btnWeaveManuscript').addEventListener('click', function () {
      switchView('manuscript', true);
    });

    /* 개인정보 가리기 (대화방) */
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

    /* 말로 대답하기 + 글자로 입력하기 동시 하단 바 */
    $('btnStartVoice').addEventListener('click', function () {
      if (!$('voiceListeningPanel').classList.contains('hidden') && isRecordingDesired) {
        /* 이미 듣는 중이면 보내기 안내 */
        $('listeningStatusText').textContent = '말씀을 마치셨으면 아래 [✅ 다 말했어요 · 보내기] 버튼을 눌러 주세요.';
        return;
      }
      startVoiceListening();
    });

    $('btnVoiceCancel').addEventListener('click', function () {
      stopVoiceListening(true);
    });

    $('btnVoiceSend').addEventListener('click', function () {
      var spoken = ($('voiceDraftTextarea').value || '').trim();
      stopVoiceListening(true);
      if (spoken) {
        submitAuthorReply(spoken);
      } else {
        showToast('전송할 말씀이 비어 있어요.');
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

    /* 화면 3 완성 원고 & 빨간 펜 3단어 수술 */
    $('btnBackToChat').addEventListener('click', function () {
      switchView('chat', true);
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
      showToast('최신 대화 내용을 바탕으로 원고를 새로 엮었어요.');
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

    $('btnCopyFamilyReply').addEventListener('click', function () {
      var weekObj = DATA.getWeekByNumber(state.currentWeek);
      var card = SCRIBE.buildFamilyReplyCard({
        partnerName: state.partnerName,
        authorName: state.authorName,
        weekTitle: weekObj.title,
        title: $('inputManuscriptTitle').value,
        body: $('textareaManuscriptBody').value
      });
      $('familyReplyPreviewText').textContent = card;
      $('familyReplyPreviewBox').classList.remove('hidden');
      copyTextToClipboard(card, function () {
        showToast('가족에게 보낼 답장 카드를 복사했어요! 카톡에 바로 붙여넣기 하세요.');
      });
    });

    $('btnCloseReplyPreview').addEventListener('click', function () {
      $('familyReplyPreviewBox').classList.add('hidden');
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

    /* 강사 시연 도구 */
    $('btnLoadDemoSample').addEventListener('click', loadInstructorDemoSample);
    $('btnDemoInvitePreview').addEventListener('click', function () {
      var det = $('instructorDemoDetails');
      if (det) {
        det.open = false;
      }
      applyInviteArrival({
        partnerName: '큰딸 예지',
        authorName: '엄마',
        role: 'child',
        week: 1,
        questions: INVITE.getSampleFilialQuestions('child')
      }, true);
    });
  }

  function initApp() {
    populateWeekSelectors();
    initKakaoDetector();
    loadSavedState();
    applyZoom(state.zoom, false);
    bindEvents();

    /* URL에 ?invite=... 파라미터가 있으면 첫 화면 건너뛰고 즉시 대화방 입장 */
    var invitePayload = INVITE.parseInviteFromLocation();
    if (invitePayload) {
      applyInviteArrival(invitePayload, true);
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
