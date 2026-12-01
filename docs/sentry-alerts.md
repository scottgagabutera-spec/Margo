# Sentry alerts (production)

Recommended alert rule in Sentry → Alerts → **Issues**:

1. **New issue** — environment `production`, notify immediately (catches low-traffic weeks).
2. **Escalating** — issue event count increases vs. prior period (catches the 22-event Chrome spike pattern).

Filter: `is:unresolved` and `environment:production`. Route to email or Slack for the `margo-q2` org.

Do not alert on `margo_non_error_event` tag if you add a separate metric; those are diagnostic warnings for DOM `Event` captures.