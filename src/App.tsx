import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  PRODUCTS,
  TREE_SPECIES,
  calculateCartTotals,
  filterAndSortProducts,
  getCatalogPriceBounds,
  getSpeciesById,
  isSampleDisplayProduct,
  type AiSpeciesScanResult,
  type AuthUser,
  type CartItemInput,
  type CartQuote,
  type FurnitureCategory,
  type FurnitureProduct,
  type OrderRecord,
  type ProductRatingSummary,
  type SortOption,
  type TreeSpecies,
  type TreeSpeciesId,
  type UserNotification,
  type UserRole,
} from './shared/catalog.ts';
import { BrandLogo } from './components/BrandLogo.tsx';
import { Header } from './components/Header.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { Hero } from './components/Hero.tsx';
import { CategoryStrip } from './components/CategoryStrip.tsx';
import { FilterBar } from './components/FilterBar.tsx';
import { ProductCard } from './components/ProductCard.tsx';
import { PromoBanner } from './components/PromoBanner.tsx';
import { ProductModal } from './components/ProductModal.tsx';
import { SpeciesGuide } from './components/SpeciesGuide.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { CheckoutModal } from './components/CheckoutModal.tsx';
import { OrdersModal } from './components/OrdersModal.tsx';
import { AuthModal, type AuthMode } from './components/AuthModal.tsx';
import { LogoutConfirmModal } from './components/LogoutConfirmModal.tsx';
import { NotificationsPanel } from './components/NotificationsPanel.tsx';
import { SellerCenter, type SellerWorkspaceTab } from './components/SellerCenter.tsx';
import { AdminPanel, type AdminWorkspaceTab } from './components/AdminPanel.tsx';
import { AiTimberScannerModal } from './components/AiTimberScannerModal.tsx';
import { useScrollReveal } from './utils/useScrollReveal.ts';

type PendingAuthAction =
  | { type: 'add-to-cart'; product: FurnitureProduct; speciesId: TreeSpeciesId; quantity: number }
  | { type: 'open-cart' }
  | { type: 'open-checkout' }
  | { type: 'open-orders'; seedQuery?: string }
  | { type: 'configure-shop' }
  | { type: 'open-seller-species'; scan: AiSpeciesScanResult };

const CART_STORAGE_KEY = 'furnicart_cart_v2';
const SAVED_STORAGE_KEY = 'furnicart_saved_v1';

function readStoredCart(): CartItemInput[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CartItemInput =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as CartItemInput).productId === 'string' &&
        typeof (item as CartItemInput).speciesId === 'string' &&
        typeof (item as CartItemInput).quantity === 'number' &&
        (item as CartItemInput).quantity > 0
    );
  } catch {
    return [];
  }
}

