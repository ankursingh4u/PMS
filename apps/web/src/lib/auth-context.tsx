import { createContext, useContext, useState, type ReactNode } from "react";
import {
  api,
  clearTokens,
  getTenant,
  getTokens,
  setTenant as persistTenant,
  setTokens,
} from "./api-client";

interface AuthContextValue {
  isAuthenticated: boolean;
  tenant: string;
  setTenantSubdomain: (subdomain: string) => void;
  login: (email: string, password: string) => Promise<void>;
  pinLogin: (userId: string, pin: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenantState] = useState(getTenant());
  const [isAuthenticated, setIsAuthenticated] = useState(!!getTokens().accessToken);

  function setTenantSubdomain(subdomain: string) {
    persistTenant(subdomain);
    setTenantState(subdomain);
    clearTokens();
    setIsAuthenticated(false);
  }

  async function login(email: string, password: string) {
    const data = await api.post("/auth/login", { email, password });
    setTokens(data.accessToken, data.refreshToken);
    setIsAuthenticated(true);
  }

  async function pinLogin(userId: string, pin: string) {
    const data = await api.post("/auth/pin-login", { userId, pin });
    setTokens(data.accessToken, data.refreshToken);
    setIsAuthenticated(true);
  }

  function logout() {
    clearTokens();
    setIsAuthenticated(false);
  }

  return (
    <AuthContext.Provider
      value={{ isAuthenticated, tenant, setTenantSubdomain, login, pinLogin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
