# Hospital portal integration plan

Phase 1 leaves the starter entry point and dashboard unchanged. The existing JSX app provides StrictMode, main.jsx, App.jsx, plain CSS and Vite. No router, sidebar, authentication provider, reusable healthcare widgets, forms, tables or data client existed. Keep this feature under src/hospital. Agree with Umair on host navigation and shared login before mounting.

|Future page under pages/|Access and data|
|---|---|
|Login|Use shared POST sessions and session context. Show lockout or retry feedback. Never persist tokens in URLs or browser storage.|
|Dashboard|Read profile, capacity and inbox for the authorized facility. Four cards show available, occupied, incoming and critical counts. Show department usage, last update, emergency status, arrivals and recent alert activity. No snapshot means unknown.|
|Capacity|Staff edit a full department snapshot against the latest version. Display validation inline. Refetch on conflicts and preserve edits for comparison. Remind every two hours and flag old data after four.|
|Incoming|Read inbox, then authorized details. Show case, severity, ETA and transfer state. Fetch consented history only on explicit access.|
|Alerts|List unresolved P1 and major notices. Enable audio through user interaction and repeat P1 sound plus visual until explicit acknowledgment. Reload on reconnect.|
|Handovers|Show history, arrival and acknowledgment separately. Disable confirmation until eligible, use one stable retry key.|
|Staff|Hospital admin lists and grants memberships, disables access.|
|Profile|Staff read facility details. Admin edits profile and departments and sets reasoned Busy advisory.|

Plan components/PortalShell, SummaryCard, CapacityTable, PriorityBadge, AlertPanel and hooks/useHospitalEvents. Use sidebar and hospital/user header on desktop, collapsible navigation on tablet and single-column cards on mobile. Use legible system fonts, generous spacing, responsive tables, keyboard focus, labels and live regions. Pair red P1, amber warning and green availability with text and icons. Distinguish loading, empty, denied, offline and retry states.

Set VITE_API_BASE_URL to the backend API root including /api/v1/ or provide a same-origin proxy. Only public configuration belongs in Vite. api.js expects relative resource paths, a verified session accessor and an expiry callback. No UI calls it yet. After auth integration add a compatible Socket.IO client, authorize hospital joins server-side, invalidate REST views on capacity, advisory, alert and handover events, clear caches on grant changes and disconnect on logout. Delivery never acknowledges a clinical notice.
