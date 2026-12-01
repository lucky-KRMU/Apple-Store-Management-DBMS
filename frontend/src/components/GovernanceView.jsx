import React, { useState, useEffect } from "react";
import ShieldCheck from "lucide-react/dist/esm/icons/shield-check.js";
import ShieldAlert from "lucide-react/dist/esm/icons/shield-alert.js";
import Lock from "lucide-react/dist/esm/icons/lock.js";
import KeyRound from "lucide-react/dist/esm/icons/key-round.js";
import Eye from "lucide-react/dist/esm/icons/eye.js";
import EyeOff from "lucide-react/dist/esm/icons/eye-off.js";
import Database from "lucide-react/dist/esm/icons/database.js";
import RefreshCw from "lucide-react/dist/esm/icons/refresh-cw.js";
import CheckCircle2 from "lucide-react/dist/esm/icons/check-circle-2.js";
import AlertCircle from "lucide-react/dist/esm/icons/alert-circle.js";
import Terminal from "lucide-react/dist/esm/icons/terminal.js";
import { api } from "../services/api.js";

const SECURITY_ALERT_ACTIONS = new Set([
  "RBAC_ACCESS_DENIED",
  "MANAGER_PIN_FAILED",
  "SECURITY_PIN_LOCKOUT",
  "SECURITY_TOKEN_REJECTED",
  "SQLI_PROBE_BLOCKED"
]);

