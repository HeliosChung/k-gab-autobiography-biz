/* K-GAB Speech Dictation Preprocessor (1st-Pass Auto Cleaner) & Paragraph-Level Red Pen Engine */
window.KGAB = window.KGAB || {};

window.KGAB.redPenEngine = (function () {
  /* 1. Common Korean STT typos, spacing errors & spoken contraction fixes */
  var TYPO_RULES = [
    { pattern: /됬/g, replace: "됐", desc: "맞춤법 보정(됬→됐)" },
    { pattern: /되서/g, replace: "돼서", desc: "맞춤법 보정(되서→돼서)" },
    { pattern: /안됀/g, replace: "안 된", desc: "띄어쓰기·맞춤법 보정(안됀→안 된)" },
    { pattern: /햇어요/g, replace: "했어요", desc: "음성 받아쓰기 오인식 보정(햇어요→했어요)" },
    { pattern: /햇습니다/g, replace: "했습니다", desc: "음성 받아쓰기 오인식 보정(햇습니다→했습니다)" },
    { pattern: /햇는데/g, replace: "했는데", desc: "음성 받아쓰기 오인식 보정(햇는데→했는데)" },
    { pattern: /못햇/g, replace: "못했", desc: "음성 받아쓰기 오인식 보정(못햇→못했)" },
    { pattern: /갓어요/g, replace: "갔어요", desc: "음성 받아쓰기 오인식 보정(갓어요→갔어요)" },
    { pattern: /봣어요/g, replace: "봤어요", desc: "음성 받아쓰기 오인식 보정(봣어요→봤어요)" },
    { pattern: /좋앗/g, replace: "좋았", desc: "맞춤법 보정(좋앗→좋았)" },
    { pattern: /많앗/g, replace: "많았", desc: "맞춤법 보정(많앗→많았)" },
    { pattern: /남앗/g, replace: "남았", desc: "맞춤법 보정(남앗→남았)" },
    { pattern: /살앗/g, replace: "살았", desc: "맞춤법 보정(살앗→살았)" },
    { pattern: /울엇/g, replace: "울었", desc: "맞춤법 보정(울엇→울었)" },
    { pattern: /웃엇/g, replace: "웃었", desc: "맞춤법 보정(웃엇→웃었)" },
    { pattern: /먹엇/g, replace: "먹었", desc: "맞춤법 보정(먹엇→먹었)" },
    { pattern: /잇었어요/g, replace: "있었어요", desc: "음성 받아쓰기 오인식 보정(잇었어요→있었어요)" },
    { pattern: /잇어요/g, replace: "있어요", desc: "음성 받아쓰기 오인식 보정(잇어요→있어요)" },
    { pattern: /업었어요/g, replace: "없었어요", desc: "음성 받아쓰기 오인식 보정(업었어요→없었어요)" },
    { pattern: /업어요/g, replace: "없어요", desc: "음성 받아쓰기 오인식 보정(업어요→없어요)" },
    { pattern: /그레서/g, replace: "그래서", desc: "오탈자 보정(그레서→그래서)" },
    { pattern: /근대(?=\s)/g, replace: "그런데", desc: "구어 오탈자 보정(근대→그런데)" },
    { pattern: /어떻해/g, replace: "어떻게", desc: "맞춤법 보정(어떻해→어떻게)" },
    { pattern: /몇일/g, replace: "며칠", desc: "맞춤법 보정(몇일→며칠)" },
    { pattern: /금새/g, replace: "금세", desc: "맞춤법 보정(금새→금세)" },
    { pattern: /오랫만/g, replace: "오랜만", desc: "맞춤법 보정(오랫만→오랜만)" },
    { pattern: /설레임/g, replace: "설렘", desc: "맞춤법 보정(설레임→설렘)" },
    { pattern: /웬지/g, replace: "왠지", desc: "맞춤법 보정(웬지→왠지)" },
    { pattern: /할께/g, replace: "할게", desc: "맞춤법 보정(할께→할게)" },
    { pattern: /갈께/g, replace: "갈게", desc: "맞춤법 보정(갈께→갈게)" },
    { pattern: /먹을께/g, replace: "먹을게", desc: "맞춤법 보정(먹을께→먹을게)" },
    { pattern: /할수있/g, replace: "할 수 있", desc: "띄어쓰기 보정(할수있→할 수 있)" },
    { pattern: /할수없/g, replace: "할 수 없", desc: "띄어쓰기 보정(할수없→할 수 없)" },
    { pattern: /있을꺼/g, replace: "있을 거", desc: "띄어쓰기·맞춤법 보정(있을꺼→있을 거)" },
    { pattern: /할꺼/g, replace: "할 거", desc: "띄어쓰기·맞춤법 보정(할꺼→할 거)" },
    { pattern: /감사\s+함니다/g, replace: "감사합니다", desc: "음성 받아쓰기 오인식 보정(감사 함니다→감사합니다)" },
    { pattern: /고맙\s+습니다/g, replace: "고맙습니다", desc: "띄어쓰기 보정(고맙 습니다→고맙습니다)" },
    { pattern: /옛\s+날/g, replace: "옛날", desc: "띄어쓰기 보정(옛 날→옛날)" },
    { pattern: /월급\s+봉투/g, replace: "월급봉투", desc: "띄어쓰기 보정(월급 봉투→월급봉투)" },
    { pattern: /어느\s+새/g, replace: "어느새", desc: "띄어쓰기 보정(어느 새→어느새)" },
    { pattern: /그\s+때/g, replace: "그때", desc: "띄어쓰기 보정(그 때→그때)" },
    { pattern: /이\s+제/g, replace: "이제", desc: "띄어쓰기 보정(이 제→이제)" }
  ];

  /* 2. Safe Korean filler (간투사/어벽) patterns — preserves nouns like 어머니, 음식, 그때, 저녁 */
  var FILLER_PATTERNS = [
    /* Explicit hesitation marks with ~ or ... */
    /(^|[\s,.?!])(어+|음+|으음+|그+|저+|저기+|아+|에+)[~…]+[\s,]*/g,
    /* Multi-syllable spoken fillers */
    /(^|[\s,.?!])(뭐랄까|있잖아요|있잖아|그니까|그러니까요|저기요|저기|어쩌면\s+그|그게\s+뭐냐하면|그게\s+뭐냐면)[~…,.]*(\s+|$)/g,
    /* Single-syllable fillers separated by comma or standalone before space */
    /(^|[\s,.?!])(어|음|으음|에|아)[,]+(\s+)/g,
    /(^|[.?!]\s+)(어|음|으음|그|저)(\s+)/g
  ];

  function splitParagraphs(text) {
    return String(text || "")
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}|\n/)
      .map(function (p) { return p.trim(); })
      .filter(Boolean);
  }

  function splitSentences(text) {
    var trimmed = String(text || "").trim();
    if (!trimmed) return [];
    var matches = trimmed.match(/[^.?!]+(?:[.?!]+|$)/g);
    if (!matches) return [trimmed];
    return matches.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /* 1st-Pass Auto Cleaning Filter for a single paragraph or full text */
  function preprocessDictation(text) {
    var original = String(text || "");
    if (!original.trim()) {
      return {
        original: original,
        cleaned: "",
        stats: { fillersRemoved: 0, repeatsCollapsed: 0, typosFixed: 0, totalChanges: 0 },
        logs: []
      };
    }

    var working = original;
    var logs = [];
    var fillersRemoved = 0;
    var repeatsCollapsed = 0;
    var typosFixed = 0;

    /* Step A: Remove hesitation fillers (간투사 제거) */
    FILLER_PATTERNS.forEach(function (rx) {
      working = working.replace(rx, function (full, prefix, token) {
        fillersRemoved += 1;
        logs.push({
          type: "filler",
          label: "간투사 제거",
          before: String(token || full).trim(),
          after: "(삭제)"
        });
        return prefix || "";
      });
    });

    /* Step B: Collapse consecutive repeated words/phrases (반복어 통합) */
    /* B-1: 2-word phrase repetition e.g. "그날 아침 그날 아침" -> "그날 아침" */
    working = working.replace(/([가-힣A-Za-z0-9]{1,8}\s+[가-힣A-Za-z0-9]{1,8})(?:[,\s]+\1)+(?=$|[\s,.?!])/g, function (match, phrase) {
      repeatsCollapsed += 1;
      logs.push({
        type: "repeat",
        label: "반복어구 통합",
        before: match.trim(),
        after: phrase.trim()
      });
      return phrase;
    });

    /* B-2: Single word/eojeol repetition e.g. "학교에 학교에 갔는데", "그때는 그때는 참" */
    working = working.replace(/([가-힣A-Za-z0-9]{2,12})(?:[,~\s]+\1)+(?=$|[\s,.?!])/g, function (match, word) {
      repeatsCollapsed += 1;
      logs.push({
        type: "repeat",
        label: "반복어 통합",
        before: match.trim(),
        after: word.trim()
      });
      return word;
    });

    /* Step C: Context-aware speech typo, phonetic misrecognition & spacing corrections */
    var phoneticFix = correctVoiceMisrecognition(working);
    if (phoneticFix && phoneticFix.corrections && phoneticFix.corrections.length > 0) {
      working = phoneticFix.correctedText;
      phoneticFix.corrections.forEach(function (c) {
        typosFixed += 1;
        logs.push({
          type: "typo",
          label: "문맥 기반 발음 오인식 자동 보정",
          before: c.from,
          after: c.to
        });
      });
    }

    TYPO_RULES.forEach(function (rule) {
      var prev = working;
      working = working.replace(rule.pattern, function (matched) {
        typosFixed += 1;
        logs.push({
          type: "typo",
          label: rule.desc,
          before: matched,
          after: rule.replace
        });
        return rule.replace;
      });
      if (prev === working) return;
    });

    /* Step D: Normalize whitespace & punctuation cleanly per paragraph */
    var cleanedParagraphs = splitParagraphs(working).map(function (p) {
      var line = p
        .replace(/[ \t]{2,}/g, " ")
        .replace(/\s+([,.?!])/g, "$1")
        .replace(/([,.?!])(?=[^\s"”’')])/g, "$1 ")
        .replace(/^[,.\s]+/, "")
        .trim();
      if (line && !/[.?!…"”]$/.test(line)) {
        line += ".";
      }
      return line;
    });

    var cleaned = cleanedParagraphs.join("\n\n");
    var totalChanges = fillersRemoved + repeatsCollapsed + typosFixed;

    return {
      original: original,
      cleaned: cleaned,
      stats: {
        fillersRemoved: fillersRemoved,
        repeatsCollapsed: repeatsCollapsed,
        typosFixed: typosFixed,
        totalChanges: totalChanges
      },
      logs: logs
    };
  }

  /* Polish a single sentence or paragraph for Red Pen suggestion (keeps user facts & voice intact) */
  function polishTextBlock(text, styleMode) {
    var cleanResult = preprocessDictation(text);
    var polished = cleanResult.cleaned || String(text || "").trim();
    if (!polished) return { text: "", changes: [] };

    var changes = [];
    if (cleanResult.stats.fillersRemoved > 0) {
      changes.push("간투사 " + cleanResult.stats.fillersRemoved + "건 정리");
    }
    if (cleanResult.stats.repeatsCollapsed > 0) {
      changes.push("반복어 " + cleanResult.stats.repeatsCollapsed + "건 통합");
    }
    if (cleanResult.stats.typosFixed > 0) {
      changes.push("오탈자·띄어쓰기 " + cleanResult.stats.typosFixed + "건 보정");
    }

    var mode = styleMode || "memoir"; // "memoir" (담백한 회고체) | "warm" (따뜻한 구술체 유지) | "concise" (간결한 문장 정리)

    /* Break overly long spoken run-on sentences cleanly */
    var beforeBreak = polished;
    if (polished.length > 95) {
      polished = polished
        .replace(/([가-힣]{2,}(?:였는데|했는데|갔는데|왔는데|살았는데|있었는데|했는데도)),?\s+(?=[가-힣]{2,})/g, function (m, stem) {
          if (stem.length >= 4 && Math.random() >= 0) {
            return stem.replace(/는데$/, "다. 그런데 ").replace(/는데도$/, "다. 그럼에도 ");
          }
          return m;
        });
      /* Revert if it created awkward double '그런데' */
      polished = polished.replace(/그런데\s+그런데/g, "그런데").replace(/그런데\s+하지만/g, "하지만");
      if (polished !== beforeBreak) {
        changes.push("긴 구술 호흡을 읽기 편한 문장으로 분리");
      }
    }

    var beforeTone = polished;
    if (mode === "memoir") {
      /* Gently refine colloquial endings into dignified, authentic Korean autobiographical prose */
      /* Convert any Korean past-tense syllable ending with jongseong 'ㅆ' + '어요.' -> + '다.' */
      polished = polished.replace(/([가-힣])어요\./g, function (match, ch) {
        var code = ch.charCodeAt(0) - 0xAC00;
        if (code >= 0 && code <= 11171 && (code % 28) === 20) {
          return ch + "다.";
        }
        return match;
      });
      polished = polished
        .replace(/같아요\./g, "것 같다.")
        .replace(/하더라고요\./g, "하곤 했다.")
        .replace(/더라고요\./g, "던 기억이 난다.")
        .replace(/거든요\./g, "기 때문이다.")
        .replace(/잖아요\./g, "지 않은가.")
        .replace(/네요\./g, "는 마음이 든다.")
        .replace(/예요\./g, "이다.")
        .replace(/이에요\./g, "이다.")
        .replace(/습니다\./g, "다.")
        .replace(/입니다\./g, "이다.");

      if (polished !== beforeTone) {
        changes.push("구어체 어미를 담백한 자서전 문체로 정돈");
      }
    } else if (mode === "concise") {
      polished = polished
        .replace(/정말\s+정말/g, "참")
        .replace(/너무\s+너무/g, "몹시")
        .replace(/진짜\s+/g, "참 ")
        .replace(/완전\s+/g, "온전히 ")
        .replace(/되게\s+/g, "매우 ")
        .replace(/엄청\s+/g, "무척 ")
        .replace(/그냥\s+/g, "");
      if (polished !== beforeTone) {
        changes.push("불필요한 강조 부사를 덜어내어 간결하게 정돈");
      }
    } else if (mode === "warm") {
      /* Preserve polite spoken warmth (~해요/~습니다) while polishing awkward fillers */
      polished = polished
        .replace(/진짜\s+/g, "정말 ")
        .replace(/되게\s+/g, "참 ")
        .replace(/엄청\s+/g, "무척 ")
        .replace(/완전\s+/g, "정말 ");
      if (polished !== beforeTone) {
        changes.push("구술의 따뜻한 말투를 살리며 어휘 다듬기");
      }
    }

    /* Clean spacing after transformations */
    polished = polished
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\.\./g, ".")
      .trim();

    if (polished && !/[.?!…"”]$/.test(polished)) {
      polished += ".";
    }

    if (changes.length === 0) {
      changes.push("문맥 흐름 및 문장부호 점검 완료 (원문 표현 존중)");
    }

    return {
      text: polished,
      changes: changes,
      cleanReport: cleanResult
    };
  }

  /* Build paragraph-unit Red Pen items from user's integrated text or question answers */
  function createParagraphBlocks(weekObj, sourceEntries) {
    /* sourceEntries: array of { label, text } */
    var blocks = [];
    var uid = 1;

    sourceEntries.forEach(function (entry) {
      var raw = String(entry.text || "").trim();
      if (!raw) return;

      /* Split into natural paragraphs if user wrote multiple paragraphs */
      var subParas = splitParagraphs(raw);
      /* If a single spoken paragraph is very long (>320 chars), split into balanced 2-3 sentence blocks */
      var finalChunks = [];
      subParas.forEach(function (sp) {
        var sentences = splitSentences(sp);
        if (sp.length > 320 && sentences.length >= 4) {
          var half = Math.ceil(sentences.length / 2);
          finalChunks.push(sentences.slice(0, half).join(" "));
          finalChunks.push(sentences.slice(half).join(" "));
        } else {
          finalChunks.push(sp);
        }
      });

      finalChunks.forEach(function (chunk, cIdx) {
        var cleanRes = preprocessDictation(chunk);
        var polished = polishTextBlock(chunk, "memoir");
        var label = entry.label
          ? (finalChunks.length > 1 ? entry.label + " (" + (cIdx + 1) + ")" : entry.label)
          : (uid + "문단");

        blocks.push({
          id: "rp-para-" + Date.now() + "-" + uid,
          sourceLabel: label,
          sourceKey: entry.sourceKey || ("entry-" + uid),
          sourceBadgeType: entry.sourceBadgeType || (label.indexOf("추가") !== -1 ? "extra" : (label.indexOf("질문") !== -1 ? "question" : "manual")),
          rawBeforeClean: chunk,
          originalText: cleanRes.cleaned || chunk,
          suggestedText: polished.text || cleanRes.cleaned || chunk,
          currentText: cleanRes.cleaned || chunk,
          cleaningStats: cleanRes.stats,
          cleaningLogs: cleanRes.logs,
          diffReasons: polished.changes,
          styleMode: "memoir",
          status: "pending", // "pending" | "accepted" | "kept" | "edited"
          editLogs: []
        });
        uid += 1;
      });
    });

    return blocks;
  }

  /* Compute simple inline word-level diff HTML between original and suggested text for visual comparison */
  function buildInlineDiffHtml(originalText, suggestedText, escapeFn) {
    var esc = escapeFn || function (s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    };
    var a = String(originalText || "").trim().split(/\s+/).filter(Boolean);
    var b = String(suggestedText || "").trim().split(/\s+/).filter(Boolean);

    if (a.join(" ") === b.join(" ")) {
      return '<span class="diff-same">' + esc(suggestedText) + '</span>';
    }

    /* Lightweight LCS for clean paragraph comparison */
    var m = a.length;
    var n = b.length;
    if (m * n > 25000) {
      return '<span class="diff-add">' + esc(suggestedText) + '</span>';
    }

    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = new Array(n + 1).fill(0);
    }
    for (var i2 = m - 1; i2 >= 0; i2--) {
      for (var j2 = n - 1; j2 >= 0; j2--) {
        if (a[i2] === b[j2]) dp[i2][j2] = dp[i2 + 1][j2 + 1] + 1;
        else dp[i2][j2] = Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
      }
    }

    var parts = [];
    var x = 0;
    var y = 0;
    while (x < m && y < n) {
      if (a[x] === b[y]) {
        parts.push('<span class="diff-same">' + esc(b[y]) + '</span>');
        x += 1;
        y += 1;
      } else if (dp[x + 1][y] >= dp[x][y + 1]) {
        parts.push('<del class="diff-del">' + esc(a[x]) + '</del>');
        x += 1;
      } else {
        parts.push('<ins class="diff-ins">' + esc(b[y]) + '</ins>');
        y += 1;
      }
    }
    while (x < m) {
      parts.push('<del class="diff-del">' + esc(a[x]) + '</del>');
      x += 1;
    }
    while (y < n) {
      parts.push('<ins class="diff-ins">' + esc(b[y]) + '</ins>');
      y += 1;
    }

    return parts.join(" ");
  }

  /* Highlight ONLY changed/inserted words of suggestedText (no <del> tags) so contenteditable stays 100% clean */
  function buildSuggestionHighlightHtml(originalText, suggestedText, escapeFn) {
    var esc = escapeFn || function (s) {
      return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    };
    var a = String(originalText || "").trim().split(/\s+/).filter(Boolean);
    var b = String(suggestedText || "").trim().split(/\s+/).filter(Boolean);

    if (a.join(" ") === b.join(" ")) {
      return esc(suggestedText);
    }

    var m = a.length;
    var n = b.length;
    if (m * n > 25000) {
      return esc(suggestedText);
    }

    var dp = [];
    for (var i = 0; i <= m; i++) {
      dp[i] = new Array(n + 1).fill(0);
    }
    for (var i2 = m - 1; i2 >= 0; i2--) {
      for (var j2 = n - 1; j2 >= 0; j2--) {
        if (a[i2] === b[j2]) dp[i2][j2] = dp[i2 + 1][j2 + 1] + 1;
        else dp[i2][j2] = Math.max(dp[i2 + 1][j2], dp[i2][j2 + 1]);
      }
    }

    var parts = [];
    var x = 0;
    var y = 0;
    while (x < m && y < n) {
      if (a[x] === b[y]) {
        parts.push(esc(b[y]));
        x += 1;
        y += 1;
      } else if (dp[x + 1][y] >= dp[x][y + 1]) {
        x += 1;
      } else {
        parts.push('<span class="sugg-changed">' + esc(b[y]) + '</span>');
        y += 1;
      }
    }
    while (y < n) {
      parts.push('<span class="sugg-changed">' + esc(b[y]) + '</span>');
      y += 1;
    }

    return parts.join(" ");
  }

  /* Extract real keywords, sensory words & a resonant spoken quote strictly from user text (zero fabrication) */
  function extractContentSignals(text) {
    var cleaned = preprocessDictation(text).cleaned || String(text || "").trim();
    var sentences = splitSentences(cleaned);
    var stopWords = {
      "그리고": 1, "그래서": 1, "그런데": 1, "하지만": 1, "그러나": 1, "정말": 1, "너무": 1, "아주": 1,
      "그때": 1, "그날": 1, "오늘": 1, "지금": 1, "이제": 1, "다시": 1, "항상": 1, "아직": 1, "아직도": 1,
      "나는": 1, "내가": 1, "나의": 1, "우리": 1, "제가": 1, "저는": 1, "것이": 1, "것을": 1, "것은": 1,
      "수": 1, "때": 1, "것": 1, "거": 1, "참": 1, "많이": 1, "조금": 1, "가장": 1, "제일": 1, "함께": 1,
      "했다": 1, "했어요": 1, "있었다": 1, "있었어요": 1, "없었다": 1, "같다": 1, "같아요": 1, "된다": 1
    };

    var priorityThemes = [
      "어머니", "아버지", "할머니", "할아버지", "부모님", "가족", "남편", "아내", "자식", "손주", "친구",
      "이름", "별명", "부엌", "마당", "고향", "시골", "옛집", "학교", "공장", "시장", "기차", "바다",
      "월급봉투", "월급", "통닭", "내복", "된장찌개", "팥죽", "보리밥", "도마", "무릎", "허리", "손등",
      "주름", "흉터", "사진", "라일락", "노래", "편지", "좌우명", "양심", "신용", "약속", "자서전", "책"
    ];

    var foundKeywords = [];
    priorityThemes.forEach(function (kw) {
      if (cleaned.indexOf(kw) !== -1 && foundKeywords.indexOf(kw) === -1) {
        foundKeywords.push(kw);
      }
    });

    /* Supplement with top meaningful Korean words (2+ chars) from user's own sentences */
    var rawWords = cleaned.replace(/[.,?!“”"'()~…]/g, " ").split(/\s+/).filter(Boolean);
    rawWords.forEach(function (w) {
      var stem = w.replace(/(에서|에게|으로|부터|까지|처럼|보다|하고|이나|라도|은|는|이|가|을|를|의|에|도|로|와|과)$/, "");
      if (/^[가-힣]{2,6}$/.test(stem) && !stopWords[stem] && !stopWords[w] && foundKeywords.indexOf(stem) === -1) {
        foundKeywords.push(stem);
      }
    });

    var emotions = [
      { kw: "고맙", label: "고마움" }, { kw: "감사", label: "감사" }, { kw: "미안", label: "미안함" },
      { kw: "그립", label: "그리움" }, { kw: "뿌듯", label: "뿌듯함" }, { kw: "뭉클", label: "뭉클한 기억" },
      { kw: "눈물", label: "눈물과 온기" }, { kw: "설레", label: "설렘" }, { kw: "행복", label: "행복" },
      { kw: "떳떳", label: "떳떳한 발걸음" }, { kw: "축복", label: "축복" }, { kw: "위로", label: "따뜻한 위로" },
      { kw: "자랑", label: "자긍심" }, { kw: "버텼", label: "버텨 낸 힘" }, { kw: "버텨", label: "버텨 낸 힘" }
    ];
    var matchedEmotion = "";
    for (var i = 0; i < emotions.length; i++) {
      if (cleaned.indexOf(emotions[i].kw) !== -1) {
        matchedEmotion = emotions[i].label;
        break;
      }
    }

    /* Pick a vivid short phrase verbatim from the user's own text */
    var rawPhrase = "";
    for (var s = 0; s < sentences.length; s++) {
      var sent = sentences[s].replace(/[.?!]+$/, "").trim();
      if (sent.length >= 8 && sent.length <= 24) {
        rawPhrase = sent;
        break;
      }
      if (sent.length > 24) {
        var clauses = sent.split(/,\s*/);
        for (var c = 0; c < clauses.length; c++) {
          var cl = clauses[c].trim();
          if (cl.length >= 8 && cl.length <= 22) {
            rawPhrase = cl;
            break;
          }
        }
        if (rawPhrase) break;
      }
    }
    if (!rawPhrase && sentences.length > 0) {
      var words = sentences[0].replace(/[.?!]+$/, "").split(/\s+/);
      rawPhrase = words.slice(0, Math.min(5, words.length)).join(" ").slice(0, 22).trim();
    }

    return {
      cleaned: cleaned,
      keywords: foundKeywords.slice(0, 5),
      emotion: matchedEmotion,
      rawPhrase: rawPhrase
    };
  }

  function josaGwaWa(word) {
    var s = String(word || "").trim();
    if (!s) return "과";
    var code = s.charCodeAt(s.length - 1) - 0xAC00;
    if (code >= 0 && code <= 11171) {
      return (code % 28) !== 0 ? "과" : "와";
    }
    return "과";
  }

  /* Generate 3 distinct title styles strictly grounded in the user's actual text */
  function generateTitlesFromContent(weekObj, fullText) {
    var sig = extractContentSignals(fullText);
    var k1 = sig.keywords[0] || "";
    var k2 = sig.keywords[1] || "";
    var shortWeekTheme = (weekObj && weekObj.title ? weekObj.title.split(":")[0].trim() : "내 삶의 기록");

    /* Style 1: 감성 에세이형 */
    var essayTitle = "";
    if (k1 && k2) {
      essayTitle = k1 + " 너머로 피어난 " + k2 + "의 기억";
    } else if (k1 && sig.emotion) {
      essayTitle = k1 + " 속에 머문 " + sig.emotion;
    } else if (k1) {
      essayTitle = "세월이 흘러도 선명한 " + k1 + "의 온기";
    } else {
      essayTitle = shortWeekTheme + ", 내 마음에 남은 따뜻한 온기";
    }

    /* Style 2: 구술 원석 인용형 */
    var quoteTitle = sig.rawPhrase
      ? "“" + sig.rawPhrase + "” — 그날의 내 목소리"
      : "“" + (k1 || shortWeekTheme) + "”의 기억을 꺼내어 놓다";

    /* Style 3: 담백한 기록형 */
    var recordTitle = "";
    if (k1 && k2) {
      recordTitle = k1 + josaGwaWa(k1) + " " + k2 + ": " + shortWeekTheme + "의 기록";
    } else if (k1) {
      recordTitle = k1 + "으로 돌아본 나의 " + shortWeekTheme;
    } else {
      recordTitle = (weekObj ? weekObj.week + "주차 " : "") + shortWeekTheme + " 생애 기록";
    }

    return [
      { id: "essay", badge: "① 감성 에세이형", desc: "여운과 상징을 살린 제목", title: essayTitle },
      { id: "quote", badge: "② 구술 원석 인용형", desc: "작가가 직접 말한 핵심 문구 활용", title: quoteTitle },
      { id: "record", badge: "③ 담백한 기록형", desc: "주제와 의미를 분명히 드러내는 제목", title: recordTitle }
    ];
  }

  /* Expand user paragraphs toward 1,200~1,500 chars WITHOUT inventing fake facts
   * Supports multi-stage expansion:
   *  - stage 1 (initial): preserves user paragraphs + builds balanced 기승전결 structure (can reach 700~1,100 or 1,200+ depending on input length)
   *  - stage 2+ (deepenExistingParagraphs): adds missing sensory/reflection/meaning layers so even short input reaches >= 1,200 chars cleanly (target 1,250~1,450)
   */
  function makeGeneratedBlock(idSuffix, label, text, reason, slotType) {
    return {
      id: "rp-para-" + Date.now() + "-" + idSuffix + "-" + Math.floor(Math.random() * 1000),
      sourceLabel: label,
      sourceKey: "gen-" + (slotType || idSuffix),
      sourceBadgeType: "generated",
      slotType: slotType || "generated",
      rawBeforeClean: text,
      originalText: text,
      suggestedText: text,
      currentText: text,
      lastProofreadText: text,
      needsProofread: false,
      cleaningStats: { fillersRemoved: 0, repeatsCollapsed: 0, typosFixed: 0, totalChanges: 0 },
      cleaningLogs: [],
      diffReasons: [reason],
      styleMode: "memoir",
      status: "pending",
      userEdited: false,
      suggestionEdited: false,
      editLogs: []
    };
  }

  function expandToAutobiography(weekObj, sourceEntries) {
    var baseBlocks = createParagraphBlocks(weekObj, sourceEntries);
    if (baseBlocks.length === 0) return [];

    baseBlocks.forEach(function (b) {
      var res = polishTextBlock(b.originalText, "memoir");
      b.styleMode = "memoir";
      b.slotType = "user";
      b.suggestedText = res.text;
      b.currentText = res.text;
      b.lastProofreadText = res.text;
      b.needsProofread = false;
      b.diffReasons = res.changes.concat(["자서전 문단 다듬기 반영"]);
      b.status = "accepted";
      b.userEdited = false;
      b.suggestionEdited = false;
    });

    /* Automatically deepen to target 1,200~1,500 chars in one clean 기승전결 4~5 paragraph flow */
    return deepenParagraphsToTarget(weekObj, baseBlocks, { targetMin: 1220, targetMax: 1480 });
  }

  /* Multi-stage deep expansion: preserves ALL existing user/edited paragraphs and fills missing 기·전·결 layers to reach 1,200~1,500 chars */
  function deepenParagraphsToTarget(weekObj, existingBlocks, opts) {
    var options = opts || {};
    var targetMin = options.targetMin || 1220;
    var blocks = (existingBlocks || []).map(function (b) { return b; });
    if (blocks.length === 0) return blocks;

    var combinedText = blocks.map(function (b) { return (b.currentText || "").trim(); }).filter(Boolean).join("\n\n");
    var sig = extractContentSignals(combinedText);
    var shortTheme = (weekObj && weekObj.title ? weekObj.title.split(":")[0].trim() : "내 삶의 기록");
    var fullTheme = (weekObj && weekObj.title ? weekObj.title : shortTheme);
    var k1 = sig.keywords[0] || shortTheme;
    var k2 = sig.keywords[1] || "그 시절의 기억";
    var k3 = sig.keywords[2] || "지나온 하루하루";
    var emotionLabel = sig.emotion || "잔잔한 울림";
    var quoteSnippet = sig.rawPhrase || (k1 + "의 장면");

    function totalChars(list) {
      return list.map(function (b) { return (b.currentText || "").trim(); }).filter(Boolean).join("").length;
    }

    function hasSlot(slotName) {
      return blocks.some(function (b) { return b.slotType === slotName; });
    }

    /* Stage A (기 · 도입 장면): add reflective opening if not present and under target */
    if (totalChars(blocks) < targetMin && !hasSlot("intro")) {
      var introText =
        "세월의 언덕을 건너온 지금, ‘" + fullTheme + "’이라는 주제로 내 삶의 한 페이지를 조용히 펼쳐 본다. " +
        "바쁘게 살아가던 날들 속에서는 미처 오래 붙잡아 두지 못했던 " + k1 + "의 기억이 오늘따라 유난히 또렷하게 마음에 닿는다. " +
        "거창한 꾸밈말을 보태지 않아도, 내가 직접 겪고 온몸으로 통과해 온 시간은 그 자체로 누구와도 바꿀 수 없는 귀한 생활사이자 나만의 역사다. " +
        "마음을 차분히 가라앉히고 그날의 숨결을 천천히 불러내어 첫 문장을 적어 내려간다.";
      blocks.unshift(
        makeGeneratedBlock(
          "intro",
          "기(起) · 도입 장면 (자유 편집 가능)",
          introText,
          "기승전결 도입 확장 (사실 왜곡 금지 원칙 준수)",
          "intro"
        )
      );
    }

    /* Stage B (전 · 감각과 여운 심화): insert right after user paragraphs before outro */
    if (totalChars(blocks) < targetMin && !hasSlot("sensory")) {
      var sensoryText =
        "“" + quoteSnippet + "”라는 기억을 입 밖으로 꺼내어 다시 들여다보니, 머릿속에만 희미하게 남아 있던 풍경이 온몸의 감각으로 선명하게 되살아난다. " +
        k1 + josaGwaWa(k1) + " " + k2 + "을 떠올릴 때마다 마음 깊은 곳에서 올라오는 " + emotionLabel + "은 세월이 아무리 흘러도 쉽게 바래지 않는다. " +
        "그 시절에는 하루하루를 버텨 내느라 그 순간이 얼마나 소중한 무늬로 새겨지고 있는지 미처 알지 못했다. " +
        "이제야 비로소 멈춰 서서 그 장면을 정성껏 어루만지듯 문장으로 옮겨 적으며, 그때의 나를 따뜻하게 안아 주고 싶어진다.";
      var insertAt = blocks.findIndex(function (b) { return b.slotType === "meaning" || b.slotType === "outro"; });
      var sensoryBlock = makeGeneratedBlock(
        "sensory",
        "전(轉) · 감각·내면 성찰 심화 (자유 편집 가능)",
        sensoryText,
        "오감·정서 여운 심화 확장 (원저자 키워드 기반 · 사실 왜곡 없음)",
        "sensory"
      );
      if (insertAt === -1) blocks.push(sensoryBlock);
      else blocks.splice(insertAt, 0, sensoryBlock);
    }

    /* Stage C (결-1 · 세월의 해석과 현재의 의미) */
    if (totalChars(blocks) < targetMin && !hasSlot("meaning")) {
      var meaningText =
        "돌이켜 보면 " + k3 + "은 결코 스쳐 지나간 옛이야기만으로 끝나지 않았다. " +
        "그때 겪었던 작은 기쁨과 고단함, 그리고 " + k1 + "을 통과하며 마음속에 쌓아 온 단단한 태도가 모여 오늘 이 자리에 선 나를 빚어냈다. " +
        "누군가의 눈에는 평범해 보일지 몰라도, 묵묵히 제 몫의 하루를 지켜 낸 보통 사람의 기록이야말로 교과서에도 다 담기지 않는 가장 진실한 삶의 증언이다. " +
        "지나온 날을 원망하거나 미화하지 않고 있는 그대로 마주하는 이 시간이, 남은 세월을 더 당당하고 편안하게 살아갈 든든한 밑거름이 되어 준다.";
      var outroIdx = blocks.findIndex(function (b) { return b.slotType === "outro"; });
      var meaningBlock = makeGeneratedBlock(
        "meaning",
        "결(結) · 현재의 의미와 해석 (자유 편집 가능)",
        meaningText,
        "현재적 의미·자아통합 성찰 확장 (사실 왜곡 없음)",
        "meaning"
      );
      if (outroIdx === -1) blocks.push(meaningBlock);
      else blocks.splice(outroIdx, 0, meaningBlock);
    }

    /* Stage D (결-2 · 후손과 나에게 남기는 마무리) */
    if (totalChars(blocks) < targetMin && !hasSlot("outro")) {
      var outroText =
        "오늘 " + k1 + josaGwaWa(k1) + " " + k2 + "에 대한 이야기를 내 목소리로 정직하게 갈무리하며, 오랜 세월 묵묵히 걸어와 준 나 자신에게 고맙다는 인사를 건넨다. " +
        "기억을 글로 남기는 일은 과거를 붙잡아 두기 위함이 아니라, 지나온 삶의 체온을 오늘의 감사와 내일의 희망으로 이어 주는 따뜻한 다리 놓기다. " +
        "훗날 이 한 편의 글을 펼칠 사랑하는 가족과 후손들이, 문장 행간에 스며 있는 나의 진심과 이 시대를 살아 낸 평범한 어른의 온기를 고스란히 느껴 주기를 소망하며 오늘의 기록을 정성껏 마무리한다.";
      blocks.push(
        makeGeneratedBlock(
          "outro",
          "결(結) · 마무리와 남기는 말 (자유 편집 가능)",
          outroText,
          "1,200~1,500자 출판 규격 마무리 확장 (사실 왜곡 없음)",
          "outro"
        )
      );
    }

    /* Stage E (Final gentle top-up if user's initial sentence was extremely brief < 60 chars and still slightly under 1,200) */
    if (totalChars(blocks) < targetMin && !hasSlot("legacy")) {
      var legacyText =
        "한 줄 한 줄 적어 내려간 이 원고는 아직 완벽하게 다듬어진 문학 작품이 아닐지라도, 오직 나만이 쓸 수 있는 단 하나의 진실한 이야기다. " +
        "소그룹 자리에서 한 장면을 소리 내어 읽고 서로의 이야기에 귀 기울이며 떠오른 작은 기억들을 덧붙여 가는 동안, 내 삶의 퍼즐 조각들은 더욱 선명한 한 폭의 그림으로 완성되어 갈 것이다. " +
        "오늘 적어 둔 이 귀한 기록이 내 자서전의 든든한 한 장으로 오래도록 빛나기를 바란다.";
      blocks.push(
        makeGeneratedBlock(
          "legacy",
          "덧붙임 · 자서전 기록의 여운 (자유 편집 가능)",
          legacyText,
          "출판 표준 분량(1,200~1,500자) 충족 보강 문단",
          "legacy"
        )
      );
    }

    return blocks;
  }

  /* Supplementary 1-click question suggestions tailored to the week & current draft */
  function getSupplementaryQuestions(weekObj, currentText) {
    var base = [];
    if (weekObj && Array.isArray(weekObj.questions)) {
      weekObj.questions.forEach(function (q, i) {
        base.push({
          id: "sup-wk-" + i,
          tag: weekObj.week + "주차 심화 질문",
          question: q
        });
      });
    }
    var universal = [
      {
        id: "sup-sense",
        tag: "오감 장면 보태기",
        question: "그때 곁에 있던 냄새·소리·날씨·손끝의 촉감 중 지금도 가장 선명한 한 장면은 무엇인가요?"
      },
      {
        id: "sup-heart",
        tag: "속마음 보태기",
        question: "그 순간에는 차마 입 밖으로 내지 못했지만, 지금 돌아보며 꼭 전하고 싶은 한마디는 무엇인가요?"
      },
      {
        id: "sup-today",
        tag: "현재의 의미 보태기",
        question: "그 시절을 지나온 경험이 오늘의 나에게 남겨 준 가장 소중한 힘이나 지혜는 무엇인가요?"
      }
    ];
    /* Prioritize sensory/heart/today + 1 week question not yet overly long */
    return [universal[0], universal[1], universal[2], base[base.length - 1]].filter(Boolean).slice(0, 3);
  }

  /* Merge a supplementary 1-line user answer cleanly into existing paragraphs & re-expand toward 1,250~1,450 chars */
  function integrateSupplementAndExpand(weekObj, existingBlocks, questionText, userAnswerText) {
    var cleanAns = preprocessDictation(userAnswerText);
    var polished = polishTextBlock(cleanAns.cleaned || userAnswerText, "memoir");
    var newBlock = {
      id: "rp-para-" + Date.now() + "-sup",
      sourceLabel: "보충 질문 답변 · 추가 장면",
      slotType: "user-supplement",
      rawBeforeClean: userAnswerText,
      originalText: cleanAns.cleaned || userAnswerText,
      suggestedText: polished.text,
      currentText: polished.text,
      lastProofreadText: polished.text,
      needsProofread: false,
      cleaningStats: cleanAns.stats,
      cleaningLogs: cleanAns.logs,
      diffReasons: ["보충 질문 답변 반영: “" + questionText.slice(0, 22) + "...”"].concat(polished.changes),
      styleMode: "memoir",
      status: "accepted",
      userEdited: false,
      suggestionEdited: false,
      editLogs: []
    };

    var updated = existingBlocks.slice();
    /* Insert right after existing user blocks (before outro/meaning/legacy) for natural narrative flow */
    var insertIdx = updated.findIndex(function (b) {
      return b.slotType === "meaning" || b.slotType === "outro" || b.slotType === "legacy";
    });
    if (insertIdx === -1) updated.push(newBlock);
    else updated.splice(insertIdx, 0, newBlock);

    return deepenParagraphsToTarget(weekObj, updated, { targetMin: 1250, targetMax: 1480 });
  }

  /* Optional Gemini API Integration with Automatic Local Fallback (Zero-Data-Retention / Fact-Faithful Prompt) */
  function expandWithGeminiOrLocal(weekObj, existingBlocks, apiKey) {
    var key = String(apiKey || "").trim();
    var userOnlyText = (existingBlocks || [])
      .filter(function (b) { return !b.slotType || b.slotType === "user" || b.slotType === "user-supplement" || b.userEdited; })
      .map(function (b) { return (b.currentText || "").trim(); })
      .filter(Boolean)
      .join("\n\n");
    if (!userOnlyText) {
      userOnlyText = (existingBlocks || []).map(function (b) { return (b.currentText || "").trim(); }).filter(Boolean).join("\n\n");
    }

    if (!key || typeof fetch !== "function") {
      return Promise.resolve({
        usedGemini: false,
        blocks: deepenParagraphsToTarget(weekObj, existingBlocks, { targetMin: 1240, targetMax: 1480 }),
        note: "로컬 심화 확장 엔진 적용"
      });
    }

    var prompt = [
      "당신은 K-GAB 한국형 지시적 자서전 ‘지능형 필사 비서’입니다.",
      "아래 화자의 실제 구술 원문만을 바탕으로 공백 포함 1,250~1,450자 분량의 자서전 수필을 기승전결 4~5개 문단으로 확장해 주세요.",
      "[절대 원칙]",
      "1. 화자가 말하지 않은 새로운 사건·인물·연도·지명을 절대 지어내지 말 것(사실 왜곡 금지).",
      "2. 화자의 실제 경험과 감각·감정을 중심에 두고, 도입·장면 여운·현재의 의미·마무리로 자연스럽게 호흡을 확장할 것.",
      "3. 빨간 펜 3단어 수술 기준(상투적 미화·기계적 번역투·허구의 수식 배제)을 지키고 담백한 1인칭 ‘나’의 문체로 쓸 것.",
      "4. 제목이나 마크다운 기호 없이 문단 본문만 빈 줄로 구분해 출력할 것.",
      "주제: " + (weekObj ? weekObj.week + "주차 " + weekObj.title : "생애 회고"),
      "",
      "[화자의 실제 구술 원문]",
      userOnlyText
    ].join("\n");

    var endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + encodeURIComponent(key);

    return fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.45, maxOutputTokens: 2048 }
      })
    })
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (data) {
        var text =
          data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          data.candidates[0].content.parts &&
          data.candidates[0].content.parts.map(function (p) { return p.text || ""; }).join("\n").trim();
        var paras = splitParagraphs(text || "");
        if (paras.length < 2 || paras.join("").length < 900) {
          throw new Error("Gemini output shorter than expected");
        }
        var labels = ["기(起) · 도입", "승(承) · 핵심 기억", "전(轉) · 감각과 여운", "결(結) · 현재의 의미", "결(結) · 마무리"];
        var blocks = paras.map(function (p, idx) {
          return makeGeneratedBlock(
            "gem-" + idx,
            (labels[idx] || (idx + 1) + "문단") + " (Gemini 맞춤 확장)",
            p,
            "Gemini API 기반 1,200~1,500자 맞춤형 산문 확장 (사실 왜곡 금지 프롬프트 적용)",
            idx === 0 ? "intro" : (idx === paras.length - 1 ? "outro" : "user")
          );
        });
        return { usedGemini: true, blocks: blocks, note: "Gemini API 1,200~1,500자 맞춤 확장 완료" };
      })
      .catch(function () {
        return {
          usedGemini: false,
          blocks: deepenParagraphsToTarget(weekObj, existingBlocks, { targetMin: 1240, targetMax: 1480 }),
          note: "Gemini API 응답 지연/오류로 로컬 심화 폴백 엔진을 안전하게 적용했습니다."
        };
      });
  }

  /* Proofread & inspect newly added/edited user text across paragraphs (Pre-Save & Manual Trigger) */
  function proofreadParagraphs(blocks) {
    var items = [];
    var totalFillers = 0;
    var totalRepeats = 0;
    var totalTypos = 0;
    var totalFlow = 0;

    (blocks || []).forEach(function (b, idx) {
      var cur = String(b.currentText || "").trim();
      if (!cur) return;
      var clean = preprocessDictation(cur);
      var corrected = clean.cleaned || cur;

      /* Extra context punctuation & spacing polish for newly typed/pasted text */
      var flowChanged = false;
      var prev = corrected;
      corrected = corrected
        .replace(/([가-힣])([.?!])([가-힣])/g, "$1$2 $3")
        .replace(/\s{2,}/g, " ")
        .trim();
      if (corrected && !/[.?!…"”]$/.test(corrected)) {
        corrected += ".";
      }
      if (corrected !== prev) flowChanged = true;

      var hasTextDiff = corrected !== cur;
      var flowCount = flowChanged || (hasTextDiff && clean.stats.totalChanges === 0) ? 1 : 0;

      totalFillers += clean.stats.fillersRemoved;
      totalRepeats += clean.stats.repeatsCollapsed;
      totalTypos += clean.stats.typosFixed;
      totalFlow += flowCount;

      if (hasTextDiff) {
        items.push({
          paraId: b.id,
          paraNum: idx + 1,
          sourceLabel: b.sourceLabel,
          before: cur,
          after: corrected,
          stats: {
            fillersRemoved: clean.stats.fillersRemoved,
            repeatsCollapsed: clean.stats.repeatsCollapsed,
            typosFixed: clean.stats.typosFixed,
            flowFixed: flowCount,
            totalChanges: clean.stats.totalChanges + flowCount
          },
          logs: clean.logs
        });
      }
    });

    return {
      hasIssues: items.length > 0,
      items: items,
      summary: {
        fillersRemoved: totalFillers,
        repeatsCollapsed: totalRepeats,
        typosFixed: totalTypos,
        flowFixed: totalFlow,
        totalChanges: totalFillers + totalRepeats + totalTypos + totalFlow
      }
    };
  }

  /* Polish user paragraphs while keeping their warm spoken voice intact */
  function polishKeepingVoice(weekObj, sourceEntries) {
    var baseBlocks = createParagraphBlocks(weekObj, sourceEntries);
    baseBlocks.forEach(function (b) {
      var res = polishTextBlock(b.originalText, "warm");
      b.styleMode = "warm";
      b.slotType = "user";
      b.suggestedText = res.text;
      b.lastProofreadText = b.currentText;
      b.needsProofread = false;
      b.diffReasons = res.changes;
      b.status = "pending";
      b.userEdited = false;
      b.suggestionEdited = false;
    });
    return baseBlocks;
  }

  /* Build K-GAB Red Pen AI Prompt reflecting 1st-pass cleaning + 3-word surgery rules */
  function buildRedPenPrompt(weekObj, userText) {
    return [
      "[역할 정의]",
      "당신은 화자의 구술을 존중하여 받아 적고 문단 단위로 정돈하는 K-GAB ‘지능형 필사 비서’입니다.",
      "",
      "[1차 구술 자동 정제 원칙]",
      "1. 간투사(어벽) 제거: '어~', '음~', '그~', '저기~', '뭐랄까' 등 의미 없는 습관어를 제거한다.",
      "2. 반복어 통합: 생각 과정에서 연속 반복된 단어·어절(예: '학교에 학교에 갔는데')을 자연스럽게 1회로 통합한다.",
      "3. 문맥 기반 오탈자·띄어쓰기 보정: 음성 받아쓰기 오인식 단어와 맞춤법을 문맥에 맞게 교정한다.",
      "",
      "[빨간 펜 3단어 수술 원칙 — 상투적 미화 · 기계적 번역투 · 허구의 수식 제거]",
      "1. 상투적 미화 금지: '찬란한', '숭고한', '위대한 서사', '값진 교훈' 같은 과장된 미사여구를 걷어낸다.",
      "2. 기계적 번역투 금지: '~에 있어', '~을 통해', '~되어졌다', '정체성·헌신적' 같은 번역·보고서 어투를 화자의 입말로 고친다.",
      "3. 허구의 수식 금지: 화자가 말하지 않은 사건·인물·감정·과잉 형용사를 절대 지어내지 않는다(사실 왜곡 금지).",
      "4. 사투리·입말 보존 원칙: 저자님 고유의 구수한 사투리와 정겨운 입말(예: ~했구먼, ~그래유, ~하입시더 등)은 고치지 않고 소중히 살려 둔다.",
      "5. 주차 주제: " + weekObj.week + "주차 " + weekObj.title + " (목표 분량: 공백 포함 1,200~1,500자 권장)",
      "",
      "[화자의 실제 구술 원문]",
      String(userText || "").trim()
    ].join("\n");
  }

  /* Classify any user question or spontaneous story into the best-fit K-GAB chapter (1~10주차) */
  function classifyTextToWeek(text, curriculumList, fallbackWeek) {
    var list = Array.isArray(curriculumList) && curriculumList.length > 0
      ? curriculumList
      : (window.KGAB && Array.isArray(window.KGAB.curriculumData) ? window.KGAB.curriculumData : []);
    var raw = String(text || "").trim();
    var normalized = raw.toLowerCase();

    var best = null;
    var scores = [];

    list.forEach(function (w) {
      var score = 0;
      var matched = [];

      /* 1. Direct explicit week mention e.g. "3주차" */
      if (normalized.indexOf(w.week + "주차") !== -1 || normalized.indexOf(w.week + "장") !== -1) {
        score += 12;
        matched.push(w.week + "주차 지정");
      }

      /* 2. Weighted themeKeywords matching (longest-first to avoid substring double counting) */
      var kws = (Array.isArray(w.themeKeywords) ? w.themeKeywords.slice() : []).sort(function (a, b) {
        return String(b || "").length - String(a || "").length;
      });
      kws.forEach(function (kw) {
        if (!kw) return;
        var lowKw = kw.toLowerCase();
        var coveredByLonger = matched.some(function (m) { return m.toLowerCase().indexOf(lowKw) !== -1; });
        if (coveredByLonger) return;
        if (normalized.indexOf(lowKw) !== -1) {
          score += kw.length >= 4 ? 7 : (kw.length >= 3 ? 5 : 3.5);
          matched.push(kw);
        }
      });

      /* 3. Secondary match against title / subtitle / goal tokens */
      var metaText = [w.title || "", w.subtitle || "", w.goal || ""].join(" ");
      var metaTokens = metaText.replace(/[^가-힣0-9a-zA-Z\s]/g, " ").split(/\s+/).filter(function (t) {
        return t.length >= 2 && ["시간", "나의", "삶의", "이야기", "기록", "에세이", "있는", "통해", "가장", "무엇", "지금", "오늘"].indexOf(t) === -1;
      });
      metaTokens.forEach(function (tok) {
        if (normalized.indexOf(tok.toLowerCase()) !== -1) {
          score += 2;
          if (matched.indexOf(tok) === -1) matched.push(tok);
        }
      });

      var entry = {
        week: w.week,
        weekObj: w,
        score: score,
        matchedKeywords: matched.slice(0, 5)
      };
      scores.push(entry);
      if (!best || entry.score > best.score) {
        best = entry;
      }
    });

    /* Fallback if zero keyword hits: route gently based on broad life-stage cues or current/default week */
    if (!best || best.score <= 0) {
      var fbNum = fallbackWeek || 1;
      if (/(어릴|유년|국민학교|초등학교|고향|시골)/.test(raw)) fbNum = 2;
      else if (/(일하|벌어|가게|장사|직장|돈)/.test(raw)) fbNum = 3;
      else if (/(아프|병원|몸|건강|허리|무릎)/.test(raw)) fbNum = 5;
      else if (/(청춘|스무|친구|여행|취미|연애|노래)/.test(raw)) fbNum = 6;
      else if (/(힘들|울었|떠나|이별|고비|눈물)/.test(raw)) fbNum = 7;
      else if (/(철학|원칙|다짐|양심|신념)/.test(raw)) fbNum = 8;
      else if (/(앞으로|손주|미래|소망|하고 싶)/.test(raw)) fbNum = 9;

      var fbObj = list.find(function (w) { return w.week === fbNum; }) || list[0];
      return {
        week: fbObj ? fbObj.week : 1,
        weekObj: fbObj,
        score: 1,
        confidence: "보통 (맥락 추정)",
        matchedKeywords: [],
        reason: fbObj
          ? "이야기의 생애 시기와 정서를 바탕으로 " + fbObj.week + "주차 ‘" + fbObj.title.split(":")[0].trim() + "’ 주제를 추천했습니다."
          : "기본 주차로 연결했습니다.",
        scores: scores
      };
    }

    var confidence = best.score >= 8 ? "높음 (핵심 주제 일치)" : (best.score >= 4 ? "양호 (연관 키워드 일치)" : "보통 (부분 일치)");
    var kwSummary = best.matchedKeywords.length > 0 ? "‘" + best.matchedKeywords.slice(0, 3).join("·") + "’" : "핵심 맥락";
    return {
      week: best.week,
      weekObj: best.weekObj,
      score: best.score,
      confidence: confidence,
      matchedKeywords: best.matchedKeywords,
      reason: kwSummary + " 키워드가 " + best.week + "주차 ‘" + best.weekObj.title + "’ 테마와 가장 잘 맞습니다.",
      scores: scores
    };
  }

  /* Feature 3: Evaluate a user-proposed question, polish into an open GAB storytelling prompt, and route to best week */
  function evaluateAndRouteCustomQuestion(rawQuestion, curriculumList, currentWeek) {
    var original = String(rawQuestion || "").trim();
    var cleaned = preprocessDictation(original).cleaned || original;
    var core = cleaned.replace(/[.?!]+$/, "").trim();
    var improvements = [];
    var refined = core;

    /* Detect closed yes/no patterns or bare topics and transform into open-ended sensory/narrative question */
    var isClosedYesNo = /(있나요|있었나요|했나요|였나요|좋았나요|힘들었나요|기억나나요|기억하시나요|맞나요|인가요)$/.test(core);
    var hasOpenCue = /(어땠나요|무엇인가요|무엇이었나요|어떤|언제|누구|들려주세요|말해 주세요)/.test(core);
    var hasSensoryOrEmotion = /(냄새|소리|촉감|장면|풍경|기분|마음|표정|온기|목소리|느낌)/.test(core);

    if (!original) {
      return null;
    }

    if (!hasOpenCue && !/\?$/.test(original)) {
      /* User wrote a topic phrase like "첫 월급 받아서 부모님께 내복 사드린 이야기" */
      refined = core
        .replace(/(에 대한 이야기|이야기|기억|추억|경험)$/, "")
        .trim();
      var endsWithModifier = /[가-힣]$/.test(refined) && (function () {
        var c = refined.charCodeAt(refined.length - 1) - 0xAC00;
        var jong = c >= 0 && c <= 11171 ? (c % 28) : 0;
        return jong === 4 || jong === 8 || /던$|는$/.test(refined);
      })();
      refined = endsWithModifier
        ? (refined + " 기억 중, 그때의 생생한 장면과 마음속 기분이 가장 또렷하게 떠오르는 순간은 언제였나요?")
        : (refined + "에 얽힌 기억 중, 그때의 생생한 장면과 마음속 기분이 가장 또렷하게 떠오르는 순간은 언제였나요?");
      improvements.push("주제형 문장을 사건·감각·감정을 자연스럽게 여는 열린 구술 질문으로 전환");
    } else if (isClosedYesNo && !hasOpenCue) {
      refined = core
        .replace(/기억(나|하시)나요$/, "기억 중 지금도 눈앞에 선한 한 장면은 무엇인가요")
        .replace(/있(었)?나요$/, "있었다면, 그때의 장면과 마음속 느낌을 구체적으로 들려주시겠어요")
        .replace(/했나요$/, "했을 때 가장 잊히지 않는 순간과 감정은 어땠나요")
        .replace(/(좋았|힘들었)나요$/, "$1던 그 순간에 곁에 있던 소리·공기와 속마음은 어땠나요");
      if (refined === core) {
        refined = core + " — 그 순간의 생생한 장면과 마음속 감정은 어땠나요?";
      } else {
        refined += "?";
      }
      improvements.push("단답형(예/아니오) 질문을 이야기가 길게 풀리는 열린 질문으로 보완");
    } else if (!hasSensoryOrEmotion) {
      refined = core + " 그때의 풍경이나 소리, 마음속 느낌까지 함께 떠올려 본다면 어땠나요?";
      improvements.push("오감(장면·소리·냄새)과 정서 회고를 유도하는 구술 코칭 문구 보강");
    } else {
      refined = core + (/[?]$/.test(core) ? "" : "?");
      improvements.push("열린 구술 질문 기준 충족 — 맞춤법·문장 호흡을 정갈하게 다듬음");
    }

    if (refined && !/[?]$/.test(refined)) {
      refined += "?";
    }

    var routing = classifyTextToWeek(original + " " + refined, curriculumList, currentWeek || 1);

    return {
      originalQuestion: original,
      refinedQuestion: refined,
      improvements: improvements,
      recommendedWeek: routing.week,
      weekObj: routing.weekObj,
      matchedKeywords: routing.matchedKeywords,
      reason: routing.reason,
      confidence: routing.confidence
    };
  }

  /* Feature 4: Classify a spontaneous free story to the best chapter & build a ready-to-edit Red Pen paragraph block */
  function classifyFreeStoryToChapter(storyText, curriculumList, currentWeek) {
    var raw = String(storyText || "").trim();
    if (!raw) return null;

    var routing = classifyTextToWeek(raw, curriculumList, currentWeek || 1);
    var cleanRes = preprocessDictation(raw);
    var polished = polishTextBlock(raw, "memoir");
    var now = Date.now();
    var storyId = "extra-story-" + now + "-" + Math.floor(Math.random() * 1000);

    var redPenBlock = {
      id: "rp-para-" + now + "-extra",
      sourceLabel: "추가 이야기",
      sourceKey: storyId,
      sourceBadgeType: "extra",
      slotType: "extra-story",
      rawBeforeClean: raw,
      originalText: cleanRes.cleaned || raw,
      suggestedText: polished.text || cleanRes.cleaned || raw,
      currentText: cleanRes.cleaned || raw,
      lastProofreadText: cleanRes.cleaned || raw,
      needsProofread: cleanRes.stats.totalChanges > 0,
      cleaningStats: cleanRes.stats,
      cleaningLogs: cleanRes.logs,
      diffReasons: ["번뜩이는 추가 이야기 자동 분류·등록 (" + routing.week + "주차)"].concat(polished.changes),
      styleMode: "memoir",
      status: "pending",
      userEdited: false,
      suggestionEdited: false,
      savedAt: now,
      editLogs: []
    };

    return {
      storyId: storyId,
      targetWeek: routing.week,
      weekObj: routing.weekObj,
      matchedKeywords: routing.matchedKeywords,
      reason: routing.reason,
      confidence: routing.confidence,
      cleanedText: cleanRes.cleaned || raw,
      cleanStats: cleanRes.stats,
      redPenBlock: redPenBlock
    };
  }

  /* Feature 5: Immediate Red Pen re-check when a user adds/edits sentences directly in Step 4 */
  function recheckParagraphRedPen(block) {
    var current = String((block && block.currentText) || "").trim();
    if (!current) {
      return {
        originalText: "",
        suggestedText: "",
        diffReasons: ["문단 내용이 비어 있습니다."],
        cleaningStats: { fillersRemoved: 0, repeatsCollapsed: 0, typosFixed: 0, totalChanges: 0 },
        cleaningLogs: [],
        hasChanges: false
      };
    }

    var cleanRes = preprocessDictation(current);
    var style = (block && block.styleMode) || "memoir";
    var polished = polishTextBlock(current, style);
    var baseOriginal = cleanRes.cleaned || current;
    var suggested = polished.text || baseOriginal;
    var hasChanges = suggested !== current || cleanRes.stats.totalChanges > 0;

    return {
      originalText: baseOriginal,
      suggestedText: suggested,
      diffReasons: ["추가 문장 즉시 Red Pen 재점검 완료"].concat(polished.changes),
      cleaningStats: cleanRes.stats,
      cleaningLogs: cleanRes.logs,
      hasChanges: hasChanges
    };
  }

  /* Feature 6: Red Pen 3-Word Surgery Engine (상투적 미화 · 기계적 번역투 · 허구의 수식 제거 & 화자 사실 보존 리포트) */
  var SURGERY_RULES = [
    /* 1. 상투적 미화 (Cliché / Artificial Glorification) */
    { category: "상투적 미화", pattern: /찬란한\s*/g, replacement: "환했던 ", reason: "AI 특유의 과장된 미사여구를 담백한 생활어로 교체" },
    { category: "상투적 미화", pattern: /숭고한\s*/g, replacement: "묵묵한 ", reason: "추상적 미화 표현을 실제 삶의 태도로 정돈" },
    { category: "상투적 미화", pattern: /위대한\s+영웅\s+서사/g, replacement: "치열하게 살아 낸 내 이야기", reason: "거창한 영웅 수식을 소박한 1인칭 기록으로 복원" },
    { category: "상투적 미화", pattern: /위대한\s+삶/g, replacement: "성실하게 살아온 하루하루", reason: "상투적 격찬 대신 구체적 삶의 무게로 치환" },
    { category: "상투적 미화", pattern: /눈부신\s*/g, replacement: "선명한 ", reason: "관용적 미화 형용사를 구체적 기억 표현으로 교체" },
    { category: "상투적 미화", pattern: /아름다운\s+유산/g, replacement: "마음에 남긴 기억", reason: "추상적 미화를 실제 기억의 언어로 정돈" },
    { category: "상투적 미화", pattern: /깊은\s+울림을\s+준다/g, replacement: "마음에 오래 남는다", reason: "AI 상투구를 화자의 솔직한 정서로 치환" },
    { category: "상투적 미화", pattern: /감회가\s+밀려왔다/g, replacement: "가슴이 먹먹해졌다", reason: "격식적 미화를 생생한 신체 감각으로 교체" },
    { category: "상투적 미화", pattern: /귀한\s+유산으로/g, replacement: "내 안의 힘으로", reason: "판에 박힌 미화 표현을 담백하게 다듬음" },
    { category: "상투적 미화", pattern: /값진\s+교훈을\s+얻었다/g, replacement: "그때 배운 마음이 아직 남아 있다", reason: "억지 교훈식 결말을 자연스러운 회고로 전환" },
    { category: "상투적 미화", pattern: /소중한\s+자산이\s+되었다/g, replacement: "내 삶을 버티게 해 주었다", reason: "상투적 가치 표현을 생활 언어로 복원" },
    { category: "상투적 미화", pattern: /깊이\s+새겨져\s+있다/g, replacement: "아직도 눈에 선하다", reason: "AI 단골 관용구를 구체적 시각 기억으로 교체" },

    /* 2. 기계적 번역투 (Mechanical Translationese / Report Style) */
    { category: "기계적 번역투", pattern: /([가-힣]+)에\s+있어(서)?\s*/g, replacement: "$1에서 ", reason: "번역투 조사 ‘~에 있어(서)’를 자연스러운 한국어로 교정" },
    { category: "기계적 번역투", pattern: /([가-힣]+)(?:을|를)\s+통해(서)?\s*/g, replacement: "$1 덕분에 ", reason: "기계적 번역투 ‘~을 통해’를 구술 호흡에 맞게 교정" },
    { category: "기계적 번역투", pattern: /하는\s+것이\s+가능하다/g, replacement: "할 수 있다", reason: "영어 번역투 ‘~하는 것이 가능하다’를 간결하게 교정" },
    { category: "기계적 번역투", pattern: /되어졌다/g, replacement: "되었다", reason: "이중 피동 번역투 ‘되어졌다’를 바른 능동·피동으로 교정" },
    { category: "기계적 번역투", pattern: /정체성을/g, replacement: "내 본래 모습을", reason: "딱딱한 학술·번역 어휘를 화자의 생활어로 치환" },
    { category: "기계적 번역투", pattern: /헌신적인/g, replacement: "몸이 부서져라 애쓰신", reason: "보고서식 한자 형용사를 구체적 생활 묘사로 치환" },
    { category: "기계적 번역투", pattern: /전문성을/g, replacement: "나만의 솜씨를", reason: "추상적 보고서 용어를 화자의 생생한 말로 치환" },
    { category: "기계적 번역투", pattern: /주체적인/g, replacement: "내 마음이 시키는", reason: "논문투 관형어를 1인칭 회고 어투로 치환" },
    { category: "기계적 번역투", pattern: /수행하며/g, replacement: "묵묵히 해내며", reason: "기계적 한자 동사 ‘수행하며’를 자연스러운 입말로 치환" },
    { category: "기계적 번역투", pattern: /회상하며/g, replacement: "가만히 떠올려 보니", reason: "문어체 연결어를 따뜻한 구술 호흡으로 치환" },
    { category: "기계적 번역투", pattern: /지향하며/g, replacement: "마음에 품고", reason: "보고서 어휘 ‘지향하며’를 일상어로 교정" },
    { category: "기계적 번역투", pattern: /전승하고/g, replacement: "고이 물려주고", reason: "학술 어휘 ‘전승하고’를 가족의 언어로 치환" },
    { category: "기계적 번역투", pattern: /윤리적\s*/g, replacement: "양심에 걸리는 ", reason: "번역투 한자 수식을 구체적 생활 감각으로 교정" },
    { category: "기계적 번역투", pattern: /연대감이/g, replacement: "이웃의 따뜻한 정이", reason: "개념어를 한국적 정서 어휘로 복원" },

    /* 3. 허구의 수식 (Fictional / Unspoken Over-Embellishment) */
    { category: "허구의 수식", pattern: /말로\s+다\s+설명하기\s+어려운\s*/g, replacement: "", reason: "화자가 말하지 않은 관용적 과잉 수식 제거" },
    { category: "허구의 수식", pattern: /형언할\s+수\s+없는\s*/g, replacement: "", reason: "구술에 없는 과장된 형용구 제거" },
    { category: "허구의 수식", pattern: /더할\s+나위\s+없이\s*/g, replacement: "", reason: "AI가 임의로 붙인 과잉 강조 부사 제거" },
    { category: "허구의 수식", pattern: /그야말로\s+/g, replacement: "", reason: "불필요한 강조 수식어를 덜어 원문 담백함 회복" },
    { category: "허구의 수식", pattern: /실로\s+/g, replacement: "", reason: "구술에 어울리지 않는 문어체 과장 부사 제거" },
    { category: "허구의 수식", pattern: /마치\s+한\s+편의\s+영화처럼\s*/g, replacement: "어제 일처럼 ", reason: "화자가 언급하지 않은 AI 상투 비유를 소박하게 정돈" },
    { category: "허구의 수식", pattern: /수많은\s+세월의\s+풍파\s+속에서\s*/g, replacement: "지나온 세월 동안 ", reason: "임의 덧붙임 수식을 사실 중심으로 간소화" },
    { category: "허구의 수식", pattern: /온몸의\s+세포가\s+깨어나는\s*/g, replacement: "마음이 환해지는 ", reason: "과장된 허구 묘사를 담백한 정서 표현으로 교체" },
    { category: "허구의 수식", pattern: /거친\s+시대의\s+파도를\s+견뎌\s+낼/g, replacement: "어려운 날들을 버텨 낼", reason: "추상적 과장 은유를 실제 생활 언어로 치환" },
    { category: "허구의 수식", pattern: /기억의\s+결을\s+따라\s*/g, replacement: "그날의 기억을 떠올리며 ", reason: "AI 특유의 감성 과잉 수식 걷어내기" },
    { category: "허구의 수식", pattern: /조용히\s+되새겨\s+보게\s+된다/g, replacement: "다시 떠올리게 된다", reason: "인공적 마무리 수식을 화자의 직설적 어투로 정리" }
  ];

  function extractSensoryFactAnchors(text, weekObj) {
    var src = String(text || "");
    var anchors = [];
    var patterns = [
      /(?:\d{4}년|\d+년|\d+살|어릴 적|새벽|겨울|봄날|여름|가을|저녁|IMF|외환위기)/g,
      /(?:어머니|아버지|부모님|할머니|할아버지|남편|아내|손주|아들|딸|이웃|친구|동료|아주머니)/g,
      /(?:부엌|마당|대청마루|우물|골목|시장|공장|산동네|단칸방|기차역|바다|도마|무쇠 칼|월급봉투|빨간 내복|통닭|팥죽|된장찌개|아궁이|솔가지|무릎|손등|주름|검버섯|라일락|흑백사진)/g,
      /(?:냄새|연기|온기|목소리|손바닥|굳은살|눈물|웃음|바람|햇살|소리|촉감|무게)/g
    ];
    patterns.forEach(function (re) {
      var m = src.match(re);
      if (m) {
        m.forEach(function (tok) {
          if (anchors.indexOf(tok) === -1) anchors.push(tok);
        });
      }
    });
    if (weekObj && Array.isArray(weekObj.themeKeywords)) {
      weekObj.themeKeywords.forEach(function (kw) {
        if (kw && src.indexOf(kw) !== -1 && anchors.indexOf(kw) === -1) {
          anchors.push(kw);
        }
      });
    }
    return anchors.slice(0, 8);
  }

  /* Dialect & Colloquial Warmth Whitelist — NEVER overwrite authentic regional speech */
  var DIALECT_PATTERNS = [
    /(?:하입시더|했니더|했구먼|했구만|했당께|했어라|했제|하드만|그랬슈|그랬어유|그래유|맞아유|고마워유|있었구먼|갔구먼|봤구먼|했드랬지|그라제|아따|워메|억수로|참말로|고맙소|하모|지발|우짜노|와 이카노|아이고|글쎄|거시기)/g
  ];

  function extractPreservedDialects(text) {
    var src = String(text || "");
    var found = [];
    DIALECT_PATTERNS.forEach(function (re) {
      re.lastIndex = 0;
      var m = src.match(re);
      if (m) {
        m.forEach(function (tok) {
          if (found.indexOf(tok) === -1) found.push(tok);
        });
      }
    });
    return found.slice(0, 8);
  }

  function runThreeWordSurgery(block, weekObj) {
    var beforeText = String((block && (block.currentText || block.suggestedText || block.originalText)) || "").trim();
    if (!beforeText) {
      return {
        beforeText: "",
        afterText: "",
        operations: [],
        counts: { "상투적 미화": 0, "기계적 번역투": 0, "허구의 수식": 0 },
        totalCount: 0,
        preservedFacts: [],
        preservedDialects: [],
        dialectNotice: "저자님 고유의 구수한 사투리와 정겨운 입말은 고치지 않고 소중히 살려 둡니다.",
        summary: "수술할 문단 내용이 비어 있습니다."
      };
    }

    var afterText = beforeText;
    var operations = [];
    var counts = { "상투적 미화": 0, "기계적 번역투": 0, "허구의 수식": 0 };
    var preservedDialects = extractPreservedDialects(beforeText);

    /* Step A: Apply week-specific aiCandidates first if present in text */
    if (weekObj && Array.isArray(weekObj.aiCandidates)) {
      weekObj.aiCandidates.forEach(function (cand) {
        if (cand && cand.word && afterText.indexOf(cand.word) !== -1 && Array.isArray(cand.voiceOptions) && cand.voiceOptions[0]) {
          var voiceChoice = cand.voiceOptions[0];
          afterText = afterText.split(cand.word).join(voiceChoice);
          var cat = /적$|성|화|수행|지향|전승|회상/.test(cand.word) ? "기계적 번역투" : "상투적 미화";
          counts[cat] += 1;
          operations.push({
            category: cat,
            removedWord: cand.word,
            replacedWith: voiceChoice,
            reason: "AI 한자·문어체 어휘를 화자의 살아 있는 입말로 복원"
          });
        }
      });
    }

    /* Step B: Apply universal 3-Word Surgery rules */
    SURGERY_RULES.forEach(function (rule) {
      rule.pattern.lastIndex = 0;
      var matches = afterText.match(rule.pattern);
      if (matches && matches.length > 0) {
        var sampleBefore = matches[0].trim();
        afterText = afterText.replace(rule.pattern, rule.replacement);
        var sampleAfter = sampleBefore.replace(rule.pattern, rule.replacement).trim();
        counts[rule.category] += matches.length;
        operations.push({
          category: rule.category,
          removedWord: sampleBefore,
          replacedWith: sampleAfter || "(삭제)",
          reason: rule.reason
        });
      }
    });

    /* Step C: Clean spacing/typos while strictly protecting regional dialect & colloquial warmth */
    var cleanPass = preprocessDictation(afterText);
    if (cleanPass.stats.totalChanges > 0) {
      var candidateClean = cleanPass.cleaned;
      /* Guard: never drop any detected regional dialect tokens */
      var allDialectsIntact = preservedDialects.every(function (d) { return candidateClean.indexOf(d) !== -1; });
      if (allDialectsIntact) {
        afterText = candidateClean;
      }
    }
    afterText = afterText
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\s+([.,?!])/g, "$1")
      .trim();

    var preservedFacts = extractSensoryFactAnchors(afterText, weekObj);
    var totalCount = counts["상투적 미화"] + counts["기계적 번역투"] + counts["허구의 수식"];

    var summary = totalCount > 0
      ? "총 " + totalCount + "곳 수술 완료 (상투적 미화 " + counts["상투적 미화"] + " · 기계적 번역투 " + counts["기계적 번역투"] + " · 허구의 수식 " + counts["허구의 수식"] + ")"
      : "AI 오염 표현(상투적 미화·기계적 번역투·허구의 수식)이 검출되지 않은 진정성 높은 원문입니다.";

    return {
      beforeText: beforeText,
      afterText: afterText,
      operations: operations,
      counts: counts,
      totalCount: totalCount,
      preservedFacts: preservedFacts,
      preservedDialects: preservedDialects,
      dialectNotice: "저자님 고유의 구수한 사투리와 정겨운 입말은 고치지 않고 소중히 살려 둡니다.",
      summary: summary,
      ranAt: Date.now()
    };
  }

  /* ========================================================================
     Contextual Korean Speech Misrecognition Repair, Holistic Summary & Clarification
     - Intra-sentence phonetic repair (e.g. "란이 된장국 ... 냉이 들어간 된장국" -> "냉이 된장국")
     - Full-utterance holistic topic & emotion summary (zero first-word slicing)
     - Polite clarification on low-confidence or ambiguous speech
     ======================================================================== */
  var VOICE_CONTEXT_VOCAB = {
    food: [
      "냉이 된장국", "쑥 된장국", "달래 된장국", "시래기국", "된장국", "된장찌개",
      "김치찌개", "청국장", "미역국", "쑥국", "콩나물국", "국밥", "꽁보리밥", "보리밥",
      "비빔밥", "누룽지", "수제비", "칼국수", "국수", "부침개", "인절미", "송편", "떡국",
      "냉이", "쑥", "달래", "두릅", "시래기", "고사리", "도라지", "나물", "김장", "김치",
      "동치미", "고구마", "감자", "옥수수", "고등어", "잡채", "불고기", "도시락", "집밥", "밥상"
    ],
    play: [
      "구슬치기", "고무줄놀이", "고무줄", "딱지치기", "숨바꼭질", "소풍", "운동회",
      "라디오", "전축", "노래", "골목", "학교", "교실", "친구", "단짝", "선생님", "사진", "여행", "바다", "산"
    ],
    family: [
      "어머니", "엄마", "아버지", "아빠", "할머니", "할아버지", "언니", "오빠", "누나", "형", "동생",
      "남편", "아내", "아들", "딸", "손자", "손녀", "손주", "식구", "가족", "부모님",
      "고향", "옛집", "마당", "부엌", "아궁이", "장독대", "대청마루", "연탄불", "가마솥", "명절"
    ],
    work: [
      "월급봉투", "월급", "품삯", "공장", "농사", "밭매기", "시장", "장날", "일터",
      "직장", "동료", "재봉틀", "주판", "장부", "보릿고개", "살림", "다듬이질"
    ]
  };

  var VOICE_CONTEXT_RULES = [
    { re: /나는\s*란이(?=\s*(?:된장국|된장찌개|국|찌개|나물|무침))/g, to: "나는 냉이", from: "나는란이" },
    { re: /(^|[^가-힣])(?:란이|난이|랑이|냉기)(?=\s*(?:된장국|된장찌개|나물|무침))/g, to: "$1냉이", from: "란이" },
    { re: /시레기|실애기/g, to: "시래기", from: "시레기" },
    { re: /보리고개/g, to: "보릿고개", from: "보리고개" },
    { re: /수재비/g, to: "수제비", from: "수재비" },
    { re: /부침게/g, to: "부침개", from: "부침게" },
    { re: /누릉지/g, to: "누룽지", from: "누릉지" },
    { re: /공보리밥/g, to: "꽁보리밥", from: "공보리밥" },
    { re: /동침이/g, to: "동치미", from: "동침이" },
    { re: /쑥꾹/g, to: "쑥국", from: "쑥꾹" },
    { re: /청국짱/g, to: "청국장", from: "청국짱" },
    { re: /달레(?=\s*(?:된장국|된장찌개|장|나물|무침))/g, to: "달래", from: "달레" },
    { re: /두릎/g, to: "두릅", from: "두릎" },
    { re: /아궁니/g, to: "아궁이", from: "아궁니" },
    { re: /가마솓/g, to: "가마솥", from: "가마솓" },
    { re: /장독때/g, to: "장독대", from: "장독때" },
    { re: /대청말루/g, to: "대청마루", from: "대청말루" },
    { re: /연탄뿔/g, to: "연탄불", from: "연탄뿔" },
    { re: /구술치기/g, to: "구슬치기", from: "구술치기" },
    { re: /닥지치기/g, to: "딱지치기", from: "닥지치기" },
    { re: /재봉툴/g, to: "재봉틀", from: "재봉툴" },
    { re: /월급뽕투/g, to: "월급봉투", from: "월급뽕투" },
    { re: /다드미질/g, to: "다듬이질", from: "다드미질" }
  ];

  function decomposeJamo(str) {
    var out = "";
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code >= 0xAC00 && code <= 0xD7A3) {
        var idx = code - 0xAC00;
        var cho = Math.floor(idx / 588);
        var jung = Math.floor((idx % 588) / 28);
        var jong = idx % 28;
        out += String.fromCharCode(0x1100 + cho) + String.fromCharCode(0x1161 + jung) + (jong ? String.fromCharCode(0x11A7 + jong) : "");
      } else {
        out += str.charAt(i);
      }
    }
    return out;
  }

  function phoneticSim(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var da = decomposeJamo(a);
    var db = decomposeJamo(b);
    var maxLen = Math.max(da.length, db.length);
    if (!maxLen) return 0;
    var matches = 0;
    var used = {};
    for (var i = 0; i < da.length; i++) {
      var ch = da.charAt(i);
      var pos = db.indexOf(ch);
      while (pos !== -1 && used[pos]) pos = db.indexOf(ch, pos + 1);
      if (pos !== -1) {
        used[pos] = true;
        matches += 1;
      }
    }
    return matches / maxLen;
  }

  function correctVoiceMisrecognition(rawText) {
    var text = String(rawText || "").replace(/\s+/g, " ").trim();
    var corrections = [];
    if (!text) return { correctedText: "", corrections: corrections };

    for (var i = 0; i < VOICE_CONTEXT_RULES.length; i++) {
      var rule = VOICE_CONTEXT_RULES[i];
      if (rule.re.test(text)) {
        rule.re.lastIndex = 0;
        var prev = text;
        text = text.replace(rule.re, rule.to);
        if (text !== prev) corrections.push({ from: rule.from, to: rule.to });
      }
    }

    var knownInSentence = [];
    var cats = ["food", "play", "family", "work"];
    for (var c = 0; c < cats.length; c++) {
      var list = VOICE_CONTEXT_VOCAB[cats[c]];
      for (var k = 0; k < list.length; k++) {
        if (list[k].length >= 2 && list[k].indexOf(" ") === -1 && text.indexOf(list[k]) !== -1) {
          knownInSentence.push(list[k]);
        }
      }
    }

    if (knownInSentence.length > 0) {
      var tokens = text.split(" ");
      for (var ti = 0; ti < tokens.length; ti++) {
        var tok = tokens[ti];
        var cleanTok = tok.replace(/[.,!?~"'()]/g, "");
        var prefixPronoun = "";
        var tail = cleanTok;
        var pMatch = cleanTok.match(/^(나는|내가|저는|제가|우리)(.{2,4})$/);
        if (pMatch) {
          prefixPronoun = pMatch[1];
          tail = pMatch[2];
        }
        if (tail.length < 2 || tail.length > 4) continue;
        var alreadyKnown = false;
        for (var m = 0; m < knownInSentence.length; m++) {
          if (tail === knownInSentence[m] || cleanTok.indexOf(knownInSentence[m]) !== -1) {
            alreadyKnown = true;
            break;
          }
        }
        if (alreadyKnown) continue;
        if (/^(시절|그때|옛날|어릴|요즘|지금|항상|자주|정말|너무|진짜|그냥|반찬|먹으|지냈|좋아|살았|있었|없었)/.test(tail)) continue;
        if (/(에서|으로|으며|하며|었고|하고|이면|인데|에도|에는|까지|부터)$/.test(tail)) continue;

        for (var m2 = 0; m2 < knownInSentence.length; m2++) {
          var target = knownInSentence[m2];
          if (tail.length !== target.length) continue;
          var shareSyl = false;
          for (var s = 0; s < tail.length; s++) {
            if (tail.charAt(s) === target.charAt(s)) { shareSyl = true; break; }
          }
          if (shareSyl && text.lastIndexOf(target) > text.indexOf(cleanTok) && phoneticSim(tail, target) >= 0.62) {
            var replaced = prefixPronoun ? (prefixPronoun + " " + target) : target;
            tokens[ti] = tok.replace(cleanTok, replaced);
            corrections.push({ from: cleanTok, to: replaced });
            break;
          }
        }
      }
      text = tokens.join(" ").replace(/\s+/g, " ").trim();
    }

    return { correctedText: text, corrections: corrections };
  }

  function hasBatchim(word) {
    var s = String(word || "").trim();
    if (!s) return false;
    var code = s.charCodeAt(s.length - 1);
    if (code < 0xAC00 || code > 0xD7A3) return false;
    return ((code - 0xAC00) % 28) !== 0;
  }

  function attachJosa(word, type) {
    var w = String(word || "").trim();
    if (!w) return "";
    var b = hasBatchim(w);
    if (type === "이/가") return w + (b ? "이" : "가");
    if (type === "은/는") return w + (b ? "은" : "는");
    if (type === "을/를") return w + (b ? "을" : "를");
    if (type === "과/와") return w + (b ? "과" : "와");
    if (type === "이에요/예요") return w + (b ? "이에요" : "예요");
    if (type === "께서") return w + "께서";
    return w;
  }

  function formatAuthorHonorific(authorName, authorHonorific) {
    var candidate = String(authorHonorific || authorName || "").trim();
    if (!candidate) return "저자님";
    if (/(님|선생님|어르신|어머니|어머님|아버지|아버님|엄마|아빠|할머니|할아버지|외할머니|외할아버지|선배님|오늘의 나)$/.test(candidate)) {
      return candidate;
    }
    return candidate + " 저자님";
  }

  function analyzeVoiceUtterance(rawText, avgConfidence, authorHonorific) {
    var corr = correctVoiceMisrecognition(rawText);
    var corrected = corr.correctedText;
    var call = formatAuthorHonorific("", authorHonorific);
    var entities = [];
    var seen = {};

    var foodMods = ["냉이", "쑥", "달래", "시래기", "김치", "콩나물", "두릅", "보리", "미역"];
    var foodHeads = ["된장국", "된장찌개", "찌개", "나물", "국", "밥"];
    for (var fm = 0; fm < foodMods.length; fm++) {
      if (corrected.indexOf(foodMods[fm]) === -1) continue;
      for (var fh = 0; fh < foodHeads.length; fh++) {
        if (corrected.indexOf(foodHeads[fh]) !== -1 && foodMods[fm] !== foodHeads[fh]) {
          var comp = foodMods[fm] + " " + foodHeads[fh];
          if (!seen[comp]) { seen[comp] = true; entities.push(comp); }
          break;
        }
      }
    }

    var cats = ["food", "play", "family", "work"];
    for (var c = 0; c < cats.length; c++) {
      var list = VOICE_CONTEXT_VOCAB[cats[c]];
      for (var k = 0; k < list.length; k++) {
        var term = list[k];
        if (corrected.indexOf(term) !== -1 && !seen[term]) {
          var covered = entities.some(function (e) { return e.indexOf(term) !== -1; });
          if (!covered) { seen[term] = true; entities.push(term); }
        }
      }
    }

    var stripped = corrected
      .replace(/[.,!?~"'()\[\]{}]/g, " ")
      .replace(/\b(?:응+|어+|음+|아+|글쎄|그니까|그러니까|저기|있잖아|있잖아요|그냥|좀|참|뭐|할까)\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
    var hasPred = /(해|해요|했|였|었|았|먹|가|와|봐|좋|맛|살|일|놀|웃|울|있|없|돼|지라|구먼|했제|셨제|더라고|거든요|지요|네요|어요|아요|다$|야$)/.test(corrected);

    var unclear = !stripped || stripped.length <= 2 ||
      (typeof avgConfidence === "number" && avgConfidence > 0 && avgConfidence < 0.55 && entities.length === 0) ||
      (entities.length === 0 && stripped.length <= 7) ||
      (entities.length === 0 && !hasPred && stripped.length <= 10);

    if (unclear) {
      return {
        correctedText: corrected,
        corrections: corr.corrections,
        needsClarification: true,
        clarificationText: call + ", 방금 말씀하신 부분이 조금 흐리게 들렸어요. 어떤 이야기인지 한 번만 더 천천히 들려주실 수 있을까요?",
        summaryReply: "",
        primaryTopic: ""
      };
    }

    var primary = entities[0] || "";
    var secondary = entities[1] || "";
    var pairText = primary ? ("\"" + primary + "\"" + (secondary ? (attachJosa(primary, "과/와").slice(primary.length) + " \"" + secondary + "\"") : "")) : "";
    var reply = primary
      ? ("🌿 " + attachJosa(call, "께서") + " 들려주신 " + pairText + "의 귀한 기억을 또렷하게 받아 적었습니다. " + call + " 고유의 입말은 그대로 살려 두었습니다!")
      : ("🌿 " + attachJosa(call, "께서") + " 들려주신 소중한 생애 이야기를 안전하게 받아 적었습니다. 고유의 입말과 사투리는 그대로 지켜 드립니다.");

    return {
      correctedText: corrected,
      corrections: corr.corrections,
      needsClarification: false,
      clarificationText: "",
      summaryReply: reply,
      primaryTopic: primary
    };
  }

  return {
    preprocessDictation: preprocessDictation,
    hasBatchim: hasBatchim,
    attachJosa: attachJosa,
    formatAuthorHonorific: formatAuthorHonorific,
    correctVoiceMisrecognition: correctVoiceMisrecognition,
    analyzeVoiceUtterance: analyzeVoiceUtterance,
    polishTextBlock: polishTextBlock,
    createParagraphBlocks: createParagraphBlocks,
    expandToAutobiography: expandToAutobiography,
    deepenParagraphsToTarget: deepenParagraphsToTarget,
    expandWithGeminiOrLocal: expandWithGeminiOrLocal,
    getSupplementaryQuestions: getSupplementaryQuestions,
    integrateSupplementAndExpand: integrateSupplementAndExpand,
    proofreadParagraphs: proofreadParagraphs,
    polishKeepingVoice: polishKeepingVoice,
    generateTitlesFromContent: generateTitlesFromContent,
    buildInlineDiffHtml: buildInlineDiffHtml,
    buildSuggestionHighlightHtml: buildSuggestionHighlightHtml,
    buildRedPenPrompt: buildRedPenPrompt,
    classifyTextToWeek: classifyTextToWeek,
    evaluateAndRouteCustomQuestion: evaluateAndRouteCustomQuestion,
    classifyFreeStoryToChapter: classifyFreeStoryToChapter,
    recheckParagraphRedPen: recheckParagraphRedPen,
    runThreeWordSurgery: runThreeWordSurgery,
    extractPreservedDialects: extractPreservedDialects,
    splitSentences: splitSentences,
    splitParagraphs: splitParagraphs
  };
})();
