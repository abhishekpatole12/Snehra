import React, { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { WelcomeIntro } from './components/WelcomeIntro.tsx';
import { CookieConsent, getStoredConsent, saveConsentRecord, type ConsentState } from './components/CookieConsent.tsx';
import { HomePage } from './components/HomePage.tsx';
import { ProductDetailPage } from './components/ProductDetailPage.tsx';
import { CataloguePage } from './components/CataloguePages.tsx';
import { TrackStatusPage } from './components/TrackStatusPage.tsx';
import {
  AboutPage,
  AppointmentPage,
  ContactPage,
  CustomisePage,
  FaqPage,
  LegalPage,
  NotFoundPage,
  RatesPage,
  StoresPage,
} from './components/EnquiryPages.tsx';
import { AdminPortal } from './components/admin/AdminPortal.tsx';
import type { Language, PublicProduct, StorefrontBootstrap } from './types/snehra.ts';

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0C0B09] text-[#F5F1E8] flex flex-col items-center justify-center p-6 text-center">
          <h1 className="font-serif text-4xl">Something went wrong</h1>
          <p className="mt-2 text-sm text-[#AFA696]">Please refresh the page to continue.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 px-6 py-2.5 text-sm bg-[#C6A15B] text-[#0C0B09] rounded-full cursor-pointer"
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const WISHLIST_KEY = 'snehra_wishlist_v1';
const INTRO_KEY = 'snehra_intro_seen_v1';
const LANG_KEY = 'snehra_lang_v1';

export default function App() {
  const [locationState, setLocationState] = useState(() => ({
    pathname: window.location.pathname,
    search: window.location.search,
  }));
  const [lang, setLang] = useState<Language>(() => {
    try {
      return (localStorage.getItem(LANG_KEY) as Language) === 'mr' ? 'mr' : 'en';
    } catch {
      return 'en';
    }
  });
  const [bootstrap, setBootstrap] = useState<StorefrontBootstrap | null>(null);
  const [products, setProducts] = useState<PublicProduct[]>([]);
  const [wishlist, setWishlist] = useState<number[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(WISHLIST_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [introVisible, setIntroVisible] = useState(() => {
    if (window.location.pathname.startsWith('/admin')) return false;
    try {
      return !sessionStorage.getItem(INTRO_KEY);
    } catch {
      return false;
    }
  });
  const [cookieModalOpen, setCookieModalOpen] = useState(false);
  const [consent, setConsent] = useState<ConsentState | null>(() => getStoredConsent());

  const isAdminRoute =
    locationState.pathname === '/admin' || locationState.pathname.startsWith('/admin/');

  const navigate = useCallback((path: string) => {
    const url = new URL(path, window.location.origin);
    window.history.pushState({}, '', url.pathname + url.search);
    setLocationState({ pathname: url.pathname, search: url.search });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPop = () => {
      setLocationState({ pathname: window.location.pathname, search: window.location.search });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (isAdminRoute) return;
    let cancelled = false;
    Promise.all([
      fetch('/api/public/bootstrap').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/public/products').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([bootData, prodData]) => {
        if (!cancelled) {
          if (bootData) setBootstrap(bootData);
          if (prodData?.products) setProducts(prodData.products);
        }
      })
      .catch((err) => console.error('Storefront load error:', err));
    return () => {
      cancelled = true;
    };
  }, [isAdminRoute]);

  const toggleLang = () => {
    const next: Language = lang === 'en' ? 'mr' : 'en';
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
  };

  const toggleWishlist = (id: number) => {
    setWishlist((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(WISHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleIntroComplete = useCallback(() => {
    setIntroVisible(false);
    try {
      sessionStorage.setItem(INTRO_KEY, '1');
    } catch {
      // ignore
    }
  }, []);

  if (isAdminRoute) {
    return (
      <ErrorBoundary>
        <MotionConfig reducedMotion="user">
          <AdminPortal />
        </MotionConfig>
      </ErrorBoundary>
    );
  }

  const { pathname, search } = locationState;
  const params = new URLSearchParams(search);

  let pageView: React.ReactNode;
  if (pathname === '/') {
    pageView = (
      <HomePage
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        embedsAllowed={Boolean(consent?.embeds)}
        onEnableEmbeds={() => setConsent(saveConsentRecord(consent?.analytics ?? false, true))}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/collections') {
    pageView = (
      <CataloguePage
        mode="all"
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname.startsWith('/collections/')) {
    const slug = pathname.slice('/collections/'.length);
    pageView = (
      <CataloguePage
        mode="category"
        categorySlug={slug}
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname.startsWith('/product/')) {
    const slug = pathname.slice('/product/'.length);
    pageView = (
      <ProductDetailPage
        slug={slug}
        lang={lang}
        bootstrap={bootstrap}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/featured') {
    pageView = (
      <CataloguePage
        mode="featured"
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/new-arrivals') {
    pageView = (
      <CataloguePage
        mode="new"
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/offers') {
    pageView = (
      <CataloguePage
        mode="offers"
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/search') {
    pageView = (
      <CataloguePage
        mode="search"
        initialQuery={params.get('q') ?? ''}
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/wishlist') {
    pageView = (
      <CataloguePage
        mode="wishlist"
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        wishlist={wishlist}
        onToggleWishlist={toggleWishlist}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/about') {
    pageView = <AboutPage lang={lang} bootstrap={bootstrap} onNavigate={navigate} />;
  } else if (pathname === '/customise') {
    pageView = (
      <CustomisePage
        lang={lang}
        bootstrap={bootstrap}
        products={products}
        preselectedSlug={params.get('product') ?? undefined}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/rates') {
    pageView = <RatesPage lang={lang} bootstrap={bootstrap} onNavigate={navigate} />;
  } else if (pathname === '/stores') {
    pageView = <StoresPage lang={lang} bootstrap={bootstrap} onNavigate={navigate} />;
  } else if (pathname === '/appointments') {
    pageView = <AppointmentPage lang={lang} bootstrap={bootstrap} onNavigate={navigate} />;
  } else if (pathname === '/contact') {
    pageView = <ContactPage lang={lang} bootstrap={bootstrap} onNavigate={navigate} />;
  } else if (pathname === '/track') {
    pageView = <TrackStatusPage lang={lang} />;
  } else if (pathname === '/faq') {
    pageView = <FaqPage lang={lang} />;
  } else if (pathname.startsWith('/legal/')) {
    const slug = pathname.slice('/legal/'.length);
    pageView = <LegalPage slug={slug} lang={lang} />;
  } else {
    pageView = <NotFoundPage lang={lang} onNavigate={navigate} />;
  }

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <WelcomeIntro visible={introVisible} onComplete={handleIntroComplete} />
        <div className="min-h-screen flex flex-col bg-[#0C0B09]">
          <Navbar
            currentPath={pathname}
            lang={lang}
            onToggleLang={toggleLang}
            onNavigate={navigate}
            wishlistCount={wishlist.length}
          />
          <main className="flex-1">{pageView}</main>
          <Footer
            lang={lang}
            bootstrap={bootstrap}
            wishlistCount={wishlist.length}
            onToggleLang={toggleLang}
            onNavigate={navigate}
            onReplayIntro={() => setIntroVisible(true)}
            onOpenCookieSettings={() => setCookieModalOpen(true)}
          />
        </div>
        <CookieConsent
          lang={lang}
          forceOpen={cookieModalOpen}
          onClose={() => setCookieModalOpen(false)}
          onConsentChange={setConsent}
          onNavigateLegal={() => {
            setCookieModalOpen(false);
            navigate('/legal/cookie-policy');
          }}
        />
      </MotionConfig>
    </ErrorBoundary>
  );
}