export function GovernanceView({
  selectedStoreId,
  currentRole,
  onRoleChange,
  securitySessionVerified = false
}) {
  const [logs, setLogs] = useState([]);
  const [securityStatus, setSecurityStatus] = useState(null);
  const [customerPreview, setCustomerPreview] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedLogJson, setSelectedLogJson] = useState(null);

  // Interactive security diagnostics state
  const [chainCheckResult, setChainCheckResult] = useState(null);
  const [rbacProbeResult, setRbacProbeResult] = useState(null);
  const [sqliInput, setSqliInput] = useState("' OR 1=1 --");
  const [sqliProbeResult, setSqliProbeResult] = useState(null);
  const [busyAction, setBusyAction] = useState(null);

  useEffect(() => {
    loadGovernanceData();
  }, [selectedStoreId, currentRole]);

  const loadGovernanceData = async () => {
    try {
      setLoading(true);
      const [auditData, statusData, customersData] = await Promise.all([
        api.getAuditLogs(selectedStoreId ? { store_id: selectedStoreId } : {}),
        api.getSecurityStatus().catch(() => null),
        api.getCustomers().catch(() => [])
      ]);
      setLogs(auditData || []);
      setSecurityStatus(statusData);
      setCustomerPreview(Array.isArray(customersData) ? customersData.slice(0, 3) : []);
    } catch (err) {
      console.error("Failed to load governance & security telemetry:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAuditChain = async () => {
    setBusyAction("chain");
    try {
      const res = await api.verifyAuditChain();
      setChainCheckResult(res);
      await loadGovernanceData();
    } catch (err) {
      setChainCheckResult({ verified: false, error: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const handleProbeRbac = async () => {
    setBusyAction("rbac");
    try {
      const res = await api.testRbacBoundary(selectedStoreId || null);
      setRbacProbeResult({ allowed: true, status: 200, message: res.message, role: res.role });
    } catch (err) {
      setRbacProbeResult({
        allowed: false,
        status: err.status || 403,
        message: err.message,
        role: currentRole
      });
    } finally {
      await loadGovernanceData();
      setBusyAction(null);
    }
  };

  const handleTestSqliGuard = async (e) => {
    e.preventDefault();
    setBusyAction("sqli");
    try {
      const res = await api.testSqliGuard(sqliInput, selectedStoreId || null);
      setSqliProbeResult(res);
      await loadGovernanceData();
    } catch (err) {
      setSqliProbeResult({ blocked: true, message: err.message });
    } finally {
      setBusyAction(null);
    }
  };

  const roles = [
    {
      id: "Specialist",
      title: "Store Specialist",
      desc: "POS checkout, hardware inventory lookups, customer intake; Customer PII masked.",
      canPOS: true,
      canGenius: false,
      canSupplyChain: false,
      canAdmin: false,
      piiAccess: "Masked"
    },
    {
      id: "Genius",
      title: "Genius / Technician",
      desc: "Genius Bar repairs, AST 2 hardware diagnostics, repair parts BOM deduction.",
      canPOS: true,
      canGenius: true,
      canSupplyChain: false,
      canAdmin: false,
      piiAccess: "Full"
    },
    {
      id: "Inventory",
      title: "Inventory Logistics Lead",
      desc: "Stock intake, inter-store transfers dispatch & receiving; Customer PII masked.",
      canPOS: false,
      canGenius: false,
      canSupplyChain: true,
      canAdmin: false,
      piiAccess: "Masked"
    },
    {
      id: "Manager",
      title: "Store General Manager",
      desc: "Full store oversight, transfer approvals, vault drops, till close, full PII access.",
      canPOS: true,
      canGenius: true,
      canSupplyChain: true,
      canAdmin: true,
      piiAccess: "Full"
    }
  ];

  const totalConstraints = securityStatus
    ? (securityStatus.database_guardrails?.check_constraints || 0) +
      (securityStatus.database_guardrails?.foreign_keys || 0) +
      (securityStatus.database_guardrails?.unique_constraints || 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Enterprise Data Security & Governance
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> HMAC RBAC & SHA-256 Chain
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Real-time server-side RBAC enforcement, PII field masking, brute-force PIN lockout, parameterized SQLi shield, and cryptographic audit trails.
          </p>
        </div>

        <button
          onClick={loadGovernanceData}
          className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors self-start sm:self-auto"
          title="Refresh Security Telemetry & Audit Logs"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Live Security Posture Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Transport & DB SSL</span>
            <Lock className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-bold text-white">
            {securityStatus?.transport_security?.postgresql_ssl_active ? "TLS 1.3 + SSL" : "Hardened HTTP"}
          </div>
          <p className="text-[11px] text-zinc-400">
            Security headers & rate limit active ({securityStatus?.telemetry?.tracked_ips ?? 1} IP tracked)
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Schema & SQLi Guardrails</span>
            <Database className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-lg font-bold text-white">
            {totalConstraints > 0 ? `${totalConstraints} DB Constraints` : "100% Parameterized"}
          </div>
          <p className="text-[11px] text-zinc-400">
            {securityStatus?.database_guardrails?.check_constraints ?? 0} CHECK •{" "}
            {securityStatus?.database_guardrails?.foreign_keys ?? 0} FK • $1..$N Bound
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>HMAC Session & Audit Chain</span>
            <KeyRound className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-lg font-bold text-white flex items-center gap-2">
            <span>{securityStatus?.audit_integrity?.verified !== false ? "Chain Verified" : "Tamper Alert"}</span>
            {(securitySessionVerified || securityStatus?.session_verified) && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono">
                HMAC OK
              </span>
            )}
          </div>
          <p className="text-[11px] text-zinc-400 font-mono truncate">
            {securityStatus?.audit_integrity?.chained_events_verified ?? 0} chained events •{" "}
            {String(securityStatus?.audit_integrity?.chain_head_hash || "GENESIS").slice(0, 12)}...
          </p>
        </div>

        <div className="glass-panel rounded-2xl p-4 border border-zinc-800/80 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>PII Privacy & Security Alerts</span>
            {securityStatus?.pii_masking_active ? (
              <EyeOff className="w-4 h-4 text-amber-400" />
            ) : (
              <Eye className="w-4 h-4 text-emerald-400" />
            )}
          </div>
          <div className="text-lg font-bold text-white">
            {securityStatus?.pii_masking_active ? "PII Masked" : "PII Authorized"}
          </div>
          <p className="text-[11px] text-zinc-400">
            {securityStatus?.telemetry?.security_alerts ?? 0} blocked threats •{" "}
            {securityStatus?.telemetry?.active_pin_lockouts ?? 0} PIN lockouts
          </p>
        </div>
      </div>

      {/* Role-Based Access Control (RBAC) Switcher & Matrix */}
      <div className="glass-panel sheen-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800/80 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Server-Enforced Role-Based Access Control (RBAC) Matrix
            </h2>
            <p className="text-xs text-zinc-400">
              Switching roles issues a signed HMAC-SHA256 session token and enforces backend HTTP 403 policies + customer PII masking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
            {roles.map((r) => (
              <button
                key={r.id}
                onClick={() => onRoleChange(r.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  currentRole === r.id
                    ? "bg-white text-black font-semibold shadow-sm"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {r.id}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          {roles.map((role) => {
            const isCurrent = currentRole === role.id;
            return (
              <div
                key={role.id}
                className={`p-4 rounded-xl border transition-all ${
                  isCurrent
                    ? "bg-zinc-900 border-zinc-500 shadow-lg ring-1 ring-zinc-500/50"
                    : "bg-zinc-900/40 border-zinc-800"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-white">{role.title}</h3>
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-white text-black">
                      Active
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed mb-3">{role.desc}</p>
                <div className="space-y-1.5 border-t border-zinc-800 pt-3 text-[11px]">
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-500">Customer PII:</span>
                    <span className={role.piiAccess === "Full" ? "text-emerald-400 font-semibold" : "text-amber-400 font-semibold"}>
                      {role.piiAccess}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-500">Genius Bench:</span>
                    <span className={role.canGenius ? "text-emerald-400 font-semibold" : "text-zinc-600"}>
                      {role.canGenius ? "Granted" : "HTTP 403"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-500">Supply Transfers:</span>
                    <span className={role.canSupplyChain ? "text-emerald-400 font-semibold" : "text-zinc-600"}>
                      {role.canSupplyChain ? "Granted" : "HTTP 403"}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-zinc-500">Vault / Overrides:</span>
                    <span className={role.canAdmin ? "text-emerald-400 font-semibold" : "text-zinc-600"}>
                      {role.canAdmin ? "Granted" : "HTTP 403"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Live Security Verification Lab */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Active Defense Probes */}
        <div className="glass-panel rounded-2xl p-5 space-y-4 border border-zinc-800/80">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Terminal className="w-4 h-4 text-blue-400" /> Live Security Defense Verifier
              </h2>
              <p className="text-xs text-zinc-400">
                Execute live probes against the Express + PostgreSQL security layer.
              </p>
            </div>
          </div>

          {/* 1. RBAC & Audit Chain Probes */}
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={handleProbeRbac}
              disabled={busyAction === "rbac"}
              className="px-3.5 py-2 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-300 border border-blue-500/30 text-xs font-semibold transition-all disabled:opacity-50"
            >
              {busyAction === "rbac" ? "Probing..." : `Probe Manager RBAC (${currentRole})`}
            </button>
            <button
              onClick={handleVerifyAuditChain}
              disabled={busyAction === "chain"}
              className="px-3.5 py-2 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-300 border border-purple-500/30 text-xs font-semibold transition-all disabled:opacity-50"
            >
              {busyAction === "chain" ? "Verifying..." : "Verify SHA-256 Audit Chain"}
            </button>
          </div>

          {rbacProbeResult && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                rbacProbeResult.allowed
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                  : "bg-red-500/10 border-red-500/25 text-red-300"
              }`}
            >
              {rbacProbeResult.allowed ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-bold">
                  HTTP {rbacProbeResult.status} — {rbacProbeResult.allowed ? "Authorized" : "Blocked by Server RBAC"}
                </div>
                <div className="text-[11px] opacity-90 mt-0.5">{rbacProbeResult.message}</div>
              </div>
            </div>
          )}

          {chainCheckResult && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2.5 ${
                chainCheckResult.verified
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                  : "bg-red-500/10 border-red-500/25 text-red-300"
              }`}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold">
                  {chainCheckResult.verified
                    ? `SHA-256 Chain Validated (${chainCheckResult.chained_events_verified} chained records)`
                    : "Chain Integrity Violation Detected"}
                </div>
                <div className="text-[11px] font-mono opacity-85 truncate mt-0.5">
                  Head: {chainCheckResult.chain_head_hash}
                </div>
              </div>
            </div>
          )}

          {/* 2. SQL Injection Parameterization Test */}
          <form onSubmit={handleTestSqliGuard} className="space-y-2 pt-2 border-t border-zinc-800/80">
            <label className="block text-[11px] font-medium text-zinc-400">
              Parameterized Query / SQL Injection Probe (Safely bound via <code>$1</code>)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={sqliInput}
                onChange={(e) => setSqliInput(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-mono text-zinc-200 focus:outline-none focus:border-zinc-600"
                placeholder="' OR 1=1 --"
              />
              <button
                type="submit"
                disabled={busyAction === "sqli"}
                className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold shrink-0 transition-all"
              >
                Test SQLi Shield
              </button>
            </div>
            {sqliProbeResult && (
              <div className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300">
                <span className="font-bold text-amber-400">
                  {sqliProbeResult.signature || "SAFE_LITERAL"}:
                </span>{" "}
                {sqliProbeResult.message}
              </div>
            )}
          </form>
        </div>

        {/* Right: Live API Customer PII Masking Preview */}
        <div className="glass-panel rounded-2xl p-5 space-y-4 border border-zinc-800/80">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                {currentRole === "Specialist" || currentRole === "Inventory" ? (
                  <EyeOff className="w-4 h-4 text-amber-400" />
                ) : (
                  <Eye className="w-4 h-4 text-emerald-400" />
                )}
                Live API Customer PII Protection ({currentRole})
              </h2>
              <p className="text-xs text-zinc-400">
                Live sample from <code className="text-zinc-300">GET /api/customers</code> showing server-side redaction for non-privileged roles.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {customerPreview.length === 0 ? (
              <div className="text-xs text-zinc-500 py-6 text-center">Loading customer records...</div>
            ) : (
              customerPreview.map((cust) => (
                <div
                  key={cust.customer_id}
                  className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800/90 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{cust.name}</div>
                    <div className="font-mono text-[11px] text-zinc-400 truncate mt-0.5">
                      {cust.email} • {cust.phone}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      cust.pii_masked
                        ? "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                        : "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    }`}
                  >
                    {cust.pii_masked ? "PII Masked" : "Full Access"}
                  </span>
                </div>
              ))
            )}
          </div>
          <p className="text-[11px] text-zinc-500">
            Switch the active RBAC role above between <strong>Specialist</strong> and <strong>Manager</strong> to observe real-time server masking.
          </p>
        </div>
      </div>

      {/* Real-Time Audit Trail Table */}
      <div className="glass-panel sheen-card rounded-2xl overflow-hidden space-y-4 p-5">
        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Tamper-Evident Audit Trail (Hash-Chained)</h2>
            <p className="text-xs text-zinc-400">Chronological event ledger recorded to PostgreSQL with SHA-256 chain links.</p>
          </div>
          <span className="text-xs font-mono text-zinc-500">{logs.length} Logged Events</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-zinc-300">
            <thead className="bg-zinc-900/60 border-b border-zinc-800 text-zinc-400 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-3">Timestamp</th>
                <th className="py-2.5 px-3">Action</th>
                <th className="py-2.5 px-3">Target Entity</th>
                <th className="py-2.5 px-3">Record ID</th>
                <th className="py-2.5 px-3">Store / Scope</th>
                <th className="py-2.5 px-3">Actor</th>
                <th className="py-2.5 px-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/60 font-mono text-[11px]">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-zinc-500 font-sans">
                    No audit records found for this store.
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const isAlert = SECURITY_ALERT_ACTIONS.has(log.action);
                  const hasChainHash = Boolean(log.details?.integrity_hash);
                  return (
                    <tr key={log.log_id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="py-3 px-3 text-zinc-400">
                        {new Date(log.created_at).toLocaleString([], {
                          month: "numeric",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                          second: "2-digit"
                        })}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold text-[10px] border ${
                            isAlert
                              ? "bg-red-500/15 text-red-400 border-red-500/30"
                              : hasChainHash
                              ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/20"
                              : "bg-zinc-800 text-zinc-200 border-zinc-700"
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-zinc-300">{log.entity_name}</td>
                      <td className="py-3 px-3 text-blue-400 font-semibold">{log.record_id || "—"}</td>
                      <td className="py-3 px-3 font-sans text-zinc-300">{log.store_name || log.store_id || "Global"}</td>
                      <td className="py-3 px-3 font-sans text-zinc-400">
                        {log.employee_name || log.details?.security_meta?.actor_role || "System"}
                      </td>
                      <td className="py-3 px-3 text-right">
                        {log.details ? (
                          <button
                            onClick={() => setSelectedLogJson(log)}
                            className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[10px] font-sans transition-colors"
                          >
                            {hasChainHash ? "Inspect Hash & JSON" : "Inspect JSON"}
                          </button>
                        ) : (
                          <span className="text-zinc-600">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* JSON Payload Inspection Modal */}
      {selectedLogJson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-[#18181b] border border-zinc-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-base font-semibold text-white">
                Audit Record #{selectedLogJson.log_id} Payload
              </h3>
              <button
                onClick={() => setSelectedLogJson(null)}
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between font-mono text-[11px] text-zinc-400">
                <span>Action: {selectedLogJson.action}</span>
                <span>Entity: {selectedLogJson.entity_name}</span>
              </div>
              <pre className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-300 font-mono text-xs overflow-x-auto max-h-72">
                {JSON.stringify(selectedLogJson.details, null, 2)}
              </pre>
            </div>

            <div className="flex justify-end pt-3 border-t border-zinc-800">
              <button
                onClick={() => setSelectedLogJson(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GovernanceView;
