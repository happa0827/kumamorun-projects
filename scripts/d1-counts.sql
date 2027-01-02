SELECT 'account' AS table_name, COUNT(*) AS row_count FROM "account"
UNION ALL
SELECT 'announcements' AS table_name, COUNT(*) AS row_count FROM "announcements"
UNION ALL
SELECT 'approvals' AS table_name, COUNT(*) AS row_count FROM "approvals"
UNION ALL
SELECT 'avatars' AS table_name, COUNT(*) AS row_count FROM "avatars"
UNION ALL
SELECT 'character_releases' AS table_name, COUNT(*) AS row_count FROM "character_releases"
UNION ALL
SELECT 'child_sign_in_codes' AS table_name, COUNT(*) AS row_count FROM "child_sign_in_codes"
UNION ALL
SELECT 'contact_messages' AS table_name, COUNT(*) AS row_count FROM "contact_messages"
UNION ALL
SELECT 'daily' AS table_name, COUNT(*) AS row_count FROM "daily"
UNION ALL
SELECT 'devices' AS table_name, COUNT(*) AS row_count FROM "devices"
UNION ALL
SELECT 'family_invites' AS table_name, COUNT(*) AS row_count FROM "family_invites"
UNION ALL
SELECT 'live_status' AS table_name, COUNT(*) AS row_count FROM "live_status"
UNION ALL
SELECT 'login_codes' AS table_name, COUNT(*) AS row_count FROM "login_codes"
UNION ALL
SELECT 'members' AS table_name, COUNT(*) AS row_count FROM "members"
UNION ALL
SELECT 'passkey' AS table_name, COUNT(*) AS row_count FROM "passkey"
UNION ALL
SELECT 'progress' AS table_name, COUNT(*) AS row_count FROM "progress"
UNION ALL
SELECT 'purchases' AS table_name, COUNT(*) AS row_count FROM "purchases"
UNION ALL
SELECT 'rate_limits' AS table_name, COUNT(*) AS row_count FROM "rate_limits"
UNION ALL
SELECT 'session' AS table_name, COUNT(*) AS row_count FROM "session"
UNION ALL
SELECT 'settings' AS table_name, COUNT(*) AS row_count FROM "settings"
UNION ALL
SELECT 'shop' AS table_name, COUNT(*) AS row_count FROM "shop"
UNION ALL
SELECT 'update_subscriptions' AS table_name, COUNT(*) AS row_count FROM "update_subscriptions"
UNION ALL
SELECT 'user' AS table_name, COUNT(*) AS row_count FROM "user"
UNION ALL
SELECT 'verification' AS table_name, COUNT(*) AS row_count FROM "verification";
