CREATE TABLE IF NOT EXISTS office_groups (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  company_name VARCHAR(200) NOT NULL,
  prefix VARCHAR(10) NOT NULL,
  default_food_price DECIMAL(10, 2) NOT NULL DEFAULT 85.00,
  description TEXT,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS offices (
  id VARCHAR(64) PRIMARY KEY,
  group_id VARCHAR(64) NULL,
  group_name VARCHAR(150) NOT NULL DEFAULT '',
  company_name VARCHAR(200) NOT NULL DEFAULT '',
  name VARCHAR(200) NOT NULL,
  prefix VARCHAR(10) NOT NULL,
  food_price DECIMAL(10, 2) NOT NULL DEFAULT 85.00,
  contact_person VARCHAR(150) NOT NULL DEFAULT '',
  phone VARCHAR(60) NOT NULL DEFAULT '',
  email VARCHAR(150) NOT NULL DEFAULT '',
  address TEXT,
  pan VARCHAR(30) NOT NULL DEFAULT '',
  gstin VARCHAR(30) NOT NULL DEFAULT '',
  default_tiffin_estimate INT NOT NULL DEFAULT 14,
  notes TEXT,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  INDEX idx_offices_group_id (group_id),
  INDEX idx_offices_prefix (prefix),
  CONSTRAINT fk_offices_group
    FOREIGN KEY (group_id) REFERENCES office_groups(id)
    ON DELETE SET NULL
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS meal_options (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  default_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  category VARCHAR(32) NOT NULL DEFAULT 'meal',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bills (
  id VARCHAR(64) PRIMARY KEY,
  office_id VARCHAR(64) NOT NULL,
  group_name_snapshot VARCHAR(150) NOT NULL DEFAULT '',
  company_name_snapshot VARCHAR(200) NOT NULL DEFAULT '',
  office_name_snapshot VARCHAR(200) NOT NULL,
  office_prefix VARCHAR(10) NOT NULL,
  bill_month INT NOT NULL,
  bill_year INT NOT NULL,
  sequence_count INT NOT NULL,
  invoice_number VARCHAR(64) NOT NULL,
  issue_date VARCHAR(20) NOT NULL,
  due_date VARCHAR(20) NOT NULL,
  period_start VARCHAR(20) NOT NULL,
  period_end VARCHAR(20) NOT NULL,
  delivery_charge DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  discount_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  tax_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  manual_total_override DECIMAL(12, 2) NULL,
  amount_paid DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  status VARCHAR(20) NOT NULL DEFAULT 'sent',
  notes TEXT,
  ordered_by_name VARCHAR(255) NOT NULL DEFAULT '',
  ordered_by_mobile VARCHAR(60) NOT NULL DEFAULT '',
  order_proof_image LONGTEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  INDEX idx_bills_office_id (office_id),
  INDEX idx_bills_invoice_number (invoice_number),
  INDEX idx_bills_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bill_items (
  id VARCHAR(64) PRIMARY KEY,
  bill_id VARCHAR(64) NOT NULL,
  meal_option_id VARCHAR(64) NOT NULL,
  label VARCHAR(200) NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  unit_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  delivery_date VARCHAR(20) NULL,
  notes TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  INDEX idx_bill_items_bill_id (bill_id),
  CONSTRAINT fk_bill_items_bill
    FOREIGN KEY (bill_id) REFERENCES bills(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS payment_transactions (
  id VARCHAR(64) PRIMARY KEY,
  bill_id VARCHAR(64) NOT NULL,
  office_id VARCHAR(64) NOT NULL DEFAULT '',
  invoice_number VARCHAR(64) NOT NULL,
  group_name VARCHAR(150) NOT NULL DEFAULT '',
  office_name VARCHAR(200) NOT NULL DEFAULT '',
  amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  payment_date VARCHAR(20) NOT NULL,
  payment_mode VARCHAR(40) NOT NULL DEFAULT 'UPI',
  reference_no VARCHAR(120) NOT NULL DEFAULT '',
  payment_type VARCHAR(20) NOT NULL DEFAULT 'part',
  notes TEXT,
  created_at VARCHAR(40) NOT NULL,
  INDEX idx_tx_bill_id (bill_id),
  INDEX idx_tx_payment_date (payment_date),
  CONSTRAINT fk_tx_bill
    FOREIGN KEY (bill_id) REFERENCES bills(id)
    ON DELETE CASCADE
    ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS business_settings (
  id VARCHAR(32) PRIMARY KEY,
  business_name VARCHAR(200) NOT NULL,
  tagline VARCHAR(255) NOT NULL DEFAULT '',
  phone VARCHAR(100) NOT NULL DEFAULT '',
  email VARCHAR(150) NOT NULL DEFAULT '',
  address TEXT,
  pan VARCHAR(30) NOT NULL DEFAULT '',
  gstin VARCHAR(50) NOT NULL DEFAULT '',
  upi_id VARCHAR(120) NOT NULL DEFAULT '',
  bank_details TEXT,
  currency_symbol VARCHAR(10) NOT NULL DEFAULT '₹',
  default_payment_terms_days INT NOT NULL DEFAULT 10,
  invoice_footer_note TEXT,
  show_stamp_on_bills TINYINT(1) NOT NULL DEFAULT 1,
  custom_stamp_data_url MEDIUMTEXT NULL,
  show_signature_on_bills TINYINT(1) NOT NULL DEFAULT 1,
  custom_signature_data_url MEDIUMTEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
