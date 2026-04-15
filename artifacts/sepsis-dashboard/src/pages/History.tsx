import { useQueryClient } from "@tanstack/react-query";
import {
  useGetHistory,
  useDeleteHistoryRecord,
  getGetHistoryQueryKey,
  getGetStatsQueryKey,
} from "@workspace/api-client-react";
import { AlertTriangle, CheckCircle2, Minus, Trash2, Download, History, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const RISK_COLORS = {
  Low: { bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/40" },
  Medium: { bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/40" },
  High: { bg: "bg-red-500/15", text: "text-red-400", border: "border-red-500/40" },
};

function RiskBadge({ level }: { level: "Low" | "Medium" | "High" }) {
  const c = RISK_COLORS[level];
  return (
    <Badge className={`text-xs px-2 py-0.5 border ${c.bg} ${c.text} ${c.border} gap-1`}>
      {level === "High" && <AlertTriangle className="h-3 w-3" />}
      {level === "Low" && <CheckCircle2 className="h-3 w-3" />}
      {level === "Medium" && <Minus className="h-3 w-3" />}
      {level}
    </Badge>
  );
}

function handlePrint() {
  window.print();
}

export default function HistoryPage() {
  const queryClient = useQueryClient();
  const historyQuery = useGetHistory({ query: { queryKey: getGetHistoryQueryKey() } });
  const deleteMutation = useDeleteHistoryRecord();

  function handleDelete(id: number) {
    deleteMutation.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        },
      }
    );
  }

  const records = historyQuery.data?.records ?? [];
  const total = historyQuery.data?.total ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold">Patient Prediction History</h1>
          <p className="text-sm text-muted-foreground">{total} total records — showing last 10</p>
        </div>
        <Button variant="outline" size="sm" onClick={handlePrint} className="no-print gap-2">
          <Download className="h-4 w-4" />
          Download Report
        </Button>
      </div>

      {/* Print header */}
      <div className="hidden print:block mb-4">
        <h1 className="text-2xl font-bold">SepsisWatch Pro — Patient History Report</h1>
        <p className="text-sm text-gray-500">Generated: {new Date().toLocaleString()}</p>
        <p className="text-sm text-gray-500">Total Records: {total}</p>
      </div>

      {historyQuery.isLoading ? (
        <div className="flex items-center justify-center py-16 gap-3 text-muted-foreground">
          <RefreshCw className="h-5 w-5 animate-spin" />
          <span>Loading patient records...</span>
        </div>
      ) : records.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
          <History className="h-12 w-12 text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">No records yet</p>
          <p className="text-xs text-muted-foreground/60">Run an analysis on the dashboard to see records here</p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-card border border-border rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm print-table">
                <thead>
                  <tr className="border-b border-border bg-muted/30">
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">ID</th>
                    <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Risk</th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Score</th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">HR</th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">Temp</th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">BP</th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">RR</th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">SpO2</th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground">SI</th>
                    <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground max-w-[180px]">Explanation</th>
                    <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Time</th>
                    <th className="px-4 py-2.5 no-print" />
                  </tr>
                </thead>
                <tbody>
                  {records.map((r, idx) => (
                    <tr key={r.id} className={`border-b border-border/50 transition-colors hover:bg-muted/20 ${idx === 0 ? "bg-muted/10" : ""}`}>
                      <td className="px-4 py-3 tabular-nums text-muted-foreground text-xs">#{r.id}</td>
                      <td className="px-4 py-3">
                        <RiskBadge level={r.risk_level as "Low" | "Medium" | "High"} />
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums font-semibold">{r.risk_score}%</td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{r.heart_rate}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{r.temperature}°</td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{r.bp}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{r.resp_rate}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{r.spo2}%</td>
                      <td className="px-3 py-3 text-right tabular-nums text-muted-foreground">{r.shock_index}</td>
                      <td className="px-3 py-3 text-muted-foreground max-w-[180px]">
                        <p className="text-xs line-clamp-2">{r.explanation}</p>
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {new Date(r.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </td>
                      <td className="px-4 py-3 no-print">
                        <button
                          onClick={() => handleDelete(r.id)}
                          disabled={deleteMutation.isPending}
                          className="text-muted-foreground hover:text-destructive transition-colors disabled:opacity-40"
                          aria-label="Delete record"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden space-y-3">
            {records.map((r) => (
              <div key={r.id} className="bg-card border border-border rounded-lg p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">#{r.id}</span>
                    <RiskBadge level={r.risk_level as "Low" | "Medium" | "High"} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{r.risk_score}%</span>
                    <button
                      onClick={() => handleDelete(r.id)}
                      disabled={deleteMutation.isPending}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  {[
                    { l: "HR", v: `${r.heart_rate} bpm` },
                    { l: "Temp", v: `${r.temperature}°C` },
                    { l: "BP", v: `${r.bp} mmHg` },
                    { l: "RR", v: `${r.resp_rate} br/min` },
                    { l: "SpO2", v: `${r.spo2}%` },
                    { l: "SI", v: String(r.shock_index) },
                  ].map(({ l, v }) => (
                    <div key={l}>
                      <p className="text-muted-foreground">{l}</p>
                      <p className="font-medium">{v}</p>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-muted-foreground">{r.explanation}</p>
                <p className="text-xs text-muted-foreground/60">{new Date(r.timestamp).toLocaleString()}</p>
              </div>
            ))}
          </div>

          {/* Print footer */}
          <div className="hidden print:block mt-6 text-xs text-gray-400 text-center">
            SepsisWatch Pro — Confidential Medical Record — {new Date().toLocaleDateString()}
          </div>
        </>
      )}
    </div>
  );
}
