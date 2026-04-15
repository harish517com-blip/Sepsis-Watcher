interface VitalsInput {
  heart_rate: number;
  temperature: number;
  bp: number;
  resp_rate: number;
  spo2: number;
  lactate?: number | null;
  wbc?: number | null;
}

interface PredictionResult {
  risk_score: number;
  risk_level: "Low" | "Medium" | "High";
  explanation: string;
  factors: string[];
  shock_index: number;
}

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

export function predictSepsis(vitals: VitalsInput): PredictionResult {
  const { heart_rate, temperature, bp, resp_rate, spo2, lactate, wbc } = vitals;
  const shock_index = heart_rate / (bp || 1);
  const factors: string[] = [];
  let score = 0;

  // Immediate override: critically low blood pressure
  if (bp < 80) {
    const rawScore = clamp(70 + (80 - bp) * 0.5, 70, 100);
    factors.push("Critically low blood pressure (hypotension)");
    factors.push("High shock index indicating circulatory failure");
    if (heart_rate > 100) factors.push("Elevated heart rate with low BP");
    return {
      risk_score: Math.round(rawScore),
      risk_level: "High",
      explanation: `Immediate high risk: Blood pressure of ${bp} mmHg is critically low. Systolic BP < 80 mmHg indicates possible septic shock. ${factors.slice(1).join(". ")}.`,
      factors,
      shock_index: parseFloat(shock_index.toFixed(2)),
    };
  }

  // === Feature Engineering & Scoring ===

  // Heart rate scoring (normal: 60-100 bpm)
  if (heart_rate > 130) {
    score += 25;
    factors.push(`Very high heart rate (${heart_rate} bpm)`);
  } else if (heart_rate > 100) {
    score += 15;
    factors.push(`Elevated heart rate (${heart_rate} bpm)`);
  } else if (heart_rate < 50) {
    score += 10;
    factors.push(`Bradycardia (${heart_rate} bpm)`);
  }

  // Temperature scoring (normal: 36.1–37.2°C)
  if (temperature >= 38.5) {
    score += 20;
    factors.push(`High fever (${temperature}°C)`);
  } else if (temperature >= 38.0) {
    score += 12;
    factors.push(`Elevated temperature (${temperature}°C)`);
  } else if (temperature < 36.0) {
    score += 18;
    factors.push(`Hypothermia — low temperature (${temperature}°C) suggests severe infection`);
  }

  // Blood pressure scoring (normal: 90-140 mmHg systolic)
  if (bp < 90) {
    score += 22;
    factors.push(`Low blood pressure (${bp} mmHg)`);
  } else if (bp >= 160) {
    score += 8;
    factors.push(`Hypertension (${bp} mmHg)`);
  }

  // Respiratory rate scoring (normal: 12-20 breaths/min)
  if (resp_rate > 25) {
    score += 20;
    factors.push(`High respiratory rate (${resp_rate} breaths/min)`);
  } else if (resp_rate > 20) {
    score += 12;
    factors.push(`Mildly elevated respiratory rate (${resp_rate} breaths/min)`);
  } else if (resp_rate < 10) {
    score += 10;
    factors.push(`Low respiratory rate (${resp_rate} breaths/min)`);
  }

  // SpO2 scoring (normal: 95-100%)
  if (spo2 < 90) {
    score += 25;
    factors.push(`Critically low oxygen saturation (${spo2}%)`);
  } else if (spo2 < 95) {
    score += 15;
    factors.push(`Low oxygen saturation (${spo2}%)`);
  }

  // Shock index: HR/BP (high = more severe; >1.0 is concerning)
  if (shock_index > 1.5) {
    score += 15;
    factors.push(`Very high shock index (${shock_index.toFixed(2)}) indicating cardiovascular compromise`);
  } else if (shock_index > 1.0) {
    score += 8;
    factors.push(`Elevated shock index (${shock_index.toFixed(2)})`);
  }

  // Optional lactate (normal <2.0 mmol/L)
  if (lactate != null) {
    if (lactate > 4.0) {
      score += 20;
      factors.push(`Critically elevated lactate (${lactate} mmol/L) — severe tissue hypoperfusion`);
    } else if (lactate > 2.0) {
      score += 12;
      factors.push(`Elevated lactate (${lactate} mmol/L) — possible hypoperfusion`);
    }
  }

  // Optional WBC (normal: 4.5–11.0 ×10³/μL)
  if (wbc != null) {
    if (wbc > 12.0 || wbc < 4.0) {
      score += 10;
      if (wbc > 12.0) {
        factors.push(`Leukocytosis — elevated WBC (${wbc} ×10³/μL)`);
      } else {
        factors.push(`Leukopenia — low WBC (${wbc} ×10³/μL) suggesting severe infection`);
      }
    }
  }

  const finalScore = clamp(Math.round(score), 0, 100);

  let risk_level: "Low" | "Medium" | "High";
  if (finalScore >= 60) {
    risk_level = "High";
  } else if (finalScore >= 30) {
    risk_level = "Medium";
  } else {
    risk_level = "Low";
  }

  let explanation: string;
  if (factors.length === 0) {
    explanation = "All vital signs are within normal ranges. No significant sepsis indicators detected.";
  } else if (risk_level === "High") {
    explanation = `High sepsis risk detected. Key concerns: ${factors.slice(0, 3).join("; ")}.`;
  } else if (risk_level === "Medium") {
    explanation = `Moderate sepsis risk. Warning signs: ${factors.slice(0, 2).join("; ")}.`;
  } else {
    explanation = `Low risk. Minor deviations noted: ${factors.join("; ")}.`;
  }

  return {
    risk_score: finalScore,
    risk_level,
    explanation,
    factors,
    shock_index: parseFloat(shock_index.toFixed(2)),
  };
}