function readStoredSaved(): string[] {
  try {
    const raw = window.localStorage.getItem(SAVED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export default function App() {
  const [catalogProducts, setCatalogProducts] = useState<FurnitureProduct[]>(PRODUCTS);
  const [treeSpecies, setTreeSpecies] = useState<TreeSpecies[]>(TREE_SPECIES);
  const [priceBounds, setPriceBounds] = useState<{ min: number; max: number }>(() =>
    getCatalogPriceBounds(PRODUCTS)
  );
  const [catalogLoaded, setCatalogLoaded] = useState(false);

  const [activeNav, setActiveNav] = useState<string>('stage');
  const [heroSpecies, setHeroSpecies] = useState<TreeSpeciesId>('narra');
  const [category, setCategory] = useState<FurnitureCategory>('All');
  const [speciesFilter, setSpeciesFilter] = useState<TreeSpeciesId | 'all'>('all');
  const [minPrice, setMinPrice] = useState<number>(() => getCatalogPriceBounds(PRODUCTS).min);
  const [maxPrice, setMaxPrice] = useState<number>(() => getCatalogPriceBounds(PRODUCTS).max);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortOption>('featured');

  const [savedIds, setSavedIds] = useState<string[]>(() => readStoredSaved());
  const [savedOnly, setSavedOnly] = useState(false);

  const [cartItems, setCartItems] = useState<CartItemInput[]>(() => readStoredCart());
  const [serverQuote, setServerQuote] = useState<CartQuote | null>(null);

  // Auth state kept strictly in JS/React memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('login');
  const [authModalRole, setAuthModalRole] = useState<UserRole>('customer');
  const [authPromptMessage, setAuthPromptMessage] = useState<string | undefined>(undefined);
  const [pendingAuthAction, setPendingAuthAction] = useState<PendingAuthAction | null>(null);
  const [workspaceMode, setWorkspaceMode] = useState<'storefront' | 'seller' | 'admin'>('storefront');
  const [sellerTab, setSellerTab] = useState<SellerWorkspaceTab>('orders');
  const [adminTab, setAdminTab] = useState<AdminWorkspaceTab>('orders');
  const [aiScannerModalOpen, setAiScannerModalOpen] = useState(false);
  const [pendingAiScan, setPendingAiScan] = useState<AiSpeciesScanResult | null>(null);

  // Notifications state (server-persisted when logged in, session-scoped for guests)
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const freightMilestoneNotifiedRef = useRef(false);

  const [inspectedProduct, setInspectedProduct] = useState<{
    product: FurnitureProduct;
    speciesId: TreeSpeciesId;
    focusReviews?: boolean;
  } | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [openSellerSignupAfterLogout, setOpenSellerSignupAfterLogout] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [ordersOpen, setOrdersOpen] = useState(false);
  const [ordersSeedQuery, setOrdersSeedQuery] = useState<string | undefined>(undefined);
  const [lastCheckoutEmail, setLastCheckoutEmail] = useState<string | undefined>(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [toast, setToast] = useState<{ message: string; showCartAction?: boolean } | null>(null);

  useScrollReveal(workspaceMode);

  // Strictly block non-admin users from remaining in the Admin Panel workspace
  useEffect(() => {
    if (workspaceMode === 'admin' && authUser?.role !== 'admin') {
      setWorkspaceMode('storefront');
    }
  }, [workspaceMode, authUser?.role]);

  // Keep active hero species valid if an admin removes or edits tree species
  useEffect(() => {
    if (treeSpecies.length > 0 && !treeSpecies.some((sp) => sp.id === heroSpecies)) {
      setHeroSpecies(treeSpecies[0].id);
    }
  }, [treeSpecies, heroSpecies]);

  const fetchCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/catalog');
      if (!res.ok) return;
      const data = (await res.json()) as {
        products?: FurnitureProduct[];
        treeSpecies?: TreeSpecies[];
        species?: TreeSpecies[];
        priceBounds?: { min: number; max: number };
      };
      const resolvedSpecies = data.treeSpecies ?? data.species;
      if (resolvedSpecies && resolvedSpecies.length > 0) {
        setTreeSpecies(resolvedSpecies);
      }
      if (data.products && data.products.length > 0) {
        setCatalogProducts(data.products);
      }
      if (data.priceBounds) {
        setPriceBounds((prevBounds) => {
          setMinPrice((prevMin) =>
            prevMin <= prevBounds.min ? data.priceBounds!.min : Math.max(data.priceBounds!.min, prevMin)
          );
          setMaxPrice((prevMax) =>
            prevMax >= prevBounds.max ? data.priceBounds!.max : Math.min(data.priceBounds!.max, prevMax)
          );
          return data.priceBounds!;
        });
      }
    } finally {
      setCatalogLoaded(true);
    }
  }, []);

  const handleCatalogMutated = useCallback(
    (mutatedProduct?: FurnitureProduct, deletedProductId?: string) => {
      if (deletedProductId) {
        setCatalogProducts((prev) => prev.filter((item) => item.id !== deletedProductId));
      } else if (mutatedProduct) {
        const normalizedProduct: FurnitureProduct = {
          ...mutatedProduct,
          isShowcase: false,
          isSampleDisplay: false,
        };
        setCatalogProducts((prev) => {
          const exists = prev.some((item) => item.id === normalizedProduct.id);
          const next = exists
            ? prev.map((item) => (item.id === normalizedProduct.id ? normalizedProduct : item))
            : [normalizedProduct, ...prev];
          const nextBounds = getCatalogPriceBounds(next, treeSpecies);
          setPriceBounds((prevBounds) => {
            setMinPrice((prevMin) =>
              prevMin <= prevBounds.min ? nextBounds.min : Math.min(prevMin, nextBounds.min)
            );
            setMaxPrice((prevMax) =>
              prevMax >= prevBounds.max ? nextBounds.max : Math.max(prevMax, nextBounds.max)
            );
            return nextBounds;
          });
          return next;
        });
      }
      void fetchCatalog();
    },
    [fetchCatalog, treeSpecies]
  );

  useEffect(() => {
    void fetchCatalog();
  }, [fetchCatalog]);

  useEffect(() => {
    if (!catalogLoaded) return;
    setCartItems((prev) => {
      const filtered = prev.filter((item) => {
        const product = catalogProducts.find((p) => p.id === item.productId);
        return Boolean(product) && !isSampleDisplayProduct(product!) && product!.inStockCount > 0;
      });
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [catalogLoaded, catalogProducts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }

    let cancelled = false;
    const syncQuote = async () => {
      try {
        const res = await fetch('/api/checkout/quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: cartItems }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { quote?: CartQuote };
        if (!cancelled && data.quote) {
          setServerQuote(data.quote);
        }
      } catch {
        // Fallback seamlessly to deterministic local calculation
      }
    };
    void syncQuote();

    return () => {
      cancelled = true;
    };
  }, [cartItems]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Smooth throttled scroll-spy keeping navbar underline synced as users scroll
  useEffect(() => {
    if (workspaceMode !== 'storefront') return;
    let rafId = 0;

    const updateActiveNavFromScroll = () => {
      rafId = 0;
      const speciesEl = document.getElementById('species-guide');
      const catalogAnchor =
        document.getElementById('category-strip') ?? document.getElementById('catalog');
      const triggerY = window.innerHeight * 0.38;

      if (speciesEl && speciesEl.getBoundingClientRect().top <= triggerY) {
        setActiveNav((prev) => (prev === 'species' ? prev : 'species'));
        return;
      }

      if (catalogAnchor && catalogAnchor.getBoundingClientRect().top <= triggerY) {
        setActiveNav((prev) => {
          if (
            (category === 'Chairs' || category === 'Tables') &&
            prev === 'chairs-tables'
          ) {
            return prev;
          }
          if (
            (category === 'Beds' || category === 'Sofas') &&
            prev === 'beds-sofas'
          ) {
            return prev;
          }
          return prev === 'catalog' ? prev : 'catalog';
        });
        return;
      }

      setActiveNav((prev) => (prev === 'stage' ? prev : 'stage'));
    };

    const onScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateActiveNavFromScroll);
    };

    updateActiveNavFromScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [workspaceMode, category]);

  const localQuote = useMemo(
    () => calculateCartTotals(cartItems, catalogProducts, treeSpecies),
    [cartItems, catalogProducts, treeSpecies]
  );

  const activeQuote =
    serverQuote && serverQuote.itemCount === localQuote.itemCount ? serverQuote : localQuote;

  // Notify once per threshold crossing when cart unlocks Free Freight (₱25,000+)
  useEffect(() => {
    if (activeQuote.subtotal >= FREE_SHIPPING_THRESHOLD && !freightMilestoneNotifiedRef.current) {
      freightMilestoneNotifiedRef.current = true;
      setNotifications((prev) => [
        {
          id: `local_freight_${Date.now()}`,
          title: 'Free Freight Unlocked',
          message: 'Your cart has reached ₱25,000 and qualifies for ₱0 freight delivery.',
          category: 'freight',
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    } else if (activeQuote.subtotal < FREE_SHIPPING_THRESHOLD) {
      freightMilestoneNotifiedRef.current = false;
    }
  }, [activeQuote.subtotal]);

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const visibleProducts = useMemo(() => {
    const baseFiltered = filterAndSortProducts(
      catalogProducts,
      {
        category,
        species: speciesFilter,
        minPrice,
        maxPrice,
        search,
        sort,
      },
      treeSpecies
    );
    if (!savedOnly) return baseFiltered;
    return baseFiltered.filter((p) => savedIds.includes(p.id));
  }, [
    catalogProducts,
    treeSpecies,
    category,
    speciesFilter,
    minPrice,
    maxPrice,
    search,
    sort,
    savedOnly,
    savedIds,
  ]);

  const handleToggleSaved = (productId: string) => {
    setSavedIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      if (exists && next.length === 0) {
        setSavedOnly(false);
      }
      return next;
    });
  };

  const commitAddToCart = useCallback(
    (
      product: FurnitureProduct,
      speciesId: TreeSpeciesId,
      quantity = 1,
      actingUser: AuthUser | null = authUser
    ) => {
      if (isSampleDisplayProduct(product)) {
        setToast({
          message: 'Sample showcase pieces are display-only. Add furniture published by a Seller to order.',
        });
        return;
      }
      if (actingUser?.role === 'seller') {
        setToast({
          message: 'Seller accounts manage listings & shipments. Sign out to shop as a Customer.',
        });
        return;
      }
      setCartItems((prev) => {
        const idx = prev.findIndex(
          (item) => item.productId === product.id && item.speciesId === speciesId
        );
        if (idx >= 0) {
          const next = [...prev];
          const nextQty = Math.min(product.inStockCount, next[idx].quantity + quantity);
          next[idx] = { ...next[idx], quantity: nextQty };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            speciesId,
            quantity: Math.min(product.inStockCount, quantity),
          },
        ];
      });

      const sp = getSpeciesById(speciesId, treeSpecies);
      setToast({
        message: `Added ${product.name} (${sp.name}) to cart`,
        showCartAction: true,
      });
    },
    [authUser, treeSpecies]
  );

  const requireAuthForAction = (
    action: PendingAuthAction,
    promptMsg: string,
    role: UserRole = 'customer'
  ) => {
    setPendingAuthAction(action);
    setAuthPromptMessage(promptMsg);
    setAuthModalMode('login');
    setAuthModalRole(role);
    setAuthModalOpen(true);
  };

  const handleAddToCart = (
    product: FurnitureProduct,
    speciesId: TreeSpeciesId,
    quantity = 1
  ) => {
    if (isSampleDisplayProduct(product)) {
      setToast({
        message: 'Sample showcase pieces are display-only. Add furniture published by a Seller to order.',
      });
      return;
    }
    if (!authUser) {
      requireAuthForAction(
        { type: 'add-to-cart', product, speciesId, quantity },
        `Sign in with your Google account to add "${product.name}" to your Cart and place orders.`
      );
      return;
    }
    commitAddToCart(product, speciesId, quantity, authUser);
  };

  const handleOpenCartGated = () => {
    if (!authUser) {
      requireAuthForAction(
        { type: 'open-cart' },
        'Sign in with your Google account to view your Cart and proceed to checkout.'
      );
      return;
    }
    setCartOpen(true);
  };

  const handleProceedToCheckoutGated = () => {
    if (!authUser) {
      requireAuthForAction(
        { type: 'open-checkout' },
        'Sign in with your Google account to complete checkout.'
      );
      return;
    }
    setCartOpen(false);
    setCheckoutOpen(true);
  };

  const handleOpenOrdersGated = (seedQuery?: string) => {
    if (!authUser) {
      requireAuthForAction(
        { type: 'open-orders', seedQuery },
        'Sign in with your Google account to view and track your FurniCart orders.'
      );
      return;
    }
    setOrdersSeedQuery(seedQuery);
    setOrdersOpen(true);
  };

  const handleConfigureShopGated = () => {
    if (!authUser) {
      requireAuthForAction(
        { type: 'configure-shop' },
        'Sign in with your Google account to configure timber species, add pieces to Cart, and order.'
      );
      return;
    }
    handleNavSection('catalog', 'All', 'catalog');
  };

  const handleVerifyAndRegisterInSeller = (scan: AiSpeciesScanResult) => {
    if (!authUser) {
      requireAuthForAction(
        { type: 'open-seller-species', scan },
        'Sign in with a Seller Google account to publish this AI-verified timber species to the Shop.',
        'seller'
      );
      return;
    }
    if (authUser.role !== 'seller') {
      setPendingAiScan(scan);
      setToast({
        message: 'Switch to a Seller account to publish new verified timber species to the Shop.',
      });
      handleRequestLogout(true);
      return;
    }
    setPendingAiScan(scan);
    handleOpenSellerCenter('species');
  };

  const handleUpdateQuantity = (
    productId: string,
    speciesId: TreeSpeciesId,
    nextQuantity: number
  ) => {
    if (nextQuantity <= 0) {
      handleRemoveItem(productId, speciesId);
      return;
    }
    const product = catalogProducts.find((p) => p.id === productId);
    const maxAllowed = product ? product.inStockCount : 20;
    setCartItems((prev) =>
      prev.map((item) =>
        item.productId === productId && item.speciesId === speciesId
          ? { ...item, quantity: Math.min(maxAllowed, nextQuantity) }
          : item
      )
    );
  };

  const handleRemoveItem = (productId: string, speciesId: TreeSpeciesId) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.speciesId === speciesId))
    );
  };

  const handleResetFilters = () => {
    setCategory('All');
    setSpeciesFilter('all');
    setMinPrice(priceBounds.min);
    setMaxPrice(priceBounds.max);
    setSearch('');
    setSort('featured');
    setSavedOnly(false);
  };

  const handleNavSection = (sectionId: string, selectedCategory?: string, navKey?: string) => {
    setWorkspaceMode('storefront');
    if (navKey) {
      setActiveNav(navKey);
    }
    if (selectedCategory) {
      setCategory(selectedCategory as FurnitureCategory);
    }
    window.setTimeout(() => {
      if (sectionId === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 40);
  };

  const handleOpenAuth = (mode: AuthMode, role: UserRole = 'customer', clearPending = true) => {
    if (clearPending) {
      setPendingAuthAction(null);
      setAuthPromptMessage(undefined);
    }
    setAuthModalMode(mode);
    setAuthModalRole(role);
    setAuthModalOpen(true);
  };

  const handleOpenSellerCenter = (tab: SellerWorkspaceTab = 'orders') => {
    setSellerTab(tab);
    setWorkspaceMode('seller');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdminPanel = (tab: AdminWorkspaceTab = 'orders') => {
    if (authUser?.role !== 'admin') {
      return;
    }
    setAdminTab(tab);
    setWorkspaceMode('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sync authoritative user profile/role from server when authToken is active
  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;
    const syncProfile = async () => {
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { user?: AuthUser };
        if (!cancelled && data.user) {
          setAuthUser(data.user);
        }
      } catch {
        // Keep current session profile on transient network hiccup
      }
    };
    void syncProfile();
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const handleAuthSuccess = ({
    token,
    user,
    notifications: serverNotifications,
    mode,
  }: {
    token: string;
    user: AuthUser;
    notifications: UserNotification[];
    mode: AuthMode;
  }) => {
    setAuthToken(token);
    setAuthUser(user);
    setNotifications(serverNotifications);

    const queued = pendingAuthAction;
    setPendingAuthAction(null);
    setAuthPromptMessage(undefined);

    if (user.role === 'admin' && !queued) {
      setWorkspaceMode('admin');
      setAdminTab('orders');
    } else if (user.role === 'seller' && (!queued || queued.type === 'open-seller-species')) {
      setWorkspaceMode('seller');
      setSellerTab(queued?.type === 'open-seller-species' ? 'species' : 'orders');
    } else if (user.role === 'seller') {
      setWorkspaceMode('seller');
      setSellerTab('orders');
    } else {
      setWorkspaceMode('storefront');
    }

    const firstName = user.fullName.trim().split(/\s+/)[0] || user.fullName;
    setToast({
      message:
        user.role === 'admin'
          ? `Signed in as Admin (${firstName})`
          : user.role === 'seller'
            ? mode === 'signup'
              ? `Seller shop ready, ${firstName}!`
              : `Signed in to Seller Center (${user.shopName || firstName})`
            : mode === 'signup'
              ? `Welcome to FurniCart, ${firstName}!`
              : `Signed in as ${firstName}`,
    });

    if (queued) {
      window.setTimeout(() => {
        if (queued.type === 'add-to-cart') {
          commitAddToCart(queued.product, queued.speciesId, queued.quantity, user);
        } else if (queued.type === 'open-cart') {
          if (user.role !== 'seller') {
            setCartOpen(true);
          }
        } else if (queued.type === 'open-checkout') {
          if (user.role !== 'seller') {
            setCheckoutOpen(true);
          }
        } else if (queued.type === 'open-orders') {
          setOrdersSeedQuery(queued.seedQuery);
          setOrdersOpen(true);
        } else if (queued.type === 'configure-shop') {
          handleNavSection('catalog', 'All', 'catalog');
        } else if (queued.type === 'open-seller-species') {
          if (user.role === 'seller') {
            setPendingAiScan(queued.scan);
            handleOpenSellerCenter('species');
          }
        }
      }, 60);
    }
  };

  const handleRequestLogout = (openSellerSignupAfter = false) => {
    if (!authUser) return;
    setOpenSellerSignupAfterLogout(openSellerSignupAfter);
    setLogoutModalOpen(true);
  };

  const handleCompleteLogout = () => {
    setAuthToken(null);
    setAuthUser(null);
    setNotifications([]);
    setLastCheckoutEmail(undefined);
    setPendingAuthAction(null);
    setAuthPromptMessage(undefined);
    setCartOpen(false);
    setCheckoutOpen(false);
    setOrdersOpen(false);
    setWorkspaceMode('storefront');
    setLogoutModalOpen(false);
    setToast({ message: 'You have signed out' });
    if (openSellerSignupAfterLogout) {
      setOpenSellerSignupAfterLogout(false);
      handleOpenAuth('signup', 'seller');
    }
  };

  const handleProductRatingUpdated = (productId: string, summary: ProductRatingSummary) => {
    setCatalogProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, ratingSummary: summary } : p))
    );
    setInspectedProduct((prev) =>
      prev && prev.product.id === productId
        ? { ...prev, product: { ...prev.product, ratingSummary: summary } }
        : prev
    );
  };

  const handleMarkNotificationRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (!authToken || id.startsWith('local_')) return;
    try {
      const res = await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { notifications?: UserNotification[] };
        if (data.notifications) {
          setNotifications((prev) => {
            const localOnly = prev.filter((n) => n.id.startsWith('local_'));
            return [...localOnly, ...data.notifications!];
          });
        }
      }
    } catch {
      // Optimistic update remains intact
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    if (!authToken) return;
    try {
      await fetch('/api/notifications/read-all', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch {
      // Optimistic update remains intact
    }
  };

  const handleDismissNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (!authToken || id.startsWith('local_')) return;
    try {
      await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch {
      // Optimistic removal remains intact
    }
  };

  const handleOrderSuccess = (orders: OrderRecord[], notification?: UserNotification) => {
    setCartItems([]);
    setServerQuote(null);
    if (notification) {
      const safeNotif: UserNotification = authUser
        ? notification
        : { ...notification, id: `local_${notification.id}` };
      setNotifications((prev) => [safeNotif, ...prev]);
    }
    const checkoutEmail = orders[0]?.shipping?.email;
    if (checkoutEmail && !checkoutEmail.includes('*')) {
      setLastCheckoutEmail(checkoutEmail);
    }
    setOrdersSeedQuery(orders.map((o) => o.orderNumber).join(', '));
    void fetchCatalog();
  };

  return (
    <div className="min-h-screen bg-[#F7F3EA] pb-16 text-[#241714] lg:pb-0">
      <Header
        cartCount={activeQuote.itemCount}
        unreadNotifications={unreadNotifications}
        user={authUser}
        workspaceMode={workspaceMode}
        sellerTab={sellerTab}
        adminTab={adminTab}
        activeNav={activeNav}
        activeCategory={category}
        activeSpeciesId={heroSpecies}
        treeSpecies={treeSpecies}
        mobileMenuOpen={mobileMenuOpen}
        onMobileMenuOpenChange={setMobileMenuOpen}
        onOpenCart={handleOpenCartGated}
        onOpenOrders={() => handleOpenOrdersGated(undefined)}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenAuth={(mode) => handleOpenAuth(mode, 'customer')}
        onLogout={() => handleRequestLogout(false)}
        onSelectCategoryLink={handleNavSection}
        onOpenSellerCenter={handleOpenSellerCenter}
        onOpenAdminPanel={handleOpenAdminPanel}
      />

      {workspaceMode === 'admin' && authUser?.role === 'admin' ? (
        <div className="pt-20">
          <AdminPanel
            user={authUser}
            authToken={authToken}
            activeTab={adminTab}
            onChangeTab={setAdminTab}
            onBackToStorefront={() => handleNavSection('top', undefined, 'catalog')}
            onSpeciesUpdated={(allSpecies) => setTreeSpecies(allSpecies)}
            onCatalogMutated={handleCatalogMutated}
            onSelfUserUpdated={(updatedUser) => {
              setAuthUser(updatedUser);
              if (updatedUser.role !== 'admin') {
                setWorkspaceMode('storefront');
              }
            }}
            onNotifyToast={(message) => setToast({ message })}
          />
        </div>
      ) : workspaceMode === 'seller' ? (
        <div className="pt-20">
          <SellerCenter
            user={authUser}
            authToken={authToken}
            treeSpecies={treeSpecies}
            activeTab={sellerTab}
            pendingAiScan={pendingAiScan}
            onConsumePendingAiScan={() => setPendingAiScan(null)}
            onSpeciesRegistered={(allSpecies) => setTreeSpecies(allSpecies)}
            onChangeTab={setSellerTab}
            onBackToStorefront={() => handleNavSection('top', undefined, 'catalog')}
            onOpenAuth={(mode, role) => handleOpenAuth(mode, role)}
            onLogout={(openSellerAfter) => handleRequestLogout(Boolean(openSellerAfter))}
            onCatalogMutated={handleCatalogMutated}
            onNotifyToast={(message) => setToast({ message })}
          />
        </div>
      ) : (
        <main className="pt-20">
          <Hero
            products={catalogProducts}
            treeSpecies={treeSpecies}
            modalOpen={Boolean(inspectedProduct) || aiScannerModalOpen}
            selectedSpecies={heroSpecies}
            onSelectSpecies={setHeroSpecies}
            onBrowseCatalog={() => handleNavSection('catalog', 'All', 'catalog')}
            onConfigureShop={handleConfigureShopGated}
            onExploreSpecies={() => handleNavSection('species-guide', undefined, 'species')}
            onInspectShowcasePiece={(prod, spId) =>
              setInspectedProduct({ product: prod, speciesId: spId })
            }
          />

          {/* Shop by Category Visual Strip */}
          <CategoryStrip
            activeCategory={category}
            onSelectCategory={(cat) => {
              setCategory(cat);
              setActiveNav(
                cat === 'Chairs' || cat === 'Tables'
                  ? 'chairs-tables'
                  : cat === 'Beds' || cat === 'Sofas'
                    ? 'beds-sofas'
                    : 'catalog'
              );
              handleNavSection('featured-collection');
            }}
          />

          {/* Rounded Architectural Storefront Collection Container */}
          <section
            id="catalog"
            className="scroll-mt-24 mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12"
          >
            <div className="reveal-up rounded-3xl border border-[#241714]/14 bg-[#EFE7D8]/85 p-5 shadow-[0_24px_60px_rgba(36,23,20,0.08)] sm:p-8 lg:p-12">
              <div
                id="featured-collection"
                className="scroll-mt-24 flex flex-col justify-between gap-4 border-b border-[#241714]/12 pb-6 sm:flex-row sm:items-end"
              >
                <div>
                  <span className="font-mono text-xs tracking-[0.22em] text-[#4F2117] uppercase">
                    Curated Editions · 2026
                  </span>
                  <h2 className="mt-1.5 font-display text-3xl font-medium tracking-tight text-[#241714] sm:text-5xl">
                    Architectural Hardwood Collection
                  </h2>
                </div>
                <span className="font-mono text-xs font-medium text-[#4F2117] tabular-nums whitespace-nowrap">
                  {visibleProducts.length} {visibleProducts.length === 1 ? 'piece' : 'pieces'} ready
                </span>
              </div>

              <div className="mt-6">
                <FilterBar
                  treeSpecies={treeSpecies}
                  category={category}
                  onCategoryChange={setCategory}
                  species={speciesFilter}
                  onSpeciesChange={setSpeciesFilter}
                  minPrice={minPrice}
                  maxPrice={maxPrice}
                  priceBounds={priceBounds}
                  onPriceChange={(min, max) => {
                    setMinPrice(min);
                    setMaxPrice(max);
                  }}
                  search={search}
                  onSearchChange={setSearch}
                  sort={sort}
                  onSortChange={setSort}
                  savedOnly={savedOnly}
                  savedCount={savedIds.length}
                  onToggleSavedOnly={() => setSavedOnly((prev) => !prev)}
                  resultCount={visibleProducts.length}
                  onResetAll={handleResetFilters}
                />
              </div>

              {/* 3-Column Product Grid */}
              {!catalogLoaded && visibleProducts.length === 0 ? (
                <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-96 rounded-3xl border border-[#241714]/12 bg-[#FBF8F1]"
                    />
                  ))}
                </div>
              ) : visibleProducts.length === 0 ? (
                <div className="mt-10 rounded-3xl border border-[#241714]/14 bg-[#FBF8F1] px-6 py-14 text-center">
                  <p className="font-display text-2xl font-medium text-[#241714]">
                    No furniture matches your current filters
                  </p>
                  <p className="mt-2 text-sm text-[#241714]/65">
                    Try widening your price range area or selecting another tree species.
                  </p>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#4F2117] px-5 py-2.5 text-sm font-semibold text-[#F7F3EA] hover:bg-[#3B170F] cursor-pointer"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Reset All Filters</span>
                  </button>
                </div>
              ) : (
                <div
                  data-testid="product-grid"
                  className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
                >
                  {visibleProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      treeSpecies={treeSpecies}
                      globalSpeciesFilter={speciesFilter}
                      isSaved={savedIds.includes(product.id)}
                      onToggleSaved={handleToggleSaved}
                      onInspect={(prod, spId, focusReviews) =>
                        setInspectedProduct({ product: prod, speciesId: spId, focusReviews })
                      }
                      onQuickAdd={(prod, spId) => handleAddToCart(prod, spId, 1)}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Rounded Architectural Philippine Hardwood Showcase Banner */}
          <PromoBanner
            onExploreSpecies={() => handleNavSection('species-guide', undefined, 'species')}
            onFilterNarra={() => {
              setSpeciesFilter('narra');
              setCategory('All');
              handleNavSection('featured-collection');
            }}
          />

          {/* Craftsmanship & Precision Joinery Metrics Section */}
          <section id="craftsmanship" className="scroll-mt-24 mx-auto max-w-7xl px-4 pb-12 sm:px-6 sm:pb-16">
            <div className="reveal-up atelier-card grid grid-cols-1 items-center gap-8 rounded-3xl p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
              <div className="lg:col-span-7">
                <span className="font-mono text-xs tracking-[0.22em] text-[#4F2117] uppercase">
                  Kiln & Joinery Precision
                </span>
                <h3 className="mt-2 font-display text-3xl leading-tight font-medium text-[#241714] sm:text-5xl">
                  Precision CNC Milling Meets Hand-Rubbed Beeswax & Tung Oil.
                </h3>
                <p className="mt-4 text-sm leading-relaxed text-[#241714]/72 sm:text-base">
                  Every FurniCart silhouette is kilned to 8% moisture equilibrium before five-axis
                  sculpting. Inspect exploded timber sub-assemblies in 3D, compare native hardwood
                  hardness ratings, and order directly from verified furniture makers.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-4 border-t border-[#241714]/12 pt-6 font-mono lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
                <div>
                  <span className="text-2xl font-semibold text-[#241714] sm:text-3xl">
                    0.05<span className="text-base text-[#4F2117]">mm</span>
                  </span>
                  <span className="mt-1 block text-[10px] tracking-wider text-[#241714]/60 uppercase">
                    Mortise Tolerance
                  </span>
                </div>
                <div>
                  <span className="text-2xl font-semibold text-[#241714] sm:text-3xl">
                    100<span className="text-base text-[#4F2117]">%</span>
                  </span>
                  <span className="mt-1 block text-[10px] tracking-wider text-[#241714]/60 uppercase">
                    DENR Certified Timber
                  </span>
                </div>
                <div>
                  <span className="text-2xl font-semibold text-[#241714] sm:text-3xl">
                    180<span className="text-base text-[#4F2117]">f</span>
                  </span>
                  <span className="mt-1 block text-[10px] tracking-wider text-[#241714]/60 uppercase">
                    Scroll 3D Studio
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Philippine Timber Directory */}
          <SpeciesGuide
            treeSpecies={treeSpecies}
            activeSpecies={speciesFilter}
            onFilterBySpecies={(spId) => {
              setSpeciesFilter(spId);
              handleNavSection('featured-collection');
            }}
            onOpenAiScanner={() => setAiScannerModalOpen(true)}
          />
        </main>
      )}

      {/* Roasted Espresso Architectural Multi-Column Footer */}
      <footer className="bg-[#241714] text-[#F7F3EA]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="grid grid-cols-1 divide-y divide-[#F7F3EA]/12 md:grid-cols-12 md:divide-x md:divide-y-0">
            {/* Column 1: Circular Stamp Brand Mark */}
            <div className="pb-8 md:col-span-4 md:pb-0 md:pr-8">
              <div className="inline-flex flex-col items-start gap-2.5">
                <BrandLogo variant="footer" />
                <span className="font-mono text-[10px] font-semibold tracking-[0.24em] text-[#C59A8B] uppercase">
                  Architectural Solid Joinery
                </span>
              </div>
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-[#F7F3EA]/74">
                Architectural solid-timber furniture marketplace with live Philippine peso pricing
                and {treeSpecies.length} verified hardwood species.
              </p>
            </div>

            {/* Column 2: Quick Links */}
            <div className="py-8 md:col-span-3 md:px-8 md:py-0">
              <p className="text-sm font-semibold text-[#F7F3EA]">Quick Links</p>
              <ul className="mt-3.5 space-y-2.5 text-sm text-[#F7F3EA]/74">
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('catalog', 'All', 'catalog')}
                    className="transition-colors hover:text-[#C59A8B] cursor-pointer"
                  >
                    Furniture Catalog
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('featured-collection', 'Chairs', 'chairs-tables')}
                    className="transition-colors hover:text-[#C59A8B] cursor-pointer"
                  >
                    Chairs & Dining Tables
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('featured-collection', 'Beds', 'beds-sofas')}
                    className="transition-colors hover:text-[#C59A8B] cursor-pointer"
                  >
                    Platform Beds & Sofas
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavSection('species-guide', undefined, 'species')}
                    className="transition-colors hover:text-[#C59A8B] cursor-pointer"
                  >
                    Philippine Tree Species
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Payments & Freight */}
            <div className="py-8 md:col-span-3 md:px-8 md:py-0">
              <p className="text-sm font-semibold text-[#F7F3EA]">Payments & Freight</p>
              <ul className="mt-3.5 space-y-2 text-sm text-[#F7F3EA]/74">
                <li>Credit & Debit Card</li>
                <li>GCash, Maya & GrabPay</li>
                <li>BDO, BPI & UnionBank Transfer</li>
                <li>Cash on Delivery (COD)</li>
              </ul>
              <p className="mt-3 font-mono text-xs text-[#C59A8B]">
                Free freight on orders over ₱25,000
              </p>
            </div>

            {/* Column 4: Direct Store Actions */}
            <div className="pt-8 md:col-span-2 md:pl-8 md:pt-0">
              <p className="text-sm font-semibold text-[#F7F3EA]">Account & Seller</p>
              <div className="mt-3.5 flex flex-col items-start gap-2.5">
                {authUser ? (
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F7F3EA]/22 px-4 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:border-[#4F2117] hover:bg-[#4F2117] cursor-pointer"
                  >
                    <span>Alerts ({unreadNotifications})</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenAuth('signup', 'customer')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#F7F3EA]/22 px-4 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:border-[#4F2117] hover:bg-[#4F2117] cursor-pointer"
                  >
                    <span>Sign Up / Log In</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenSellerCenter('orders')}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F7F3EA]/22 px-4 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:border-[#4F2117] hover:bg-[#4F2117] cursor-pointer"
                >
                  <span>Seller Center</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenOrdersGated(undefined)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#F7F3EA]/22 px-4 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:border-[#4F2117] hover:bg-[#4F2117] cursor-pointer"
                >
                  <span>Track Order</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#F7F3EA]/12 pt-6 font-mono text-[11px] text-[#F7F3EA]/58 sm:flex-row sm:items-center">
            <p>© 2026 FURNICART ATELIER · SOLID TIMBER MARKETPLACE, PHILIPPINES</p>
            <p>All prices in Philippine Pesos (₱) · 12% VAT calculated at checkout</p>
          </div>
        </div>
      </footer>

      {/* Non-intrusive Add-to-Cart / Account Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 left-4 right-4 z-40 flex items-center justify-between gap-3 rounded-2xl border border-[#241714]/18 bg-[#241714] px-4 py-3 text-xs font-medium text-[#F7F3EA] shadow-xl sm:bottom-5 sm:left-auto sm:right-5 sm:justify-start sm:rounded-full sm:py-2.5"
        >
          <div className="flex items-center gap-2.5">
            <Check className="h-4 w-4 shrink-0 text-[#C59A8B]" aria-hidden="true" />
            <span>{toast.message}</span>
          </div>
          {toast.showCartAction && (
            <button
              type="button"
              onClick={() => {
                setToast(null);
                handleOpenCartGated();
              }}
              className="ml-1 shrink-0 rounded-full bg-[#4F2117] px-3 py-1.5 text-xs font-semibold text-[#F7F3EA] hover:bg-[#3B170F] cursor-pointer"
            >
              View Cart
            </button>
          )}
        </div>
      )}

      <MobileBottomNav
        user={authUser}
        workspaceMode={workspaceMode}
        sellerTab={sellerTab}
        adminTab={adminTab}
        activeNav={activeNav}
        ordersOpen={ordersOpen}
        onNavigateCatalog={() => handleNavSection('catalog', 'All', 'catalog')}
        onNavigateSpecies={() => handleNavSection('species-guide', undefined, 'species')}
        onOpenOrders={() => handleOpenOrdersGated(undefined)}
        onOpenSellerCenter={handleOpenSellerCenter}
        onOpenAdminPanel={handleOpenAdminPanel}
        onBackToStorefront={() => handleNavSection('top', undefined, 'catalog')}
        onOpenMenu={() => setMobileMenuOpen(true)}
      />

      {/* Modals & Drawers */}
      <ProductModal
        product={inspectedProduct?.product ?? null}
        treeSpecies={treeSpecies}
        initialSpecies={inspectedProduct?.speciesId ?? 'acacia'}
        focusReviews={inspectedProduct?.focusReviews}
        authUser={authUser}
        authToken={authToken}
        onClose={() => setInspectedProduct(null)}
        onAddToCart={handleAddToCart}
        onRatingUpdated={handleProductRatingUpdated}
      />

      <CartDrawer
        open={cartOpen}
        quote={activeQuote}
        treeSpecies={treeSpecies}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onProceedToCheckout={handleProceedToCheckoutGated}
      />

      <CheckoutModal
        open={checkoutOpen}
        products={catalogProducts}
        quote={activeQuote}
        cartItems={cartItems}
        authToken={authToken}
        user={authUser}
        onClose={() => setCheckoutOpen(false)}
        onOrderSuccess={handleOrderSuccess}
        onViewOrders={() => {
          handleOpenOrdersGated(ordersSeedQuery);
        }}
      />

      <OrdersModal
        open={ordersOpen}
        authToken={authToken}
        user={authUser}
        initialOrderNumber={ordersSeedQuery}
        defaultLookupEmail={lastCheckoutEmail}
        onClose={() => setOrdersOpen(false)}
      />

      <AiTimberScannerModal
        open={aiScannerModalOpen}
        authToken={authToken}
        isSeller={authUser?.role === 'seller'}
        onClose={() => setAiScannerModalOpen(false)}
        onVerifyAndRegisterInSeller={handleVerifyAndRegisterInSeller}
      />

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        initialRole={authModalRole}
        promptMessage={authPromptMessage}
        onClose={() => {
          setAuthModalOpen(false);
          setPendingAuthAction(null);
          setAuthPromptMessage(undefined);
        }}
        onAuthSuccess={handleAuthSuccess}
      />

      <LogoutConfirmModal
        open={logoutModalOpen}
        user={authUser}
        authToken={authToken}
        onClose={() => {
          setLogoutModalOpen(false);
          setOpenSellerSignupAfterLogout(false);
        }}
        onConfirmLoggedOut={handleCompleteLogout}
      />

      <NotificationsPanel
        open={notificationsOpen}
        user={authUser}
        notifications={notifications}
        onClose={() => setNotificationsOpen(false)}
        onMarkRead={(id) => void handleMarkNotificationRead(id)}
        onMarkAllRead={() => void handleMarkAllNotificationsRead()}
        onDismiss={(id) => void handleDismissNotification(id)}
        onOpenAuth={(mode) => handleOpenAuth(mode, 'customer')}
        onInspectOrder={(orderNumber) => {
          if (authUser?.role === 'seller') {
            handleOpenSellerCenter('orders');
          } else {
            setOrdersSeedQuery(orderNumber);
            setOrdersOpen(true);
          }
        }}
      />
    </div>
  );
}
