-- =====================================================================
-- Seed data. Run AFTER schema.sql.
-- Must eventually give non-empty before/after results for all 10
-- dashboard queries (Justin: append your demo chains in section 3).
-- =====================================================================
USE flooring_db;

-- ---------------------------------------------------------------------
-- 1. Anna Johnson (admin).   Login: anna@flooring.test / Admin123!
-- ---------------------------------------------------------------------
INSERT INTO client (first_name, last_name, address, phone, email, password_hash, role,
                    card_holder, card_brand, card_last4, card_exp_month, card_exp_year)
VALUES ('Anna', 'Johnson', '100 Contractor Way, Atlanta, GA 30303', '404-555-0100',
        'anna@flooring.test', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6',
        'admin', 'Anna Johnson', 'Visa', '4242', 12, 2030);

-- ---------------------------------------------------------------------
-- 2. Product catalog (the assignment's examples plus a few more)
-- ---------------------------------------------------------------------
INSERT INTO product (name, category, brand, material_style, color, unit_price, pricing_unit,
                     dimensions, sqft_per_box, description) VALUES
('Solid Oak Hardwood',      'hardwood',        'Bruce',      'Solid oak',          'Natural',    7.50, 'sq_ft', '3.25" x random', 20.00, 'Classic solid oak planks'),
('Luxury Vinyl Plank',      'vinyl_plank',     'CoreTec',    'Waterproof LVP',     'Gray Oak',   4.25, 'sq_ft', '7" x 48"',       23.80, 'Waterproof, good for basements'),
('Porcelain Tile 12x24',    'porcelain_tile',  'Daltile',    'Matte porcelain',    'Charcoal',   3.95, 'sq_ft', '12" x 24"',      15.00, NULL),
('Ceramic Tile 12x12',      'ceramic_tile',    'Mohawk',     'Glazed ceramic',     'Beige',      2.75, 'sq_ft', '12" x 12"',      16.00, NULL),
('Plush Carpet',            'carpet',          'Shaw',       'Cut pile',           'Cream',      3.25, 'sq_ft', NULL,             NULL,  'Soft, stain resistant'),
('Engineered Walnut',       'engineered_wood', 'Mohawk',     'Engineered walnut',  'Walnut',     6.80, 'sq_ft', '5" x 48"',       25.00, NULL),
('Laminate Harvest Oak',    'laminate',        'Pergo',      'Water-resistant',    'Harvest Oak',2.10, 'sq_ft', '7.5" x 47"',     19.60, 'Budget-friendly, pet friendly'),
('Cork Underlay Roll',      'other',           'QEP',        'Cork underlayment',  'Natural',    0.65, 'sq_ft', NULL,             NULL,  NULL);

-- ---------------------------------------------------------------------
-- 3. DEMO DATA FOR DASHBOARD QUERIES 1-10
--    3a is Jordan's (queries 1-5), 3b is Justin's (queries 6-10).
--    See docs/TODO-jordan.md and docs/TODO-justin.md.
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- 3a. JORDAN: shared clients and request/quote/negotiation chains.
--     All clients log in with password Admin123! (same bcrypt hash as Anna).
--     Client ids 6 (Liam) and 7 (Sofia) are reserved for Justin's bill chains (queries 6-10);
--     until he adds requests for them they also appear in query 4 (registered but inactive).
--     Dates are backdated on purpose so the dashboard queries have history to show.
--     Generated with the backend's own pricing code, so every total satisfies the CHECK constraints.
-- ---------------------------------------------------------------------
INSERT INTO client (client_id, first_name, last_name, address, phone, email, password_hash, role,
                    card_holder, card_brand, card_last4, card_exp_month, card_exp_year, registered_at) VALUES
  (2, 'Maya', 'Patel', '22 Maple Street, Atlanta, GA 30305', '404-555-0111', 'maya.patel@example.com', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6', 'client', 'Maya Patel', 'Visa', '1111', 8, 2029, '2026-07-02 10:00:00'),
  (3, 'Carlos', 'Rivera', '410 Peachtree Hills Ave, Atlanta, GA 30305', '404-555-0112', 'carlos.rivera@example.com', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6', 'client', 'Carlos Rivera', 'Mastercard', '2222', 5, 2028, '2026-07-15 14:20:00'),
  (4, 'Devon', 'Brooks', '75 Ridge Road, Decatur, GA 30030', '404-555-0113', 'devon.brooks@example.com', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6', 'client', 'Devon Brooks', 'Visa', '3333', 11, 2027, '2026-08-20 09:05:00'),
  (5, 'Hannah', 'Kim', '18 Orchard Lane, Roswell, GA 30075', '404-555-0114', 'hannah.kim@example.com', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6', 'client', 'Hannah Kim', 'Visa', '4444', 3, 2030, '2026-09-10 16:45:00'),
  (6, 'Liam', 'O''Connor', '3 Harbor Court, Smyrna, GA 30080', '404-555-0115', 'liam.oconnor@example.com', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6', 'client', 'Liam O''Connor', 'Amex', '5555', 6, 2028, '2026-07-05 11:30:00'),
  (7, 'Sofia', 'Alvarez', '88 Willow Creek Dr, Alpharetta, GA 30009', '404-555-0116', 'sofia.alvarez@example.com', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6', 'client', 'Sofia Alvarez', 'Visa', '6666', 9, 2029, '2026-07-08 13:10:00'),
  (8, 'Ethan', 'Wright', '9 Lakeview Drive, Marietta, GA 30060', '404-555-0117', 'ethan.wright@example.com', '$2b$10$1DQCDCVqx8IFhL5cQZiqMuyY32mriLznp5wz4qk7a5AYN534GoBn6', 'client', 'Ethan Wright', 'Mastercard', '7777', 1, 2031, '2026-11-01 08:30:00');

-- Requests: Maya (2 accepted jobs), Carlos (negotiated job), Devon (3 requests, none accepted),
-- Hannah (none), Ethan (one waiting for a quote, one accepted and in progress)
INSERT INTO flooring_request (request_id, client_id, service_address, pref_start_date, pref_end_date, budget, notes, status, reject_reason, created_at) VALUES
  (1, 2, '22 Maple Street, Atlanta, GA 30305', '2026-09-01', '2026-09-15', 9000, 'Two rooms with old carpet. Dog at home, please call before arriving.', 'accepted', NULL, '2026-08-10 09:15:00'),
  (2, 2, '22 Maple Street, Atlanta, GA 30305', '2026-10-10', '2026-10-15', 2500, NULL, 'accepted', NULL, '2026-09-18 19:40:00'),
  (3, 3, '410 Peachtree Hills Ave, Atlanta, GA 30305', '2026-10-25', '2026-11-05', 4000, 'Basement stays dry; it was waterproofed last year.', 'accepted', NULL, '2026-10-02 08:40:00'),
  (4, 4, '75 Ridge Road, Decatur, GA 30030', '2026-09-20', NULL, 800, NULL, 'rejected', 'Sorry, a single 140 sq ft room is below the minimum job size I can take on this season. Please try a flooring store for materials only.', '2026-09-01 12:00:00'),
  (5, 4, '75 Ridge Road, Decatur, GA 30030', '2026-11-01', '2026-11-10', 1500, 'Looking for the cheapest hardwood option.', 'canceled', NULL, '2026-10-05 18:25:00'),
  (6, 4, '75 Ridge Road, Decatur, GA 30030', '2026-12-10', NULL, 700, NULL, 'quoted', NULL, '2026-11-10 10:10:00'),
  (7, 8, '9 Lakeview Drive, Marietta, GA 30060', '2026-12-15', '2026-12-20', 1800, 'Need this done before the holidays.', 'submitted', NULL, '2026-11-20 15:00:00'),
  (8, 8, '9 Lakeview Drive, Marietta, GA 30060', '2026-12-02', '2026-12-10', 12000, 'Open plan ground floor.', 'accepted', NULL, '2026-11-18 11:35:00');

INSERT INTO request_room (room_id, request_id, room_type, room_label, length_ft, width_ft, sqft, product_id, current_floor, removal_required, install_pattern, description) VALUES
  (1, 1, 'living_room', 'Living room', 25, 16, 400, 1, 'Carpet', 1, 'straight', NULL),
  (2, 1, 'bedroom', 'Master bedroom', 20, 10, 200, 1, 'Carpet', 1, 'straight', NULL),
  (3, 2, 'kitchen', 'Kitchen', 15, 10, 150, 3, 'Vinyl sheet', 1, 'straight', 'Keep the island in place if possible.'),
  (4, 3, 'basement', 'Finished basement', 20, 30, 600, 2, 'Concrete', 0, 'straight', NULL),
  (5, 4, 'bedroom', 'Spare bedroom', 14, 10, 140, 7, 'Carpet', 1, 'straight', NULL),
  (6, 5, 'living_room', 'Living room', NULL, NULL, 250, 1, 'Carpet', 1, 'diagonal', NULL),
  (7, 6, 'hallway', 'Upstairs hallway', 15, 6, 90, 2, 'Carpet', 1, 'straight', NULL),
  (8, 7, 'kitchen', 'Kitchen', 12, 15, 180, 4, 'Linoleum', 1, 'straight', NULL),
  (9, 8, 'living_room', 'Great room', 25, 20, 500, 6, 'Carpet', 1, 'straight', NULL),
  (10, 8, 'other', 'Sunroom', 15, 20, 300, 6, 'Tile', 1, 'straight', NULL);

-- Quotes (money columns follow the app: material / labor+removal+stairs / everything else)
INSERT INTO quote (quote_id, request_id, version_no, waste_pct, material_cost, labor_cost, other_charges, total_price, proposed_start, proposed_end, note, status, quoted_at, responded_at) VALUES
  (1, 1, 1, 10, 4950, 2310, 390, 7650, '2026-09-01', '2026-09-05', 'Includes carpet removal and underlayment for both rooms. Install takes about 4 days.', 'accepted', '2026-08-12 10:00:00', '2026-08-14 16:30:00'),
  (2, 2, 1, 10, 651.75, 937.5, 0, 1589.25, '2026-10-12', '2026-10-14', 'Kitchen tile with new vinyl removed first.', 'accepted', '2026-09-20 09:30:00', '2026-09-25 14:00:00'),
  (3, 3, 1, 10, 2805, 1740, 520, 5065, '2026-10-25', '2026-11-02', 'Waterproof LVP across the whole basement.', 'superseded', '2026-10-04 11:15:00', NULL),
  (4, 3, 2, 5, 2677.5, 1740, 270, 4687.5, '2026-10-28', '2026-11-02', 'Lowered waste to 5% (simple rectangle) and added a discount. This is the best price I can offer.', 'accepted', '2026-10-08 10:20:00', '2026-10-10 12:00:00'),
  (5, 5, 1, 10, 2062.5, 1275, 0, 3337.5, '2026-11-03', '2026-11-06', 'Solid oak, installed on the diagonal.', 'rejected', '2026-10-07 13:00:00', '2026-10-09 20:15:00'),
  (6, 6, 1, 10, 420.75, 315, 0, 735.75, '2026-12-12', '2026-12-13', 'LVP for the upstairs hallway.', 'open', '2026-11-12 09:50:00', NULL),
  (7, 8, 1, 10, 5984, 3360, 640, 9984, '2026-12-02', '2026-12-08', 'Engineered walnut throughout the great room and sunroom.', 'accepted', '2026-11-24 14:05:00', '2026-12-01 10:30:00');

INSERT INTO quote_item (quote_id, item_type, description, product_id, room_id, quantity, unit_price, amount) VALUES
  (1, 'material', 'Solid Oak Hardwood for Living room (400 sq ft + 10% waste)', 1, 1, 440, 7.5, 3300),
  (1, 'material', 'Solid Oak Hardwood for Master bedroom (200 sq ft + 10% waste)', 1, 2, 220, 7.5, 1650),
  (1, 'removal', 'Carpet removal and disposal', NULL, NULL, 600, 0.6, 360),
  (1, 'labor', 'Hardwood installation labor', NULL, NULL, 600, 3.25, 1950),
  (1, 'underlayment', 'Cork underlay', NULL, NULL, 600, 0.65, 390),
  (2, 'material', 'Porcelain Tile 12x24 for Kitchen (150 sq ft + 10% waste)', 3, 3, 165, 3.95, 651.75),
  (2, 'removal', 'Old floor removal', NULL, NULL, 150, 0.75, 112.5),
  (2, 'labor', 'Tile installation labor', NULL, NULL, 150, 5.5, 825),
  (3, 'material', 'Luxury Vinyl Plank for Finished basement (600 sq ft + 10% waste)', 2, 4, 660, 4.25, 2805),
  (3, 'labor', 'LVP installation labor', NULL, NULL, 600, 2.9, 1740),
  (3, 'underlayment', 'Moisture barrier underlay', NULL, NULL, 600, 0.4, 240),
  (3, 'trim_baseboard', 'Baseboard and trim', NULL, NULL, 1, 280, 280),
  (4, 'material', 'Luxury Vinyl Plank for Finished basement (600 sq ft + 5% waste)', 2, 4, 630, 4.25, 2677.5),
  (4, 'labor', 'LVP installation labor', NULL, NULL, 600, 2.9, 1740),
  (4, 'underlayment', 'Moisture barrier underlay', NULL, NULL, 600, 0.4, 240),
  (4, 'trim_baseboard', 'Baseboard and trim', NULL, NULL, 1, 280, 280),
  (4, 'discount', 'Budget adjustment', NULL, NULL, 1, -250, -250),
  (5, 'material', 'Solid Oak Hardwood for Living room (250 sq ft + 10% waste)', 1, 6, 275, 7.5, 2062.5),
  (5, 'removal', 'Carpet removal', NULL, NULL, 250, 0.6, 150),
  (5, 'labor', 'Diagonal installation labor', NULL, NULL, 250, 4.5, 1125),
  (6, 'material', 'Luxury Vinyl Plank for Upstairs hallway (90 sq ft + 10% waste)', 2, 7, 99, 4.25, 420.75),
  (6, 'removal', 'Carpet removal', NULL, NULL, 90, 0.6, 54),
  (6, 'labor', 'LVP installation labor', NULL, NULL, 90, 2.9, 261),
  (7, 'material', 'Engineered Walnut for Great room (500 sq ft + 10% waste)', 6, 9, 550, 6.8, 3740),
  (7, 'material', 'Engineered Walnut for Sunroom (300 sq ft + 10% waste)', 6, 10, 330, 6.8, 2244),
  (7, 'removal', 'Carpet and tile removal', NULL, NULL, 800, 0.8, 640),
  (7, 'labor', 'Walnut installation labor', NULL, NULL, 800, 3.4, 2720),
  (7, 'underlayment', 'Cork underlay', NULL, NULL, 800, 0.65, 520),
  (7, 'delivery', 'Material delivery', NULL, NULL, 1, 120, 120);

-- Negotiation history (append-only table; rows are inserted in time order)
INSERT INTO negotiation_message (request_id, quote_id, sender_role, msg_type, message, proposed_budget, proposed_start, created_at) VALUES
  (1, 1, 'anna', 'quote', 'Includes carpet removal and underlayment for both rooms. Install takes about 4 days.', NULL, NULL, '2026-08-12 10:00:00'),
  (1, 1, 'client', 'acceptance', 'I accept this quote.', NULL, NULL, '2026-08-14 16:30:00'),
  (4, NULL, 'anna', 'rejection', 'Sorry, a single 140 sq ft room is below the minimum job size I can take on this season. Please try a flooring store for materials only.', NULL, NULL, '2026-09-03 10:20:00'),
  (2, 2, 'anna', 'quote', 'Kitchen tile with new vinyl removed first.', NULL, NULL, '2026-09-20 09:30:00'),
  (2, 2, 'client', 'acceptance', 'I accept this quote.', NULL, NULL, '2026-09-25 14:00:00'),
  (3, 3, 'anna', 'quote', 'Waterproof LVP across the whole basement.', NULL, NULL, '2026-10-04 11:15:00'),
  (3, 3, 'client', 'counterproposal', 'This is a bit over my budget of $4,000. Could you lower it, and start a few days later?', 4000, '2026-10-28', '2026-10-06 19:45:00'),
  (5, 5, 'anna', 'quote', 'Solid oak, installed on the diagonal.', NULL, NULL, '2026-10-07 13:00:00'),
  (3, 4, 'anna', 'quote', 'Lowered waste to 5% (simple rectangle) and added a discount. This is the best price I can offer.', NULL, NULL, '2026-10-08 10:20:00'),
  (5, 5, 'client', 'rejection', 'Too expensive for me right now, sorry.', NULL, NULL, '2026-10-09 20:15:00'),
  (5, NULL, 'client', 'cancellation', 'The client canceled this request.', NULL, NULL, '2026-10-10 08:00:00'),
  (3, 4, 'client', 'acceptance', 'I accept this quote.', NULL, NULL, '2026-10-10 12:00:00'),
  (6, 6, 'anna', 'quote', 'LVP for the upstairs hallway.', NULL, NULL, '2026-11-12 09:50:00'),
  (8, 7, 'anna', 'quote', 'Engineered walnut throughout the great room and sunroom.', NULL, NULL, '2026-11-24 14:05:00'),
  (8, 7, 'client', 'acceptance', 'I accept this quote.', NULL, NULL, '2026-12-01 10:30:00');

-- Orders created from the accepted quotes (same shape as services/orders.js produces).
-- Orders 1-3 are completed AND paid (queries 1 and 5: orders 1 and 3 tie at 600 sq ft).
-- Order 4 (800 sq ft) is in progress: when Anna completes and bills it, it becomes the largest project.
-- Justin: extend these with more bills/payments for queries 6-10 in section 3b.
INSERT INTO orders (order_id, quote_id, request_id, client_id, service_address, agreed_price, scheduled_start, scheduled_end, actual_install_date, completion_date, completion_notes, status, created_at) VALUES
  (1, 1, 1, 2, '22 Maple Street, Atlanta, GA 30305', 7650, '2026-09-01', '2026-09-05', '2026-09-01', '2026-09-04', 'Finished a day early. Client was happy with the result.', 'completed', '2026-08-14 16:30:00'),
  (2, 2, 2, 2, '22 Maple Street, Atlanta, GA 30305', 1589.25, '2026-10-12', '2026-10-14', '2026-10-12', '2026-10-14', 'Subfloor was level, no extra work.', 'completed', '2026-09-25 14:00:00'),
  (3, 4, 3, 3, '410 Peachtree Hills Ave, Atlanta, GA 30305', 4687.5, '2026-10-28', '2026-11-02', '2026-10-28', '2026-11-02', NULL, 'completed', '2026-10-10 12:00:00'),
  (4, 7, 8, 8, '9 Lakeview Drive, Marietta, GA 30060', 9984, '2026-12-02', '2026-12-08', '2026-12-02', NULL, NULL, 'in_progress', '2026-12-01 10:30:00');

INSERT INTO order_room (order_id, room_id, product_id, sqft) VALUES
  (1, 1, 1, 400),
  (1, 2, 1, 200),
  (2, 3, 3, 150),
  (3, 4, 2, 600),
  (4, 9, 6, 500),
  (4, 10, 6, 300);

-- Completed orders used exactly the estimated amount (Justin makes some go over for query 7)
INSERT INTO order_material (order_id, product_id, estimated_qty, actual_qty, price_per_sqft) VALUES
  (1, 1, 660, 660, 7.5),
  (2, 3, 165, 165, 3.95),
  (3, 2, 630, 630, 4.25),
  (4, 6, 880, NULL, 6.8);

-- One simple paid bill per completed order
INSERT INTO bill (bill_id, order_id, version_no, amount_due, status, note, issued_at) VALUES
  (1, 1, 1, 7650, 'paid', NULL, '2026-09-04 17:00:00'),
  (2, 2, 1, 1589.25, 'paid', NULL, '2026-10-14 18:00:00'),
  (3, 3, 1, 4687.5, 'paid', NULL, '2026-11-02 16:30:00');
INSERT INTO bill_item (bill_id, item_type, description, quantity, unit_price, amount) VALUES
  (1, 'other', 'Project total as agreed in the accepted quote', 1, 7650, 7650),
  (2, 'other', 'Project total as agreed in the accepted quote', 1, 1589.25, 1589.25),
  (3, 'other', 'Project total as agreed in the accepted quote', 1, 4687.5, 4687.5);
INSERT INTO payment (bill_id, client_id, amount, card_last4, paid_at) VALUES
  (1, 2, 7650, '1111', '2026-09-06 11:20:00'),
  (2, 2, 1589.25, '1111', '2026-10-15 09:10:00'),
  (3, 3, 4687.5, '2222', '2026-11-03 20:05:00');

-- ---------------------------------------------------------------------
-- 3b. JUSTIN: orders, bills, disputes and payments for queries 6-10.
--     Add below. Ids already used: clients 1-8, requests 1-8, quotes 1-7,
--     orders 1-4, bills 1-3 (see 3a). Clients 6 (Liam) and 7 (Sofia) are yours:
--     they have no requests yet, so give them whatever chains queries 8-10 need.
-- ---------------------------------------------------------------------

START TRANSACTION;

-- =====================================================
-- JUSTIN: Dashboard demonstration data (Queries 6-10)
-- =====================================================

-- Liam's first project: completed with an overdue bill.

SET @client_id = 6;
SET @product_id = 1;
SET @issued_at = DATE_SUB(NOW(), INTERVAL 30 DAY);

-- 1. Create flooring request.
INSERT INTO flooring_request (
    client_id, service_address, pref_start_date,
    pref_end_date, budget, notes, status, created_at
)
VALUES (
    @client_id,
    '3 Harbor Court, Smyrna, GA 30080',
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    4000,
    'Demo: hardwood installation for living room.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 20 DAY)
);

SET @request_id = LAST_INSERT_ID();

-- 2. Create request room.
INSERT INTO request_room (
    request_id, room_type, room_label,
    length_ft, width_ft, sqft, product_id,
    current_floor, removal_required, install_pattern
)
VALUES (
    @request_id, 'living_room', 'Living room',
    20, 15, 300, @product_id,
    'Carpet', 1, 'straight'
);

SET @room_id = LAST_INSERT_ID();

-- 3. Create accepted quote.
INSERT INTO quote (
    request_id, version_no, waste_pct,
    material_cost, labor_cost, other_charges,
    total_price, proposed_start, proposed_end,
    note, status, quoted_at, responded_at
)
VALUES (
    @request_id, 1, 10,
    2475, 1155, 0, 3630,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Hardwood materials, removal and installation.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 18 DAY),
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @quote_id = LAST_INSERT_ID();

-- 4. Create quote items.
INSERT INTO quote_item (
    quote_id, item_type, description,
    product_id, room_id, quantity, unit_price, amount
)
VALUES
    (@quote_id, 'material', 'Solid Oak Hardwood',
     @product_id, @room_id, 330, 7.50, 2475),

    (@quote_id, 'labor', 'Hardwood installation labor',
     NULL, NULL, 300, 3.25, 975),

    (@quote_id, 'removal', 'Carpet removal',
     NULL, NULL, 300, 0.60, 180);

-- 5. Create negotiation history.
INSERT INTO negotiation_message (
    request_id, quote_id, sender_role,
    msg_type, message, created_at
)
VALUES
    (@request_id, @quote_id, 'anna', 'quote',
     'Quote includes materials, removal and installation.',
     DATE_SUB(@issued_at, INTERVAL 18 DAY)),

    (@request_id, @quote_id, 'client', 'acceptance',
     'I accept this quote.',
     DATE_SUB(@issued_at, INTERVAL 17 DAY));

-- 6. Create completed order.
INSERT INTO orders (
    quote_id, request_id, client_id,
    service_address, agreed_price,
    scheduled_start, scheduled_end,
    actual_install_date, completion_date,
    completion_notes, status, created_at
)
VALUES (
    @quote_id, @request_id, @client_id,
    '3 Harbor Court, Smyrna, GA 30080',
    3630,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Installation completed with additional material usage.',
    'completed',
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @order_id = LAST_INSERT_ID();

-- 7. Create order room.
INSERT INTO order_room (
    order_id, room_id, product_id, sqft
)
VALUES (
    @order_id, @room_id, @product_id, 300
);

-- 8. Record actual material usage.
INSERT INTO order_material (
    order_id, product_id, estimated_qty,
    actual_qty, price_per_sqft
)
VALUES (
    @order_id, @product_id, 330, 370, 7.50
);

-- 9. Create overdue unpaid bill.
INSERT INTO bill (
    order_id, version_no, amount_due,
    status, note, issued_at
)
VALUES (
    @order_id, 1, 3930, 'unpaid',
    'Final bill includes additional hardwood material.',
    @issued_at
);

SET @bill_id = LAST_INSERT_ID();

-- 10. Create itemized bill charges.
INSERT INTO bill_item (
    bill_id, item_type, description,
    quantity, unit_price, amount
)
VALUES
    (@bill_id, 'material', 'Actual hardwood material used',
     370, 7.50, 2775),

    (@bill_id, 'labor', 'Hardwood installation labor',
     300, 3.25, 975),

    (@bill_id, 'removal', 'Carpet removal',
     300, 0.60, 180);

-- =====================================================
-- Liam's second project: bill paid 20 days after issuance
-- =====================================================

SET @client_id = 6;
SET @product_id = 2;
SET @issued_at = DATE_SUB(NOW(), INTERVAL 45 DAY);

-- 1. Create flooring request.
INSERT INTO flooring_request (
    client_id, service_address, pref_start_date,
    pref_end_date, budget, notes, status, created_at
)
VALUES (
    @client_id,
    '3 Harbor Court, Smyrna, GA 30080',
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    2000,
    'Demo: vinyl flooring installation for bedroom.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 20 DAY)
);

SET @request_id = LAST_INSERT_ID();

-- 2. Create request room.
INSERT INTO request_room (
    request_id, room_type, room_label,
    length_ft, width_ft, sqft, product_id,
    current_floor, removal_required, install_pattern
)
VALUES (
    @request_id, 'bedroom', 'Guest bedroom',
    20, 10, 200, @product_id,
    'Carpet', 1, 'straight'
);

SET @room_id = LAST_INSERT_ID();

-- 3. Create accepted quote.
INSERT INTO quote (
    request_id, version_no, waste_pct,
    material_cost, labor_cost, other_charges,
    total_price, proposed_start, proposed_end,
    note, status, quoted_at, responded_at
)
VALUES (
    @request_id, 1, 10,
    935, 1030, 0, 1965,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Vinyl materials, removal and installation.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 18 DAY),
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @quote_id = LAST_INSERT_ID();

-- 4. Create quote items.
INSERT INTO quote_item (
    quote_id, item_type, description,
    product_id, room_id, quantity, unit_price, amount
)
VALUES
    (@quote_id, 'material', 'Luxury Vinyl Plank',
     @product_id, @room_id, 220, 4.25, 935),

    (@quote_id, 'labor', 'Vinyl installation labor',
     NULL, NULL, 200, 4.40, 880),

    (@quote_id, 'removal', 'Carpet removal',
     NULL, NULL, 200, 0.75, 150);

-- 5. Create negotiation history.
INSERT INTO negotiation_message (
    request_id, quote_id, sender_role,
    msg_type, message, created_at
)
VALUES
    (@request_id, @quote_id, 'anna', 'quote',
     'Quote includes vinyl materials and installation.',
     DATE_SUB(@issued_at, INTERVAL 18 DAY)),

    (@request_id, @quote_id, 'client', 'acceptance',
     'I accept this quote.',
     DATE_SUB(@issued_at, INTERVAL 17 DAY));

-- 6. Create completed order.
INSERT INTO orders (
    quote_id, request_id, client_id,
    service_address, agreed_price,
    scheduled_start, scheduled_end,
    actual_install_date, completion_date,
    completion_notes, status, created_at
)
VALUES (
    @quote_id, @request_id, @client_id,
    '3 Harbor Court, Smyrna, GA 30080',
    1965,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Installation completed using estimated material quantity.',
    'completed',
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @order_id = LAST_INSERT_ID();

-- 7. Create order room.
INSERT INTO order_room (
    order_id, room_id, product_id, sqft
)
VALUES (
    @order_id, @room_id, @product_id, 200
);

-- 8. Record actual material usage.
INSERT INTO order_material (
    order_id, product_id, estimated_qty,
    actual_qty, price_per_sqft
)
VALUES (
    @order_id, @product_id, 220, 220, 4.25
);

-- 9. Create bill.
INSERT INTO bill (
    order_id, version_no, amount_due,
    status, note, issued_at
)
VALUES (
    @order_id, 1, 1965, 'unpaid',
    'Final bill matches the accepted quote.',
    @issued_at
);

SET @bill_id = LAST_INSERT_ID();

-- 10. Create itemized bill charges.
INSERT INTO bill_item (
    bill_id, item_type, description,
    quantity, unit_price, amount
)
VALUES
    (@bill_id, 'material', 'Actual vinyl material used',
     220, 4.25, 935),

    (@bill_id, 'labor', 'Vinyl installation labor',
     200, 4.40, 880),

    (@bill_id, 'removal', 'Carpet removal',
     200, 0.75, 150);

-- 11. Record payment made 20 days after issuance.
INSERT INTO payment (
    bill_id, client_id, amount, card_last4, paid_at
)
SELECT
    @bill_id,
    client_id,
    1965,
    card_last4,
    DATE_ADD(@issued_at, INTERVAL 20 DAY)
FROM client
WHERE client_id = @client_id;

UPDATE bill
SET status = 'paid'
WHERE bill_id = @bill_id;

-- =====================================================
-- Sofia's projects: overdue bill and grace-period payment
-- =====================================================

SET @client_id = 7;
SET @product_id = 2;
SET @issued_at = DATE_SUB(NOW(), INTERVAL 25 DAY);

-- Sofia's first project: outstanding overdue bill.

INSERT INTO flooring_request (
    client_id, service_address, pref_start_date,
    pref_end_date, budget, notes, status, created_at
)
VALUES (
    @client_id,
    '8 Magnolia Lane, Atlanta, GA 30303',
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    2000,
    'Demo: vinyl flooring installation.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 20 DAY)
);

SET @request_id = LAST_INSERT_ID();

INSERT INTO request_room (
    request_id, room_type, room_label,
    length_ft, width_ft, sqft, product_id,
    current_floor, removal_required, install_pattern
)
VALUES (
    @request_id, 'bedroom', 'Bedroom',
    20, 10, 200, @product_id,
    'Carpet', 1, 'straight'
);

SET @room_id = LAST_INSERT_ID();

INSERT INTO quote (
    request_id, version_no, waste_pct,
    material_cost, labor_cost, other_charges,
    total_price, proposed_start, proposed_end,
    note, status, quoted_at, responded_at
)
VALUES (
    @request_id, 1, 10,
    935, 1030, 0, 1965,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Vinyl materials and installation.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 18 DAY),
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @quote_id = LAST_INSERT_ID();

INSERT INTO quote_item (
    quote_id, item_type, description,
    product_id, room_id, quantity, unit_price, amount
)
VALUES
    (@quote_id, 'material', 'Luxury Vinyl Plank',
     @product_id, @room_id, 220, 4.25, 935),
    (@quote_id, 'labor', 'Installation labor',
     NULL, NULL, 200, 4.40, 880),
    (@quote_id, 'removal', 'Carpet removal',
     NULL, NULL, 200, 0.75, 150);

INSERT INTO negotiation_message (
    request_id, quote_id, sender_role,
    msg_type, message, created_at
)
VALUES
    (@request_id, @quote_id, 'anna', 'quote',
     'Quote includes materials and installation.',
     DATE_SUB(@issued_at, INTERVAL 18 DAY)),
    (@request_id, @quote_id, 'client', 'acceptance',
     'I accept this quote.',
     DATE_SUB(@issued_at, INTERVAL 17 DAY));

INSERT INTO orders (
    quote_id, request_id, client_id,
    service_address, agreed_price,
    scheduled_start, scheduled_end,
    actual_install_date, completion_date,
    completion_notes, status, created_at
)
VALUES (
    @quote_id, @request_id, @client_id,
    '8 Magnolia Lane, Atlanta, GA 30303',
    1965,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Installation completed successfully.',
    'completed',
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @order_id = LAST_INSERT_ID();

INSERT INTO order_room (
    order_id, room_id, product_id, sqft
)
VALUES (
    @order_id, @room_id, @product_id, 200
);

INSERT INTO order_material (
    order_id, product_id, estimated_qty,
    actual_qty, price_per_sqft
)
VALUES (
    @order_id, @product_id, 220, 220, 4.25
);

INSERT INTO bill (
    order_id, version_no, amount_due,
    status, note, issued_at
)
VALUES (
    @order_id, 1, 1965, 'unpaid',
    'Final bill matches the accepted quote.',
    @issued_at
);

SET @bill_id = LAST_INSERT_ID();

INSERT INTO bill_item (
    bill_id, item_type, description,
    quantity, unit_price, amount
)
VALUES
    (@bill_id, 'material', 'Actual vinyl material used',
     220, 4.25, 935),
    (@bill_id, 'labor', 'Installation labor',
     200, 4.40, 880),
    (@bill_id, 'removal', 'Carpet removal',
     200, 0.75, 150);

-- =====================================================
-- Sofia's second project: bill paid after 10 days
-- =====================================================

SET @client_id = 7;
SET @product_id = 7;
SET @issued_at = DATE_SUB(NOW(), INTERVAL 40 DAY);

-- 1. Create flooring request.
INSERT INTO flooring_request (
    client_id, service_address, pref_start_date,
    pref_end_date, budget, notes, status, created_at
)
VALUES (
    @client_id,
    '8 Magnolia Lane, Atlanta, GA 30303',
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    1500,
    'Demo: laminate flooring installation.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 20 DAY)
);

SET @request_id = LAST_INSERT_ID();

-- 2. Create request room.
INSERT INTO request_room (
    request_id, room_type, room_label,
    length_ft, width_ft, sqft, product_id,
    current_floor, removal_required, install_pattern
)
VALUES (
    @request_id, 'bedroom', 'Guest bedroom',
    15, 10, 150, @product_id,
    'Carpet', 1, 'straight'
);

SET @room_id = LAST_INSERT_ID();

-- 3. Create accepted quote.
INSERT INTO quote (
    request_id, version_no, waste_pct,
    material_cost, labor_cost, other_charges,
    total_price, proposed_start, proposed_end,
    note, status, quoted_at, responded_at
)
VALUES (
    @request_id, 1, 10,
    346.50, 937.50, 0, 1284,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Laminate materials, removal and installation.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 18 DAY),
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @quote_id = LAST_INSERT_ID();

-- 4. Create quote items.
INSERT INTO quote_item (
    quote_id, item_type, description,
    product_id, room_id, quantity, unit_price, amount
)
VALUES
    (@quote_id, 'material', 'Laminate Harvest Oak',
     @product_id, @room_id, 165, 2.10, 346.50),

    (@quote_id, 'labor', 'Installation labor',
     NULL, NULL, 150, 5.50, 825),

    (@quote_id, 'removal', 'Carpet removal',
     NULL, NULL, 150, 0.75, 112.50);

-- 5. Create negotiation history.
INSERT INTO negotiation_message (
    request_id, quote_id, sender_role,
    msg_type, message, created_at
)
VALUES
    (@request_id, @quote_id, 'anna', 'quote',
     'Quote includes laminate materials and installation.',
     DATE_SUB(@issued_at, INTERVAL 18 DAY)),

    (@request_id, @quote_id, 'client', 'acceptance',
     'I accept this quote.',
     DATE_SUB(@issued_at, INTERVAL 17 DAY));

-- 6. Create completed order.
INSERT INTO orders (
    quote_id, request_id, client_id,
    service_address, agreed_price,
    scheduled_start, scheduled_end,
    actual_install_date, completion_date,
    completion_notes, status, created_at
)
VALUES (
    @quote_id, @request_id, @client_id,
    '8 Magnolia Lane, Atlanta, GA 30303',
    1284,
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    DATE(DATE_SUB(@issued_at, INTERVAL 3 DAY)),
    DATE(@issued_at),
    'Installation completed successfully.',
    'completed',
    DATE_SUB(@issued_at, INTERVAL 17 DAY)
);

SET @order_id = LAST_INSERT_ID();

-- 7. Create order room.
INSERT INTO order_room (
    order_id, room_id, product_id, sqft
)
VALUES (
    @order_id, @room_id, @product_id, 150
);

-- 8. Record actual material usage.
INSERT INTO order_material (
    order_id, product_id, estimated_qty,
    actual_qty, price_per_sqft
)
VALUES (
    @order_id, @product_id, 165, 165, 2.10
);

-- 9. Create bill.
INSERT INTO bill (
    order_id, version_no, amount_due,
    status, note, issued_at
)
VALUES (
    @order_id, 1, 1284, 'unpaid',
    'Final bill matches the accepted quote.',
    @issued_at
);

SET @bill_id = LAST_INSERT_ID();

-- 10. Create itemized bill charges.
INSERT INTO bill_item (
    bill_id, item_type, description,
    quantity, unit_price, amount
)
VALUES
    (@bill_id, 'material', 'Actual laminate material used',
     165, 2.10, 346.50),

    (@bill_id, 'labor', 'Installation labor',
     150, 5.50, 825),

    (@bill_id, 'removal', 'Carpet removal',
     150, 0.75, 112.50);

-- 11. Record payment made 10 days after issuance.
INSERT INTO payment (
    bill_id, client_id, amount, card_last4, paid_at
)
SELECT
    @bill_id,
    client_id,
    1284,
    card_last4,
    DATE_ADD(@issued_at, INTERVAL 10 DAY)
FROM client
WHERE client_id = @client_id;

UPDATE bill
SET status = 'paid'
WHERE bill_id = @bill_id;

COMMIT;

START TRANSACTION;

-- Q10 demonstration: Ethan Wright pays within 24 hours.

SET @client_id = 8;
SET @product_id = 4;
SET @issued_at = DATE_SUB(NOW(), INTERVAL 2 DAY);
SET @start_date = DATE(DATE_SUB(@issued_at, INTERVAL 1 DAY));
SET @end_date = DATE(@issued_at);
SET @address = '9 Lakeview Drive, Marietta, GA 30060';

-- 1. Flooring request

INSERT INTO flooring_request (
    client_id, service_address,
    pref_start_date, pref_end_date,
    budget, notes, status, created_at
)
VALUES (
    @client_id, @address,
    @start_date, @end_date,
    1200, 'Bathroom tile replacement.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 5 DAY)
);

SET @request_id = LAST_INSERT_ID();

-- 2. Request room

INSERT INTO request_room (
    request_id, room_type, room_label,
    length_ft, width_ft, sqft,
    product_id, current_floor,
    removal_required, install_pattern
)
VALUES (
    @request_id, 'bathroom', 'Guest bathroom',
    10, 10, 100,
    @product_id, 'Old tile',
    1, 'straight'
);

SET @room_id = LAST_INSERT_ID();

-- 3. Accepted quote

INSERT INTO quote (
    request_id, version_no, waste_pct,
    material_cost, labor_cost, other_charges,
    total_price, proposed_start, proposed_end,
    note, status, quoted_at, responded_at
)
VALUES (
    @request_id, 1, 10,
    302.50, 625.00, 0,
    927.50, @start_date, @end_date,
    'Ceramic tile installation and old floor removal.',
    'accepted',
    DATE_SUB(@issued_at, INTERVAL 4 DAY),
    DATE_SUB(@issued_at, INTERVAL 3 DAY)
);

SET @quote_id = LAST_INSERT_ID();

-- 4. Quote items

INSERT INTO quote_item (
    quote_id, item_type, description,
    product_id, room_id,
    quantity, unit_price, amount
)
VALUES
    (@quote_id, 'material',
     'Ceramic Tile 12x12 including 10% waste',
     @product_id, @room_id, 110, 2.75, 302.50),

    (@quote_id, 'labor',
     'Tile installation labor',
     NULL, @room_id, 100, 5.50, 550.00),

    (@quote_id, 'removal',
     'Old floor removal',
     NULL, @room_id, 100, 0.75, 75.00);

-- 5. Negotiation history

INSERT INTO negotiation_message (
    request_id, quote_id, sender_role,
    msg_type, message, created_at
)
VALUES
    (@request_id, @quote_id, 'anna',
     'quote', 'Bathroom installation quote.',
     DATE_SUB(@issued_at, INTERVAL 4 DAY)),

    (@request_id, @quote_id, 'client',
     'acceptance', 'I accept this quote.',
     DATE_SUB(@issued_at, INTERVAL 3 DAY));

-- 6. Completed order

INSERT INTO orders (
    quote_id, request_id, client_id,
    service_address, agreed_price,
    scheduled_start, scheduled_end,
    actual_install_date, completion_date,
    completion_notes, status, created_at
)
VALUES (
    @quote_id, @request_id, @client_id,
    @address, 927.50,
    @start_date, @end_date,
    @start_date, @end_date,
    'Installation completed with no additional material required.',
    'completed',
    DATE_SUB(@issued_at, INTERVAL 3 DAY)
);

SET @order_id = LAST_INSERT_ID();

-- 7. Order room

INSERT INTO order_room (
    order_id, room_id, product_id, sqft
)
VALUES (
    @order_id, @room_id, @product_id, 100
);

-- 8. Actual material usage

INSERT INTO order_material (
    order_id, product_id,
    estimated_qty, actual_qty, price_per_sqft
)
VALUES (
    @order_id, @product_id, 110, 110, 2.75
);

-- 9. Final bill

INSERT INTO bill (
    order_id, version_no, amount_due,
    status, note, issued_at
)
VALUES (
    @order_id, 1, 927.50,
    'unpaid',
    'Final bill matches the accepted quote.',
    @issued_at
);

SET @bill_id = LAST_INSERT_ID();

-- 10. Itemized bill charges

INSERT INTO bill_item (
    bill_id, item_type, description,
    quantity, unit_price, amount
)
VALUES
    (@bill_id, 'material',
     'Actual ceramic tile material used',
     110, 2.75, 302.50),

    (@bill_id, 'labor',
     'Tile installation labor',
     100, 5.50, 550.00),

    (@bill_id, 'removal',
     'Old floor removal',
     100, 0.75, 75.00);

-- 11. Payment made two hours after issuance

INSERT INTO payment (
    bill_id, client_id, amount,
    card_last4, paid_at
)
SELECT
    @bill_id,
    client_id,
    927.50,
    card_last4,
    DATE_ADD(@issued_at, INTERVAL 2 HOUR)
FROM client
WHERE client_id = @client_id;

-- 12. Mark bill as paid

UPDATE bill
SET status = 'paid'
WHERE bill_id = @bill_id;

COMMIT;