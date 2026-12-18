import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthProvider } from "./lib/auth-context";
import { ProtectedRoute } from "./lib/protected-route";
import { AppShell } from "./app-shell";
import { HelloPage } from "./routes/hello-page";
import { LoginPage } from "./routes/login-page";
import { PinLoginPage } from "./routes/pin-login-page";
import { RoomBoardPage } from "./routes/room-board-page";
import { CheckInPage } from "./routes/check-in-page";
import { FolioPage } from "./routes/folio-page";
import { MenuItemsPage } from "./routes/menu-items-page";
import { PosPage } from "./routes/pos-page";
import { KitchenPage } from "./routes/kitchen-page";
import { CaptainPage } from "./routes/captain-page";
import { GuestOrderPage } from "./routes/guest-order-page";
import { ResourceScreen } from "./lib/resource-screen";
import {
  diningTableConfig,
  floorConfig,
  guestConfig,
  menuCategoryConfig,
  outletConfig,
  roleConfig,
  roomConfig,
  roomTypeConfig,
  taxRateConfig,
  userConfig,
} from "./setup/configs";
import "./index.css";

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/dev/hello" element={<HelloPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/pin-login" element={<PinLoginPage />} />
            <Route path="/order/:token" element={<GuestOrderPage />} />

            <Route
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route path="/" element={<Navigate to="/today" replace />} />
              <Route path="/today" element={<RoomBoardPage />} />
              <Route path="/check-in" element={<CheckInPage />} />
              <Route path="/folios/:id" element={<FolioPage />} />
              <Route path="/pos" element={<PosPage />} />
              <Route path="/kitchen" element={<KitchenPage />} />
              <Route path="/captain" element={<CaptainPage />} />
              <Route path="/guests" element={<ResourceScreen config={guestConfig} />} />
              <Route path="/setup/floors" element={<ResourceScreen config={floorConfig} />} />
              <Route path="/setup/tax-rates" element={<ResourceScreen config={taxRateConfig} />} />
              <Route path="/setup/room-types" element={<ResourceScreen config={roomTypeConfig} />} />
              <Route path="/setup/rooms" element={<ResourceScreen config={roomConfig} />} />
              <Route path="/setup/users" element={<ResourceScreen config={userConfig} />} />
              <Route path="/setup/roles" element={<ResourceScreen config={roleConfig} />} />
              <Route path="/setup/outlets" element={<ResourceScreen config={outletConfig} />} />
              <Route path="/setup/tables" element={<ResourceScreen config={diningTableConfig} />} />
              <Route path="/setup/menu-categories" element={<ResourceScreen config={menuCategoryConfig} />} />
              <Route path="/setup/menu-items" element={<MenuItemsPage />} />
            </Route>
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>
);
