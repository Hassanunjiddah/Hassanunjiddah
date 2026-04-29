import { useEffect, useRef, useState } from "react";
import Layout from "@/components/Layout";
import api from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Camera, CheckCircle, XCircle, QrCode } from "@phosphor-icons/react";
import { Html5Qrcode } from "html5-qrcode";

export default function Scanner() {
  const [active, setActive] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [recent, setRecent] = useState([]);
  const [error, setError] = useState("");
  const html5Ref = useRef(null);
  const lastScanRef = useRef({ token: "", time: 0 });

  useEffect(() => {
    api.get("/sessions").then((r) => {
      const a = r.data.find((s) => s.is_active);
      setActive(a || null);
    });
    return () => {
      stopScan();
    };
    // eslint-disable-next-line
  }, []);

  const startScan = async () => {
    if (!active) {
      toast.error("No active session. Create or activate one first.");
      return;
    }
    setError("");
    setScanning(true);

    setTimeout(async () => {
      try {
        const html5 = new Html5Qrcode("qr-reader");
        html5Ref.current = html5;
        await html5.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 260, height: 260 } },
          (decodedText) => onDecoded(decodedText),
          () => {}
        );
      } catch (err) {
        setError(err?.message || "Unable to access camera");
        setScanning(false);
      }
    }, 100);
  };

  const stopScan = async () => {
    try {
      if (html5Ref.current) {
        await html5Ref.current.stop();
        await html5Ref.current.clear();
        html5Ref.current = null;
      }
    } catch (_) {}
    setScanning(false);
  };

  const onDecoded = async (token) => {
    const now = Date.now();
    if (lastScanRef.current.token === token && now - lastScanRef.current.time < 3000) return;
    lastScanRef.current = { token, time: now };

    try {
      const { data } = await api.post("/attendance/scan", {
        session_id: active.id,
        qr_token: token,
      });
      const entry = {
        id: now,
        status: data.status,
        name: data.trainee.name,
        empId: data.trainee.employee_id,
        dept: data.trainee.department,
        time: new Date().toLocaleTimeString(),
      };
      setRecent((prev) => [entry, ...prev].slice(0, 8));
      if (data.status === "marked") {
        toast.success(`Marked: ${data.trainee.name}`);
      } else {
        toast.info(`Already marked: ${data.trainee.name}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.detail || "Invalid QR");
    }
  };

  return (
    <Layout title="QR Scanner" subtitle="Live Check-in">
      {!active ? (
        <Card className="rounded-sm border-gray-200 shadow-none p-12 text-center">
          <QrCode size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="font-display font-bold text-xl text-gray-900 mb-2">
            No active session
          </h3>
          <p className="text-sm text-gray-500">
            Activate a training session before scanning attendance.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 p-6 rounded-sm border-gray-200 shadow-none">
            <div className="flex items-center justify-between mb-6">
              <div>
                <div className="overline mb-1">Active Session</div>
                <h3 className="font-display font-bold text-xl text-gray-900">
                  {active.title}
                </h3>
                <div className="text-sm text-gray-500 mt-1">
                  {active.trainer} · {active.session_date}
                </div>
              </div>
              <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 rounded-sm font-mono text-[10px] uppercase tracking-wider">
                ● Live
              </Badge>
            </div>

            <div className="scan-frame bg-gray-900 aspect-square max-w-md mx-auto relative">
              <div id="qr-reader" className="w-full h-full" />
              {!scanning && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white p-8 text-center">
                  <Camera size={48} weight="thin" className="mb-4 opacity-70" />
                  <p className="text-sm text-white/80 mb-6">
                    Point the camera at a trainee's QR code
                  </p>
                  <Button
                    onClick={startScan}
                    data-testid="start-scan-button"
                    className="rounded-sm bg-white text-gray-900 hover:bg-gray-100"
                  >
                    Start Scanner
                  </Button>
                </div>
              )}
            </div>

            {scanning && (
              <div className="flex justify-center mt-6">
                <Button
                  onClick={stopScan}
                  data-testid="stop-scan-button"
                  variant="outline"
                  className="rounded-sm border-gray-300"
                >
                  Stop Scanner
                </Button>
              </div>
            )}

            {error && (
              <div className="mt-4 p-3 rounded-sm border border-red-200 bg-red-50 text-sm text-red-700">
                {error}
              </div>
            )}
          </Card>

          <Card className="p-6 rounded-sm border-gray-200 shadow-none">
            <div className="overline mb-4">Recent Scans</div>
            {recent.length === 0 ? (
              <div className="text-sm text-gray-500 py-12 text-center">
                Scans will appear here in real-time.
              </div>
            ) : (
              <div className="space-y-3">
                {recent.map((r) => (
                  <div
                    key={r.id}
                    className={`p-3 rounded-sm border ${
                      r.status === "marked"
                        ? "border-emerald-200 bg-emerald-50"
                        : "border-amber-200 bg-amber-50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2">
                        {r.status === "marked" ? (
                          <CheckCircle
                            size={18}
                            weight="fill"
                            className="text-emerald-600 mt-0.5 flex-shrink-0"
                          />
                        ) : (
                          <XCircle
                            size={18}
                            weight="fill"
                            className="text-amber-600 mt-0.5 flex-shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-sm text-gray-900 truncate">
                            {r.name}
                          </div>
                          <div className="font-mono text-[10px] text-gray-600">
                            {r.empId} · {r.dept}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-gray-500 whitespace-nowrap">
                        {r.time}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </Layout>
  );
}
