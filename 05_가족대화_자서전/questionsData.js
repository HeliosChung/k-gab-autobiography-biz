/* ==========================================================
   K-GAB 가족대화 자서전 — 10주 목차 × 3단 일상 깔때기 질문 & 말투·공감 엔진
   Vanilla ES5 전용 (구형 스마트폰 · 카카오톡 인앱 브라우저 100% 호환)
   ========================================================== */
(function (global) {
  'use strict';

  /* 한국어 받침 여부 확인 (조사 보정용) */
  function hasBatchim(word) {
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

  function josa(word, withBatchim, withoutBatchim) {
    return hasBatchim(word) ? withBatchim : withoutBatchim;
  }

  /* 한국어 조사 자동 결합 유틸리티 (받침 유무 자동 판별: 어머니가/어머님이, 어머니께서/어머님께서 등) */
  function attachJosa(word, type) {
    var w = String(word || '').trim();
    if (!w) {
      return '';
    }
    var b = hasBatchim(w);
    if (type === '이/가') {
      return w + (b ? '이' : '가');
    }
    if (type === '은/는') {
      return w + (b ? '은' : '는');
    }
    if (type === '을/를') {
      return w + (b ? '을' : '를');
    }
    if (type === '과/와') {
      return w + (b ? '과' : '와');
    }
    if (type === '이에요/예요') {
      return w + (b ? '이에요' : '예요');
    }
    if (type === '께서') {
      return w + '께서';
    }
    return w;
  }

  /* 1단계 관계 선택 -> 2단계 [묻는 사람] · [저자 호칭] 자동 채움 & 드롭다운 정의 */
  var ROLE_DROPDOWN_PRESETS = {
    grandchild: {
      defaultSender: '손자·손녀',
      senderOptions: [
        { value: '손자·손녀', label: '손자·손녀(그대로)' },
        { value: '손자', label: '손자' },
        { value: '손녀', label: '손녀' },
        { value: '외손자', label: '외손자' },
        { value: '외손녀', label: '외손녀' },
        { value: '__custom__', label: '직접 입력(이름)' }
      ],
      defaultHonorific: '할머니',
      honorificOptions: [
        { value: '할머니', label: '할머니' },
        { value: '할아버지', label: '할아버지' },
        { value: '외할머니', label: '외할머니' },
        { value: '외할아버지', label: '외할아버지' },
        { value: '__custom__', label: '직접 입력' }
      ]
    },
    child: {
      defaultSender: '딸·아들',
      senderOptions: [
        { value: '딸·아들', label: '딸·아들(그대로)' },
        { value: '아들', label: '아들' },
        { value: '딸', label: '딸' },
        { value: '며느리', label: '며느리' },
        { value: '사위', label: '사위' },
        { value: '__custom__', label: '직접 입력(이름)' }
      ],
      defaultHonorific: '어머니',
      honorificOptions: [
        { value: '어머니', label: '어머니' },
        { value: '엄마', label: '엄마' },
        { value: '어머님', label: '어머님' },
        { value: '아버지', label: '아버지' },
        { value: '아빠', label: '아빠' },
        { value: '아버님', label: '아버님' },
        { value: '__custom__', label: '직접 입력' }
      ]
    },
    chronicler: {
      defaultSender: '다정한 기록가',
      senderOptions: [
        { value: '다정한 기록가', label: '다정한 기록가' },
        { value: '배우자·형제', label: '배우자·형제' },
        { value: '제자', label: '제자' },
        { value: '후배', label: '후배' },
        { value: '친구·지인', label: '친구·지인' },
        { value: '__custom__', label: '직접 입력(이름)' }
      ],
      defaultHonorific: '저자님',
      honorificOptions: [
        { value: '저자님', label: '저자님' },
        { value: '선생님', label: '선생님' },
        { value: '어르신', label: '어르신' },
        { value: '선배님', label: '선배님' },
        { value: '__custom__', label: '직접 입력' }
      ]
    }
  };

  function getRoleDropdownPreset(role) {
    return ROLE_DROPDOWN_PRESETS[role] || ROLE_DROPDOWN_PRESETS.child;
  }

  /* 상대방 입력 텍스트에서 말투 역할 자동 추론 */
  function detectRoleFromName(partnerName, currentRole) {
    var name = String(partnerName || '').replace(/\s+/g, '');
    if (!name) {
      return currentRole || 'grandchild';
    }
    if (/(손자|손녀|손주|외손|친손|막내손|강아지)/.test(name)) {
      return 'grandchild';
    }
    if (/(딸|아들|며느리|사위|자녀|막내딸|큰딸|큰아들|둘째)/.test(name)) {
      return 'child';
    }
    if (/(10년뒤|미래의나|과거의나|내자신|나에게|오늘의나|스스로)/.test(name) || name === '나') {
      return 'future_self';
    }
    if (/(기록가|인터뷰어|선생님|강사|작가|기자|친구|동무)/.test(name)) {
      return 'chronicler';
    }
    return currentRole || 'chronicler';
  }

  function getRoleMeta(role) {
    var map = {
      grandchild: {
        role: 'grandchild',
        emoji: '👦',
        badge: '살가운 손주 말투',
        defaultPartner: '손자·손녀',
        defaultAuthor: '할머니',
        placeholderPartner: '예: 손자·손녀 또는 이름',
        placeholderAuthor: '예: 할머니, 할아버지'
      },
      child: {
        role: 'child',
        emoji: '👩',
        badge: '다정한 자녀 말투',
        defaultPartner: '딸·아들',
        defaultAuthor: '어머니',
        placeholderPartner: '예: 아들 정승일',
        placeholderAuthor: '예: 김현순 어머니'
      },
      chronicler: {
        role: 'chronicler',
        emoji: '📖',
        badge: '정중한 기록가 말투',
        defaultPartner: '다정한 기록가',
        defaultAuthor: '저자님',
        placeholderPartner: '예: 다정한 기록가',
        placeholderAuthor: '예: 정승일'
      },
      future_self: {
        role: 'future_self',
        emoji: '🕰️',
        badge: '다정한 나의 대화',
        defaultPartner: '10년 뒤의 나',
        defaultAuthor: '오늘의 나',
        placeholderPartner: '예: 10년 뒤의 나',
        placeholderAuthor: '예: 오늘의 나'
      }
    };
    return map[role] || map.chronicler;
  }

  /* ==========================================================
     K-GAB 정규 10주 목차 × 주차별 3단 깔때기 질문 세트 (주차당 2세트 = 총 60문항)
     Stage 0: ① 가벼운 일상 훅 (음식·물건·놀이·계절·소리)
     Stage 1: ② 함께한 사람과 장면 꼬리질문
     Stage 2: ③ 삶의 의미와 지혜 착지
     ========================================================== */
  var WEEKS = [
    {
      week: 1,
      title: '1주 뿌리와 가족',
      shortTitle: '뿌리와 가족',
      subtitle: '어린 시절 고향 집, 식탁, 정겨운 가족의 기억',
      sets: [
        {
          id: 'w1_s1',
          hookTopic: '어린 시절 가장 맛있던 집밥',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '어릴 때 집에서 먹던 음식 중에 지금도 냄새만 맡으면 딱 떠오르는 음식이 있으세요? 국이나 나물, 간식 뭐든 좋아요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 음식을 주로 누가 만들어 주셨나요? 밥상에 둘러앉았을 때 집 안 분위기나 그분 표정이 어땠는지도 기억나세요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '세월이 흐른 지금 그 밥상을 떠올리면 어떤 마음이 드세요? 가족들과 꼭 나누고 싶은 우리 집만의 따뜻한 기억이 있을까요?'
            }
          ]
        },
        {
          id: 'w1_s2',
          hookTopic: '동네 골목과 어린 시절 놀이',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '어릴 적 해 질 녘까지 동네에서 제일 재미있게 놀던 놀이가 뭐였어요? 구슬치기, 고무줄, 딱지치기, 숨바꼭질 같은 거요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그때 맨날 같이 뛰놀던 단짝 친구나 형제자매가 있었나요? 집에서 저녁 먹으라고 부르던 소리까지 떠오르세요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '그 어린 시절의 골목과 가족들이 지금의 단단한 뿌리가 되어 주었을 것 같아요. 어릴 적 나에게 한마디 해 주고 싶다면 뭐라고 하실래요?'
            }
          ]
        }
      ]
    },
    {
      week: 2,
      title: '2주 배움과 청춘',
      shortTitle: '배움과 청춘',
      subtitle: '학창 시절, 젊은 날의 설렘과 가슴 뛰던 꿈',
      sets: [
        {
          id: 'w2_s1',
          hookTopic: '학교 가던 길과 도시락 추억',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '어릴 적 학교나 야학, 배우러 다니던 길에 유난히 기억나는 물건이나 도시락 반찬이 있으세요? 찌그러진 양은 도시락이나 연필 같은 거요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 시절에 유독 기억에 남는 선생님이나 짝꿍이 계셨나요? 함께 웃거나 혼났던 장면 하나만 들려주세요.'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '그때 배우고 느꼈던 것 중에 평생 써먹은 가장 귀한 배움은 무엇이었나요?'
            }
          ]
        },
        {
          id: 'w2_s2',
          hookTopic: '스무 살 무렵 가슴 뛰던 노래와 멋',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '젊은 시절 라디오나 전축에서 흘러나오면 저절로 흥얼거리던 애창곡이나, 제일 아끼던 옷·구두가 있으셨나요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 옷을 차려입거나 그 노래를 들을 때, 주로 어디서 누구와 함께 계셨어요? 그날 공기나 설렘이 어땠나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '그때의 청춘은 참 빛났을 것 같아요. 요즘 젊은 세대에게 청춘을 보내는 비결 한 가지를 알려주신다면요?'
            }
          ]
        }
      ]
    },
    {
      week: 3,
      title: '3주 땀과 일터',
      shortTitle: '땀과 일터',
      subtitle: '첫 월급봉투와 가족을 지켜낸 치열한 노동의 역사',
      sets: [
        {
          id: 'w3_s1',
          hookTopic: '생애 첫 월급과 첫 수입',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '내 손으로 처음 돈을 벌어 쥐었던 날 기억나세요? 누런 월급봉투였든 품삯이었든, 그 돈으로 제일 먼저 산 물건이 뭐였어요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 첫 수입을 들고 집에 갔을 때 부모님이나 가족들 반응이 어땠나요? 같이 일하던 동료 얼굴도 떠오르세요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '평생 땀 흘려 일해 오신 세월이 참 존경스러워요. 일하면서 지켜 온 나만의 자부심은 어떤 건가요?'
            }
          ]
        },
        {
          id: 'w3_s2',
          hookTopic: '일터의 냄새와 손에 익은 연장',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '일하시던 곳에서 늘 맡던 냄새나 매일 손에 잡던 도구가 있으셨나요? 흙냄새, 기름 냄새, 재봉틀, 주판, 장부 같은 거요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '고단한 하루를 마치고 일터에서 잠깐 숨 돌릴 때, 곁에서 힘내라고 챙겨 주던 사람이 있었나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '돌아보면 그 치열했던 일터가 내 삶에 어떤 선물을 남겨 주었다고 느끼세요?'
            }
          ]
        }
      ]
    },
    {
      week: 4,
      title: '4주 집과 살림',
      shortTitle: '집과 살림',
      subtitle: '처음 마련한 보금자리, 살림과 돌봄의 따뜻한 역사',
      sets: [
        {
          id: 'w4_s1',
          hookTopic: '처음 꾸린 우리 집 살림살이',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '처음 내 살림을 차렸을 때 방 안에 놓여 있던 세간살이 중에 아직도 눈앞에 선한 물건이 있으세요? 자개장, 연탄난로, 솥단지 같은 거요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 집에서 처음 밤을 보내거나 식구들과 둘러앉아 밥을 먹던 날, 어떤 대화가 오갔는지 기억나세요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '집을 가꾸고 식구들을 돌본 시간도 참 큰 업적이라고 생각해요. 내게 "집"이란 어떤 의미로 남아 있나요?'
            }
          ]
        },
        {
          id: 'w4_s2',
          hookTopic: '명절과 김장, 우리 집 계절 풍경',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '김장철이나 명절이 되면 우리 집 부엌이나 마당에서 꼭 빠지지 않던 음식이나 풍경이 있었나요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그날 밤늦도록 같이 전을 부치거나 배추를 버무리며 수다 떨던 사람은 누구였어요? 그때 들리던 웃음소리가 기억나세요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '그렇게 정성껏 식구들을 먹이고 챙겨 온 날들을 돌아보면, 스스로에게 어떤 칭찬을 해 주고 싶으세요?'
            }
          ]
        }
      ]
    },
    {
      week: 5,
      title: '5주 몸과 세월',
      shortTitle: '몸과 세월',
      subtitle: '평생 나를 싣고 달려온 고단한 육신과 세월의 훈장',
      sets: [
        {
          id: 'w5_s1',
          hookTopic: '내 손과 몸에 남은 세월의 훈장',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '가만히 내 두 손을 내려다보면 굳은살이나 작은 흉터 하나에도 이야기가 숨어 있잖아요. 유독 사연이 깊은 손자국이나 몸의 흔적이 있으세요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 흔적이 생겼던 날이나 몸이 아파 쉬어야 했던 때, 곁에서 약을 발라 주거나 걱정해 주던 분이 계셨나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '수십 년 동안 나를 지켜 주고 버텨 준 내 몸에게 오늘 꼭 건네고 싶은 고마움의 한마디가 있을까요?'
            }
          ]
        },
        {
          id: 'w5_s2',
          hookTopic: '나만의 건강 비결과 기분 좋은 산책',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '요즘 몸이 찌뿌둥할 때 기분이 한결 가벼워지는 나만의 습관이 있으세요? 따뜻한 차 한 잔, 동네 산책, 스트레칭 같은 거요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그렇게 산책하거나 몸을 챙길 때 자주 마주치는 풍경이나 반갑게 인사 나누는 이웃·가족이 있으신가요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '세월과 함께 늙어 간다는 건 참 자연스럽고 멋진 일 같아요. 나이 듦을 편안하게 받아들이는 나만의 지혜는 무엇인가요?'
            }
          ]
        }
      ]
    },
    {
      week: 6,
      title: '6주 사랑과 인연',
      shortTitle: '사랑과 인연',
      subtitle: '배우자, 평생 친구, 마음속에 오래 남은 고마운 사람들',
      sets: [
        {
          id: 'w6_s1',
          hookTopic: '첫 만남의 두근거림과 작은 선물',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '인생에서 가슴이 두근거렸던 첫 만남이나, 누군가에게 받아서 오래오래 간직했던 작은 선물이 기억나세요? 손수건, 편지, 반지 같은 거요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그분을 처음 만났던 장소와 날씨, 그분이 처음 건넸던 말투가 아직도 떠오르시나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '오랜 세월을 함께하며 깨달은 진짜 사랑과 정(情)이란 어떤 모습이라고 생각하세요?'
            }
          ]
        },
        {
          id: 'w6_s2',
          hookTopic: '잊지 못할 은인과 평생의 벗',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '비 오는 날 우산을 씌워 주거나 따뜻한 밥 한 끼 사 주었던 것처럼, 작은 친절이 평생 잊히지 않는 고마운 분이 계세요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그분과 나눴던 대화나 그날의 표정 중에 지금도 마음이 뭉클해지는 순간은 언제였나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '지금 그 고마운 분께 짧은 안부 인사를 띄워 보낸다면 어떤 말씀을 전하고 싶으세요?'
            }
          ]
        }
      ]
    },
    {
      week: 7,
      title: '7주 시련과 버팀',
      shortTitle: '시련과 버팀',
      subtitle: '캄캄했던 밤을 건너 다시 일어선 회복의 이야기',
      sets: [
        {
          id: 'w7_s1',
          hookTopic: '힘든 날 나를 달래 주던 작은 위로',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '살다 보면 마음이 퍽 무겁고 막막한 날도 있잖아요. 그럴 때 잠깐 숨을 돌리게 해 주던 나만의 피난처나 위로 음식이 있으셨나요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '가장 어려웠던 고비를 넘길 때, 말없이 손을 잡아 주거나 묵묵히 곁을 지켜 준 사람이 있었나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '그 깊은 터널을 끝내 잘 통과해 내셨잖아요. 힘든 시간을 지나고 있는 가족에게 건네고 싶은 응원의 한마디는 무엇인가요?'
            }
          ]
        },
        {
          id: 'w7_s2',
          hookTopic: '위기를 버텨 낸 나만의 주문',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '일이 뜻대로 안 풀릴 때 속으로 자주 되뇌던 말이나 버릇이 있으셨나요? "이 또한 지나가리라" 같은 나만의 다짐이요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 다짐 덕분에 마음을 다잡고 다시 일어섰던 결정적인 날이 기억나세요? 그때 가장 먼저 떠올린 사람은 누구였나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '지나고 보니 그 아픔과 시련이 나를 더 단단하고 너그러운 사람으로 만들어 준 면도 있을까요?'
            }
          ]
        }
      ]
    },
    {
      week: 8,
      title: '8주 신념과 원칙',
      shortTitle: '신념과 원칙',
      subtitle: '흔들릴 때마다 중심을 잡아 준 나만의 인생 나침반',
      sets: [
        {
          id: 'w8_s1',
          hookTopic: '집안에 걸어 두고 싶은 한 마디',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '살면서 "이것만큼은 꼭 지키며 살자" 하고 마음속에 새겨 둔 생활 습관이나 짧은 속담·말씀이 있으세요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 원칙을 지키는 게 손해 보거나 쉽지 않았던 순간에도 끝내 양심대로 행동하셨던 일화가 있나요? 누가 그 모습을 지켜보았나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '그 신념을 평생 지켜 온 덕분에 오늘의 내가 떳떳하고 편안한 부분이 있다면 어떤 점인가요?'
            }
          ]
        },
        {
          id: 'w8_s2',
          hookTopic: '어른들에게 물려받은 삶의 태도',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '어릴 때 부모님이나 어른들께 귀에 못이 박히도록 들었는데, 나이 들어 보니 "참 맞는 말씀이었구나" 싶은 잔소리가 있으세요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 말씀을 해 주시던 어른의 목소리나 행동 중에서 특히 본받고 싶었던 장면이 떠오르시나요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '그 소중한 가르침을 우리 가족의 가훈처럼 한 줄로 정리해 본다면 어떻게 적고 싶으세요?'
            }
          ]
        }
      ]
    },
    {
      week: 9,
      title: '9주 오늘과 내일',
      shortTitle: '오늘과 내일',
      subtitle: '지금 누리는 소소한 행복과 앞으로 해보고 싶은 소망',
      sets: [
        {
          id: 'w9_s1',
          hookTopic: '요즘 하루 중 제일 기분 좋은 시간',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '요즘 하루를 보내시면서 "아, 참 좋다!" 하고 미소가 절로 나오는 순간은 언제예요? 아침 커피, 화분 물주기, 드라마 보는 시간 뭐든 좋아요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '요즘 자주 통화하거나 얼굴 보며 웃게 해 주는 반가운 사람이 있나요? 최근에 나눈 재미있는 이야기가 있으세요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '앞으로 1년 안에 꼭 한번 해 보고 싶은 소소한 소망이나 가 보고 싶은 곳이 있다면 무엇인가요?'
            }
          ]
        },
        {
          id: 'w9_s2',
          hookTopic: '가족과 함께 떠나고 싶은 나들이',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '날씨 좋은 날 가족들과 함께 맛있는 걸 먹으러 가거나 나들이를 간다면, 어디로 가서 무엇을 드시고 싶으세요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 나들이에서 가족들과 어떤 사진을 찍고, 어떤 이야기를 나누면 제일 행복할 것 같으세요?'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '앞으로의 날들을 더욱 건강하고 즐겁게 채우기 위해 오늘 나 자신과 하고 싶은 작은 약속이 있을까요?'
            }
          ]
        }
      ]
    },
    {
      week: 10,
      title: '10주 지혜와 유산',
      shortTitle: '지혜와 유산',
      subtitle: '내 인생의 제목과 사랑하는 이들에게 남기는 축복의 편지',
      sets: [
        {
          id: 'w10_s1',
          hookTopic: '내 인생을 한 권의 책으로 묶는다면',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '지금까지 살아오신 이야기를 한 권의 책이나 한 곡의 노래에 비유한다면, 어떤 계절이나 어떤 색깔이 제일 먼저 떠오르세요?'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 책의 첫 페이지에 가장 먼저 고맙다고 이름을 적어 넣고 싶은 사람은 누구인가요? 이유도 살짝 들려주세요!'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '먼 훗날 가족들이 나를 떠올릴 때 "참 따뜻하고 멋지게 사셨지" 하고 기억해 주었으면 하는 내 모습은 어떤 모습인가요?'
            }
          ]
        },
        {
          id: 'w10_s2',
          hookTopic: '사랑하는 가족에게 남기는 축복 한마디',
          stages: [
            {
              tag: '가벼운 기억 열기 ①',
              core: '사랑하는 가족들에게 돈이나 물건 말고, 내 마음과 정이 담긴 보물 한 가지를 꼭 물려주고 싶다면 무엇일까요? 음식 레시피도 좋고 지혜도 좋아요!'
            },
            {
              tag: '함께한 사람과 장면 ②',
              core: '그 선물을 전해 받을 가족의 얼굴을 떠올리면 어떤 모습이 그려지나요? 평소 쑥스러워 못 했던 칭찬 한마디도 들려주세요.'
            },
            {
              tag: '삶의 의미와 지혜 ③',
              core: '마지막으로 사랑하는 가족들에게, 그리고 여기까지 잘 살아온 나 자신에게 축복의 한마디를 남겨 주세요.'
            }
          ]
        }
      ]
    }
  ];

  function formatHonorificCall(call, role) {
    var c = String(call || '').trim();
    if (!c) {
      return getRoleMeta(role).defaultAuthor;
    }
    /* 성함만 단독으로 입력되어 들어온 경우에도 예우 호칭을 자동 결합하여 성함 단독 호명 원천 차단 */
    if (!/(님|선생님|선배님|어르신|어머니|어머님|아버지|아버님|할머니|할아버지|외할머니|외할아버지|엄마|아빠|오늘의\s*나)$/.test(c)) {
      return c + ' 저자님';
    }
    return c;
  }

  /* 관계별 질문 말투 어투 변환 (받침 조사 자동 보정) */
  function formatQuestionByRole(coreText, role, authorCallName, partnerName, isFirstGreeting) {
    var call = formatHonorificCall(authorCallName, role);
    var pName = partnerName || getRoleMeta(role).defaultPartner;
    var copula = josa(pName, '이에요', '예요');
    var prefix = '';

    if (role === 'grandchild') {
      if (isFirstGreeting) {
        prefix = call + '! 저 ' + pName + copula + ' 😊 오늘 옛날이야기 하나만 들려주세요!\n';
      } else {
        prefix = call + ', 저 하나 더 궁금해요! ';
      }
      return prefix + coreText;
    }

    if (role === 'child') {
      if (isFirstGreeting) {
        prefix = call + ', ' + pName + copula + ' 💛 요즘 통 오래 못 여쭤봤네요. 오늘 편하게 옛이야기 들려주세요.\n';
      } else {
        prefix = call + ', 그럼 이것도 궁금해요. ';
      }
      return prefix + coreText;
    }

    if (role === 'future_self') {
      if (isFirstGreeting) {
        prefix = call + '에게. 10년 뒤의 내가 오늘의 소중한 기억을 꼭 간직하고 싶어서 말을 걸어 봐요.\n';
      } else {
        prefix = '조금만 더 깊이 떠올려 볼까? ';
      }
      return prefix + coreText;
    }

    /* chronicler (다정한 기록가) */
    if (isFirstGreeting) {
      prefix = call + ', 반갑습니다. ' + pName + '입니다 📖 오늘 귀한 인생 이야기를 천천히 함께 기록해 보겠습니다.\n';
    } else {
      prefix = call + ', 조금 더 여쭤보아도 될까요? ';
    }
    return prefix + coreText;
  }

  /* ==========================================================
     문맥 기반 음성 발음 오인식 자동 보정 (후처리 필터)
     - 같은 문장 뒷부분의 정확한 단어와 앞부분 음운 유사 오인식 자동 보정
     - 한국 생활사·음식 어휘 문맥 보정
     ========================================================== */
  var LIFE_VOCAB = {
    food: [
      '냉이 된장국', '쑥 된장국', '달래 된장국', '시래기 된장국', '시래기국', '된장국', '된장찌개',
      '김치찌개', '청국장', '미역국', '쑥국', '콩나물국', '소고기뭇국', '북엇국', '감자국', '국밥',
      '꽁보리밥', '보리밥', '비빔밥', '누룽지', '수제비', '칼국수', '콩국수', '잔치국수', '국수',
      '부침개', '김치전', '파전', '빈대떡', '인절미', '송편', '시루떡', '가래떡', '떡국', '만두',
      '냉이', '쑥', '달래', '두릅', '시래기', '고사리', '도라지', '취나물', '나물', '김장', '김치',
      '동치미', '깍두기', '고구마', '감자', '옥수수', '밤', '사과', '귤', '고등어', '갈치', '조기',
      '잡채', '불고기', '갈비', '삼계탕', '백숙', '식혜', '수정과', '도시락', '집밥', '밥상', '반찬', '간식', '빵', '커피'
    ],
    play: [
      '구슬치기', '고무줄놀이', '고무줄', '딱지치기', '숨바꼭질', '술래잡기', '공기놀이', '제기차기',
      '팽이치기', '연날리기', '썰매', '소풍', '운동회', '라디오', '전축', '노래', '극장', '영화',
      '골목', '학교', '교실', '책가방', '연필', '짝꿍', '단짝', '친구', '선생님', '첫사랑', '편지', '사진', '구두', '옷'
    ],
    family: [
      '어머니', '엄마', '아버지', '아빠', '할머니', '할아버지', '언니', '오빠', '누나', '형', '동생',
      '남편', '아내', '영감', '아들', '딸', '손자', '손녀', '손주', '식구', '가족', '부모님', '이웃',
      '고향', '옛집', '마당', '부엌', '아궁이', '장독대', '안방', '연탄', '연탄불', '자개장', '가마솥', '명절', '추석', '설날'
    ],
    work: [
      '월급봉투', '월급', '품삯', '공장', '농사', '밭매기', '논', '밭', '장사', '가게', '시장', '장날',
      '일터', '직장', '회사', '동료', '재봉틀', '주판', '장부', '연장', '기계', '흙', '보릿고개',
      '외환위기', '살림', '양육', '돌봄', '다듬이질', '흉터', '굳은살', '병원', '수술'
    ],
    wisdom: [
      '건강', '산책', '행복', '감사', '사랑', '믿음', '약속', '양심', '원칙', '좌우명', '가훈',
      '소망', '여행', '나들이', '바다', '산', '화분', '축복', '유산', '지혜', '성실', '배려', '화목'
    ]
  };

  var STATIC_PHONETIC_RULES = [
    { re: /나는\s*란이(?=\s*(?:된장국|된장찌개|국|찌개|나물|무침))/g, to: '나는 냉이', from: '나는란이' },
    { re: /(^|[^가-힣])(?:란이|난이|랑이|냉기)(?=\s*(?:된장국|된장찌개|나물|무침))/g, to: '$1냉이', from: '란이' },
    { re: /시레기|실애기/g, to: '시래기', from: '시레기' },
    { re: /보리고개/g, to: '보릿고개', from: '보리고개' },
    { re: /수재비/g, to: '수제비', from: '수재비' },
    { re: /부침게/g, to: '부침개', from: '부침게' },
    { re: /누릉지/g, to: '누룽지', from: '누릉지' },
    { re: /공보리밥/g, to: '꽁보리밥', from: '공보리밥' },
    { re: /동침이/g, to: '동치미', from: '동침이' },
    { re: /쑥꾹/g, to: '쑥국', from: '쑥꾹' },
    { re: /청국짱/g, to: '청국장', from: '청국짱' },
    { re: /달레(?=\s*(?:된장국|된장찌개|장|나물|무침))/g, to: '달래', from: '달레' },
    { re: /두릎/g, to: '두릅', from: '두릎' },
    { re: /아궁니/g, to: '아궁이', from: '아궁니' },
    { re: /가마솓/g, to: '가마솥', from: '가마솓' },
    { re: /장독때/g, to: '장독대', from: '장독때' },
    { re: /연탄뿔/g, to: '연탄불', from: '연탄뿔' },
    { re: /구술치기/g, to: '구슬치기', from: '구술치기' },
    { re: /고무줄\s*노리/g, to: '고무줄놀이', from: '고무줄 노리' },
    { re: /닥지치기/g, to: '딱지치기', from: '닥지치기' },
    { re: /재봉툴/g, to: '재봉틀', from: '재봉툴' },
    { re: /월급뽕투/g, to: '월급봉투', from: '월급뽕투' },
    { re: /다드미질/g, to: '다듬이질', from: '다드미질' }
  ];

  /* 한글 초성·중성·종성 분해 (음운 유사도 계산용) */
  function decomposeHangul(str) {
    var out = '';
    var i, code, idx, cho, jung, jong;
    for (i = 0; i < str.length; i++) {
      code = str.charCodeAt(i);
      if (code >= 0xAC00 && code <= 0xD7A3) {
        idx = code - 0xAC00;
        cho = Math.floor(idx / 588);
        jung = Math.floor((idx % 588) / 28);
        jong = idx % 28;
        out += String.fromCharCode(0x1100 + cho) + String.fromCharCode(0x1161 + jung) + (jong ? String.fromCharCode(0x11A7 + jong) : '');
      } else {
        out += str.charAt(i);
      }
    }
    return out;
  }

  function phoneticSimilarity(a, b) {
    if (!a || !b) {
      return 0;
    }
    if (a === b) {
      return 1;
    }
    var da = decomposeHangul(a);
    var db = decomposeHangul(b);
    var maxLen = Math.max(da.length, db.length);
    if (maxLen === 0) {
      return 0;
    }
    var matches = 0;
    var i;
    var used = {};
    for (i = 0; i < da.length; i++) {
      var ch = da.charAt(i);
      var pos = db.indexOf(ch);
      while (pos !== -1 && used[pos]) {
        pos = db.indexOf(ch, pos + 1);
      }
      if (pos !== -1) {
        used[pos] = true;
        matches += 1;
      }
    }
    return matches / maxLen;
  }

  /* 같은 문장 뒷부분의 정확한 단어 문맥으로 앞부분 오인식 자동 보정 */
  function correctVoiceMisrecognition(rawText) {
    var text = String(rawText || '').replace(/\s+/g, ' ').trim();
    var corrections = [];
    if (!text) {
      return { correctedText: '', corrections: corrections };
    }

    var i, m, prev;
    /* 1단계: 한국 생활사·음식 어휘 고정 발음 보정 사전 */
    for (i = 0; i < STATIC_PHONETIC_RULES.length; i++) {
      var rule = STATIC_PHONETIC_RULES[i];
      if (rule.re.test(text)) {
        rule.re.lastIndex = 0;
        prev = text;
        text = text.replace(rule.re, rule.to);
        if (text !== prev) {
          corrections.push({ from: rule.from, to: rule.to });
        }
      }
    }

    /* 2단계: 문장 내 뒷부분 정확 어휘 기반 앞부분 음운 유사 오인식 보정
       (예: "나는란이 된장국 ... 지금도 냉이 들어간 그 된장국" -> "나는 냉이 된장국") */
    var knownInSentence = [];
    var cats = ['food', 'play', 'family', 'work', 'wisdom'];
    var c, k;
    for (c = 0; c < cats.length; c++) {
      var list = LIFE_VOCAB[cats[c]];
      for (k = 0; k < list.length; k++) {
        if (list[k].length >= 2 && list[k].indexOf(' ') === -1 && text.indexOf(list[k]) !== -1) {
          knownInSentence.push(list[k]);
        }
      }
    }

    if (knownInSentence.length > 0) {
      var tokens = text.split(' ');
      var tIdx;
      for (tIdx = 0; tIdx < tokens.length; tIdx++) {
        var tok = tokens[tIdx];
        var cleanTok = tok.replace(/[.,!?~"'()]/g, '');
        /* "나는란이" 처럼 대명사("나는/내가/우리")에 오인식 단어가 붙은 경우도 분리 검사 */
        var prefixPronoun = '';
        var tail = cleanTok;
        var pMatch = cleanTok.match(/^(나는|내가|저는|제가|우리)(.{2,4})$/);
        if (pMatch) {
          prefixPronoun = pMatch[1];
          tail = pMatch[2];
        }
        if (tail.length < 2 || tail.length > 4) {
          continue;
        }
        var alreadyKnown = false;
        for (m = 0; m < knownInSentence.length; m++) {
          if (tail === knownInSentence[m] || cleanTok.indexOf(knownInSentence[m]) !== -1) {
            alreadyKnown = true;
            break;
          }
        }
        if (alreadyKnown) {
          continue;
        }
        var commonSkip = /^(시절|그때|옛날|어릴|요즘|지금|항상|자주|매번|정말|너무|진짜|그냥|반찬|먹으|지냈|좋아|살았|있었|없었)/;
        if (commonSkip.test(tail) || /(에서|으로|으며|하며|었고|하고|이면|인데|에도|에는|까지|부터)$/.test(tail)) {
          continue;
        }
        for (m = 0; m < knownInSentence.length; m++) {
          var target = knownInSentence[m];
          if (tail.length !== target.length) {
            continue;
          }
          var shareSyllable = false;
          var sIdx;
          for (sIdx = 0; sIdx < tail.length; sIdx++) {
            if (tail.charAt(sIdx) === target.charAt(sIdx)) {
              shareSyllable = true;
              break;
            }
          }
          /* 문장 뒷부분에 target이 실제로 등장하고, 같은 길이 + 음절 일치 + 높은 음운 유사도일 때만 보정 */
          if (shareSyllable && text.lastIndexOf(target) > text.indexOf(cleanTok) && phoneticSimilarity(tail, target) >= 0.62) {
            var replaced = prefixPronoun ? (prefixPronoun + ' ' + target) : target;
            tokens[tIdx] = tok.replace(cleanTok, replaced);
            corrections.push({ from: cleanTok, to: replaced });
            break;
          }
        }
      }
      text = tokens.join(' ').replace(/\s+/g, ' ').trim();
    }

    return {
      correctedText: text,
      corrections: corrections
    };
  }

  /* 질문 텍스트 + 주차 정보로 카테고리(음식·놀이·가족·일터·지혜) 판별 */
  function detectCategory(questionText, answerText, weekNum) {
    var q = String(questionText || '');
    var a = String(answerText || '');
    var scores = { food: 0, play: 0, family: 0, work: 0, wisdom: 0 };

    if (/(음식|국|나물|간식|밥상|집밥|도시락|김장|반찬|먹던|드셨|레시피|맛집|차\s*한\s*잔)/.test(q)) {
      scores.food += 4;
    }
    if (/(놀이|구슬|고무줄|딱지|숨바꼭질|노래|라디오|옷|구두|학교|청춘|소풍|운동회|단짝|첫사랑)/.test(q)) {
      scores.play += 4;
    }
    if (/(월급|일터|일하시|돈|직업|도구|연장|고생|시련|고비|터널|위기|흉터|굳은살|아픈)/.test(q)) {
      scores.work += 4;
    }
    if (/(가족|부모님|어머니|아버지|식구|집|살림|명절|배우자|은인|고마운\s*분|인연)/.test(q)) {
      scores.family += 3;
    }
    if (/(지혜|원칙|좌우명|가훈|소망|나들이|행복|유산|축복|물려주|약속|건강|산책)/.test(q)) {
      scores.wisdom += 3;
    }

    var cats = ['food', 'play', 'family', 'work', 'wisdom'];
    var c, k;
    for (c = 0; c < cats.length; c++) {
      var list = LIFE_VOCAB[cats[c]];
      for (k = 0; k < list.length; k++) {
        if (a.indexOf(list[k]) !== -1) {
          scores[cats[c]] += (list[k].indexOf(' ') !== -1 ? 3 : 2);
        }
      }
    }

    var best = 'general';
    var bestScore = 0;
    for (c = 0; c < cats.length; c++) {
      if (scores[cats[c]] > bestScore) {
        bestScore = scores[cats[c]];
        best = cats[c];
      }
    }
    if (best === 'general') {
      var w = parseInt(weekNum, 10) || 1;
      if (w === 3 || w === 5 || w === 7) {
        best = 'work';
      } else if (w === 8 || w === 9 || w === 10) {
        best = 'wisdom';
      } else if (w === 2) {
        best = 'play';
      } else {
        best = 'family';
      }
    }
    return best;
  }

  /* 문장 전체에서 핵심 소재(복합 어휘 우선) 추출 */
  function extractHolisticEntities(text) {
    var clean = String(text || '');
    var found = [];
    var seen = {};
    var cats = ['food', 'play', 'family', 'work', 'wisdom'];
    var c, k;

    /* 1. 복합 음식 조합 우선 합성 (예: "냉이" + "된장국"이 떨어져 있어도 "냉이 된장국"으로 종합) */
    var foodMods = ['냉이', '쑥', '달래', '시래기', '김치', '콩나물', '두릅', '보리', '소고기', '미역'];
    var foodHeads = ['된장국', '된장찌개', '찌개', '나물', '무침', '국', '밥'];
    var fm, fh;
    for (fm = 0; fm < foodMods.length; fm++) {
      if (clean.indexOf(foodMods[fm]) === -1) {
        continue;
      }
      for (fh = 0; fh < foodHeads.length; fh++) {
        if (clean.indexOf(foodHeads[fh]) !== -1 && foodMods[fm] !== foodHeads[fh]) {
          var compound = foodMods[fm] + ' ' + foodHeads[fh];
          if (!seen[compound]) {
            seen[compound] = true;
            found.push({ word: compound, category: 'food', weight: 10 });
          }
          break;
        }
      }
    }

    /* 2. 전체 문장 사전 스캔 (긴 단어 우선) */
    for (c = 0; c < cats.length; c++) {
      var list = LIFE_VOCAB[cats[c]];
      for (k = 0; k < list.length; k++) {
        var term = list[k];
        if (clean.indexOf(term) !== -1 && !seen[term]) {
          /* 이미 복합어 안에 포함된 하위 단어는 중복 추가 억제 */
          var covered = false;
          var fIdx;
          for (fIdx = 0; fIdx < found.length; fIdx++) {
            if (found[fIdx].word.indexOf(term) !== -1) {
              covered = true;
              break;
            }
          }
          if (!covered) {
            seen[term] = true;
            found.push({ word: term, category: cats[c], weight: term.length >= 3 ? 6 : 4 });
          }
        }
      }
    }

    found.sort(function (a, b) {
      return b.weight - a.weight;
    });
    return found;
  }

  /* 원고 제목·요약용 핵심 단어 추출 (전체 문장 기준, 추임새 제거, 앞단어 자르기 폐기) */
  function extractKeyPhrase(answerText) {
    var corrected = correctVoiceMisrecognition(answerText).correctedText;
    var entities = extractHolisticEntities(corrected);
    if (entities.length > 0) {
      return entities[0].word;
    }

    /* 사전에 없는 고유 명사/장소/사건이라도 추임새와 조사를 제거한 뒤 문장 전체에서 가장 의미 있는 명사구 추출 */
    var stripped = corrected
      .replace(/[.,!?~"'()\[\]{}]/g, ' ')
      .replace(/^(?:응+|어+|음+|아+|글쎄|그니까|그러니까|저기|있잖아|있잖아요|아따|참말로)\s+/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!stripped) {
      return '';
    }
    var stopWords = {
      '응': 1, '어': 1, '음': 1, '아': 1, '글쎄': 1, '그니까': 1, '그러니까': 1, '저기': 1,
      '있잖아': 1, '있잖아요': 1, '그냥': 1, '정말': 1, '너무': 1, '진짜': 1, '그때': 1,
      '나는': 1, '내가': 1, '저는': 1, '제가': 1, '우리': 1, '저희': 1, '그리고': 1,
      '그래서': 1, '하지만': 1, '그런데': 1, '아주': 1, '매우': 1, '많이': 1, '항상': 1,
      '자주': 1, '지금': 1, '지금도': 1, '옛날': 1, '옛날에': 1, '어릴': 1, '어렸을': 1,
      '있었어': 1, '있었어요': 1, '했어': 1, '했어요': 1, '같아': 1, '같아요': 1, '기억': 1,
      '기억이': 1, '생각': 1, '생각이': 1, '제일': 1, '가장': 1, '조금': 1, '참': 1, '다': 1,
      '잘': 1, '좀': 1, '말이야': 1, '말이지': 1, '거기': 1, '여기': 1, '그것': 1, '이것': 1,
      '할까': 1, '뭐지': 1, '어디': 1, '근데': 1, '이제': 1, '그게': 1, '저게': 1
    };
    var particles = /(에서부터|으로부터|에서는|으로는|이라도|까지도|보다는|처럼은|하고는|이랑|랑은|에서|에게|한테|으로|부터|까지|처럼|보다|하고|이나|라도|은|는|이|가|을|를|의|에|도|만|로|와|과|랑)$/;

    var tokens = stripped.split(' ');
    var best = '';
    var i;
    for (i = 0; i < tokens.length; i++) {
      var raw = tokens[i];
      if (raw.length < 2 || stopWords[raw]) {
        continue;
      }
      var stem = raw.replace(particles, '');
      if (stem.length < 2 || stopWords[stem]) {
        continue;
      }
      if (/(했어요|했어|였어요|였어|입니다|습니다|거든요|더라|더라고|는데|지만|니까|해서|하고|좋아해|좋아|먹지|먹어|먹었|들어간|찾아가서)$/.test(stem)) {
        continue;
      }
      if (stem.length > best.length) {
        best = stem;
      }
    }
    return best;
  }

  /* 화자의 정서·행동·시간 연속성 분석 */
  function analyzeUtteranceSignals(text) {
    var s = String(text || '');
    return {
      noSideDish: /(반찬\s*없|다른\s*반찬|그거\s*하나면|김치\s*하나|소박하게|밥\s*한\s*그릇)/.test(s),
      stillNow: /(지금도|요즘도|여전히|아직도|찾아가서|사\s*먹|먹으러\s*가|가끔\s*먹|생각나|그리워)/.test(s),
      fondness: /(좋아|맛있|꿀맛|최고|제일|행복|기뻤|웃겼|재미있|신났|즐거웠|천국|좋았|사랑)/.test(s),
      togetherness: /(같이|함께|둘러앉아|나눠|퍼\s*주|챙겨|고마|따뜻|정겨|웃음)/.test(s),
      hardship: /(고생|힘들|어려웠|배고팠|배곯|새벽부터|밤늦도록|눈물|아팠|버텼|이겨|견뎠|막막|가난|서러웠)/.test(s),
      hasVerbOrPredicate: /(해|해요|했|였|었|았|먹|가|와|봐|좋|맛|살|일|놀|웃|울|있|없|돼|지라|구먼|했제|셨제|더라고|거든요|지요|네요|어요|아요|지$|다$|야$)/.test(s)
    };
  }

  /* 이해 불가·모호한 발화 감지 (정중한 되묻기 트리거 판단) */
  function shouldRequestClarification(correctedText, entities, signals, avgConfidence) {
    var stripped = String(correctedText || '')
      .replace(/[.,!?~"'()\[\]{}]/g, ' ')
      .replace(/\b(?:응+|어+|음+|아+|글쎄|그니까|그러니까|저기|있잖아|있잖아요|그냥|좀|참|뭐|할까)\b/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    /* 1. 실질 내용이 지나치게 짧고 인식된 소재·서술어도 없는 경우 */
    if (!stripped || stripped.length <= 2) {
      return true;
    }

    /* 2. 음성 인식 신뢰도가 낮고(0 < confidence < 0.55) 문맥상 알려진 소재도 없는 경우 */
    if (typeof avgConfidence === 'number' && avgConfidence > 0 && avgConfidence < 0.55 && entities.length === 0) {
      return true;
    }

    /* 3. "나는란"처럼 짧은 미등록 단편만 있고 소재·행동·서술어 단서가 전혀 없는 경우 */
    if (entities.length === 0 && stripped.length <= 7 && !signals.fondness && !signals.hardship && !signals.stillNow && !signals.togetherness) {
      return true;
    }
    if (entities.length === 0 && !signals.hasVerbOrPredicate && stripped.length <= 10) {
      return true;
    }
    return false;
  }

  /* 정중한 되묻기(Clarification) 말풍선 생성 */
  function buildClarificationBubble(role, authorCallName, category) {
    var call = authorCallName || getRoleMeta(role).defaultAuthor;
    var topicWord = '이야기';
    if (category === 'food') {
      topicWord = '음식';
    } else if (category === 'play') {
      topicWord = '놀이나 추억';
    } else if (category === 'work') {
      topicWord = '일이나 시절';
    } else if (category === 'family') {
      topicWord = '가족 이야기';
    }
    var topicPhrase = topicWord + josa(topicWord, '인지', '인지');

    if (role === 'grandchild') {
      return call + ', 방금 말씀하신 부분이 조금 흐리게 들렸어요. 혹시 어떤 ' + topicPhrase + ' 한 번만 더 천천히 들려주실 수 있어요? 😊';
    }
    if (role === 'child') {
      return call + ', 방금 말씀하신 부분이 조금 흐리게 들렸어요. 혹시 어떤 ' + topicPhrase + ' 한 번만 더 천천히 들려주실 수 있을까요? 😊';
    }
    if (role === 'future_self') {
      return '방금 기록한 내용이 조금 흐리게 적혔어요. 어떤 ' + topicPhrase + ' 한 번만 더 또렷하게 남겨 볼까요?';
    }
    return call + ', 방금 말씀하신 부분이 조금 흐리게 들렸습니다. 혹시 어떤 ' + topicPhrase + ' 한 번만 더 천천히 말씀해 주실 수 있을까요?';
  }

  /* 전체 문장 종합 요약 + 카테고리/어조 매칭 공감 응답 엔진 */
  function analyzeAndBuildResponse(options) {
    var rawText = String(options.answerText || '').trim();
    var role = options.role || 'child';
    var call = formatHonorificCall(options.authorCallName, role);
    var questionText = options.questionText || '';
    var weekNum = options.weekNum || 1;
    var avgConfidence = typeof options.avgConfidence === 'number' ? options.avgConfidence : -1;

    /* 1. 문맥 기반 발음 오인식 자동 보정 */
    var corr = correctVoiceMisrecognition(rawText);
    var correctedText = corr.correctedText;

    /* 2. 카테고리 · 핵심 소재 · 정서/행동 종합 분석 */
    var category = detectCategory(questionText, correctedText, weekNum);
    var entities = extractHolisticEntities(correctedText);
    var signals = analyzeUtteranceSignals(correctedText);

    /* 3. 이해 불가·모호한 발화 감지 시 아는 척 감동 금지 -> 정중한 되묻기 */
    if (shouldRequestClarification(correctedText, entities, signals, avgConfidence)) {
      return {
        needsClarification: true,
        correctedText: correctedText,
        corrections: corr.corrections,
        category: category,
        empathyText: buildClarificationBubble(role, call, category)
      };
    }

    var primary = entities.length > 0 ? entities[0].word : extractKeyPhrase(correctedText);
    var secondary = entities.length > 1 ? entities[1].word : '';
    var summaryText = '';

    /* 화자 정서·행동 요약 절(Clause) 조합 */
    var detailClause = '';
    if (category === 'food') {
      if (signals.noSideDish && signals.stillNow) {
        detailClause = '어릴 때 반찬 없이도 맛있게 드시고 지금도 찾아가서 드실 만큼';
      } else if (signals.stillNow) {
        detailClause = '지금도 생각이 나서 찾아 드실 만큼';
      } else if (signals.noSideDish) {
        detailClause = '다른 반찬 없이도 밥 한 그릇 뚝딱 비우실 만큼';
      } else if (signals.togetherness) {
        detailClause = '가족들과 둘러앉아 정겹게 나눠 드시던';
      }
    }

    /* 카테고리 × 역할 어조 맞춤 1~2문장 종합 요약 공감 생성 */
    if (category === 'food') {
      if (primary) {
        var objJosa = josa(primary, '을', '를');
        if (role === 'grandchild') {
          if (detailClause) {
            summaryText = call + ', ' + detailClause + ' "' + primary + '"' + objJosa + ' 정말 좋아하시는군요! 듣기만 해도 구수한 냄새가 나는 것 같아요, 저도 같이 먹으러 가고 싶어요 😊';
          } else {
            summaryText = '우와, ' + call + '! "' + primary + '" 이야기 들으니까 벌써 군침이 돌아요! 그때 맛이 얼마나 정겹고 맛있었을지 상상돼요 😊';
          }
        } else if (role === 'child') {
          if (detailClause) {
            summaryText = call + ', ' + detailClause + ' "' + primary + '"' + objJosa + ' 참 좋아하시는군요! 듣기만 해도 구수한 향기가 퍼지는 것 같아요, 다음에 꼭 같이 먹으러 가요 😊';
          } else {
            summaryText = call + ', "' + primary + '" 이야기를 들려주시니 그 시절 따뜻한 밥상 풍경이 눈앞에 그려지네요! 정말 정겹고 맛있는 기억이에요 😊';
          }
        } else if (role === 'future_self') {
          summaryText = (detailClause ? detailClause + ' 좋아하던 ' : '') + '"' + primary + '"의 맛과 온기, 오늘 이렇게 생생히 남겨 두길 참 잘했다 ✨';
        } else {
          if (detailClause) {
            summaryText = call + ', ' + detailClause + ' "' + primary + '"' + objJosa + ' 각별히 좋아하셨군요. 소박하면서도 깊은 생활의 맛이 그대로 전해집니다.';
          } else {
            summaryText = call + ', "' + primary + '"에 담긴 정겨운 식탁의 기억을 들려주셔서 감사합니다. 그날의 따뜻한 향기가 고스란히 느껴지네요.';
          }
        }
      } else {
        summaryText = role === 'chronicler'
          ? (call + ', 그 시절 맛있게 드시던 음식과 식탁의 온기가 고스란히 전해집니다.')
          : (call + ', 그때 맛있게 드셨던 음식 이야기를 들으니 저까지 입맛이 돌고 참 정겨워요 😊');
      }
    } else if (category === 'play') {
      if (primary) {
        if (role === 'grandchild') {
          summaryText = '우와, ' + call + '도 어릴 때 "' + primary + '" 하시며 신나게 노셨군요! 그때 친구들하고 웃으시던 모습이 영화처럼 그려져요 😊';
        } else if (role === 'child') {
          summaryText = call + '의 젊은 날에 "' + primary + '" 같은 즐거운 추억이 있으셨군요! 이야기하시는 동안 그때의 설렘이 그대로 전해져요 😊';
        } else {
          summaryText = call + '께서 들려주신 "' + primary + '" 시절의 생생한 추억이 참 반갑고 활기차게 다가옵니다.';
        }
      } else {
        summaryText = role === 'chronicler'
          ? (call + ', 그 시절의 풋풋하고 즐거웠던 기억이 생생하게 그려집니다.')
          : (call + ', 그때 얼마나 신나고 즐거우셨을지 목소리에서 그대로 느껴져요 😊');
      }
    } else if (category === 'work' || signals.hardship) {
      if (primary) {
        if (role === 'grandchild') {
          summaryText = call + ', "' + primary + '" 시절에 정말 땀 흘리며 열심히 살아오셨군요… ' + call + ' 덕분에 지금 우리 가족이 이렇게 든든하게 지낼 수 있는 것 같아요 💛';
        } else if (role === 'child') {
          summaryText = call + ', "' + primary + '" 이야기를 들으니 그 시절 가족을 위해 얼마나 묵묵히 애쓰셨을지 마음이 뭉클해지네요. 정말 고생 많으셨고 감사해요 💛';
        } else {
          summaryText = call + ', "' + primary + '" 시절을 묵묵히 견뎌 내신 치열한 삶의 무게가 깊이 전해집니다. 참 존경스러운 기록입니다.';
        }
      } else {
        summaryText = role === 'chronicler'
          ? (call + ', 쉽지 않았던 세월을 꿋꿋하게 버텨 내신 귀한 이야기를 들려주셔서 감사합니다.')
          : (call + ', 그 힘든 시간을 묵묵히 이겨 내신 이야기에 마음이 뭉클해져요. 그동안 정말 애쓰셨어요 💛');
      }
    } else if (category === 'wisdom') {
      if (primary) {
        var wSub = secondary ? ('"' + primary + '"과 "' + secondary + '"') : ('"' + primary + '"');
        if (role === 'grandchild') {
          summaryText = call + '께서 들려주신 ' + wSub + ' 말씀, 저도 마음속에 꼭 새겨 둘게요! 참 든든하고 따뜻한 지혜예요 💛';
        } else if (role === 'child') {
          summaryText = call + '의 삶이 담긴 ' + wSub + ' 이야기를 들으니 큰 울림이 있네요. 오래오래 기억하고 실천하며 살게요 💛';
        } else {
          summaryText = call + '께서 평생 지켜 오신 ' + wSub + '에 대한 깊은 통찰이 고스란히 전해집니다.';
        }
      } else {
        summaryText = role === 'chronicler'
          ? (call + ', 오랜 세월에서 우러나온 귀한 삶의 지혜를 나눠 주셔서 감사합니다.')
          : (call + ', 오랜 세월이 담긴 따뜻한 지혜를 들려주셔서 정말 고마워요 💛');
      }
    } else {
      /* family 및 일반 회고 */
      if (primary) {
        var pairText = secondary ? ('"' + primary + '"' + josa(primary, '과', '와') + ' "' + secondary + '"') : ('"' + primary + '"');
        if (role === 'grandchild') {
          summaryText = call + ', ' + pairText + ' 이야기 듣기만 해도 참 따뜻하고 정겨워요! ' + call + ' 목소리로 직접 들으니 훨씬 생생해요 😊';
        } else if (role === 'child') {
          summaryText = call + ', ' + pairText + '에 담긴 따뜻한 기억을 들려주시니 그 시절 우리 집 풍경이 한층 가까이 다가오네요. 귀한 이야기 나눠 주셔서 고마워요 💛';
        } else if (role === 'future_self') {
          summaryText = pairText + '의 소중한 기억, 시간이 흘러도 흐려지지 않게 오늘 잘 남겨 두었다 ✨';
        } else {
          summaryText = call + ', ' + pairText + '에 얽힌 정겨운 삶의 기억을 진솔하게 들려주셔서 감사합니다.';
        }
      } else {
        summaryText = role === 'chronicler'
          ? (call + ', 진솔하고 따뜻한 이야기를 들려주셔서 깊이 감사드립니다.')
          : (call + ', 이렇게 마음 열고 소중한 이야기를 들려주시니 정말 따뜻하고 고마워요 💛');
      }
    }

    return {
      needsClarification: false,
      correctedText: correctedText,
      corrections: corr.corrections,
      category: category,
      primaryTopic: primary,
      empathyText: summaryText
    };
  }

  /* 하위 호환 래퍼 */
  function buildEmpathyBubble(answerText, role, authorCallName, turnNumber, extraOptions) {
    var opts = extraOptions || {};
    var res = analyzeAndBuildResponse({
      answerText: answerText,
      role: role,
      authorCallName: authorCallName,
      questionText: opts.questionText || '',
      weekNum: opts.weekNum || 1,
      avgConfidence: typeof opts.avgConfidence === 'number' ? opts.avgConfidence : -1
    });
    return res.empathyText;
  }

  /* 단계 완료 후 마무리 안내 (말풍선 내부 직통 버튼과 연결 — '위쪽' 안내 완전 제거) */
  function buildCycleClosingQuestion(role, authorCallName, weekObj) {
    var call = formatHonorificCall(authorCallName, role);
    if (role === 'grandchild') {
      return call + ', 오늘 "' + weekObj.shortTitle + '" 이야기 너무너무 좋았어요! ✨ 바로 아래 버튼을 누르시면 방금 나눈 이야기가 멋진 한 편의 자서전 글로 완성돼요 😊';
    }
    if (role === 'child') {
      return call + ', 오늘 "' + weekObj.shortTitle + '" 이야기 들려주셔서 정말 감사해요 💛 바로 아래 버튼을 눌러 한 편의 자서전 글로 완성해 보세요.';
    }
    if (role === 'future_self') {
      return '오늘 나눈 "' + weekObj.shortTitle + '" 이야기가 벌써 한 편의 글이 될 만큼 차곡차곡 쌓였어! 바로 아래 버튼으로 내 자서전을 완성해 보자 ✨';
    }
    return call + ', "' + weekObj.shortTitle + '" 주제의 이야기를 훌륭하게 들려주셨습니다. 바로 아래 버튼을 눌러 한 편의 자서전 원고로 엮어 보세요.';
  }

  /* 강사 시연용 샘플 대화 (홍길동 · 시연용 손자) */
  function getDemoSampleData() {
    return {
      partnerName: '손자',
      authorName: '홍길동 할아버지',
      role: 'grandchild',
      week: 1,
      setIndex: 0,
      stageIndex: 2,
      messages: [
        {
          id: 'demo_1',
          sender: 'partner',
          kind: 'question',
          stageTag: '가벼운 기억 열기 ①',
          text: '홍길동 할아버지! 저 손자예요 😊 오늘 옛날이야기 하나만 들려주세요!\n어릴 때 집에서 먹던 음식 중에 지금도 냄새만 맡으면 딱 떠오르는 음식이 있으세요? 국이나 나물, 간식 뭐든 좋아요!',
          time: '오전 10:12'
        },
        {
          id: 'demo_2',
          sender: 'author',
          kind: 'answer',
          text: '아따, 봄날이면 어머니가 아궁이 불 때서 끓여 주시던 쑥국이랑 꽁보리밥이 제일이지라. 동네 둑길에서 호미 들고 쑥 뜯어 오면 부엌에 구수한 된장 냄새가 온 집안에 쫙 퍼졌구먼.',
          time: '오전 10:14'
        },
        {
          id: 'demo_3',
          sender: 'partner',
          kind: 'empathy',
          text: '우와, "쑥국" 이야기 듣기만 해도 눈앞에 훤히 그려지는 것 같아요! 홍길동 할아버지 목소리로 들으니까 훨씬 더 정겨워요 😊',
          time: '오전 10:14'
        },
        {
          id: 'demo_4',
          sender: 'partner',
          kind: 'question',
          stageTag: '함께한 사람과 장면 ②',
          text: '홍길동 할아버지, 저 하나 더 궁금해요! 그 음식을 주로 누가 만들어 주셨나요? 밥상에 둘러앉았을 때 집 안 분위기나 그분 표정이 어땠는지도 기억나세요?',
          time: '오전 10:14'
        },
        {
          id: 'demo_5',
          sender: 'author',
          kind: 'answer',
          text: '어머니가 새벽부터 밭매고 오셔서도 자식들 배곯을까 봐 당신은 누룽지 긁어 드시고 우리 그릇에 쑥국을 듬뿍 퍼 주셨제. 동생들하고 숟가락 부딪히며 먹던 그 밥상이 참말로 천국이었어.',
          time: '오전 10:16'
        },
        {
          id: 'demo_6',
          sender: 'partner',
          kind: 'empathy',
          text: '진짜요?! "어머니" 그런 사연이 있으셨구나… 저도 오늘 처음 알았어요. 홍길동 할아버지 이야기 진짜 재미있어요!',
          time: '오전 10:16'
        },
        {
          id: 'demo_7',
          sender: 'partner',
          kind: 'question',
          stageTag: '삶의 의미와 지혜 ③',
          text: '홍길동 할아버지, 저 하나 더 궁금해요! 세월이 흐른 지금 그 밥상을 떠올리면 어떤 마음이 드세요? 가족들과 꼭 나누고 싶은 우리 집만의 따뜻한 기억이 있을까요?',
          time: '오전 10:16'
        },
        {
          id: 'demo_8',
          sender: 'author',
          kind: 'answer',
          text: '별다른 반찬 없어도 식구끼리 마주 보고 따뜻한 국 한 그릇 나누면 그게 제일 큰 복이더라고. 너도 바쁘더라도 꼭 가족하고 밥 한 끼 천천히 챙겨 먹으며 살았으면 좋겠구나.',
          time: '오전 10:18'
        },
        {
          id: 'demo_9',
          sender: 'partner',
          kind: 'empathy',
          text: '와아… "식구" 말씀 들으니까 마음이 괜히 따뜻해져요. 홍길동 할아버지께 이런 귀한 기억이 있으셨다니 너무 좋아요 💛',
          time: '오전 10:18'
        }
      ]
    };
  }

  function getWeekByNumber(weekNum) {
    var num = parseInt(weekNum, 10) || 1;
    var i;
    for (i = 0; i < WEEKS.length; i++) {
      if (WEEKS[i].week === num) {
        return WEEKS[i];
      }
    }
    return WEEKS[0];
  }

  global.KGAB_FAMILY_DATA = {
    WEEKS: WEEKS,
    ROLE_DROPDOWN_PRESETS: ROLE_DROPDOWN_PRESETS,
    getRoleDropdownPreset: getRoleDropdownPreset,
    hasBatchim: hasBatchim,
    josa: josa,
    attachJosa: attachJosa,
    detectRoleFromName: detectRoleFromName,
    getRoleMeta: getRoleMeta,
    getWeekByNumber: getWeekByNumber,
    formatHonorificCall: formatHonorificCall,
    formatQuestionByRole: formatQuestionByRole,
    extractKeyPhrase: extractKeyPhrase,
    correctVoiceMisrecognition: correctVoiceMisrecognition,
    analyzeAndBuildResponse: analyzeAndBuildResponse,
    buildEmpathyBubble: buildEmpathyBubble,
    buildCycleClosingQuestion: buildCycleClosingQuestion,
    getDemoSampleData: getDemoSampleData
  };
})(window);
