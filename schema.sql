-- möbius MySQL 8.0+ Local Schema (127.0.0.1 / localhost only)
-- Engine: InnoDB | Charset: utf8mb4_unicode_ci

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(190) NOT NULL UNIQUE,
    display_name VARCHAR(190) NOT NULL DEFAULT '',
    pw_hash VARCHAR(255) NOT NULL DEFAULT '',
    token_version INT NOT NULL DEFAULT 1,
    account_tier VARCHAR(16) NOT NULL DEFAULT 'standard',
    paddle_customer_id VARCHAR(64) NULL,
    paddle_subscription_id VARCHAR(64) NULL,
    paddle_transaction_id VARCHAR(64) NULL,
    pro_activated_at DOUBLE NULL,
    settings JSON NULL,
    created_at DOUBLE NOT NULL,
    INDEX idx_users_username (username),
    INDEX idx_users_paddle_sub (paddle_subscription_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS plans (
    id CHAR(32) PRIMARY KEY,
    user_id INT NOT NULL,
    monday CHAR(10) NOT NULL,
    iso_week INT NOT NULL,
    iso_year INT NOT NULL,
    season VARCHAR(32) NULL,
    filename VARCHAR(200) NOT NULL DEFAULT '',
    uploaded_at VARCHAR(32) NOT NULL,
    UNIQUE KEY uq_plans_user_monday (user_id, monday),
    CONSTRAINT fk_plans_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS events (
    id CHAR(32) PRIMARY KEY,
    user_id INT NOT NULL,
    event_date CHAR(10) NOT NULL,
    start_time CHAR(5) NULL,
    end_time CHAR(5) NULL,
    meet_time CHAR(5) NULL,
    title VARCHAR(300) NOT NULL,
    notes TEXT NOT NULL,
    category VARCHAR(32) NOT NULL,
    source VARCHAR(16) NOT NULL,
    half_day VARCHAR(16) NULL,
    end_estimated TINYINT(1) NOT NULL DEFAULT 0,
    hidden TINYINT(1) NOT NULL DEFAULT 0,
    plan_start CHAR(5) NULL,
    time_modified TINYINT(1) NOT NULL DEFAULT 0,
    plan_id CHAR(32) NULL,
    series_id CHAR(32) NULL,
    sort_order INT NOT NULL DEFAULT 0,
    INDEX idx_events_user_date (user_id, event_date),
    INDEX idx_events_plan (plan_id),
    INDEX idx_events_series (user_id, series_id),
    CONSTRAINT fk_events_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_events_plan FOREIGN KEY (plan_id) REFERENCES plans(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS todos (
    id CHAR(32) PRIMARY KEY,
    user_id INT NOT NULL,
    text VARCHAR(500) NOT NULL,
    due_date CHAR(10) NULL,
    done TINYINT(1) NOT NULL DEFAULT 0,
    done_at VARCHAR(32) NULL,
    created_at DOUBLE NOT NULL,
    INDEX idx_todos_user_done (user_id, done, created_at),
    CONSTRAINT fk_todos_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS local_notifications (
    id CHAR(32) PRIMARY KEY,
    user_id INT NOT NULL,
    title VARCHAR(200) NOT NULL,
    body VARCHAR(500) NOT NULL,
    tag VARCHAR(190) NOT NULL,
    delivered TINYINT(1) NOT NULL DEFAULT 0,
    created_at DOUBLE NOT NULL,
    INDEX idx_local_notif_pending (user_id, delivered, created_at),
    CONSTRAINT fk_local_notif_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sent_notifications (
    user_id INT NOT NULL,
    notif_key VARCHAR(255) NOT NULL,
    sent_at DOUBLE NOT NULL,
    PRIMARY KEY (user_id, notif_key),
    INDEX idx_sent_at (sent_at),
    CONSTRAINT fk_sent_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS muted_titles (
    user_id INT NOT NULL,
    title_key VARCHAR(255) NOT NULL,
    PRIMARY KEY (user_id, title_key),
    CONSTRAINT fk_muted_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_attempts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    attempt_key VARCHAR(255) NOT NULL,
    attempted_at DOUBLE NOT NULL,
    INDEX idx_attempts_key_time (attempt_key, attempted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customers (
    customer_id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(190) NOT NULL DEFAULT '',
    last_event_at VARCHAR(40) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_customers_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS subscriptions (
    subscription_id VARCHAR(64) PRIMARY KEY,
    customer_id VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    price_id VARCHAR(64) NOT NULL DEFAULT '',
    product_id VARCHAR(64) NOT NULL DEFAULT '',
    scheduled_change_action VARCHAR(32) NULL,
    scheduled_change_at VARCHAR(40) NULL,
    last_event_at VARCHAR(40) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_subscriptions_customer (customer_id),
    INDEX idx_subscriptions_status (status),
    CONSTRAINT fk_subscriptions_customer FOREIGN KEY (customer_id) REFERENCES customers(customer_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

