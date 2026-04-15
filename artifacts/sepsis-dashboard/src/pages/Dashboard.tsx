import { useState, useEffect, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  usePredictSepsis,
  useGetStats,
  useGetSimulatedVitals,
  getGetHistoryQueryKey,
  getGetStatsQueryKey,
  getGetSimulatedVitalsQueryKey,
} from "@workspace/api-client-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { AlertTriangle, Activity, Thermometer, Heart, Wind, Droplets, Zap, Watch, RefreshCw, CheckCircle2, X, ChevronRight, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";

interface VitalsFormData {
  heart_rate: string;
  temperature: string;
  bp: string;
  resp_rate: string;
  spo2: string;
  lactate: string;
  wbc: string;
}

interface TrendPoint {
  time: string;
  hr: number;
  temp: number;
  spo2: number;
}

interface PredictionResult {
  id: number;
  risk_score: number;
  risk_level: "Low" | "Medium" | "High";
  explanation: string;
  factors: string[];
  shock_index: number;
  timestamp: string;
}

const RISK_COLORS = {
  Low: { bg: "bg-emerald-500/15", text: "text-emerald-400", border: "border-emerald-500/40", hex: "#10b981" },
  Medium: { bg: "bg-amber-500/15", text: "text-amber-400", border: "border-amber-500/40", hex: "#f59e0b" },
  High: { bg: "bg-red-500/15", text: "text-red-400", border: "border-red-500/40", hex: "#ef4444" },
};

const FIELD_CONFIGS = [
  { key: "heart_rate", label: "Heart Rate", unit: "bpm", normal: "60–100", icon: Heart, min: 30, max: 220, step: "1" },
  { key: "temperature", label: "Temperature", unit: "°C", normal: "36.1–37.2", icon: Thermometer, min: 30, max: 45, step: "0.1" },
  { key: "bp", label: "Blood Pressure", unit: "mmHg", normal: "90–140", icon: Activity, min: 40, max: 220, step: "1" },
  { key: "resp_rate", label: "Respiratory Rate", unit: "breaths/min", normal: "12–20", icon: Wind, min: 4, max: 60, step: "1" },
  { key: "spo2", label: "SpO2", unit: "%", normal: "95–100", icon: Droplets, min: 50, max: 100, step: "0.1" },
];

const OPTIONAL_CONFIGS = [
  { key: "lactate", label: "Lactate", unit: "mmol/L", normal: "<2.0", icon: Zap, min: 0, max: 20, step: "0.1" },
  { key: "wbc", label: "WBC", unit: "×10³/μL", normal: "4.5–11.0", icon: TrendingUp, min: 0, max: 50, step: "0.1" },
];

