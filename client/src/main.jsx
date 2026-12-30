import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { api } from './api.js';
import { SiteContext } from './site.jsx';
import Layout from './components/Layout.jsx';
import { DynamicPage, ServicePage, BlogPostPage, Loading } from './pages/pages.jsx';
import { loadLanguage } from './i18n.js';
import './extra.css';

function App() {
  const [site, setSite] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => { api('/site').then(setSite).catch(setError); }, []);
  if (error) {
    return (
      <div className="container py-5 text-center">
        <h1 className="h4">The website is temporarily unavailable</h1>
        <p>Please call us on <a href="tel:+917309055947">+91 7309055947</a> or emergency <a href="tel:+917860026571">+91 7860026571</a>.</p>
      </div>
    );
  }
  if (!site) return <Loading />;
  return (
    <SiteContext.Provider value={site}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<DynamicPage slug="home" />} />
            <Route path="/services/:slug" element={<ServicePage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            <Route path="/:slug" element={<DynamicPage />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </SiteContext.Provider>
  );
}

// The Hindi dictionary (when selected) must be ready before the first render.
loadLanguage().then(() => createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>));
