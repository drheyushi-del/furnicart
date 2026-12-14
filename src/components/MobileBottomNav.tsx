import { LayoutGrid, Package, ShoppingBag, Store, Trees, Truck, Users } from 'lucide-react';
import type { AuthUser } from '../shared/catalog.ts';
import type { AdminWorkspaceTab } from './AdminPanel.tsx';
import type { SellerWorkspaceTab } from './SellerCenter.tsx';

interface MobileBottomNavProps {
  user: AuthUser | null;
  workspaceMode: 'storefront' | 'seller' | 'admin';
  sellerTab: SellerWorkspaceTab;
  adminTab: AdminWorkspaceTab;
  activeNav: string;
  ordersOpen: boolean;
  onNavigateCatalog: () => void;
  onNavigateSpecies: () => void;
  onOpenOrders: () => void;
  onOpenSellerCenter: (tab?: SellerWorkspaceTab) => void;
  onOpenAdminPanel: (tab?: AdminWorkspaceTab) => void;
  onBackToStorefront: () => void;
  onOpenMenu: () => void;
}

export function MobileBottomNav({
  user,
  workspaceMode,
  sellerTab,
  adminTab,
  activeNav,
  ordersOpen,
  onNavigateCatalog,
  onNavigateSpecies,
  onOpenOrders,
  onOpenSellerCenter,
  onOpenAdminPanel,
  onBackToStorefront,
}: MobileBottomNavProps) {
  const isSeller = user?.role === 'seller';
  const isAdmin = user?.role === 'admin';
  const inSellerWorkspace = workspaceMode === 'seller' && isSeller;
  const inAdminWorkspace = workspaceMode === 'admin' && isAdmin;

  if (inAdminWorkspace) {
    const items = [
      {
        key: 'admin-orders',
        label: 'Orders',
        icon: Truck,
        active: adminTab === 'orders',
        onClick: () => onOpenAdminPanel('orders'),
      },
      {
        key: 'admin-products',
        label: 'Listings',
        icon: Package,
        active: adminTab === 'products',
        onClick: () => onOpenAdminPanel('products'),
      },
      {
        key: 'admin-species',
        label: 'Species',
        icon: Trees,
        active: adminTab === 'species',
        onClick: () => onOpenAdminPanel('species'),
      },
      {
        key: 'admin-users',
        label: 'Users',
        icon: Users,
        active: adminTab === 'users',
        onClick: () => onOpenAdminPanel('users'),
      },
    ];

    return (
      <nav
        aria-label="Mobile admin navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#241714]/14 bg-[#F7F3EA] lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid h-14 grid-cols-4 items-center px-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-current={item.active ? 'page' : undefined}
                className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  item.active ? 'font-semibold text-[#C85A2A]' : 'text-[#241714]/68 hover:text-[#241714]'
                }`}
              >
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-[#C85A2A]"
                  />
                )}
                <Icon className="h-5 w-5" strokeWidth={item.active ? 2.25 : 1.8} aria-hidden="true" />
                <span className="leading-none tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  if (inSellerWorkspace) {
    const items = [
      {
        key: 'seller-orders',
        label: 'Shipments',
        icon: Truck,
        active: sellerTab === 'orders',
        onClick: () => onOpenSellerCenter('orders'),
      },
      {
        key: 'seller-products',
        label: 'Listings',
        icon: Package,
        active: sellerTab === 'products',
        onClick: () => onOpenSellerCenter('products'),
      },
      {
        key: 'seller-species',
        label: 'Woods & AI',
        icon: Trees,
        active: sellerTab === 'species',
        onClick: () => onOpenSellerCenter('species'),
      },
      {
        key: 'storefront',
        label: 'Storefront',
        icon: ShoppingBag,
        active: false,
        onClick: onBackToStorefront,
      },
    ];

    return (
      <nav
        aria-label="Mobile seller navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#241714]/14 bg-[#F7F3EA] lg:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div className="grid h-14 grid-cols-4 items-center px-1">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                onClick={item.onClick}
                aria-current={item.active ? 'page' : undefined}
                className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  item.active ? 'font-semibold text-[#4F2117]' : 'text-[#241714]/68 hover:text-[#241714]'
                }`}
              >
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-[#4F2117]"
                  />
                )}
                <Icon className="h-5 w-5" strokeWidth={item.active ? 2.25 : 1.8} aria-hidden="true" />
                <span className="leading-none tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  const storefrontItems = [
    {
      key: 'catalog',
      label: 'Shop',
      icon: LayoutGrid,
      active:
        !ordersOpen &&
        workspaceMode === 'storefront' &&
        (activeNav === 'catalog' || activeNav === 'chairs-tables' || activeNav === 'beds-sofas'),
      onClick: onNavigateCatalog,
    },
    {
      key: 'species',
      label: 'Woods',
      icon: Trees,
      active: !ordersOpen && workspaceMode === 'storefront' && activeNav === 'species',
      onClick: onNavigateSpecies,
    },
    {
      key: 'orders',
      label: 'Orders',
      icon: Package,
      active: ordersOpen,
      onClick: onOpenOrders,
    },
    {
      key: 'seller',
      label: 'Seller',
      icon: Store,
      active: workspaceMode === 'seller',
      onClick: () => onOpenSellerCenter('orders'),
    },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#241714]/14 bg-[#F7F3EA] lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="grid h-14 grid-cols-4 items-center px-1">
        {storefrontItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              aria-current={item.active ? 'page' : undefined}
              className={`relative flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                item.active ? 'font-semibold text-[#4F2117]' : 'text-[#241714]/68 hover:text-[#241714]'
              }`}
            >
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-0.5 w-8 rounded-full bg-[#4F2117]"
                />
              )}
              <Icon className="h-5 w-5" strokeWidth={item.active ? 2.25 : 1.8} aria-hidden="true" />
              <span className="leading-none tracking-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
