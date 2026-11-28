-- ============================================================================
-- K-GAB 인류생애사 5차원 비식별 데이터베이스 표준 DDL 스키마
-- Target DBMS : PostgreSQL 15+ / Supabase (100% Idempotent Execution)
-- Standard    : K-GAB 단일 통일 / 공백 포함 1,200~1,500자(유연 범위) /
--               부록 B-1·B-2·B-3 동의 및 AI 학습 데이터 비학습 설정 전수 점검 반영
-- Governance  : [시니어리부트팩토리 - 사단법인 K-GAB 인생회고인증원 - 리부터스 클럽]
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 0. 표준 ENUM 타입 정의 (중복 실행 안전)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'kgab_pub_scope') THEN
        CREATE TYPE kgab_pub_scope AS ENUM (
            'PRIVATE_ONLY',      -- 개인 소장 POD 한정 (외부 아카이브 적재 불가)
            'FAMILY_POD',        -- 가족·지인 POD/ePub3 배포 (연구 DB는 별도 동의 시에만 허용)
            'PUBLIC_LIBRARY',    -- 공공도서관·지자체 향토 생활사 영구 기증
            'RESEARCH_ARCHIVE'   -- 공공도서관 기증 + 5차원 비식별 학술·공익 DB 전면 적재
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'kgab_archive_status') THEN
        CREATE TYPE kgab_archive_status AS ENUM (
            'DRAFT',             -- 작성·퇴고 중
            'POD_READY',         -- 빨간 펜 3단어 수술 및 부록 B-3 확인 완료 (POD 출간 가능)
            'PUBLIC_LIBRARY',    -- 공공도서관 향토 아카이브 적재 완료
            'RESEARCH_ARCHIVE',  -- 5차원 비식별 인류생애사 연구 DB 적재 완료
            'PURGED'             -- 동의 철회 또는 6개월 수명 만료로 파기 완료
        );
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'kgab_sense_channel') THEN
        CREATE TYPE kgab_sense_channel AS ENUM (
            'VISUAL',            -- 시각 (흑백사진, 굽은 등, 빛)
            'AUDITORY',          -- 청각 (호명 소리, 심장 박동, 기차 소리)
            'OLFACTORY',         -- 후각 (부엌 연기, 통닭 냄새, 라일락 향기)
            'GUSTATORY',         -- 미각 (된장찌개, 팥죽, 보리밥)
            'TACTILE'            -- 촉각 (누런 월급봉투, 우물물, 무릎 시큰거림, 도마)
        );
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 1. TB_CONSENT_LEDGER : 참여자 비식별 프로필 및 부록 B-2/B-3 동의·파기 원장
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TB_CONSENT_LEDGER (
    consent_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    participant_pseudo_id     VARCHAR(64) NOT NULL UNIQUE,
    birth_cohort_5yr          VARCHAR(12) NOT NULL,
    gender_code               VARCHAR(10) NOT NULL DEFAULT 'N'
                              CHECK (gender_code IN ('F', 'M', 'N')),
    region_code               VARCHAR(16) NOT NULL,
    program_org_type          VARCHAR(24) NOT NULL
                              CHECK (program_org_type IN ('LIBRARY', 'WELFARE', 'SENIOR_CLUB', 'LIFELONG_EDU', 'B2C_OPEN')),

    -- 부록 B-1: AI 학습 데이터 비학습 설정 전수 점검 (Zero-Retention 필수 확인)
    ai_non_training_verified  BOOLEAN NOT NULL DEFAULT FALSE,
    ai_non_training_checked_at TIMESTAMPTZ,

    -- 부록 B-2: 기본 동의 및 4대 선택 동의
    consent_basic_program     BOOLEAN NOT NULL DEFAULT TRUE,
    consent_research_db       BOOLEAN NOT NULL DEFAULT FALSE,
    consent_public_library    BOOLEAN NOT NULL DEFAULT FALSE,
    consent_domain_ai_kb      BOOLEAN NOT NULL DEFAULT FALSE,
    consent_club_showcase     BOOLEAN NOT NULL DEFAULT FALSE,

    -- 부록 B-3: 1인 1권 실물 출판 전 최종 공개 범위 자가 확인표
    appendix_b3_confirmed     BOOLEAN NOT NULL DEFAULT FALSE,
    appendix_b3_confirmed_at  TIMESTAMPTZ,
    publication_scope         kgab_pub_scope NOT NULL DEFAULT 'PRIVATE_ONLY',

    -- 6개월(180일) 미동의 원천 자료 자동 파기(TTL) 관리
    consented_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    retention_expire_at       TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '180 days'),
    withdrawn_at              TIMESTAMPTZ,
    raw_data_purged_at        TIMESTAMPTZ,

    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT chk_birth_cohort_fmt CHECK (birth_cohort_5yr ~ '^[0-9]{4}-[0-9]{4}$')
);

