-- Outbox transacional para notificações associadas às reservas.
CREATE TABLE notification_outbox (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  event_type VARCHAR(64) NOT NULL,
  reservation_id INT UNSIGNED NOT NULL,
  actor_id INT UNSIGNED NULL,
  idempotency_key VARCHAR(191) NOT NULL,
  payload JSON NOT NULL,
  status ENUM('PENDING', 'PROCESSING', 'SENT') NOT NULL DEFAULT 'PENDING',
  attempts INT UNSIGNED NOT NULL DEFAULT 0,
  available_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  processing_started_at DATETIME(3) NULL,
  sent_at DATETIME(3) NULL,
  last_error TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT uq_notification_outbox_idempotency_key UNIQUE (idempotency_key),
  INDEX idx_notification_outbox_available (status, available_at, id),
  INDEX idx_notification_outbox_processing (status, processing_started_at, id),
  INDEX idx_notification_outbox_reservation (reservation_id, created_at),
  FOREIGN KEY (reservation_id) REFERENCES reservas(id),
  FOREIGN KEY (actor_id) REFERENCES usuarios(id) ON DELETE SET NULL
);
