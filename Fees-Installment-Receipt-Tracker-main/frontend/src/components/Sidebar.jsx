import { useState, useEffect } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import {
  LayoutDashboard,
  Users,
  FileText,
  User,
  History,
  Download,
  LogOut,
  GraduationCap,
  CreditCard,
  TrendingUp,
  Settings,
  Plus
} from "lucide-react";

export default function Sidebar({ mobileOpen, setMobileOpen }) {
  const { currentUser, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const closeMobileSidebar = () => {
    if (mobileOpen && setMobileOpen) {
      setMobileOpen(false);
    }
  };

  const [overdueCount, setOverdueCount] = useState(0);

  useEffect(() => {
    if (currentUser && currentUser.role === "admin") {
      const loadOverdueCount = async () => {
        try {
          const studentList = await api.students.getAll();
          const today = new Date();
          let count = 0;
          for (const s of studentList) {
            const fee = s.feeDetails;
            if (!fee || Number(fee.pending_amount) <= 0) continue;
            
            const insts = s.installments || [];
            const hasOverdueInst = insts.some(i => i.status === "overdue");
            const isFeePastDue = new Date(fee.due_date) < today;
            if (hasOverdueInst || isFeePastDue) {
              count++;
            }
          }
          setOverdueCount(count);
        } catch (err) {
          console.error("Failed to load overdue count in sidebar:", err);
        }
      };
      loadOverdueCount();
      
      const interval = setInterval(loadOverdueCount, 15000);
      return () => clearInterval(interval);
    }
  }, [currentUser]);

  if (!currentUser) return null;

  return (
    <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
      {/* Brand logo */}
      <div className="sidebar-brand">
        <GraduationCap size={28} color="#F2E6B3" />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: "1.2" }}>
          <span style={{ fontSize: "14px", fontWeight: "700", color: "#F2E6B3" }}>FirstCry Intellitots</span>
          <span style={{ fontSize: "12px", opacity: 0.8, color: "#FFFFFF" }}>Portal</span>
        </div>
      </div>

      <nav style={{ flex: 1, display: "flex", flexDirection: "column", justifyBetween: "space-between" }}>
        {currentUser.role === "admin" ? (
          <div>
            <div className="sidebar-section-title">Administration</div>
             <ul className="sidebar-menu">
              <li>
                <NavLink
                  to="/admin/dashboard"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <LayoutDashboard />
                    <span>Dashboard</span>
                  </div>
                  {overdueCount > 0 && (
                    <span 
                      style={{ 
                        backgroundColor: "#E11D48", 
                        color: "#FFFFFF", 
                        borderRadius: "10px", 
                        padding: "2px 6px", 
                        fontSize: "10px", 
                        fontWeight: "700",
                        minWidth: "18px",
                        textAlign: "center",
                        lineHeight: "1"
                      }}
                    >
                      {overdueCount}
                    </span>
                  )}
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/students"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <Users />
                  <span>Students</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/fee-management"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                  title="Manage Installment Plans"
                >
                  <CreditCard />
                  <span>Fee Management</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/receipts"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <FileText />
                  <span>Receipts</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/reports"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <TrendingUp />
                  <span>Reports</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/admin/settings"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <Settings />
                  <span>Settings</span>
                </NavLink>
              </li>
            </ul>

            <div className="sidebar-section-title" style={{ marginTop: "1.5rem" }}>Quick Actions</div>
            <ul className="sidebar-menu">
              <li>
                <button
                  onClick={() => {
                    closeMobileSidebar();
                    navigate("/admin/students?action=add");
                  }}
                  className="sidebar-link"
                  style={{
                    background: "none",
                    border: "none",
                    width: "100%",
                    textAlign: "left",
                    cursor: "pointer",
                    padding: "0.6rem 1rem"
                  }}
                >
                  <Plus />
                  <span>Register Student</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => {
                    closeMobileSidebar();
                    navigate("/admin/dashboard?logPayment=true");
                  }}
                  className="sidebar-link"
                  style={{
                    background: "none",
                    border: "none",
                    width: "100%",
                    textAlign: "left",
                    cursor: "pointer",
                    padding: "0.6rem 1rem"
                  }}
                >
                  <CreditCard />
                  <span>Log Payment</span>
                </button>
              </li>
              <li>
                <button
                  onClick={async () => {
                    closeMobileSidebar();
                    try {
                      const filename = `Collections_Report_${new Date().toISOString().split("T")[0]}.pdf`;
                      await api.reports.download('collections', filename);
                    } catch (err) {
                      alert(`Failed to download report: ${err.message}`);
                    }
                  }}
                  className="sidebar-link"
                  style={{
                    background: "none",
                    border: "none",
                    width: "100%",
                    textAlign: "left",
                    cursor: "pointer",
                    padding: "0.6rem 1rem"
                  }}
                >
                  <Download />
                  <span>Download Report</span>
                </button>
              </li>
            </ul>

          </div>
        ) : (
          <div>
            <div className="sidebar-section-title">Parent Portal</div>
            <ul className="sidebar-menu">
              <li>
                <NavLink
                  to="/parent/dashboard"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <LayoutDashboard />
                  <span>Overview</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/parent/profile"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <User />
                  <span>Child Profile</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/parent/history"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <History />
                  <span>Payment History</span>
                </NavLink>
              </li>
              <li>
                <NavLink
                  to="/parent/receipts"
                  className={({ isActive }) => `sidebar-link ${isActive ? "active" : ""}`}
                  onClick={closeMobileSidebar}
                >
                  <Download />
                  <span>Receipt Downloads</span>
                </NavLink>
              </li>
            </ul>
          </div>
        )}
      </nav>

      <div className="sidebar-footer">
        <button
          className="btn btn-secondary"
          onClick={handleLogout}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
            color: "#FFFFFF",
            borderColor: "rgba(255, 255, 255, 0.3)",
            backgroundColor: "rgba(255, 255, 255, 0.1)",
            marginBottom: "1rem"
          }}
        >
          <LogOut size={16} />
          <span>Sign Out</span>
        </button>

        <div className="user-profile-badge">
          <div className="user-avatar">
            {currentUser.email.slice(0, 2).toUpperCase()}
          </div>
          <div className="user-info">
            <div className="user-email">{currentUser.email}</div>
            <div className="user-role">{currentUser.role === 'admin' ? 'Administrator' : 'Parent Account'}</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
