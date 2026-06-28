import { useState } from "react";
import { Save, ShieldCheck, CheckCircle } from "lucide-react";

export default function Settings() {
  const [success, setSuccess] = useState(false);
  const [terms, setTerms] = useState(localStorage.getItem("settings_terms") || "3");
  const [webhookUrl, setWebhookUrl] = useState(localStorage.getItem("n8n_webhook_url") || "https://workflow.ccbp.in/webhook/64419f08-5c9c-4e8f-bc86-ff7300998aab");
  const [individualWebhookUrl, setIndividualWebhookUrl] = useState(localStorage.getItem("n8n_individual_webhook_url") || "https://workflow.ccbp.in/webhook/25d646a5-faa0-43a8-8177-9d016a7d67e9");

  const handleSave = (e) => {
    e.preventDefault();
    localStorage.setItem("settings_terms", terms);
    localStorage.setItem("n8n_webhook_url", webhookUrl);
    localStorage.setItem("n8n_individual_webhook_url", individualWebhookUrl);
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
    }, 2000);
  };

  return (
    <div className="content-pane">
      <div style={{ marginBottom: "2rem" }}>
        <h1 style={{ fontSize: "1.75rem", marginBottom: "0.25rem" }}>System Settings</h1>
        <p style={{ color: "var(--warm-muted)", fontSize: "14px" }}>
          Configure payment terms parameters and academic fee defaults.
        </p>
      </div>

      {success && (
        <div
          className="badge badge-paid"
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.5rem",
            width: "100%",
            padding: "1rem",
            borderRadius: "6px",
            marginBottom: "1.5rem",
            textTransform: "none",
            fontSize: "13px"
          }}
        >
          <CheckCircle size={16} />
          <div>System parameters saved successfully.</div>
        </div>
      )}

      <div className="card" style={{ maxWidth: "600px" }}>
        <div className="card-title">
          <span>Billing Rules Configuration</span>
        </div>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label" htmlFor="settings-terms">Default Installments Count</label>
            <select
              id="settings-terms"
              className="form-control"
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
            >
              <option value="2">2 Splits (Semester-wise)</option>
              <option value="3">3 Splits (Term-wise)</option>
              <option value="4">4 Splits (Quarterly)</option>
              <option value="10">10 Splits (Monthly)</option>
            </select>
          </div>

          <div className="form-group" style={{ marginTop: "1rem" }}>
            <label className="form-label" htmlFor="settings-webhook">n8n Webhook URL (For Bulk Overdue Reminders)</label>
            <input
              id="settings-webhook"
              type="url"
              className="form-control"
              placeholder="https://your-n8n-instance.com/webhook/..."
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
            />
            <span style={{ fontSize: "11px", color: "var(--warm-muted)" }}>
              Entering this URL enables the "Send Overdue Reminders" button on the Admin Dashboard.
            </span>
          </div>

          <div className="form-group" style={{ marginTop: "1rem" }}>
            <label className="form-label" htmlFor="settings-webhook-individual">n8n Webhook URL (For Single Overdue Reminders)</label>
            <input
              id="settings-webhook-individual"
              type="url"
              className="form-control"
              placeholder="https://your-n8n-instance.com/webhook/..."
              value={individualWebhookUrl}
              onChange={(e) => setIndividualWebhookUrl(e.target.value)}
            />
            <span style={{ fontSize: "11px", color: "var(--warm-muted)" }}>
              Entering this URL enables the "Remind" button beside individual overdue student installments.
            </span>
          </div>

          <div
            style={{
              padding: "1rem",
              backgroundColor: "#FFFDF7",
              border: "1px dashed var(--structure-border)",
              borderRadius: "6px",
              fontSize: "13px",
              color: "var(--warm-muted)",
              marginBottom: "1.5rem",
              display: "flex",
              alignItems: "center",
              gap: "0.5rem"
            }}
          >
            <ShieldCheck size={18} color="var(--status-paid-text)" />
            <span>Changes will apply automatically to all newly registered students.</span>
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}
            >
              <Save size={16} />
              <span>Save System Variables</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
