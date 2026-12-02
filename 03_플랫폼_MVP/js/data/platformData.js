/* K-GAB Platform Authoritative Data — Standard Terminology (시리즈 01·02·03 / 강사 / 지능형 필사 비서 / 빨간 펜 3단어 수술) */
window.KGAB = window.KGAB || {};

window.KGAB.platformData = {
  hero: {
    badge: "K-GAB LIVING TEXTBOOK · 책과 웹이 하나로 작동하는 살아있는 교과서",
    quote: "“노인 한 사람의 삶은 거대한 도서관 하나와 같다”",
    titleLine1: "책과 웹이 하나로 작동하는",
    titleHighlight: "살아있는 AI 자서전 교과서",
    lead: "제임스 비렌(James E. Birren)의 지시적 자서전(GAB) 이론과 출판 3부작(시리즈 01·02·03), 스마트폰 음성 구술(STT)·AI ‘지능형 필사 비서’를 하나로 통합했습니다. 수강생은 말하듯 자신의 생애를 기록해 한 권의 자서전을 완성하고, 강사는 120분 표준 대본과 현장 요약 카드로 품격 있는 수업을 이끕니다.",
    primaryCta: {
      label: "✍️ 저자 집필실 (나의 한 권 쓰기) 시작하기",
      sub: "시리즈 01 연동 · #studio",
      route: "studio"
    },
    secondaryCta: {
      label: "⏱️ 강사 대시보드 열기",
      sub: "시리즈 02·03 연동 · #dashboard",
      route: "dashboard"
    },
    kpis: [
      { value: "시리즈 01·02·03", label: "수강생·강사 이론·10주 교안 3부작" },
      { value: "3:7 황금률", label: "설명 35분 · 실습 70분 · 120분 완결" },
      { value: "1,200~1,500자", label: "사실 왜곡 금지 · 빨간 펜 3단어 수술" },
      { value: "AI 비학습(ZDR)", label: "전수 점검 · 개인정보·생애사 보호" }
    ],
    syncNodes: [
      {
        num: "01",
        tag: "BOOK × STUDIO",
        title: "시리즈 01 ⇄ 저자 집필실(#studio)",
        desc: "10주 오감 질문·음성 구술·지능형 필사 비서 초고·빨간 펜 3단어 수술을 책과 웹에서 동시에 실습"
      },
      {
        num: "02",
        tag: "THEORY × ETHICS",
        title: "시리즈 02 ⇄ 강사 이론·윤리 기준",
        desc: "비렌 GAB 이론, 3불 원칙, AI 비학습 전수 점검 및 부록 A~E(수료 평가표) 현장 코칭 기준"
      },
      {
        num: "03",
        tag: "SCRIPT × DASHBOARD",
        title: "시리즈 03 ⇄ 강사 120분 대시보드(#dashboard)",
        desc: "1~10주차 120분 표준 시간표·실전 대본·현장 요약 카드 ①~④를 실시간 타임키퍼와 동기화"
      }
    ]
  },

  seriesBooks: [
    {
      id: "series-01",
      volClass: "vol1",
      seriesCode: "시리즈 01",
      roleBadge: "수강생·독학용 10주 교재",
      title: "『누구나 쉽게 쓰는 AI 자서전 수업』",
      subtitle: "말하듯 시작해 10주 만에 내 삶의 한 권을 완성하는 실전 교재",
      spec: "10주 생애 회고 본문 · 오감 질문 · AI 프롬프트 · 활동 서식 통합",
      webLinkLabel: "✍️ #studio 저자 집필실 연동",
      webRoute: "studio",
      connectionNote: "1단계 · 학습자 출발점",
      bullets: [
        "1~10주차 생애 주제별 오감 자극 질문과 백지 공포 해소 실습 가이드",
        "스마트폰 음성 구술(STT)과 ‘지능형 필사 비서’ 표준 프롬프트 수록",
        "‘빨간 펜 3단어 수술’ 퇴고 예시로 내 말투와 진정성(Mastery) 수호",
        "수업 교재는 물론 혼자 쓰는 독학용으로도 완결되는 자기주도 구성"
      ]
    },
    {
      id: "series-02",
      volClass: "vol2",
      seriesCode: "시리즈 02",
      roleBadge: "강사용 이론·부록",
      title: "『누구나 쉽게 쓰는 AI 자서전 수업 — 강사용』",
      subtitle: "GAB 이론, 현장 코칭 기술, 강사 윤리강령과 부록 A~E 집대성",
      spec: "앞부분(윤리강령) · 제1~6장(이론+현장 기술) · 부록 A~E(수료 평가표)",
      webLinkLabel: "📋 강사 윤리·수료 평가표 기준",
      webRoute: "dashboard",
      connectionNote: "2단계 · 이론·윤리 허브",
      bullets: [
        "제임스 비렌 GAB 이론, 3:7 황금률, 심리적 안전감(3불 원칙) 체계화",
        "2인 1조 시간차 핑퐁 구술·1분 원석 낭독·당일 소재 보태기 코칭론",
        "AI 학습 데이터 비학습 설정 전수 점검 및 사실 왜곡 금지 윤리 프로토콜",
        "부록 A~E 수록: 참여자 동의서, 공개 범위 확인표, 부록 E-3 수료 평가표"
      ]
    },
    {
      id: "series-03",
      volClass: "vol3",
      seriesCode: "시리즈 03",
      roleBadge: "강사용 10주 교안",
      title: "『누구나 쉽게 쓰는 AI 자서전 수업 — 강사용 10주 교안』",
      subtitle: "교실에서 바로 펼쳐 진행하는 120분 표준 대본과 현장 요약 카드 ①~④",
      spec: "현장 요약 카드 ①~④ · 1~10주차 120분 대본·시간표 · 함께 쓰는 책",
      webLinkLabel: "⏱️ #dashboard 강사 대시보드 연동",
      webRoute: "dashboard",
      connectionNote: "3단계 · 120분 현장 실행",
      bullets: [
        "현장 요약 카드 ①~④: 120분 흐름, 3불 원칙, 지뢰밭 대응, 빨간 펜 코칭",
        "1~10주차 분 단위 120분 표준 시간표(전환·탄력 구간 포함)와 실전 대본",
        "감정 격발·인지 저하·비교 발언 등 주차별 지뢰밭 현장 대응 스크립트",
        "강사 대시보드(#dashboard) 120분 타이머·체크리스트와 1:1 매칭 설계"
      ]
    }
  ],

  methodology: [
    {
      stepNum: "01",
      stepLabel: "STEP 01 · 마음 온도 점검",
      icon: "🧭",
      accentClass: "method-step-1",
      title: "3분 에너지 좌표 진단",
      summary: "글을 쓰기 전, 오늘 나의 정서적·신체적 에너지 좌표를 3분간 살피며 안전하게 꺼낼 기억의 깊이를 스스로 결정합니다.",
      highlights: [
        "수업 시작 3분 내 현재 기분·체력·회고 준비도 자가 점검",
        "감정 과부하를 막고 오늘 감당 가능한 ‘안전한 기억’ 범위 설정",
        "교실 내 3불 원칙(불비판·불충고·불누설)과 연계해 심리적 안전감 확보"
      ],
      outcomeTag: "심리적 안전감 & 백지 공포 해소"
    },
    {
      stepNum: "02",
      stepLabel: "STEP 02 · 음성 구술 & 구조화",
      icon: "🎙️",
      accentClass: "method-step-2",
      title: "지능형 필사 비서의 질문 기반 초고 도출",
      summary: "오감 자극 질문에 스마트폰 음성(STT)으로 편안히 이야기하면, 대필 작가가 아닌 ‘지능형 필사 비서’가 화자의 사실만 정중히 받아 적어 초고를 정돈합니다.",
      highlights: [
        "주차별 오감 질문 5종 + 예비 질문 풀 기반 자연스러운 구술 유도",
        "사실 왜곡 금지 원칙: 말하지 않은 사건·인물·감정 임의 창작 차단",
        "AI 비학습(ZDR) 전수 점검 아래 공백 포함 1,200~1,500자 수필 초고 정리"
      ],
      outcomeTag: "디지털 장벽 해소 & 사실 보존"
    },
    {
      stepNum: "03",
      stepLabel: "STEP 03 · 저자 주체성 회복",
      icon: "🖍️",
      accentClass: "method-step-3",
      title: "빨간 펜 3단어 수술",
      summary: "AI 초고에 스며든 3가지 오염 표현을 저자 스스로 빨간 펜으로 걷어내고, 내 호흡과 살아 있는 생활어로 되돌려 진짜 내 문장을 완성합니다.",
      pillars: [
        { name: "상투적 미화", desc: "과장된 교훈·억지 감동·판에 박힌 미사여구 제거" },
        { name: "기계적 번역투", desc: "어색한 피동·명사형 나열·딱딱한 보고서 어투 교정" },
        { name: "허구의 수식", desc: "화자가 말하지 않은 과잉 형용사·임의 덧붙임 삭제" }
      ],
      highlights: [
        "문단별 원문·수정안 나란히 비교 및 저자 직접 인라인 편집",
        "‘1분 원석(Raw Stone) 낭독’과 ‘당일 소재 보태기’로 서사 완성",
        "AI 대필 논란을 원천 차단하고 저자 소유권(Mastery) 100% 확립"
      ],
      outcomeTag: "원문 진정성 & 저자 소유권 확립"
    }
  ],

  curriculumBlocks: [
    { id: "block-1", label: "블록 1 · 기반 다지기", weeks: "1~3주차", colorClass: "blk-1" },
    { id: "block-2", label: "블록 2 · 자아의 심화", weeks: "4~6주차", colorClass: "blk-2" },
    { id: "block-3", label: "블록 3 · 치유와 통합", weeks: "7~8주차", colorClass: "blk-3" },
    { id: "block-4", label: "블록 4 · 미래와 완성", weeks: "9~10주차", colorClass: "blk-4" }
  ],

  /* 시리즈 01 『누구나 쉽게 쓰는 AI 자서전 수업』 주차별 교재 페이지·활동 서식 1:1 동기화 매핑 */
  series01PageMap: {
    1: { chapter: "제1주", pages: "pp. 24~43", worksheet: "활동지 1-1 ~ 1-4", focus: "이름의 초상 · 프롤로그" },
    2: { chapter: "제2주", pages: "pp. 44~63", worksheet: "활동지 2-1 ~ 2-4", focus: "가계도와 옛집 · 사모곡" },
    3: { chapter: "제3주", pages: "pp. 64~83", worksheet: "활동지 3-1 ~ 3-4", focus: "첫 월급봉투 · 영웅 서사" },
    4: { chapter: "제4주", pages: "pp. 84~103", worksheet: "활동지 4-1 ~ 4-4", focus: "비공식 경력 · 품격 있는 직업사" },
    5: { chapter: "제5주", pages: "pp. 104~123", worksheet: "활동지 5-1 ~ 5-4", focus: "신체 지도 · 몸에 바치는 헌사" },
    6: { chapter: "제6주", pages: "pp. 124~143", worksheet: "활동지 6-1 ~ 6-4", focus: "독립 자아 선언문" },
    7: { chapter: "제7주", pages: "pp. 144~163", worksheet: "활동지 7-1 ~ 7-4", focus: "상실과 회복 · 삶의 화해록" },
    8: { chapter: "제8주", pages: "pp. 164~183", worksheet: "활동지 8-1 ~ 8-4", focus: "원칙과 섭리 · 마음의 북극성" },
    9: { chapter: "제9주", pages: "pp. 184~203", worksheet: "활동지 9-1 ~ 9-4", focus: "향후 10년 · 레거시 편지" },
    10: { chapter: "제10주", pages: "pp. 204~226", worksheet: "활동지 10-1 ~ 10-4", focus: "서사의 완성 · 에필로그 & POD" }
  },

  /* 3분 에너지 좌표 진단 — 5×5(25조합) 입체 생애 에너지 매트릭스 */
  energyAxes: {
    emotion: [
      { value: 1, short: "꽁꽁 언 새벽", desc: "마음이 시리고 무거움" },
      { value: 2, short: "흐린 늦가을", desc: "먹먹하고 조용한 여운" },
      { value: 3, short: "잔잔한 봄호수", desc: "차분하고 고요한 평온" },
      { value: 4, short: "따스한 햇살", desc: "포근하고 온화한 미소" },
      { value: 5, short: "벅찬 한낮", desc: "설레고 가슴 벅찬 활기" }
    ],
    energy: [
      { value: 1, short: "방전 직전", desc: "숨 돌릴 쉼이 필요함" },
      { value: 2, short: "느린 걸음", desc: "천천히 가볍게 걷는 힘" },
      { value: 3, short: "고른 숨결", desc: "안정적으로 이어갈 기력" },
      { value: 4, short: "활기찬 발걸음", desc: "든든하게 풀어낼 여력" },
      { value: 5, short: "솟구치는 힘", desc: "풍성하게 써 내려갈 활력" }
    ]
  },

  energyMatrix25: {
    /* Emotion 1: 꽁꽁 언 새벽 */
    "1-1": {
      coordName: "새벽 안개 속 온돌 쉼터",
      badgeClass: "badge-red",
      empathyDiag: "마음도 시리고 몸의 기력도 바닥에 가까운 날입니다. 오늘은 아픈 기억을 꺼내려 애쓰지 말고, 따뜻한 방바닥에 잠시 앉아 숨을 고르듯 가장 안전한 한 줄만 남겨도 충분합니다.",
      rxPrescription: "2~3문장 초단편 구술 (2분 호흡) · 깊은 회고 보류, 안전한 일상 감각만 기록",
      recommendedWeeks: [1, 5],
      warmupQuestion: "오늘 아침 가장 따뜻하게 닿았던 온기(이불, 찻잔, 손끝의 느낌) 한 가지는 무엇이었나요?"
    },
    "1-2": {
      coordName: "겨울 창가의 작은 등불",
      badgeClass: "badge-red",
      empathyDiag: "차가운 마음을 안고 느린 걸음으로 자리에 앉아 주셨습니다. 억지로 밝게 쓰려 하지 않아도 됩니다. 있는 그대로의 조용한 숨결이 가장 정직한 문장이 됩니다.",
      rxPrescription: "4~5문장 짧은 구술 (3분 호흡) · 질문 1개만 체크해 천천히 말하기",
      recommendedWeeks: [1, 5, 2],
      warmupQuestion: "추운 날 나를 가장 포근하게 감싸 주었던 옛집의 소리나 냄새는 무엇이었나요?"
    },
    "1-3": {
      coordName: "서리 내린 들판의 고른 숨",
      badgeClass: "badge-gold",
      empathyDiag: "마음 한편은 시리지만 숨결은 안정되어 있습니다. 슬픔을 덮으려 애쓰기보다, 그 추운 시절을 끝내 통과해 낸 나 자신의 단단함을 조용히 어루만져 줄 수 있는 상태입니다.",
      rxPrescription: "600~900자 담백한 회고 · 3불 원칙 안전망 안에서 사실 중심 기록",
      recommendedWeeks: [5, 7, 1],
      warmupQuestion: "내 몸에서 가장 오래 수고하며 추운 날을 버텨 준 부위에게 한마디 건넨다면 무엇인가요?"
    },
    "1-4": {
      coordName: "얼음장 밑을 흐르는 봄물",
      badgeClass: "badge-gold",
      empathyDiag: "마음은 무겁지만 내면의 기력이 든든하게 받쳐 주고 있습니다. 오래 묵혀 두었던 감정의 매듭을 객관적인 거리에서 차분히 바라보고 정리할 힘이 준비되어 있습니다.",
      rxPrescription: "900~1,200자 치유 회고 · 질문 2개 선택 + 지능형 필사 비서 정돈",
      recommendedWeeks: [7, 8, 5],
      warmupQuestion: "가장 막막했던 겨울밤, 나를 다시 숨 쉬게 해 주었던 작은 온기나 손길은 무엇이었나요?"
    },
    "1-5": {
      coordName: "겨울밤을 뚫는 붉은 화로",
      badgeClass: "badge-gold",
      empathyDiag: "시린 기억을 마주하고도 흔들리지 않을 강한 에너지가 살아 있습니다. 아픔을 단순한 상처가 아니라 삶을 지켜 낸 지혜의 서사로 당당히 세워 볼 수 있는 날입니다.",
      rxPrescription: "1,200~1,500자 본격 회고 · 빨간 펜 3단어 수술로 억지 미화 걷어내기",
      recommendedWeeks: [7, 8, 3],
      warmupQuestion: "모진 고비를 지나오며 내가 끝내 포기하지 않고 지켜 낸 단 하나의 양심은 무엇이었나요?"
    },

    /* Emotion 2: 흐린 늦가을 */
    "2-1": {
      coordName: "늦가을 낙엽 위의 휴식",
      badgeClass: "badge-red",
      empathyDiag: "마음이 잔잔히 가라앉고 기력도 많이 소진된 상태입니다. 오늘은 글쓰기 숙제를 해내는 날이 아니라, 옛 사진 한 장을 바라보듯 가볍게 기억 한 조각만 꺼내 놓아 보세요.",
      rxPrescription: "3~4문장 가벼운 메모 (2~3분) · 오감 키워드 3개만 구술",
      recommendedWeeks: [1, 2, 5],
      warmupQuestion: "눈을 감았을 때 가장 먼저 떠오르는 어린 시절 부엌이나 마당의 냄새는 무엇인가요?"
    },
    "2-2": {
      coordName: "안개 낀 골목의 산책자",
      badgeClass: "badge-navy",
      empathyDiag: "조금은 먹먹하지만 느긋한 속도로 지난 세월을 걸어 볼 수 있는 컨디션입니다. 서두르지 말고 오래된 목소리나 풍경 하나를 불러내어 다정하게 말을 걸어 보세요.",
      rxPrescription: "500~800자 잔잔한 회고 · 질문 1~2개 선택, 말투 살려 다듬기 권장",
      recommendedWeeks: [2, 1, 5],
      warmupQuestion: "어린 시절 내 이름을 가장 정겹게 불러 주던 목소리는 어떤 울림이었나요?"
    },
    "2-3": {
      coordName: "가을 들녘의 고요한 사색",
      badgeClass: "badge-navy",
      empathyDiag: "차분한 정서와 고른 호흡이 잘 어우러져 있습니다. 그리움과 미안함, 고마움이 섞인 가족의 기억이나 인생의 변곡점을 과장 없이 깊이 있게 기록하기 좋은 시간입니다.",
      rxPrescription: "900~1,200자 표준 회고 · 질문 2개 구술 후 1,200자 확장 연결",
      recommendedWeeks: [2, 7, 8],
      warmupQuestion: "부모님의 손등이나 뒷모습 중 지금까지도 눈에 선한 딱 한 장면은 무엇인가요?"
    },
    "2-4": {
      coordName: "구름 사이로 비치는 가을빛",
      badgeClass: "badge-gold",
      empathyDiag: "깊은 사색의 정서에 활기찬 기력이 더해졌습니다. 지나온 시련과 화해하고, 그 세월이 지금의 나를 어떻게 단단하게 빚어냈는지 통찰력 있는 문장으로 엮기 좋습니다.",
      rxPrescription: "1,200~1,500자 기승전결 완성 · 1분 원석 낭독 문장 직접 선정",
      recommendedWeeks: [7, 8, 2],
      warmupQuestion: "깨어지고 금 갔던 아픔이 세월을 지나며 어떤 지혜로 바뀌었는지 떠올려 볼까요?"
    },
    "2-5": {
      coordName: "늦가을 능선의 단단한 등대",
      badgeClass: "badge-gold",
      empathyDiag: "깊은 울림과 풍부한 에너지가 만나는 귀한 순간입니다. 삶의 원칙과 좌우명, 후손에게 남길 묵직한 인생 철학을 한 편의 단단한 수필로 완결해 보세요.",
      rxPrescription: "1,300~1,500자 심화 완성 · 빨간 펜 3단어 수술로 묵직한 육성 확립",
      recommendedWeeks: [8, 7, 10],
      warmupQuestion: "손해를 보더라도 끝까지 지켰기에 밤에 두 발 뻗고 잘 수 있었던 선택은 무엇이었나요?"
    },

    /* Emotion 3: 잔잔한 봄호수 */
    "3-1": {
      coordName: "호숫가 벤치의 짧은 숨고르기",
      badgeClass: "badge-navy",
      empathyDiag: "마음은 평온하지만 몸이 다소 지쳐 있습니다. 무리하게 길게 쓰기보다, 평온한 시선으로 내 이름이나 소박한 취향 한 가지를 짧고 맑게 스케치해 보세요.",
      rxPrescription: "4~5문장 소품 기록 (3분) · 질문 1개 + 1차 자동 정제만 가볍게",
      recommendedWeeks: [1, 6, 5],
      warmupQuestion: "지금 당장 누구 눈치도 보지 않고 마시고 싶은 차 한 잔과 듣고 싶은 노래는 무엇인가요?"
    },
    "3-2": {
      coordName: "봄호수 위 느린 물결",
      badgeClass: "badge-navy",
      empathyDiag: "편안한 평정심 속에서 느긋하게 기억을 길어 올릴 수 있는 날입니다. 오래 손에 익었던 살림 도구나 일터의 습관을 차분히 떠올리며 내 삶의 장인정신을 기록해 보세요.",
      rxPrescription: "700~1,000자 차분한 서사 · 질문 2개 체크 후 지능형 필사 비서 정돈",
      recommendedWeeks: [1, 4, 2],
      warmupQuestion: "평생 가장 오래 손에 쥐고 다뤘던 나만의 도구(주걱, 도마, 공구 등)의 촉감은 어땠나요?"
    },
    "3-3": {
      coordName: "잔잔한 수면의 균형 나침반",
      badgeClass: "badge-emerald",
      empathyDiag: "정서와 기력이 가장 이상적인 균형을 이루고 있습니다. 어떤 주차를 펼쳐도 과장이나 흔들림 없이 담백하고 품격 있는 K-GAB 표준 자서전을 써 내려갈 수 있는 황금 컨디션입니다.",
      rxPrescription: "1,200~1,500자 표준 완결 · 질문 2~3개 + 빨간 펜 3단어 수술 전 과정",
      recommendedWeeks: [4, 2, 8],
      warmupQuestion: "공식 명함이나 직함이 없었더라도, 평생 정성껏 지켜 낸 나만의 역할은 무엇이었나요?"
    },
    "3-4": {
      coordName: "맑은 물결을 가르는 노 젓기",
      badgeClass: "badge-emerald",
      empathyDiag: "안정된 마음 위에 든든한 기력이 실려 있습니다. 젊은 시절 치열하게 일구어 낸 밥벌이와 성취, 혹은 나만의 독립된 취향을 생생한 감각 묘사로 풍성하게 채워 보세요.",
      rxPrescription: "1,200~1,500자 감각 확장 · 맞춤 소제목 3종 비교 및 원석 낭독 준비",
      recommendedWeeks: [3, 4, 6],
      warmupQuestion: "생애 처음 손에 쥐었던 월급봉투의 촉감이나 그 돈으로 산 첫 물건의 냄새를 기억하시나요?"
    },
    "3-5": {
      coordName: "봄호수를 품은 푸른 대지",
      badgeClass: "badge-emerald",
      empathyDiag: "흔들림 없는 평온함과 넘치는 활력이 동시에 빛나는 날입니다. 지나온 생애 전체를 조망하며 향후 10년의 청사진과 전체 목차·에필로그까지 시원하게 그려 볼 수 있습니다.",
      rxPrescription: "1,300~1,500자 풀 확장 · 떠오른 다른 이야기 자동 챕터 분류 병행",
      recommendedWeeks: [9, 10, 4],
      warmupQuestion: "앞으로의 10년 동안 매일 아침 눈을 떴을 때 나를 설레게 할 ‘일·놀이·사랑’은 무엇인가요?"
    },

    /* Emotion 4: 따스한 햇살 */
    "4-1": {
      coordName: "양지바른 마루의 낮잠 햇살",
      badgeClass: "badge-emerald",
      empathyDiag: "몸은 다소 나른하지만 마음에는 포근한 햇살이 가득합니다. 기운을 쏟지 않아도 절로 미소가 번지는 어린 시절 별명이나 따뜻한 밥상 기억을 가볍게 구술해 보세요.",
      rxPrescription: "4~6문장 포근한 스케치 (3분) · 질문 1개 선택 후 말투 살려 다듬기",
      recommendedWeeks: [1, 2, 6],
      warmupQuestion: "내 이름 석 자나 어릴 적 불렸던 별명 중 가장 정겹게 들리던 소리는 무엇이었나요?"
    },
    "4-2": {
      coordName: "봄볕 아래 천천히 걷는 길",
      badgeClass: "badge-emerald",
      empathyDiag: "온화한 미소와 여유로운 걸음이 어우러진 날입니다. 평생 나를 업고 걸어와 준 내 육신에게 고마움을 전하거나, 다정했던 이웃·가족과의 기억을 천천히 풀어내 보세요.",
      rxPrescription: "800~1,100자 따뜻한 회고 · 질문 2개 선택 + 1차 자동 정제",
      recommendedWeeks: [5, 2, 1],
      warmupQuestion: "평생 나를 태우고 여기까지 달려와 준 내 몸에게 오늘 꼭 건네고 싶은 위로는 무엇인가요?"
    },
    "4-3": {
      coordName: "따스한 햇살의 이야기 방앗간",
      badgeClass: "badge-emerald",
      empathyDiag: "마음의 온기가 넉넉하고 호흡도 고릅니다. 오감 질문 하나만 건드려도 옛 풍경과 웃음소리가 술술 풀려 나올 최상의 구술 상태입니다. 편하게 말로 이야기를 꺼내 보세요.",
      rxPrescription: "1,200~1,500자 표준 완결 · 질문 2~3개 구술 + 3단어 수술로 생동감 보존",
      recommendedWeeks: [2, 4, 6],
      warmupQuestion: "내 젊은 날 흑백사진 속에서 가장 환하게 웃고 있던 순간은 언제, 어디였나요?"
    },
    "4-4": {
      coordName: "햇살 가득한 생애의 서재",
      badgeClass: "badge-emerald",
      empathyDiag: "따뜻한 정서와 활기찬 발걸음이 완벽하게 맞물렸습니다! 치열하게 일궈 낸 땀과 결실, 내 이름으로 다시 서는 설렘을 생생한 장면과 대화체로 풍성하게 담아 보세요.",
      rxPrescription: "1,200~1,500자 기승전결 완성 · 보충 질문 1회 추가해 감각 디테일 극대화",
      recommendedWeeks: [3, 6, 9],
      warmupQuestion: "내가 했던 일이나 솜씨 덕분에 누군가 고맙다고 웃어 주었던 가장 보람찬 순간은 언제였나요?"
    },
    "4-5": {
      coordName: "황금 들녘의 풍성한 수확",
      badgeClass: "badge-gold",
      empathyDiag: "따스함과 활력이 넘쳐흐르는 날입니다. 오늘 떠오르는 이야기는 한 챕터에 머물지 않고 여러 주차로 뻗어 나갈 만큼 풍성합니다. 우측 ‘떠오른 이야기 즉시 기록’도 함께 활용해 보세요!",
      rxPrescription: "1,300~1,500자 완결 + 추가 기억 챕터 자동 분류 · POD 미리보기 점검",
      recommendedWeeks: [9, 3, 10],
      warmupQuestion: "사랑하는 자녀나 손주, 소중한 벗에게 돈 대신 꼭 물려주고 싶은 축복의 말은 무엇인가요?"
    },

    /* Emotion 5: 벅찬 한낮 */
    "5-1": {
      coordName: "한낮 햇살 아래 잠시 멈춤",
      badgeClass: "badge-gold",
      empathyDiag: "가슴은 벅차고 설레는데 몸의 기력이 살짝 따라오지 않는 순간입니다. 설렘을 놓치지 않도록 핵심 키워드와 인상적인 한 장면만 스마트폰 마이크로 톡톡 녹음해 저장해 두세요.",
      rxPrescription: "3~5문장 설렘 캡처 (2~3분) · 마이크로 핵심 장면만 즉시 녹음",
      recommendedWeeks: [6, 9, 1],
      warmupQuestion: "가슴을 콩닥이게 했던 내 청춘의 애창곡이나 설레던 여행길 한 장면은 어디인가요?"
    },
    "5-2": {
      coordName: "설렘을 품은 느긋한 붓끝",
      badgeClass: "badge-emerald",
      empathyDiag: "기쁜 마음은 가득하되 속도는 차분하게 조절할 수 있는 좋은 균형입니다. 누구의 부모가 아닌 ‘나’로서의 설렘과 소박한 버킷리스트를 미소 지으며 적어 내려가 보세요.",
      rxPrescription: "900~1,200자 밝은 회고 · 질문 2개 선택 + 지능형 필사 비서 정돈",
      recommendedWeeks: [6, 9, 4],
      warmupQuestion: "가족을 위해 잠시 서랍에 접어 두었던 나만의 취미·배움 중 지금 다시 꺼내고 싶은 것은 무엇인가요?"
    },
    "5-3": {
      coordName: "정오의 맑은 종소리",
      badgeClass: "badge-emerald",
      empathyDiag: "벅찬 감동이 고른 호흡과 만나 맑고 힘 있는 문장을 낳는 날입니다. 내 평범한 생애가 한 권의 도서관이 되어 가는 자긍심을 담아 당당한 목소리로 기록해 보세요.",
      rxPrescription: "1,200~1,500자 표준 완결 · 빨간 펜 3단어 수술로 과장 없는 자부심 표현",
      recommendedWeeks: [3, 6, 10],
      warmupQuestion: "평생 흘린 땀으로 일구어 낸 크고 작은 결실 중 내 스스로 가장 대견한 순간은 언제인가요?"
    },
    "5-4": {
      coordName: "찬란한 정오의 저자 행진",
      badgeClass: "badge-emerald",
      empathyDiag: "벅찬 기쁨과 활기찬 에너지가 함께 타오릅니다! 영웅 서사(3주차), 독립 자아(6주차), 미래 청사진(9주차)처럼 역동적인 이야기를 막힘없이 써 내려갈 최고의 컨디션입니다.",
      rxPrescription: "1,200~1,500자 풀 확장 · 맞춤 소제목 3종 선택 및 1분 원석 낭독 리허설",
      recommendedWeeks: [3, 9, 10],
      warmupQuestion: "내일 아침 새로 시작하는 마음으로 인생 버킷리스트에 꼭 적고 싶은 소망 세 가지는 무엇인가요?"
    },
    "5-5": {
      coordName: "솟구치는 생애 축제의 절정",
      badgeClass: "badge-gold",
      empathyDiag: "정서와 기력 모두 최고조에 오른 축제의 날입니다! 오늘의 생생한 활력으로 한 편의 대표작을 완결하고, 출판기념회 무대에서 낭독할 내 생애 최고의 원석 문장까지 빚어 보세요.",
      rxPrescription: "1,300~1,500자 대표작 완결 · 빨간 펜 3단어 수술 + POD 조판 미리보기 실행",
      recommendedWeeks: [10, 9, 3],
      warmupQuestion: "내 이름이 박힌 자서전 표지를 두 손으로 만졌을 때 가장 먼저 안겨 주고 싶은 사람은 누구인가요?"
    }
  },

  /* 하위 호환용 4사분면 요약 (5×5 매트릭스 보조) */
  energyQuadrants: {
    vitalWarm: {
      id: "vitalWarm",
      label: "활력 · 보람 존 (높은 기력 × 따뜻한 정서)",
      badgeClass: "badge-emerald",
      comment: "오늘 마음의 온도와 회고 기력이 모두 든든합니다! 치열하게 일구어 낸 성취와 설레는 청춘, 앞으로의 10년 이야기를 시원하게 펼쳐 보기에 가장 좋은 날입니다.",
      writingTip: "오감(소리·냄새·촉감)이 살아 있는 장면 하나를 골라 2~3분간 편하게 말로 풀어 보세요.",
      recommendedWeeks: [3, 4, 6, 9]
    },
    calmWarm: {
      id: "calmWarm",
      label: "잔잔한 회상 존 (편안한 기력 × 따뜻한 정서)",
      badgeClass: "badge-navy",
      comment: "차분하고 온화한 마음 상태입니다. 힘을 주지 않아도 자연스럽게 떠오르는 어린 시절의 이름, 옛집의 냄새, 평생 수고한 내 몸 이야기를 다정하게 적기 좋습니다.",
      writingTip: "질문 10개 중 가장 마음이 끌리는 1~2개만 골라 천천히 시작해 보세요.",
      recommendedWeeks: [1, 2, 5]
    },
    deepReflect: {
      id: "deepReflect",
      label: "깊은 성찰 · 통합 존 (충분한 기력 × 뭉클·성찰 정서)",
      badgeClass: "badge-gold",
      comment: "지나온 삶의 고비와 원칙을 깊이 마주할 마음의 힘이 준비되어 있습니다. 시련을 건너온 지혜와 나만의 삶의 나침반을 차분히 정리해 보기에 뜻깊은 시간입니다.",
      writingTip: "억지로 미화하거나 용서하려 애쓰지 말고, 그날의 사실과 버텨 낸 나 자신에게 집중하세요.",
      recommendedWeeks: [7, 8, 10]
    },
    gentleRest: {
      id: "gentleRest",
      label: "안전 보호 · 가벼운 기록 존 (낮은 기력 × 무거운 마음)",
      badgeClass: "badge-red",
      comment: "오늘은 몸과 마음이 조금 지치거나 무거운 날이군요. 깊은 상처를 억지로 꺼내지 않으셔도 괜찮습니다. 가장 안전하고 부담 없는 짧은 기억 3문장만 가볍게 남겨 보세요.",
      writingTip: "3불 원칙(불비판·불충고·불누설) 안에서 오늘 감당할 수 있는 안전한 장면만 선택합니다.",
      recommendedWeeks: [1, 5, 6]
    }
  },

  preClassChecklist: [
    { id: "chk-zdr", text: "AI 학습 데이터 비학습 설정 전수 점검 완료 (수강생 전원 기기·API Opt-out 확인)" },
    { id: "chk-3bul", text: "교실 내 3불 원칙(불비판·불충고·불누설) 삼각 명패 및 포스트잇·매직 배치 완료" },
    { id: "chk-consent", text: "부록 B-2 표준 참여자 동의서 및 가명화·사실 왜곡 금지 원칙 사전 고지 완료" },
    { id: "chk-pingpong", text: "2인 1조 시간차 핑퐁 구술 좌석 배치 및 스마트폰 STT 마이크·프롬프트 저장 점검 완료" }
  ],

  /* 시리즈 03 『강사용 10주 교안』 1·2~9·10주차 120분 표준 시간표 (각 합계 120분) */
  dashboardSchedules: {
    week1: {
      key: "week1",
      tabLabel: "1주차 · 오리엔테이션",
      badgeText: "시리즈 03 · 1주차 120분 표준 시간표 (오리엔테이션·관계 형성 중심)",
      flexNote: "첫 시간은 안전한 관계 열기와 AI 비학습(ZDR) 세팅이 핵심 · 마무리 6분 엄수",
      defaultWeek: 1,
      phases: [
        { id: 0, label: "① 입실·환영", group: "도입 25분", segClass: "seg-explain", startSec: 0, durationSec: 10 * 60, tip: "입실 환영·이름표 착용, 3불 원칙 삼각 명패 배치로 첫 시간 긴장 완화" },
        { id: 1, label: "② OT·비학습", group: "도입 25분", segClass: "seg-explain", startSec: 10 * 60, durationSec: 15 * 60, tip: "10주 여정 소개, 부록 B-2 참여자 동의 안내 및 스마트폰 AI 학습 데이터 비학습(ZDR) 전수 점검" },
        { id: 2, label: "③ 에너지·이름", group: "점화 15분", segClass: "seg-explain", startSec: 25 * 60, durationSec: 15 * 60, tip: "3분 에너지 좌표 진단 체험 및 ‘누구의 엄마·직함’이 아닌 내 이름 석 자 소리 내어 부르기" },
        { id: 3, label: "④ 휴식·세팅", group: "휴식 10분", segClass: "seg-wrap", startSec: 40 * 60, durationSec: 10 * 60, tip: "10분 휴식 및 수강생 스마트폰 STT 마이크 권한·음성 입력 테스트 지원" },
        { id: 4, label: "⑤ 첫 핑퐁구술", group: "실습·나눔 64분", segClass: "seg-practice", startSec: 50 * 60, durationSec: 20 * 60, tip: "2인 1조 첫 시간차 핑퐁 구술(전반 9+정돈 2+후반 9분): 안전한 첫인사와 어린 시절 호칭 회상" },
        { id: 5, label: "⑥ 필사 비서", group: "실습·나눔 64분", segClass: "seg-practice", startSec: 70 * 60, durationSec: 14 * 60, tip: "‘지능형 필사 비서’로 프롤로그 초고 첫 생성 체험(사실 왜곡 금지 원칙 확인)" },
        { id: 6, label: "⑦ 3단어 수술", group: "실습·나눔 64분", segClass: "seg-practice", startSec: 84 * 60, durationSec: 12 * 60, tip: "‘빨간 펜 3단어 수술’(상투적 미화·기계적 번역투·허구의 수식) 첫 손질로 저자 주체성 체험" },
        { id: 7, label: "⑧ 첫 원석낭독", group: "실습·나눔 64분", segClass: "seg-practice", startSec: 96 * 60, durationSec: 18 * 60, tip: "소그룹(4~5명) 첫 1분 원석 낭독(10/40/10초) 및 3불 원칙 박수 화답" },
        { id: 8, label: "⑨ 마무리", group: "마무리 6분", segClass: "seg-wrap", startSec: 114 * 60, durationSec: 6 * 60, tip: "첫 시간 소감 한 줄, 정서 안정화 및 2주차(뿌리와 줄기·옛집) 예고" }
      ]
    },
    week2to9: {
      key: "week2to9",
      tabLabel: "2~9주차 · 정규 회고·집필",
      badgeText: "시리즈 03 · 2~9주차 120분 표준 시간표 (9구간 · 3:7 황금률 · 탄력 구간 포함)",
      flexNote: "지연 시 탄력 16분부터 조정 · 마무리 6분 절대 엄수",
      defaultWeek: 2,
      phases: [
        { id: 0, label: "① 입실", group: "도입 20분", segClass: "seg-explain", startSec: 0, durationSec: 5 * 60, tip: "입실·3분 에너지 좌표 진단, 3불 원칙 삼각 명패·포스트잇 배치 및 AI 비학습 전수 점검 확인" },
        { id: 1, label: "② 점화", group: "도입 20분", segClass: "seg-explain", startSec: 5 * 60, durationSec: 15 * 60, tip: "주제 점화(비유 3분 + 오감·길잡이 질문 읽기 7분 + 구술 안내 5분)" },
        { id: 2, label: "③ 휴식", group: "휴식 10분", segClass: "seg-wrap", startSec: 20 * 60, durationSec: 10 * 60, tip: "10분 휴식 및 수강생 스마트폰 마이크·프롬프트 사전 저장 점검" },
        { id: 3, label: "④ 핑퐁구술", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 30 * 60, durationSec: 22 * 60, tip: "2인 1조 시간차 핑퐁 구술(전반 10 + 정돈 2 + 후반 10 = 22분, 음향 간섭 최소화)" },
        { id: 4, label: "⑤ 필사 비서", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 52 * 60, durationSec: 10 * 60, tip: "사전 저장 프롬프트로 ‘지능형 필사 비서’ 초고 생성(8분 + 전환 2분, 사실 왜곡 금지)" },
        { id: 5, label: "⑥ 3단어 수술", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 62 * 60, durationSec: 12 * 60, tip: "‘빨간 펜 3단어 수술’(상투적 미화·기계적 번역투·허구의 수식 제거) 및 직접 인라인 편집(10분 + 전환 2분)" },
        { id: 6, label: "⑦ 원석낭독", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 74 * 60, durationSec: 12 * 60, tip: "소그룹(4~5명) 1분 원석 낭독(소개 10초→육성 40초→이유 10초) + 포스트잇 내 키워드 메모" },
        { id: 7, label: "⑧ 소재보태기", group: "실습·나눔 84분", segClass: "seg-practice", startSec: 86 * 60, durationSec: 28 * 60, tip: "당일 소재 보태기(핵심 10분 + 전환 2분 + 탄력 16분). 지연 시 탄력 구간부터 단축, 추가분 3단어 수술 확인" },
        { id: 8, label: "⑨ 마무리", group: "마무리 6분", segClass: "seg-wrap", startSec: 114 * 60, durationSec: 6 * 60, tip: "완성 원고 저장 확인, 감정 안정화 및 다음 주 주제 예고 (마무리 6분은 절대 줄이지 않음)" }
      ]
    },
    week10: {
      key: "week10",
      tabLabel: "10주차 · 수료·출판 마무리",
      badgeText: "시리즈 03 · 10주차 120분 표준 시간표 (수료 발표·출판 마무리 중심)",
      flexNote: "POD 발주 전 부록 B-3 공개 범위·가명화 확인 필수 · 마무리 6분 엄수",
      defaultWeek: 10,
      phases: [
        { id: 0, label: "① 입실·축하", group: "도입 20분", segClass: "seg-explain", startSec: 0, durationSec: 8 * 60, tip: "10주 완주 환영 인사 및 1~9주차 누적 원고 최종 확인" },
        { id: 1, label: "② 책 제목·점화", group: "도입 20분", segClass: "seg-explain", startSec: 8 * 60, durationSec: 12 * 60, tip: "내 삶 전체를 대표하는 책 제목·목차·에필로그 방향 설정" },
        { id: 2, label: "③ 에필로그 구술", group: "집필·검수 48분", segClass: "seg-practice", startSec: 20 * 60, durationSec: 20 * 60, tip: "에필로그·저자 프로필 구술 및 ‘지능형 필사 비서’ 초고 정리" },
        { id: 3, label: "④ 휴식", group: "휴식 10분", segClass: "seg-wrap", startSec: 40 * 60, durationSec: 10 * 60, tip: "10분 휴식 및 수료 낭독회 문장(1분 원석) 최종 선정" },
        { id: 4, label: "⑤ 3단어 최종검수", group: "집필·검수 48분", segClass: "seg-practice", startSec: 50 * 60, durationSec: 16 * 60, tip: "에필로그 ‘빨간 펜 3단어 수술’ 마무리 및 부록 B-3 출판 전 공개 범위·가명화 자가 확인" },
        { id: 5, label: "⑥ POD 발주확인", group: "집필·검수 48분", segClass: "seg-practice", startSec: 66 * 60, durationSec: 12 * 60, tip: "신국판(152×225mm) 조판 미리보기 확인, 정식 ISBN·ePub3 병행 발주 안내" },
        { id: 6, label: "⑦ 수료 낭독회", group: "나눔·수료 36분", segClass: "seg-practice", startSec: 78 * 60, durationSec: 26 * 60, tip: "수료생 전원 1분 원석 낭독 피날레 및 도반(동기) 기립 박수·축하 나눔" },
        { id: 7, label: "⑧ 수료·동문연계", group: "나눔·수료 36분", segClass: "seg-explain", startSec: 104 * 60, durationSec: 10 * 60, tip: "수료증 수여 및 리부터스 클럽(Rebooters Club) 사후 낭독·봉사 커뮤니티 안내" },
        { id: 8, label: "⑨ 마무리", group: "마무리 6분", segClass: "seg-wrap", startSec: 114 * 60, durationSec: 6 * 60, tip: "작가 탄생 단체 기념 촬영 및 따뜻한 작별 인사" }
      ]
    }
  },

  /* 시리즈 03 『강사용 10주 교안』 핵심 현장 요약 카드 ①~④ */
  fieldSummaryCards: [
    {
      id: "card-1",
      num: "①",
      shortTitle: "120분 시간표·탄력 조절",
      title: "현장 요약 카드 ① · 120분 표준 시간표 & 탄력 구간 운영",
      badge: "시리즈 03 · 타임키핑 기준",
      accentClass: "fsc-1",
      coreQuote: "“설명은 35분 이내로 압축하고, 70분 이상을 저자님의 목소리와 손끝에 돌려드립니다.”",
      points: [
        "3:7 황금률(도입·점화 압축 + 실습·나눔 집중)로 교실 안 120분 현장 완결 실현",
        "1주차(OT·관계 형성) / 2~9주차(9구간 정규 회고·집필) / 10주차(수료 발표·POD 마무리) 3종 모드 전환",
        "수업이 지연되면 ‘⑧ 당일 소재 보태기’ 내 탄력 16분부터 우선 조정하고, ‘⑨ 마무리 6분’은 절대 줄이지 않음",
        "구간 사이 전환 2분을 미리 안내해 저자님의 인지 피로와 기기 조작 혼선을 예방"
      ],
      quickAction: "타임라인 구간을 누르면 즉시 해당 구간으로 점프해 시연·시간 통제가 가능합니다."
    },
    {
      id: "card-2",
      num: "②",
      shortTitle: "3불 원칙·지뢰밭 대응",
      title: "현장 요약 카드 ② · 심리적 안전감 ‘3불 원칙’ & 지뢰밭 대응",
      badge: "시리즈 03 · 정서 안전 프로토콜",
      accentClass: "fsc-2",
      coreQuote: "“강사는 치료사가 아니라, 안전한 자리를 지키는 따뜻한 동행자입니다.”",
      points: [
        "3불 원칙(不批 불비판 · 不訓 불충고 · 不洩 불누설) 삼각 명패를 책상 중앙에 상시 배치",
        "눈물·감정 격발 시 ‘다 지나간다’, ‘산 사람은 살아야지’ 같은 섣부른 위로 금지 → 조용한 경청·호흡 안정",
        "빈부 격차 비교(3주차), 정치·종교 논쟁(8주차), 현존 인물 실명 비난(2·6주차) 발생 시 정중하고 단호하게 주제 환원",
        "민감 회고 후에는 수업 종료 전 반드시 정서 안정화 멘트로 마무리하고 필요 시 익일 개별 안부 확인"
      ],
      quickAction: "우측 상단 [🪧 교실용 3불 원칙 삼각 명패] 버튼으로 대형 화면 송출이 가능합니다."
    },
    {
      id: "card-3",
      num: "③",
      shortTitle: "필사 비서·비학습 점검",
      title: "현장 요약 카드 ③ · 핑퐁 구술 · 지능형 필사 비서 · AI 비학습(ZDR)",
      badge: "시리즈 03 · 윤리·기술 프로토콜",
      accentClass: "fsc-3",
      coreQuote: "“AI는 대필 작가가 아니라, 저자님의 말씀을 정중히 받아 적는 ‘지능형 필사 비서’입니다.”",
      points: [
        "개강 전 전원 기기 ‘AI 학습 데이터 비학습 설정 전수 점검’ 및 부록 B-2 동의서·가명화 원칙 고지",
        "2인 1조 시간차 핑퐁 구술(A조 10분 구술/B조 경청 → 2분 정돈 → B조 10분 구술)로 교실 음향 간섭 최소화",
        "최소 데이터 3요소(언제·어디서·어떤 감각/사물)를 담아 말하도록 오감 질문 투입",
        "사실 왜곡(환각) 금지 원칙 엄수: 화자가 말하지 않은 인물·사건·연도 임의 생성 시 즉시 삭제 지도"
      ],
      quickAction: "타이머 하단 [🔄 핑퐁 구술 교대 전환] 버튼으로 A조/B조 순서를 실시간 안내하세요."
    },
    {
      id: "card-4",
      num: "④",
      shortTitle: "3단어 수술·원석 낭독",
      title: "현장 요약 카드 ④ · 빨간 펜 3단어 수술 · 1분 원석 낭독 · 소재 보태기",
      badge: "시리즈 03 · 저자 소유권(Mastery)",
      accentClass: "fsc-4",
      coreQuote: "“AI 초고에서 내 말투를 되찾아 오는 그 3단어의 손질이, 이 책을 진짜 내 책으로 만듭니다.”",
      points: [
        "빨간 펜 3단어 수술 3대 점검: ① 상투적 미화 ② 기계적 번역투 ③ 허구의 수식을 걷어내고 화자 입말 복원",
        "1분 원석(Raw Stone) 낭독 공식: 장면 소개 10초 → 가장 마음에 드는 3~5문장 육성 낭독 40초 → 고른 이유 10초",
        "당일 소재 보태기: 동료의 낭독을 들으며 떠오른 내 삶의 키워드만 포스트잇에 메모(타인 실명·사연 기록 금지)",
        "보태어 쓴 추가 문단 역시 반드시 빨간 펜 3단어 수술과 직접 확인을 거쳐 공백 포함 1,200~1,500자 완성"
      ],
      quickAction: "타이머 하단 [🎙️ 1분 원석 낭독 스톱워치]로 10초·40초·10초 구간을 자동 안내하세요."
    }
  ],

  rubricE3: [
    {
      id: "r1",
      short: "철학·3불 원칙",
      domain: "1. K-GAB 철학 및 심리적 안전감(3불 원칙) 구현",
      criteria: "불비판·불충고·불누설 삼각 명패 활용, 참여자 존엄 존중 및 치료사 함정 배제(동행자 태도)"
    },
    {
      id: "r2",
      short: "120분 타임키핑",
      domain: "2. 120분 표준 시간표(전환·탄력 구간 포함) 타임키핑 통제",
      criteria: "점화 15분 압축, 핑퐁 구술·AI·빨간 펜·원석 낭독·소재 보태기(탄력 구간 조절)·마무리 6분 엄수"
    },
    {
      id: "r3",
      short: "오감 자극 질문",
      domain: "3. 오감 자극 질문 투입 및 기억 마중물 촉진",
      criteria: "백지 공포증을 덜어내는 시각·청각·촉각·후각 질문 발화 및 최소 데이터 3요소 유도"
    },
    {
      id: "r4",
      short: "핑퐁 구술·STT",
      domain: "4. 2인 1조 핑퐁 구술 및 ‘지능형 필사 비서’ STT 지도",
      criteria: "음향 간섭 감소 교대 통제, 스마트폰 음성 입력 지원 및 사실 왜곡(환각) 방지 프롬프트 안내"
    },
    {
      id: "r5",
      short: "AI 비학습 윤리",
      domain: "5. ‘AI 학습 데이터 비학습 설정 전수 점검’ 및 프라이버시",
      criteria: "수강생 기기 비학습 설정 점검, 타인 실명·사연 비기록(포스트잇 내 키워드만) 및 부록 B-2/B-3 준수"
    },
    {
      id: "r6",
      short: "빨간펜·원석낭독",
      domain: "6. ‘빨간 펜 3단어 수술’, ‘1분 원석 낭독’ 및 ‘당일 소재 보태기’ 촉진",
      criteria: "상투적 미화·기계적 번역투·허구의 수식 교정 코칭, 1분 장면 낭독(10/40/10초)과 당일 소재 보태기 운영"
    },
    {
      id: "r7",
      short: "지뢰밭 대응",
      domain: "7. 주차별 지뢰밭(감정 격발·인지 저하) 현장 대응",
      criteria: "섣부른 위로·빈부 비교·정치/종교 논쟁 즉각 차단 및 민감 회고 시 정서 안정화 프로토콜"
    }
  ]
};

/* Alias for backwards compatibility with any external consumer */
window.KGAB.platformData.books = window.KGAB.platformData.seriesBooks;
