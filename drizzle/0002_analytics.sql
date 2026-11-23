CREATE TABLE analytics_visitors (
 id TEXT PRIMARY KEY NOT NULL,
 first_seen TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE analytics_sessions (
 id TEXT PRIMARY KEY NOT NULL,
 visitor_id TEXT NOT NULL REFERENCES analytics_visitors(id),
 started_at TEXT NOT NULL,
 sharing_started_at TEXT NOT NULL,
 last_received_at TEXT NOT NULL,
 last_activity_at TEXT NOT NULL,
 active_ms INTEGER NOT NULL DEFAULT 0,
 sequence INTEGER NOT NULL DEFAULT 0,
 state TEXT NOT NULL DEFAULT 'active',
 device_json TEXT NOT NULL,
 connection_json TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX analytics_sessions_visitor ON analytics_sessions(visitor_id, started_at);
--> statement-breakpoint
CREATE INDEX analytics_sessions_recent ON analytics_sessions(started_at);
--> statement-breakpoint
CREATE TABLE analytics_events (
 id TEXT PRIMARY KEY NOT NULL,
 session_id TEXT NOT NULL REFERENCES analytics_sessions(id),
 event_type TEXT NOT NULL,
 sequence INTEGER NOT NULL,
 detail TEXT NOT NULL DEFAULT '',
 occurred_at TEXT NOT NULL,
 received_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX analytics_events_session ON analytics_events(session_id, occurred_at);
