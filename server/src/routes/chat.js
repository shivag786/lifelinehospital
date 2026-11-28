/*
 * Live chat between website visitors and the hospital reception.
 *
 * Visitors are identified by a random token kept in their browser (no login). Both sides poll for new messages
 * every few seconds, which works on any Node host (no WebSocket support needed).
 *
 *   Public  /api/public/chat/...       start a chat, send messages, fetch replies
 *   Admin   /api/admin/chat/...        inbox, replies, availability & sound settings, notification polling
 */
import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { query, one, parseJson } from '../db.js';
import { requirePermission, can } from '../middleware/auth.js';
import { badRequest, notFound, HttpError, logActivity } from '../utils.js';

// An agent counts as online when their admin panel checked in within this many seconds and they are "Available".
const AGENT_ONLINE_SECONDS = 45;
const VISITOR_ONLINE_SECONDS = 20;
const MAX_LEN = 1000;

export const CHAT_DEFAULTS = {
  live_chat: true,
  chat_welcome: 'Namaste! Welcome to Lifeline Superspeciality Hospital & Heart Centre, Jhansi. How can we help you today?',
  chat_connecting: 'Thank you! You are now connected to our reception team. Please type your question, they will reply here shortly.',
  chat_offline: 'Our reception team is busy right now. Your message has been saved and we will reply here or call you back as soon as possible. For emergencies please call our 24x7 emergency number.'
};

const clean = (v, max) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'Reception';

async function chatSettings() {
  const row = await one("SELECT `value` FROM settings WHERE `key` = 'booking'");
  const b = parseJson(row?.value, {}) || {};
  const pick = (k) => (b[k] === undefined || b[k] === '' ? CHAT_DEFAULTS[k] : b[k]);
  return {
    enabled: b.chatbot_enabled !== false && pick('live_chat') !== false,
    save_appointments: b.save_to_db !== false,
    welcome: pick('chat_welcome'), connecting: pick('chat_connecting'), offline: pick('chat_offline')
  };
}

async function agentsOnline() {
  const r = await one(`SELECT COUNT(*) AS n FROM chat_agents
    WHERE is_available = 1 AND last_seen_at > NOW() - INTERVAL ${AGENT_ONLINE_SECONDS} SECOND`);
  return r.n > 0;
}

async function addMessage(conversationId, sender, body, userId = null) {
  const r = await query('INSERT INTO chat_messages (conversation_id, sender, user_id, body) VALUES (?,?,?,?)',
    [conversationId, sender, userId, body]);
  if (sender === 'visitor' || sender === 'agent') {   // automatic texts don't replace the inbox preview
    await query('UPDATE chat_conversations SET last_message_at = NOW(), last_preview = ? WHERE id = ?',
      [body.replace(/\s+/g, ' ').slice(0, 200), conversationId]);
  }
  return r.insertId;
}

/** Messages as the visitor sees them: no staff ids or emails, only the agent's first name. */
async function visitorMessages(conversationId, after = 0) {
  const rows = await query(
    `SELECT m.id, m.sender, m.body, m.created_at, u.name AS agent
       FROM chat_messages m LEFT JOIN users u ON u.id = m.user_id
      WHERE m.conversation_id = ? AND m.id > ? ORDER BY m.id LIMIT 300`, [conversationId, after]);
  return rows.map((m) => ({ id: m.id, sender: m.sender, body: m.body, at: m.created_at, agent: m.sender === 'agent' ? firstName(m.agent) : undefined }));
}

async function createAppointment(conv, appt, settings) {
  const department = clean(appt.department, 160) || conv.topic || null;
  const day = clean(appt.day, 80);
  let id = null;
  if (settings.save_appointments) {
    const r = await query(
      'INSERT INTO appointments (patient_name, phone, department, preferred_time, message, source) VALUES (?,?,?,?,?,?)',
      [conv.visitor_name, conv.visitor_phone, department, day.slice(0, 40) || null,
        `Booked through website live chat${day ? `. Preferred day: ${day}` : ''}`, 'chatbot']);
    id = r.insertId;
    await query('UPDATE chat_conversations SET appointment_id = ? WHERE id = ?', [id, conv.id]);
  }
  await addMessage(conv.id, 'system',
    `Appointment request: ${conv.visitor_name}, ${conv.visitor_phone}${department ? ` · ${department}` : ''}${day ? ` · ${day}` : ''}`);
  return id;
}