export function generateSimulatedVitals() {
  const scenario = Math.random();
  let heart_rate, temperature, bp, resp_rate, spo2, lactate, wbc;

  if (scenario < 0.15) {
    // High risk scenario
    heart_rate = 110 + Math.round(Math.random() * 30);
    temperature = 38.5 + Math.random() * 1.5;
    bp = 70 + Math.round(Math.random() * 15);
    resp_rate = 22 + Math.round(Math.random() * 8);
    spo2 = 88 + Math.round(Math.random() * 5);
    lactate = 2.5 + Math.random() * 2;
    wbc = 13 + Math.random() * 5;
  } else if (scenario < 0.4) {
    // Medium risk scenario
    heart_rate = 95 + Math.round(Math.random() * 20);
    temperature = 37.8 + Math.random() * 0.8;
    bp = 85 + Math.round(Math.random() * 15);
    resp_rate = 18 + Math.round(Math.random() * 6);
    spo2 = 93 + Math.round(Math.random() * 3);
    lactate = 1.5 + Math.random() * 1.5;
    wbc = 10 + Math.random() * 3;
  } else {
    // Normal/low risk scenario
    heart_rate = 65 + Math.round(Math.random() * 25);
    temperature = 36.2 + Math.random() * 0.8;
    bp = 110 + Math.round(Math.random() * 30);
    resp_rate = 13 + Math.round(Math.random() * 6);
    spo2 = 97 + Math.round(Math.random() * 2);
    lactate = 0.8 + Math.random() * 0.8;
    wbc = 5 + Math.random() * 4;
  }

  const battery = Math.floor(30 + Math.random() * 70);
  const signals = ["Excellent", "Good", "Fair"];
  const signal = signals[Math.floor(Math.random() * signals.length)];

  return {
    heart_rate: parseFloat(heart_rate.toFixed(1)),
    temperature: parseFloat(temperature.toFixed(1)),
    bp: parseFloat(bp.toFixed(0)),
    resp_rate: parseFloat(resp_rate.toFixed(0)),
    spo2: parseFloat(spo2.toFixed(1)),
    lactate: parseFloat(lactate.toFixed(1)),
    wbc: parseFloat(wbc.toFixed(1)),
    device_id: "SW-PRO-4721",
    battery,
    signal,
  };
}
