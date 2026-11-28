/*
 * Live chat notifications for the admin panel.
 *
 * While any admin page is open, ChatProvider checks the server every few seconds. When a website visitor sends a
 * message it rings (if "Sound" is on), shows a pop-up, puts the unread count in the sidebar and the browser tab title,
 * and keeps this staff member marked as online for visitors (if "Available" is on).
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { admin } from './api.js';
import { useAuth } from './auth.jsx';

const POLL_MS = 4000;
const ChatContext = createContext(null);
export const useChat = () => useContext(ChatContext);

// ---------- Sound ----------
// Browsers only allow sound after the user has interacted with the page once, so the audio engine is
// created/unlocked on the first click or key press anywhere in the admin.
let ctx = null;
function audio() {
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
  } catch { ctx = null; }
  return ctx;
}
export const soundReady = () => !!ctx && ctx.state === 'running';

/** A clear three-note "ding-dong" that is easy to hear at a reception desk. */
export function ring() {
  const a = audio();
  if (!a) return;
  const t = a.currentTime;
  [[987.8, 0], [1318.5, 0.16], [1975.5, 0.32]].forEach(([freq, at]) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(0.35, t + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.6);
    o.connect(g); g.connect(a.destination);
    o.start(t + at); o.stop(t + at + 0.65);
  });
}

export function ChatProvider({ children }) {
  const { can } = useAuth();
  const enabled = can('chat.view');
  const [state, setState] = useState({ unread: 0, unreadChats: 0, online: false, me: { is_available: true, sound_on: true }, tick: 0, ready: false });
  const [audioOk, setAudioOk] = useState(false);
  const latest = useRef(0);
  const first = useRef(true);
  const meRef = useRef(state.me);
  const viewing = useRef(null);           // conversation id open in the inbox (no pop-up for it)
  const navigate = useNavigate();
  const navRef = useRef(navigate);
  navRef.current = navigate;

  // Unlock audio on the first interaction.
  useEffect(() => {
    const unlock = () => { audio(); setTimeout(() => setAudioOk(soundReady()), 300); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => { window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock); };
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true, timer = null;
    async function poll() {
      try {
        const r = await admin.get(`/chat/poll?after=${latest.current}`);
        if (!alive) return;
        const isNew = !first.current && r.latest_id > latest.current;
        meRef.current = r.me;
        if (isNew) {
          if (r.me.sound_on) ring();
          const visible = r.fresh.filter((m) => m.conversation_id !== viewing.current || document.hidden);
          const m = visible[0];
          if (m) {
            toast((t) => (
              <button type="button" className="chat-toast" onClick={() => { toast.dismiss(t.id); navRef.current(`/chat?c=${m.conversation_id}`); }}>
                <i className="bi bi-chat-dots-fill" />
                <span><strong>{m.visitor_name || 'Website visitor'}</strong><small>{m.body.slice(0, 90)}</small></span>
              </button>
            ), { duration: 8000, id: `chat-${m.conversation_id}` });
            if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
              const n = new Notification(`New chat message: ${m.visitor_name || 'Website visitor'}`, { body: m.body.slice(0, 140), icon: '/assets/images/favicon.png', tag: `chat-${m.conversation_id}` });
              n.onclick = () => { window.focus(); navRef.current(`/chat?c=${m.conversation_id}`); n.close(); };
            }
          }
        }
        latest.current = Math.max(latest.current, r.latest_id);
        first.current = false;
        setState((s) => ({ unread: r.unread, unreadChats: r.unread_chats, online: r.online, me: r.me, ready: true, tick: isNew ? s.tick + 1 : s.tick }));
      } catch { /* offline or signed out: try again next round */ }
      if (alive) timer = setTimeout(poll, document.hidden ? POLL_MS * 2 : POLL_MS);
    }
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [enabled]);

  // "(3) Lifeline admin" in the browser tab while messages are unread.
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\)\s*/, '');
    document.title = state.unread ? `(${state.unread}) ${base}` : base;
  }, [state.unread]);

  const updateMe = useCallback(async (patch) => {
    setState((s) => ({ ...s, me: { ...s.me, ...patch } }));
    try {
      const me = await admin.put('/chat/me', patch);
      setState((s) => ({ ...s, me }));
      if (patch.sound_on) { audio(); ring(); setTimeout(() => setAudioOk(soundReady()), 300); }
      if (patch.sound_on && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    } catch (e) { toast.error(e.message); }
  }, []);

  const refresh = useCallback(() => setState((s) => ({ ...s, tick: s.tick + 1 })), []);
  const value = useMemo(() => ({ ...state, enabled, audioOk, updateMe, refresh, setViewing: (id) => { viewing.current = id; } }),
    [state, enabled, audioOk, updateMe, refresh]);
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

/** Top bar control: Available / Away, sound on / off, and a shortcut to the inbox. */
export function ChatStatus() {
  const chat = useChat();
  const { pathname } = useLocation();
  if (!chat?.enabled || !chat.ready) return null;
  const { me, unread } = chat;
  return (
    <div className="chat-status">
      <button type="button" className={`cs-avail ${me.is_available ? 'on' : ''}`} onClick={() => chat.updateMe({ is_available: !me.is_available })}
        title={me.is_available ? 'Visitors see reception as online. Click to go away.' : 'Visitors see "leave a message". Click to become available.'}>
        <span className="dot" />{me.is_available ? 'Available' : 'Away'}
      </button>
      <button type="button" className={`cs-sound ${me.sound_on ? 'on' : ''}`} onClick={() => chat.updateMe({ sound_on: !me.sound_on })}
        title={me.sound_on ? 'Sound on: a chime rings for new chat messages. Click to mute.' : 'Sound off. Click to turn the chime on.'} aria-label={me.sound_on ? 'Mute chat sound' : 'Turn chat sound on'}>
        <i className={`bi ${me.sound_on ? 'bi-bell-fill' : 'bi-bell-slash'}`} />
      </button>
      {pathname !== '/chat' && (
        <Link to="/chat" className="cs-inbox" title="Open live chat">
          <i className="bi bi-chat-dots" />{unread > 0 && <span className="count">{unread}</span>}
        </Link>
      )}
      {me.sound_on && !chat.audioOk && <span className="cs-hint">Click anywhere to enable sound</span>}
    </div>
  );
}
