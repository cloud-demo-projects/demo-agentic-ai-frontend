import { useEffect, useState } from "react";
import { dayStart, fetchTrendMeals, summarize } from "./trendData";
import "./Trends.css";

const format = date => date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const score = value => value == null ? "—" : value.toFixed(2);
const y = value => 100 - (value - 1) * 50;

function DailyChart({ days }) {
  const [picked, setPicked] = useState(null);
  const index = picked ?? days.map(day => day.scored > 0).lastIndexOf(true);
  const selected = days[index];
  const x = i => i * 100 / (days.length - 1);
  const ticks = Array.from({length: 4}, (_, i) => Math.round(i * (days.length - 1) / 3));

  return <section className="panel timeline">
    <div className="chart-head">
      <h2><i className="bi bi-graph-up" /> Daily impact</h2>
      <label>Inspect day
        <select className="form-select" value={index} onChange={event => setPicked(Number(event.target.value))}>
          {days.map((day, i) => <option key={i} value={i}>{format(day.date)}</option>)}
        </select>
      </label>
    </div>
    <p>Daily average of scored meals. Gaps indicate days without estimates.</p>
    <div className="daily-plot" aria-hidden="true">
      {[3, 2, 1].map(value => <span className="gridline" key={value} style={{top:y(value) + "%"}}><b>{value}</b></span>)}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {days.map((day, i) => day.scored && days[i-1]?.scored ?
          <line key={i} x1={x(i-1)} y1={y(days[i-1].average)} x2={x(i)} y2={y(day.average)}
            stroke="currentColor" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /> : null)}
      </svg>
      <span className="day-guide" style={{left:x(index) + "%"}} />
      {days.map((day, i) => day.scored > 0 && <span key={i}
        className={"daily-dot" + (i === index ? " chosen" : "") + (days.length > 30 ? " dense" : "")}
        style={{left:x(i) + "%", top:y(day.average) + "%"}} />)}
      {ticks.map(i => <small key={i} style={{left:x(i) + "%"}}>{format(days[i].date)}</small>)}
      <div className="plot-target" onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        setPicked(Math.max(0, Math.min(days.length - 1, Math.round((event.clientX - rect.left) / rect.width * (days.length - 1)))));
      }} />
    </div>
    <div className="day-detail" aria-live="polite">
      <strong>{format(selected.date)}</strong>
      <span>{selected.scored} of {selected.total} meals scored</span>
      <strong>{selected.scored ? score(selected.average) + " / 3" : "No estimate"}</strong>
    </div>
  </section>;
}

function Summary({ data, range }) {
  const delta = data.priorAverage == null ? null : data.average - data.priorAverage;
  return <>
    <dl className="trend-summary">
      <div><dt>Meals logged</dt><dd>{data.total}</dd><small>{data.scored} with estimates</small></div>
      <div><dt>Average impact</dt><dd>{score(data.average)} <small>/ 3</small></dd><small>Across scored meals</small></div>
      <div><dt>Change in average</dt><dd>{delta == null ? "—" : (delta > 0 ? "+" : "") + score(delta)}</dd>
        <small>{delta == null ? "No previous estimates" : "vs. prior " + range + " days · " + data.priorCount + " scored"}</small></div>
    </dl>
    <DailyChart days={data.days} />
    <div className="panels">
      <section className="panel">
        <h2><i className="bi bi-bar-chart" /> By meal type</h2>
        <p>Average estimated impact</p>
        {data.categories.map(item => <div className="trend-row" key={item.name}>
          <div><strong>{item.name}</strong> <small>({item.count})</small></div>
          <strong>{score(item.average)} / 3</strong>
          <div className="rail"><span style={{width: item.average / 3 * 100 + "%"}} /></div>
        </div>)}
      </section>
      <section className="panel">
        <h2><i className="bi bi-pie-chart" /> Impact mix</h2>
        <p>Share of scored meals</p>
        {Object.entries(data.levels).map(([level, count]) => <div className="trend-row" key={level}>
          <div><strong>{level}</strong> <small>({count})</small></div>
          <strong>{Math.round(count / data.scored * 100)}%</strong>
          <div className={"rail " + level}><span style={{width: count / data.scored * 100 + "%"}} /></div>
        </div>)}
      </section>
    </div>
  </>;
}

function Period({ userId, range, today, onLog }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const date = new Date(today);
    fetchTrendMeals(userId, dayStart(date, 1 - range * 2), controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setData(summarize(rows, date, range));
      })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [userId, range, today, attempt]);

  if (error) return <div role="alert" className="alert alert-warning">Could not load trends.
    <button className="plain" onClick={() => {setError(false); setAttempt(attempt + 1);}}>Retry</button>
  </div>;
  if (!data) return <p role="status">Loading meal trends…</p>;
  if (!data.scored) return <section className="panel blank">
    <i className="bi bi-graph-up" />
    <h3>{data.total ? "No scored meals in this period" : "No meals in this period"}</h3>
    <p>{data.total ? data.total + " logged without an estimate. " : ""}Log a meal to start tracking estimates over time.{range < 90 && " You can also try a longer date range."}</p>
    <button className="action mx-auto" onClick={onLog}>Log a meal</button>
  </section>;
  return <Summary data={data} range={range} />;
}

export default function Trends({ user, onLog }) {
  const [range, setRange] = useState(7);
  const today = dayStart(new Date());
  return <div className="trends">
    <div className="page-title">
      <h1>Meal trends</h1>
      <div className="range-picker" role="group" aria-label="Time range">
        {[7,30,90].map(days => <button key={days} aria-pressed={range === days}
          onClick={() => setRange(days)}>{days} days</button>)}
      </div>
    </div>
    {!user ? <p className="panel">Select a profile above to see meal trends.</p> : <>
      <p>{format(dayStart(today, 1 - range))} – {format(today)} · Local dates, including today</p>
      <p>AI estimates use a scale of 1 (low), 2 (medium) and 3 (high). No glucose readings are used.</p>
      <Period key={user.id + "-" + range + "-" + today.getTime()} userId={user.id} range={range}
        today={today.getTime()} onLog={onLog} />
    </>}
  </div>;
}
