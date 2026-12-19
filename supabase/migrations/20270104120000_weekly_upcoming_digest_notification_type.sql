-- Weekly digest of upcoming shows for artists the user follows or has seen.
alter type public.notification_type add value if not exists 'weekly_upcoming_digest';
