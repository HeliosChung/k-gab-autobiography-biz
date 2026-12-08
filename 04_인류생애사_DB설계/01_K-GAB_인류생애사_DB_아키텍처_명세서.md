# K-GAB 인류생애사 비식별 DB 아키텍처 명세서

> **문서 버전**: v1.0 (표준 설계 확정본)  
> **적용 범위**: `K-GAB` 통합 플랫폼 MVP, B2G 공공도서관·복지관 생애사 아카이빙, 사단법인 K-GAB 인생회고인증원 연구 DB  
> **기준 문서**: `.agents/rules/project_vision.md`, `01_기존원고_교안`(출판 편제 명세서 · 비즈니스모델 및 자격체계 · 창업자 역량 및 비전), `02_정부지원_사업계획서`(PSST 마스터 초안)  
> **연동 스키마**: [02_k_gab_life_history_schema.sql](file:///G:/내%20드라이브/00_EBC_자동화_워크스페이스/k-gab-autobiography-biz/04_인류생애사_DB설계/02_k_gab_life_history_schema.sql)

---

## 0. 설계 목적 및 트라이앵글 데이터 거버넌스

### 0.1 설계 목적
본 명세서는 제임스 비렌(James E. Birren)의 GAB 이론과 스마트폰 음성 구술(STT)·생성형 AI(**`지능형 서기(Intelligent Scribe)`**)를 통해 생산된 개인의 생애사 원고(**공백 포함 1,200~1,500자 유연 범위**)를 적법하게 비식별화하여, **[활동(Activity) · 사고(Cognition) · 행동(Behavior) · 심리(Psychology) · 시대적 맥락(Macro-Context)]의 5차원 인류 발전 데이터 자산**으로 축적·활용하기 위한 표준 데이터베이스 아키텍처를 정의한다.

### 0.2 영리·비영리 투트랙 트라이앵글 데이터 거버넌스
데이터의 수집·기술 운영과 윤리 심사·공익 개방을 분리하여 정부지원 심사 및 공공기관(B2G) 도입 시 최고 수준의 신뢰성을 확보한다.

| 주체 | 데이터 거버넌스 역할 | 핵심 책임 및 통제 권한 |
| :--- | :--- | :--- |
| **시니어리부트팩토리**<br>*(이비씨에듀 · 도서출판 리부트북스)* | **데이터 처리·기술 운영자**<br>*(Data Processor)* | STT·`지능형 서기` 비학습(ZDR) API 게이트웨이 운영, PII 자동 탐지·가명화 파이프라인, POD·ePub3 조판, 6개월 미동의 원천 자료 파기 자동화 |
| **K-GAB 인생회고인증원**<br>*(사단법인)* | **윤리·품질·연구 개방 승인자**<br>*(Governance Controller)* | 윤리강령 5조 및 부록 B-1/B-2/B-3 규정 관리, `AI 학습 데이터 비학습 설정 전수 점검` 감사, 비식별 연구 DB 외부 학술·정책 개방 승인 |
| **리부터스 클럽**<br>*(Rebooters Club)* | **생애사 채록·공익 확산 생태계**<br>*(Community Steward)* | 10주 수료생·강사의 자발적 구술 아카이브 기증 확산, 공공도서관 향토 생활사 기증 연계, 후속 기수 멘토링 및 생활사 지속 축적 |

---

## 1. 4계층 데이터 파이프라인 아키텍처

K-GAB 인류생애사 DB는 **원천 구술 영역(휘발성·최소 수집)**과 **비식별 공익 아카이브 영역(영구 자산)**을 물리적·논리적으로 엄격히 분리하는 4계층 파이프라인으로 구성된다.

```mermaid
flowchart LR
    subgraph L1["1계층: 수집·동의 게이트 (Collection & Consent Gate)"]
        A1["120분 현장 수업 (3:7 황금률)<br/>스마트폰 STT 2인 1조 핑퐁 구술"]
        A2["부록 B-2 전자 동의서 &<br/>AI 학습 데이터 비학습 설정 전수 점검"]
        A3["지능형 서기 평준화 (1,200~1,500자)<br/>빨간 펜 3단어 수술 (Mastery)"]
        A1 --> A2 --> A3
    end

    subgraph L2["2계층: 비식별·가명화 엔진 (De-identification Engine)"]
        B1["실시간 PII 탐지·마스킹<br/>(실명·연락처·주소·병력)"]
        B2["코호트 일반화 (k-익명성)<br/>출생 5년 구간 · 광역 권역 코드"]
        B3["미동의 원천 음성/초고<br/>180일(6개월) 자동 파기 TTL"]
        B1 --> B2 --> B3
    end

    subgraph L3["3계층: 5차원 온톨로지 태깅 (5D Ontology Tagging)"]
        C1["5차원 구조화 벡터 추출<br/>활동 · 사고 · 행동 · 심리 · 시대맥락"]
        C2["최소 데이터 3요소 & 오감 앵커<br/>Fact · Sensory · Emotion 매핑"]
        C3["한국인 고유 정서 지수화<br/>효(孝) · 정(情) · 한(恨) · 회복탄력성"]
        C1 --> C2 --> C3
    end

    subgraph L4["4계층: 연구·공익 아카이브 (Living Archive & Research DB)"]
        D1["공공도서관 향토 생활사<br/>(PUBLIC_LIBRARY)"]
        D2["학술·정책 코호트 분석 DB<br/>(RESEARCH_ARCHIVE)"]
        D3["시니어 도메인 특화 지식 DB<br/>(인류 지혜 도서관)"]
    end

    L1 --> L2 --> L3 --> L4
```

### 계층별 상세 기술 명세
1. **1계층 — 수집·동의 게이트 (`TB_CONSENT_LEDGER` 연동)**
   - **현장 완결 수집**: `3:7 황금률(설명 35분, 실습 70분)` 수업 내 2인 1조 시간차 핑퐁 구술로 매주 1편의 구술 원천을 채록한다.
   - **사전 비학습 강제**: `AI 학습 데이터 비학습 설정 전수 점검`(`ai_non_training_verified = TRUE`)이 완료되지 않으면 다음 파이프라인 호출을 시스템 레벨에서 차단한다.
   - **주체적 소유권(Mastery) 검증**: `지능형 서기`가 **공백 포함 1,200~1,500자(유연 범위)**로 평준화한 초고에 대해 참여자가 **‘빨간 펜 3단어 수술’**(`redpen_edit_count >= 3`)을 완료해야 최종 완성 원고로 승격한다.
2. **2계층 — 비식별·가명화 엔진 (Privacy-by-Design)**
   - **직접 식별자 원천 분리**: 성명, 주민등록번호, 전화번호, 상세 주소, 가족 실명 등은 아카이브 테이블에 절대 저장하지 않고, 단방향 해시 토큰(`participant_pseudo_id`)으로만 익명 참조한다.
   - **준식별자 일반화(k-익명성 확보)**: 출생 연도는 **5년 단위 출생 코호트**(예: `1945-1949`, `1950-1954`)로, 거주·경험 지역은 **광역 시도 단위**(예: `KR-11 서울`, `KR-44 충남`)로 일반화한다.
   - **가족사 명예훼손 예방 가명화**: 본문 내 타인 실명은 관계 역할 코드(예: `[큰오빠]`, `[옆집_이웃A]`)로 치환하며, 부록 B-3 최종 공개 범위 자가 확인표 통과 여부를 DB 트리거로 강제 검증한다.
3. **3계층 — 5차원 온톨로지 태깅 (`TB_LIFE_5D_VECTOR`, `TB_SENSORY_ANCHOR`, `TB_MACRO_CONTEXT`)**
   - 비식별 완성 수필과 **최소 데이터 3요소(`Fact–Sensory–Emotion`)**를 기반으로 ① 활동(Activity), ② 사고(Cognition), ③ 행동(Behavior), ④ 심리(Psychology), ⑤ 시대적 맥락(Macro-Context)의 5차원 구조화 데이터를 추출한다.
   - 한국인의 고유 정서 지표(**효·정·한**) 및 에릭슨·비렌 기반 **자아통합감(Ego Integrity)**·**회복탄력성(Resilience)** 점수를 정량화하고, 오감(시각·청각·후각·미각·촉각) 기억 앵커를 별도 인덱싱한다.
4. **4계층 — 연구·공익 아카이브 (Living Archive & Research Layer)**
   - PostgreSQL / Supabase 기반의 관계형 + JSONB 하이브리드 스키마와 분석 뷰(`VW_COHORT_5D_SUMMARY`, `VW_SENSORY_ERA_ARCHIVE`)를 통해 공공도서관, 대학·국책연구원, 지자체 정책 부서에 역할 기반 접근제어(RLS)로 안전하게 개방한다.

---

## 2. 개인정보보호법 및 AI 비학습(Zero-Retention) 준수 프로토콜

### 2.1 이중 데이터 거버넌스 원칙 (외부 AI 비학습 × 공익 아카이브 양립)
정부지원사업 심사 및 공공기관 도입 시 핵심 검증 대상인 **“AI 비학습 원칙과 생애사 DB 축적의 법적·윤리적 정합성”**을 아래의 이중 통제 체계로 완벽히 보장한다.

| 구분 | 통제 대상 | 적용 원칙 및 기술적 강제 수단 | 법적·규정 근거 |
| :--- | :--- | :--- | :--- |
| **1차 통제<br>(외부 상용 AI 구간)** | STT 음성, 구술 초고, 프롬프트 입출력 | • 기업용 **Zero Data Retention(ZDR) / Opt-out** 전용 API만 허용<br>• 현장 기기별 **`AI 학습 데이터 비학습 설정 전수 점검`** 체크 로그 필수 기록<br>• 외부 AI 사업자의 모델 재학습 100% 차단 | 부록 B-1 (참여자 기본 권리 보호 가이드), 윤리강령 제3·5조 |
| **2차 통제<br>(자체 공익 아카이브)** | 최종 완성 수필(1,200~1,500자) 및 5차원 구조화 지표 | • **부록 B-2 4대 선택 동의** 중 해당 목적 명시적 동의 시에만 적재<br>• **부록 B-3 최종 공개 범위 자가 확인표** 서명 + `pii_deidentified = TRUE` DB 트리거 검증<br>• 개인 식별자 제거 및 5년 코호트·광역 지역 일반화(가명처리) | 개인정보보호법 제15·17·28조의2(가명정보 특례), 부록 B-2/B-3 |

### 2.2 부록 B-2 4대 선택 동의 및 부록 B-3 최종 공개 범위 매트릭스
- **부록 B-2 4대 선택 동의 컬럼 (`TB_CONSENT_LEDGER`)**:
  1. `consent_research_db`: 초고령사회 학술·정책 연구용 비식별 5차원 DB 적재 동의
  2. `consent_public_library`: 지역 공공도서관·지자체 향토 생활사 아카이브 영구 기증 동의
  3. `consent_domain_ai_kb`: 비식별 한국 시니어 도메인 지식 베이스(인문·정서 연구용) 활용 동의
  4. `consent_club_showcase`: 리부터스 클럽 낭독회·출판기념회·공익 보도 발췌 활용 동의
- **부록 B-3 최종 공개 범위 등급 (`publication_scope`)**:
  - `PRIVATE_ONLY`: 개인·가족 소장용 POD만 제작 (외부 아카이브 적재 불가)
  - `FAMILY_POD`: 가족·지인 배포용 POD + ePub3 (연구 DB는 별도 비식별 동의 시에만 허용)
  - `PUBLIC_LIBRARY`: 공공도서관 영구 기증 및 향토 기록 열람 허용
  - `RESEARCH_ARCHIVE`: 공공도서관 기증 + 비식별 5차원 학술·인류 발전 DB 전면 적재 허용
- **미동의 원천 자료 6개월(180일) 자동 파기 프로토콜**:
  - `TB_CONSENT_LEDGER.retention_expire_at`은 동의일 기준 **+180일**로 자동 산정된다.
  - 연구·아카이브 미동의 또는 동의 철회(`withdrawn_at IS NOT NULL`) 건의 원천 음성 파일·미가공 STT 초고는 `fn_purge_expired_unconsented_raw_data()` 배치 함수(Supabase `pg_cron` 일일 실행)를 통해 자동 영구 파기(`raw_data_purged_at` 기록)된다.

---

## 3. 5대 핵심 테이블 상세 정의서 및 ERD

### 3.1 논리·물리 ERD (Entity-Relationship Diagram)

```mermaid
erDiagram
    TB_CONSENT_LEDGER ||--o{ TB_LIFE_NARRATIVE : "governs (1:N)"
    TB_MACRO_CONTEXT ||--o{ TB_LIFE_NARRATIVE : "contextualizes (1:N)"
    TB_LIFE_NARRATIVE ||--|| TB_LIFE_5D_VECTOR : "structures_into (1:1)"
    TB_LIFE_NARRATIVE ||--o{ TB_SENSORY_ANCHOR : "extracts_anchors (1:N)"
    TB_MACRO_CONTEXT ||--o{ TB_LIFE_5D_VECTOR : "links_era (1:N)"

    TB_CONSENT_LEDGER {
        uuid consent_id PK
        varchar participant_pseudo_id UK
        varchar birth_cohort_5yr
        varchar region_code
        boolean ai_non_training_verified
        boolean consent_research_db
        boolean consent_public_library
        boolean consent_domain_ai_kb
        boolean consent_club_showcase
        boolean appendix_b3_confirmed
        varchar publication_scope
        timestamptz retention_expire_at
        timestamptz raw_data_purged_at
    }

    TB_MACRO_CONTEXT {
        varchar macro_context_code PK
        varchar era_group
        varchar event_name_ko
        int start_year
        int end_year
        varchar historical_domain
        text macro_summary
    }

    TB_LIFE_NARRATIVE {
        uuid narrative_id PK
        uuid consent_id FK
        varchar macro_context_code FK
        smallint week_no
        varchar block_code
        varchar essay_title
        text normalized_body
        int char_count_incl_space
        boolean is_standard_length
        smallint redpen_edit_count
        jsonb redpen_diff_log
        text raw_stone_excerpt
        boolean pii_deidentified
        varchar archive_status
    }

    TB_LIFE_5D_VECTOR {
        uuid vector_id PK
        uuid narrative_id FK
        varchar macro_context_code FK
        jsonb activity_dim
        jsonb cognition_dim
        jsonb behavior_dim
        jsonb psychology_dim
        jsonb macro_impact_dim
        jsonb korean_ethos_scores
        numeric ego_integrity_score
        numeric resilience_score
        varchar sentiment_polarity
    }

    TB_SENSORY_ANCHOR {
        uuid anchor_id PK
        uuid narrative_id FK
        varchar sense_channel
        text fact_element
        text sensory_detail
        text emotion_element
        varchar trigger_keyword
        smallint vividness_score
    }
```

---

### 3.2 테이블별 상세 컬럼 정의서

#### ① `TB_CONSENT_LEDGER` (참여자 비식별 프로필 및 부록 B-2/B-3 동의·파기 원장)
> **역할**: 모든 생애사 기록의 적법성·비학습 점검·공개 범위·6개월 파기 수명을 통제하는 최상위 거버넌스 원장

| 컬럼명 | 데이터 타입 | 제약조건 | 비식별 처리 규칙 및 K-GAB 매핑 |
| :--- | :--- | :--- | :--- |
| `consent_id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | 동의 원장 고유 식별자 |
| `participant_pseudo_id` | `VARCHAR(64)` | `UNIQUE, NOT NULL` | SHA-256 솔트 해시 기반 가명 ID (실명·연락처 저장 원천 배제) |
| `birth_cohort_5yr` | `VARCHAR(12)` | `NOT NULL` | k-익명성 5세 단위 출생 코호트 (예: `1945-1949`, `1950-1954`) |
| `gender_code` | `VARCHAR(10)` | `CHECK IN ('F','M','N')` | 성별 일반화 코드 (`N`: 미응답/비공개) |
| `region_code` | `VARCHAR(16)` | `NOT NULL` | 광역 시도 단위 코드 (예: `KR-11`, `KR-41` — 시군구 이하 상세 주소 제외) |
| `program_org_type` | `VARCHAR(24)` | `NOT NULL` | 참여 거점 유형 (`LIBRARY`, `WELFARE`, `SENIOR_CLUB`, `LIFELONG_EDU`, `B2C_OPEN`) |
| `ai_non_training_verified` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | **`AI 학습 데이터 비학습 설정 전수 점검`** 완료 여부 (부록 B-1 필수) |
| `consent_basic_program` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | 10주 교육·1인 1권 POD 기본 동의 (부록 B-2 기본) |
| `consent_research_db` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | 선택 동의 ①: 비식별 5차원 연구 DB 적재 동의 (부록 B-2) |
| `consent_public_library` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | 선택 동의 ②: 공공도서관 향토 생활사 영구 기증 동의 (부록 B-2) |
| `consent_domain_ai_kb` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | 선택 동의 ③: 시니어 도메인 특화 지식 DB 활용 동의 (부록 B-2) |
| `consent_club_showcase` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | 선택 동의 ④: 리부터스 클럽 낭독회·홍보 발췌 동의 (부록 B-2) |
| `appendix_b3_confirmed` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | **부록 B-3** 1인 1권 실물 출판 전 최종 공개 범위 자가 확인표 서명 여부 |
| `publication_scope` | `kgab_pub_scope` | `NOT NULL, DEFAULT 'PRIVATE_ONLY'` | 최종 공개 등급 (`PRIVATE_ONLY`, `FAMILY_POD`, `PUBLIC_LIBRARY`, `RESEARCH_ARCHIVE`) |
| `consented_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | 전자 동의 일시 |
| `retention_expire_at` | `TIMESTAMPTZ` | `NOT NULL` | 미동의 원천 음성/초고 **6개월(180일) 파기 예정일** (`consented_at + 180 days`) |
| `withdrawn_at` | `TIMESTAMPTZ` | `NULL` | 참여자 동의 철회 일시 (입력 즉시 아카이브 비공개 전환 대상) |
| `raw_data_purged_at` | `TIMESTAMPTZ` | `NULL` | 원천 음성·미가공 STT 자동 파기 완료 감사 타임스탬프 |

---

#### ② `TB_MACRO_CONTEXT` (대한민국 근현대사 거시 시대 맥락 마스터)
> **역할**: 개인의 미시사(Micro-history)를 국가·인류 거시사(Macro-history) 타임라인과 교차 분석하기 위한 표준 시대 코드 테이블

| 컬럼명 | 데이터 타입 | 제약조건 | 비식별 처리 규칙 및 K-GAB 매핑 |
| :--- | :--- | :--- | :--- |
| `macro_context_code` | `VARCHAR(32)` | `PK` | 표준 시대 코드 (예: `KR_1950_WAR`, `KR_1970_IND_FACTORY`, `KR_1997_IMF`) |
| `era_group` | `VARCHAR(40)` | `NOT NULL` | 대분류 시대권 (`해방·전쟁기`, `산업화·개발기`, `민주화·전환기`, `위기·디지털기`, `초고령·AI기`) |
| `event_name_ko` | `VARCHAR(120)` | `NOT NULL` | 한국 근현대사 핵심 사건·생활상 명칭 |
| `start_year` / `end_year` | `SMALLINT` | `NOT NULL` | 사건 시작·종료 연도 (코호트 연대기 교차 조인 키) |
| `historical_domain` | `VARCHAR(30)` | `NOT NULL` | 주요 영향 영역 (`WAR_DISPLACEMENT`, `INDUSTRIAL_LABOR`, `RURAL_MODERNIZATION`, `FINANCIAL_CRISIS`, `FAMILY_CARE`, `DIGITAL_SHIFT`) |
| `macro_summary` | `TEXT` | `NOT NULL` | 거시 역사적 배경 및 생활사 맥락 설명 |
| `key_social_themes` | `TEXT[]` | `NOT NULL` | 대표 생활사 키워드 배열 (예: `{'구로공단','잔업','월급봉투','산동네'}`) |

---

#### ③ `TB_LIFE_NARRATIVE` (비식별 생애사 본문 및 K-GAB 10주 커리큘럼 매핑 테이블)
> **역할**: `지능형 서기` 평준화 수필(**공백 포함 1,200~1,500자**), ‘빨간 펜 3단어 수술’ 편집권 증빙, `30초 원석 낭독` 발췌를 저장하는 핵심 원고 테이블

| 컬럼명 | 데이터 타입 | 제약조건 | 비식별 처리 규칙 및 K-GAB 매핑 |
| :--- | :--- | :--- | :--- |
| `narrative_id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | 생애사 에세이 고유 ID |
| `consent_id` | `UUID` | `FK -> TB_CONSENT_LEDGER` | 참여자 동의 원장 참조 (동의·비학습 검증 필수) |
| `macro_context_code` | `VARCHAR(32)` | `FK -> TB_MACRO_CONTEXT` | 본문 배경이 되는 핵심 거시 시대 코드 |
| `week_no` | `SMALLINT` | `NOT NULL, CHECK (1..10)` | K-GAB 10주 마스터 커리큘럼 주차 (`제5장 1주차 ~ 제14장 10주차`) |
| `block_code` | `VARCHAR(24)` | `NOT NULL` | 4대 블록 코드 (`B1_FOUNDATION`, `B2_DEEPENING`, `B3_HEALING`, `B4_COMPLETION`) |
| `theme_title_ko` | `VARCHAR(100)` | `NOT NULL` | K-GAB 공식 주차 테마명 (예: `땀과 결실: 치열하게 일구어낸 내 삶의 무게`) |
| `life_stage_code` | `VARCHAR(24)` | `NOT NULL` | 회고 대상 생애 주기 (`CHILDHOOD`, `YOUTH`, `ADULTHOOD`, `MIDLIFE`, `LATER_LIFE`) |
| `event_decade` | `SMALLINT` | `CHECK (1930..2030)` | 사건 발생 연대 10년 단위 일반화 (예: `1970`, `1990`) |
| `essay_title` | `VARCHAR(160)` | `NOT NULL` | 비식별 완성 수필 제목 |
| `normalized_body` | `TEXT` | `NOT NULL` | **가명화·비식별화 완료** 수필 본문 (실명·연락처 치환 완료본만 저장) |
| `char_count_incl_space` | `INTEGER` | `NOT NULL, CHECK (>0)` | 공백 포함 글자 수 (자동 계산 또는 애플리케이션 산출값) |
| `is_standard_length` | `BOOLEAN` | `GENERATED ALWAYS AS (char_count_incl_space BETWEEN 1200 AND 1500) STORED` | **공백 포함 1,200~1,500자(유연 범위)** 표준 규격 충족 여부 자동 판정 |
| `redpen_edit_count` | `SMALLINT` | `NOT NULL, DEFAULT 0` | **‘빨간 펜 3단어 수술’** 수행 횟수 (3회 이상 시 `mastery_certified = TRUE`) |
| `mastery_certified` | `BOOLEAN` | `GENERATED ALWAYS AS (redpen_edit_count >= 3) STORED` | 저자 주체적 소유권(Mastery) 기술 증빙 플래그 |
| `redpen_diff_log` | `JSONB` | `NOT NULL, DEFAULT '[]'` | 기계 문장 → 육성 단어 치환 이력 (`[{"from":"노동의","to":"뼈 빠지게 일한"}]`) |
| `raw_stone_excerpt` | `TEXT` | `NULL` | **`30초 원석(Raw Stone) 낭독`** 핵심 발췌 문장 (1~2문장) |
| `pii_deidentified` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | PII 탐지·가명화 필터 통과 확인 플래그 |
| `archive_status` | `kgab_archive_status` | `NOT NULL, DEFAULT 'DRAFT'` | 아카이브 상태 (`DRAFT`, `POD_READY`, `PUBLIC_LIBRARY`, `RESEARCH_ARCHIVE`, `PURGED`) |

---

#### ④ `TB_LIFE_5D_VECTOR` (5차원 인류 발전 구조화 데이터 테이블)
> **역할**: 비식별 생애사 본문에서 **[활동 · 사고 · 행동 · 심리 · 시대적 맥락]** 5차원 정형화 속성 및 한국인 정서(`효·정·한`) 지표를 저장

| 컬럼명 | 데이터 타입 | 제약조건 | 비식별 처리 규칙 및 K-GAB 매핑 |
| :--- | :--- | :--- | :--- |
| `vector_id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | 5차원 구조화 레코드 ID |
| `narrative_id` | `UUID` | `UNIQUE, FK -> TB_LIFE_NARRATIVE` | 원고 1편당 1개 5차원 프로파일 1:1 매핑 |
| `macro_context_code` | `VARCHAR(32)` | `FK -> TB_MACRO_CONTEXT` | 시대적 맥락 빠른 코호트 조인용 외래키 |
| `activity_dim` | `JSONB` | `NOT NULL` | **① 활동 차원**: 생업·가사·돌봄·여가·사회참여 유형 및 도구/장소 태그 |
| `cognition_dim` | `JSONB` | `NOT NULL` | **② 사고 차원**: 가치관·원칙·위기 해석 프레임·자기 성찰 수준·좌우명 키워드 |
| `behavior_dim` | `JSONB` | `NOT NULL` | **③ 행동 차원**: 위기 대처 행동(적극 극복·공동체 연대·인내·양심 실천) 패턴 |
| `psychology_dim` | `JSONB` | `NOT NULL` | **④ 심리 차원**: 핵심 정서 태그, 우울/고립 완화 지표, 자아통합 단계 |
| `macro_impact_dim` | `JSONB` | `NOT NULL` | **⑤ 시대적 맥락 차원**: 거시 사건이 개인·가계 생계와 선택에 미친 영향도 및 적응 전략 |
| `korean_ethos_scores` | `JSONB` | `NOT NULL` | 한국인 고유 정서 강도(0.0~1.0): `{"hyo":0.85,"jeong":0.92,"han":0.40,"resilience":0.88}` |
| `ego_integrity_score` | `NUMERIC(4,2)` | `CHECK (0.00..5.00)` | 비렌·에릭슨 기반 **자아통합감(Ego Integrity)** 텍스트 기반 추정 척도 (1~5점) |
| `resilience_score` | `NUMERIC(4,2)` | `CHECK (0.00..5.00)` | 시련 극복·킨츠기 통합 **회복탄력성** 추정 척도 (1~5점) |
| `sentiment_polarity` | `VARCHAR(20)` | `NOT NULL` | 서사 정서 흐름 (`TRANSFORMATIONAL_POSITIVE`, `POSITIVE`, `BITTERSWEET`, `NEUTRAL`, `DISTRESSED`) |
| `ontology_version` | `VARCHAR(16)` | `NOT NULL, DEFAULT 'v1.0'` | 태깅 온톨로지 버전 관리 (추후 임베딩·LLM 재분석 시 계보 추적) |

---

#### ⑤ `TB_SENSORY_ANCHOR` (오감 자극 기억 앵커 및 최소 데이터 3요소 매핑 테이블)
> **역할**: K-GAB 오감 질문법과 **`최소 데이터 3요소(사건 Fact · 감각 Sensory · 감정 Emotion)`**를 세밀하게 분해·보존하여 세대·시대별 생활사 질감(냄새·소리·촉감)을 검색 가능하게 하는 특화 테이블

| 컬럼명 | 데이터 타입 | 제약조건 | 비식별 처리 규칙 및 K-GAB 매핑 |
| :--- | :--- | :--- | :--- |
| `anchor_id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | 감각 앵커 고유 ID |
| `narrative_id` | `UUID` | `FK -> TB_LIFE_NARRATIVE` | 소속 비식별 생애사 원고 참조 |
| `sense_channel` | `kgab_sense_channel` | `NOT NULL` | 5대 감각 채널 (`VISUAL`, `AUDITORY`, `OLFACTORY`, `GUSTATORY`, `TACTILE`) |
| `fact_element` | `TEXT` | `NOT NULL` | **최소 데이터 ① 사건(Fact)**: 비식별 처리된 구체적 생활 사건 (예: `1978년 겨울 봉제공장 첫 월급`) |
| `sensory_detail` | `TEXT` | `NOT NULL` | **최소 데이터 ② 감각(Sensory)**: 구체적 감각 묘사 (예: `누런 종이봉투의 묵직한 촉감과 통닭 기름 냄새`) |
| `emotion_element` | `TEXT` | `NOT NULL` | **최소 데이터 ③ 감정(Emotion)**: 해당 순간의 정서 (예: `세상 다 가진 뿌듯함과 가슴 벅참`) |
| `trigger_keyword` | `VARCHAR(60)` | `NOT NULL` | 시대 생활사 검색 앵커 키워드 (예: `연탄불`, `월급봉투`, `라일락`, `팥죽`) |
| `vividness_score` | `SMALLINT` | `CHECK (1..5)` | 감각 구체성·회상 선명도 지수 (1~5점) |

---

### 3.3 K-GAB 10주 커리큘럼 ↔ 5차원 DB 핵심 매핑 표

| 블록 | 주차 (장) | 공식 테마 | 핵심 축적 5차원 지표 | 대표 오감 앵커 (`TB_SENSORY_ANCHOR`) |
| :--- | :---: | :--- | :--- | :--- |
| **블록 1**<br>기반 다지기 | 1주 (5장) | 관계 열기 (이름의 초상) | 사고(고유 자아)·심리(존중감) | 대청마루 저녁 호명 소리, 된장찌개 냄새 |
| | 2주 (6장) | 뿌리와 줄기 (가계도·옛집) | 활동(가사)·심리(`효·한`)·시대(전후/농촌) | 새벽 우물물 촉감, 아궁이 솔가지 연기 |
| | 3주 (7장) | 땀과 결실 (첫 월급봉투) | 활동(산업노동)·행동(부양)·시대(산업화) | 누런 월급봉투 촉감, 시장 통닭 냄새 |
| **블록 2**<br>자아 심화 | 4주 (8장) | 나의 길 (비공식 경력) | 활동(돌봄/숙련)·사고(장인 긍지) | 손때 묻은 도마·무쇠칼·재봉틀 촉감 |
| | 5주 (9장) | 몸의 기록 (신체 지도) | 심리(노화 수용·자기 연민)·활동(건강) | 비 오는 날 무릎 통증, 심장 박동 소리 |
| | 6주 (10장) | 이름 석 자 (독립 자아) | 사고(1인칭 주체)·행동(여가 취향) | 흑백사진 시각, 봄날 기차역 라일락 향기 |
| **블록 3**<br>치유·통합 | 7주 (11장) | 인생의 사계 (상실·회복) | 심리(회복탄력성·애도)·행동(연대)·시대(IMF) | 서늘한 손끝, 이웃이 건넨 따뜻한 팥죽 온기 |
| | 8주 (12장) | 마음의 북극성 (좌우명) | 사고(윤리 원칙)·행동(양심 실천) | 등줄기 서늘함, 어른들의 당부 음성 |
| **블록 4**<br>미래·완성 | 9주 (13장) | 내일의 청사진 (향후 10년) | 활동(봉사·여가)·심리(생성감·축복) | 손주 눈망울, 아침 생기 |
| | 10주 (14장) | 서사의 완성 (에필로그) | 심리(**자아통합 완성**)·행동(동문 참여) | 실물 책 표지 촉감, 기립 박수 소리 |

---

## 4. 시대별·세대별 코호트 분석 및 인류 발전 기여 활용 시나리오

*(※ 정부지원 창업사업계획서 `Solution / Scale-up` 기술성 및 사회적 파급효과 증빙 자료)*

### 시나리오 1. 초고령사회 심리방역 효과 정량 검증 (1주차 → 10주차 종단 코호트 추적)
- **정책 활용**: 보건복지부·지자체 노인종합복지관·보건소의 노인 우울·고립 예방 사업(B2G) 성과 입증.
- **분석 방법**: 동일 `participant_pseudo_id`의 **블록 1(1~3주차)** 대비 **블록 3·4(7~10주차)** `ego_integrity_score`(자아통합감) 및 `resilience_score`(회복탄력성) 평균 상승폭과 `sentiment_polarity` 전환율(`DISTRESSED/BITTERSWEET → TRANSFORMATIONAL_POSITIVE`)을 코호트·기관 유형별로 자동 집계한다.

### 시나리오 2. 대한민국 1940~1960년대생 장삼이사(張三李四) 민중 생활사 Living Archive
- **역사·인문 활용**: 국사편찬위원회, 대한민국역사박물관, 지역 공공도서관의 구술사·향토 기록 인프라 구축.
- **분석 방법**: `TB_MACRO_CONTEXT`의 `KR_1970_IND_FACTORY`(산업화·공단 노동) 또는 `KR_1997_IMF`(외환위기) 코드와 `TB_LIFE_5D_VECTOR`·`TB_SENSORY_ANCHOR`를 조인하여, **출생 코호트(1945~49 vs 1955~59)와 광역 권역별 위기 대처 행동(`behavior_dim`) 및 생활 감각 키워드(`trigger_keyword`)**를 시각화한다.

### 시나리오 3. 초고령사회 행동경제학·노년학 정책 연구 데이터셋 제공
- **학술·산업 활용**: 대학 노년학·사회복지학·행동경제학 연구소 및 시니어 케어 정책 설계 기관과의 정식 연구 협약(사단법인 K-GAB 인생회고인증원 윤리 심의 통과 시).
- **분석 가치**: 8주차(도덕적 의사결정), 3·4주차(비공식 돌봄·생계 전략), 9주차(향후 10년 일·놀이·사랑 수요)의 5차원 비식별 데이터는 기존 설문조사로 포착할 수 없는 **고령층의 심층 의사결정·소비·돌봄 니즈**를 규명한다.

### 시나리오 4. 한국인 고유 정서(효·정·한) 기반 시니어 도메인 특화 지식 DB
- **차세대 AI 주권(Sovereign AI) 기여**: 서구권 영어 텍스트 중심으로 학습된 범용 LLM이 이해하지 못하는 한국 고령층 특유의 정서(`korean_ethos_scores`: 효·정·한), 구술 어휘, 생애 위기 적응 지혜를 적법한 선택 동의(`consent_domain_ai_kb = TRUE`)와 완전 비식별화 기반으로 축적하여, 향후 **고령자 돌봄 AI·정서 상담 에이전트·세대 공감 교육 콘텐츠**의 고품질 원천 지식 자산으로 확장한다.