// =====================================================================================================
// Public (website visitors)
// =====================================================================================================
export const publicChat = Router();
const startLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many chats started. Please try again in a few minutes or call us.' } });
const sendLimiter = rateLimit({ windowMs: 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false,
  message: { error: 'You are sending messages too quickly. Please wait a moment.' } });
const pollLimiter = rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false });

async function byToken(token) {
  if (!/^[a-f0-9]{48}$/.test(String(token))) throw notFound('Chat not found');
  const conv = await one('SELECT * FROM chat_conversations WHERE token = ?', [token]);
  if (!conv) throw notFound('Chat not found');
  return conv;
}

publicChat.get('/status', async (_req, res) => {
  const s = await chatSettings();
  res.set('Cache-Control', 'no-store');
  res.json({ enabled: s.enabled, online: s.enabled && await agentsOnline(), welcome: s.welcome });
});

/** Start a conversation: { name, phone, message?, topic?, page?, appointment?: { department, day } } */
publicChat.post('/start', startLimiter, async (req, res) => {
  const s = await chatSettings();
  if (!s.enabled) throw new HttpError(403, 'Live chat is not available right now. Please call us.');
  const name = clean(req.body.name, 120), phone = clean(req.body.phone, 30);
  if (name.length < 2) throw badRequest('Please enter your name');
  if (!/^[0-9+\s-]{10,15}$/.test(phone)) throw badRequest('Please enter a valid mobile number');
  const token = crypto.randomBytes(24).toString('hex');
  const r = await query(
    `INSERT INTO chat_conversations (token, visitor_name, visitor_phone, topic, page_url, ip, user_agent, visitor_seen_at, last_message_at)
     VALUES (?,?,?,?,?,?,?, NOW(), NOW())`,
    [token, name, phone, clean(req.body.topic, 160) || null, clean(req.body.page, 255) || null, req.ip, clean(req.get('user-agent'), 255)]);
  const conv = await one('SELECT * FROM chat_conversations WHERE id = ?', [r.insertId]);

  if (req.body.appointment) await createAppointment(conv, req.body.appointment, s);
  const message = clean(req.body.message, MAX_LEN);
  if (message) await addMessage(conv.id, 'visitor', message);
  const online = await agentsOnline();
  await addMessage(conv.id, 'bot', online ? s.connecting : s.offline);
  res.status(201).json({ token, status: 'open', online, messages: await visitorMessages(conv.id) });
});

/** New messages since `after` (also marks staff replies as read and tells the inbox the visitor is still here). */
publicChat.get('/:token', pollLimiter, async (req, res) => {
  const conv = await byToken(req.params.token);
  const after = Math.max(0, Number(req.query.after) || 0);
  await query('UPDATE chat_conversations SET visitor_seen_at = NOW() WHERE id = ?', [conv.id]);
  await query("UPDATE chat_messages SET read_at = NOW() WHERE conversation_id = ? AND sender = 'agent' AND read_at IS NULL", [conv.id]);
  // Is the receptionist handling this chat still at their desk (admin panel open)?
  const here = conv.assigned_to && await one(`SELECT 1 AS t FROM chat_agents WHERE user_id = ? AND last_seen_at > NOW() - INTERVAL ${AGENT_ONLINE_SECONDS} SECOND`, [conv.assigned_to]);
  res.set('Cache-Control', 'no-store');
  res.json({
    status: conv.status, online: await agentsOnline(), agent_here: !!here,
    name: conv.visitor_name, phone: conv.visitor_phone,
    messages: await visitorMessages(conv.id, after)
  });
});

publicChat.post('/:token/messages', sendLimiter, async (req, res) => {
  const conv = await byToken(req.params.token);
  const body = clean(req.body.body, MAX_LEN);
  if (!body) throw badRequest('Message is empty');
  if (conv.status === 'closed') {
    await query("UPDATE chat_conversations SET status = 'open' WHERE id = ?", [conv.id]);
    await addMessage(conv.id, 'system', 'Visitor wrote again after the chat was closed');
  }
  const id = await addMessage(conv.id, 'visitor', body);
  await query('UPDATE chat_conversations SET visitor_seen_at = NOW() WHERE id = ?', [conv.id]);
  res.status(201).json({ id });
});

