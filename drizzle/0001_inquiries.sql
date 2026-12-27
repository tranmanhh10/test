CREATE TABLE inquiries (
  id TEXT PRIMARY KEY NOT NULL,
  submission_key TEXT NOT NULL UNIQUE,
  fingerprint TEXT NOT NULL,
  rate_subject TEXT NOT NULL,
  locale TEXT NOT NULL CHECK(locale IN ('en-SG','zh-Hans-SG')),
  service_id TEXT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','in-progress','closed')),
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX inquiries_rate_window ON inquiries (rate_subject, created_at);
--> statement-breakpoint
CREATE INDEX inquiries_status_created ON inquiries (status, created_at, id);
--> statement-breakpoint
CREATE INDEX inquiries_created ON inquiries (created_at, id);
