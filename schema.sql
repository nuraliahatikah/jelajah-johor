-- ============================================================
-- JELAJAH JOHOR — Production Database Schema
-- PostgreSQL 15+ (works on MySQL 8 with minor type swaps)
-- Problem Statement 4: Connecting visitors in Johor
-- ============================================================

CREATE TABLE stations (
    id            CHAR(3) PRIMARY KEY,          -- KTM station code (JBW, KLG, ...)
    name          VARCHAR(80) NOT NULL,
    district      VARCHAR(60) NOT NULL,
    map_position  NUMERIC(5,2),                 -- % along rail map
    is_interchange BOOLEAN DEFAULT FALSE,
    rts_link      BOOLEAN DEFAULT FALSE,
    note          TEXT,
    hidden_gems   TEXT
);

CREATE TABLE ets_services (
    id            VARCHAR(10) PRIMARY KEY,      -- ET-2741 ...
    direction     VARCHAR(10) NOT NULL CHECK (direction IN ('southbound','northbound')),
    origin        VARCHAR(80) NOT NULL,
    destination   VARCHAR(80) NOT NULL,
    fare_full_rm  NUMERIC(8,2) NOT NULL
);

CREATE TABLE service_stops (
    service_id    VARCHAR(10) REFERENCES ets_services(id),
    station_id    CHAR(3) REFERENCES stations(id),
    stop_order    SMALLINT NOT NULL,
    arrival_time  TIME NOT NULL,
    PRIMARY KEY (service_id, station_id)
);

CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(120) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,        -- bcrypt/argon2
    role          VARCHAR(10) NOT NULL CHECK (role IN ('gov','biz')),
    name          VARCHAR(120),
    created_at    TIMESTAMP DEFAULT now()
);

CREATE TABLE operators (
    id              VARCHAR(10) PRIMARY KEY,    -- OP-001 ...
    name            VARCHAR(160) NOT NULL,
    category        VARCHAR(20) NOT NULL CHECK (category IN ('Food','Nature','Culture','Family')),
    district        VARCHAR(60) NOT NULL,
    station_id      CHAR(3) REFERENCES stations(id),
    distance_km     NUMERIC(6,2),
    location        VARCHAR(200),
    description     TEXT,
    price_min_rm    NUMERIC(8,2),
    price_max_rm    NUMERIC(8,2),
    price_display   VARCHAR(30),
    owner_name      VARCHAR(120),
    whatsapp        VARCHAR(30),
    email           VARCHAR(120),
    status          VARCHAR(10) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','live','rejected')),
    verified_by     VARCHAR(120),               -- council that approved
    verified_at     DATE,
    rating          NUMERIC(2,1),
    review_count    INT DEFAULT 0,
    photo_count     SMALLINT DEFAULT 0,
    color           VARCHAR(9),
    registered_by   INT REFERENCES users(id),   -- link to business-owner account
    created_at      TIMESTAMP DEFAULT now()
);
CREATE INDEX idx_ops_status  ON operators(status);
CREATE INDEX idx_ops_station ON operators(station_id);
CREATE INDEX idx_ops_cat     ON operators(category);

CREATE TABLE registrations (
    id            VARCHAR(12) PRIMARY KEY,      -- REG-...
    operator_id   VARCHAR(10) REFERENCES operators(id),
    business_name VARCHAR(160) NOT NULL,
    category      VARCHAR(20) NOT NULL,
    location      VARCHAR(60) NOT NULL,
    description   TEXT NOT NULL,
    price_display VARCHAR(30),
    owner_name    VARCHAR(120) NOT NULL,
    whatsapp      VARCHAR(30) NOT NULL,
    status        VARCHAR(10) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','approved','rejected')),
    submitted_at  TIMESTAMP DEFAULT now(),
    decided_at    TIMESTAMP,
    decided_by    INT REFERENCES users(id)
);

CREATE TABLE visitors (
    id            VARCHAR(10) PRIMARY KEY,
    name          VARCHAR(120),
    segment       VARCHAR(20) CHECK (segment IN ('medical','business','leisure','education')),
    home_city     VARCHAR(80)
);

