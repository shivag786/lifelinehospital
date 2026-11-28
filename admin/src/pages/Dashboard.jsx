import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { admin } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Card, Spinner, StatusBadge, Empty, timeAgo, fmtDate, Avatar } from '../components/ui.jsx';
import { SITE_ORIGIN } from './PageBuilder.jsx';

const C = { s1: '#2a78d6', s2: '#eb6834', grid: '#eef2f4', tick: '#7a8794' };
// Reserved status colours: always shown with an icon and label, never alone.
const STATUS = {
  new: { color: '#fab219', label: 'New', icon: 'bi-hourglass-split' },
  confirmed: { color: '#2a78d6', label: 'Confirmed', icon: 'bi-calendar-check' },
  completed: { color: '#0ca30c', label: 'Completed', icon: 'bi-check-circle' },
  cancelled: { color: '#d03b3b', label: 'Cancelled', icon: 'bi-x-circle' }
};
const shortDate = (d) => new Date(`${d}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const num = (n) => Number(n || 0).toLocaleString('en-IN');

function Trend({ value, suffix = 'vs previous period' }) {
  const cls = value > 0 ? 'up' : value < 0 ? 'down' : 'flat';
  return <span className="d-inline-flex align-items-center gap-1"><span className={`trend ${cls}`}><i className={`bi bi-arrow-${value > 0 ? 'up' : value < 0 ? 'down' : 'right'}-short`} />{Math.abs(value)}%</span><span>{suffix}</span></span>;
}

function Kpi({ icon, tone, label, value, foot, to }) {
  const body = (
    <div className="card-x kpi">
      <div className="d-flex justify-content-between align-items-start">
        <div className="kpi-label">{label}</div>
        <span className={`kpi-icon ${tone}`}><i className={`bi ${icon}`} /></span>
      </div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-foot">{foot}</div>
    </div>
  );
  return to ? <Link to={to} className="text-reset d-block h-100">{body}</Link> : body;
}

function ChartTip({ active, payload, label, names }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      <div className="tt">{new Date(`${label}T00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
      {payload.map((p) => <div key={p.dataKey} className="row-t"><span className="legend-dot" style={{ background: p.stroke }} />{names[p.dataKey]}<b>{num(p.value)}</b></div>)}
    </div>
  );
}

