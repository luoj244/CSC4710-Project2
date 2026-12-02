-- =====================================================================
-- Project 2: Flooring Sales & Installation  (MySQL 8.0+)
-- Re-running this script DROPS and recreates the database.
-- Run the whole file (Workbench: lightning bolt / Ctrl+Shift+Enter).
-- Design notes and assumptions: docs/design-assumptions.md
-- =====================================================================
DROP DATABASE IF EXISTS flooring_db;
CREATE DATABASE flooring_db;
USE flooring_db;

-- ---------------------------------------------------------------------
-- 1. CLIENT  (also holds Anna's admin login, role = 'admin')
--    Only the last 4 digits of the card are stored, never the full number.
-- ---------------------------------------------------------------------
CREATE TABLE client (
  client_id      INT AUTO_INCREMENT PRIMARY KEY,
  first_name     VARCHAR(50)  NOT NULL,
  last_name      VARCHAR(50)  NOT NULL,
  address        VARCHAR(200) NOT NULL,
  phone          VARCHAR(20)  NOT NULL,
  email          VARCHAR(100) NOT NULL,
  password_hash  VARCHAR(100) NOT NULL,
  role           ENUM('client','admin') NOT NULL DEFAULT 'client',
  card_holder    VARCHAR(100) NOT NULL,
  card_brand     VARCHAR(20)  NOT NULL,
  card_last4     CHAR(4)      NOT NULL,
  card_exp_month TINYINT      NOT NULL,
  card_exp_year  SMALLINT     NOT NULL,
  registered_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_client_email UNIQUE (email),
  CONSTRAINT ck_client_email CHECK (email LIKE '%_@_%._%'),
  CONSTRAINT ck_client_phone CHECK (phone REGEXP '^[0-9+() .-]{7,20}$'),
  CONSTRAINT ck_client_last4 CHECK (card_last4 REGEXP '^[0-9]{4}$'),
  CONSTRAINT ck_client_exp_m CHECK (card_exp_month BETWEEN 1 AND 12),
  CONSTRAINT ck_client_exp_y CHECK (card_exp_year BETWEEN 2000 AND 2100)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. PRODUCT  (catalog maintained by Anna)
-- ---------------------------------------------------------------------
CREATE TABLE product (
  product_id     INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(100) NOT NULL,
  category       ENUM('hardwood','engineered_wood','laminate','vinyl_plank',
                      'ceramic_tile','porcelain_tile','carpet','other') NOT NULL,
  brand          VARCHAR(80)  NOT NULL,
  material_style VARCHAR(80)  NOT NULL,
  color          VARCHAR(50)  NOT NULL,
  unit_price     DECIMAL(10,2) NOT NULL,
  pricing_unit   ENUM('sq_ft','box','piece') NOT NULL DEFAULT 'sq_ft',
  dimensions     VARCHAR(40)  NULL,            -- e.g. '12" x 24"'
  sqft_per_box   DECIMAL(8,2) NULL,
  description    TEXT NULL,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE, -- retire instead of delete
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT ck_product_price CHECK (unit_price >= 0),
  CONSTRAINT ck_product_box   CHECK (sqft_per_box IS NULL OR sqft_per_box > 0),
  CONSTRAINT ck_product_boxreq CHECK (pricing_unit <> 'box' OR sqft_per_box IS NOT NULL)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. FLOORING_REQUEST  (a client's project request)
-- ---------------------------------------------------------------------
CREATE TABLE flooring_request (
  request_id      INT AUTO_INCREMENT PRIMARY KEY,
  client_id       INT NOT NULL,
  service_address VARCHAR(200) NOT NULL,
  pref_start_date DATE NOT NULL,
  pref_end_date   DATE NULL,
  budget          DECIMAL(10,2) NOT NULL,
  notes           TEXT NULL,
  status          ENUM('submitted','quoted','accepted','rejected','canceled')
                  NOT NULL DEFAULT 'submitted',
  reject_reason   TEXT NULL,                    -- Anna's explanation if rejected
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_request_client FOREIGN KEY (client_id) REFERENCES client(client_id),
  CONSTRAINT ck_request_budget CHECK (budget >= 0),
  CONSTRAINT ck_request_dates  CHECK (pref_end_date IS NULL OR pref_end_date >= pref_start_date),
  CONSTRAINT ck_request_reject CHECK (status <> 'rejected' OR reject_reason IS NOT NULL)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. REQUEST_ROOM  (one or more rooms/areas per request)
--    sqft is always filled in; if length & width are given it must equal L*W.
-- ---------------------------------------------------------------------
CREATE TABLE request_room (
  room_id           INT AUTO_INCREMENT PRIMARY KEY,
  request_id        INT NOT NULL,
  room_type         ENUM('living_room','kitchen','bedroom','bathroom','hallway',
                         'basement','stairs','other') NOT NULL,
  room_label        VARCHAR(60) NULL,           -- free text, e.g. 'Guest bedroom'
  length_ft         DECIMAL(8,2) NULL,
  width_ft          DECIMAL(8,2) NULL,
  sqft              DECIMAL(10,2) NOT NULL,
  product_id        INT NOT NULL,               -- desired flooring
  current_floor     VARCHAR(50) NULL,
  removal_required  BOOLEAN NOT NULL DEFAULT FALSE,
  install_pattern   ENUM('straight','diagonal','herringbone','other') NULL,
  description       TEXT NULL,
  CONSTRAINT fk_room_request FOREIGN KEY (request_id) REFERENCES flooring_request(request_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_room_product FOREIGN KEY (product_id) REFERENCES product(product_id),
  CONSTRAINT ck_room_sqft CHECK (sqft > 0),
  CONSTRAINT ck_room_dims CHECK (
    (length_ft IS NULL AND width_ft IS NULL)
    OR (length_ft > 0 AND width_ft > 0 AND ABS(sqft - length_ft * width_ft) < 0.01))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. REQUEST_PHOTO  (at most 5 per request, enforced by trigger below)
-- ---------------------------------------------------------------------
CREATE TABLE request_photo (
  photo_id    INT AUTO_INCREMENT PRIMARY KEY,
  request_id  INT NOT NULL,
  file_path   VARCHAR(255) NOT NULL,
  uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_photo_request FOREIGN KEY (request_id) REFERENCES flooring_request(request_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. QUOTE  (append-only: a counter-quote is a NEW row, version_no + 1)
--    open_flag / accepted_flag are generated columns that make the UNIQUE
--    keys enforce "at most one open quote" and "at most one accepted quote"
--    per request.
-- ---------------------------------------------------------------------
CREATE TABLE quote (
  quote_id       INT AUTO_INCREMENT PRIMARY KEY,
  request_id     INT NOT NULL,
  version_no     INT NOT NULL,
  waste_pct      DECIMAL(5,2) NOT NULL DEFAULT 10.00,
  material_cost  DECIMAL(10,2) NOT NULL,
  labor_cost     DECIMAL(10,2) NOT NULL,
  other_charges  DECIMAL(10,2) NOT NULL DEFAULT 0,  -- may be negative (discount)
  total_price    DECIMAL(10,2) NOT NULL,
  proposed_start DATE NOT NULL,
  proposed_end   DATE NULL,
  note           TEXT NULL,
  status         ENUM('open','superseded','accepted','rejected','canceled')
                 NOT NULL DEFAULT 'open',
  quoted_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  responded_at   DATETIME NULL,                     -- when accepted/rejected/canceled
  open_flag      TINYINT AS (IF(status = 'open', 1, NULL)) STORED,
  accepted_flag  TINYINT AS (IF(status = 'accepted', 1, NULL)) STORED,
  CONSTRAINT fk_quote_request FOREIGN KEY (request_id) REFERENCES flooring_request(request_id),
  CONSTRAINT uq_quote_version  UNIQUE (request_id, version_no),
  CONSTRAINT uq_quote_one_open UNIQUE (request_id, open_flag),
  CONSTRAINT uq_quote_one_acc  UNIQUE (request_id, accepted_flag),
  CONSTRAINT ck_quote_version CHECK (version_no >= 1),
  CONSTRAINT ck_quote_waste   CHECK (waste_pct BETWEEN 0 AND 100),
  CONSTRAINT ck_quote_costs   CHECK (material_cost >= 0 AND labor_cost >= 0),
  CONSTRAINT ck_quote_total   CHECK (total_price = material_cost + labor_cost + other_charges
                                     AND total_price >= 0),
  CONSTRAINT ck_quote_dates   CHECK (proposed_end IS NULL OR proposed_end >= proposed_start),
  CONSTRAINT ck_quote_resp    CHECK (status IN ('open','superseded') OR responded_at IS NOT NULL)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. QUOTE_ITEM  (line items; discounts use a negative unit_price)
--    Material quantity is in sq ft, already including the waste factor.
-- ---------------------------------------------------------------------
CREATE TABLE quote_item (
  item_id     INT AUTO_INCREMENT PRIMARY KEY,
  quote_id    INT NOT NULL,
  item_type   ENUM('material','removal','labor','underlayment','trim_baseboard',
                   'stairs','delivery','other','discount') NOT NULL,
  description VARCHAR(200) NOT NULL,
  product_id  INT NULL,                     -- for material lines
  room_id     INT NULL,                     -- if the line applies to one room
  quantity    DECIMAL(10,2) NOT NULL,
  unit_price  DECIMAL(10,2) NOT NULL,       -- price per sq ft / per unit
  amount      DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_qitem_quote   FOREIGN KEY (quote_id)   REFERENCES quote(quote_id),
  CONSTRAINT fk_qitem_product FOREIGN KEY (product_id) REFERENCES product(product_id),
  CONSTRAINT fk_qitem_room    FOREIGN KEY (room_id)    REFERENCES request_room(room_id),
  CONSTRAINT ck_qitem_qty    CHECK (quantity > 0),
  CONSTRAINT ck_qitem_amount CHECK (amount = ROUND(quantity * unit_price, 2)),
  CONSTRAINT ck_qitem_sign   CHECK (item_type = 'discount' OR unit_price >= 0),
  CONSTRAINT ck_qitem_disc   CHECK (item_type <> 'discount' OR unit_price <= 0),
  CONSTRAINT ck_qitem_matprod CHECK (item_type <> 'material' OR product_id IS NOT NULL)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. NEGOTIATION_MESSAGE  (every note, counterproposal and response;
--    rows can never be updated or deleted: see triggers below)
-- ---------------------------------------------------------------------
CREATE TABLE negotiation_message (
  msg_id          INT AUTO_INCREMENT PRIMARY KEY,
  request_id      INT NOT NULL,
  quote_id        INT NULL,                 -- quote this message responds to / accompanies
  sender_role     ENUM('client','anna') NOT NULL,
  msg_type        ENUM('note','counterproposal','quote','rejection',
                       'cancellation','acceptance') NOT NULL,
  message         TEXT NOT NULL,
  proposed_budget DECIMAL(10,2) NULL,       -- client counterproposal details
  proposed_start  DATE NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_nmsg_request FOREIGN KEY (request_id) REFERENCES flooring_request(request_id),
  CONSTRAINT fk_nmsg_quote   FOREIGN KEY (quote_id)   REFERENCES quote(quote_id),
  CONSTRAINT ck_nmsg_budget  CHECK (proposed_budget IS NULL OR proposed_budget >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 9. ORDERS  (created when a quote is accepted; one order per quote)
-- ---------------------------------------------------------------------
CREATE TABLE orders (
  order_id            INT AUTO_INCREMENT PRIMARY KEY,
  quote_id            INT NOT NULL,
  request_id          INT NOT NULL,
  client_id           INT NOT NULL,
  service_address     VARCHAR(200) NOT NULL,   -- snapshot
  agreed_price        DECIMAL(10,2) NOT NULL,  -- snapshot of quote total
  scheduled_start     DATE NOT NULL,
  scheduled_end       DATE NULL,
  actual_install_date DATE NULL,
  completion_date     DATE NULL,
  completion_notes    TEXT NULL,
  status              ENUM('scheduled','in_progress','completed','canceled')
                      NOT NULL DEFAULT 'scheduled',
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_order_quote UNIQUE (quote_id),
  CONSTRAINT fk_order_quote   FOREIGN KEY (quote_id)   REFERENCES quote(quote_id),
  CONSTRAINT fk_order_request FOREIGN KEY (request_id) REFERENCES flooring_request(request_id),
  CONSTRAINT fk_order_client  FOREIGN KEY (client_id)  REFERENCES client(client_id),
  CONSTRAINT ck_order_price  CHECK (agreed_price >= 0),
  CONSTRAINT ck_order_sched  CHECK (scheduled_end IS NULL OR scheduled_end >= scheduled_start),
  CONSTRAINT ck_order_done   CHECK (completion_date IS NULL OR actual_install_date IS NULL
                                    OR completion_date >= actual_install_date),
  CONSTRAINT ck_order_compl  CHECK (status <> 'completed' OR completion_date IS NOT NULL)
) ENGINE=InnoDB;

-- Rooms/areas covered by the order, with the product agreed for each
CREATE TABLE order_room (
  order_id   INT NOT NULL,
  room_id    INT NOT NULL,
  product_id INT NOT NULL,
  sqft       DECIMAL(10,2) NOT NULL,           -- snapshot of the room area
  PRIMARY KEY (order_id, room_id),
  CONSTRAINT fk_oroom_order   FOREIGN KEY (order_id)   REFERENCES orders(order_id),
  CONSTRAINT fk_oroom_room    FOREIGN KEY (room_id)    REFERENCES request_room(room_id),
  CONSTRAINT fk_oroom_product FOREIGN KEY (product_id) REFERENCES product(product_id),
  CONSTRAINT ck_oroom_sqft CHECK (sqft > 0)
) ENGINE=InnoDB;

-- Expected vs. actual material per product (quantities in sq ft)
CREATE TABLE order_material (
  order_id       INT NOT NULL,
  product_id     INT NOT NULL,
  estimated_qty  DECIMAL(10,2) NOT NULL,       -- includes waste
  actual_qty     DECIMAL(10,2) NULL,           -- filled in by Anna after install
  price_per_sqft DECIMAL(10,2) NOT NULL,       -- snapshot of price at order time
  PRIMARY KEY (order_id, product_id),
  CONSTRAINT fk_omat_order   FOREIGN KEY (order_id)   REFERENCES orders(order_id),
  CONSTRAINT fk_omat_product FOREIGN KEY (product_id) REFERENCES product(product_id),
  CONSTRAINT ck_omat_est    CHECK (estimated_qty > 0),
  CONSTRAINT ck_omat_actual CHECK (actual_qty IS NULL OR actual_qty >= 0),
  CONSTRAINT ck_omat_price  CHECK (price_per_sqft >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 10. BILL  (append-only versions: a revision is a NEW row, version_no + 1)
--     current_flag makes UNIQUE(order_id, current_flag) allow only one
--     non-superseded bill per order.
-- ---------------------------------------------------------------------
CREATE TABLE bill (
  bill_id      INT AUTO_INCREMENT PRIMARY KEY,
  order_id     INT NOT NULL,
  version_no   INT NOT NULL,
  amount_due   DECIMAL(10,2) NOT NULL,
  status       ENUM('unpaid','disputed','paid','superseded') NOT NULL DEFAULT 'unpaid',
  note         TEXT NULL,
  issued_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  current_flag TINYINT AS (IF(status = 'superseded', NULL, 1)) STORED,
  CONSTRAINT fk_bill_order FOREIGN KEY (order_id) REFERENCES orders(order_id),
  CONSTRAINT uq_bill_version UNIQUE (order_id, version_no),
  CONSTRAINT uq_bill_current UNIQUE (order_id, current_flag),
  CONSTRAINT ck_bill_version CHECK (version_no >= 1),
  CONSTRAINT ck_bill_amount  CHECK (amount_due >= 0)
) ENGINE=InnoDB;

CREATE TABLE bill_item (
  item_id     INT AUTO_INCREMENT PRIMARY KEY,
  bill_id     INT NOT NULL,
  item_type   ENUM('material','removal','labor','underlayment','trim_baseboard',
                   'stairs','delivery','subfloor_repair','upgrade','other',
                   'discount','credit') NOT NULL,
  description VARCHAR(200) NOT NULL,
  quantity    DECIMAL(10,2) NOT NULL,
  unit_price  DECIMAL(10,2) NOT NULL,          -- negative for discount / credit
  amount      DECIMAL(12,2) NOT NULL,
  CONSTRAINT fk_bitem_bill FOREIGN KEY (bill_id) REFERENCES bill(bill_id),
  CONSTRAINT ck_bitem_qty    CHECK (quantity > 0),
  CONSTRAINT ck_bitem_amount CHECK (amount = ROUND(quantity * unit_price, 2)),
  CONSTRAINT ck_bitem_sign   CHECK (item_type IN ('discount','credit') OR unit_price >= 0),
  CONSTRAINT ck_bitem_disc   CHECK (item_type NOT IN ('discount','credit') OR unit_price <= 0)
) ENGINE=InnoDB;

-- Disputes and Anna's responses (append-only, see triggers below)
CREATE TABLE bill_message (
  msg_id      INT AUTO_INCREMENT PRIMARY KEY,
  bill_id     INT NOT NULL,
  sender_role ENUM('client','anna') NOT NULL,
  msg_type    ENUM('dispute','explanation','adjustment','discount','credit','revision')
              NOT NULL,
  message     TEXT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_bmsg_bill FOREIGN KEY (bill_id) REFERENCES bill(bill_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 11. PAYMENT  (one payment per bill version; paid with the card on file)
-- ---------------------------------------------------------------------
CREATE TABLE payment (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  bill_id    INT NOT NULL,
  client_id  INT NOT NULL,
  amount     DECIMAL(10,2) NOT NULL,
  card_last4 CHAR(4) NOT NULL,
  paid_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_payment_bill UNIQUE (bill_id),
  CONSTRAINT fk_pay_bill   FOREIGN KEY (bill_id)   REFERENCES bill(bill_id),
  CONSTRAINT fk_pay_client FOREIGN KEY (client_id) REFERENCES client(client_id),
  CONSTRAINT ck_pay_amount CHECK (amount > 0),
  CONSTRAINT ck_pay_last4  CHECK (card_last4 REGEXP '^[0-9]{4}$')
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- VIEW: total requested floor area per request (calculated, not stored)
-- ---------------------------------------------------------------------
CREATE VIEW v_request_area AS
SELECT r.request_id, COUNT(rr.room_id) AS room_count,
       COALESCE(SUM(rr.sqft), 0) AS total_sqft
FROM flooring_request r
LEFT JOIN request_room rr ON rr.request_id = r.request_id
GROUP BY r.request_id;

-- ---------------------------------------------------------------------
-- TRIGGERS  (Workbench understands DELIMITER; keep these lines as-is)
-- ---------------------------------------------------------------------
DELIMITER $$

-- At most 5 photos per request
CREATE TRIGGER trg_photo_limit BEFORE INSERT ON request_photo
FOR EACH ROW
BEGIN
  IF (SELECT COUNT(*) FROM request_photo WHERE request_id = NEW.request_id) >= 5 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'A request may have at most 5 photos';
  END IF;
END$$

-- Negotiation and bill history can never be edited or removed
CREATE TRIGGER trg_nmsg_no_update BEFORE UPDATE ON negotiation_message
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'negotiation_message is append-only'$$
CREATE TRIGGER trg_nmsg_no_delete BEFORE DELETE ON negotiation_message
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'negotiation_message is append-only'$$
CREATE TRIGGER trg_bmsg_no_update BEFORE UPDATE ON bill_message
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'bill_message is append-only'$$
CREATE TRIGGER trg_bmsg_no_delete BEFORE DELETE ON bill_message
FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'bill_message is append-only'$$

-- Quote and bill amounts are frozen once written (only status / response
-- fields may change); a new price means a new version row.
CREATE TRIGGER trg_quote_frozen BEFORE UPDATE ON quote
FOR EACH ROW
BEGIN
  IF NEW.request_id <> OLD.request_id OR NEW.version_no <> OLD.version_no
     OR NEW.waste_pct <> OLD.waste_pct OR NEW.material_cost <> OLD.material_cost
     OR NEW.labor_cost <> OLD.labor_cost OR NEW.other_charges <> OLD.other_charges
     OR NEW.total_price <> OLD.total_price OR NEW.proposed_start <> OLD.proposed_start THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Quote amounts are frozen; create a new version instead';
  END IF;
END$$

CREATE TRIGGER trg_bill_frozen BEFORE UPDATE ON bill
FOR EACH ROW
BEGIN
  IF NEW.order_id <> OLD.order_id OR NEW.version_no <> OLD.version_no
     OR NEW.amount_due <> OLD.amount_due OR NEW.issued_at <> OLD.issued_at THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Bill amounts are frozen; create a new version instead';
  END IF;
END$$

DELIMITER ;

-- ---------------------------------------------------------------------
-- Helpful indexes for dashboard queries
-- ---------------------------------------------------------------------
CREATE INDEX ix_request_client ON flooring_request(client_id);
CREATE INDEX ix_quote_status   ON quote(status, responded_at);
CREATE INDEX ix_bill_status    ON bill(status, issued_at);
CREATE INDEX ix_order_status   ON orders(status);