publicChat.post('/:token/appointment', startLimiter, async (req, res) => {
  const conv = await byToken(req.params.token);
  const s = await chatSettings();
  await createAppointment(conv, req.body || {}, s);
  res.status(201).json({ ok: true });
});

// =====================================================================================================
// Admin (reception inbox)
// =====================================================================================================
export const adminChat = Router();

async function me(userId) {
  await query('INSERT IGNORE INTO chat_agents (user_id) VALUES (?)', [userId]);
  const r = await one('SELECT is_available, sound_on FROM chat_agents WHERE user_id = ?', [userId]);
  return { is_available: !!r.is_available, sound_on: !!r.sound_on };
}

const UNREAD = "(SELECT COUNT(*) FROM chat_messages m WHERE m.conversation_id = c.id AND m.sender = 'visitor' AND m.read_at IS NULL)";

/**
 * Called every few seconds by every open admin panel: keeps the agent "online" and reports new visitor messages
 * so the panel can ring and update badges. `after` = highest visitor message id the panel has already seen.
 */
adminChat.get('/poll', requirePermission('chat.view'), async (req, res) => {
  await query('INSERT INTO chat_agents (user_id, last_seen_at) VALUES (?, NOW()) ON DUPLICATE KEY UPDATE last_seen_at = NOW()', [req.user.id]);
  const after = Math.max(0, Number(req.query.after) || 0);
  const [stats, fresh, settings] = await Promise.all([
    one(`SELECT COALESCE(MAX(m.id), 0) AS latest_id,
                SUM(m.read_at IS NULL AND c.status = 'open') AS unread,
                COUNT(DISTINCT CASE WHEN m.read_at IS NULL AND c.status = 'open' THEN c.id END) AS unread_chats
           FROM chat_messages m JOIN chat_conversations c ON c.id = m.conversation_id WHERE m.sender = 'visitor'`),
    after ? query(`SELECT m.id, m.conversation_id, m.body, c.visitor_name FROM chat_messages m
                     JOIN chat_conversations c ON c.id = m.conversation_id
                    WHERE m.sender = 'visitor' AND m.id > ? ORDER BY m.id DESC LIMIT 5`, [after]) : [],
    me(req.user.id)
  ]);
  res.set('Cache-Control', 'no-store');
  res.json({ latest_id: Number(stats.latest_id) || 0, unread: Number(stats.unread) || 0, unread_chats: Number(stats.unread_chats) || 0,
    fresh, me: settings, online: await agentsOnline() });
});

adminChat.get('/me', requirePermission('chat.view'), async (req, res) => res.json(await me(req.user.id)));

adminChat.put('/me', requirePermission('chat.view'), async (req, res) => {
  await me(req.user.id);
  const data = {};
  if (req.body.is_available !== undefined) data.is_available = req.body.is_available ? 1 : 0;
  if (req.body.sound_on !== undefined) data.sound_on = req.body.sound_on ? 1 : 0;
  if (Object.keys(data).length) await query('UPDATE chat_agents SET ? WHERE user_id = ?', [data, req.user.id]);
  res.json(await me(req.user.id));
});

adminChat.get('/conversations', requirePermission('chat.view'), async (req, res) => {
  const status = ['open', 'closed'].includes(req.query.status) ? req.query.status : null;
  const where = [], params = [];
  if (status) { where.push('c.status = ?'); params.push(status); }
  if (req.query.q) {
    where.push('(c.visitor_name LIKE ? OR c.visitor_phone LIKE ? OR c.last_preview LIKE ?)');
    const like = `%${String(req.query.q).slice(0, 60)}%`;
    params.push(like, like, like);
  }
  const rows = await query(
    `SELECT c.id, c.visitor_name, c.visitor_phone, c.topic, c.status, c.last_message_at, c.last_preview, c.created_at,
            c.appointment_id, c.page_url, u.name AS assigned_name, ${UNREAD} AS unread,
            (c.visitor_seen_at > NOW() - INTERVAL ${VISITOR_ONLINE_SECONDS} SECOND) AS visitor_online
       FROM chat_conversations c LEFT JOIN users u ON u.id = c.assigned_to
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY c.status = 'open' DESC, c.last_message_at DESC LIMIT 200`, params);
  const counts = await one("SELECT SUM(status = 'open') AS open, SUM(status = 'closed') AS closed, COUNT(*) AS total FROM chat_conversations");
  res.json({ data: rows.map((r) => ({ ...r, unread: Number(r.unread), visitor_online: !!r.visitor_online })),
    counts: { open: Number(counts.open) || 0, closed: Number(counts.closed) || 0, total: Number(counts.total) || 0 } });
});

