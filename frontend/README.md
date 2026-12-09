# Solvana Pharma Supply Chain Command Center

A React and Vite application adapted from the Team Dashboard. Three fictional distribution hubs in Paris, Douala and Montréal share an inventory and order ledger.

## Run locally

Use Node.js 24 LTS and npm. Extract the ZIP, open a terminal in the folder containing package.json and run:

    npm ci
    npm run dev

Open the Local URL printed by Vite. Open a second tab to see changes propagate. Run npm test for the domain checks. To run the compiled frontend, use npm run build followed by npm start, with the development server stopped. The local API is available in both modes. Keep one server process per data directory.

## Walk through the seeded case

1. Open Traceability and select LY-3086. Follow the manufacturer's release, hub receipts, shipment SO-1040, clinic receipt and dispensing to fictional patient PX-2048. The batch was subsequently recalled. The footprint separates stock on hold at each warehouse from units at Verlaine Clinic and units already dispensed.
2. In Alerts, select Verlaine Clinic as the assigned recipient. Acknowledge the recall notice. The acknowledgement records that the notice was reviewed; the batch stays on hold.
3. In Orders, select SO-1043 to compare temperature-qualified carriers for Nevora. Dispatch the recommended option, confirm receipt, then record dispensing with an identifier such as PX-3001. Trace the selected batch to see each event.
4. In Inventory, record a receipt against an existing lot or register a new lot with a manufacturer, expiry and receiving site. Changes update inventory, route availability and the relevant inboxes.

## Operating assumptions

- Inventory is counted in distribution units. On-hand includes held stock. Available units exclude expired and recalled batches. A batch becomes ineligible on its expiry date (UTC).
- Quotes use a fictional rate card. The planner ranks the lowest-cost qualifying single-hub service first, then the fastest service. It can split a pick across lots at that hub. It uses first-expiring eligible stock first, enforces arrival before expiry, meets the order deadline and requires a temperature-qualified service for refrigerated goods. An infeasible order stays open.
- Low stock is calculated per medicine and site against its reorder point. Near-expiry warnings start 30 days before expiry. Warehouse managers receive stock alerts. Quality teams and affected care sites get their own in-app notices. The inbox selector is a demo view selector.
- Traceability covers registered lots, receipts, shipments and pseudonymous dispensing events entered into this system. Recalls block new shipments and dispensing for the affected lot and preserve the original history.
- The Node service persists one local JSON ledger in .solvana/stock.json using an atomic file replacement. A revision check rejects stale commands. Server-sent events refresh connected clients and reconnect with the latest snapshot. Keep the local demo on loopback.
- The browser-only edition ships with the same fictional rules and data. Its practice session uses browser storage when available and memory when storage is restricted. It does not share the Node server's ledger.
- This is a local demonstration. External ERP, warehouse, carrier and patient systems, authentication, and email or SMS delivery are outside this build.

## Source layout

- src/App.jsx and src/App.css contain the dashboard and its five views.
- src/domain.js holds inventory rules, route planning, recall scope and event history.
- src/useLedger.js connects React to the shared service or the standalone practice session.
- server/api.js serves the JSON snapshot, event stream and versioned commands.
- test/domain.test.js covers routing, batch holds, intake and custody.

The source project retains the React/Vite dependencies and package lock from the earlier Team Dashboard. The standalone preview embeds a React 18 runtime so it can also run disconnected.
