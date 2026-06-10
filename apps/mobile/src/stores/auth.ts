import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { UserDTO } from "@repairquote/shared";
import { getApi, API_MODE } from "../api";
import { getStoredToken, setStoredToken } from "../api/realClient";

const ONBOARDED_KEY = "repairquote_onboarded";

interface AuthState {
  hydrated: boolean;
  user: UserDTO | null;
  onboarded: boolean;
  hydrate: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: { email: string; password: string; full_name: string; phone?: string }) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: UserDTO | null) => void;
  completeOnboarding: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  hydrated: false,
  user: null,
  onboarded: false,

  hydrate: async () => {
    const onboarded = (await AsyncStorage.getItem(ONBOARDED_KEY)) === "1";
    let user: UserDTO | null = null;
    if (API_MODE === "real") {
      // Restore session from SecureStore token.
      const token = await getStoredToken();
      if (token) {
        try {
          user = await getApi().me();
        } catch {
          await setStoredToken(null);
        }
      }
    }
    set({ hydrated: true, user, onboarded });
  },

  signIn: async (email, password) => {
    const res = await getApi().login({ email, password });
    set({ user: res.user });
  },

  signUp: async (input) => {
    const res = await getApi().signup(input);
    set({ user: res.user });
  },

  signOut: async () => {
    await getApi().logout();
    set({ user: null });
  },

  setUser: (user) => set({ user }),

  completeOnboarding: async () => {
    await AsyncStorage.setItem(ONBOARDED_KEY, "1");
    set({ onboarded: true });
  },
}));