async function conversation(id) {
  const conv = await one(
    `SELECT c.*, u.name AS assigned_name, (c.visitor_seen_at > NOW() - INTERVAL ${VISITOR_ONLINE_SECONDS} SECOND) AS visitor_online
       FROM chat_conversations c LEFT JOIN users u ON u.id = c.assigned_to WHERE c.id = ?`, [id]);
  if (!conv) throw notFound('Chat not found');
  delete conv.token;
  conv.visitor_online = !!conv.visitor_online;
  return conv;
}

adminChat.get('/conversations/:id', requirePermission('chat.view'), async (req, res) => {
  const conv = await conversation(req.params.id);
  const after = Math.max(0, Number(req.query.after) || 0);
  const messages = await query(
    `SELECT m.id, m.sender, m.body, m.created_at, m.read_at, m.user_id, u.name AS agent_name
       FROM chat_messages m LEFT JOIN users u ON u.id = m.user_id
      WHERE m.conversation_id = ? AND m.id > ? ORDER BY m.id LIMIT 500`, [conv.id, after]);
  await query("UPDATE chat_messages SET read_at = NOW() WHERE conversation_id = ? AND sender = 'visitor' AND read_at IS NULL", [conv.id]);
  res.set('Cache-Control', 'no-store');
  res.json({ conversation: conv, messages });
});

adminChat.post('/conversations/:id/messages', requirePermission('chat.edit'), async (req, res) => {
  const conv = await conversation(req.params.id);
  const body = clean(req.body.body, MAX_LEN);
  if (!body) throw badRequest('Message is empty');
  if (!conv.assigned_to) {
    await query('UPDATE chat_conversations SET assigned_to = ? WHERE id = ?', [req.user.id, conv.id]);
    await addMessage(conv.id, 'system', `${firstName(req.user.name)} from reception joined the chat`);
  }
  if (conv.status === 'closed') await query("UPDATE chat_conversations SET status = 'open' WHERE id = ?", [conv.id]);
  const id = await addMessage(conv.id, 'agent', body, req.user.id);
  await query('INSERT INTO chat_agents (user_id, last_seen_at) VALUES (?, NOW()) ON DUPLICATE KEY UPDATE last_seen_at = NOW()', [req.user.id]);
  res.status(201).json({ id });
});

adminChat.patch('/conversations/:id', requirePermission('chat.edit'), async (req, res) => {
  const conv = await conversation(req.params.id);
  const data = {};
  if (['open', 'closed'].includes(req.body.status) && req.body.status !== conv.status) {
    data.status = req.body.status;
    await addMessage(conv.id, 'system', req.body.status === 'closed'
      ? `Chat ended by ${firstName(req.user.name)}. Thank you for contacting Lifeline Hospital.`
      : `Chat reopened by ${firstName(req.user.name)}`);
  }
  if (req.body.assign_to_me) data.assigned_to = req.user.id;
  if (req.body.appointment_id !== undefined && can(req.user, 'appointments.create')) data.appointment_id = Number(req.body.appointment_id) || null;
  if (Object.keys(data).length) await query('UPDATE chat_conversations SET ? WHERE id = ?', [data, conv.id]);
  if (data.status) await logActivity(req, 'update', 'chat', conv.id, `${data.status === 'closed' ? 'Closed' : 'Reopened'} chat with ${conv.visitor_name}`);
  res.json(await conversation(conv.id));
});

adminChat.delete('/conversations/:id', requirePermission('chat.delete'), async (req, res) => {
  const conv = await conversation(req.params.id);
  await query('DELETE FROM chat_conversations WHERE id = ?', [conv.id]);
  await logActivity(req, 'delete', 'chat', conv.id, `Deleted chat with ${conv.visitor_name}`);
  res.json({ ok: true });
});