CREATE TABLE bookings (
    id            VARCHAR(16) PRIMARY KEY,      -- JB-2026-1041
    operator_id   VARCHAR(10) REFERENCES operators(id),
    visitor_id    VARCHAR(10) REFERENCES visitors(id),
    booking_date  DATE NOT NULL,
    booking_time  TIME,
    pax           SMALLINT NOT NULL DEFAULT 1,
    amount_rm     NUMERIC(8,2) NOT NULL DEFAULT 0,
    status        VARCHAR(12) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','confirmed','completed','cancelled')),
    channel       VARCHAR(12) NOT NULL DEFAULT 'app' CHECK (channel IN ('app','whatsapp')),
    created_at    TIMESTAMP DEFAULT now()
);
CREATE INDEX idx_book_op    ON bookings(operator_id);
CREATE INDEX idx_book_date  ON bookings(booking_date);

CREATE TABLE reviews (
    id            VARCHAR(10) PRIMARY KEY,
    operator_id   VARCHAR(10) REFERENCES operators(id),
    visitor_id    VARCHAR(10) REFERENCES visitors(id),
    rating        SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    text          TEXT,
    review_date   DATE DEFAULT CURRENT_DATE
);

CREATE TABLE payouts (
    id            VARCHAR(10) PRIMARY KEY,
    operator_id   VARCHAR(10) REFERENCES operators(id),
    week_label    VARCHAR(10),
    payout_date   DATE,
    amount_rm     NUMERIC(10,2) NOT NULL,
    bank_account  VARCHAR(40),
    status        VARCHAR(10) DEFAULT 'paid' CHECK (status IN ('pending','paid'))
);

CREATE TABLE itineraries (
    id            SERIAL PRIMARY KEY,
    visitor_id    VARCHAR(10) REFERENCES visitors(id),
    start_station CHAR(3) REFERENCES stations(id),
    free_hours    NUMERIC(4,1),
    interests     TEXT[],                        -- {Food,Nature,...}
    generated_at  TIMESTAMP DEFAULT now()
);

CREATE TABLE itinerary_legs (
    itinerary_id  INT REFERENCES itineraries(id) ON DELETE CASCADE,
    leg_order     SMALLINT NOT NULL,
    leg_type      VARCHAR(12) NOT NULL CHECK (leg_type IN ('transit','activity','meal','rest')),
    station_id    CHAR(3) REFERENCES stations(id),
    operator_id   VARCHAR(10) REFERENCES operators(id),
    start_time    TIME,
    duration_min  SMALLINT,
    cost_rm       NUMERIC(8,2) DEFAULT 0,
    note          TEXT,
    PRIMARY KEY (itinerary_id, leg_order)
);

-- Government analytics materialised view
CREATE MATERIALIZED VIEW district_spend AS
SELECT o.district,
       COUNT(DISTINCT o.id)                      AS operator_count,
       SUM(b.amount_rm)                          AS rural_spend_rm,
       ROUND(100.0 * SUM(b.amount_rm) / NULLIF((SELECT SUM(amount_rm) FROM bookings),0), 1) AS share_pct
FROM operators o JOIN bookings b ON b.operator_id = o.id
WHERE o.status = 'live' AND b.status IN ('confirmed','completed')
GROUP BY o.district;

-- ============================================================
-- SEED: stations (real KTM codes)
-- ============================================================
INSERT INTO stations (id, name, district, map_position, is_interchange, rts_link, hidden_gems) VALUES
('JBW','JB Sentral','Johor Bahru',6.0,TRUE,TRUE,'Street food night walk · Dataran Bandaraya'),
('KUI','Kulai','Kulai',20.0,FALSE,FALSE,'Gunung Pulai waterfalls · fruit farms'),
('KLG','Kluang','Kluang',36.0,FALSE,FALSE,'Rail Coffee since 1938 · UK Farm'),
('BPS','Batu Pahat','Batu Pahat',52.0,FALSE,FALSE,'Pantai Minyak Beku · Busout cafe street'),
('MUR','Muar','Muar',68.0,FALSE,FALSE,'Bandar Maharani heritage walk · Tanjung Emas'),
('SGM','Segamat','Segamat',84.0,FALSE,FALSE,'Durian orchards · Ulu Endau homestays'),
('GMS','Gemas','Gemas',95.0,TRUE,FALSE,'Royal town trails · railway memorial');
