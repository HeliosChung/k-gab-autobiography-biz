/* ==========================================================
   K-GAB 가족대화 자서전 — 지능형 필사 비서 & 빨간 펜 3단어 수술 엔진
   - 채팅 조각 -> 1인칭 자서전 원고(400~1,200자) 통합
   - 상투적 미화 · 기계적 번역투 · 허구의 수식 3대 교정
   - 저자님 고유 사투리·정겨운 입말 100% 보호 원칙
   - 전화번호·상세 주소·주민번호 등 개인정보 감지 및 가리기
   Vanilla ES5 전용
   ========================================================== */
(function (global) {
  'use strict';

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

  function ensureSentenceEnding(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    if (!s) {
      return '';
    }
    if (/[.!?…]$/.test(s)) {
      return s;
    }
    return s + '.';
  }

  /* 구어체 채움말만 아주 가볍게 정리하되 사투리·입말은 절대 건드리지 않음 */
  function gentleCleanForEssay(text) {
    var s = String(text || '').replace(/\s+/g, ' ').trim();
    s = s.replace(/^(음+|어+|그+|저기+|있잖아|있잖아요)[,.]?\s+/g, '');
    return ensureSentenceEnding(s);
  }

  /* 답변 목록에서 원고용 핵심 단어 최대 2개 추출 */
  function extractTopKeywords(answers) {
    var result = [];
    var seen = {};
    var i;
    for (i = 0; i < answers.length; i++) {
      var k = '';
      if (global.KGAB_FAMILY_DATA && global.KGAB_FAMILY_DATA.extractKeyPhrase) {
        k = global.KGAB_FAMILY_DATA.extractKeyPhrase(answers[i]);
      }
      if (k && !seen[k]) {
        seen[k] = true;
        result.push(k);
      }
      if (result.length >= 2) {
        break;
      }
    }
    return result;
  }

  /* 대화 조각 -> 1인칭 자서전 원고(400~1,200자) 통합 */
  function weaveManuscript(options) {
    var weekObj = options.weekObj || { week: 1, title: '1주 뿌리와 가족', shortTitle: '뿌리와 가족' };
    var partnerName = options.partnerName || '가족';
    var authorName = options.authorName || '저자님';
    var messages = options.messages || [];

    var answers = [];
    var i;
    for (i = 0; i < messages.length; i++) {
      if (messages[i].sender === 'author' && !messages[i].isUnclear && String(messages[i].text || '').trim()) {
        var rawAns = String(messages[i].text).trim();
        if (global.KGAB_FAMILY_DATA && global.KGAB_FAMILY_DATA.correctVoiceMisrecognition) {
          rawAns = global.KGAB_FAMILY_DATA.correctVoiceMisrecognition(rawAns).correctedText;
        }
        answers.push(rawAns);
      }
    }

    var keywords = extractTopKeywords(answers);
    var kw1 = keywords[0] || weekObj.shortTitle;
    var kw2 = keywords[1] || '';

    /* 추천 제목 3종 (조사 자동 보정) */
    var titles = [];
    titles.push(kw1 + josa(kw1, '이', '가') + ' 남겨 준 내 삶의 온기');
    if (kw2) {
      titles.push(kw1 + josa(kw1, '과', '와') + ' ' + kw2 + ', ' + partnerName + '에게 들려주는 이야기');
    } else {
      titles.push(partnerName + '에게 처음 꺼내어 놓은 ' + weekObj.shortTitle + ' 이야기');
    }
    titles.push('내 기억 속 ' + kw1 + ', 오늘 다시 불러 본 그 시절');

    /* 1인칭 에세이 문단 구성 (저자님 구술 원문 중심, 과장·허구 배제) */
    var paragraphs = [];

    /* 도입부: 가족과의 대화로 기억의 문을 연 실제 계기 */
    var opener = '오늘 ' + partnerName + josa(partnerName, '과', '와') + ' 마주 앉아 "' + weekObj.shortTitle + '"에 대한 이야기를 천천히 나누어 보았다. ' +
      '평소에는 바쁘고 쑥스러워 좀처럼 꺼내지 못했던 옛 기억이, 다정한 질문 하나에 실려 오랜 서랍 속에서 하나씩 모습을 드러냈다.';
    paragraphs.push(opener);

    /* 본문: 답변 조각들을 흐름에 맞게 자연스럽게 엮음 */
    if (answers.length >= 1) {
      var p1 = '가장 먼저 머릿속에 떠오른 기억은 이것이다. ' + gentleCleanForEssay(answers[0]);
      if (answers.length >= 2) {
        p1 += ' 그 시절 장면을 조금 더 가만히 들여다보니 함께했던 얼굴과 정겨운 기운이 선명하게 되살아났다. ' + gentleCleanForEssay(answers[1]);
      }
      paragraphs.push(p1);
    }

    if (answers.length >= 3) {
      var midBody = '이야기가 이어질수록 그 기억이 오늘의 나에게 남긴 뜻도 또렷해졌다. ';
      for (i = 2; i < answers.length; i++) {
        midBody += gentleCleanForEssay(answers[i]) + (i < answers.length - 1 ? ' ' : '');
      }
      paragraphs.push(midBody);
    } else if (answers.length === 2) {
      paragraphs.push('짧게 나눈 대화였지만 "' + kw1 + '"에 얽힌 이야기를 소리 내어 말해 보고 나니, 잊고 지냈던 그날의 온기가 마음 한구석에 다시 따뜻하게 번지는 기분이 들었다.');
    }

    /* 마무리: 세대공감 착지 (400~1,200자 적정 범위 유지) */
    var closing = '세월이 흘러 많은 것이 변했지만, 오늘 ' + partnerName + '에게 들려준 이 기억만큼은 내 삶을 지탱해 온 소중한 뿌리로 남아 있다. ' +
      '말로 꺼내어 글로 옮겨 두고 나니 비로소 한 편의 기록이 되어 가족 곁에 오래 남을 수 있겠다는 든든한 마음이 든다.';
    paragraphs.push(closing);

    var essayText = paragraphs.join('\n\n');

    /* 분량이 400자 미만으로 너무 짧으면 사실 추가 없이 회고 여운 문장 1줄만 부드럽게 보완 */
    if (essayText.length < 400) {
      essayText += '\n\n앞으로도 이렇게 소소한 안부를 나누며 내 인생의 한 장면을 차곡차곡 남겨 두고 싶다. 오늘 ' + authorName + '의 목소리로 기록한 이 이야기가 가족들에게 작은 미소로 전해지기를 바란다.';
    }

    return {
      defaultTitle: titles[0],
      titleSuggestions: titles,
      text: essayText,
      charCount: essayText.length,
      answerCount: answers.length
    };
  }

  /* ==========================================================
     빨간 펜 3단어 수술 엔진
     ① 상투적 미화  ② 기계적 번역투  ③ 허구의 수식
     + 사투리·구수한 입말 100% 보호 탐지
     ========================================================== */
  var RED_PEN_RULES = [
    /* ① 상투적 미화 */
    {
      category: '상투적 미화',
      pattern: /찬란한 여정/g,
      replacement: '걸어온 세월',
      reason: '과한 미화 대신 담백한 우리말로 고쳤어요.'
    },
    {
      category: '상투적 미화',
      pattern: /가슴 벅찬 감동/g,
      replacement: '마음이 뭉클한 기분',
      reason: '상투적 감탄보다 진솔한 느낌으로 다듬었어요.'
    },
    {
      category: '상투적 미화',
      pattern: /눈부신 기적/g,
      replacement: '고마운 일',
      reason: '과장된 꾸밈말을 덜어내어 진정성을 살렸어요.'
    },
    {
      category: '상투적 미화',
      pattern: /아름다운 선율/g,
      replacement: '정겨운 가락',
      reason: '책 속 말투 대신 따뜻한 입말로 바꿨어요.'
    },
    {
      category: '상투적 미화',
      pattern: /소중한 추억의 향연/g,
      replacement: '오래 기억에 남는 날들',
      reason: '낯선 미사여구를 일상어로 풀었어요.'
    },
    {
      category: '상투적 미화',
      pattern: /영원히 빛나는 별/g,
      replacement: '오래 잊히지 않는 기억',
      reason: '진부한 비유 대신 솔직한 표현으로 다듬었어요.'
    },
    {
      category: '상투적 미화',
      pattern: /가슴 깊이 새겨진/g,
      replacement: '마음에 오래 남은',
      reason: '자연스럽고 편안한 표현으로 줄였어요.'
    },
    /* ② 기계적 번역투 */
    {
      category: '기계적 번역투',
      pattern: /에 있어서/g,
      replacement: '에서',
      reason: '딱딱한 번역투 조사를 자연스럽게 고쳤어요.'
    },
    {
      category: '기계적 번역투',
      pattern: /라고 할 수 있다/g,
      replacement: '이다',
      reason: '돌려 말하는 번역투를 간결하게 다듬었어요.'
    },
    {
      category: '기계적 번역투',
      pattern: /하는 것이 가능했다/g,
      replacement: '할 수 있었다',
      reason: '기계적인 문장 끝을 우리말답게 고쳤어요.'
    },
    {
      category: '기계적 번역투',
      pattern: /에 대한 이야기를/g,
      replacement: '이야기를',
      reason: '군더더기 번역투("에 대한")를 덜어냈어요.'
    },
    {
      category: '기계적 번역투',
      pattern: /에 대한 기억/g,
      replacement: '기억',
      reason: '불필요한 번역투를 줄여 문장이 술술 읽히게 했어요.'
    },
    {
      category: '기계적 번역투',
      pattern: /로 인해/g,
      replacement: '때문에',
      reason: '딱딱한 표현 대신 친근한 말로 바꿨어요.'
    },
    {
      category: '기계적 번역투',
      pattern: /하는 바이다/g,
      replacement: '한다',
      reason: '공문서 같은 어미를 자연스럽게 풀었어요.'
    },
    /* ③ 허구의 수식 */
    {
      category: '허구의 수식',
      pattern: /마치 한 폭의 그림처럼/g,
      replacement: '눈앞에 선하게',
      reason: '실제 본 장면을 가리는 뻔한 수식을 뺐어요.'
    },
    {
      category: '허구의 수식',
      pattern: /운명처럼 다가온/g,
      replacement: '우연히 마주한',
      reason: '과장된 꾸밈 대신 사실 그대로 적었어요.'
    },
    {
      category: '허구의 수식',
      pattern: /형언할 수 없는/g,
      replacement: '말로 다 하기 어려운',
      reason: '어려운 한자 수식을 쉬운 말로 바꿨어요.'
    },
    {
      category: '허구의 수식',
      pattern: /그야말로 완벽한/g,
      replacement: '더없이 좋은',
      reason: '허구적 과장을 줄여 따뜻하게 다듬었어요.'
    },
    {
      category: '허구의 수식',
      pattern: /기적 같은 순간/g,
      replacement: '잊지 못할 순간',
      reason: '과한 수식을 덜고 진심을 살렸어요.'
    },
    {
      category: '허구의 수식',
      pattern: /오랜 서랍 속에서 하나씩 모습을 드러냈다/g,
      replacement: '하나씩 천천히 떠올랐다',
      reason: '꾸민 비유를 빼고 저자님의 말투에 맞게 담백하게 고쳤어요.'
    }
  ];

  /* 저자님 고유 사투리·정겨운 입말 보호 목록 (절대 수정하지 않고 격려 배지 표시) */
  var DIALECT_PATTERNS = [
    /[가-힣]*했지라/g,
    /[가-힣]*이지라/g,
    /[가-힣]*구먼/g,
    /[가-힣]*했제/g,
    /[가-힣]*셨제/g,
    /[가-힣]*였어유/g,
    /[가-힣]*했어유/g,
    /[가-힣]*하드라고/g,
    /[가-힣]*더라고/g,
    /[가-힣]*잖여/g,
    /[가-힣]*디야/g,
    /아따/g,
    /참말로/g,
    /워매/g,
    /거시기/g,
    /그려/g,
    /꽁보리밥/g,
    /배곯을까/g
  ];

  function detectPreservedDialects(text) {
    var found = [];
    var seen = {};
    var i, j, matches;
    for (i = 0; i < DIALECT_PATTERNS.length; i++) {
      matches = String(text || '').match(DIALECT_PATTERNS[i]);
      if (matches) {
        for (j = 0; j < matches.length; j++) {
          if (!seen[matches[j]]) {
            seen[matches[j]] = true;
            found.push(matches[j]);
          }
        }
      }
    }
    return found;
  }

  function runRedPenSurgery(text) {
    var original = String(text || '');
    var cleaned = original;
    var findings = [];
    var i;

    for (i = 0; i < RED_PEN_RULES.length; i++) {
      var rule = RED_PEN_RULES[i];
      var matches = cleaned.match(rule.pattern);
      if (matches && matches.length > 0) {
        findings.push({
          category: rule.category,
          before: matches[0],
          after: rule.replacement,
          reason: rule.reason,
          count: matches.length
        });
        cleaned = cleaned.replace(rule.pattern, rule.replacement);
      }
    }

    var dialects = detectPreservedDialects(original);

    return {
      original: original,
      revised: cleaned,
      findings: findings,
      preservedDialects: dialects,
      hasChanges: cleaned !== original
    };
  }

  /* ==========================================================
     개인정보(전화번호·상세 주소·주민번호) 실시간 감지 및 가리기
     ========================================================== */
  function detectPersonalInfo(text) {
    var s = String(text || '');
    var types = [];
    if (/(01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}|0\d{1,2}[-\s.]\d{3,4}[-\s.]\d{4})/.test(s)) {
      types.push('전화번호');
    }
    if (/\d{6}[-\s]?[1-4]\d{6}/.test(s)) {
      types.push('주민등록번호');
    }
    if (/([가-힣0-9]+(로|길)\s*\d+(-\d+)?(\s*\d+동)?(\s*\d+호)?|\d+동\s*\d+호|[가-힣]+아파트\s*\d+동)/.test(s)) {
      types.push('자세한 집 주소');
    }
    return {
      found: types.length > 0,
      types: types
    };
  }

  function maskPersonalInfo(text) {
    var s = String(text || '');
    s = s.replace(/(01[016789][-\s.]?\d{3,4}[-\s.]?\d{4}|0\d{1,2}[-\s.]\d{3,4}[-\s.]\d{4})/g, '[전화번호 비공개]');
    s = s.replace(/\d{6}[-\s]?[1-4]\d{6}/g, '[개인번호 비공개]');
    s = s.replace(/([가-힣]+아파트\s*\d+동(\s*\d+호)?|\d+동\s*\d+호|[가-힣0-9]+(로|길)\s*\d+(-\d+)?)/g, '[집 주소 비공개]');
    return s;
  }

  /* ==========================================================
     질문해 준 가족에게 보낼 답장 카드 생성 (전체 원고 보존 + 관계별 어투 + 서지 주체 표기)
     ========================================================== */
  function buildFamilyReplyCard(options) {
    var partnerName = options.partnerName || '사랑하는 가족';
    var authorName = options.authorName || '저자님';
    var role = options.role || 'child';
    var weekTitle = options.weekTitle || '1주 뿌리와 가족';
    var title = options.title || '오늘 나눈 내 인생 이야기';
    var body = String(options.body || '').trim();

    var greetingLine = '';
    if (role === 'grandchild' || role === 'child') {
      greetingLine = partnerName + ', 오늘 다정하게 안부 물어봐 줘서 참 고마웠어.\n' +
        '덕분에 잊고 있던 옛날이야기를 이렇게 한 편의 글로 남겼단다.';
    } else {
      greetingLine = partnerName + '님, 오늘 정성껏 질문해 주셔서 감사합니다.\n' +
        '덕분에 소중한 인생의 기억을 한 편의 자서전 글로 남겼습니다.';
    }

    return '💌 ' + partnerName + '에게 보내는 자서전 답장\n' +
      '━━━━━━━━━━━━━━━━━━\n' +
      '📖 [' + weekTitle + '] ' + title + '\n' +
      '✍️ 저자: ' + authorName + ' · 인터뷰어: ' + partnerName + '\n\n' +
      greetingLine + '\n\n' +
      body + '\n' +
      '━━━━━━━━━━━━━━━━━━\n' +
      '💛 저자 ' + authorName + ' 올림 (K-GAB 가족대화 자서전)';
  }

  /* PNG DataURL -> 모바일 Web Share API 전송용 File 객체 변환 */
  function dataUrlToPngFile(dataUrl, fileName) {
    try {
      var parts = String(dataUrl || '').split(',');
      if (parts.length < 2) {
        return null;
      }
      var binStr = global.atob(parts[1]);
      var len = binStr.length;
      var bytes = new Uint8Array(len);
      var i;
      for (i = 0; i < len; i++) {
        bytes[i] = binStr.charCodeAt(i);
      }
      var blob = new Blob([bytes], { type: 'image/png' });
      if (typeof global.File === 'function') {
        return new global.File([blob], fileName || '가족편지.png', { type: 'image/png' });
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  /* ==========================================================
     가족에게 보낼 예쁜 편지 그림 (1080x1440 모바일 엽서 Canvas PNG)
     ========================================================== */
  function wrapCanvasLines(ctx, text, maxWidth, maxLines) {
    var paragraphs = String(text || '').split(/\n+/);
    var lines = [];
    var p, i, line, ch, testLine;

    for (p = 0; p < paragraphs.length; p++) {
      var para = paragraphs[p].trim();
      if (!para) {
        continue;
      }
      line = '';
      for (i = 0; i < para.length; i++) {
        ch = para.charAt(i);
        testLine = line + ch;
        if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
          lines.push(line);
          line = ch === ' ' ? '' : ch;
          if (lines.length >= maxLines) {
            lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
            return lines;
          }
        } else {
          line = testLine;
        }
      }
      if (line) {
        lines.push(line);
        if (lines.length >= maxLines) {
          if (p < paragraphs.length - 1) {
            lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
          }
          return lines;
        }
      }
      if (p < paragraphs.length - 1 && lines.length < maxLines) {
        lines.push('');
      }
    }
    return lines;
  }

  function generatePostcardImage(options) {
    var doc = global.document;
    if (!doc || !doc.createElement) {
      return null;
    }
    var canvas = doc.createElement('canvas');
    var W = 1080;
    var H = 1440;
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }

    var partnerName = options.partnerName || '사랑하는 가족';
    var authorName = options.authorName || '저자님';
    var weekTitle = options.weekTitle || '1주 뿌리와 가족';
    var title = String(options.title || '오늘 나눈 내 인생 이야기').trim();
    var body = String(options.body || '').trim();
    var dateStr = options.dateStr || '';

    /* 1. 따뜻한 한지 배경 그라데이션 */
    var grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#FFFBF2');
    grad.addColorStop(0.55, '#FCF3E3');
    grad.addColorStop(1, '#F6E7CF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    /* 은은한 원형 햇살 장식 */
    ctx.fillStyle = 'rgba(232, 168, 114, 0.14)';
    ctx.beginPath();
    ctx.arc(960, 140, 210, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(120, 1320, 180, 0, Math.PI * 2);
    ctx.fill();

    /* 2. 이중 테두리 프레임 */
    ctx.strokeStyle = '#C97B4B';
    ctx.lineWidth = 6;
    ctx.strokeRect(46, 46, W - 92, H - 92);

    ctx.strokeStyle = '#E5C399';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(64, 64, W - 128, H - 128);

    /* 3. 상단 K-GAB 배지 */
    ctx.fillStyle = '#B85224';
    ctx.fillRect(104, 110, 440, 56);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 28px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText('K-GAB 가족대화 · ' + weekTitle, 126, 138);

    /* 4. 수신자 인사 */
    ctx.fillStyle = '#8C3913';
    ctx.font = 'bold 42px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    ctx.fillText('사랑하는 ' + partnerName + '에게', 104, 232);

    /* 5. 이야기 제목 (최대 2줄) */
    ctx.fillStyle = '#1B1815';
    ctx.font = 'bold 50px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    var titleLines = wrapCanvasLines(ctx, title, W - 208, 2);
    var ty = 312;
    var i;
    for (i = 0; i < titleLines.length; i++) {
      ctx.fillText(titleLines[i], 104, ty);
      ty += 66;
    }

    /* 구분선 */
    ctx.strokeStyle = '#D8B389';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(104, ty + 8);
    ctx.lineTo(W - 104, ty + 8);
    ctx.stroke();

    /* 6. 본문 (한글 자동 줄바꿈, 넉넉한 행간) */
    ctx.fillStyle = '#2B2520';
    ctx.font = '32px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    var bodyStartY = ty + 62;
    var maxBodyY = H - 260;
    var lineHeight = 52;
    var maxLines = Math.floor((maxBodyY - bodyStartY) / lineHeight);
    if (maxLines < 8) {
      maxLines = 8;
    }
    var bodyLines = wrapCanvasLines(ctx, body, W - 208, maxLines);
    var by = bodyStartY;
    for (i = 0; i < bodyLines.length; i++) {
      if (bodyLines[i]) {
        ctx.fillText(bodyLines[i], 104, by);
      }
      by += lineHeight;
    }

    /* 7. 하단 공식 서지 주체 표기(저자 · 인터뷰어) 및 낙관 도장 */
    ctx.strokeStyle = '#DFC4A3';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(104, H - 220);
    ctx.lineTo(W - 104, H - 220);
    ctx.stroke();

    ctx.fillStyle = '#4A3F36';
    ctx.font = 'bold 32px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    ctx.fillText('저자: ' + authorName + '  ·  인터뷰어: ' + partnerName, 104, H - 158);

    if (dateStr) {
      ctx.fillStyle = '#75685C';
      ctx.font = '25px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
      ctx.fillText(dateStr + ' · K-GAB 가족대화 자서전', 104, H - 108);
    }

    /* 따뜻한 붉은 낙관 도장 */
    ctx.strokeStyle = '#B83A24';
    ctx.lineWidth = 4;
    ctx.strokeRect(W - 216, H - 190, 108, 86);
    ctx.fillStyle = '#B83A24';
    ctx.font = 'bold 28px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    ctx.fillText('마음', W - 190, H - 160);
    ctx.fillText('편지', W - 190, H - 126);

    try {
      return canvas.toDataURL('image/png');
    } catch (e) {
      return null;
    }
  }

  global.KGAB_FAMILY_SCRIBE = {
    weaveManuscript: weaveManuscript,
    runRedPenSurgery: runRedPenSurgery,
    detectPreservedDialects: detectPreservedDialects,
    detectPersonalInfo: detectPersonalInfo,
    maskPersonalInfo: maskPersonalInfo,
    buildFamilyReplyCard: buildFamilyReplyCard,
    generatePostcardImage: generatePostcardImage,
    dataUrlToPngFile: dataUrlToPngFile
  };
})(window);