COMMENT ON TABLE TB_CONSENT_LEDGER IS 'K-GAB 참여자 비식별 코호트 프로필 및 부록 B-1/B-2/B-3 동의·AI 비학습·6개월 파기 거버넌스 원장';
COMMENT ON COLUMN TB_CONSENT_LEDGER.participant_pseudo_id IS '실명·연락처를 배제한 SHA-256 솔트 해시 가명 식별자';
COMMENT ON COLUMN TB_CONSENT_LEDGER.ai_non_training_verified IS '부록 B-1 AI 학습 데이터 비학습 설정 전수 점검(ZDR/Opt-out) 완료 여부';
COMMENT ON COLUMN TB_CONSENT_LEDGER.retention_expire_at IS '부록 B-2 미동의 원천 음성·STT 초고 6개월(180일) 자동 파기 예정 시각';

-- ----------------------------------------------------------------------------
-- 2. TB_MACRO_CONTEXT : 대한민국 근현대사 거시 시대 맥락 마스터
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TB_MACRO_CONTEXT (
    macro_context_code        VARCHAR(32) PRIMARY KEY,
    era_group                 VARCHAR(40) NOT NULL,
    event_name_ko             VARCHAR(120) NOT NULL,
    start_year                SMALLINT NOT NULL CHECK (start_year BETWEEN 1900 AND 2100),
    end_year                  SMALLINT NOT NULL CHECK (end_year BETWEEN 1900 AND 2100 AND end_year >= start_year),
    historical_domain         VARCHAR(32) NOT NULL
                              CHECK (historical_domain IN (
                                  'WAR_DISPLACEMENT', 'INDUSTRIAL_LABOR', 'RURAL_MODERNIZATION',
                                  'DEMOCRATIZATION', 'FINANCIAL_CRISIS', 'FAMILY_CARE',
                                  'PUBLIC_HEALTH', 'DIGITAL_SHIFT'
                              )),
    macro_summary             TEXT NOT NULL,
    key_social_themes         TEXT[] NOT NULL DEFAULT '{}',
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE TB_MACRO_CONTEXT IS '개인 미시사(Micro-history)와 교차 분석하는 대한민국 근현대사 거시 맥락 마스터 테이블';

-- ----------------------------------------------------------------------------
-- 3. TB_LIFE_NARRATIVE : 비식별 생애사 본문 (10주 매핑 · 1,200~1,500자 · 빨간 펜 퇴고)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TB_LIFE_NARRATIVE (
    narrative_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consent_id                UUID NOT NULL REFERENCES TB_CONSENT_LEDGER(consent_id) ON DELETE RESTRICT,
    macro_context_code        VARCHAR(32) REFERENCES TB_MACRO_CONTEXT(macro_context_code) ON DELETE SET NULL,

    -- K-GAB 10주 표준 커리큘럼 매핑 (제5장 1주차 ~ 제14장 10주차)
    week_no                   SMALLINT NOT NULL CHECK (week_no BETWEEN 1 AND 10),
    block_code                VARCHAR(24) NOT NULL
                              CHECK (block_code IN ('B1_FOUNDATION', 'B2_DEEPENING', 'B3_HEALING', 'B4_COMPLETION')),
    theme_title_ko            VARCHAR(100) NOT NULL,
    life_stage_code           VARCHAR(24) NOT NULL
                              CHECK (life_stage_code IN ('CHILDHOOD', 'YOUTH', 'ADULTHOOD', 'MIDLIFE', 'LATER_LIFE')),
    event_decade              SMALLINT CHECK (event_decade BETWEEN 1930 AND 2030),

    -- 비식별 완성 수필 및 공백 포함 1,200~1,500자(유연 범위) 표준 규격 검증
    essay_title               VARCHAR(160) NOT NULL,
    normalized_body           TEXT NOT NULL,
    char_count_incl_space     INTEGER NOT NULL CHECK (char_count_incl_space > 0),
    is_standard_length        BOOLEAN GENERATED ALWAYS AS (
                                  char_count_incl_space BETWEEN 1200 AND 1500
                              ) STORED,

    -- 지능형 서기 편집권 수호: 빨간 펜 3단어 수술(Mastery) 및 30초 원석 낭독 발췌
    redpen_edit_count         SMALLINT NOT NULL DEFAULT 0 CHECK (redpen_edit_count >= 0),
    mastery_certified         BOOLEAN GENERATED ALWAYS AS (redpen_edit_count >= 3) STORED,
    redpen_diff_log           JSONB NOT NULL DEFAULT '[]'::jsonb,
    raw_stone_excerpt         TEXT,

    -- 비식별 필터 통과 및 아카이브 상태
    pii_deidentified          BOOLEAN NOT NULL DEFAULT FALSE,
    pseudonym_map_applied     BOOLEAN NOT NULL DEFAULT FALSE,
    archive_status            kgab_archive_status NOT NULL DEFAULT 'DRAFT',

    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT uq_consent_week UNIQUE (consent_id, week_no)
);

COMMENT ON TABLE TB_LIFE_NARRATIVE IS '지능형 서기 평준화(공백 포함 1,200~1,500자) 및 빨간 펜 3단어 수술을 마친 비식별 생애사 본문 테이블';
COMMENT ON COLUMN TB_LIFE_NARRATIVE.is_standard_length IS 'K-GAB 표준 원고 분량 규격(공백 포함 1,200~1,500자 유연 범위) 자동 충족 여부';
COMMENT ON COLUMN TB_LIFE_NARRATIVE.mastery_certified IS '빨간 펜 3단어 수술(3회 이상) 완료에 따른 저자 주체적 소유권(Mastery) 기술 증빙';
COMMENT ON COLUMN TB_LIFE_NARRATIVE.raw_stone_excerpt IS '소그룹 30초 원석(Raw Stone) 낭독 핵심 발췌 문장';

-- ----------------------------------------------------------------------------
-- 4. TB_LIFE_5D_VECTOR : [활동·사고·행동·심리·시대적 맥락] 5차원 인류 발전 벡터 테이블
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TB_LIFE_5D_VECTOR (
    vector_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    narrative_id              UUID NOT NULL UNIQUE REFERENCES TB_LIFE_NARRATIVE(narrative_id) ON DELETE CASCADE,
    macro_context_code        VARCHAR(32) REFERENCES TB_MACRO_CONTEXT(macro_context_code) ON DELETE SET NULL,

    -- 5차원 질적·정량 구조화 JSONB 온톨로지
    activity_dim              JSONB NOT NULL DEFAULT '{}'::jsonb,
    cognition_dim             JSONB NOT NULL DEFAULT '{}'::jsonb,
    behavior_dim              JSONB NOT NULL DEFAULT '{}'::jsonb,
    psychology_dim            JSONB NOT NULL DEFAULT '{}'::jsonb,
    macro_impact_dim          JSONB NOT NULL DEFAULT '{}'::jsonb,

    -- 한국인 고유 정서(효·정·한) 및 노년심리 정량 척도
    korean_ethos_scores       JSONB NOT NULL DEFAULT '{"hyo":0.0,"jeong":0.0,"han":0.0,"solidarity":0.0}'::jsonb,
    ego_integrity_score       NUMERIC(4,2) CHECK (ego_integrity_score BETWEEN 0.00 AND 5.00),
    resilience_score          NUMERIC(4,2) CHECK (resilience_score BETWEEN 0.00 AND 5.00),
    sentiment_polarity        VARCHAR(28) NOT NULL DEFAULT 'NEUTRAL'
                              CHECK (sentiment_polarity IN (
                                  'TRANSFORMATIONAL_POSITIVE', 'POSITIVE', 'BITTERSWEET', 'NEUTRAL', 'DISTRESSED'
                              )),

    ontology_version          VARCHAR(16) NOT NULL DEFAULT 'v1.0',
    tagged_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE TB_LIFE_5D_VECTOR IS '개인 생애사를 활동·사고·행동·심리·시대적 맥락 5차원 인류 발전 자산으로 구조화한 연구 벡터 테이블';
COMMENT ON COLUMN TB_LIFE_5D_VECTOR.korean_ethos_scores IS '한국인 고유 정서(효·정·한·연대) 정량 지수(0.0~1.0) JSONB';

-- ----------------------------------------------------------------------------
-- 5. TB_SENSORY_ANCHOR : 오감 자극 기억 앵커 및 최소 데이터 3요소(Fact·Sensory·Emotion)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TB_SENSORY_ANCHOR (
    anchor_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    narrative_id              UUID NOT NULL REFERENCES TB_LIFE_NARRATIVE(narrative_id) ON DELETE CASCADE,
    sense_channel             kgab_sense_channel NOT NULL,

    -- K-GAB 최소 데이터 3요소 (환각 차단 및 Living Archive 질감 보존 핵심)
    fact_element              TEXT NOT NULL,
    sensory_detail            TEXT NOT NULL,
    emotion_element           TEXT NOT NULL,

    trigger_keyword           VARCHAR(60) NOT NULL,
    vividness_score           SMALLINT NOT NULL DEFAULT 3 CHECK (vividness_score BETWEEN 1 AND 5),
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE TB_SENSORY_ANCHOR IS 'K-GAB 오감 질문법으로 채록한 사건(Fact)·감각(Sensory)·감정(Emotion) 최소 데이터 3요소 앵커 테이블';

-- ----------------------------------------------------------------------------
-- 6. 성능 최적화 인덱스 (코호트 분석 · TTL 배치 · JSONB 온톨로지 검색)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_consent_cohort_region
    ON TB_CONSENT_LEDGER (birth_cohort_5yr, region_code, publication_scope);

CREATE INDEX IF NOT EXISTS idx_consent_ttl_purge
    ON TB_CONSENT_LEDGER (retention_expire_at)
    WHERE raw_data_purged_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_macro_years
    ON TB_MACRO_CONTEXT (start_year, end_year, historical_domain);

CREATE INDEX IF NOT EXISTS idx_macro_themes_gin
    ON TB_MACRO_CONTEXT USING GIN (key_social_themes);

CREATE INDEX IF NOT EXISTS idx_narrative_week_status
    ON TB_LIFE_NARRATIVE (week_no, block_code, archive_status);

CREATE INDEX IF NOT EXISTS idx_narrative_macro_decade
    ON TB_LIFE_NARRATIVE (macro_context_code, event_decade);

CREATE INDEX IF NOT EXISTS idx_narrative_redpen_gin
    ON TB_LIFE_NARRATIVE USING GIN (redpen_diff_log);

CREATE INDEX IF NOT EXISTS idx_5d_macro_sentiment
    ON TB_LIFE_5D_VECTOR (macro_context_code, sentiment_polarity, ego_integrity_score);

CREATE INDEX IF NOT EXISTS idx_5d_activity_gin   ON TB_LIFE_5D_VECTOR USING GIN (activity_dim);
CREATE INDEX IF NOT EXISTS idx_5d_cognition_gin  ON TB_LIFE_5D_VECTOR USING GIN (cognition_dim);
CREATE INDEX IF NOT EXISTS idx_5d_behavior_gin   ON TB_LIFE_5D_VECTOR USING GIN (behavior_dim);
CREATE INDEX IF NOT EXISTS idx_5d_psychology_gin ON TB_LIFE_5D_VECTOR USING GIN (psychology_dim);
CREATE INDEX IF NOT EXISTS idx_5d_ethos_gin      ON TB_LIFE_5D_VECTOR USING GIN (korean_ethos_scores);

CREATE INDEX IF NOT EXISTS idx_sensory_channel_kw
    ON TB_SENSORY_ANCHOR (sense_channel, trigger_keyword);

CREATE INDEX IF NOT EXISTS idx_sensory_narrative
    ON TB_SENSORY_ANCHOR (narrative_id);

-- ----------------------------------------------------------------------------
-- 7. 자동화 거버넌스 함수 및 트리거 (비학습·동의 강제 + 6개월 파기 프로토콜)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_kgab_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_consent_updated_at ON TB_CONSENT_LEDGER;
CREATE TRIGGER trg_consent_updated_at
    BEFORE UPDATE ON TB_CONSENT_LEDGER
    FOR EACH ROW EXECUTE FUNCTION fn_kgab_set_updated_at();

DROP TRIGGER IF EXISTS trg_narrative_updated_at ON TB_LIFE_NARRATIVE;
CREATE TRIGGER trg_narrative_updated_at
    BEFORE UPDATE ON TB_LIFE_NARRATIVE
    FOR EACH ROW EXECUTE FUNCTION fn_kgab_set_updated_at();

DROP TRIGGER IF EXISTS trg_5d_updated_at ON TB_LIFE_5D_VECTOR;
CREATE TRIGGER trg_5d_updated_at
    BEFORE UPDATE ON TB_LIFE_5D_VECTOR
    FOR EACH ROW EXECUTE FUNCTION fn_kgab_set_updated_at();

-- 아카이브 승격 전 AI 비학습 점검 · 부록 B-2/B-3 동의 · PII 비식별 완료 강제 검증 트리거
CREATE OR REPLACE FUNCTION fn_kgab_enforce_archive_governance()
RETURNS TRIGGER AS $$
DECLARE
    v_consent RECORD;
BEGIN
    IF NEW.archive_status IN ('PUBLIC_LIBRARY', 'RESEARCH_ARCHIVE') THEN
        SELECT * INTO v_consent
        FROM TB_CONSENT_LEDGER
        WHERE consent_id = NEW.consent_id;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'K-GAB 거버넌스 위반: 유효한 동의 원장(TB_CONSENT_LEDGER)이 없습니다.';
        END IF;

        IF v_consent.withdrawn_at IS NOT NULL THEN
            RAISE EXCEPTION 'K-GAB 거버넌스 위반: 동의가 철회된 참여자 원고는 아카이브에 적재할 수 없습니다.';
        END IF;

        IF v_consent.ai_non_training_verified IS DISTINCT FROM TRUE THEN
            RAISE EXCEPTION 'K-GAB 윤리 위반: AI 학습 데이터 비학습 설정 전수 점검이 미완료 상태입니다.';
        END IF;

        IF v_consent.appendix_b3_confirmed IS DISTINCT FROM TRUE THEN
            RAISE EXCEPTION 'K-GAB 출판 규정 위반: 부록 B-3 최종 공개 범위 자가 확인표가 미서명 상태입니다.';
        END IF;

        IF NEW.pii_deidentified IS DISTINCT FROM TRUE THEN
            RAISE EXCEPTION 'K-GAB 보안 위반: PII 비식별·가명화 필터를 통과하지 않은 원고는 아카이브 적재가 금지됩니다.';
        END IF;

        IF NEW.archive_status = 'RESEARCH_ARCHIVE' AND v_consent.consent_research_db IS DISTINCT FROM TRUE THEN
            RAISE EXCEPTION 'K-GAB 부록 B-2 위반: 학술·연구 DB 선택 동의 없이 RESEARCH_ARCHIVE로 승격할 수 없습니다.';
        END IF;

        IF NEW.archive_status = 'PUBLIC_LIBRARY' AND v_consent.consent_public_library IS DISTINCT FROM TRUE THEN
            RAISE EXCEPTION 'K-GAB 부록 B-2 위반: 공공도서관 기증 선택 동의 없이 PUBLIC_LIBRARY로 승격할 수 없습니다.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_archive_governance ON TB_LIFE_NARRATIVE;
CREATE TRIGGER trg_enforce_archive_governance
    BEFORE INSERT OR UPDATE OF archive_status, pii_deidentified ON TB_LIFE_NARRATIVE
    FOR EACH ROW EXECUTE FUNCTION fn_kgab_enforce_archive_governance();

-- 부록 B-2 6개월(180일) 만료 미동의·철회 원천 자료 자동 파기 함수 (Supabase pg_cron 연동용)
CREATE OR REPLACE FUNCTION fn_kgab_purge_expired_unconsented()
RETURNS INTEGER AS $$
DECLARE
    v_purged_count INTEGER := 0;
BEGIN
    UPDATE TB_LIFE_NARRATIVE n
       SET normalized_body = '[부록 B-2 6개월 보관 기간 만료 또는 동의 철회로 파기됨]',
           raw_stone_excerpt = NULL,
           redpen_diff_log = '[]'::jsonb,
           archive_status = 'PURGED',
           updated_at = NOW()
      FROM TB_CONSENT_LEDGER c
     WHERE n.consent_id = c.consent_id
       AND n.archive_status <> 'PURGED'
       AND (
           c.withdrawn_at IS NOT NULL
           OR (
               c.retention_expire_at <= NOW()
               AND c.consent_research_db = FALSE
               AND c.consent_public_library = FALSE
               AND c.consent_domain_ai_kb = FALSE
           )
       );

    GET DIAGNOSTICS v_purged_count = ROW_COUNT;

    UPDATE TB_CONSENT_LEDGER
       SET raw_data_purged_at = NOW()
     WHERE raw_data_purged_at IS NULL
       AND (
           withdrawn_at IS NOT NULL
           OR (
               retention_expire_at <= NOW()
               AND consent_research_db = FALSE
               AND consent_public_library = FALSE
               AND consent_domain_ai_kb = FALSE
           )
       );

    RETURN v_purged_count;
END;
$$ LANGUAGE plpgsql;

-- ----------------------------------------------------------------------------
-- 8. Supabase Row-Level Security (RLS) 기본 보안 활성화
-- ----------------------------------------------------------------------------
ALTER TABLE TB_CONSENT_LEDGER ENABLE ROW LEVEL SECURITY;
ALTER TABLE TB_MACRO_CONTEXT  ENABLE ROW LEVEL SECURITY;
ALTER TABLE TB_LIFE_NARRATIVE ENABLE ROW LEVEL SECURITY;
ALTER TABLE TB_LIFE_5D_VECTOR ENABLE ROW LEVEL SECURITY;
ALTER TABLE TB_SENSORY_ANCHOR ENABLE ROW LEVEL SECURITY;

-- 거시 시대 마스터는 누구나 읽기 가능 (공공 기준 데이터)
DROP POLICY IF EXISTS pol_macro_public_read ON TB_MACRO_CONTEXT;
CREATE POLICY pol_macro_public_read
    ON TB_MACRO_CONTEXT FOR SELECT
    USING (TRUE);

-- 연구·공공 아카이브 승인 완료된 비식별 원고만 읽기 허용 (인증원 승인 연구 계정용)
DROP POLICY IF EXISTS pol_narrative_archive_read ON TB_LIFE_NARRATIVE;
CREATE POLICY pol_narrative_archive_read
    ON TB_LIFE_NARRATIVE FOR SELECT
    USING (archive_status IN ('PUBLIC_LIBRARY', 'RESEARCH_ARCHIVE') AND pii_deidentified = TRUE);

DROP POLICY IF EXISTS pol_5d_archive_read ON TB_LIFE_5D_VECTOR;
CREATE POLICY pol_5d_archive_read
    ON TB_LIFE_5D_VECTOR FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM TB_LIFE_NARRATIVE n
            WHERE n.narrative_id = TB_LIFE_5D_VECTOR.narrative_id
              AND n.archive_status = 'RESEARCH_ARCHIVE'
              AND n.pii_deidentified = TRUE
        )
    );

DROP POLICY IF EXISTS pol_sensory_archive_read ON TB_SENSORY_ANCHOR;
CREATE POLICY pol_sensory_archive_read
    ON TB_SENSORY_ANCHOR FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM TB_LIFE_NARRATIVE n
            WHERE n.narrative_id = TB_SENSORY_ANCHOR.narrative_id
              AND n.archive_status IN ('PUBLIC_LIBRARY', 'RESEARCH_ARCHIVE')
              AND n.pii_deidentified = TRUE
        )
    );

