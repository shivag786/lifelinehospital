import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { admin } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useChat } from '../chat.jsx';
import { PageHead, Spinner, Empty, Avatar, SearchInput, confirm, timeAgo, fmtDate, Forbidden } from '../components/ui.jsx';

const THREAD_POLL_MS = 2500;
const LIST_POLL_MS = 8000;
const QUICK_REPLIES = [
  'Namaste! Thank you for contacting Lifeline Hospital. How may I help you?',
  'Could you please share your preferred date and time?',
  'Your appointment is confirmed. Please bring your previous reports and ID.',
  'Our team will call you on your mobile number shortly.',
  'For emergencies please call +91 7860026571 (24x7).'
];

const clock = (d) => new Date(String(d).replace(' ', 'T')).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const dayLabel = (d) => {
  const t = new Date(String(d).replace(' ', 'T'));
  const today = new Date();
  const y = new Date(); y.setDate(today.getDate() - 1);
  if (t.toDateString() === today.toDateString()) return 'Today';
  if (t.toDateString() === y.toDateString()) return 'Yesterday';
  return t.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
};

function ConversationList({ items, activeId, onPick }) {
  if (!items) return <Spinner />;
  if (!items.length) return <Empty icon="bi-chat-dots" title="No chats here" text="Chats from the website chat window appear here." />;
  return (
    <div className="chat-list">
      {items.map((c) => (
        <button key={c.id} type="button" className={`chat-item ${c.id === activeId ? 'active' : ''} ${c.unread ? 'unread' : ''}`} onClick={() => onPick(c.id)}>
          <span className="position-relative">
            <Avatar name={c.visitor_name || '?'} />
            {c.visitor_online && <span className="online-dot" title="On the website now" />}
          </span>
          <span className="ci-main">
            <span className="ci-top">
              <strong className="text-truncate">{c.visitor_name || 'Visitor'}</strong>
              <small>{c.last_message_at ? timeAgo(c.last_message_at) : ''}</small>
            </span>
            <span className="ci-bottom">
              <span className="text-truncate">{c.last_preview || c.topic || 'New chat'}</span>
              {c.unread > 0 && <span className="count">{c.unread}</span>}
              {c.status === 'closed' && <span className="badge-x st-completed">Closed</span>}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}

function Message({ m, prev }) {
  const newDay = !prev || dayLabel(prev.created_at) !== dayLabel(m.created_at);
  return (
    <>
      {newDay && <div className="cm-day"><span>{dayLabel(m.created_at)}</span></div>}
      {m.sender === 'system'
        ? <div className="cm-system">{m.body}</div>
        : (
          <div className={`cm ${m.sender}`}>
            {m.sender !== 'visitor' && <div className="cm-who">{m.sender === 'agent' ? (m.agent_name || 'Staff') : 'Automatic message'}</div>}
            <div className="cm-text">{m.body}</div>
            <div className="cm-at">{clock(m.created_at)}{m.sender === 'agent' && <i className={`bi ${m.read_at ? 'bi-check2-all text-info' : 'bi-check2'} ms-1`} title={m.read_at ? 'Seen by visitor' : 'Sent'} />}</div>
          </div>
        )}
    </>
  );
}

function Thread({ id, onChanged, onBack }) {
  const { can } = useAuth();
  const chat = useChat();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const last = useRef(0);
  const bodyRef = useRef(null);
  const atBottom = useRef(true);
  const canReply = can('chat.edit');

  const load = useCallback(async (reset) => {
    try {
      const r = await admin.get(`/chat/conversations/${id}?after=${reset ? 0 : last.current}`);
      setConv(r.conversation);
      if (r.messages.length) {
        last.current = r.messages[r.messages.length - 1].id;
        setMessages((m) => {
          const merged = reset ? r.messages : [...m, ...r.messages.filter((x) => !m.some((y) => y.id === x.id))];
          return merged;
        });
        if (r.messages.some((m) => m.sender === 'visitor')) onChanged();
      }
    } catch (e) {
      if (e.status === 404) { toast.error('This chat was deleted'); onBack(true); }
    }
  }, [id, onChanged, onBack]);

  useEffect(() => {
    last.current = 0; setMessages([]); setConv(null); atBottom.current = true;
    chat.setViewing(Number(id));
    load(true);
    const t = setInterval(() => !document.hidden && load(false), THREAD_POLL_MS);
    return () => { clearInterval(t); chat.setViewing(null); };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reload quickly when the global poller saw a new message.
  useEffect(() => { if (conv) load(false); }, [chat.tick]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-read the whole thread every 20 s to update "seen" ticks.
  useEffect(() => {
    const t = setInterval(() => !document.hidden && load(true), 20000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    const el = bodyRef.current;
    if (el && atBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function send(body) {
    const msg = (body ?? text).trim();
    if (!msg) return;
    setBusy(true);
    try {
      await admin.post(`/chat/conversations/${id}/messages`, { body: msg });
      if (body === undefined) setText('');
      atBottom.current = true;
      await load(false);
      onChanged();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }

  async function setStatus(status) {
    try { setConv(await admin.patch(`/chat/conversations/${id}`, { status })); await load(false); onChanged(); } catch (e) { toast.error(e.message); }
  }

  async function saveAppointment() {
    const visitorText = messages.filter((m) => m.sender === 'visitor').map((m) => m.body).join('\n').slice(0, 1500);
    try {
      const a = await admin.post('/appointments', {
        patient_name: conv.visitor_name, phone: conv.visitor_phone, department: conv.topic || '', source: 'chatbot', status: 'new',
        message: visitorText ? `From live chat:\n${visitorText}` : 'From live chat'
      });
      setConv(await admin.patch(`/chat/conversations/${id}`, { appointment_id: a.id }));
      toast.success('Saved to Appointments');
    } catch (e) { toast.error(e.message); }
  }

  async function remove() {
    if (!(await confirm({ title: 'Delete this chat?', message: `The whole conversation with ${conv.visitor_name} will be removed permanently.`, danger: true, confirmLabel: 'Delete' }))) return;
    try { await admin.del(`/chat/conversations/${id}`); toast.success('Chat deleted'); onBack(true); } catch (e) { toast.error(e.message); }
  }

  if (!conv) return <div className="chat-thread"><Spinner /></div>;
  const closed = conv.status === 'closed';
  return (
    <div className="chat-thread">
      <div className="ct-head">
        <button type="button" className="btn btn-ghost btn-icon d-lg-none" onClick={() => onBack()} aria-label="Back to chats"><i className="bi bi-arrow-left" /></button>
        <Avatar name={conv.visitor_name || '?'} />
        <div className="min-w-0 flex-grow-1">
          <div className="fw-semibold text-truncate">{conv.visitor_name}</div>
          <div className="small text-muted text-truncate">
            <a href={`tel:${conv.visitor_phone}`}>{conv.visitor_phone}</a>
            {' · '}{conv.visitor_online ? <span className="text-success fw-semibold">On the website now</span> : <>Last seen {timeAgo(conv.visitor_seen_at)}</>}
            {conv.topic && <> · {conv.topic}</>}
          </div>
        </div>
        <div className="d-flex flex-wrap gap-1 justify-content-end ct-actions">
          <a className="btn btn-soft btn-sm" href={`tel:${conv.visitor_phone}`}><i className="bi bi-telephone" /><span className="d-none d-xl-inline">Call</span></a>
          {conv.appointment_id
            ? can('appointments.view') && <Link className="btn btn-light btn-sm border" to={`/appointments?q=${encodeURIComponent(conv.visitor_phone)}`}><i className="bi bi-calendar2-check" /><span className="d-none d-xl-inline">Appointment</span></Link>
            : can('appointments.create') && <button type="button" className="btn btn-light btn-sm border" onClick={saveAppointment}><i className="bi bi-calendar2-plus" /><span className="d-none d-xl-inline">Save as appointment</span></button>}
          {canReply && (closed
            ? <button type="button" className="btn btn-light btn-sm border" onClick={() => setStatus('open')}><i className="bi bi-arrow-counterclockwise" /><span className="d-none d-xl-inline">Reopen</span></button>
            : <button type="button" className="btn btn-light btn-sm border" onClick={() => setStatus('closed')}><i className="bi bi-check2-circle" /><span className="d-none d-xl-inline">End chat</span></button>)}
          {can('chat.delete') && <button type="button" className="btn btn-ghost btn-icon danger" onClick={remove} aria-label="Delete chat"><i className="bi bi-trash" /></button>}
        </div>
      </div>
      <div className="ct-body" ref={bodyRef} onScroll={(e) => { const el = e.currentTarget; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
        <div className="cm-system">Chat started {fmtDate(conv.created_at, true)}{conv.page_url ? ` on ${conv.page_url}` : ''}</div>
        {messages.map((m, i) => <Message key={m.id} m={m} prev={messages[i - 1]} />)}
      </div>
      {canReply ? (
        <div className="ct-reply">
          <div className="quick">
            {QUICK_REPLIES.map((q) => <button key={q} type="button" className="btn btn-light btn-sm border" disabled={busy} onClick={() => send(q)} title={q}>{q.length > 38 ? `${q.slice(0, 36)}…` : q}</button>)}
          </div>
          <form className="d-flex gap-2 align-items-end" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea className="form-control" rows={2} maxLength={1000} value={text} placeholder={closed ? 'This chat is closed. Sending a message reopens it.' : 'Type a reply… (Enter to send, Shift+Enter for a new line)'}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} autoFocus />
            <button type="submit" className="btn btn-primary" disabled={busy || !text.trim()}><i className="bi bi-send-fill" />Send</button>
          </form>
        </div>
      ) : <div className="ct-reply small text-muted">You can read chats but not reply (missing the "Edit Live Chat" permission).</div>}
    </div>
  );
}

export default function Chat() {
  const { can } = useAuth();
  const chat = useChat();
  const [params, setParams] = useSearchParams();
  const [items, setItems] = useState(null);
  const [counts, setCounts] = useState({});
  const [status, setStatus] = useState('open');
  const [q, setQ] = useState('');
  const activeId = Number(params.get('c')) || null;

  const loadList = useCallback(async () => {
    try {
      const p = new URLSearchParams();
      if (status !== 'all') p.set('status', status);
      if (q) p.set('q', q);
      const r = await admin.get(`/chat/conversations?${p}`);
      setItems(r.data); setCounts(r.counts);
    } catch (e) { toast.error(e.message); }
  }, [status, q]);

  useEffect(() => { loadList(); }, [loadList, chat?.tick]);
  useEffect(() => {
    const t = setInterval(() => !document.hidden && loadList(), LIST_POLL_MS);
    return () => clearInterval(t);
  }, [loadList]);

  const pick = (id) => setParams(id ? { c: String(id) } : {});
  const back = useCallback((reload) => { setParams({}); if (reload) loadList(); }, [setParams, loadList]);

  if (!can('chat.view')) return <Forbidden />;
  return (
    <>
      <PageHead title="Live chat" subtitle={chat?.me?.is_available
        ? 'You are Available: website visitors see reception as online.'
        : 'You are Away: visitors are asked to leave a message. Switch to Available in the top bar.'} />
      <div className={`chat-shell card-x ${activeId ? 'has-active' : ''}`}>
        <div className="chat-side">
          <div className="p-3 pb-2 d-flex flex-column gap-2">
            <div className="btn-group btn-group-sm w-100" role="group" aria-label="Filter chats">
              {[['open', `Open${counts.open ? ` (${counts.open})` : ''}`], ['closed', 'Closed'], ['all', 'All']].map(([k, label]) => (
                <button key={k} type="button" className={`btn ${status === k ? 'btn-primary' : 'btn-light border'}`} onClick={() => setStatus(k)}>{label}</button>
              ))}
            </div>
            <SearchInput value={q} onChange={setQ} placeholder="Search name, phone, message…" />
          </div>
          <ConversationList items={items} activeId={activeId} onPick={pick} />
        </div>
        {activeId
          ? <Thread key={activeId} id={activeId} onChanged={loadList} onBack={back} />
          : <div className="chat-thread empty d-none d-lg-flex"><Empty icon="bi-chat-heart" title="Select a chat" text="New messages ring and appear on the left." /></div>}
      </div>
    </>
  );
}
