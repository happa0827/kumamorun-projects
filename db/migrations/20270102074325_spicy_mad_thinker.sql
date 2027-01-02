CREATE TABLE `announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`admin_id` text NOT NULL,
	`category` text NOT NULL,
	`audience` text NOT NULL,
	`subject` text NOT NULL,
	`recipients` integer NOT NULL,
	`status` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `announcements_time` ON `announcements` (`created_at`);--> statement-breakpoint
CREATE TABLE `update_subscriptions` (
	`account_id` text PRIMARY KEY NOT NULL,
	`email` text NOT NULL,
	`token` text NOT NULL,
	`subscribed_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `update_subscriptions_token_unique` ON `update_subscriptions` (`token`);