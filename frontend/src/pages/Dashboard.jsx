import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Layout from "@/components/Layout";
import api from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Users, Calendar, CheckCircle, Star } from "@phosphor-icons/react";

function StatCard({ label, value, sub, icon: Icon, accent = "gray" }) {
  return (
    <Card className="p-6 rounded-sm border-gray-200 shadow-none">
      <div className="flex items-start justify-between">
        <div>
          <div className="overline mb-3">{label}</div>
          <div className="font-display font-black text-4xl text-gray-900 tracking-tight">
            {value}
          </div>
          {sub && <div className="text-xs text-gray-500 mt-2 font-mono">{sub}</div>}
        </div>
        <div
          className={`w-10 h-10 rounded-sm flex items-center justify-center ${
            accent === "green"
              ? "bg-emerald-50 text-emerald-600"
              : accent === "blue"
              ? "bg-blue-50 text-blue-600"
              : accent === "amber"
              ? "bg-amber-50 text-amber-600"
              : "bg-gray-100 text-gray-700"
          }`}
        >
          <Icon size={20} weight="bold" />
        </div>
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/stats/dashboard").then((r) => setStats(r.data));
  }, []);

  return (
    <Layout title="Operations Dashboard" subtitle="Daily Overview">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          label="Total Attendees"
          value={stats?.total_attendees ?? "—"}
          sub="Distinct people checked in"
          icon={Users}
          accent="blue"
        />
        <StatCard
          label="Sessions Created"
          value={stats?.total_sessions ?? "—"}
          icon={Calendar}
          accent="gray"
        />
        <StatCard
          label="Today's Attendance"
          value={stats?.today_attendance ?? "—"}
          sub={stats?.active_session ? `Session: ${stats.active_session.title}` : "No active session"}
          icon={CheckCircle}
          accent="green"
        />
        <StatCard
          label="Average Rating"
          value={stats?.avg_rating ? `${stats.avg_rating} / 5` : "—"}
          sub={`${stats?.feedback_count ?? 0} responses`}
          icon={Star}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2 p-6 rounded-sm border-gray-200 shadow-none">
          <div className="flex items-center justify-between mb-6">
            <div>
              <div className="overline mb-1">Last 7 days</div>
              <h3 className="font-display font-bold text-xl text-gray-900">
                Attendance Trend
              </h3>
            </div>
          </div>
          <div className="h-72" data-testid="attendance-trend-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats?.trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  dataKey="date"
                  stroke="#6B7280"
                  fontSize={11}
                  tickFormatter={(d) => d.slice(5)}
                />
                <YAxis stroke="#6B7280" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    border: "1px solid #E5E7EB",
                    borderRadius: "4px",
                    fontSize: "12px",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="count"
                  stroke="#0A0A0A"
                  strokeWidth={2}
                  dot={{ fill: "#0A0A0A", r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 rounded-sm border-gray-200 shadow-none">
          <div className="overline mb-2">Active Session</div>
          {stats?.active_session ? (
            <div data-testid="active-session-card">
              <h3 className="font-display font-bold text-2xl text-gray-900 mb-1 leading-tight">
                {stats.active_session.title}
              </h3>
              <div className="text-sm text-gray-600 mb-4">
                Trainer: {stats.active_session.trainer}
              </div>
              <div className="flex items-center gap-2 mb-4">
                <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 rounded-sm font-mono text-[10px] uppercase tracking-wider">
                  Live
                </Badge>
                <span className="font-mono text-xs text-gray-500">
                  {stats.active_session.session_date}
                </span>
              </div>
              <div className="border-t border-gray-200 pt-4 mt-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Location</span>
                  <span className="font-medium text-gray-900">
                    {stats.active_session.location}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Checked-in</span>
                  <span className="font-display font-bold text-gray-900">
                    {stats.today_attendance}
                  </span>
                </div>
              </div>
              <Link to="/sessions" className="block mt-5">
                <button
                  data-testid="dashboard-show-qr"
                  className="w-full bg-gray-900 hover:bg-black text-white text-sm font-medium rounded-sm py-2.5 transition-colors"
                >
                  Show Session QR →
                </button>
              </Link>
            </div>
          ) : (
            <div className="text-sm text-gray-500 py-12 text-center">
              No active training session.
              <br />
              Create one in Sessions.
            </div>
          )}
        </Card>
      </div>
    </Layout>
  );
}
