/* ==========================================================
   K-GAB 가족대화 자서전 — 효도 질문 초대 링크 · IndexedDB 육성 · Supabase Storage 클라우드 엔진
   - 선택 카드 A: 브라우저 IndexedDB 질문별 실제 육성 보관 (같은 기기에서 부모님 대화 시작)
   - 선택 카드 B: Supabase Storage REST API 업로드 -> ?invite=...&audioId=... (미설정·실패 시 선택 카드 C 자동 폴백)
   - 선택 카드 C(기본): UTF-8 한글 깨짐 방지 URL-safe Base64 (?invite=...) + 한국어 AI 음성 자동 낭독
   Vanilla ES5 전용
   ========================================================== */
(function (global) {
  'use strict';

  var PROD_BASE_URL = 'https://helioschung.github.io/k-gab-autobiography-biz/05_가족대화_자서전/';
  var SUPABASE_CFG_KEY = 'kgab_family_supabase_cfg_v1';
  var IDB_NAME = 'kgab_family_voice_db';
  var IDB_VERSION = 1;
  var IDB_STORE = 'voice_packs';
  var memoryVoiceStore = {};

  function hasBatchim(word) {
    if (global.KGAB_FAMILY_DATA && global.KGAB_FAMILY_DATA.hasBatchim) {
      return global.KGAB_FAMILY_DATA.hasBatchim(word);
    }
    if (!word) {
      return false;
    }
    var trimmed = String(word).replace(/\s+$/g, '');
    if (!trimmed) {
      return false;
    }
    var code = trimmed.charCodeAt(trimmed.length - 1);
    if (code < 0xAC00 || code > 0xD7A3) {
      return false;
    }
    return ((code - 0xAC00) % 28) !== 0;
  }

  function josa(word, withB, withoutB) {
    return hasBatchim(word) ? withB : withoutB;
  }

  /* UTF-8 문자열 -> URL-Safe Base64 (한글·이모지 깨짐 방지) */
  function encodeUtf8Base64(str) {
    var utf8Bytes = encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, function (match, p1) {
      return String.fromCharCode(parseInt(p1, 16));
    });
    var b64 = global.btoa(utf8Bytes);
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  /* URL-Safe Base64 -> UTF-8 문자열 */
  function decodeUtf8Base64(b64Url) {
    var b64 = String(b64Url || '').replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) {
      b64 += '=';
    }
    var bin = global.atob(b64);
    var encoded = '';
    var i;
    for (i = 0; i < bin.length; i++) {
      var hex = ('00' + bin.charCodeAt(i).toString(16)).slice(-2);
      encoded += '%' + hex;
    }
    return decodeURIComponent(encoded);
  }

  function hashInviteKey(str) {
    var s = String(str || '');
    var h = 5381;
    var i;
    for (i = 0; i < s.length; i++) {
      h = ((h << 5) + h) + s.charCodeAt(i);
      h = h & 0x7fffffff;
    }
    return 'inv_' + h.toString(36);
  }

  function generateAudioId() {
    var ts = Date.now().toString(36);
    var rnd = Math.floor(Math.random() * 1679616).toString(36);
    return 'v' + ts + '_' + rnd;
  }

  function resolveShareBaseUrl(baseHref) {
    if (baseHref) {
      return baseHref;
    }
    if (global.location && global.location.protocol === 'https:' &&
      global.location.hostname !== 'localhost' &&
      global.location.hostname !== '127.0.0.1') {
      var cleanPath = String(global.location.pathname || '/').replace(/index\.html$/i, '');
      if (cleanPath.charAt(cleanPath.length - 1) !== '/') {
        cleanPath += '/';
      }
      return global.location.origin + cleanPath;
    }
    return PROD_BASE_URL;
  }

  /* ==========================================================
     1. 브라우저 IndexedDB 질문별 실제 육성 보관소 (선택 카드 A)
     ========================================================== */
  function openVoiceDb(onSuccess, onError) {
    if (!global.indexedDB) {
      if (onError) {
        onError('IndexedDB 미지원');
      }
      return;
    }
    try {
      var req = global.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = function (ev) {
        var db = ev.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = function (ev) {
        if (onSuccess) {
          onSuccess(ev.target.result);
        }
      };
      req.onerror = function () {
        if (onError) {
          onError('IndexedDB 열기 실패');
        }
      };
    } catch (e) {
      if (onError) {
        onError('IndexedDB 예외');
      }
    }
  }

  function saveLocalVoicePack(packId, voicePayload, onDone) {
    var id = String(packId || generateAudioId());
    var refDataUrl = '';
    var durSec = 0;
    var qAudios = [];
    if (typeof voicePayload === 'string') {
      refDataUrl = voicePayload;
    } else if (Array.isArray(voicePayload)) {
      qAudios = voicePayload.slice(0);
    } else if (voicePayload && typeof voicePayload === 'object') {
      refDataUrl = String(voicePayload.refVoiceDataUrl || '');
      durSec = Number(voicePayload.durationSec) || 0;
      qAudios = Array.isArray(voicePayload.questionsAudio) ? voicePayload.questionsAudio.slice(0) : [];
    }
    var record = {
      id: id,
      refVoiceDataUrl: refDataUrl,
      durationSec: durSec,
      questionsAudio: qAudios,
      savedAt: Date.now()
    };
    memoryVoiceStore[id] = record;

    openVoiceDb(function (db) {
      try {
        var tx = db.transaction([IDB_STORE], 'readwrite');
        var store = tx.objectStore(IDB_STORE);
        store.put(record);
        tx.oncomplete = function () {
          if (onDone) {
            onDone(id, true);
          }
        };
        tx.onerror = function () {
          if (onDone) {
            onDone(id, false);
          }
        };
      } catch (e) {
        if (onDone) {
          onDone(id, false);
        }
      }
    }, function () {
      if (onDone) {
        onDone(id, false);
      }
    });
  }

  function loadLocalVoicePack(packId, onDone) {
    var id = String(packId || '');
    if (!id) {
      if (onDone) {
        onDone(null);
      }
      return;
    }
    if (memoryVoiceStore[id]) {
      if (onDone) {
        onDone(memoryVoiceStore[id]);
      }
      return;
    }
    openVoiceDb(function (db) {
      try {
        var tx = db.transaction([IDB_STORE], 'readonly');
        var store = tx.objectStore(IDB_STORE);
        var req = store.get(id);
        req.onsuccess = function () {
          var res = req.result;
          if (res) {
            memoryVoiceStore[id] = res;
            if (onDone) {
              onDone(res);
            }
          } else if (onDone) {
            onDone(null);
          }
        };
        req.onerror = function () {
          if (onDone) {
            onDone(null);
          }
        };
      } catch (e) {
        if (onDone) {
          onDone(null);
        }
      }
    }, function () {
      if (onDone) {
        onDone(null);
      }
    });
  }

  function clearAllLocalVoicePacks() {
    memoryVoiceStore = {};
    openVoiceDb(function (db) {
      try {
        var tx = db.transaction([IDB_STORE], 'readwrite');
        tx.objectStore(IDB_STORE).clear();
      } catch (e) {
        /* ignore */
      }
    });
  }

  /* ==========================================================
     2. Supabase Storage REST API 연동 (선택 카드 B)
     ========================================================== */
  function getSupabaseConfig() {
    var def = { url: '', anonKey: '', bucket: 'kgab-voice-notes' };
    try {
      var raw = global.localStorage.getItem(SUPABASE_CFG_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          def.url = String(parsed.url || '').replace(/\/+$/, '').trim();
          def.anonKey = String(parsed.anonKey || '').trim();
          def.bucket = String(parsed.bucket || 'kgab-voice-notes').trim() || 'kgab-voice-notes';
        }
      }
    } catch (e) {
      /* ignore */
    }
    return def;
  }

  function saveSupabaseConfig(cfg) {
    var clean = {
      url: String((cfg && cfg.url) || '').replace(/\/+$/, '').trim(),
      anonKey: String((cfg && cfg.anonKey) || '').trim(),
      bucket: String((cfg && cfg.bucket) || 'kgab-voice-notes').trim() || 'kgab-voice-notes'
    };
    try {
      global.localStorage.setItem(SUPABASE_CFG_KEY, JSON.stringify(clean));
    } catch (e) {
      /* ignore */
    }
    return clean;
  }

  function uploadVoicePackToSupabase(voicePayload, cfgInput, onSuccess, onError) {
    var cfg = cfgInput && cfgInput.url ? {
      url: String(cfgInput.url).replace(/\/+$/, '').trim(),
      anonKey: String(cfgInput.anonKey || '').trim(),
      bucket: String(cfgInput.bucket || 'kgab-voice-notes').trim() || 'kgab-voice-notes'
    } : getSupabaseConfig();

    if (!cfg.url || !cfg.anonKey) {
      if (onError) {
        onError('Supabase 저장소 주소(URL) 또는 공개 키(Anon Key)가 설정되지 않았습니다.');
      }
      return;
    }
    if (typeof global.fetch !== 'function') {
      if (onError) {
        onError('이 브라우저에서는 클라우드 전송을 사용할 수 없습니다.');
      }
      return;
    }

    var audioId = generateAudioId();
    var objectPath = 'kgab_voice_' + audioId + '.json';
    var endpoint = cfg.url + '/storage/v1/object/' + encodeURIComponent(cfg.bucket) + '/' + encodeURIComponent(objectPath);
    var refUrl = (typeof voicePayload === 'string') ? voicePayload : ((voicePayload && voicePayload.refVoiceDataUrl) || '');
    var durSec = (voicePayload && typeof voicePayload === 'object') ? (Number(voicePayload.durationSec) || 0) : 0;
    var qAudios = Array.isArray(voicePayload) ? voicePayload : ((voicePayload && Array.isArray(voicePayload.questionsAudio)) ? voicePayload.questionsAudio : []);
    var bodyPayload = JSON.stringify({
      audioId: audioId,
      refVoiceDataUrl: refUrl,
      durationSec: durSec,
      questionsAudio: qAudios,
      createdAt: Date.now()
    });

    try {
      global.fetch(endpoint, {
        method: 'POST',
        headers: {
          'apikey': cfg.anonKey,
          'Authorization': 'Bearer ' + cfg.anonKey,
          'Content-Type': 'application/json',
          'x-upsert': 'true'
        },
        body: bodyPayload
      }).then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.text();
      }).then(function () {
        if (onSuccess) {
          onSuccess({
            audioId: audioId,
            publicBase: cfg.url + '/storage/v1/object/public/' + encodeURIComponent(cfg.bucket)
          });
        }
      })['catch'](function (err) {
        if (onError) {
          onError(err && err.message ? err.message : '클라우드 업로드에 실패했습니다.');
        }
      });
    } catch (e) {
      if (onError) {
        onError('클라우드 요청 중 문제가 발생했습니다.');
      }
    }
  }

  function fetchVoicePackFromSupabase(audioId, publicBase, onSuccess, onError) {
    if (!audioId || typeof global.fetch !== 'function') {
      if (onError) {
        onError('음성 고유 번호가 없습니다.');
      }
      return;
    }
    var base = String(publicBase || '').replace(/\/+$/, '');
    if (!base) {
      var cfg = getSupabaseConfig();
      if (cfg.url) {
        base = cfg.url + '/storage/v1/object/public/' + encodeURIComponent(cfg.bucket);
      }
    }
    if (!base) {
      if (onError) {
        onError('클라우드 음성 저장소 주소가 없습니다.');
      }
      return;
    }

    var url = base + '/kgab_voice_' + encodeURIComponent(audioId) + '.json';
    try {
      global.fetch(url, { method: 'GET', cache: 'no-store' }).then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.json();
      }).then(function (data) {
        if (data && (data.refVoiceDataUrl || Array.isArray(data.questionsAudio))) {
          if (onSuccess) {
            onSuccess(data);
          }
        } else if (onError) {
          onError('음성 데이터 형식이 올바르지 않습니다.');
        }
      })['catch'](function () {
        if (onError) {
          onError('클라우드 음성을 불러오지 못해 다정한 AI 목소리로 읽어 드립니다.');
        }
      });
    } catch (e) {
      if (onError) {
        onError('클라우드 음성을 불러오지 못했습니다.');
      }
    }
  }

  /* ==========================================================
     3. 초대 URL 생성 및 복원 (?invite=... & 선택적 ?audioId=...)
     ========================================================== */
  function createInviteUrl(payload, baseHref, cloudAudioMeta) {
    var cleanQuestions = [];
    var rawQ = payload.questions || [];
    var i;
    for (i = 0; i < rawQ.length; i++) {
      var q = String(rawQ[i] || '').replace(/\s+/g, ' ').trim();
      if (q) {
        cleanQuestions.push(q);
      }
      if (cleanQuestions.length >= 5) {
        break;
      }
    }

    var compact = {
      v: 4,
      p: String(payload.partnerName || '가족').trim(),
      a: String(payload.authorHonorific || payload.authorName || '어머니').trim(),
      an: String(payload.authorName || '').trim(),
      r: String(payload.role || 'child'),
      w: parseInt(payload.week, 10) || 1,
      q: cleanQuestions
    };
    if (cloudAudioMeta && cloudAudioMeta.publicBase) {
      compact.sb = cloudAudioMeta.publicBase;
    }

    var jsonStr = JSON.stringify(compact);
    var token = encodeUtf8Base64(jsonStr);
    var base = resolveShareBaseUrl(baseHref);
    var finalUrl = base + '?invite=' + encodeURIComponent(token);
    if (cloudAudioMeta && cloudAudioMeta.audioId) {
      finalUrl += '&audioId=' + encodeURIComponent(cloudAudioMeta.audioId);
    }
    return finalUrl;
  }

  function createCloudInviteUrl(id, baseHref) {
    var base = resolveShareBaseUrl(baseHref);
    return base + '?id=' + encodeURIComponent(String(id || '').trim());
  }

  function getQueryParam(searchStr, key) {
    var query = String(searchStr || '').replace(/^\?/, '');
    if (!query) {
      return '';
    }
    var pairs = query.split('&');
    var i;
    for (i = 0; i < pairs.length; i++) {
      var idx = pairs[i].indexOf('=');
      if (idx === -1) {
        continue;
      }
      var k = decodeURIComponent(pairs[i].slice(0, idx));
      if (k === key) {
        return decodeURIComponent(pairs[i].slice(idx + 1).replace(/\+/g, '%20'));
      }
    }
    return '';
  }

  function parseInviteToken(token, audioId) {
    if (!token) {
      return null;
    }
    var parsed = null;
    try {
      var decoded = decodeUtf8Base64(token);
      parsed = JSON.parse(decoded);
    } catch (e1) {
      try {
        parsed = JSON.parse(decodeURIComponent(token));
      } catch (e2) {
        return null;
      }
    }
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }

    var questions = [];
    var rawQ = parsed.q || parsed.questions || [];
    var i;
    for (i = 0; i < rawQ.length; i++) {
      var item = String(rawQ[i] || '').trim();
      if (item) {
        questions.push(item);
      }
    }

    var parsedHonorific = String(parsed.a || parsed.authorHonorific || '저자님').trim();
    var parsedBookName = String(parsed.an || parsed.authorName || '').trim();
    return {
      inviteId: hashInviteKey(token + '|' + (audioId || '')),
      partnerName: String(parsed.p || parsed.partnerName || '가족').trim(),
      authorHonorific: parsedHonorific,
      authorName: parsedBookName,
      role: String(parsed.r || parsed.role || 'child'),
      week: parseInt(parsed.w || parsed.week, 10) || 1,
      questions: questions,
      audioId: String(audioId || '').trim(),
      supabasePublicBase: String(parsed.sb || '').trim(),
      voiceDataUrl: '',
      avatarDataUrl: ''
    };
  }

  function parseInviteFromLocation(searchStr) {
    var rawSearch = typeof searchStr === 'string' ? searchStr : (global.location ? global.location.search : '');
    var token = getQueryParam(rawSearch, 'invite');
    if (!token) {
      return null;
    }
    var audioId = getQueryParam(rawSearch, 'audioId');
    return parseInviteToken(token, audioId);
  }

  function getCloudInviteIdFromLocation(searchStr) {
    var rawSearch = typeof searchStr === 'string' ? searchStr : (global.location ? global.location.search : '');
    return getQueryParam(rawSearch, 'id');
  }

  function fetchInviteFromCloud(id, onSuccess, onError) {
    if (!id || typeof global.fetch !== 'function') {
      if (onError) {
        onError('초대 정보를 불러올 수 없습니다.');
      }
      return;
    }
    try {
      global.fetch('/api/invite?id=' + encodeURIComponent(id), {
        method: 'GET',
        cache: 'no-store'
      }).then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      }).then(function (result) {
        if (!result.ok || !result.data || !result.data.partnerName) {
          if (onError) {
            onError((result.data && result.data.error) ? result.data.error : '초대 정보를 찾지 못했습니다.');
          }
          return;
        }
        var d = result.data;
        if (onSuccess) {
          onSuccess({
            inviteId: 'cloud_' + id,
            partnerName: String(d.partnerName || '가족').trim(),
            authorName: String(d.authorName || '저자님').trim(),
            role: String(d.role || 'child'),
            week: parseInt(d.week, 10) || 1,
            questions: Array.isArray(d.questions) ? d.questions : [],
            voiceDataUrl: d.voiceDataUrl || '',
            avatarDataUrl: d.avatarDataUrl || ''
          });
        }
      })['catch'](function () {
        if (onError) {
          onError('초대 정보를 불러오는 중 네트워크 문제가 생겼습니다.');
        }
      });
    } catch (e) {
      if (onError) {
        onError('초대 정보를 불러오지 못했습니다.');
      }
    }
  }

  function safeHonorific(call, role) {
    if (global.KGAB_FAMILY_DATA && global.KGAB_FAMILY_DATA.formatHonorificCall) {
      return global.KGAB_FAMILY_DATA.formatHonorificCall(call, role);
    }
    var trimmed = String(call || '').trim();
    if (!trimmed) {
      if (role === 'grandchild') {
        return '할머니';
      }
      if (role === 'child') {
        return '어머니';
      }
      return '저자님';
    }
    return trimmed;
  }

  function getSampleFilialQuestions(role, authorCallName) {
    var call = safeHonorific(authorCallName, role);
    if (role === 'grandchild') {
      return [
        call + ', 어릴 때 제일 좋아하셨던 간식이나 음식은 뭐였어요?',
        call + '께서 저만했을 때 동네 친구들하고 제일 재미있게 놀던 놀이가 궁금해요!',
        '우리 부모님이 어릴 때 말썽 피웠던 재미있는 기억 하나만 알려주세요!',
        call + '께서 살면서 저한테 꼭 물려주고 싶은 지혜 한마디가 있으세요?'
      ];
    }
    if (role === 'chronicler') {
      return [
        call + ', 어린 시절 고향 집에서 가장 기억에 남는 음식이나 냄새가 있으신가요?',
        '젊은 시절 가장 가슴 뛰게 만들었던 노래나 아끼던 물건은 무엇이었나요?',
        '살아오시며 가장 뿌듯하고 자랑스러웠던 순간 하나를 들려주시겠어요?',
        '다음 세대와 가족들에게 꼭 전해 주고 싶은 삶의 지혜 한마디는 무엇인가요?'
      ];
    }
    return [
      call + ', 어릴 적 고향 집에서 제일 맛있게 드셨던 음식 기억나세요?',
      '스무 살 무렵에 ' + call + '께서 제일 아끼던 물건이나 좋아하던 노래는 뭐였어요?',
      '저 키우시면서 제일 웃겼거나 뿌듯하셨던 날 하나만 들려주세요.',
      '앞으로 저랑 같이 가 보고 싶은 곳이나 드시고 싶은 음식이 있으세요?'
    ];
  }

  function buildKakaoShareMessage(payload, url, hasRecordedVoice) {
    var sender = payload.partnerName || '가족';
    var authorCall = safeHonorific(payload.authorHonorific || payload.authorName, payload.role);
    var subjectParticle = josa(sender, '이', '가');
    if (hasRecordedVoice) {
      return '💌 ' + sender + '의 30초 기준 목소리와 질문이 도착했어요!\n\n' +
        authorCall + ', 아래 파란 글씨를 꾹 누르시면 ' + sender + '의 녹음된 따뜻한 목소리와 질문이 바로 들려요. 편하게 말로 대답해 주세요!\n\n' +
        url;
    }
    return '💌 ' + sender + '에게서 안부 질문이 도착했어요!\n\n' +
      authorCall + ', 아래 파란 글씨를 꾹 누르시면 ' + sender + subjectParticle + ' 여쭤보는 질문이 다정한 목소리로 바로 열려요. 편하게 말로 대답해 주세요!\n\n' +
      url;
  }

  global.KGAB_FAMILY_INVITE = {
    PROD_BASE_URL: PROD_BASE_URL,
    encodeUtf8Base64: encodeUtf8Base64,
    decodeUtf8Base64: decodeUtf8Base64,
    hashInviteKey: hashInviteKey,
    generateAudioId: generateAudioId,
    saveLocalVoicePack: saveLocalVoicePack,
    loadLocalVoicePack: loadLocalVoicePack,
    clearAllLocalVoicePacks: clearAllLocalVoicePacks,
    getSupabaseConfig: getSupabaseConfig,
    saveSupabaseConfig: saveSupabaseConfig,
    uploadVoicePackToSupabase: uploadVoicePackToSupabase,
    fetchVoicePackFromSupabase: fetchVoicePackFromSupabase,
    createInviteUrl: createInviteUrl,
    createCloudInviteUrl: createCloudInviteUrl,
    parseInviteToken: parseInviteToken,
    parseInviteFromLocation: parseInviteFromLocation,
    getCloudInviteIdFromLocation: getCloudInviteIdFromLocation,
    fetchInviteFromCloud: fetchInviteFromCloud,
    getSampleFilialQuestions: getSampleFilialQuestions,
    buildKakaoShareMessage: buildKakaoShareMessage
  };
})(window);
