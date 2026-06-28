import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../services/supabaseClient";
import { GraduationCap, Lock, ArrowLeft, CheckCircle, AlertCircle, Eye, EyeOff } from "lucide-react";

export default function ResetPassword() {
  const { updatePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSessionValid, setIsSessionValid] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    // Check if we have an active recovery session in Supabase Auth
    const checkSession = async () => {
      if (!supabase) return;
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setIsSessionValid(false);
        setErrorMsg("Your reset link is invalid or has expired. Please request a new link.");
      }
    };
    checkSession();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setSuccessMsg("");

    if (!password || !confirmPassword) {
      setErrorMsg("Please fill in both password fields.");
      return;
    }

    if (password.length < 6) {
      setErrorMsg("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await updatePassword(password);
      setSuccessMsg("Password successfully reset! Redirecting to login page...");
      
      // Log out to clear the password-reset recovery session safely
      setTimeout(async () => {
        await logout();
        navigate("/login");
      }, 3000);
    } catch (err) {
      setErrorMsg(err.message || "Failed to update password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "var(--canvas-cream)",
        padding: "1rem"
      }}
    >
      <div
        className="card"
        style={{
          width: "100%",
          maxWidth: "440px",
          padding: "2.5rem 2rem",
          boxShadow: "0 10px 25px rgba(42, 27, 20, 0.12)",
          borderRadius: "12px",
          border: "1px solid var(--structure-border)"
        }}
      >
        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "56px",
              height: "56px",
              borderRadius: "50%",
              backgroundColor: "var(--sidebar-brown)",
              color: "#FFFFFF",
              marginBottom: "1rem"
            }}
          >
            <GraduationCap size={32} color="#F2E6B3" />
          </div>
          <h2 style={{ fontSize: "1.5rem", fontWeight: "700", color: "var(--academic-charcoal)" }}>
            Reset Your Password
          </h2>
          <p style={{ color: "var(--warm-muted)", fontSize: "14px", marginTop: "0.25rem" }}>
            Enter your new password below.
          </p>
        </div>

        {errorMsg && (
          <div
            className="badge badge-overdue"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.5rem",
              width: "100%",
              padding: "0.75rem",
              borderRadius: "6px",
              marginBottom: "1.25rem",
              textTransform: "none",
              fontSize: "13px"
            }}
          >
            <AlertCircle size={16} />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            className="badge badge-paid"
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "0.5rem",
              width: "100%",
              padding: "0.75rem",
              borderRadius: "6px",
              marginBottom: "1.25rem",
              textTransform: "none",
              fontSize: "13px",
              lineHeight: "1.4"
            }}
          >
            <CheckCircle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
            <span>{successMsg}</span>
          </div>
        )}

        {isSessionValid ? (
          <form onSubmit={handleSubmit}>
            <div className="form-group" style={{ marginBottom: "1.25rem" }}>
              <label className="form-label" htmlFor="new-password">
                New Password
              </label>
              <div style={{ position: "relative" }}>
                <Lock
                  size={16}
                  color="var(--warm-muted)"
                  style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  id="new-password"
                  type={showPassword ? "text" : "password"}
                  className="form-control"
                  placeholder="At least 6 characters"
                  style={{ paddingLeft: "36px", paddingRight: "40px" }}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: "absolute",
                    right: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0
                  }}
                >
                  {showPassword ? <EyeOff size={16} color="var(--warm-muted)" /> : <Eye size={16} color="var(--warm-muted)" />}
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: "1.5rem" }}>
              <label className="form-label" htmlFor="confirm-new-password">
                Confirm New Password
              </label>
              <div style={{ position: "relative" }}>
                <Lock
                  size={16}
                  color="var(--warm-muted)"
                  style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}
                />
                <input
                  id="confirm-new-password"
                  type={showConfirmPassword ? "text" : "password"}
                  className="form-control"
                  placeholder="Repeat new password"
                  style={{ paddingLeft: "36px", paddingRight: "40px" }}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  style={{
                    position: "absolute",
                    right: "12px",
                    top: "50%",
                    transform: "translateY(-50%)",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0
                  }}
                >
                  {showConfirmPassword ? <EyeOff size={16} color="var(--warm-muted)" /> : <Eye size={16} color="var(--warm-muted)" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%", padding: "0.75rem", fontSize: "14px" }}
              disabled={loading}
            >
              {loading ? "Resetting password..." : "Update Password"}
            </button>
          </form>
        ) : (
          <div style={{ textAlign: "center", marginTop: "1rem" }}>
            <Link
              to="/forgot-password"
              className="btn btn-secondary"
              style={{ display: "block", width: "100%", padding: "0.75rem", fontSize: "14px", textDecoration: "none" }}
            >
              Request New Reset Link
            </Link>
          </div>
        )}

        <div style={{ textAlign: "center", marginTop: "1.5rem", borderTop: "1px solid var(--structure-border)", paddingTop: "1.25rem" }}>
          <Link
            to="/login"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.5rem",
              fontSize: "13px",
              fontWeight: "600",
              color: "var(--sidebar-brown)"
            }}
          >
            <ArrowLeft size={14} />
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
