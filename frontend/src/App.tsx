import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

/** Assistant, Subscriptions and Publisher sales: off, code kept (Dec 14, 2026). */
const TURNED_OFF = true;

import { AuthGate } from "./components/AuthGate";
import { Layout } from "./components/Layout";
import { AlertsProvider } from "./lib/alertsContext";
import { AuthProvider } from "./lib/auth";
import { Assistant } from "./pages/Assistant";
import { Capture } from "./pages/Capture";
import { EditionDetail } from "./pages/EditionDetail";
import { FlashSales } from "./pages/FlashSales";
import { Home } from "./pages/Home";
import { Library } from "./pages/Library";
import { PublisherSalesEvents } from "./pages/PublisherSalesEvents";
import { Subscriptions } from "./pages/Subscriptions";

export function App() {
  return (
    <AuthProvider>
      <AuthGate>
        {/* Inside AuthGate so the first alerts fetch happens with a
            session in hand, and above the router so every screen shares
            one copy of which events have notifications switched on. */}
        <AlertsProvider>
        <BrowserRouter basename="/TomeKeeper">
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              {/* Turned off Dec 14, 2026 (Jesse): she has never used these.
                  The code stays; flip TURNED_OFF to bring them back. */}
              {!TURNED_OFF && <Route path="assistant" element={<Assistant />} />}
              <Route path="library" element={<Library />} />
              <Route path="capture" element={<Capture />} />
              <Route path="flash-sales" element={<FlashSales />} />
              {!TURNED_OFF && <Route path="subscriptions" element={<Subscriptions />} />}
              {!TURNED_OFF && (
                <Route
                  path="publisher-sales-events"
                  element={<PublisherSalesEvents />}
                />
              )}
              <Route path="editions/:id" element={<EditionDetail />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
        </AlertsProvider>
      </AuthGate>
    </AuthProvider>
  );
}
