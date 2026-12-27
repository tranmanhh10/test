CREATE TABLE content_items (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  slug TEXT NOT NULL,
  UNIQUE(kind, slug)
);
--> statement-breakpoint
CREATE TABLE revisions (
  id TEXT PRIMARY KEY NOT NULL,
  item_id TEXT NOT NULL REFERENCES content_items(id),
  scope TEXT NOT NULL CHECK(scope IN ('shared','en','zh')),
  parent_id TEXT REFERENCES revisions(id),
  payload TEXT NOT NULL CHECK(json_valid(payload)),
  actor TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE drafts (
  item_id TEXT NOT NULL REFERENCES content_items(id),
  scope TEXT NOT NULL,
  revision_id TEXT NOT NULL REFERENCES revisions(id),
  PRIMARY KEY(item_id, scope)
);
--> statement-breakpoint
CREATE TABLE releases (
  id TEXT PRIMARY KEY NOT NULL,
  parent_id TEXT REFERENCES releases(id),
  restored_from TEXT REFERENCES releases(id),
  actor TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE release_items (
  release_id TEXT NOT NULL REFERENCES releases(id),
  item_id TEXT NOT NULL REFERENCES content_items(id),
  scope TEXT NOT NULL,
  revision_id TEXT NOT NULL REFERENCES revisions(id),
  PRIMARY KEY(release_id, item_id, scope)
);
--> statement-breakpoint
CREATE TABLE active_release (
  slot INTEGER PRIMARY KEY CHECK(slot = 1),
  release_id TEXT NOT NULL REFERENCES releases(id)
);
--> statement-breakpoint
CREATE TABLE memberships (
  user_id TEXT PRIMARY KEY NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','editor')),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE audit_events (
  id INTEGER PRIMARY KEY,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  subject TEXT NOT NULL,
  revision TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
