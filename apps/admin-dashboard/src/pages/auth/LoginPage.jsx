import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login, isAuthenticated, loading } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!identifier.trim() || !password) {
      setError("Please enter your email/phone and password.");
      return;
    }

    try {
      await login(identifier, password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.message || "Unable to sign in. Please try again.");
    }
  }

  return (
    <main className="login-page">
      <section className="login-visual">
        <div className="login-brand">
          <div className="brand-emblem">
            <Activity size={27} strokeWidth={2.6} />
          </div>
          <div>
            <strong>RESCUE 1122</strong>
            <span>EMERGENCY RESPONSE SYSTEM</span>
          </div>
        </div>

        <div className="login-visual-content">
          <span className="eyebrow">ADMINISTRATION PORTAL</span>
          <h1>Every second matters. Every response counts.</h1>
          <p>
            A centralized command workspace for monitoring emergency
            operations and supporting faster, coordinated response.
          </p>

          <div className="login-feature">
            <ShieldCheck size={21} />
            <div>
              <strong>Secure administrator access</strong>
              <span>Authorized personnel only</span>
            </div>
          </div>
        </div>

        <div className="login-visual-footer">
          Emergency response. Community protection.
        </div>
      </section>

      <section className="login-form-section">
        <div className="login-form-wrap">
          <div className="mobile-login-brand">
            <div className="brand-emblem">
              <Activity size={24} />
            </div>
            <strong>RESCUE 1122</strong>
          </div>

          <span className="eyebrow">WELCOME BACK</span>
          <h2>Administrator sign in</h2>
          <p className="login-description">
            Enter your administrator credentials to access the control panel.
          </p>

          <form onSubmit={handleSubmit} className="login-form">
            <label htmlFor="identifier">Email address or phone number</label>
            <div className="input-wrap">
              <Mail size={18} />
              <input
                id="identifier"
                type="text"
                autoComplete="username"
                placeholder="Enter your email or phone"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                required
              />
            </div>

            <div className="password-label-row">
              <label htmlFor="password">Password</label>
            </div>

            <div className="input-wrap">
              <LockKeyhole size={18} />
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                className="password-toggle"
                type="button"
                onClick={() => setShowPassword((current) => !current)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {error && (
              <div className="login-error" role="alert">
                {error}
              </div>
            )}

            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? "Signing in..." : "Sign in to dashboard"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="login-security-note">
            <ShieldCheck size={16} />
            <span>Your session is protected by secure authentication.</span>
          </div>

          <p className="login-copyright">
            © {new Date().getFullYear()} Rescue 1122. Administration portal.
          </p>
        </div>
      </section>
    </main>
  );
}
