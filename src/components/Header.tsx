import { useEffect } from 'react';
import {
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trees,
  User,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  TREE_SPECIES,
  getSpeciesById,
  type AuthUser,
  type FurnitureCategory,
  type TreeSpecies,
  type TreeSpeciesId,
} from '../shared/catalog.ts';
import { resolveRoleBadgeLabel } from '../shared/admin.ts';
import type { AuthMode } from './AuthModal.tsx';
import type { AdminWorkspaceTab } from './AdminPanel.tsx';
import type { SellerWorkspaceTab } from './SellerCenter.tsx';
import { BrandLogo } from './BrandLogo.tsx';
import { UserAvatar } from './UserAvatar.tsx';

interface HeaderProps {
  cartCount: number;
  unreadNotifications: number;
  user: AuthUser | null;
  workspaceMode: 'storefront' | 'seller' | 'admin';
  sellerTab: SellerWorkspaceTab;
  adminTab: AdminWorkspaceTab;
  activeNav: string;
  activeCategory?: FurnitureCategory;
  activeSpeciesId?: TreeSpeciesId;
  treeSpecies?: TreeSpecies[];
  mobileMenuOpen: boolean;
  onMobileMenuOpenChange: (open: boolean) => void;
  onOpenCart: () => void;
  onOpenOrders: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: (mode: AuthMode) => void;
  onLogout: () => void;
  onSelectCategoryLink: (sectionId: string, category?: string, navKey?: string) => void;
  onOpenSellerCenter: (tab?: SellerWorkspaceTab) => void;
  onOpenAdminPanel: (tab?: AdminWorkspaceTab) => void;
}

