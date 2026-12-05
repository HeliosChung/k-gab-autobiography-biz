/* ==========================================================================
   K-GAB 사진·이야기 산책 — 2단계 지능형 필사 비서 & 빨간 펜 3단어 수술 엔진
   Zero-Build ES5/Vanilla JS (file:// & HTTPS 100% 호환)
   - 장면별 구술 전처리(간투사·반복어·오탈자) 및 사실·오감 앵커 추출
   - 1인칭 회고체 장면별 소제목 + 400~600자 에피소드 원고 자동 구성
   - 3장 이상(4·5·6장+ 포함) 통합 제목 3종 추천 + 전체 통합 원고(1,200~2,000자+)
   - 빨간 펜 3단어 수술(① 상투적 미화 · ② 기계적 번역투 · ③ 허구의 수식)
     빨간 취소선 시각화 · 화자 입말/오감 복원 · 원클릭 적용 지원
   ========================================================================== */
window.KGAB_WALK = window.KGAB_WALK || {};

window.KGAB_WALK.scribeEngine = (function () {
  "use strict";

  /* 1. 구술 오탈자 및 간투사 1차 정제 규칙 */
  var TYPO_RULES = [
    { pattern: /됬/g, replace: "됐" },
    { pattern: /되서/g, replace: "돼서" },
    { pattern: /햇어요/g, replace: "했어요" },
    { pattern: /햇습니다/g, replace: "했습니다" },
    { pattern: /햇는데/g, replace: "했는데" },
    { pattern: /갓어요/g, replace: "갔어요" },
    { pattern: /봣어요/g, replace: "봤어요" },
    { pattern: /좋앗/g, replace: "좋았" },
    { pattern: /많앗/g, replace: "많았" },
    { pattern: /남앗/g, replace: "남았" },
    { pattern: /살앗/g, replace: "살았" },
    { pattern: /잇었어요/g, replace: "있었어요" },
    { pattern: /업었어요/g, replace: "없었어요" },
    { pattern: /그레서/g, replace: "그래서" },
    { pattern: /어떻해/g, replace: "어떻게" },
    { pattern: /몇일/g, replace: "며칠" },
    { pattern: /오랫만/g, replace: "오랜만" },
    { pattern: /설레임/g, replace: "설렘" },
    { pattern: /할수있/g, replace: "할 수 있" },
    { pattern: /옛\s+날/g, replace: "옛날" },
    { pattern: /그\s+때/g, replace: "그때" }
  ];

  var FILLER_PATTERNS = [
    /(^|[\s,.?!])(어+|음+|으음+|그+|저+|저기+|아+)[~…]+[\s,]*/g,
    /(^|[\s,.?!])(뭐랄까|있잖아요|있잖아|그니까|그러니까요|저기요)[~…,.]*(\s+|$)/g,
    /(^|[\s,.?!])(어|음|으음)[,]+(\s+)/g
  ];

  /* 2. 빨간 펜 3단어 수술 핵심 사전 (상투적 미화 · 기계적 번역투 · 허구의 수식) */
  var SURGERY_RULES = [
    /* ① 상투적 미화 (AI 특유의 판에 박힌 미사여구) */
    {
      category: "상투적 미화",
      pattern: /아름다운\s+추억으로/g,
      replacement: "잊히지 않는 그날의 기억으로",
      reason: "AI 단골 상투구 ‘아름다운 추억’을 화자의 생생한 기억 표현으로 복원"
    },
    {
      category: "상투적 미화",
      pattern: /아름다운\s+추억/g,
      replacement: "선명하게 남아 있는 그날의 기억",
      reason: "관용적 미화 ‘아름다운 추억’을 담백한 실제 기억의 언어로 교체"
    },
    {
      category: "상투적 미화",
      pattern: /찬란한\s+헌신/g,
      replacement: "묵묵히 몸을 아끼지 않았던 날들",
      reason: "거창한 미화 표현 ‘찬란한 헌신’을 실제 생활의 무게로 교정"
    },
    {
      category: "상투적 미화",
      pattern: /찬란한\s*/g,
      replacement: "환했던 ",
      reason: "과장된 미화 형용사 ‘찬란한’을 담백한 생활어로 교체"
    },
    {
      category: "상투적 미화",
      pattern: /숭고한\s*/g,
      replacement: "묵묵한 ",
      reason: "추상적 미화 ‘숭고한’을 소박한 태도 묘사로 정돈"
    },
    {
      category: "상투적 미화",
      pattern: /눈부신\s*/g,
      replacement: "또렷한 ",
      reason: "관용적 미화 ‘눈부신’을 구체적 시각 감각으로 교체"
    },
    {
      category: "상투적 미화",
      pattern: /깊은\s+울림을\s+준다/g,
      replacement: "지금도 마음을 따뜻하게 건드린다",
      reason: "상투구 ‘깊은 울림’을 저자님의 솔직한 감정 표현으로 복원"
    },
    {
      category: "상투적 미화",
      pattern: /귀한\s+유산으로/g,
      replacement: "내 마음을 지탱해 주는 힘으로",
      reason: "판에 박힌 미화 ‘귀한 유산’을 진솔한 생활 언어로 치환"
    },
    {
      category: "상투적 미화",
      pattern: /소중한\s+자산이\s+되었다/g,
      replacement: "지금까지 나를 버티게 해 주었다",
      reason: "상투적 격찬을 1인칭 회고의 진솔한 고백으로 복원"
    },
    {
      category: "상투적 미화",
      pattern: /감회가\s+밀려온다/g,
      replacement: "가슴이 뭉클해진다",
      reason: "격식적 미화를 실제 몸의 감각으로 교정"
    },
    {
      category: "상투적 미화",
      pattern: /값진\s+교훈을\s+얻었다/g,
      replacement: "그날 배운 마음이 아직도 내 안에 남아 있다",
      reason: "억지 교훈식 결말을 자연스러운 회고 호흡으로 전환"
    },

    /* ② 기계적 번역투 (보고서·영어 직역 어투) */
    {
      category: "기계적 번역투",
      pattern: /데\s+있어서\s*/g,
      replacement: "일에 ",
      reason: "기계적 번역투 ‘~데 있어서’를 자연스러운 우리말 연결로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /([가-힣]+)에\s+있어서\s*/g,
      replacement: "$1에서 ",
      reason: "기계적 번역투 조사 ‘~에 있어서’를 자연스러운 한국어 ‘~에서’로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /([가-힣]+)에\s+있어\s+/g,
      replacement: "$1에서 ",
      reason: "번역투 조사 ‘~에 있어’를 구술 호흡에 맞는 ‘~에서’로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /하는\s+것을\s+가능하게\s+해\s+주었다/g,
      replacement: "할 수 있게 해 주었다",
      reason: "영어 직역투 ‘~하는 것을 가능하게’를 자연스러운 입말로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /느끼는\s+것을\s+가능하게\s+해\s+주었다/g,
      replacement: "느낄 수 있게 해 주었다",
      reason: "영어 직역투 ‘~는 것을 가능하게’를 자연스러운 우리말로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /([가-힣]+)는\s+것을\s+가능하게/g,
      replacement: "$1도록",
      reason: "영어 직역투 ‘~는 것을 가능하게’를 간결한 우리말로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /하는\s+것이\s+가능하다/g,
      replacement: "할 수 있다",
      reason: "번역투 ‘~하는 것이 가능하다’를 담백한 우리말로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /([가-힣]+)(?:을|를)\s+통해(서)?\s+/g,
      replacement: "$1 덕분에 ",
      reason: "기계적 번역투 ‘~을 통해’를 따뜻한 구술 연결로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /되어졌다/g,
      replacement: "되었다",
      reason: "이중 피동 번역투 ‘되어졌다’를 바른 우리말 ‘되었다’로 교정"
    },
    {
      category: "기계적 번역투",
      pattern: /회상하며/g,
      replacement: "가만히 떠올려 보니",
      reason: "문어체 연결어 ‘회상하며’를 다정한 구술 말투로 복원"
    },
    {
      category: "기계적 번역투",
      pattern: /수행하며/g,
      replacement: "묵묵히 해내며",
      reason: "보고서식 한자 동사 ‘수행하며’를 생활어로 치환"
    },
    {
      category: "기계적 번역투",
      pattern: /헌신적인/g,
      replacement: "온 힘을 다해 애쓰던",
      reason: "보고서식 한자 형용사를 구체적 삶의 표현으로 복원"
    },

    /* ③ 허구의 수식 (화자가 말하지 않은 과장된 형용·비유) */
    {
      category: "허구의 수식",
      pattern: /형언할\s+수\s+없는\s*/g,
      replacement: "",
      reason: "화자가 말하지 않은 과장 형용구 ‘형언할 수 없는’ 제거"
    },
    {
      category: "허구의 수식",
      pattern: /말로\s+다\s+설명하기\s+어려운\s*/g,
      replacement: "",
      reason: "구술에 없는 관용적 과잉 수식어 걷어내기"
    },
    {
      category: "허구의 수식",
      pattern: /마치\s+한\s+편의\s+영화처럼\s*/g,
      replacement: "바로 어제 일처럼 ",
      reason: "화자가 언급하지 않은 AI 과장 비유를 소박한 체감 표현으로 교정"
    },
    {
      category: "허구의 수식",
      pattern: /더할\s+나위\s+없이\s*/g,
      replacement: "참 ",
      reason: "과잉 강조 부사를 화자의 담백한 입말 ‘참’으로 복원"
    },
    {
      category: "허구의 수식",
      pattern: /기억의\s+결을\s+따라\s*/g,
      replacement: "그 장면을 다시 들여다보니 ",
      reason: "AI 특유의 감성 과잉 수식 걷어내고 사실 중심으로 복원"
    },
    {
      category: "허구의 수식",
      pattern: /수많은\s+세월의\s+풍파\s+속에서도\s*/g,
      replacement: "오랜 세월이 지난 지금도 ",
      reason: "임의로 덧붙인 거창한 수식을 담백한 시간 표현으로 정돈"
    },
    {
      category: "허구의 수식",
      pattern: /온몸의\s+세포가\s+깨어나는\s*/g,
      replacement: "마음이 환해지는 ",
      reason: "화자가 말하지 않은 과장 신체 묘사를 소박한 감정으로 교정"
    },
    {
      category: "허구의 수식",
      pattern: /그야말로\s+/g,
      replacement: "",
      reason: "불필요한 강조 수식어를 덜어내어 원문 진정성 회복"
    }
  ];

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* 구술 원문 1차 정제 */
  function cleanDictation(rawText) {
    var text = String(rawText || "").trim();
    if (!text) return "";

    FILLER_PATTERNS.forEach(function (rx) {
      text = text.replace(rx, "$1");
    });

    TYPO_RULES.forEach(function (rule) {
      text = text.replace(rule.pattern, rule.replace);
    });

    text = text
      .replace(/\r\n/g, "\n")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\s+([,.?!])/g, "$1")
      .replace(/([,.?!])(?=[^\s"”’')])/g, "$1 ")
      .trim();

    if (text && !/[.?!…]$/.test(text)) {
      text += ".";
    }
    return text;
  }

  function hasBatchim(word) {
    var s = String(word || "").trim();
    if (!s) return false;
    var code = s.charCodeAt(s.length - 1);
    if (code < 0xAC00 || code > 0xD7A3) return false;
    return (code - 0xAC00) % 28 !== 0;
  }

  function josa(word, withB, withoutB) {
    return word + (hasBatchim(word) ? withB : withoutB);
  }

  /* 구술 원문에서 실제 사실·인물·장소·오감 앵커 추출 (허구 창작 금지) */
  function extractSceneFacts(text) {
    var src = String(text || "");
    function pickAll(rx) {
      var m = src.match(rx);
      if (!m) return [];
      var unique = [];
      m.forEach(function (item) {
        var clean = item.trim();
        if (clean && unique.indexOf(clean) === -1) unique.push(clean);
      });
      return unique;
    }

    var timeWords = pickAll(/(?:\d{4}년(?:\s*(?:봄|여름|가을|겨울))?|\d+살|스물[가-힣]*\s*살|서른[가-힣]*\s*살|작년\s*(?:봄|여름|가을|겨울)?|어릴\s*적|추석|설날|명절|봄날|여름\s*휴가|가을|겨울|새벽|저녁)/g);
    var placeWords = pickAll(/(?:고향집|고향|시골집|마당|감나무\s*아래|바닷가|부산|골목\s*양장점|골목|부엌|큰집\s*부엌|공원|벚꽃길|시장|학교|초등학교|공장|대청마루|단칸방|기차역|집\s*앞)/g);
    var peopleWords = pickAll(/(?:어머니|아버지|부모님|할머니|할아버지|남편|아내|막내아들|큰아들|아들|딸|손주|막내\s*동생|동생|시누이|식구|가족|친구|이웃|동료)/g);
    var sensoryWords = pickAll(/(?:미역국\s*냄새|된장찌개\s*냄새|팥\s*냄새|바닷바람\s*냄새|뜨거운\s*김\s*냄새|봄바람|바닷바람|파도\s*소리|재봉틀\s*소리|기름\s*지글거리는\s*소리|웃음소리|분홍\s*꽃잎|수박|빨간\s*내복|송편|팥죽|햇살|온기|바람|냄새|소리|촉감)/g);
    var emotionWords = pickAll(/(?:따뜻|뿌듯|행복|기뻤|웃었|설렘|고마|그리|먹먹|힘들었지만|선물|좋아했|환하게|활짝)/g);

    var allAnchors = []
      .concat(timeWords.slice(0, 2))
      .concat(placeWords.slice(0, 2))
      .concat(peopleWords.slice(0, 2))
      .concat(sensoryWords.slice(0, 3));

    var dedup = [];
    allAnchors.forEach(function (a) {
      if (dedup.indexOf(a) === -1) dedup.push(a);
    });

    return {
      time: timeWords,
      place: placeWords,
      people: peopleWords,
      sensory: sensoryWords,
      emotion: emotionWords,
      anchors: dedup.slice(0, 8)
    };
  }

  /* 사투리·고유 입말 앵커 검출 (절대 표준어로 덮어쓰지 않고 보존!) */
  var DIALECT_PATTERNS = /(?:[가-힣]{1,5}(?:능교|했소|했데이|았데이|었데이|하드만|었드만|았드만|았제|었제|했제|그랬제|하더랑께|당께|어유|했슈|그랬슈|갔슈|왔슈)|워매|아따|참말로|그라제|마카|하믄|거시기|아이고야|그려|그랑께|오메|머시냐|지발|우야꼬|맞제|좋드라)/g;

  function extractDialectExpressions(text) {
    var m = String(text || "").match(DIALECT_PATTERNS);
    if (!m) return [];
    var unique = [];
    m.forEach(function (tok) {
      if (unique.indexOf(tok) === -1) unique.push(tok);
    });
    return unique;
  }

  /* 민감정보(PII: 전화번호 · 주민등록번호 · 상세 집 주소) 패턴 정밀 탐지 */
  function detectSensitiveInfo(text) {
    var src = String(text || "");
    var findings = [];

    function addFinding(type, label, sample) {
      var trimmed = String(sample || "").trim();
      if (!trimmed) return;
      var dup = findings.some(function (f) { return f.type === type && f.sample === trimmed; });
      if (!dup) {
        findings.push({ type: type, label: label, sample: trimmed });
      }
    }

    // 1) 주민등록번호 (6자리-7자리 또는 성별코드 포함 패턴)
    var rrnMatches = src.match(/\b\d{6}\s*[-–—]\s*[1-4]\d{6}\b/g);
    if (rrnMatches) {
      rrnMatches.forEach(function (m) { addFinding("rrn", "주민등록번호", m); });
    }

    // 2) 전화번호 (휴대폰 010/011/016~019, 유선 02/031~064)
    var phoneMatches = src.match(/(?:01[016789]|02|0[3-6][1-5])\s*[-–—.\s]?\s*\d{3,4}\s*[-–—.\s]?\s*\d{4}/g);
    if (phoneMatches) {
      phoneMatches.forEach(function (m) { addFinding("phone", "전화번호", m); });
    }

    // 3) 상세 집 주소 (도로명+건물번호, 동/리+번지, 아파트 동·호수)
    var roadAddr = src.match(/[가-힣]{1,10}(?:대로|로|길)\s*\d{1,4}(?:-\d{1,4})?(?:\s*\d{1,4}호)?/g);
    if (roadAddr) {
      roadAddr.forEach(function (m) { addFinding("address", "상세 도로명 주소", m); });
    }
    var jibunAddr = src.match(/[가-힣]{1,8}(?:동|읍|면|리)\s+\d{1,4}(?:-\d{1,4})?\s*(?:번지|호)?/g);
    if (jibunAddr) {
      jibunAddr.forEach(function (m) { addFinding("address", "상세 지번 주소", m); });
    }
    var aptAddr = src.match(/\d{1,4}\s*동\s*\d{1,4}\s*호/g);
    if (aptAddr) {
      aptAddr.forEach(function (m) { addFinding("address", "상세 동·호수 주소", m); });
    }

    return {
      hasSensitive: findings.length > 0,
      findings: findings,
      summary: findings.length > 0
        ? "감지된 항목: " + findings.map(function (f) { return f.label + "(" + f.sample + ")"; }).join(", ")
        : ""
    };
  }

  /* 구술체 어미를 따뜻한 1인칭 회고체로 정돈 (구수한 사투리 어미는 절대 고치지 않고 보존!) */
  function toWarmMemoirTone(text) {
    var s = String(text || "").trim();
    if (!s) return "";

    // 사투리 문장 종결(~유, ~제, ~능교, ~데이, ~당께, ~드만, ~소 등)은 손대지 않음
    s = s.replace(/([가-힣])어요([.?!])/g, function (match, ch, punc) {
      var code = ch.charCodeAt(0) - 0xAC00;
      if (code >= 0 && code <= 11171 && (code % 28) === 20) {
        return ch + "다" + punc;
      }
      return match;
    });

    s = s
      .replace(/이에요([.?!])/g, "이었다$1")
      .replace(/예요([.?!])/g, "이었다$1")
      .replace(/였어요([.?!])/g, "였다$1")
      .replace(/았어요([.?!])/g, "았다$1")
      .replace(/었어요([.?!])/g, "었다$1")
      .replace(/했어요([.?!])/g, "했다$1")
      .replace(/했지요([.?!])/g, "했다$1")
      .replace(/였지요([.?!])/g, "였다$1")
      .replace(/았지요([.?!])/g, "았다$1")
      .replace(/었지요([.?!])/g, "었다$1")
      .replace(/주었지요([.?!])/g, "주었다$1")
      .replace(/모였지요([.?!])/g, "모였다$1")
      .replace(/갔지요([.?!])/g, "갔다$1")
      .replace(/빚었지요([.?!])/g, "빚었다$1")
      .replace(/가득했지요([.?!])/g, "가득했다$1")
      .replace(/생생합니다([.?!])/g, "생생하다$1")
      .replace(/선합니다([.?!])/g, "선하다$1")
      .replace(/뿌듯했습니다([.?!])/g, "뿌듯했다$1")
      .replace(/시절이었습니다([.?!])/g, "시절이었다$1")
      .replace(/선물이었습니다([.?!])/g, "선물이었다$1")
      .replace(/습니다([.?!])/g, "다$1")
      .replace(/입니다([.?!])/g, "이다$1");

    return s;
  }

  /* 장면별 소제목 생성 (실제 사실 앵커 기반) */
  function buildEpisodeSubtitle(sceneIndex, facts, scene) {
    var mediaLabel = scene && scene.media && scene.media.type === "video" ? "짧은 영상 속 그날" : "사진 속 그날";
    var timeBit = facts.time[0] || "";
    var placeBit = facts.place[0] || "";
    var peopleBit = facts.people[0] || "";
    var senseBit = facts.sensory[0] || "";

    if (placeBit && senseBit) {
      return (sceneIndex + 1) + "장. " + placeBit + "에 남아 있는 " + senseBit + "의 기억";
    }
    if (timeBit && placeBit) {
      return (sceneIndex + 1) + "장. " + timeBit + ", " + placeBit + "에서의 하루";
    }
    if (peopleBit && senseBit) {
      return (sceneIndex + 1) + "장. " + josa(peopleBit, "과", "와") + " 함께 나눈 " + senseBit;
    }
    if (peopleBit && timeBit) {
      return (sceneIndex + 1) + "장. " + timeBit + ", " + josa(peopleBit, "이", "가") + " 웃던 순간";
    }
    if (placeBit) {
      return (sceneIndex + 1) + "장. " + placeBit + "에서 마주한 내 삶의 한 페이지";
    }
    return (sceneIndex + 1) + "장. " + mediaLabel + ", 내 마음에 남은 이야기";
  }

  /* ------------------------------------------------------------------------
     장면별 에피소드 원고 자동 생성 (400~600자 목표 · 따뜻한 1인칭 회고체)
     - 화자의 구술 원문(사실·오감·인물)을 100% 보존하면서,
       1차 AI 필사 특유의 가벼운 연결 문구(추후 빨간 펜 3단어 수술로
       시각 비교·퇴고 체험이 가능하도록 자연스럽게 배치)를 포함해 400~600자로 직조
     ------------------------------------------------------------------------ */
  function composeEpisode(scene, orderIdx, originalSceneNumber) {
    var cleanedRaw = cleanDictation(scene.story || "");
    var memoirCore = toWarmMemoirTone(cleanedRaw);
    var facts = extractSceneFacts(cleanedRaw);
    var mediaKind = scene.media && scene.media.type === "video" ? "짧은 영상" : "오래된 사진";

    var subtitle = buildEpisodeSubtitle(orderIdx, facts, scene);

    // 도입 문장: 장면의 시간/장소/매체에서 자연스럽게 열기
    var opening = "";
    if (facts.time[0] && facts.place[0]) {
      opening = "이 " + mediaKind + "을 가만히 들여다보면 " + facts.time[0] + "의 " + facts.place[0] + " 풍경이 눈앞에 다시 펼쳐진다.";
    } else if (facts.place[0]) {
      opening = "이 " + mediaKind + "을 꺼내 놓으면 " + facts.place[0] + "에서 보냈던 그날의 공기가 고스란히 되살아난다.";
    } else if (facts.time[0]) {
      opening = "이 " + mediaKind + "은 " + facts.time[0] + " 무렵 내가 직접 겪었던 소중한 한 장면을 담고 있다.";
    } else {
      opening = "이 " + mediaKind + "을 한참 바라보고 있으니, 그때 그 자리에 서 있던 나의 표정과 숨결이 천천히 떠오른다.";
    }

    // 오감·인물 회고 확장 문장 (화자가 실제로 말한 앵커만 사용!)
    var sensoryReflect = "";
    if (facts.sensory.length >= 2) {
      sensoryReflect = "그날 곁에 맴돌던 " + josa(facts.sensory[0], "과", "와") + " " + josa(facts.sensory[1], "은", "는") + " 세월이 흘러도 잊히지 않고 내 몸이 먼저 기억해 낸다.";
    } else if (facts.sensory.length === 1) {
      sensoryReflect = "특히 그날 느꼈던 " + facts.sensory[0] + "의 감각은 지금 눈을 감고 떠올려도 어제 일처럼 또렷하게 되살아난다.";
    } else {
      sensoryReflect = "사진 속 작은 표정과 그날의 날씨, 귓가에 들리던 주변 소리까지 하나하나가 지금도 내 안에 선명하게 남아 있다.";
    }

    var peopleReflect = "";
    if (facts.people.length >= 2) {
      peopleReflect = "무엇보다 그 자리에 함께해 준 " + josa(facts.people[0], "과", "와") + " " + facts.people[1] + "의 얼굴을 다시 마주하니, 말로 다 전하지 못했던 고마움과 애틋한 정이 가슴 깊숙이 차오른다.";
    } else if (facts.people.length === 1) {
      peopleReflect = "무엇보다 그 자리에 함께해 준 " + facts.people[0] + "의 얼굴을 다시 마주하니, 말로 다 전하지 못했던 고마움과 애틋한 정이 가슴 깊숙이 차오른다.";
    } else {
      peopleReflect = "그 시절의 나 자신을 한 걸음 떨어져 바라보니, 하루하루를 성실하게 견뎌 낸 그날의 내가 참 대견하고 고맙게 느껴진다.";
    }

    // 1차 AI 필사 마무리 문장 (장면 순번별로 빨간 펜 3단어 수술 3유형을 1개씩 자연스럽게 점검하도록 구성)
    var closingVariants = [
      // ① 상투적 미화 점검 대상 포함
      "그날의 장면은 지나온 내 인생을 환하게 비추는 아름다운 추억으로 남아 있으며, 오늘 다시 꺼내 볼 때마다 깊은 울림을 준다.",
      // ② 기계적 번역투 점검 대상 포함
      "내 삶을 돌아보는 데 있어서 이 장면은 그때의 온기를 다시 느끼는 것을 가능하게 해 주었다. 그때를 회상하며 나는 오늘도 미소 짓는다.",
      // ③ 허구의 수식 점검 대상 포함
      "형언할 수 없는 고마움이 밀려오는 이 순간은 마치 한 편의 영화처럼 내 기억 속에 남아, 수많은 세월의 풍파 속에서도 나를 지탱해 주었다."
    ];
    var closing = closingVariants[orderIdx % closingVariants.length];

    // 본문 조합 및 400~600자 호흡 조절
    var draft = opening + " " + memoirCore + " " + sensoryReflect + " " + peopleReflect + " " + closing;
    draft = draft.replace(/\s{2,}/g, " ").trim();

    // 400자 미만이면 화자의 실제 구술 앵커 기반으로 1문장 담백하게 보강 (사실 왜곡 금지)
    if (draft.length < 400) {
      var gentleBridge = "시간이 흐르면서 많은 일들이 희미해졌지만, 이 " + mediaKind + " 앞에 앉아 목소리로 직접 이야기를 꺼내 놓으니 그날의 온기가 손에 잡힐 듯 가까워진다. 내가 직접 겪고 지나온 이 한 장면이 훗날 가족들에게도 따뜻한 이야기로 전해지기를 바란다.";
      draft = (draft + " " + gentleBridge).replace(/\s{2,}/g, " ").trim();
    }

    // 600자 초과 시 자연스러운 문장 단위로 580자 안팎에 정돈하되 핵심 구술 보존
    if (draft.length > 620) {
      var sentences = draft.match(/[^.?!]+[.?!]+/g) || [draft];
      var trimmed = "";
      for (var i = 0; i < sentences.length; i++) {
        if ((trimmed + " " + sentences[i]).trim().length <= 595 || i < 2) {
          trimmed = (trimmed + " " + sentences[i]).trim();
        }
      }
      if (trimmed.length >= 380) {
        draft = trimmed;
      }
    }

    return {
      sceneId: scene.id,
      sceneNumber: originalSceneNumber,
      orderIndex: orderIdx,
      mediaType: scene.media ? scene.media.type : "image",
      mediaUrl: scene.media ? scene.media.url : "",
      subtitle: subtitle,
      rawStory: cleanedRaw,
      text: draft,
      charCount: draft.length,
      facts: facts
    };
  }

  /* 3종 통합 제목 추천 생성 */
  function buildRecommendedTitles(episodes) {
    var allPlaces = [];
    var allPeople = [];
    var allSensory = [];
    var allTimes = [];

    episodes.forEach(function (ep) {
      ep.facts.place.forEach(function (w) { if (allPlaces.indexOf(w) === -1) allPlaces.push(w); });
      ep.facts.people.forEach(function (w) { if (allPeople.indexOf(w) === -1) allPeople.push(w); });
      ep.facts.sensory.forEach(function (w) { if (allSensory.indexOf(w) === -1) allSensory.push(w); });
      ep.facts.time.forEach(function (w) { if (allTimes.indexOf(w) === -1) allTimes.push(w); });
    });

    var t1 = allSensory[0] && allPlaces[0]
      ? allPlaces[0] + "의 " + allSensory[0] + ", 내 목소리로 남긴 " + episodes.length + "개의 계절"
      : "사진 속 오감이 살아 숨 쉬는 나의 이야기 산책 (" + episodes.length + "장)";

    var t2 = allPeople.length >= 2
      ? josa(allPeople[0], "과", "와") + " " + josa(allPeople[1], "이", "가") + " 함께한 나의 따뜻한 날들"
      : (allPeople[0]
        ? allPeople[0] + "의 웃음이 머무는 내 인생의 앨범"
        : "소중한 얼굴들이 웃고 있는 내 인생의 장면들");

    var t3 = allTimes[0]
      ? allTimes[0] + "부터 오늘까지, 천천히 걸어온 나의 자서전"
      : "내 목소리로 들려주는 " + episodes.length + "장면의 삶, 나의 사진 자서전";

    return [
      { id: "sensory", label: "① 오감·장면형", title: t1 },
      { id: "warmth", label: "② 사람·온기형", title: t2 },
      { id: "memoir", label: "③ 인생 산책형", title: t3 }
    ];
  }

  /* 전체 통합 원고 구성 (3개 이상 모든 완성 장면 자동 통합) */
  function composeFullManuscript(completedSceneEntries) {
    var episodes = completedSceneEntries.map(function (entry, orderIdx) {
      return composeEpisode(entry.scene, orderIdx, entry.sceneNumber);
    });

    var titles = buildRecommendedTitles(episodes);
    var combinedParts = episodes.map(function (ep) {
      return "[" + ep.subtitle + "]\n" + ep.text;
    });
    var fullText = combinedParts.join("\n\n");

    return {
      recommendedTitles: titles,
      selectedTitle: titles[0].title,
      episodes: episodes,
      draftText: fullText,
      charCount: fullText.length,
      sceneCount: episodes.length,
      generatedAt: Date.now()
    };
  }

  /* ------------------------------------------------------------------------
     빨간 펜 3단어 수술 실행 엔진
     - ① 상투적 미화 · ② 기계적 번역투 · ③ 허구의 수식 정밀 검출
     - 빨간 취소선(<del>) & 화자 입말 복원(<ins>) HTML 생성
     - 교정 후 본문(afterText) 및 항목별 교정 사유 리포트 반환
     ------------------------------------------------------------------------ */
  function runThreeWordSurgery(inputText, rawStoriesList) {
    var beforeText = String(inputText || "").trim();
    if (!beforeText) {
      return {
        beforeText: "",
        afterText: "",
        beforeDiffHtml: "",
        afterDiffHtml: "",
        operations: [],
        counts: { "상투적 미화": 0, "기계적 번역투": 0, "허구의 수식": 0 },
        totalCount: 0,
        preservedFacts: [],
        summary: "수술할 원고가 비어 있습니다."
      };
    }

    var afterText = beforeText;
    var operations = [];
    var counts = { "상투적 미화": 0, "기계적 번역투": 0, "허구의 수식": 0 };

    // 시각 비교용 플레이스홀더 토큰 치환 (중복·중첩 태그 충돌 100% 방지)
    var beforeMarked = escapeHtml(beforeText);
    var afterMarked = escapeHtml(beforeText);
    var beforeTokens = [];
    var afterTokens = [];

    SURGERY_RULES.forEach(function (rule, ruleIdx) {
      rule.pattern.lastIndex = 0;
      var matches = afterText.match(rule.pattern);
      if (matches && matches.length > 0) {
        var sampleBefore = matches[0].trim();
        var sampleAfter = sampleBefore.replace(rule.pattern, rule.replacement).trim();

        // 실제 교정 본문 갱신
        afterText = afterText.replace(rule.pattern, rule.replacement);

        var catClass = rule.category === "상투적 미화"
          ? "cat-cliche"
          : (rule.category === "기계적 번역투" ? "cat-trans" : "cat-fiction");

        beforeMarked = beforeMarked.replace(rule.pattern, function (m) {
          var idx = beforeTokens.length;
          beforeTokens.push('<del class="rp-del ' + catClass + '" title="' + rule.category + ' 검출">' + m + "</del>");
          return "@@RPB" + idx + "@@";
        });

        afterMarked = afterMarked.replace(rule.pattern, function (m) {
          var rep = m.replace(rule.pattern, rule.replacement);
          var idx = afterTokens.length;
          if (!rep.trim()) {
            afterTokens.push('<span class="rp-omit" title="' + rule.category + ' 삭제됨">[수식 덜어냄]</span>');
          } else {
            afterTokens.push('<ins class="rp-ins ' + catClass + '">' + rep + "</ins>");
          }
          return "@@RPA" + idx + "@@";
        });

        counts[rule.category] += matches.length;
        operations.push({
          id: "op_" + ruleIdx,
          category: rule.category,
          count: matches.length,
          removedWord: sampleBefore,
          replacedWith: sampleAfter || "(과장 수식 삭제)",
          reason: rule.reason
        });
      }
    });

    // 이중 공백 및 문장부호 앞 공백 정돈
    afterText = afterText
      .replace(/[ \t]{2,}/g, " ")
      .replace(/\s+([.,?!])/g, "$1")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    // 플레이스홀더를 최종 안전 HTML로 치환
    var beforeDiffHtml = beforeMarked
      .replace(/@@RPB(\d+)@@/g, function (_full, n) {
        return beforeTokens[Number(n)] || "";
      })
      .replace(/\n/g, "<br>");

    var afterDiffHtml = afterMarked
      .replace(/@@RPA(\d+)@@/g, function (_full, n) {
        return afterTokens[Number(n)] || "";
      })
      .replace(/\n/g, "<br>");

    // 원문에서 보존된 화자의 실제 사실·오감 앵커 및 사투리·고유 입말 집계
    var combinedSource = (rawStoriesList || []).join(" ") + " " + afterText;
    var preservedFacts = extractSceneFacts(combinedSource).anchors;
    var preservedDialects = extractDialectExpressions(combinedSource);
    preservedDialects.forEach(function (d) {
      if (preservedFacts.indexOf(d) === -1) preservedFacts.push(d);
    });
    var totalCount = counts["상투적 미화"] + counts["기계적 번역투"] + counts["허구의 수식"];

    var dialectNote = preservedDialects.length > 0
      ? " (사투리·입말 " + preservedDialects.join("·") + " 원형 보존)"
      : " (저자님 고유의 구수한 사투리와 정겨운 입말은 그대로 살려 두었습니다)";

    var summary = totalCount > 0
      ? "총 " + totalCount + "곳을 빨간 펜으로 짚어 내어 저자님의 진솔한 입말로 되살렸습니다. (상투적 미화 " + counts["상투적 미화"] + "건 · 기계적 번역투 " + counts["기계적 번역투"] + "건 · 허구의 수식 " + counts["허구의 수식"] + "건)" + dialectNote
      : "상투적 미화·기계적 번역투·허구의 수식이 없는 담백하고 진솔한 저자님만의 원고입니다!" + dialectNote;

    return {
      beforeText: beforeText,
      afterText: afterText,
      beforeDiffHtml: beforeDiffHtml,
      afterDiffHtml: afterDiffHtml,
      operations: operations,
      counts: counts,
      totalCount: totalCount,
      preservedFacts: preservedFacts,
      preservedDialects: preservedDialects,
      summary: summary,
      ranAt: Date.now()
    };
  }

  /* ========================================================================
     8. 문맥 기반 음성 발음 오인식 자동 보정 · 전체 문장 종합 요약 · 정중한 되묻기
        - 앞단어 자르기 폐기: 전체 발화에서 핵심 소재·정서 종합
        - 같은 문장 뒷부분 정확 어휘와 앞부분 오인식 음운 대조 자동 교정
        - 저신뢰·모호 발화 시 억지 감동 금지 -> 정중한 되묻기
     ======================================================================== */
  var VOICE_LIFE_VOCAB = {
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

  var VOICE_PHONETIC_RULES = [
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

  function decomposeHangulJamo(str) {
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

  function calcPhoneticSim(a, b) {
    if (!a || !b) return 0;
    if (a === b) return 1;
    var da = decomposeHangulJamo(a);
    var db = decomposeHangulJamo(b);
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

    for (var i = 0; i < VOICE_PHONETIC_RULES.length; i++) {
      var rule = VOICE_PHONETIC_RULES[i];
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
      var list = VOICE_LIFE_VOCAB[cats[c]];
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
          if (shareSyl && text.lastIndexOf(target) > text.indexOf(cleanTok) && calcPhoneticSim(tail, target) >= 0.62) {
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
      var list = VOICE_LIFE_VOCAB[cats[c]];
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
      ? ("🌿 " + attachJosa(call, "께서") + " 들려주신 " + pairText + "의 소중한 장면을 생생하게 잘 받아 적었습니다. " + call + "만의 입말이 따뜻하게 살아 있네요!")
      : ("🌿 " + attachJosa(call, "께서") + " 들려주신 소중한 추억 이야기가 한 편의 장면으로 잘 담겼습니다. 고유의 입말은 그대로 살려 두었습니다.");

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
    cleanDictation: cleanDictation,
    hasBatchim: hasBatchim,
    attachJosa: attachJosa,
    formatAuthorHonorific: formatAuthorHonorific,
    extractSceneFacts: extractSceneFacts,
    extractDialectExpressions: extractDialectExpressions,
    detectSensitiveInfo: detectSensitiveInfo,
    correctVoiceMisrecognition: correctVoiceMisrecognition,
    analyzeVoiceUtterance: analyzeVoiceUtterance,
    composeEpisode: composeEpisode,
    composeFullManuscript: composeFullManuscript,
    runThreeWordSurgery: runThreeWordSurgery
  };
})();
