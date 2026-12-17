import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { authService } from "../services/auth.service";

const AuthContext = createContext(null);

const TOKEN_KEY = "rescue_admin_token";
const USER_KEY = "rescue_admin_user";

function readStoredUser() {
  try {
    const storedUser = localStorage.getItem(USER_KEY);
    return storedUser ? JSON.parse(storedUser) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStoredUser);
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_KEY)
  );
  const [loading, setLoading] = useState(false);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const handleExpiredSession = () => logout();

    window.addEventListener("rescue:auth-expired", handleExpiredSession);

    return () => {
      window.removeEventListener(
        "rescue:auth-expired",
        handleExpiredSession
      );
    };
  }, [logout]);

  const login = async (identifier, password) => {
    setLoading(true);

    try {
      const result = await authService.adminLogin(identifier, password);

      if (!result?.token || !result?.user) {
        throw new Error("The server returned an invalid login response.");
      }

      if (result.user.role !== "ADMIN") {
        throw new Error("This account does not have administrator access.");
      }

      localStorage.setItem(TOKEN_KEY, result.token);
      localStorage.setItem(USER_KEY, JSON.stringify(result.user));

      setToken(result.token);
      setUser(result.user);

      return result.user;
    } finally {
      setLoading(false);
    }
  };

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(token && user),
      login,
      logout,
    }),
    [user, token, loading, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
