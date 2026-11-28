import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './auth.jsx';
import Layout, { NAV } from './components/Layout.jsx';
import { ConfirmHost, Spinner, Empty } from './components/ui.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import PageBuilder, { PagesList } from './pages/PageBuilder.jsx';
import ResourcePage from './pages/ResourcePage.jsx';
import Appointments from './pages/Appointments.jsx';
import Chat from './pages/Chat.jsx';
import { ChatProvider } from './chat.jsx';
import { BlogList, BlogEditor, Comments } from './pages/Blog.jsx';
import { Roles, Users } from './pages/Access.jsx';
import { Menus, Media, Settings, Activity, Profile } from './pages/Site.jsx';
import './styles.css';

// The admin runs at /admin on the main domain, or at the root of its own subdomain (server ADMIN_HOST).
const ADMIN_BASE = /^\/admin(\/|$)/.test(window.location.pathname) ? '/admin' : '/';

const RESOURCE_ROUTES =['doctors', 'departments', 'services', 'testimonials', 'faqs', 'gallery', 'directory', 'blog-categories'];

/** Users without the dashboard permission land on the first screen they can use. */
function Home() {
  const { can } = useAuth();
  if (can('dashboard.view')) return <Dashboard />;
  const first = NAV.flatMap((g) => g.items).find((i) => can(i.perm));
  return first ? <Navigate to={first.to} replace /> : <Empty icon="bi-shield-lock" title="No access yet" text="Your role has no permissions. Ask a Super Admin to assign some." />;
}

function App() {
  const { user } = useAuth();
  if (user === undefined) return <Spinner />;
  if (!user) return <Login />;
  return (
    <ChatProvider>
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/appointments" element={<Appointments />} />
        <Route path="/pages" element={<PagesList />} />
        <Route path="/pages/:id" element={<PageBuilder />} />
        <Route path="/menus" element={<Menus />} />
        <Route path="/media" element={<Media />} />
        {RESOURCE_ROUTES.map((r) => <Route key={r} path={`/${r}`} element={<ResourcePage resource={r} key={r} />} />)}
        <Route path="/blog" element={<BlogList />} />
        <Route path="/blog/:id" element={<BlogEditor />} />
        <Route path="/comments" element={<Comments />} />
        <Route path="/users" element={<Users />} />
        <Route path="/roles" element={<Roles />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/activity" element={<Activity />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="*" element={<Empty icon="bi-signpost" title="Page not found" />} />
      </Routes>
    </Layout>
    </ChatProvider>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={ADMIN_BASE}>
      <AuthProvider>
        <App />
        <ConfirmHost />
        <Toaster position="top-right" toastOptions={{ style: { borderRadius: 12, fontSize: '.88rem' }, success: { iconTheme: { primary: '#12907a', secondary: '#fff' } } }} />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
