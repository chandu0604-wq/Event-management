import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Download, ExternalLink, QrCode } from "lucide-react";
import { api } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { CertificateItem } from "../../types";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";

export function CertificatesPage() {
  const [certs, setCerts] = useState<CertificateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);
  const { pushToast } = useAuth();

  useEffect(() => {
    api
      .get<CertificateItem[]>("/api/certificates/my")
      .then(setCerts)
      .finally(() => setLoading(false));
  }, []);

  const handleDownload = async (cert: CertificateItem) => {
    setDownloadingId(cert.id);
    try {
      await api.downloadBlob(`/api/certificates/${cert.id}/download`, `${cert.certificate_uid}.pdf`);
      pushToast({ title: "Downloaded", message: `${cert.certificate_uid}.pdf saved`, tone: "success" });
    } catch {
      pushToast({ title: "Download failed", message: "Could not download PDF certificate", tone: "error" });
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-white">Verified Certificates</h1>
        <p className="text-slate-400">
          Download automated Sapthagiri NPS University PDF certificates embedded with QR verification codes.
        </p>
      </div>

      {loading ? (
        <div className="glass-card h-48 animate-pulse bg-white/5" />
      ) : certs.length === 0 ? (
        <Card className="text-center py-12 space-y-2">
          <Award className="w-10 h-10 text-slate-500 mx-auto" />
          <p className="text-lg font-semibold text-white">No certificates issued yet</p>
          <p className="text-slate-400">Attend registered events to earn QR-verified certificates.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {certs.map((c) => (
            <Card key={c.id} className="p-6 space-y-4 border-electric-500/25">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <Badge tone="emerald">{c.role_label}</Badge>
                  <h2 className="text-xl font-bold text-white pt-1">{c.event_name}</h2>
                  <p className="text-sm text-slate-400">
                    {c.dept_name} • {c.event_date}
                  </p>
                </div>
                <Award className="w-8 h-8 text-electric-400 shrink-0" />
              </div>

              <div className="bg-white/5 rounded-xl px-4 py-3 border border-white/10 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase text-slate-400">Unique Verification ID</p>
                  <p className="font-mono text-sm font-bold text-electric-300">{c.certificate_uid}</p>
                </div>
                <QrCode className="w-5 h-5 text-violet-400" />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  loading={downloadingId === c.id}
                  onClick={() => handleDownload(c)}
                  icon={<Download className="w-4 h-4" />}
                  className="flex-1"
                >
                  Download PDF
                </Button>
                <Link to={`/verify/${c.certificate_uid}`} className="flex-1">
                  <Button variant="secondary" className="w-full" icon={<ExternalLink className="w-4 h-4" />}>
                    Verify QR
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
