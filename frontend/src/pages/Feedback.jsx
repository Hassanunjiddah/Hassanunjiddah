import { useEffect, useMemo, useState } from "react";
import Layout from "@/components/Layout";
import api from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Star } from "@phosphor-icons/react";

function Stars({ value }) {
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          size={14}
          weight={i <= value ? "fill" : "regular"}
          className={i <= value ? "text-amber-500" : "text-gray-300"}
        />
      ))}
    </div>
  );
}

export default function Feedback() {
  const [sessions, setSessions] = useState([]);
  const [filter, setFilter] = useState("all");
  const [items, setItems] = useState([]);

  useEffect(() => {
    api.get("/sessions").then((r) => setSessions(r.data));
  }, []);

  useEffect(() => {
    const params = filter && filter !== "all" ? { session_id: filter } : {};
    api.get("/feedback", { params }).then((r) => setItems(r.data));
  }, [filter]);

  const avg = useMemo(() => {
    if (!items.length) return 0;
    return (items.reduce((a, b) => a + b.rating, 0) / items.length).toFixed(2);
  }, [items]);

  const distribution = useMemo(() => {
    const dist = [0, 0, 0, 0, 0];
    items.forEach((i) => dist[i.rating - 1]++);
    return dist;
  }, [items]);

  const max = Math.max(...distribution, 1);

  return (
    <Layout title="Feedback" subtitle="Trainee Insights">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <Card className="p-6 rounded-sm border-gray-200 shadow-none">
          <div className="overline mb-3">Average Rating</div>
          <div className="font-display font-black text-5xl text-gray-900 mb-2">
            {avg}
          </div>
          <Stars value={Math.round(avg)} />
        </Card>
        <Card className="p-6 rounded-sm border-gray-200 shadow-none">
          <div className="overline mb-3">Total Responses</div>
          <div className="font-display font-black text-5xl text-gray-900 mb-2">
            {items.length}
          </div>
          <div className="text-xs text-gray-500 font-mono">across all sessions</div>
        </Card>
        <Card className="p-6 rounded-sm border-gray-200 shadow-none">
          <div className="overline mb-3">Distribution</div>
          <div className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = distribution[star - 1];
              const pct = (count / max) * 100;
              return (
                <div key={star} className="flex items-center gap-2 text-xs">
                  <span className="font-mono text-gray-500 w-4">{star}★</span>
                  <div className="flex-1 h-2 bg-gray-100 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-gray-900"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="font-mono text-gray-700 w-6 text-right">
                    {count}
                  </span>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      <Card className="rounded-sm border-gray-200 shadow-none p-4 mb-6">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="overline">Filter</div>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger
              className="w-72 rounded-sm border-gray-300"
              data-testid="feedback-session-filter"
            >
              <SelectValue placeholder="Session" />
            </SelectTrigger>
            <SelectContent className="rounded-sm">
              <SelectItem value="all">All Sessions</SelectItem>
              {sessions.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title} · {s.session_date}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {items.length === 0 ? (
        <Card className="rounded-sm border-gray-200 shadow-none p-12 text-center">
          <div className="text-sm text-gray-500">No feedback yet.</div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((f) => (
            <Card
              key={f.id}
              className="rounded-sm border-gray-200 shadow-none p-5"
              data-testid={`feedback-card-${f.id}`}
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="font-medium text-gray-900">{f.trainee_name}</div>
                  <div className="font-mono text-[10px] text-gray-500 mt-0.5">
                    {new Date(f.created_at).toLocaleString()}
                  </div>
                </div>
                <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 rounded-sm font-mono text-[10px]">
                  {f.rating}/5
                </Badge>
              </div>
              <Stars value={f.rating} />
              {f.comment && (
                <p className="text-sm text-gray-700 mt-4 leading-relaxed border-l-2 border-gray-900 pl-3">
                  {f.comment}
                </p>
              )}
            </Card>
          ))}
        </div>
      )}
    </Layout>
  );
}
