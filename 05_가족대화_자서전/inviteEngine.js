/* ==========================================================
   K-GAB 가족대화 자서전 — 자녀·손주용 효도 질문 초대 링크 & 하이브리드 보관함 엔진
   - 기본(무서버): UTF-8 한글 깨짐 방지 URL-safe Base64 (?invite=...)
   - 선택(10초 육성 안부): Netlify Blobs 임시 보관함 (?id=..., 30일 자동 파기)
   - 미연결·오프라인 시 무서버 링크로 자동 폴백
   Vanilla ES5 전용
   ========================================================== */
(function (global) {
  'use strict';

  var PROD_BASE_URL = 'https://k-gab-family-talk.netlify.app/';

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

  /* 동일 초대 링크 재접속 시 이어하기용 결정론적 세션 해시 */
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

  /* 공유용 기준 도메인 계산 (로컬 파일·localhost에서도 어머니 폰에서 열리는 배포 도메인 보정) */
  function resolveShareBaseUrl(baseHref) {
    if (baseHref) {
      return baseHref;
    }
    if (global.location && global.location.protocol === 'https:' &&
      global.location.hostname !== 'localhost' &&
      global.location.hostname !== '127.0.0.1') {
      return global.location.origin + global.location.pathname;
    }
    return PROD_BASE_URL;
  }

  /* 무서버 초대 데이터 -> ?invite=... 링크 생성 */
  function createInviteUrl(payload, baseHref) {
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
      v: 2,
      p: String(payload.partnerName || '가족').trim(),
      a: String(payload.authorName || '어머니').trim(),
      r: String(payload.role || 'child'),
      w: parseInt(payload.week, 10) || 1,
      q: cleanQuestions
    };

    var jsonStr = JSON.stringify(compact);
    var token = encodeUtf8Base64(jsonStr);
    var base = resolveShareBaseUrl(baseHref);
    return base + '?invite=' + encodeURIComponent(token);
  }

  /* 짧은 보관함 링크(?id=...) 생성 */
  function createCloudInviteUrl(id, baseHref) {
    var base = resolveShareBaseUrl(baseHref);
    return base + '?id=' + encodeURIComponent(String(id || '').trim());
  }

  /* URL 쿼리스트링에서 파라미터 파싱 */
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

  /* 토큰 문자열 복원 */
  function parseInviteToken(token) {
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

    return {
      inviteId: hashInviteKey(token),
      partnerName: String(parsed.p || parsed.partnerName || '가족').trim(),
      authorName: String(parsed.a || parsed.authorName || '저자님').trim(),
      role: String(parsed.r || parsed.role || 'child'),
      week: parseInt(parsed.w || parsed.week, 10) || 1,
      questions: questions,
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
    return parseInviteToken(token);
  }

  function getCloudInviteIdFromLocation(searchStr) {
    var rawSearch = typeof searchStr === 'string' ? searchStr : (global.location ? global.location.search : '');
    return getQueryParam(rawSearch, 'id');
  }

  /* Netlify Blobs 임시 보관함 업로드 (10초 안부 육성 + 사진) */
  function uploadInviteToCloud(payload, onSuccess, onError) {
    if (typeof global.fetch !== 'function' || (global.location && global.location.protocol === 'file:')) {
      if (onError) {
        onError('로컬 환경에서는 임시 보관함을 사용할 수 없습니다.');
      }
      return;
    }
    try {
      global.fetch('/api/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }
        return res.json();
      }).then(function (data) {
        if (data && data.id) {
          if (onSuccess) {
            onSuccess(data.id);
          }
        } else if (onError) {
          onError('보관함 번호를 받지 못했습니다.');
        }
      })['catch'](function (err) {
        if (onError) {
          onError(err && err.message ? err.message : '보관함 연결 실패');
        }
      });
    } catch (e) {
      if (onError) {
        onError('보관함 요청 중 오류가 발생했습니다.');
      }
    }
  }

  /* Netlify Blobs 임시 보관함 조회 (?id=...) */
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

  /* 추천 효도 질문 4개 샘플 (입력한 어르신 호칭 동적 치환) */
  function getSampleFilialQuestions(role, authorCallName) {
    var call = String(authorCallName || '').trim();
    if (role === 'grandchild') {
      var gCall = call || '할머니';
      return [
        gCall + ', 어릴 때 제일 좋아하셨던 간식이나 음식은 뭐였어요?',
        gCall + josa(gCall, '이', '가') + ' 저만했을 때 동네 친구들하고 제일 재미있게 놀던 놀이가 궁금해요!',
        '우리 부모님이 어릴 때 말썽 피웠던 재미있는 기억 하나만 알려주세요!',
        gCall + josa(gCall, '이', '가') + ' 살면서 저한테 꼭 물려주고 싶은 지혜 한마디가 있으세요?'
      ];
    }
    if (role === 'chronicler') {
      var rCall = call || '저자님';
      return [
        rCall + ', 어린 시절 고향 집에서 가장 기억에 남는 음식이나 냄새가 있으신가요?',
        '젊은 시절 가장 가슴 뛰게 만들었던 노래나 아끼던 물건은 무엇이었나요?',
        '살아오시며 가장 뿌듯하고 자랑스러웠던 순간 하나를 들려주시겠어요?',
        '다음 세대와 가족들에게 꼭 전해 주고 싶은 삶의 지혜 한마디는 무엇인가요?'
      ];
    }
    var cCall = call || '어머니';
    return [
      cCall + ', 어릴 적 고향 집에서 제일 맛있게 드셨던 음식 기억나세요?',
      '스무 살 무렵에 ' + cCall + josa(cCall, '이', '가') + ' 제일 아끼던 물건이나 좋아하던 노래는 뭐였어요?',
      '저 키우시면서 제일 웃겼거나 뿌듯하셨던 날 하나만 들려주세요.',
      '앞으로 저랑 같이 가 보고 싶은 곳이나 드시고 싶은 음식이 있으세요?'
    ];
  }

  /* 카카오톡 공유 문구 조합 (받침 조사 보정) */
  function buildKakaoShareMessage(payload, url, hasVoiceGreeting) {
    var sender = payload.partnerName || '가족';
    var author = payload.authorName || '어르신';
    var subjectParticle = josa(sender, '이', '가');
    if (hasVoiceGreeting) {
      return '💌 ' + sender + '에게서 안부 목소리와 질문이 도착했어요!\n\n' +
        author + ', 아래 파란 글씨를 꾹 누르시면 ' + sender + '의 안부 목소리와 질문이 바로 열려요. 편하게 말로 대답해 주세요!\n\n' +
        url;
    }
    return '💌 ' + sender + '에게서 안부 질문이 도착했어요!\n\n' +
      author + ', 아래 파란 글씨를 꾹 누르시면 ' + sender + subjectParticle + ' 여쭤보는 질문이 바로 열려요. 편하게 말로 대답해 주세요!\n\n' +
      url;
  }

  global.KGAB_FAMILY_INVITE = {
    PROD_BASE_URL: PROD_BASE_URL,
    encodeUtf8Base64: encodeUtf8Base64,
    decodeUtf8Base64: decodeUtf8Base64,
    hashInviteKey: hashInviteKey,
    createInviteUrl: createInviteUrl,
    createCloudInviteUrl: createCloudInviteUrl,
    parseInviteToken: parseInviteToken,
    parseInviteFromLocation: parseInviteFromLocation,
    getCloudInviteIdFromLocation: getCloudInviteIdFromLocation,
    uploadInviteToCloud: uploadInviteToCloud,
    fetchInviteFromCloud: fetchInviteFromCloud,
    getSampleFilialQuestions: getSampleFilialQuestions,
    buildKakaoShareMessage: buildKakaoShareMessage
  };
})(window);
