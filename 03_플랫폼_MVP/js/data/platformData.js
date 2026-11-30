/* K-GAB Platform Authoritative Data — Standard Terminology (시리즈 01·02·03 / 강사 / 지능형 필사 비서 / 빨간 펜 3단어 수술) */
window.KGAB = window.KGAB || {};

window.KGAB.platformData = {
  hero: {
    badge: "K-GAB LIVING TEXTBOOK · 책과 웹이 하나로 작동하는 살아있는 교과서",
    quote: "“노인 한 사람의 삶은 거대한 도서관 하나와 같다”",
    titleLine1: "책과 웹이 하나로 작동하는",
    titleHighlight: "살아있는 AI 자서전 교과서",
    lead: "제임스 비렌(James E. Birren)의 유도된 자서전(GAB) 이론과 출판 3부작(시리즈 01·02·03), 스마트폰 음성 구술(STT)·AI ‘지능형 필사 비서’를 하나로 통합했습니다. 수강생은 말하듯 자신의 생애를 기록해 한 권의 자서전을 완성하고, 강사는 120분 표준 대본과 현장 요약 카드로 품격 있는 수업을 이끕니다.",
    primaryCta: {
      label: "🎙️ 수강생 체험관 시작하기",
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
        title: "시리즈 01 ⇄ 수강생 체험관(#studio)",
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
      webLinkLabel: "🎙️ #studio 수강생 체험관 연동",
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

  /* 3분 에너지 좌표 진단 4사분면 기준 데이터 */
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
      writingTip: "질문 5개 중 가장 마음이 끌리는 1~2개만 골라 천천히 시작해 보세요.",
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
      coreQuote: "“설명은 35분 이내로 압축하고, 70분 이상을 어르신의 목소리와 손끝에 돌려드립니다.”",
      points: [
        "3:7 황금률(도입·점화 압축 + 실습·나눔 집중)로 교실 안 120분 현장 완결 실현",
        "1주차(OT·관계 형성) / 2~9주차(9구간 정규 회고·집필) / 10주차(수료 발표·POD 마무리) 3종 모드 전환",
        "수업이 지연되면 ‘⑧ 당일 소재 보태기’ 내 탄력 16분부터 우선 조정하고, ‘⑨ 마무리 6분’은 절대 줄이지 않음",
        "구간 사이 전환 2분을 미리 안내해 어르신의 인지 피로와 기기 조작 혼선을 예방"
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
      coreQuote: "“AI는 대필 작가가 아니라, 어르신의 말씀을 정중히 받아 적는 ‘지능형 필사 비서’입니다.”",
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