-- ----------------------------------------------------------------------------
-- 9. 한국 현대사 거시 맥락 초기 마스터 데이터 (TB_MACRO_CONTEXT — 14개 표준 코드)
-- ----------------------------------------------------------------------------
INSERT INTO TB_MACRO_CONTEXT (
    macro_context_code, era_group, event_name_ko, start_year, end_year,
    historical_domain, macro_summary, key_social_themes
) VALUES
(
    'KR_1945_LIBERATION', '해방·전쟁기', '광복과 해방 공간·남북 분단', 1945, 1949,
    'WAR_DISPLACEMENT',
    '일제강점기 해방 직후 귀환 동포 정착, 토지개혁과 분단 정국 속에서 1940년대생 유년기가 형성된 시기',
    ARRAY['광복', '귀환', '토지개혁', '농촌대가족', '초가집']
),
(
    'KR_1950_WAR', '해방·전쟁기', '6·25 전쟁과 피란·이산가족', 1950, 1953,
    'WAR_DISPLACEMENT',
    '한국전쟁 발발로 인한 전국적 피란, 폭격, 가족 생이별과 극한의 생존 기억이 각인된 시기',
    ARRAY['피란', '이산가족', '폭격', '부두', '천막학교', '주먹밥']
),
(
    'KR_1954_POSTWAR', '해방·전쟁기', '전후 복구와 보릿고개·베이비붐', 1954, 1961,
    'FAMILY_CARE',
    '전쟁 폐허 위에서 춘궁기 보릿고개를 견디며 다자녀 가정을 일구고 교육열이 싹튼 전후 복구기',
    ARRAY['보릿고개', '미군구호물자', '다자녀', '아궁이', '고무신', '베이비붐']
),
(
    'KR_1962_URBAN_MIGRATION', '산업화·개발기', '경제개발 5개년 계획과 이촌향도·상경', 1962, 1969,
    'INDUSTRIAL_LABOR',
    '농촌 청년층이 완행열차를 타고 서울·대도시로 대거 상경하며 산동네·달동네와 도시 서민 생활사가 형성된 시기',
    ARRAY['상경', '완행열차', '이촌향도', '산동네', '연탄', '자취방']
),
(
    'KR_1970_SAEMAUL', '산업화·개발기', '새마을운동과 농촌 근대화', 1970, 1979,
    'RURAL_MODERNIZATION',
    '지붕 개량, 마을 도로 정비, 통일벼 보급 등 농촌 공동체 생활 환경이 급격히 변화한 시기',
    ARRAY['새마을운동', '슬레이트지붕', '통일벼', '마을회관', '새벽종']
),
(
    'KR_1970_IND_FACTORY', '산업화·개발기', '구로·마산 공단 노동과 수출 산업화', 1970, 1979,
    'INDUSTRIAL_LABOR',
    '봉제·가발·전자·중화학 공단에서 야간 잔업과 첫 월급봉투로 가족 생계와 동생 학비를 책임진 산업화 주역의 시기',
    ARRAY['구로공단', '봉제공장', '야간잔업', '누런월급봉투', '빨간내복', '통닭']
),
(
    'KR_1975_MIDDLE_EAST', '산업화·개발기', '중동 건설 붐과 해외 취업 파견', 1975, 1983,
    'INDUSTRIAL_LABOR',
    '사우디아라비아 등 중동 열사 현장에 가장들이 파견되어 외화를 송금하며 가족과 떨어져 지낸 시기',
    ARRAY['중동건설', '열사현장', '국제우편', '카세트편지', '외화송금']
),
(
    'KR_1980_DEMOCRATIZATION', '민주화·전환기', '1980년대 민주화 열망과 88 서울올림픽', 1980, 1989,
    'DEMOCRATIZATION',
    '정치적 격동과 민주화 운동, 마이카·컬러TV 보급과 88 서울올림픽을 통해 중산층 생활 양식이 확산된 시기',
    ARRAY['컬러TV', '88올림픽', '민주화', '아파트입주', '마이카', '교복자율화']
),
(
    'KR_1990_CONSUMER_IT', '민주화·전환기', '1990년대 소비사회와 PC·이동통신 여명', 1990, 1996,
    'DIGITAL_SHIFT',
    '자녀 대학 교육열 심화, 해외여행 자유화, 삐삐·PC통신 등 초기 디지털 전환이 가정에 진입한 시기',
    ARRAY['삐삐', 'PC통신', '해외여행자유화', '신도시', '대입수능']
),
(
    'KR_1997_IMF', '위기·디지털기', '1997 외환위기(IMF)와 금 모으기·구조조정', 1997, 2001,
    'FINANCIAL_CRISIS',
    '대규모 명예퇴직·사업 부도·가계 파산의 충격 속에서 금 모으기 운동과 가족 연대로 생존을 도모한 국가적 위기기',
    ARRAY['IMF외환위기', '명예퇴직', '금모으기', '실직', '자영업전환', '가족연대']
),
(
    'KR_2002_DIGITAL_BOOM', '위기·디지털기', '2002 한일월드컵과 초고속 인터넷·모바일 확산', 2002, 2007,
    'DIGITAL_SHIFT',
    '초고속 인터넷과 휴대전화 보편화, 2002 월드컵 국민 통합과 더불어 베이비부머의 은퇴 준비가 본격화된 시기',
    ARRAY['2002월드컵', '초고속인터넷', '휴대전화', '자녀결혼', '조기은퇴']
),
(
    'KR_2008_GFC_RETIRE', '위기·디지털기', '2008 글로벌 금융위기와 베이비부머 대량 은퇴', 2008, 2019,
    'FAMILY_CARE',
    '스마트폰 혁명과 함께 1955~63년생 베이비부머의 본격 은퇴, 황혼 육아 및 노후 재설계가 사회 의제로 부상한 시기',
    ARRAY['스마트폰', '베이비부머은퇴', '황혼육아', '인생2막', '평생학습']
),
(
    'KR_2020_COVID19', '초고령·AI기', '코로나19 팬데믹과 비대면 고립·디지털 격차', 2020, 2023,
    'PUBLIC_HEALTH',
    '복지관·경로당 폐쇄와 사회적 거리두기로 노년층의 정서적 고립과 키오스크·비대면 디지털 소외가 급격히 심화된 시기',
    ARRAY['코로나19', '사회적거리두기', '마스크', '비대면고립', '키오스크장벽']
),
(
    'KR_2025_SUPERAGED_AI', '초고령·AI기', '대한민국 초고령사회 진입과 생성형 AI 일상화', 2024, 2030,
    'DIGITAL_SHIFT',
    '65세 이상 인구 20% 돌파 초고령사회에서 K-GAB 음성 구술과 지능형 서기를 통해 시니어가 주체적 저자로 도약하는 시기',
    ARRAY['초고령사회', '노년기10만시간', '생성형AI', '음성구술', '인류지혜도서관']
)
ON CONFLICT (macro_context_code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 10. 정부지원 기술성 증빙 및 코호트 분석용 표준 뷰 (Analytics Views)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW VW_COHORT_5D_SUMMARY AS
SELECT
    c.birth_cohort_5yr,
    c.region_code,
    c.program_org_type,
    n.block_code,
    m.era_group,
    m.event_name_ko,
    COUNT(n.narrative_id)                                           AS narrative_count,
    ROUND(AVG(n.char_count_incl_space), 1)                          AS avg_char_count,
    ROUND(AVG(CASE WHEN n.is_standard_length THEN 1.0 ELSE 0.0 END) * 100, 1) AS standard_length_rate_pct,
    ROUND(AVG(CASE WHEN n.mastery_certified THEN 1.0 ELSE 0.0 END) * 100, 1)  AS mastery_certified_rate_pct,
    ROUND(AVG(v.ego_integrity_score), 2)                            AS avg_ego_integrity,
    ROUND(AVG(v.resilience_score), 2)                               AS avg_resilience,
    ROUND(AVG((v.korean_ethos_scores->>'hyo')::NUMERIC), 3)         AS avg_ethos_hyo,
    ROUND(AVG((v.korean_ethos_scores->>'jeong')::NUMERIC), 3)       AS avg_ethos_jeong,
    ROUND(AVG((v.korean_ethos_scores->>'han')::NUMERIC), 3)         AS avg_ethos_han
FROM TB_LIFE_NARRATIVE n
JOIN TB_CONSENT_LEDGER c ON n.consent_id = c.consent_id
LEFT JOIN TB_LIFE_5D_VECTOR v ON n.narrative_id = v.narrative_id
LEFT JOIN TB_MACRO_CONTEXT m ON n.macro_context_code = m.macro_context_code
WHERE n.archive_status IN ('PUBLIC_LIBRARY', 'RESEARCH_ARCHIVE')
  AND n.pii_deidentified = TRUE
  AND c.withdrawn_at IS NULL
GROUP BY
    c.birth_cohort_5yr, c.region_code, c.program_org_type,
    n.block_code, m.era_group, m.event_name_ko;

CREATE OR REPLACE VIEW VW_SENSORY_ERA_ARCHIVE AS
SELECT
    m.era_group,
    m.event_name_ko,
    c.birth_cohort_5yr,
    s.sense_channel,
    s.trigger_keyword,
    COUNT(s.anchor_id)                  AS anchor_frequency,
    ROUND(AVG(s.vividness_score), 2)    AS avg_vividness
FROM TB_SENSORY_ANCHOR s
JOIN TB_LIFE_NARRATIVE n ON s.narrative_id = n.narrative_id
JOIN TB_CONSENT_LEDGER c ON n.consent_id = c.consent_id
LEFT JOIN TB_MACRO_CONTEXT m ON n.macro_context_code = m.macro_context_code
WHERE n.archive_status IN ('PUBLIC_LIBRARY', 'RESEARCH_ARCHIVE')
  AND n.pii_deidentified = TRUE
  AND c.withdrawn_at IS NULL
GROUP BY
    m.era_group, m.event_name_ko, c.birth_cohort_5yr,
    s.sense_channel, s.trigger_keyword;
