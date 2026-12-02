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
        defaultPartner: '손주',
        defaultAuthor: '할머니',
        placeholderPartner: '예: 손자 민준이, 손녀 수아',
        placeholderAuthor: '예: 할머니, 할아버지'
      },
      child: {
        role: 'child',
        emoji: '👩',
        badge: '다정한 자녀 말투',
        defaultPartner: '자녀',
        defaultAuthor: '어머니',
        placeholderPartner: '예: 아들 장정업, 큰딸 예지',
        placeholderAuthor: '예: 어머니, 아버지, 엄마'
      },
      chronicler: {
        role: 'chronicler',
        emoji: '📖',
        badge: '정중한 기록가 말투',
        defaultPartner: '다정한 기록가',
        defaultAuthor: '저자님',
        placeholderPartner: '예: 다정한 기록가, 인생 인터뷰어',
        placeholderAuthor: '예: 저자님, 홍길동 선생님'
      },
      future_self: {
        role: 'future_self',
        emoji: '✨',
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

  /* 관계별 질문 말투 어투 변환 (받침 조사 자동 보정) */
  function formatQuestionByRole(coreText, role, authorCallName, partnerName, isFirstGreeting) {
    var call = authorCallName || getRoleMeta(role).defaultAuthor;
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

  /* 답변에서 핵심 단어 추출 (공감 맞장구 인용용) */
  function extractKeyPhrase(answerText) {
    var text = String(answerText || '').replace(/[.,!?~"'()\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!text) {
      return '';
    }
    var stopWords = {
      '그냥': 1, '정말': 1, '너무': 1, '진짜': 1, '그때': 1, '나는': 1, '내가': 1,
      '우리': 1, '저희': 1, '그리고': 1, '그래서': 1, '하지만': 1, '그런데': 1,
      '아주': 1, '매우': 1, '많이': 1, '항상': 1, '자주': 1, '지금': 1, '옛날': 1,
      '옛날에': 1, '어릴': 1, '어렸을': 1, '있었어': 1, '있었어요': 1, '했어': 1,
      '했어요': 1, '같아': 1, '같아요': 1, '기억': 1, '기억이': 1, '생각': 1,
      '생각이': 1, '제일': 1, '가장': 1, '조금': 1, '참': 1, '다': 1, '잘': 1, '좀': 1
    };
    var particles = /(에서부터|으로부터|에서는|으로는|이라도|까지도|보다는|처럼은|하고는|이랑|랑은|에서|에게|한테|으로|부터|까지|처럼|보다|하고|이나|라도|은|는|이|가|을|를|의|에|도|만|로|와|과|랑)$/;

    var tokens = text.split(' ');
    var candidates = [];
    var i;
    for (i = 0; i < tokens.length; i++) {
      var raw = tokens[i];
      if (raw.length < 2) {
        continue;
      }
      if (stopWords[raw]) {
        continue;
      }
      var stem = raw.replace(particles, '');
      if (stem.length < 2) {
        stem = raw;
      }
      if (stopWords[stem]) {
        continue;
      }
      /* 서술어 어미로 끝나는 긴 동사보다는 명사·구체어 우선 */
      if (/(했어요|했어|였어요|였어|입니다|습니다|거든요|더라|더라고|는데|지만|니까|해서|하고)$/.test(stem)) {
        continue;
      }
      candidates.push(stem);
    }

    if (candidates.length > 0) {
      return candidates[0];
    }
    /* 후보가 없으면 짧은 어절 하나라도 추출 */
    for (i = 0; i < tokens.length; i++) {
      if (tokens[i].length >= 2 && !stopWords[tokens[i]]) {
        return tokens[i].slice(0, 10);
      }
    }
    return text.slice(0, 10);
  }

  /* 답변 속 핵심 단어를 인용한 따뜻한 공감 맞장구 생성 */
  function buildEmpathyBubble(answerText, role, authorCallName, turnNumber) {
    var call = authorCallName || getRoleMeta(role).defaultAuthor;
    var key = extractKeyPhrase(answerText);
    var idx = (turnNumber || 0) % 3;

    if (role === 'grandchild') {
      if (key) {
        if (idx === 0) {
          return '우와, "' + key + '" 이야기 듣기만 해도 눈앞에 훤히 그려지는 것 같아요! ' + call + ' 목소리로 들으니까 훨씬 더 정겨워요 😊';
        }
        if (idx === 1) {
          return '진짜요?! "' + key + '" 그런 사연이 있으셨구나… 저도 오늘 처음 알았어요. ' + call + ' 이야기 진짜 재미있어요!';
        }
        return '와아… "' + key + '" 말씀 들으니까 마음이 괜히 따뜻해져요. ' + call + '께 이런 귀한 기억이 있으셨다니 너무 좋아요 💛';
      }
      return '우와, ' + call + ' 이야기 들으니까 영화 한 편 보는 것 같아요! 참 따뜻하고 좋아요 😊';
    }

    if (role === 'child') {
      if (key) {
        if (idx === 0) {
          return call + ', "' + key + '" 이야기를 이렇게 들려주시니 제 마음도 뭉클하네요. 그때 얼마나 애쓰셨을지 눈에 선해요 💛';
        }
        if (idx === 1) {
          return '아, "' + key + '"… ' + call + '께서 그런 기억을 품고 계셨군요. 바쁘다는 핑계로 진작 못 여쭤봐서 죄송하고 또 감사해요.';
        }
        return '"' + key + '" 말씀을 들으니 ' + call + '의 그 시절이 한층 가까이 다가오는 것 같아요. 귀한 이야기 나눠 주셔서 고마워요.';
      }
      return call + ', 이렇게 마음 열고 들려주시니 정말 따뜻하고 감사해요 💛';
    }

    if (role === 'future_self') {
      if (key) {
        return '"' + key + '"… 이 기억은 시간이 흘러도 절대 흐려지지 않았으면 좋겠어. 오늘 이렇게 남겨 두길 정말 잘했다 ✨';
      }
      return '오늘 꺼내어 놓은 이 솔직한 마음, 오래오래 소중히 간직할게 ✨';
    }

    /* chronicler */
    if (key) {
      if (idx === 0) {
        return call + ', "' + key + '"에 얽힌 참 귀한 기억을 꺼내어 주셨습니다. 생생한 생활의 온기가 고스란히 전해지네요.';
      }
      if (idx === 1) {
        return '"' + key + '" 이야기를 들으니 그 시절의 공기와 정서가 그대로 살아나는 듯합니다. 정말 소중한 기록입니다.';
      }
      return call + '께서 들려주신 "' + key + '" 이야기가 한 편의 따뜻한 수필처럼 마음에 남습니다.';
    }
    return call + ', 진솔하고 따뜻한 이야기를 들려주셔서 깊이 감사드립니다.';
  }

  /* 단계 완료 후 마무리 안내 + 계속 대화 유도 */
  function buildCycleClosingQuestion(role, authorCallName, weekObj) {
    var call = authorCallName || getRoleMeta(role).defaultAuthor;
    if (role === 'grandchild') {
      return call + ', 오늘 "' + weekObj.shortTitle + '" 이야기 너무너무 좋았어요! ✨ 위에 있는 [📖 오늘 대화 한 편의 글로 엮기] 버튼을 누르면 방금 나눈 이야기가 멋진 글로 변신한대요! 혹시 더 들려주고 싶은 이야기가 있으면 여기서 계속 말씀해 주셔도 돼요 😊';
    }
    if (role === 'child') {
      return call + ', 오늘 "' + weekObj.shortTitle + '" 이야기 들려주셔서 정말 감사해요 💛 지금 바로 위쪽의 [📖 오늘 대화 한 편의 글로 엮기]를 눌러 한 편의 자서전 글로 완성해 보셔도 좋고, 떠오르는 이야기가 더 있으시면 편하게 이어서 들려주세요.';
    }
    if (role === 'future_self') {
      return '오늘 나눈 "' + weekObj.shortTitle + '" 이야기가 벌써 한 편의 글이 될 만큼 차곡차곡 쌓였어! 위쪽 [📖 오늘 대화 한 편의 글로 엮기]로 정리해 보거나, 떠오르는 기억을 조금 더 적어 봐도 좋아.';
    }
    return call + ', "' + weekObj.shortTitle + '" 주제의 3단계 대화를 훌륭하게 채워 주셨습니다. 상단의 [📖 오늘 대화 한 편의 글로 엮기] 버튼을 눌러 1인칭 자서전 원고로 엮어 보시거나, 다른 쉬운 질문으로 이야기를 더 이어가실 수 있습니다.';
  }

  /* 강사 시연용 샘플 대화 (홍길동 & 손자 민준이) */
  function getDemoSampleData() {
    return {
      partnerName: '손자 민준이',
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
          text: '홍길동 할아버지! 저 손자 민준이예요 😊 오늘 옛날이야기 하나만 들려주세요!\n어릴 때 집에서 먹던 음식 중에 지금도 냄새만 맡으면 딱 떠오르는 음식이 있으세요? 국이나 나물, 간식 뭐든 좋아요!',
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
          text: '별다른 반찬 없어도 식구끼리 마주 보고 따뜻한 국 한 그릇 나누면 그게 제일 큰 복이더라고. 민준이 너도 바쁘더라도 꼭 가족하고 밥 한 끼 천천히 챙겨 먹으며 살았으면 좋겠구나.',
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
    hasBatchim: hasBatchim,
    josa: josa,
    detectRoleFromName: detectRoleFromName,
    getRoleMeta: getRoleMeta,
    getWeekByNumber: getWeekByNumber,
    formatQuestionByRole: formatQuestionByRole,
    extractKeyPhrase: extractKeyPhrase,
    buildEmpathyBubble: buildEmpathyBubble,
    buildCycleClosingQuestion: buildCycleClosingQuestion,
    getDemoSampleData: getDemoSampleData
  };
})(window);