export function Header({
  cartCount,
  unreadNotifications,
  user,
  workspaceMode,
  sellerTab,
  adminTab,
  activeNav,
  activeCategory = 'All',
  activeSpeciesId = 'narra',
  treeSpecies = TREE_SPECIES,
  mobileMenuOpen,
  onMobileMenuOpenChange,
  onOpenCart,
  onOpenOrders,
  onOpenNotifications,
  onOpenAuth,
  onLogout,
  onSelectCategoryLink,
  onOpenSellerCenter,
  onOpenAdminPanel,
}: HeaderProps) {
  const firstName = user?.fullName.trim().split(/\s+/)[0] || 'Account';
  const isSeller = user?.role === 'seller';
  const isAdmin = user?.role === 'admin';
  const inSellerWorkspace = workspaceMode === 'seller' && isSeller;
  const inAdminWorkspace = workspaceMode === 'admin' && isAdmin;
  const roleBadgeLabel = user ? resolveRoleBadgeLabel(user.role) : null;
  const roleBadgeClass =
    user?.role === 'admin'
      ? 'bg-[#C85A2A] text-[#F7F3EA]'
      : user?.role === 'seller'
        ? 'bg-[#4F2117] text-[#F7F3EA]'
        : 'border border-[#241714]/20 bg-[#FBF8F1] text-[#241714]';
  const activeSpecies = getSpeciesById(activeSpeciesId, treeSpecies);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMobileMenuOpenChange(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [mobileMenuOpen, onMobileMenuOpenChange]);

  const navItems: Array<{
    key: string;
    label: string;
    hint: string;
    action: () => void;
  }> = inAdminWorkspace
    ? [
        {
          key: 'admin-orders',
          label: 'Orders',
          hint: 'Manage all platform orders & dispatch',
          action: () => onOpenAdminPanel('orders'),
        },
        {
          key: 'admin-products',
          label: 'Listings',
          hint: 'Moderate workshop furniture',
          action: () => onOpenAdminPanel('products'),
        },
        {
          key: 'admin-species',
          label: 'Species',
          hint: 'Curate tree species registry',
          action: () => onOpenAdminPanel('species'),
        },
        {
          key: 'admin-users',
          label: 'Users',
          hint: 'Promote & manage roles',
          action: () => onOpenAdminPanel('users'),
        },
        {
          key: 'storefront-preview',
          label: 'Storefront',
          hint: 'View live customer catalog',
          action: () => onSelectCategoryLink('top', undefined, 'catalog'),
        },
      ]
    : inSellerWorkspace
      ? [
          {
            key: 'seller-orders',
            label: 'Orders & Shipments',
            hint: 'Update couriers & tracking',
            action: () => onOpenSellerCenter('orders'),
          },
          {
            key: 'seller-products',
            label: 'Products & Inventory',
            hint: 'Add & edit furniture listings',
            action: () => onOpenSellerCenter('products'),
          },
          {
            key: 'seller-species',
            label: 'Timber & AI',
            hint: 'AI species verification registry',
            action: () => onOpenSellerCenter('species'),
          },
          {
            key: 'storefront-preview',
            label: 'Storefront',
            hint: 'View live customer catalog',
            action: () => onSelectCategoryLink('top', undefined, 'catalog'),
          },
        ]
      : [
          {
            key: 'stage',
            label: '3D Stage',
            hint: 'Scroll-scrubbed joinery studio',
            action: () => onSelectCategoryLink('top', undefined, 'stage'),
          },
          {
            key: 'catalog',
            label: 'Collection',
            hint: 'Browse all timber pieces',
            action: () => onSelectCategoryLink('catalog', 'All', 'catalog'),
          },
          {
            key: 'species',
            label: 'Species',
            hint: `${treeSpecies.length} verified hardwoods`,
            action: () => onSelectCategoryLink('species-guide', undefined, 'species'),
          },
          {
            key: 'orders',
            label: 'Orders',
            hint: 'Track live deliveries',
            action: () => onOpenOrders(),
          },
          {
            key: 'seller',
            label: 'Seller Center',
            hint: 'Manage listings & AI timber',
            action: () => onOpenSellerCenter('orders'),
          },
          ...(isAdmin
            ? [
                {
                  key: 'admin-panel',
                  label: 'Admin Panel',
                  hint: 'Full marketplace controls',
                  action: () => onOpenAdminPanel('orders'),
                },
              ]
            : []),
        ];

  const isNavItemActive = (key: string) =>
    inAdminWorkspace
      ? (adminTab === 'orders' && key === 'admin-orders') ||
        (adminTab === 'products' && key === 'admin-products') ||
        (adminTab === 'species' && key === 'admin-species') ||
        (adminTab === 'users' && key === 'admin-users')
      : inSellerWorkspace
        ? (sellerTab === 'orders' && key === 'seller-orders') ||
          (sellerTab === 'products' && key === 'seller-products') ||
          (sellerTab === 'species' && key === 'seller-species')
        : workspaceMode === 'seller'
          ? key === 'seller'
          : activeNav === key ||
            (key === 'catalog' && (activeNav === 'chairs-tables' || activeNav === 'beds-sofas'));

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-black/10 bg-[#F7F3EB]/95 backdrop-blur-md">
        <nav
          aria-label="Primary navigation"
          className="mx-auto flex h-full max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8"
        >
          {/* Zone 1: Floating Atelier Woodcut Seal + Typography Lockup */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              if (isAdmin && inAdminWorkspace) {
                onOpenAdminPanel('orders');
              } else if (isSeller) {
                onOpenSellerCenter('orders');
              } else {
                onSelectCategoryLink('top', undefined, 'stage');
              }
            }}
            className="group inline-flex shrink-0 items-center gap-2 text-[#241714] whitespace-nowrap sm:gap-2.5"
          >
            <BrandLogo variant="header" />
            <span className="leading-none">
              <span className="block font-display text-base font-semibold tracking-tight text-[#241714] sm:text-xl">
                FurniCart
              </span>
              <span className="mt-0.5 hidden font-mono text-[9px] font-semibold tracking-[0.2em] text-[#4F2117] uppercase md:block">
                {inAdminWorkspace
                  ? 'Admin Panel'
                  : inSellerWorkspace
                    ? 'Seller Center'
                    : 'Since 2026'}
              </span>
            </span>
          </a>

          {/* Zone 2: Clean Single-Line Navigation Links (Desktop) */}
          <div className="hidden items-center gap-5 text-[11px] font-medium tracking-[0.12em] text-[#241714]/75 uppercase lg:flex xl:gap-7">
            {navItems.map((item) => {
              const isActive = isNavItemActive(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.action}
                  className={`relative shrink-0 py-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'font-semibold text-[#241714]'
                      : 'text-[#241714]/68 hover:text-[#4F2117]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#4F2117] transition-all duration-300 ${
                      isActive ? 'scale-x-100 opacity-100' : 'scale-x-0 opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Zone 3: Active Species Pill + Notifications + Auth + Cart/Seller + Mobile Toggle */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {!inSellerWorkspace && !inAdminWorkspace && (
              <button
                type="button"
                onClick={() => onSelectCategoryLink('species-guide', undefined, 'species')}
                title={`Active 3D Timber: ${activeSpecies.name}`}
                className="hidden items-center gap-2 rounded-full border border-[#4F2117]/16 bg-[#EFE7D8]/70 px-3 py-1.5 text-xs text-[#241714] transition-colors hover:border-[#4F2117]/40 hover:bg-[#EFE7D8] xl:inline-flex cursor-pointer"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full border border-[#241714]/25"
                  style={{ backgroundColor: activeSpecies.toneHex }}
                  aria-hidden="true"
                />
                <span className="font-mono text-[11px] uppercase tracking-wider">
                  {activeSpecies.name}
                </span>
              </button>
            )}

            {/* Notification Bell */}
            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={`Open notifications${unreadNotifications > 0 ? ` (${unreadNotifications} unread)` : ''}`}
              className="relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#241714]/15 bg-[#FBF8F1] text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] sm:h-9 sm:w-9 cursor-pointer"
            >
              <Bell className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
              {unreadNotifications > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-[#4F2117] px-1 font-mono text-[10px] font-bold leading-4 text-[#F7F3EA] tabular-nums">
                  {unreadNotifications > 9 ? '9+' : unreadNotifications}
                </span>
              )}
            </button>

            {/* Auth Controls (Desktop sm+) */}
            {user ? (
              <div className="hidden items-center gap-1.5 sm:flex">
                <span
                  title={`${user.fullName} · ${roleBadgeLabel} · ${user.email}`}
                  data-testid="header-user-pill"
                  className="inline-flex max-w-64 items-center gap-2 rounded-full border border-[#241714]/14 bg-[#EFE7D8] py-1 pl-1.5 pr-2 text-xs font-semibold text-[#241714] whitespace-nowrap"
                >
                  <UserAvatar
                    src={user.avatarUrl}
                    fullName={user.fullName}
                    sizeClass="h-6 w-6 text-[10px]"
                  />
                  <span className="truncate">{user.fullName}</span>
                  {roleBadgeLabel && (
                    <span
                      data-testid="header-role-badge"
                      className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${roleBadgeClass}`}
                    >
                      {roleBadgeLabel}
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Sign out"
                  title="Sign out"
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[#241714]/16 bg-[#FBF8F1] px-3 text-xs font-semibold text-[#241714]/85 transition-colors hover:border-[#4F2117] hover:text-[#4F2117] whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-1 sm:flex">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold text-[#241714] transition-colors hover:text-[#4F2117] whitespace-nowrap cursor-pointer"
                >
                  Log In
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="shrink-0 rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-3.5 py-1.5 text-xs font-semibold text-[#241714] transition-colors hover:border-[#4F2117] hover:text-[#4F2117] whitespace-nowrap cursor-pointer"
                >
                  Sign Up
                </button>
              </div>
            )}

            {/* Compact Mobile Account Trigger (<sm) */}
            {user ? (
              <button
                type="button"
                onClick={() => onMobileMenuOpenChange(true)}
                aria-label={`Open account menu for ${user.fullName}`}
                className="inline-flex h-8 max-w-24 items-center gap-1 rounded-full border border-[#241714]/14 bg-[#EFE7D8] py-1 pl-1 pr-2 text-[11px] font-semibold text-[#241714] sm:hidden cursor-pointer"
              >
                <UserAvatar
                  src={user.avatarUrl}
                  fullName={user.fullName}
                  sizeClass="h-5 w-5 text-[9px]"
                />
                <span className="truncate">{firstName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                aria-label="Log in or sign up"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#241714]/14 bg-[#FBF8F1] text-[#241714] sm:hidden cursor-pointer"
              >
                <User className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {/* Cart Pill (Deep Mahogany) or Seller Center CTA */}
            {isSeller ? (
              workspaceMode === 'storefront' && (
                <button
                  type="button"
                  onClick={() => onOpenSellerCenter('orders')}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#4F2117] px-3 text-xs font-semibold text-[#F7F3EA] shadow-md shadow-[#4F2117]/20 transition-colors hover:bg-[#3B170F] whitespace-nowrap sm:h-9 sm:px-4 cursor-pointer"
                >
                  <Store className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xs:inline sm:inline">Seller Center</span>
                  <span className="xs:hidden sm:hidden">Seller</span>
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={onOpenCart}
                aria-label={`Open shopping cart with ${cartCount} items`}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#4F2117] px-2.5 text-xs font-semibold text-[#F7F3EA] shadow-md shadow-[#4F2117]/20 transition-all hover:bg-[#3B170F] active:scale-95 whitespace-nowrap sm:h-9 sm:gap-2 sm:px-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F2117]"
              >
                <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Cart</span>
                <span className="flex h-5 min-w-[18px] items-center justify-center rounded-full bg-[#F7F3EA] px-1 font-mono text-[10px] font-semibold text-[#241714] tabular-nums sm:min-w-[20px] sm:px-1.5 sm:text-[11px]">
                  {cartCount}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onMobileMenuOpenChange(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#241714]/15 bg-[#FBF8F1] text-[#241714] sm:h-9 sm:w-9 lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </nav>
      </header>

      {/* Slide-Over Mobile Navigation Drawer (<lg) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[60] flex justify-end bg-[#241714]/60 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) onMobileMenuOpenChange(false);
          }}
        >
          <aside className="atelier-drawer-enter flex h-full w-[86vw] max-w-sm flex-col border-l border-[#241714]/15 bg-[#F7F3EA] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#241714]/12 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <BrandLogo variant="compact" />
                <div>
                  <p className="font-display text-base font-semibold leading-none text-[#241714]">
                    FurniCart
                  </p>
                  <p className="mt-0.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-[#4F2117] uppercase">
                    {inAdminWorkspace
                      ? 'Admin Panel'
                      : inSellerWorkspace
                        ? 'Seller Center'
                        : 'Navigation'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onMobileMenuOpenChange(false)}
                aria-label="Close mobile menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#241714]/15 bg-[#FBF8F1] text-[#241714] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {/* Account Card */}
              <div className="rounded-2xl border border-[#241714]/12 bg-[#EFE7D8] p-4">
                {user ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <UserAvatar
                        src={user.avatarUrl}
                        fullName={user.fullName}
                        sizeClass="h-10 w-10 text-xs"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {roleBadgeLabel && (
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold tracking-wider uppercase ${roleBadgeClass}`}
                            >
                              {roleBadgeLabel}
                            </span>
                          )}
                          {isSeller && user.shopName && (
                            <span className="truncate font-mono text-[10px] text-[#4F2117]">
                              {user.shopName}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 truncate text-sm font-semibold text-[#241714]">
                          {user.fullName}
                        </p>
                        <p className="truncate font-mono text-[11px] text-[#241714]/65">
                          {user.email}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onMobileMenuOpenChange(false);
                        onLogout();
                      }}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-3.5 py-2 text-xs font-semibold text-[#4F2117] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-medium text-[#241714]/80">
                      Sign in with email verification to save orders, leave reviews, or sell pieces.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onMobileMenuOpenChange(false);
                          onOpenAuth('login');
                        }}
                        className="min-h-[44px] rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] cursor-pointer"
                      >
                        Log In
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onMobileMenuOpenChange(false);
                          onOpenAuth('signup');
                        }}
                        className="min-h-[44px] rounded-full bg-[#4F2117] px-4 py-2 text-xs font-semibold text-[#F7F3EA] cursor-pointer"
                      >
                        Sign Up
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Primary Links */}
              <nav aria-label="Drawer navigation links" className="mt-5 space-y-1.5">
                {navItems.map((item) => {
                  const active = isNavItemActive(item.key);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        onMobileMenuOpenChange(false);
                        item.action();
                      }}
                      className={`flex min-h-[52px] w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#4F2117]/40 bg-[#EFE3DC] text-[#241714]'
                          : 'border-[#241714]/10 bg-[#FBF8F1] text-[#241714] hover:border-[#4F2117]/40'
                      }`}
                    >
                      <div>
                        <p
                          className={`text-sm ${
                            active ? 'font-semibold text-[#4F2117]' : 'font-semibold text-[#241714]'
                          }`}
                        >
                          {item.label}
                        </p>
                        <p className="text-[11px] text-[#241714]/65">{item.hint}</p>
                      </div>
                      <ChevronRight
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-[#4F2117]' : 'text-[#241714]/55'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </nav>

              {/* Quick Category Shortcuts when browsing storefront */}
              {!inSellerWorkspace && !inAdminWorkspace && (
                <div className="mt-6 border-t border-[#241714]/12 pt-4">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#241714]/60 uppercase">
                    Browse by Category
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {CATEGORIES.map((cat) => {
                      const selected = activeCategory === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            onMobileMenuOpenChange(false);
                            onSelectCategoryLink(
                              'featured-collection',
                              cat,
                              cat === 'Chairs' || cat === 'Tables'
                                ? 'chairs-tables'
                                : cat === 'Beds' || cat === 'Sofas'
                                  ? 'beds-sofas'
                                  : 'catalog'
                            );
                          }}
                          className={`min-h-[40px] rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            selected
                              ? 'border-[#4F2117] bg-[#4F2117] text-[#F7F3EA]'
                              : 'border-[#241714]/14 bg-[#FBF8F1] text-[#241714]'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Quick Action Footer */}
            <div className="grid grid-cols-2 gap-2.5 border-t border-[#241714]/12 bg-[#EFE7D8] px-5 py-3.5">
              <button
                type="button"
                onClick={() => {
                  onMobileMenuOpenChange(false);
                  onOpenNotifications();
                }}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border border-[#241714]/15 bg-[#FBF8F1] px-3 text-xs font-semibold text-[#241714] cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5 text-[#4F2117]" aria-hidden="true" />
                <span>Alerts ({unreadNotifications})</span>
              </button>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => {
                    onMobileMenuOpenChange(false);
                    onOpenAdminPanel('orders');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#C85A2A] px-3 text-xs font-semibold text-[#F7F3EA] cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin Panel</span>
                </button>
              ) : isSeller ? (
                <button
                  type="button"
                  onClick={() => {
                    onMobileMenuOpenChange(false);
                    onOpenSellerCenter('orders');
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#241714] px-3 text-xs font-semibold text-[#F7F3EA] cursor-pointer"
                >
                  <Trees className="h-3.5 w-3.5 text-[#C59A8B]" aria-hidden="true" />
                  <span>Workspace</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onMobileMenuOpenChange(false);
                    onOpenOrders();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full bg-[#241714] px-3 text-xs font-semibold text-[#F7F3EA] cursor-pointer"
                >
                  <Package className="h-3.5 w-3.5 text-[#C59A8B]" aria-hidden="true" />
                  <span>Track Order</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
