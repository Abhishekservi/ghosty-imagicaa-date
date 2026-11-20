CREATE TABLE `activity` (
 `id` text PRIMARY KEY NOT NULL,
 `session_id` text NOT NULL,
 `event_type` text NOT NULL,
 `occurred_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `activity_session_event` ON `activity` (`session_id`,`event_type`);
