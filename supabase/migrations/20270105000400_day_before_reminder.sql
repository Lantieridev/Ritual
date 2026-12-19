-- Add day_before_reminder notification type (issue #270).
alter type public.notification_type add value if not exists 'day_before_reminder';
