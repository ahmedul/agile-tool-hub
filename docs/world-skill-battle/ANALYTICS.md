# Measurement plan

The local game does not load the host GA4 component or send gameplay events. In Phase 3 use a consent-gated adapter with a no-op default. Queue work outside timed rounds. Keep automatic page views single. Exclude private identifiers, full URLs with challenge IDs and personal data. Use game type, country code, device category, score bucket, share method and entry source where allowed.

Use one time period and consented cohort throughout. Divide sessions with game_started by game landing sessions for activation. Compare game_completed with game_started counts for completion. Divide completions followed by play_again_clicked or share_clicked by completions for replay or sharing intent. Count share impressions separately. Clicks do not establish posts. Compare unique opened challenges leading to challenge_completed with opens for acceptance using aggregate counts. Track challenge_created separately.

Use GA4 returning users who started games for retention, active browsers with starts per UTC day for daily play, session source and medium for organic visits and page views per session for depth. Add country_selected, false_start, personal_best, score_submitted, leaderboard_viewed, challenge_opened and daily_challenge_completed when available. Validate in DebugView before launch.
