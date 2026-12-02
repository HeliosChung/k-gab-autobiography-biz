/* ==========================================================
   K-GAB 가족대화 자서전 — 자녀·손주용 효도 질문 초대 링크 엔진
   UTF-8 한글 깨짐 완전 방지 (URL-safe Base64 + 다중 폴백 복원)
   Vanilla ES5 전용
   ========================================================== */
(function (global) {
  'use strict';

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

  /* 초대 데이터 -> ?invite=... 링크 생성 */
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
      v: 1,
      p: String(payload.partnerName || '큰딸 예지').trim(),
      a: String(payload.authorName || '엄마').trim(),
      r: String(payload.role || 'child'),
      w: parseInt(payload.week, 10) || 1,
      q: cleanQuestions
    };

    var jsonStr = JSON.stringify(compact);
    var token = encodeUtf8Base64(jsonStr);

    var base = baseHref || (global.location ? (global.location.origin + global.location.pathname) : 'index.html');
    if (base.indexOf('file://') === 0 || base.indexOf('null') === 0) {
      base = global.location ? global.location.href.split('?')[0].split('#')[0] : 'index.html';
    }
    return base + '?invite=' + encodeURIComponent(token);
  }

  /* URL 쿼리스트링에서 invite 파라미터 파싱 */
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
      partnerName: String(parsed.p || parsed.partnerName || '가족').trim(),
      authorName: String(parsed.a || parsed.authorName || '저자님').trim(),
      role: String(parsed.r || parsed.role || 'child'),
      week: parseInt(parsed.w || parsed.week, 10) || 1,
      questions: questions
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

  /* 추천 효도 질문 4개 샘플 */
  function getSampleFilialQuestions(role) {
    if (role === 'grandchild') {
      return [
        '할머니, 어릴 때 제일 좋아하셨던 간식이나 음식은 뭐였어요?',
        '할머니가 저만했을 때 동네 친구들하고 제일 재미있게 놀던 놀이가 궁금해요!',
        '우리 엄마(아빠)가 어릴 때 말썽 피웠던 재미있는 기억 하나만 알려주세요!',
        '할머니가 살면서 저한테 꼭 물려주고 싶은 지혜 한마디가 있으세요?'
      ];
    }
    return [
      '엄마, 어릴 적 고향 집에서 제일 맛있게 드셨던 음식 기억나세요?',
      '스무 살 무렵에 엄마가 제일 아끼던 물건이나 좋아하던 노래는 뭐였어요?',
      '저 키우시면서 제일 웃겼거나 뿌듯하셨던 날 하나만 들려주세요.',
      '앞으로 저랑 같이 가 보고 싶은 곳이나 드시고 싶은 음식이 있으세요?'
    ];
  }

  /* 카카오톡 공유 문구 조합 */
  function buildKakaoShareMessage(payload, url) {
    var sender = payload.partnerName || '가족';
    var author = payload.authorName || '어르신';
    return '💌 ' + sender + '에게서 안부 대화가 도착했어요!\n\n' +
      author + ', 아래 파란 글씨를 꾹 누르시면 ' + sender + '가 여쭤보는 질문이 바로 열려요. 말로 편하게 대답해 주세요!\n\n' +
      url;
  }

  global.KGAB_FAMILY_INVITE = {
    encodeUtf8Base64: encodeUtf8Base64,
    decodeUtf8Base64: decodeUtf8Base64,
    createInviteUrl: createInviteUrl,
    parseInviteToken: parseInviteToken,
    parseInviteFromLocation: parseInviteFromLocation,
    getSampleFilialQuestions: getSampleFilialQuestions,
    buildKakaoShareMessage: buildKakaoShareMessage
  };
})(window);