function RiskGauge({ score, level }: { score: number; level: "Low" | "Medium" | "High" }) {
  const colors = RISK_COLORS[level];
  const circumference = 2 * Math.PI * 54;
  const dashOffset = circumference - (score / 100) * circumference;

  return (
    <div className="relative flex items-center justify-center">
      <svg width="140" height="140" viewBox="0 0 140 140" className="-rotate-90">
        <circle cx="70" cy="70" r="54" fill="none" strokeWidth="10" className="stroke-muted" />
        <circle
          cx="70" cy="70" r="54" fill="none" strokeWidth="10"
          stroke={colors.hex}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.8s ease-in-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-3xl font-bold tabular-nums ${colors.text}`}>{score}</span>
        <span className="text-xs text-muted-foreground">/ 100</span>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const queryClient = useQueryClient();
  const predictMutation = usePredictSepsis();
  const statsQuery = useGetStats({ query: { queryKey: getGetStatsQueryKey() } });
  const [simEnabled, setSimEnabled] = useState(false);
  const [lastResult, setLastResult] = useState<PredictionResult | null>(null);
  const [showAlert, setShowAlert] = useState(false);
  const [trendData, setTrendData] = useState<TrendPoint[]>([]);
  const [isSyncing, setIsSyncing] = useState(false);

  const [form, setForm] = useState<VitalsFormData>({
    heart_rate: "", temperature: "", bp: "", resp_rate: "", spo2: "", lactate: "", wbc: "",
  });

  const simQuery = useGetSimulatedVitals({
    query: {
      queryKey: getGetSimulatedVitalsQueryKey(),
      enabled: simEnabled,
      refetchInterval: simEnabled ? 2000 : false,
    },
  });

  useEffect(() => {
    if (simEnabled && simQuery.data) {
      const v = simQuery.data;
      setIsSyncing(true);
      setForm({
        heart_rate: String(v.heart_rate),
        temperature: String(v.temperature),
        bp: String(v.bp),
        resp_rate: String(v.resp_rate),
        spo2: String(v.spo2),
        lactate: String(v.lactate),
        wbc: String(v.wbc),
      });
      setTimeout(() => {
        setIsSyncing(false);
        handleAutoPredict(v);
      }, 400);
    }
  }, [simQuery.data, simEnabled]);

  const handleAutoPredict = useCallback((v: { heart_rate: number; temperature: number; bp: number; resp_rate: number; spo2: number; lactate: number; wbc: number }) => {
    predictMutation.mutate(
      {
        heart_rate: v.heart_rate,
        temperature: v.temperature,
        bp: v.bp,
        resp_rate: v.resp_rate,
        spo2: v.spo2,
        lactate: v.lactate,
        wbc: v.wbc,
      },
      {
        onSuccess: (data) => {
          setLastResult(data as PredictionResult);
          if (data.risk_level === "High") setShowAlert(true);
          const now = new Date();
          const label = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;
          setTrendData((prev) => [
            ...prev.slice(-19),
            { time: label, hr: v.heart_rate, temp: v.temperature, spo2: v.spo2 },
          ]);
          queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        },
      }
    );
  }, [predictMutation, queryClient]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.heart_rate || !form.temperature || !form.bp || !form.resp_rate || !form.spo2) return;

    predictMutation.mutate(
      {
        heart_rate: parseFloat(form.heart_rate),
        temperature: parseFloat(form.temperature),
        bp: parseFloat(form.bp),
        resp_rate: parseFloat(form.resp_rate),
        spo2: parseFloat(form.spo2),
        lactate: form.lactate ? parseFloat(form.lactate) : undefined,
        wbc: form.wbc ? parseFloat(form.wbc) : undefined,
      },
      {
        onSuccess: (data) => {
          setLastResult(data as PredictionResult);
          if (data.risk_level === "High") setShowAlert(true);
          const now = new Date();
          const label = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}`;
          setTrendData((prev) => [
            ...prev.slice(-19),
            {
              time: label,
              hr: parseFloat(form.heart_rate),
              temp: parseFloat(form.temperature),
              spo2: parseFloat(form.spo2),
            },
          ]);
          queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetStatsQueryKey() });
        },
      }
    );
  }

  const stats = statsQuery.data;

  return (
    <div className="space-y-4">
      {/* Emergency Alert */}
      {showAlert && lastResult?.risk_level === "High" && (
        <div className="relative border border-red-500/60 bg-red-500/10 rounded-lg p-4 high-risk-pulse">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-red-400 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-red-400">EMERGENCY ALERT — HIGH SEPSIS RISK DETECTED</p>
              <p className="text-sm text-red-300/80 mt-1">{lastResult.explanation}</p>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {lastResult.factors.map((f, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-500/30">{f}</span>
                ))}
              </div>
            </div>
            <button onClick={() => setShowAlert(false)} className="text-muted-foreground hover:text-foreground shrink-0">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Stats Overview */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Total", value: stats.total_predictions, color: "text-primary" },
            { label: "High Risk", value: stats.high_risk_count, color: "text-red-400" },
            { label: "Medium Risk", value: stats.medium_risk_count, color: "text-amber-400" },
            { label: "Low Risk", value: stats.low_risk_count, color: "text-emerald-400" },
            { label: "Avg Score", value: `${stats.avg_risk_score}%`, color: "text-foreground" },
            { label: "Last Check", value: stats.last_prediction_time ? new Date(stats.last_prediction_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—", color: "text-muted-foreground" },
          ].map((s) => (
            <div key={s.label} className="bg-card border border-border rounded-lg p-3">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className={`text-xl font-bold tabular-nums ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-4">
        {/* Left: Vitals Form */}
        <div className="lg:col-span-1 space-y-4">
          {/* Smartwatch Panel */}
          <div className="bg-card border border-border rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Watch className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold">SepsisWatch Pro</span>
                <span className={`inline-block w-2 h-2 rounded-full ${simEnabled ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground"}`} />
              </div>
              <Switch
                checked={simEnabled}
                onCheckedChange={setSimEnabled}
                id="sim-toggle"
              />
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Device ID: SW-PRO-4721</span>
              {simEnabled && simQuery.data && (
                <div className="flex items-center gap-2">
                  <span>Bat: {simQuery.data.battery}%</span>
                  <span>Signal: {simQuery.data.signal}</span>
                </div>
              )}
            </div>
            {simEnabled && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-primary">
                <RefreshCw className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`} />
                <span>{isSyncing ? "Syncing vitals..." : "Auto-monitoring active — updates every 2s"}</span>
              </div>
            )}
            {!simEnabled && (
              <p className="mt-1 text-xs text-muted-foreground">Enable to auto-populate vitals from smartwatch simulation</p>
            )}
          </div>

          {/* Vitals Form */}
          <form onSubmit={handleSubmit} className="bg-card border border-border rounded-lg p-4 space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Patient Vitals Input</h2>

            <div className="space-y-2.5">
              {FIELD_CONFIGS.map(({ key, label, unit, normal, icon: Icon }) => (
                <div key={key}>
                  <Label htmlFor={key} className="flex items-center justify-between text-xs mb-1">
                    <span className="flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                      {label}
                    </span>
                    <span className="text-muted-foreground">Normal: {normal} {unit}</span>
                  </Label>
                  <input
                    id={key}
                    type="number"
                    step="any"
                    placeholder={`e.g. ${key === "heart_rate" ? "75" : key === "temperature" ? "36.5" : key === "bp" ? "120" : key === "resp_rate" ? "16" : "98"}`}
                    value={form[key as keyof VitalsFormData]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                    required
                    className="w-full px-3 py-2 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent placeholder:text-muted-foreground/50"
                  />
                </div>
              ))}

              <details className="group">
                <summary className="text-xs text-muted-foreground cursor-pointer select-none flex items-center gap-1 py-1">
                  <ChevronRight className="h-3 w-3 transition-transform group-open:rotate-90" />
                  Optional markers (Lactate, WBC)
                </summary>
                <div className="mt-2 space-y-2.5">
                  {OPTIONAL_CONFIGS.map(({ key, label, unit, normal, icon: Icon }) => (
                    <div key={key}>
                      <Label htmlFor={key} className="flex items-center justify-between text-xs mb-1">
                        <span className="flex items-center gap-1.5">
                          <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                          {label}
                        </span>
                        <span className="text-muted-foreground">Normal: {normal} {unit}</span>
                      </Label>
                      <input
                        id={key}
                        type="number"
                        step="any"
                        placeholder={`e.g. ${key === "lactate" ? "1.2" : "7.5"}`}
                        value={form[key as keyof VitalsFormData]}
                        onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                        className="w-full px-3 py-2 text-sm bg-background border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent placeholder:text-muted-foreground/50"
                      />
                    </div>
                  ))}
                </div>
              </details>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={predictMutation.isPending || simEnabled}
            >
              {predictMutation.isPending ? (
                <span className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Analyzing vitals...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Activity className="h-4 w-4" />
                  Run Sepsis Analysis
                </span>
              )}
            </Button>

            {predictMutation.isError && (
              <p className="text-xs text-destructive text-center">Analysis failed. Check your inputs and try again.</p>
            )}
          </form>
        </div>

        {/* Middle: Risk Score + Explanation */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-card border border-border rounded-lg p-4 flex flex-col items-center gap-4">
            <h2 className="self-start text-sm font-semibold">Sepsis Risk Assessment</h2>

            {lastResult ? (
              <>
                <div className={`relative p-2 rounded-full ${lastResult.risk_level === "High" ? "high-risk-pulse" : ""}`}>
                  <RiskGauge score={lastResult.risk_score} level={lastResult.risk_level} />
                </div>

                <Badge
                  className={`text-sm px-4 py-1 border ${RISK_COLORS[lastResult.risk_level].bg} ${RISK_COLORS[lastResult.risk_level].text} ${RISK_COLORS[lastResult.risk_level].border}`}
                >
                  {lastResult.risk_level === "High" && <AlertTriangle className="h-3.5 w-3.5 mr-1.5" />}
                  {lastResult.risk_level === "Low" && <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />}
                  {lastResult.risk_level} Risk
                </Badge>

                <div className="w-full space-y-2">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Explanation</p>
                  <p className="text-sm text-foreground leading-relaxed">{lastResult.explanation}</p>
                </div>

                {lastResult.factors.length > 0 && (
                  <div className="w-full space-y-2">
                    <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Risk Factors</p>
                    <div className="flex flex-wrap gap-1.5">
                      {lastResult.factors.map((f, i) => (
                        <span
                          key={i}
                          className={`text-xs px-2 py-0.5 rounded-full border ${RISK_COLORS[lastResult.risk_level].bg} ${RISK_COLORS[lastResult.risk_level].text} ${RISK_COLORS[lastResult.risk_level].border}`}
                        >
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="w-full grid grid-cols-2 gap-2 pt-2 border-t border-border">
                  <div>
                    <p className="text-xs text-muted-foreground">Shock Index</p>
                    <p className="text-sm font-semibold tabular-nums">{lastResult.shock_index}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Assessed At</p>
                    <p className="text-sm font-semibold tabular-nums">{new Date(lastResult.timestamp).toLocaleTimeString()}</p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                <Activity className="h-12 w-12 text-muted-foreground/30" />
                <p className="text-sm text-muted-foreground">No assessment yet</p>
                <p className="text-xs text-muted-foreground/60">Enter patient vitals and run analysis, or enable smartwatch simulation</p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Trend Charts */}
        <div className="lg:col-span-1 space-y-3">
          <div className="bg-card border border-border rounded-lg p-4">
            <h2 className="text-sm font-semibold mb-3">Real-Time Trend Charts</h2>

            {trendData.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <TrendingUp className="h-8 w-8 text-muted-foreground/30" />
                <p className="text-xs text-muted-foreground">Charts appear after first assessment</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* HR Chart */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1"><Heart className="h-3 w-3" /> Heart Rate (bpm)</p>
                    <span className="text-xs tabular-nums text-foreground">{trendData[trendData.length - 1]?.hr ?? "—"}</span>
                  </div>
                  <ResponsiveContainer width="100%" height={80}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 30% 18%)" vertical={false} />
                      <XAxis dataKey="time" tick={false} axisLine={false} tickLine={false} />
                      <YAxis domain={["auto", "auto"]} tick={{ fontSize: 9, fill: "hsl(215 20% 55%)" }} width={28} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: "hsl(222 42% 11%)", border: "1px solid hsl(222 30% 20%)", borderRadius: "6px", fontSize: "11px" }} labelStyle={{ color: "hsl(210 40% 93%)" }} />
                      <Line type="monotone" dataKey="hr" stroke="#0ea5e9" strokeWidth={2} dot={false} isAnimationActive />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* Temp Chart */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1"><Thermometer className="h-3 w-3" /> Temperature (°C)</p>
                    <span className="text-xs tabular-nums text-foreground">{trendData[trendData.length - 1]?.temp ?? "—"}</span>
                  </div>
                  <ResponsiveContainer width="100%" height={80}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 30% 18%)" vertical={false} />
                      <XAxis dataKey="time" tick={false} axisLine={false} tickLine={false} />
                      <YAxis domain={["auto", "auto"]} tick={{ fontSize: 9, fill: "hsl(215 20% 55%)" }} width={28} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: "hsl(222 42% 11%)", border: "1px solid hsl(222 30% 20%)", borderRadius: "6px", fontSize: "11px" }} labelStyle={{ color: "hsl(210 40% 93%)" }} />
                      <Line type="monotone" dataKey="temp" stroke="#f59e0b" strokeWidth={2} dot={false} isAnimationActive />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                {/* SpO2 Chart */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1"><Droplets className="h-3 w-3" /> SpO2 (%)</p>
                    <span className="text-xs tabular-nums text-foreground">{trendData[trendData.length - 1]?.spo2 ?? "—"}</span>
                  </div>
                  <ResponsiveContainer width="100%" height={80}>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 30% 18%)" vertical={false} />
                      <XAxis dataKey="time" tick={false} axisLine={false} tickLine={false} />
                      <YAxis domain={[85, 100]} tick={{ fontSize: 9, fill: "hsl(215 20% 55%)" }} width={28} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ background: "hsl(222 42% 11%)", border: "1px solid hsl(222 30% 20%)", borderRadius: "6px", fontSize: "11px" }} labelStyle={{ color: "hsl(210 40% 93%)" }} />
                      <Line type="monotone" dataKey="spo2" stroke="#10b981" strokeWidth={2} dot={false} isAnimationActive />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
