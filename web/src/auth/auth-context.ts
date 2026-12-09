import { createContext } from "react";
import type { RegisterDonorInput, TokenPair, User } from "../types/auth";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

export interface AuthContextValue {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  /** Establish a session from tokens issued out-of-band (e.g. OAuth callback). */
  loginWithTokens: (tokens: TokenPair) => Promise<void>;
  register: (input: RegisterDonorInput) => Promise<User>;
  /** Re-read the current account (e.g. after a settings change). */
  refreshUser: () => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);
