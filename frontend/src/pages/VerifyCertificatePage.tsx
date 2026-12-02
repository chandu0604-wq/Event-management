import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { CheckCircle2, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "../lib/api";
import type { CertificateVerifyResult } from "../types";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function VerifyCertificatePage() {
  const { uid } = useParams();
  const [certUid, setCertUid] = useState(uid || "CAMPUSX-SNPSU-2026-A1B2C3");
  const [result, setResult] = useState<CertificateVerifyResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const verify = async (targetUid: string) => {
    if (!targetUid.trim()) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const res = await api.get<CertificateVerifyResult>(
        `/api/certificates/verify/${encodeURIComponent(targetUid.trim())}`
      );
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Certificate ID not found");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (uid) {
      setCertUid(uid);
      verify(uid);
    }
  }, [uid]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verify(certUid);
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-14 space-y-6">
      <div className="text-center space-y-2">
        <Badge tone="emerald">
          <ShieldCheck className="w-3.5 h-3.5" /> Public Credential Verification
        </Badge>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-white">Verify CAMPUSX Certificate</h1>
        <p className="text-slate-400">
          Enter a Certificate ID or scan the QR code on any Sapthagiri NPS University PDF certificate.
        </p>
      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <label htmlFor="verify-uid" className="sr-only">
            Certificate ID
          </label>
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              id="verify-uid"
              type="text"
              value={certUid}
              onChange={(e) => setCertUid(e.target.value)}
              placeholder="CAMPUSX-SNPSU-2026-A1B2C3"
              className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-surface border border-white/15 text-base font-mono text-white focus:outline-none focus:border-electric-400"
            />
          </div>
          <Button type="submit" variant="primary" loading={loading}>
            Verify ID
          </Button>
        </form>
      </Card>

      {error && (
        <Card className="border-rose-500/40 bg-rose-500/10 flex items-center gap-3">
          <ShieldAlert className="w-6 h-6 text-rose-400 shrink-0" />
          <div>
            <p className="font-bold text-white">Invalid Credential</p>
            <p className="text-sm text-rose-200">{error}</p>
          </div>
        </Card>
      )}

      {result && (
        <Card className="border-emerald-500/40 bg-emerald-500/5 space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 text-emerald-400 shrink-0" />
            <div>
              <p className="text-lg font-bold text-white">Authentic Credential Verified</p>
              <p className="text-xs font-mono text-emerald-300">{result.certificate_uid}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10 text-sm">
            <div>
              <p className="text-slate-400">Recipient</p>
              <p className="font-bold text-white text-base">{result.recipient_name}</p>
              {result.roll_no && <p className="text-xs text-electric-400 font-mono">{result.roll_no}</p>}
            </div>
            <div>
              <p className="text-slate-400">Role / Distinction</p>
              <p className="font-bold text-white text-base">{result.role_label}</p>
            </div>
            <div>
              <p className="text-slate-400">Event</p>
              <p className="font-semibold text-white">{result.event_name}</p>
            </div>
            <div>
              <p className="text-slate-400">Institution &amp; Department</p>
              <p className="font-semibold text-white">{result.college_name}</p>
              <p className="text-xs text-slate-300">{result.dept_name}</p>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
