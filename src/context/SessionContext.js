import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { setAuthToken } from "../api/client";

const SessionContext = createContext(null);

/**
 * In-memory session: the signed-in user's id and their JWT from api/User/login (or sign-up).
 * The token is handed to the API client, which sends it as `Authorization: Bearer <token>`.
 */
export function SessionProvider({ children }) {
  const [session, setSession] = useState({ userId: null, token: null });

  const signIn = useCallback((userId, token = null) => {
    setAuthToken(token); // before the next render, so requests made right after sign-in carry it
    setSession({ userId, token });
  }, []);

  const signOut = useCallback(() => {
    setAuthToken(null);
    setSession({ userId: null, token: null });
  }, []);

  const value = useMemo(
    () => ({
      userId: session.userId,
      token: session.token,
      setUserId: (userId) => setSession((prev) => ({ ...prev, userId })),
      signIn,
      signOut,
    }),
    [session, signIn, signOut]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useSession must be used inside SessionProvider");
  return context;
}
