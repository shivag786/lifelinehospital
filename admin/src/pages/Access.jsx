import { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { admin } from '../api.js';
import { useAuth } from '../auth.jsx';
import { FormFields } from '../components/fields.jsx';
import { PageHead, Card, Drawer, Modal, Spinner, Empty, Avatar, SearchInput, Switch, confirm, timeAgo, Forbidden } from '../components/ui.jsx';

// ---------------- Roles & permissions ----------------
export function Roles() {
  const { can, user, refresh } = useAuth();
  const [catalog, setCatalog] = useState(null);
  const [roles, setRoles] = useState(null);
  const [selId, setSelId] = useState(null);
  const [perms, setPerms] = useState(new Set());
  const [info, setInfo] = useState({});
  const [creating, setCreating] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [c, r] = await Promise.all([admin.get('/permissions'), admin.get('/roles')]);
    setCatalog(c); setRoles(r.data);
    return r.data;
  }, []);
  useEffect(() => { load().then((r) => setSelId((id) => id ?? r[0]?.id)).catch((e) => toast.error(e.message)); }, [load]);
  const role = roles?.find((r) => r.id === selId);
  useEffect(() => { if (role) { setPerms(new Set(role.permissions)); setInfo({ name: role.name, description: role.description, color: role.color }); } }, [role]);

  const allSlugs = useMemo(() => catalog?.modules.flatMap((m) => m.actions.map((a) => `${m.key}.${a}`)) || [], [catalog]);
  const actions = useMemo(() => Object.keys(catalog?.actions || {}), [catalog]);
  const groups = useMemo(() => [...new Set(catalog?.modules.map((m) => m.group) || [])], [catalog]);
  if (!can('roles.view')) return <Forbidden />;
  if (!catalog || !roles) return <Spinner />;

  const locked = role?.slug === 'super-admin' || !can('roles.edit') || (role?.id === user.role_id && !user.is_super_admin);
  const dirty = role && (perms.size !== role.permissions.length || role.permissions.some((p) => !perms.has(p)) || info.name !== role.name || info.description !== role.description || info.color !== role.color);
  const toggle = (slugs, on) => setPerms((s) => { const n = new Set(s); slugs.forEach((x) => (on ? n.add(x) : n.delete(x))); return n; });
  const modSlugs = (m) => m.actions.map((a) => `${m.key}.${a}`);

  async function save() {
    setBusy(true);
    try {
      await admin.put(`/roles/${role.id}`, { ...info, permissions: [...perms] });
      toast.success('Role saved. Changes apply on the next action of affected users.');
      await load();
      if (role.id === user.role_id) refresh();
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  async function create() {
    if (!creating.name?.trim()) return toast.error('Role name is required');
    try {
      const src = roles.find((r) => String(r.id) === String(creating.copy_from));
      const r = await admin.post('/roles', { name: creating.name, description: creating.description, color: creating.color, permissions: src ? src.permissions : ['dashboard.view'] });
      toast.success('Role created'); setCreating(null); await load(); setSelId(r.id);
    } catch (e) { toast.error(e.message); }
  }
  async function remove() {
    if (!(await confirm({ title: `Delete role "${role.name}"?`, message: 'This cannot be undone.' }))) return;
    try { await admin.del(`/roles/${role.id}`); toast.success('Role deleted'); const r = await load(); setSelId(r[0]?.id); } catch (e) { toast.error(e.message); }
  }

  return (
    <>
      <PageHead title="Roles & permissions" subtitle="Decide exactly what each team member can see and change. Users get the permissions of their role.">
        {can('roles.create') && <button type="button" className="btn btn-primary" onClick={() => setCreating({ color: '#2a78d6', copy_from: '' })}><i className="bi bi-plus-lg" />New role</button>}
      </PageHead>
      <div className="row g-3">
        <div className="col-xl-3 col-lg-4">
          <div className="d-flex flex-column gap-2">
            {roles.map((r) => (
              <button key={r.id} type="button" className={`role-card ${r.id === selId ? 'active' : ''}`} onClick={() => setSelId(r.id)}>
                <div className="d-flex align-items-center gap-2 mb-1"><span className="role-dot" style={{ background: r.color }} /><strong>{r.name}</strong>
                  {r.is_system && <i className="bi bi-lock-fill text-muted small ms-auto" title="Built-in role" />}</div>
                <div className="small text-muted mb-2">{r.user_count} user(s) · {r.slug === 'super-admin' ? 'all' : r.permissions.length} of {allSlugs.length} permissions</div>
                <div className="progress-thin"><div style={{ width: `${(r.slug === 'super-admin' ? 1 : r.permissions.length / allSlugs.length) * 100}%`, background: r.color }} /></div>
              </button>
            ))}
          </div>
        </div>
        <div className="col-xl-9 col-lg-8">
          {role && (
            <Card title={<span className="d-flex align-items-center gap-2"><span className="role-dot" style={{ background: info.color }} />{role.name}</span>}
              subtitle={role.slug === 'super-admin' ? 'Has every permission automatically, including ones added in future.' : `${perms.size} permission(s) selected`}
              action={<div className="d-flex gap-2">
                {!locked && <><button type="button" className="btn btn-light btn-sm" onClick={() => toggle(allSlugs, true)}>Select all</button>
                  <button type="button" className="btn btn-light btn-sm" onClick={() => setPerms(new Set())}>Clear</button></>}
                {!role.is_system && can('roles.delete') && <button type="button" className="btn btn-ghost btn-sm danger" onClick={remove}><i className="bi bi-trash" />Delete</button>}
              </div>}>
              {!locked && (
                <div className="row g-3 mb-3">
                  <div className="col-md-4"><label className="form-label">Name</label><input className="form-control" value={info.name || ''} onChange={(e) => setInfo({ ...info, name: e.target.value })} /></div>
                  <div className="col-md-6"><label className="form-label">Description</label><input className="form-control" value={info.description || ''} onChange={(e) => setInfo({ ...info, description: e.target.value })} /></div>
                  <div className="col-md-2"><label className="form-label">Colour</label><input type="color" className="form-control form-control-color w-100" value={info.color || '#12907a'} onChange={(e) => setInfo({ ...info, color: e.target.value })} /></div>
                </div>
              )}
              {locked && role.slug !== 'super-admin' && <div className="alert alert-light border small py-2"><i className="bi bi-lock me-1" />{!can('roles.edit') ? 'You can view but not change roles.' : 'You cannot change the permissions of your own role.'}</div>}
              <div className="table-responsive border rounded-3">
                <table className="table table-x perm-table mb-0">
                  <thead><tr><th>Module</th>{actions.map((a) => (
                    <th key={a}>{!locked ? <button type="button" className="btn btn-link btn-sm p-0 text-uppercase small fw-semibold text-muted text-decoration-none" title={`Toggle "${catalog.actions[a]}" for all modules`}
                      onClick={() => { const col = catalog.modules.filter((m) => m.actions.includes(a)).map((m) => `${m.key}.${a}`); toggle(col, !col.every((s) => perms.has(s))); }}>{catalog.actions[a]}</button> : catalog.actions[a]}</th>
                  ))}<th>All</th></tr></thead>
                  <tbody>
                    {groups.map((g) => [
                      <tr key={g} className="grp"><td colSpan={actions.length + 2}>{g}</td></tr>,
                      ...catalog.modules.filter((m) => m.group === g).map((m) => {
                        const ms = modSlugs(m);
                        const all = role.slug === 'super-admin' || ms.every((s) => perms.has(s));
                        return (
                          <tr key={m.key}>
                            <td className="fw-semibold small">{m.label}</td>
                            {actions.map((a) => {
                              const slug = `${m.key}.${a}`;
                              if (!m.actions.includes(a)) return <td key={a} className="na">—</td>;
                              const on = role.slug === 'super-admin' || perms.has(slug);
                              return <td key={a}><input type="checkbox" className="form-check-input" aria-label={`${catalog.actions[a]} ${m.label}`} checked={on} disabled={locked}
                                onChange={(e) => {
                                  // Any action implies "view"; removing "view" removes everything for that module.
                                  if (e.target.checked) toggle(a === 'view' ? [slug] : [slug, `${m.key}.view`], true);
                                  else toggle(a === 'view' ? ms : [slug], false);
                                }} /></td>;
                            })}
                            <td><Switch checked={all} disabled={locked} onChange={(v) => toggle(ms, v)} /></td>
                          </tr>
                        );
                      })
                    ])}
                  </tbody>
                </table>
              </div>
              {!locked && (
                <div className="d-flex justify-content-between align-items-center mt-3">
                  <span className="small text-muted">{dirty ? <><i className="bi bi-circle-fill text-warning me-1" style={{ fontSize: '.5rem' }} />Unsaved changes</> : 'All changes saved'}</span>
                  <div className="d-flex gap-2">
                    {dirty && <button type="button" className="btn btn-light" onClick={() => { setPerms(new Set(role.permissions)); setInfo({ name: role.name, description: role.description, color: role.color }); }}>Discard</button>}
                    <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={save}><i className="bi bi-check2" />Save role</button>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
      {creating && (
        <Modal title="New role" onClose={() => setCreating(null)} footer={<><button type="button" className="btn btn-light" onClick={() => setCreating(null)}>Cancel</button><button type="button" className="btn btn-primary" onClick={create}>Create role</button></>}>
          <FormFields values={creating} onChange={(k, v) => setCreating((c) => ({ ...c, [k]: v }))} fields={[
            { key: 'name', label: 'Role name', required: true, placeholder: 'e.g. Marketing', col: 'col-md-8' },
            { key: 'color', label: 'Colour', type: 'color', col: 'col-md-4' },
            { key: 'description', label: 'Description' },
            { key: 'copy_from', label: 'Start with permissions of', type: 'select', placeholder: 'Nothing (dashboard only)', options: roles.filter((r) => r.slug !== 'super-admin').map((r) => ({ value: String(r.id), label: r.name })) }
          ]} />
        </Modal>
      )}
    </>
  );
}

// ---------------- Users ----------------
function UserForm({ record, roles, onClose, onSaved, me }) {
  const isNew = !record.id;
  const [v, setV] = useState({ is_active: true, ...record, password: '' });
  const [busy, setBusy] = useState(false);
  const assignable = roles.filter((r) => me.is_super_admin || r.slug !== 'super-admin');
  async function save() {
    setBusy(true);
    try {
      const body = { ...v };
      if (!body.password) delete body.password;
      const r = isNew ? await admin.post('/users', body) : await admin.put(`/users/${record.id}`, body);
      toast.success(isNew ? 'User created' : 'User saved'); onSaved(r);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  const sel = roles.find((r) => String(r.id) === String(v.role_id));
  return (
    <Drawer title={isNew ? 'New user' : v.name} onClose={onClose} icon={<Avatar name={v.name || '+'} />}
      footer={<><button type="button" className="btn btn-light" onClick={onClose}>Cancel</button><button type="button" className="btn btn-primary" disabled={busy} onClick={save}><i className="bi bi-check2" />{isNew ? 'Create user' : 'Save'}</button></>}>
      <FormFields values={v} onChange={(k, val) => setV((s) => ({ ...s, [k]: val }))} fields={[
        { key: 'name', label: 'Full name', required: true, col: 'col-md-6' }, { key: 'phone', label: 'Phone', col: 'col-md-6' },
        { key: 'email', label: 'Email (used to sign in)', required: true },
        { key: 'password', label: isNew ? 'Password' : 'New password', help: isNew ? 'At least 8 characters. Share it securely.' : 'Leave empty to keep the current password.', placeholder: '••••••••' },
        { key: 'role_id', label: 'Role', type: 'select', required: true, options: assignable.map((r) => ({ value: String(r.id), label: r.name })) },
        { key: 'is_active', label: 'Active', type: 'toggle', help: 'Disabled users cannot sign in.' }
      ]} />
      {sel && <div className="field-group mt-3 mb-0"><div className="fg-title">What this role can do</div>
        <div className="small text-muted mb-2">{sel.description}</div>
        <div className="d-flex flex-wrap gap-1">{(sel.slug === 'super-admin' ? ['Everything'] : sel.permissions).map((p) => <span key={p} className="badge-x tone-slate">{p}</span>)}</div></div>}
    </Drawer>
  );
}

export function Users() {
  const { can, user: me } = useAuth();
  const [users, setUsers] = useState(null);
  const [roles, setRoles] = useState([]);
  const [q, setQ] = useState('');
  const [roleId, setRoleId] = useState('');
  const [editing, setEditing] = useState(null);
  const load = useCallback(() => {
    const p = new URLSearchParams(); if (q) p.set('q', q); if (roleId) p.set('role_id', roleId);
    return admin.get(`/users?${p}`).then((r) => setUsers(r.data)).catch((e) => toast.error(e.message));
  }, [q, roleId]);
  useEffect(() => { admin.get('/roles').then((r) => setRoles(r.data)).catch(() => {}); }, []);
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [load]);
  if (!can('users.view')) return <Forbidden />;
  async function toggleActive(u) {
    try { await admin.put(`/users/${u.id}`, { is_active: !u.is_active }); load(); } catch (e) { toast.error(e.message); }
  }
  async function remove(u) {
    if (!(await confirm({ title: 'Delete user?', message: `${u.name} (${u.email}) will lose access permanently.` }))) return;
    try { await admin.del(`/users/${u.id}`); toast.success('User deleted'); load(); } catch (e) { toast.error(e.message); }
  }
  return (
    <>
      <PageHead title="Users" subtitle="Staff accounts that can sign in to this admin panel.">
        {can('users.create') && <button type="button" className="btn btn-primary" onClick={() => setEditing({ role_id: String(roles.find((r) => r.slug === 'editor')?.id || '') })}><i className="bi bi-person-plus" />Add user</button>}
      </PageHead>
      <Card bodyClass="p-0" title={users ? `${users.length} user(s)` : 'Loading…'} action={<div className="filter-bar justify-content-end">
        <SearchInput value={q} onChange={setQ} placeholder="Name or email…" />
        <select className="form-select w-auto" value={roleId} onChange={(e) => setRoleId(e.target.value)}><option value="">All roles</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
      </div>}>
        {!users ? <Spinner /> : !users.length ? <Empty icon="bi-people" title="No users found" /> : (
          <div className="table-responsive"><table className="table table-x">
            <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Last sign-in</th><th /></tr></thead>
            <tbody>{users.map((u) => (
              <tr key={u.id}>
                <td><div className="d-flex align-items-center gap-2"><Avatar name={u.name} src={u.avatar} /><div><div className="fw-semibold">{u.name}{u.id === me.id && <span className="badge-x tone-teal ms-2">You</span>}</div><div className="small text-muted">{u.email}</div></div></div></td>
                <td><span className="badge-x" style={{ background: `${u.role_color}1a`, color: u.role_color }}><span className="role-dot" style={{ background: u.role_color, width: 7, height: 7 }} />{u.role_name}</span></td>
                <td><Switch checked={u.is_active} disabled={!can('users.edit') || u.id === me.id} onChange={() => toggleActive(u)} label={u.is_active ? 'Active' : 'Disabled'} /></td>
                <td className="small text-muted">{u.last_login_at ? timeAgo(u.last_login_at) : 'Never'}</td>
                <td className="text-end text-nowrap">
                  {can('users.edit') && <button type="button" className="btn btn-ghost btn-icon" onClick={() => setEditing({ ...u, role_id: String(u.role_id) })} title="Edit"><i className="bi bi-pencil" /></button>}
                  {can('users.delete') && u.id !== me.id && <button type="button" className="btn btn-ghost btn-icon danger" onClick={() => remove(u)} title="Delete"><i className="bi bi-trash" /></button>}
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      {editing && <UserForm record={editing} roles={roles} me={me} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </>
  );
}