function TrendChart({ data, series, height = 260 }) {
  const names = Object.fromEntries(series.map((s) => [s.key, s.name]));
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
        <defs>
          {series.map((s) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity={0.18} /><stop offset="100%" stopColor={s.color} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid vertical={false} stroke={C.grid} />
        <XAxis dataKey="date" tickFormatter={shortDate} tick={{ fill: C.tick, fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={24} />
        <YAxis allowDecimals={false} tick={{ fill: C.tick, fontSize: 11 }} axisLine={false} tickLine={false} width={44} />
        <Tooltip content={<ChartTip names={names} />} cursor={{ stroke: '#cbd5db', strokeDasharray: '3 3' }} />
        {series.map((s) => (
          <Area key={s.key} type="monotone" dataKey={s.key} stroke={s.color} strokeWidth={2} fill={`url(#g-${s.key})`}
            dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

function Legend({ series }) {
  return <div className="d-flex gap-3 small text-muted">{series.map((s) => <span key={s.key} className="d-inline-flex align-items-center gap-1"><span className="legend-dot" style={{ background: s.color }} />{s.name}</span>)}</div>;
}

function StatusBreakdown({ rows }) {
  const total = rows.reduce((a, r) => a + r.value, 0);
  const order = Object.keys(STATUS).map((k) => ({ key: k, ...STATUS[k], value: rows.find((r) => r.status === k)?.value || 0 }));
  if (!total) return <Empty icon="bi-pie-chart" title="No requests in this period" />;
  return (
    <>
      <div className="d-flex align-items-baseline gap-2 mb-2"><span className="font-display fs-2 fw-semibold">{num(total)}</span><span className="text-muted small">requests</span></div>
      <div className="statbar mb-3" role="img" aria-label={order.map((o) => `${o.label} ${o.value}`).join(', ')}>
        {order.filter((o) => o.value).map((o) => <div key={o.key} style={{ width: `${(o.value / total) * 100}%`, background: o.color }} title={`${o.label}: ${o.value}`} />)}
      </div>
      {order.map((o) => (
        <div key={o.key} className="d-flex align-items-center gap-2 py-2 border-top small">
          <i className={`bi ${o.icon}`} style={{ color: o.color }} /><span>{o.label}</span>
          <span className="ms-auto fw-semibold">{num(o.value)}</span><span className="text-muted" style={{ width: 42, textAlign: 'right' }}>{Math.round((o.value / total) * 100)}%</span>
        </div>
      ))}
    </>
  );
}

function HBars({ rows, empty }) {
  const max = Math.max(1, ...rows.map((r) => Number(r.value)));
  if (!rows.length) return <Empty icon="bi-bar-chart" title={empty} />;
  return rows.map((r) => (
    <div key={r.name} className="hbar" title={`${r.name}: ${r.value}`}>
      <span className="lbl">{r.name}</span>
      <span className="track"><span className="fill d-block" style={{ width: `${(Number(r.value) / max) * 100}%` }} /></span>
      <span className="v">{num(r.value)}</span>
    </div>
  ));
}

const ACT_ICON = { create: ['bi-plus-lg', 'tone-teal'], update: ['bi-pencil', 'tone-blue'], delete: ['bi-trash', 'tone-rose'], reorder: ['bi-arrow-down-up', 'tone-violet'], login: ['bi-box-arrow-in-right', 'tone-slate'], export: ['bi-download', 'tone-amber'] };

export default function Dashboard() {
  const { user, can } = useAuth();
  const [days, setDays] = useState(30);
  const [d, setD] = useState(null);
  useEffect(() => { admin.get(`/dashboard?days=${days}`).then(setD).catch((e) => toast.error(e.message)); }, [days]);
  if (!d) return <Spinner />;
  const a = d.appointments;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const apptSeries = [{ key: 'total', name: 'Requests', color: C.s1 }, { key: 'completed', name: 'Completed', color: C.s2 }];

  return (
    <>
      <div className="row g-3 mb-3">
        <div className="col-xl-5">
          <div className="card-x hero-card p-4 h-100">
            <div className="position-relative" style={{ zIndex: 1 }}>
              <div className="small opacity-75 mb-1">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
              <h1 className="h3 mb-2">{greet}, {user.name.split(' ')[0]} 👋</h1>
              <p className="mb-4 opacity-75">
                {a ? <>You have <strong className="text-white">{a.pending} new appointment request{a.pending === 1 ? '' : 's'}</strong> waiting{d.content.pending_comments ? <> and <strong className="text-white">{d.content.pending_comments} comment(s)</strong> to review</> : ''}.</>
                  : <>Your website has <strong className="text-white">{d.content.pages} pages</strong> with <strong className="text-white">{d.content.sections} visible sections</strong>.</>}
              </p>
              <div className="d-flex flex-wrap gap-2">
                {a && <Link to="/appointments?status=new" className="btn btn-light btn-sm"><i className="bi bi-calendar2-check" />Review requests</Link>}
                {can('pages.edit') && <Link to="/pages" className="btn btn-outline-light btn-sm"><i className="bi bi-grid-1x2" />Arrange pages</Link>}
                {can('blog.create') && <Link to="/blog/new" className="btn btn-outline-light btn-sm"><i className="bi bi-pencil-square" />Write article</Link>}
                <a href={SITE_ORIGIN || '/'} target="_blank" rel="noreferrer" className="btn btn-outline-light btn-sm"><i className="bi bi-globe2" />View website</a>
              </div>
            </div>
          </div>
        </div>
        <div className="col-xl-7"><div className="row g-3 h-100">
          {a && <div className="col-sm-6"><Kpi to="/appointments" icon="bi-calendar2-heart" tone="tone-teal" label="Appointments today" value={num(a.today)} foot={<>{num(a.pending)} awaiting confirmation</>} /></div>}
          {a && <div className="col-sm-6"><Kpi to="/appointments" icon="bi-graph-up-arrow" tone="tone-blue" label={`Requests · last ${days} days`} value={num(a.period)} foot={<Trend value={a.change} />} /></div>}
          <div className="col-sm-6"><Kpi icon="bi-eye" tone="tone-violet" label="Website visits · 7 days" value={num(d.traffic.last7)} foot={<Trend value={d.traffic.change} suffix="vs previous week" />} /></div>
          <div className="col-sm-6"><Kpi to={can('comments.view') ? '/comments' : undefined} icon="bi-chat-left-dots" tone="tone-amber" label="Comments to review" value={num(d.content.pending_comments)} foot={<>{num(d.content.drafts)} draft article(s)</>} /></div>
        </div></div>
      </div>

      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h6 m-0 text-muted">Performance</h2>
        <div className="seg" role="group" aria-label="Time range">{[7, 30, 90].map((n) => <button key={n} type="button" className={days === n ? 'on' : ''} onClick={() => setDays(n)}>{n} days</button>)}</div>
      </div>

      {a && (
        <div className="row g-3 mb-3">
          <div className="col-xl-8"><Card title="Appointment requests" subtitle={`Website form and chat assistant · ${a.conversion}% completed`} action={<Legend series={apptSeries} />}>
            <TrendChart data={d.appointment_series} series={apptSeries} />
          </Card></div>
          <div className="col-xl-4"><Card title="Request status" subtitle={`Last ${days} days`}><StatusBreakdown rows={d.by_status} /></Card></div>
        </div>
      )}

      <div className="row g-3 mb-3">
        <div className={a ? 'col-xl-7' : 'col-12'}><Card title="Website traffic" subtitle="Page views per day">
          <TrendChart data={d.traffic_series} series={[{ key: 'views', name: 'Page views', color: C.s1 }]} height={230} />
        </Card></div>
        {a && <div className="col-xl-5"><Card title="Demand by department" subtitle={`Appointment requests · last ${days} days`}><HBars rows={d.by_department} empty="No requests yet" /></Card></div>}
      </div>

      <div className="row g-3 mb-3">
        {a && <div className="col-xl-8"><Card title="Latest appointment requests" action={<Link to="/appointments" className="btn btn-soft btn-sm">View all <i className="bi bi-arrow-right" /></Link>} bodyClass="p-0">
          {!d.recent_appointments.length ? <Empty icon="bi-calendar2" title="No appointment requests yet" text="Requests from the website form and chat assistant appear here." /> : (
            <div className="table-responsive"><table className="table table-x">
              <thead><tr><th>Patient</th><th>Department</th><th>Preferred</th><th>Source</th><th>Status</th><th>Received</th></tr></thead>
              <tbody>{d.recent_appointments.map((r) => (
                <tr key={r.id}>
                  <td><div className="d-flex align-items-center gap-2"><Avatar name={r.patient_name} small /><div><div className="fw-semibold">{r.patient_name}</div><div className="small text-muted">{r.phone}</div></div></div></td>
                  <td className="small">{r.department || 'General enquiry'}</td>
                  <td className="small">{r.preferred_date ? fmtDate(r.preferred_date) : 'Any day'}{r.preferred_time ? ` · ${r.preferred_time}` : ''}</td>
                  <td><span className="badge-x tone-slate text-capitalize"><i className={`bi ${r.source === 'chatbot' ? 'bi-robot' : 'bi-globe2'}`} />{r.source}</span></td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="small text-muted">{timeAgo(r.created_at)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Card></div>}
        {d.recent_activity && <div className={a ? 'col-xl-4' : 'col-xl-6'}><Card title="Recent activity" action={<Link to="/activity" className="btn btn-ghost btn-sm">All</Link>}>
          {!d.recent_activity.length ? <Empty icon="bi-clock-history" title="No activity yet" /> : d.recent_activity.map((l) => {
            const [ic, tone] = ACT_ICON[l.action] || ['bi-dot', 'tone-slate'];
            return (
              <div key={l.id} className="activity-item">
                <span className={`ai-icon ${tone}`}><i className={`bi ${ic}`} /></span>
                <div className="small"><div><strong>{l.user_name || 'System'}</strong> {l.description}</div><div className="text-muted">{timeAgo(l.created_at)}</div></div>
              </div>
            );
          })}
        </Card></div>}
      </div>

      <div className="row g-3">
        <div className="col-xl-4"><Card title="Website content" subtitle="What's live right now">
          <div className="row g-2">
            {[['Doctors', d.content.doctors, 'bi-person-badge', '/doctors', 'tone-violet'], ['Services', d.content.services, 'bi-clipboard2-pulse', '/services', 'tone-blue'],
              ['Departments', d.content.departments, 'bi-diagram-3', '/departments', 'tone-teal'], ['Articles', d.content.posts, 'bi-journal-richtext', '/blog', 'tone-rose'],
              ['Pages', d.content.pages, 'bi-grid-1x2', '/pages', 'tone-amber'], ['Media files', d.content.media, 'bi-images', '/media', 'tone-slate']].map(([l, v, ic, to, tone]) => (
              <div key={l} className="col-6"><Link to={to} className="d-flex align-items-center gap-2 p-2 rounded-3 border text-reset bg-white">
                <span className={`thumb ${tone}`} style={{ width: 36, height: 36 }}><i className={`bi ${ic}`} /></span>
                <div><div className="fw-semibold">{num(v)}</div><div className="small text-muted">{l}</div></div>
              </Link></div>
            ))}
          </div>
        </Card></div>
        <div className="col-xl-4"><Card title="Most visited pages" subtitle={`Last ${days} days`}>
          <HBars rows={d.top_pages.map((p) => ({ name: p.path, value: p.views }))} empty="No visits recorded yet" />
        </Card></div>
        <div className="col-xl-4"><Card title="Popular articles" subtitle="By reads">
          {!d.popular_posts.length ? <Empty icon="bi-journal" title="No articles yet" /> : d.popular_posts.map((p) => (
            <div key={p.id} className="d-flex align-items-center gap-2 py-2 border-top">
              <span className="thumb" style={{ width: 40, height: 40 }}>{p.cover_image ? <img src={p.cover_image} alt="" /> : <i className="bi bi-journal" />}</span>
              <div className="flex-grow-1 min-w-0"><div className="small fw-semibold text-truncate">{p.title}</div>
                <div className="small text-muted"><i className="bi bi-eye me-1" />{num(p.views)} <i className="bi bi-heart ms-2 me-1" />{num(p.likes)}</div></div>
            </div>
          ))}
        </Card></div>
      </div>
    </>
  );
}
