const legacyMidpoints = { low: 2, medium: 5.5, high: 9 };

export function estimate(analysis) {
  const score = analysis?.impactScore;
  if (Number.isInteger(score) && score >= 1 && score <= 10) {
    return { score, level: score <= 3 ? "low" : score >= 8 ? "high" : "medium" };
  }
  const level = analysis?.glycemicImpact?.trim().toLowerCase();
  return { level, score: score == null && Object.hasOwn(legacyMidpoints, level) ? legacyMidpoints[level] : null };
}

export const impactPosition = score => (score - 1) * 100 / 9;

export function Impact({ level, score }) {
  const rating = estimate({ glycemicImpact: level, impactScore: score });
  const band = rating.score == null ? "unknown" : rating.level;
  return <span className={"impact " + band}>
    {score != null && rating.score != null && score + "/10 · "}{band === "unknown" ? "Unknown" : band}
  </span>;
}

export function ImpactScale() {
  return <p>AI impact estimates range from 1 to 10. Low 1–3 · Medium 4–7 · High 8–10.
    No glucose readings are used.
  </p>;
}
