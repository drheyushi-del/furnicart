import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Check,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  Trees,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_ORDER_STATUSES,
  CATEGORIES,
  PH_COURIERS,
  TREE_SPECIES,
  deriveGrainHexFromTone,
  formatPeso,
  getSpeciesById,
  isSampleDisplayProduct,
  normalizeHexColor,
  validateSellerProductInput,
  validateShipmentUpdateInput,
  type AuthUser,
  type FurnitureCategory,
  type FurnitureProduct,
  type OrderFulfillmentStatus,
  type OrderRecord,
  type TreeSpecies,
  type TreeSpeciesId,
  type UserRole,
} from '../shared/catalog.ts';
import {
  computeAdminKpis,
  filterAdminOrders,
  filterAdminProducts,
  validateAdminSpeciesInput,
  type AdminKpis,
} from '../shared/admin.ts';
import { ProductVisual } from './ProductVisual.tsx';
import { UserAvatar } from './UserAvatar.tsx';

export type AdminWorkspaceTab = 'orders' | 'products' | 'species' | 'users';

interface AdminPanelProps {
  user: AuthUser | null;
  authToken: string | null;
  activeTab: AdminWorkspaceTab;
  onChangeTab: (tab: AdminWorkspaceTab) => void;
  onBackToStorefront: () => void;
  onSpeciesUpdated: (allSpecies: TreeSpecies[]) => void;
  onCatalogMutated: (mutatedProduct?: FurnitureProduct, deletedProductId?: string) => void;
  onSelfUserUpdated: (updatedUser: AuthUser) => void;
  onNotifyToast: (message: string) => void;
}

const PRODUCT_CATEGORIES = CATEGORIES.filter(
  (c): c is Exclude<FurnitureCategory, 'All'> => c !== 'All'
);

const STATUS_BADGE_STYLES: Record<OrderFulfillmentStatus, string> = {
  Confirmed: 'border-[#241714]/20 bg-[#EFE7D8] text-[#241714]',
  'Preparing Timber': 'border-[#C85A2A]/35 bg-[#C85A2A]/12 text-[#8E3914]',
  'Packed for Freight': 'border-[#4F2117]/30 bg-[#4F2117]/10 text-[#4F2117]',
  'In Transit': 'border-[#C85A2A]/45 bg-[#C85A2A]/18 text-[#7C3010]',
  'Out for Delivery': 'border-[#C85A2A]/60 bg-[#C85A2A] text-[#F7F3EA]',
  Delivered: 'border-[#2E5A36]/30 bg-[#2E5A36]/12 text-[#214628]',
  Cancelled: 'border-[#9e3b2b]/40 bg-[#9e3b2b]/12 text-[#9e3b2b]',
};

const ROLE_BADGE_STYLES: Record<UserRole, string> = {
  admin: 'border-[#C85A2A] bg-[#C85A2A] text-[#F7F3EA]',
  seller: 'border-[#4F2117] bg-[#4F2117] text-[#F7F3EA]',
  customer: 'border-[#241714]/20 bg-[#EFE7D8] text-[#241714]',
};

export function AdminPanel({
  user,
  authToken,
  activeTab,
  onChangeTab,
  onBackToStorefront,
  onSpeciesUpdated,
  onCatalogMutated,
  onSelfUserUpdated,
  onNotifyToast,
}: AdminPanelProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<FurnitureProduct[]>([]);
  const [speciesList, setSpeciesList] = useState<TreeSpecies[]>(TREE_SPECIES);
  const [users, setUsers] = useState<AuthUser[]>([]);
  const [kpis, setKpis] = useState<AdminKpis>(() =>
    computeAdminKpis([], [], TREE_SPECIES, [])
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  // Tab 1: Orders & Dispatch
  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<OrderFulfillmentStatus | 'All'>('All');
  const [editingOrder, setEditingOrder] = useState<OrderRecord | null>(null);
  const [ordStatus, setOrdStatus] = useState<OrderFulfillmentStatus>('Confirmed');
  const [ordCourier, setOrdCourier] = useState<string>(PH_COURIERS[0]);
  const [ordTracking, setOrdTracking] = useState('');
  const [ordLocation, setOrdLocation] = useState('');
  const [ordEta, setOrdEta] = useState('');
  const [ordNote, setOrdNote] = useState('');
  const [ordErrors, setOrdErrors] = useState<Record<string, string>>({});
  const [ordSaving, setOrdSaving] = useState(false);
  const [cancelConfirmOrder, setCancelConfirmOrder] = useState<OrderRecord | null>(null);
  const [cancellingOrderNum, setCancellingOrderNum] = useState<string | null>(null);

  // Tab 2: Marketplace Listings
  const [productQuery, setProductQuery] = useState('');
  const [showShowcaseRows, setShowShowcaseRows] = useState(false);
  const [editingProduct, setEditingProduct] = useState<FurnitureProduct | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState<Exclude<FurnitureCategory, 'All'>>('Chairs');
  const [prodPrice, setProdPrice] = useState('');
  const [prodStock, setProdStock] = useState('');
  const [prodDimensions, setProdDimensions] = useState('');
  const [prodWeight, setProdWeight] = useState('');
  const [prodLeadTime, setProdLeadTime] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodSpecies, setProdSpecies] = useState<TreeSpeciesId[]>([]);
  const [prodDefaultSpecies, setProdDefaultSpecies] = useState<TreeSpeciesId>('narra');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const [prodErrors, setProdErrors] = useState<Record<string, string>>({});
  const [prodSaving, setProdSaving] = useState(false);
  const [deleteConfirmProduct, setDeleteConfirmProduct] = useState<FurnitureProduct | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);

  // Tab 3: Tree Species Registry
  const [speciesQuery, setSpeciesQuery] = useState('');
  const [speciesModalOpen, setSpeciesModalOpen] = useState(false);
  const [editingSpecies, setEditingSpecies] = useState<TreeSpecies | null>(null);
  const [spName, setSpName] = useState('');
  const [spBotanical, setSpBotanical] = useState('');
  const [spOrigin, setSpOrigin] = useState('');
  const [spToneHex, setSpToneHex] = useState('#A64B2A');
  const [spHardness, setSpHardness] = useState('1250');
  const [spMultiplier, setSpMultiplier] = useState('1.15');
  const [spGrainNote, setSpGrainNote] = useState('');
  const [spErrors, setSpErrors] = useState<Record<string, string>>({});
  const [spSaving, setSpSaving] = useState(false);
  const [deleteConfirmSpecies, setDeleteConfirmSpecies] = useState<TreeSpecies | null>(null);
  const [deletingSpeciesId, setDeletingSpeciesId] = useState<string | null>(null);

  // Tab 4: Users & Roles
  const [userQuery, setUserQuery] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<UserRole | 'All'>('All');
  const [roleDrafts, setRoleDrafts] = useState<
    Record<string, { role: UserRole; shopName: string }>
  >({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [userError, setUserError] = useState('');

  const isAdmin = user?.role === 'admin' && Boolean(authToken);

  const fetchOverview = useCallback(async () => {
    if (!authToken || user?.role !== 'admin') return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = (await res.json()) as {
        kpis?: AdminKpis;
        orders?: OrderRecord[];
        products?: FurnitureProduct[];
        species?: TreeSpecies[];
        users?: AuthUser[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(data.error ?? 'Could not load Admin Control Panel data.');
        return;
      }
      const nextOrders = data.orders ?? [];
      const nextProducts = data.products ?? [];
      const nextSpecies = data.species ?? TREE_SPECIES;
      const nextUsers = data.users ?? [];
      setOrders(nextOrders);
      setProducts(nextProducts);
      setSpeciesList(nextSpecies);
      setUsers(nextUsers);
      setKpis(data.kpis ?? computeAdminKpis(nextOrders, nextProducts, nextSpecies, nextUsers));

      const drafts: Record<string, { role: UserRole; shopName: string }> = {};
      for (const u of nextUsers) {
        drafts[u.id] = {
          role: u.role,
          shopName: u.shopName ?? '',
        };
      }
      setRoleDrafts(drafts);
    } catch {
      setLoadError('Unable to reach the Admin Control Panel service.');
    } finally {
      setLoading(false);
    }
  }, [authToken, user?.role]);

  useEffect(() => {
    if (isAdmin) {
      void fetchOverview();
    }
  }, [isAdmin, fetchOverview]);

  const filteredOrders = useMemo(
    () => filterAdminOrders(orders, orderQuery, orderStatusFilter),
    [orders, orderQuery, orderStatusFilter]
  );

  const filteredProducts = useMemo(
    () => filterAdminProducts(products, productQuery, showShowcaseRows),
    [products, productQuery, showShowcaseRows]
  );

  const filteredSpecies = useMemo(() => {
    const q = speciesQuery.trim().toLowerCase();
    if (!q) return speciesList;
    return speciesList.filter((sp) =>
      `${sp.name} ${sp.botanical} ${sp.origin} ${sp.grainNote}`.toLowerCase().includes(q)
    );
  }, [speciesList, speciesQuery]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'All' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return `${u.fullName} ${u.email} ${u.shopName ?? ''} ${u.role}`
        .toLowerCase()
        .includes(q);
    });
  }, [users, userQuery, userRoleFilter]);

  if (!isAdmin) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <div className="atelier-card rounded-3xl p-8 text-center">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#4F2117] text-[#F7F3EA]">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-semibold text-[#241714]">
            Administrator Access Required
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#241714]/70">
            This Control Panel is restricted strictly to verified FurniCart administrator accounts.
          </p>
          <button
            type="button"
            onClick={onBackToStorefront}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#241714] px-6 py-2.5 text-sm font-semibold text-[#F7F3EA] hover:bg-[#4F2117] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Return to Storefront</span>
          </button>
        </div>
      </section>
    );
  }

  // Handlers — Orders
  const openOrderEditor = (order: OrderRecord) => {
    setEditingOrder(order);
    setOrdStatus(order.status);
    setOrdCourier(order.shipment.courier || PH_COURIERS[0]);
    setOrdTracking(order.shipment.trackingNumber);
    setOrdLocation(order.shipment.currentLocation);
    setOrdEta(order.shipment.estimatedDelivery);
    setOrdNote('');
    setOrdErrors({});
  };

  const handleSaveOrderDispatch = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingOrder || !authToken) return;
    const payload = {
      status: ordStatus,
      courier: ordCourier,
      trackingNumber: ordTracking,
      currentLocation: ordLocation,
      estimatedDelivery: ordEta || (ordStatus === 'Cancelled' ? 'Cancelled' : '3–5 business days'),
      note:
        ordNote.trim() ||
        (ordStatus === 'Cancelled'
          ? 'Order cancelled by FurniCart Administrator.'
          : `Order updated to ${ordStatus} by Administrator.`),
    };
    const validation = validateShipmentUpdateInput(payload, true);
    if (!validation.valid) {
      setOrdErrors(validation.errors);
      return;
    }

    setOrdSaving(true);
    setOrdErrors({});
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(editingOrder.orderNumber)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json()) as {
        orders?: OrderRecord[];
        kpis?: AdminKpis;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok) {
        setOrdErrors(data.errors ?? { submit: data.error ?? 'Could not update order.' });
        return;
      }
      if (data.orders) setOrders(data.orders);
      if (data.kpis) setKpis(data.kpis);
      setEditingOrder(null);
      onCatalogMutated();
      onNotifyToast(`Order ${editingOrder.orderNumber} updated to ${ordStatus}`);
    } catch {
      setOrdErrors({ submit: 'Network error while updating order.' });
    } finally {
      setOrdSaving(false);
    }
  };

  const handleConfirmCancelOrder = async () => {
    if (!cancelConfirmOrder || !authToken) return;
    setCancellingOrderNum(cancelConfirmOrder.orderNumber);
    try {
      const res = await fetch(
        `/api/admin/orders/${encodeURIComponent(cancelConfirmOrder.orderNumber)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            status: 'Cancelled',
            estimatedDelivery: 'Cancelled',
            note: 'Order cancelled by marketplace administrator.',
          }),
        }
      );
      const data = (await res.json()) as {
        orders?: OrderRecord[];
        kpis?: AdminKpis;
        error?: string;
      };
      if (!res.ok) {
        onNotifyToast(data.error ?? 'Could not cancel order.');
        return;
      }
      if (data.orders) setOrders(data.orders);
      if (data.kpis) setKpis(data.kpis);
      setCancelConfirmOrder(null);
      onCatalogMutated();
      onNotifyToast(`Order ${cancelConfirmOrder.orderNumber} cancelled`);
    } catch {
      onNotifyToast('Network error while cancelling order.');
    } finally {
      setCancellingOrderNum(null);
    }
  };

  // Handlers — Marketplace Products
  const openProductEditor = (product: FurnitureProduct) => {
    setEditingProduct(product);
    setProdName(product.name);
    setProdCategory(product.category);
    setProdPrice(String(product.basePrice));
    setProdStock(String(product.inStockCount));
    setProdDimensions(product.dimensions);
    setProdWeight(String(product.weightKg));
    setProdLeadTime(product.leadTime);
    setProdDescription(product.description);
    setProdSpecies(product.availableSpecies);
    setProdDefaultSpecies(product.defaultSpecies);
    setProdImageUrl(product.imageUrl ?? '');
    setProdErrors({});
  };

  const toggleProductSpecies = (spId: TreeSpeciesId) => {
    setProdSpecies((prev) => {
      const exists = prev.includes(spId);
      const next = exists ? prev.filter((id) => id !== spId) : [...prev, spId];
      if (next.length > 0 && !next.includes(prodDefaultSpecies)) {
        setProdDefaultSpecies(next[0]);
      }
      return next;
    });
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !authToken) return;
    const payload = {
      name: prodName,
      category: prodCategory,
      basePrice: Number(prodPrice),
      inStockCount: Number(prodStock),
      dimensions: prodDimensions,
      weightKg: Number(prodWeight),
      leadTime: prodLeadTime,
      description: prodDescription,
      availableSpecies: prodSpecies,
      defaultSpecies: prodDefaultSpecies,
      imageUrl: prodImageUrl.trim() ? prodImageUrl.trim() : null,
    };
    const validation = validateSellerProductInput(
      {
        ...payload,
        imageUrl: payload.imageUrl ?? undefined,
      },
      speciesList
    );
    if (!validation.valid) {
      setProdErrors(validation.errors);
      return;
    }

    setProdSaving(true);
    setProdErrors({});
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(editingProduct.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        product?: FurnitureProduct;
        products?: FurnitureProduct[];
        kpis?: AdminKpis;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok) {
        setProdErrors(data.errors ?? { submit: data.error ?? 'Could not update listing.' });
        return;
      }
      if (data.products) setProducts(data.products);
      if (data.kpis) setKpis(data.kpis);
      onCatalogMutated(data.product);
      setEditingProduct(null);
      onNotifyToast(`Updated "${prodName}"`);
    } catch {
      setProdErrors({ submit: 'Network error while saving listing.' });
    } finally {
      setProdSaving(false);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!deleteConfirmProduct || !authToken) return;
    setDeletingProductId(deleteConfirmProduct.id);
    try {
      const res = await fetch(
        `/api/admin/products/${encodeURIComponent(deleteConfirmProduct.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = (await res.json()) as {
        deletedProductId?: string;
        products?: FurnitureProduct[];
        kpis?: AdminKpis;
        error?: string;
      };
      if (!res.ok) {
        onNotifyToast(data.error ?? 'Could not remove listing.');
        return;
      }
      if (data.products) setProducts(data.products);
      if (data.kpis) setKpis(data.kpis);
      onCatalogMutated(undefined, deleteConfirmProduct.id);
      setDeleteConfirmProduct(null);
      onNotifyToast(`Removed "${deleteConfirmProduct.name}" from marketplace`);
    } catch {
      onNotifyToast('Network error while deleting listing.');
    } finally {
      setDeletingProductId(null);
    }
  };

  // Handlers — Tree Species Registry
  const openAddSpeciesModal = () => {
    setEditingSpecies(null);
    setSpName('');
    setSpBotanical('');
    setSpOrigin('Mindanao & Luzon, PH');
    setSpToneHex('#A64B2A');
    setSpHardness('1280');
    setSpMultiplier('1.15');
    setSpGrainNote('');
    setSpErrors({});
    setSpeciesModalOpen(true);
  };

  const openEditSpeciesModal = (sp: TreeSpecies) => {
    setEditingSpecies(sp);
    setSpName(sp.name);
    setSpBotanical(sp.botanical);
    setSpOrigin(sp.origin);
    setSpToneHex(sp.toneHex);
    setSpHardness(String(sp.hardnessLbf));
    setSpMultiplier(String(sp.priceMultiplier));
    setSpGrainNote(sp.grainNote);
    setSpErrors({});
    setSpeciesModalOpen(true);
  };

  const handleSaveSpecies = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    const normalizedTone = normalizeHexColor(spToneHex) ?? spToneHex;
    const payload = {
      name: spName,
      botanical: spBotanical,
      origin: spOrigin,
      toneHex: normalizedTone,
      grainHex: deriveGrainHexFromTone(normalizedTone),
      hardnessLbf: Number(spHardness),
      grainNote: spGrainNote,
      priceMultiplier: Number(spMultiplier),
    };
    const validation = validateAdminSpeciesInput(
      payload,
      speciesList,
      editingSpecies?.id
    );
    if (!validation.valid) {
      setSpErrors(validation.errors);
      return;
    }

    setSpSaving(true);
    setSpErrors({});
    try {
      const url = editingSpecies
        ? `/api/admin/species/${encodeURIComponent(editingSpecies.id)}`
        : '/api/admin/species';
      const res = await fetch(url, {
        method: editingSpecies ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        treeSpecies?: TreeSpecies[];
        kpis?: AdminKpis;
        error?: string;
        errors?: Record<string, string>;
      };
      if (!res.ok) {
        setSpErrors(data.errors ?? { submit: data.error ?? 'Could not save tree species.' });
        return;
      }
      if (data.treeSpecies) {
        setSpeciesList(data.treeSpecies);
        onSpeciesUpdated(data.treeSpecies);
      }
      if (data.kpis) setKpis(data.kpis);
      onCatalogMutated();
      setSpeciesModalOpen(false);
      onNotifyToast(
        editingSpecies
          ? `Updated tree species "${spName.trim()}"`
          : `Added "${spName.trim()}" to Tree Species Registry`
      );
    } catch {
      setSpErrors({ submit: 'Network error while saving tree species.' });
    } finally {
      setSpSaving(false);
    }
  };

  const handleConfirmDeleteSpecies = async () => {
    if (!deleteConfirmSpecies || !authToken) return;
    setDeletingSpeciesId(deleteConfirmSpecies.id);
    try {
      const res = await fetch(
        `/api/admin/species/${encodeURIComponent(deleteConfirmSpecies.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = (await res.json()) as {
        treeSpecies?: TreeSpecies[];
        products?: FurnitureProduct[];
        kpis?: AdminKpis;
        error?: string;
      };
      if (!res.ok) {
        onNotifyToast(data.error ?? 'Could not delete tree species.');
        return;
      }
      if (data.treeSpecies) {
        setSpeciesList(data.treeSpecies);
        onSpeciesUpdated(data.treeSpecies);
      }
      if (data.products) setProducts(data.products);
      if (data.kpis) setKpis(data.kpis);
      onCatalogMutated();
      setDeleteConfirmSpecies(null);
      onNotifyToast(`Removed "${deleteConfirmSpecies.name}" from Tree Species Registry`);
    } catch {
      onNotifyToast('Network error while deleting tree species.');
    } finally {
      setDeletingSpeciesId(null);
    }
  };

  // Handlers — Users & Roles
  const handleSaveUserRole = async (targetUser: AuthUser) => {
    if (!authToken) return;
    const draft = roleDrafts[targetUser.id] ?? {
      role: targetUser.role,
      shopName: targetUser.shopName ?? '',
    };
    setSavingUserId(targetUser.id);
    setUserError('');
    try {
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(targetUser.id)}/role`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            role: draft.role,
            shopName: draft.role === 'seller' ? draft.shopName : undefined,
          }),
        }
      );
      const data = (await res.json()) as {
        user?: AuthUser;
        users?: AuthUser[];
        kpis?: AdminKpis;
        error?: string;
      };
      if (!res.ok) {
        setUserError(data.error ?? 'Could not update account role.');
        return;
      }
      if (data.users) {
        setUsers(data.users);
        const nextDrafts: Record<string, { role: UserRole; shopName: string }> = {};
        for (const u of data.users) {
          nextDrafts[u.id] = { role: u.role, shopName: u.shopName ?? '' };
        }
        setRoleDrafts(nextDrafts);
      }
      if (data.kpis) setKpis(data.kpis);
      if (data.user && data.user.id === user?.id) {
        onSelfUserUpdated(data.user);
      }
      onNotifyToast(`Updated ${targetUser.fullName} to ${draft.role.toUpperCase()}`);
    } catch {
      setUserError('Network error while updating user role.');
    } finally {
      setSavingUserId(null);
    }
  };

  const tabs: Array<{
    key: AdminWorkspaceTab;
    label: string;
    count: number;
    icon: typeof Truck;
  }> = [
    { key: 'orders', label: 'All Orders & Dispatch', count: orders.length, icon: Truck },
    {
      key: 'products',
      label: 'Marketplace Listings',
      count: products.filter((p) => !isSampleDisplayProduct(p)).length,
      icon: Package,
    },
    { key: 'species', label: 'Tree Species Registry', count: speciesList.length, icon: Trees },
    { key: 'users', label: 'Users & Roles', count: users.length, icon: Users },
  ];

  const previewTone = normalizeHexColor(spToneHex) ?? '#A64B2A';
  const previewGrain = deriveGrainHexFromTone(previewTone);

  return (
    <section
      aria-label="Admin Control Panel"
      className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 lg:px-8"
    >
      {/* Top Control Header */}
      <div className="atelier-card rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-4 border-b border-[#241714]/12 pb-6 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C85A2A]/35 bg-[#C85A2A]/12 px-3 py-1 font-mono text-[11px] font-semibold tracking-[0.16em] text-[#9A3A10] uppercase">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Control Panel · Full Marketplace Oversight</span>
            </div>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-[#241714] sm:text-4xl">
              FurniCart Marketplace Command
            </h1>
            <p className="mt-1 text-sm text-[#241714]/70">
              Signed in as <strong className="text-[#241714]">{user?.fullName}</strong> ({user?.email}).
              Manage dispatch fulfillment, seller furniture listings, Philippine tree species, and user roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void fetchOverview()}
              disabled={loading}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] transition-colors hover:border-[#C85A2A] hover:text-[#9A3A10] cursor-pointer"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#241714] px-5 py-2 text-xs font-semibold text-[#F7F3EA] transition-colors hover:bg-[#4F2117] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Storefront</span>
            </button>
          </div>
        </div>

        {/* 5 Top KPI Summary Cards */}
        <div
          data-testid="admin-kpi-grid"
          className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-5"
        >
          <div className="rounded-2xl border border-[#241714]/14 bg-[#241714] p-4 text-[#F7F3EA]">
            <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#E68A5C] uppercase">
              Total Revenue (₱)
            </p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {formatPeso(kpis.totalRevenuePhp)}
            </p>
            <p className="mt-1 text-[11px] text-[#F7F3EA]/70">
              Excludes {kpis.cancelledOrdersCount} cancelled
            </p>
          </div>

          <div className="rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#4F2117] uppercase">
              Total Orders
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#241714] tabular-nums">
              {kpis.totalOrders}
            </p>
            <p className="mt-1 text-[11px] text-[#241714]/65">
              Across all workshops & buyers
            </p>
          </div>

          <div className="rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#4F2117] uppercase">
              Active Furniture Listings
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#241714] tabular-nums">
              {kpis.activeListingsCount}
            </p>
            <p className="mt-1 text-[11px] text-[#241714]/65">
              {kpis.totalSellerListingsCount} total seller listings
            </p>
          </div>

          <div className="rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#4F2117] uppercase">
              Registered Tree Species
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#241714] tabular-nums">
              {kpis.registeredSpeciesCount}
            </p>
            <p className="mt-1 text-[11px] text-[#241714]/65">
              Live in Timber Bar & Shop
            </p>
          </div>

          <div className="rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4">
            <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#4F2117] uppercase">
              Total Users
            </p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#241714] tabular-nums">
              {kpis.totalUsersCount}
            </p>
            <p className="mt-1 text-[11px] text-[#241714]/65">
              {kpis.adminsCount} {kpis.adminsCount === 1 ? 'admin' : 'admins'} · {kpis.sellersCount}{' '}
              {kpis.sellersCount === 1 ? 'seller' : 'sellers'}
            </p>
          </div>
        </div>

        {/* 4 Management Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Admin management sections"
          className="mt-6 flex flex-wrap gap-2 border-t border-[#241714]/12 pt-5"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeTab(tab.key)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[#C85A2A] bg-[#241714] text-[#F7F3EA] shadow-sm'
                    : 'border-[#241714]/14 bg-[#FBF8F1] text-[#241714]/80 hover:border-[#C85A2A]/60 hover:text-[#241714]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 ${active ? 'text-[#E68A5C]' : 'text-[#4F2117]'}`}
                  aria-hidden="true"
                />
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-2 py-0.5 font-mono text-[10px] tabular-nums ${
                    active ? 'bg-[#C85A2A] text-[#F7F3EA]' : 'bg-[#EFE7D8] text-[#241714]'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {loadError && (
        <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-[#9e3b2b]/35 bg-[#9e3b2b]/10 px-4 py-3 text-sm font-medium text-[#9e3b2b]">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{loadError}</span>
        </div>
      )}

      {/* TAB A: All Orders & Dispatch */}
      {activeTab === 'orders' && (
        <div className="mt-6 rounded-3xl border border-[#241714]/14 bg-[#EFE7D8]/75 p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#241714]">
                All Orders & Dispatch
              </h2>
              <p className="text-xs text-[#241714]/68">
                Search platform-wide orders, update shipping stages, or cancel orders.
              </p>
            </div>
            <div className="relative w-full lg:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/50"
                aria-hidden="true"
              />
              <input
                type="search"
                value={orderQuery}
                onChange={(e) => setOrderQuery(e.target.value)}
                placeholder="Search order #, customer, workshop..."
                aria-label="Search all marketplace orders"
                className="min-h-[42px] w-full rounded-full border border-[#241714]/16 bg-[#FBF8F1] py-2 pl-10 pr-4 text-sm text-[#241714] placeholder:text-[#241714]/45 focus:border-[#C85A2A] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {(['All', ...ALL_ORDER_STATUSES] as const).map((status) => {
              const selected = orderStatusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setOrderStatusFilter(status)}
                  className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#241714] bg-[#241714] text-[#F7F3EA]'
                      : 'border-[#241714]/14 bg-[#FBF8F1] text-[#241714]/75 hover:border-[#C85A2A]'
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] px-6 py-12 text-center">
              <Package className="mx-auto h-8 w-8 text-[#4F2117]/60" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold text-[#241714]">
                {orders.length === 0 ? 'No marketplace orders yet' : 'No matching orders found'}
              </p>
              <p className="mt-1 text-xs text-[#241714]/65">
                {orders.length === 0
                  ? 'Customer checkout orders will appear here across all verified workshops.'
                  : 'Try clearing your search or status filter.'}
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {filteredOrders.map((order) => (
                <article
                  key={order.orderNumber}
                  className="rounded-2xl border border-[#241714]/14 bg-[#FBF8F1] p-4 sm:p-5"
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-[#241714]/10 pb-3 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-[#241714]">
                          {order.orderNumber}
                        </span>
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            STATUS_BADGE_STYLES[order.status]
                          }`}
                        >
                          {order.status}
                        </span>
                        {order.sellerName && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#241714]/12 bg-[#EFE7D8] px-2.5 py-0.5 text-[11px] font-medium text-[#241714]">
                            <Store className="h-3 w-3 text-[#4F2117]" aria-hidden="true" />
                            <span>{order.sellerName}</span>
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[#241714]/70">
                        Customer: <strong className="text-[#241714]">{order.shipping.fullName}</strong> (
                        {order.shipping.email}) · {order.shipping.city}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mr-2 font-mono text-base font-bold text-[#241714] tabular-nums">
                        {formatPeso(order.quote.total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => openOrderEditor(order)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#241714] px-3.5 py-1.5 text-xs font-semibold text-[#F7F3EA] hover:bg-[#C85A2A] cursor-pointer"
                      >
                        <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Update Status</span>
                      </button>
                      {order.status !== 'Cancelled' && (
                        <button
                          type="button"
                          onClick={() => setCancelConfirmOrder(order)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#9e3b2b]/35 bg-[#FBF8F1] px-3.5 py-1.5 text-xs font-semibold text-[#9e3b2b] hover:bg-[#9e3b2b]/10 cursor-pointer"
                        >
                          <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Cancel</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-2">
                    <div className="space-y-1 text-[#241714]/80">
                      {order.quote.items.map((item) => (
                        <p key={`${order.orderNumber}:${item.productId}:${item.speciesId}`}>
                          {item.quantity}× <strong>{item.name}</strong> ({item.speciesName}) ·{' '}
                          <span className="font-mono">{formatPeso(item.lineTotal)}</span>
                        </p>
                      ))}
                    </div>
                    <div className="rounded-xl border border-[#241714]/10 bg-[#F7F3EA] p-3 text-[#241714]/80">
                      <p className="font-semibold text-[#241714]">
                        {order.shipment.courier} ·{' '}
                        <span className="font-mono">{order.shipment.trackingNumber}</span>
                      </p>
                      <p className="mt-0.5">
                        Hub: {order.shipment.currentLocation} · ETA {order.shipment.estimatedDelivery}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#241714]/60">
                        Payment: {order.paymentStatus} ({order.paymentSummary})
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB B: Marketplace Listings */}
      {activeTab === 'products' && (
        <div className="mt-6 rounded-3xl border border-[#241714]/14 bg-[#EFE7D8]/75 p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#241714]">
                Marketplace Listings
              </h2>
              <p className="text-xs text-[#241714]/68">
                Inspect workshop ownership and edit or remove any seller-published furniture listing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#241714] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showShowcaseRows}
                  onChange={(e) => setShowShowcaseRows(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#C85A2A]"
                />
                <span>Include studio showcase samples</span>
              </label>
              <div className="relative w-full sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/50"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="Search product, SKU, workshop..."
                  aria-label="Search marketplace listings"
                  className="min-h-[42px] w-full rounded-full border border-[#241714]/16 bg-[#FBF8F1] py-2 pl-10 pr-4 text-sm text-[#241714] placeholder:text-[#241714]/45 focus:border-[#C85A2A] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] px-6 py-12 text-center">
              <Store className="mx-auto h-8 w-8 text-[#4F2117]/60" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold text-[#241714]">
                No seller-uploaded listings match
              </p>
              <p className="mt-1 text-xs text-[#241714]/65">
                Seller furniture published via Seller Center appears here for moderation and stock checks.
              </p>
            </div>
          ) : (
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredProducts.map((product) => {
                const showcase = isSampleDisplayProduct(product);
                return (
                  <article
                    key={product.id}
                    className="flex gap-4 rounded-2xl border border-[#241714]/14 bg-[#FBF8F1] p-4"
                  >
                    <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-[#241714]/10 bg-[#EFE7D8]">
                      <ProductVisual
                        name={product.name}
                        imageUrl={product.imageUrl}
                        svgVariant={product.svgVariant}
                        species={getSpeciesById(product.defaultSpecies, speciesList)}
                        className="h-full w-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-semibold tracking-wider text-[#4F2117] uppercase">
                          {product.sku} · {product.category}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            showcase
                              ? 'bg-[#EFE7D8] text-[#241714]'
                              : product.inStockCount > 0
                                ? 'bg-[#2E5A36]/12 text-[#214628]'
                                : 'bg-[#9e3b2b]/12 text-[#9e3b2b]'
                          }`}
                        >
                          {showcase
                            ? 'Studio Showcase'
                            : product.inStockCount > 0
                              ? `${product.inStockCount} in stock`
                              : 'Out of Stock'}
                        </span>
                      </div>
                      <h3 className="mt-1 truncate font-display text-lg font-semibold text-[#241714]">
                        {product.name}
                      </h3>
                      <p className="text-xs text-[#241714]/70">
                        Workshop: <strong className="text-[#241714]">{product.sellerName || 'Studio'}</strong> · Base{' '}
                        <span className="font-mono font-semibold text-[#241714]">
                          {formatPeso(product.basePrice)}
                        </span>
                      </p>
                      <p className="mt-1 truncate text-[11px] text-[#241714]/60">
                        {product.dimensions} · {product.weightKg} kg · {product.leadTime}
                      </p>

                      {!showcase && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openProductEditor(product)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#241714]/18 bg-[#F7F3EA] px-3 py-1 text-xs font-semibold text-[#241714] hover:border-[#C85A2A] hover:text-[#9A3A10] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                            <span>Edit Listing</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmProduct(product)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-[#9e3b2b]/30 bg-[#FBF8F1] px-3 py-1 text-xs font-semibold text-[#9e3b2b] hover:bg-[#9e3b2b]/10 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB C: Tree Species Registry */}
      {activeTab === 'species' && (
        <div className="mt-6 rounded-3xl border border-[#241714]/14 bg-[#EFE7D8]/75 p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#241714]">
                Tree Species Registry
              </h2>
              <p className="text-xs text-[#241714]/68">
                Add, edit, or remove hardwood species, Janka hardness ratings, multipliers, and swatch colors.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/50"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={speciesQuery}
                  onChange={(e) => setSpeciesQuery(e.target.value)}
                  placeholder="Search species or origin..."
                  aria-label="Search tree species registry"
                  className="min-h-[42px] w-full rounded-full border border-[#241714]/16 bg-[#FBF8F1] py-2 pl-10 pr-4 text-sm text-[#241714] placeholder:text-[#241714]/45 focus:border-[#C85A2A] focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={openAddSpeciesModal}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-[#C85A2A] px-4 py-2 text-xs font-semibold text-[#F7F3EA] shadow-sm transition-colors hover:bg-[#A64419] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Tree Species</span>
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredSpecies.map((sp) => (
              <article
                key={sp.id}
                className="flex flex-col justify-between rounded-2xl border border-[#241714]/14 bg-[#FBF8F1] p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="relative inline-block h-10 w-10 shrink-0 rounded-full border border-[#241714]/20 shadow-inner"
                        style={{ backgroundColor: sp.toneHex }}
                      >
                        <span
                          className="absolute inset-x-1.5 bottom-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: sp.grainHex }}
                        />
                      </span>
                      <div>
                        <h3 className="font-display text-lg font-semibold leading-tight text-[#241714]">
                          {sp.name}
                        </h3>
                        <p className="text-xs italic text-[#241714]/65">{sp.botanical}</p>
                      </div>
                    </div>
                    <span className="rounded-full border border-[#241714]/14 bg-[#EFE7D8] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#241714]">
                      {sp.priceMultiplier.toFixed(2)}×
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px] text-[#241714]/75">
                    <span>{sp.hardnessLbf.toLocaleString()} lbf Janka</span>
                    <span>·</span>
                    <span>{sp.toneHex}</span>
                    <span>·</span>
                    <span>{sp.origin}</span>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#241714]/75">
                    {sp.grainNote}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#241714]/10 pt-3">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#4F2117]">
                    {sp.addedByShopName ? sp.addedByShopName : sp.isCustom ? 'Custom Verified' : 'Native Base'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditSpeciesModal(sp)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#241714]/18 bg-[#F7F3EA] px-3 py-1 text-xs font-semibold text-[#241714] hover:border-[#C85A2A] cursor-pointer"
                    >
                      <Pencil className="h-3 w-3" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmSpecies(sp)}
                      disabled={speciesList.length <= 1}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full border border-[#9e3b2b]/30 bg-[#FBF8F1] px-3 py-1 text-xs font-semibold text-[#9e3b2b] hover:bg-[#9e3b2b]/10 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      {/* TAB D: Users & Roles */}
      {activeTab === 'users' && (
        <div className="mt-6 rounded-3xl border border-[#241714]/14 bg-[#EFE7D8]/75 p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#241714]">
                Users & Roles
              </h2>
              <p className="text-xs text-[#241714]/68">
                View all registered accounts and promote or demote users between customer, seller, and admin.
              </p>
            </div>
            <div className="relative w-full lg:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/50"
                aria-hidden="true"
              />
              <input
                type="search"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search name, email, workshop..."
                aria-label="Search registered users"
                className="min-h-[42px] w-full rounded-full border border-[#241714]/16 bg-[#FBF8F1] py-2 pl-10 pr-4 text-sm text-[#241714] placeholder:text-[#241714]/45 focus:border-[#C85A2A] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {(['All', 'admin', 'seller', 'customer'] as const).map((roleOption) => {
              const selected = userRoleFilter === roleOption;
              return (
                <button
                  key={roleOption}
                  type="button"
                  onClick={() => setUserRoleFilter(roleOption)}
                  className={`rounded-full border px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#241714] bg-[#241714] text-[#F7F3EA]'
                      : 'border-[#241714]/14 bg-[#FBF8F1] text-[#241714]/75 hover:border-[#C85A2A]'
                  }`}
                >
                  {roleOption}
                </button>
              );
            })}
          </div>

          {userError && (
            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#9e3b2b]/35 bg-[#9e3b2b]/10 px-4 py-2.5 text-xs font-semibold text-[#9e3b2b]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{userError}</span>
            </div>
          )}

          {filteredUsers.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] px-6 py-12 text-center">
              <Users className="mx-auto h-8 w-8 text-[#4F2117]/60" aria-hidden="true" />
              <p className="mt-3 font-display text-xl font-semibold text-[#241714]">
                No matching accounts
              </p>
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {filteredUsers.map((account) => {
                const draft = roleDrafts[account.id] ?? {
                  role: account.role,
                  shopName: account.shopName ?? '',
                };
                const changed =
                  draft.role !== account.role ||
                  (draft.role === 'seller' && draft.shopName.trim() !== (account.shopName ?? ''));
                const isSelf = account.id === user?.id;
                return (
                  <article
                    key={account.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#241714]/14 bg-[#FBF8F1] p-4 lg:flex-row lg:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        src={account.avatarUrl}
                        fullName={account.fullName}
                        sizeClass="h-10 w-10 text-xs"
                        fallbackClassName="bg-[#241714] text-[#F7F3EA]"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-semibold text-[#241714]">
                            {account.fullName}
                            {isSelf ? ' (You)' : ''}
                          </p>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              ROLE_BADGE_STYLES[account.role]
                            }`}
                          >
                            {account.role}
                          </span>
                        </div>
                        <p className="truncate font-mono text-xs text-[#241714]/65">
                          {account.email}
                          {account.shopName ? ` · Workshop: ${account.shopName}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Role for ${account.fullName}`}
                        value={draft.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as UserRole;
                          setRoleDrafts((prev) => ({
                            ...prev,
                            [account.id]: {
                              role: nextRole,
                              shopName:
                                prev[account.id]?.shopName ||
                                (nextRole === 'seller'
                                  ? `${account.fullName.split(/\s+/)[0] || 'Timber'} Workshop`
                                  : ''),
                            },
                          }));
                        }}
                        className="min-h-[38px] rounded-full border border-[#241714]/18 bg-[#F7F3EA] px-3 py-1.5 text-xs font-semibold text-[#241714] focus:border-[#C85A2A] focus:outline-none"
                      >
                        <option value="customer">Customer</option>
                        <option value="seller">Seller</option>
                        <option value="admin">Admin</option>
                      </select>

                      {draft.role === 'seller' && (
                        <input
                          type="text"
                          value={draft.shopName}
                          onChange={(e) =>
                            setRoleDrafts((prev) => ({
                              ...prev,
                              [account.id]: {
                                role: draft.role,
                                shopName: e.target.value,
                              },
                            }))
                          }
                          placeholder="Workshop name"
                          aria-label={`Workshop name for ${account.fullName}`}
                          className="min-h-[38px] w-44 rounded-full border border-[#241714]/18 bg-[#F7F3EA] px-3 py-1.5 text-xs text-[#241714] focus:border-[#C85A2A] focus:outline-none"
                        />
                      )}

                      <button
                        type="button"
                        disabled={!changed || savingUserId === account.id}
                        onClick={() => void handleSaveUserRole(account)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#241714] px-4 py-1.5 text-xs font-semibold text-[#F7F3EA] hover:bg-[#C85A2A] disabled:opacity-40 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{savingUserId === account.id ? 'Saving...' : 'Save Role'}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Modal: Order Dispatch & Status Editor */}
      {editingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241714]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Update order ${editingOrder.orderNumber}`}
        >
          <form
            onSubmit={handleSaveOrderDispatch}
            className="w-full max-w-lg rounded-3xl border border-[#241714]/15 bg-[#F7F3EA] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#241714]/10 pb-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C85A2A]">
                  Order Dispatch Control
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#241714]">
                  {editingOrder.orderNumber}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                aria-label="Close order editor"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#241714] hover:bg-[#EFE7D8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#241714]">
                  Order Status
                  <select
                    value={ordStatus}
                    onChange={(e) => setOrdStatus(e.target.value as OrderFulfillmentStatus)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  >
                    {ALL_ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#241714]">
                  Courier
                  <select
                    value={ordCourier}
                    onChange={(e) => setOrdCourier(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  >
                    {PH_COURIERS.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold text-[#241714]">
                  Tracking Number
                  <input
                    type="text"
                    value={ordTracking}
                    onChange={(e) => setOrdTracking(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 font-mono text-sm text-[#241714]"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#241714]">
                  Current Hub / Location
                  <input
                    type="text"
                    value={ordLocation}
                    onChange={(e) => setOrdLocation(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#241714]">
                  Estimated Delivery
                  <input
                    type="text"
                    value={ordEta}
                    onChange={(e) => setOrdEta(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-[#241714]">
                Dispatch Note
                <input
                  type="text"
                  value={ordNote}
                  onChange={(e) => setOrdNote(e.target.value)}
                  placeholder="Optional update note for buyer & workshop..."
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                />
              </label>

              {Object.values(ordErrors)[0] && (
                <p className="text-xs font-semibold text-[#9e3b2b]">
                  {Object.values(ordErrors)[0]}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] cursor-pointer"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={ordSaving}
                className="rounded-full bg-[#241714] px-5 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#C85A2A] cursor-pointer"
              >
                {ordSaving ? 'Updating...' : 'Save Order Update'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Order Cancel Modal */}
      {cancelConfirmOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241714]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm cancel order"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#241714]/15 bg-[#F7F3EA] p-6 shadow-2xl">
            <h3 className="font-display text-2xl font-semibold text-[#241714]">
              Cancel Order {cancelConfirmOrder.orderNumber}?
            </h3>
            <p className="mt-2 text-sm text-[#241714]/75">
              This will mark the order as <strong>Cancelled</strong>, notify both the customer and
              workshop, and restore reserved stock.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCancelConfirmOrder(null)}
                className="rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] cursor-pointer"
              >
                Keep Order
              </button>
              <button
                type="button"
                disabled={cancellingOrderNum === cancelConfirmOrder.orderNumber}
                onClick={() => void handleConfirmCancelOrder()}
                className="rounded-full bg-[#9e3b2b] px-5 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#7d2c20] cursor-pointer"
              >
                {cancellingOrderNum ? 'Cancelling...' : 'Confirm Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Edit Marketplace Listing */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241714]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Edit listing ${editingProduct.name}`}
        >
          <form
            onSubmit={handleSaveProduct}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#241714]/15 bg-[#F7F3EA] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#241714]/10 pb-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C85A2A]">
                  Moderate Listing · {editingProduct.sku}
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#241714]">
                  Edit Furniture Listing
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="Close listing editor"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#241714] hover:bg-[#EFE7D8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#241714]">
                  Furniture Name
                  <input
                    type="text"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#241714]">
                  Category
                  <select
                    value={prodCategory}
                    onChange={(e) =>
                      setProdCategory(e.target.value as Exclude<FurnitureCategory, 'All'>)
                    }
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  >
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <label className="block text-xs font-semibold text-[#241714]">
                  Base Price (₱)
                  <input
                    type="number"
                    min={500}
                    max={500000}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 font-mono text-sm text-[#241714]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#241714]">
                  Stock
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={prodStock}
                    onChange={(e) => setProdStock(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 font-mono text-sm text-[#241714]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#241714]">
                  Weight (kg)
                  <input
                    type="number"
                    min={1}
                    max={500}
                    step="0.1"
                    value={prodWeight}
                    onChange={(e) => setProdWeight(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 font-mono text-sm text-[#241714]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#241714]">
                  Lead Time
                  <input
                    type="text"
                    value={prodLeadTime}
                    onChange={(e) => setProdLeadTime(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#241714]">
                Dimensions
                <input
                  type="text"
                  value={prodDimensions}
                  onChange={(e) => setProdDimensions(e.target.value)}
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                />
              </label>

              <label className="block text-xs font-semibold text-[#241714]">
                Description
                <textarea
                  rows={3}
                  value={prodDescription}
                  onChange={(e) => setProdDescription(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] p-3 text-sm text-[#241714]"
                />
              </label>

              <div>
                <p className="text-xs font-semibold text-[#241714]">Available Verified Tree Species</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {speciesList.map((sp) => {
                    const checked = prodSpecies.includes(sp.id);
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => toggleProductSpecies(sp.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium cursor-pointer ${
                          checked
                            ? 'border-[#241714] bg-[#241714] text-[#F7F3EA]'
                            : 'border-[#241714]/18 bg-[#FBF8F1] text-[#241714]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: sp.toneHex }}
                        />
                        <span>{sp.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {prodSpecies.length > 0 && (
                <label className="block text-xs font-semibold text-[#241714]">
                  Default Species
                  <select
                    value={prodDefaultSpecies}
                    onChange={(e) => setProdDefaultSpecies(e.target.value as TreeSpeciesId)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  >
                    {prodSpecies.map((id) => {
                      const found = speciesList.find((s) => s.id === id);
                      return (
                        <option key={id} value={id}>
                          {found?.name ?? id}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}

              {Object.values(prodErrors)[0] && (
                <p className="text-xs font-semibold text-[#9e3b2b]">
                  {Object.values(prodErrors)[0]}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={prodSaving}
                className="rounded-full bg-[#241714] px-5 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#C85A2A] cursor-pointer"
              >
                {prodSaving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Product Modal */}
      {deleteConfirmProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241714]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete listing"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#241714]/15 bg-[#F7F3EA] p-6 shadow-2xl">
            <h3 className="font-display text-2xl font-semibold text-[#241714]">
              Remove &ldquo;{deleteConfirmProduct.name}&rdquo;?
            </h3>
            <p className="mt-2 text-sm text-[#241714]/75">
              This will permanently remove the listing from the FurniCart storefront and notify{' '}
              <strong>{deleteConfirmProduct.sellerName || 'the seller'}</strong>.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmProduct(null)}
                className="rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] cursor-pointer"
              >
                Keep Listing
              </button>
              <button
                type="button"
                disabled={deletingProductId === deleteConfirmProduct.id}
                onClick={() => void handleConfirmDeleteProduct()}
                className="rounded-full bg-[#9e3b2b] px-5 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#7d2c20] cursor-pointer"
              >
                {deletingProductId ? 'Deleting...' : 'Delete Listing'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add / Edit Tree Species */}
      {speciesModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241714]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingSpecies ? `Edit ${editingSpecies.name}` : 'Add tree species'}
        >
          <form
            onSubmit={handleSaveSpecies}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#241714]/15 bg-[#F7F3EA] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#241714]/10 pb-3">
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#C85A2A]">
                  Tree Species Registry
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#241714]">
                  {editingSpecies ? `Edit ${editingSpecies.name}` : 'Add Tree Species'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSpeciesModalOpen(false)}
                aria-label="Close tree species modal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-[#241714] hover:bg-[#EFE7D8] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-[#241714]">
                  Common Name
                  <input
                    type="text"
                    value={spName}
                    onChange={(e) => setSpName(e.target.value)}
                    placeholder="e.g. Palawan Ipil"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#241714]">
                  Botanical Name
                  <input
                    type="text"
                    value={spBotanical}
                    onChange={(e) => setSpBotanical(e.target.value)}
                    placeholder="e.g. Intsia bijuga"
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm italic text-[#241714]"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-[#241714]">
                Origin / Region
                <input
                  type="text"
                  value={spOrigin}
                  onChange={(e) => setSpOrigin(e.target.value)}
                  placeholder="e.g. Palawan & Mindoro, PH"
                  className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 text-sm text-[#241714]"
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-[#241714]">
                  Swatch Hex Color
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pick swatch color"
                      value={previewTone}
                      onChange={(e) => setSpToneHex(e.target.value.toUpperCase())}
                      className="h-10 w-10 shrink-0 cursor-pointer rounded-lg border border-[#241714]/18 bg-[#FBF8F1] p-1"
                    />
                    <input
                      type="text"
                      value={spToneHex}
                      onChange={(e) => setSpToneHex(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-2.5 font-mono text-xs text-[#241714]"
                    />
                  </div>
                </label>

                <label className="block text-xs font-semibold text-[#241714]">
                  Janka Hardness (lbf)
                  <input
                    type="number"
                    min={200}
                    max={4500}
                    value={spHardness}
                    onChange={(e) => setSpHardness(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 font-mono text-sm text-[#241714]"
                  />
                </label>

                <label className="block text-xs font-semibold text-[#241714]">
                  Price Multiplier
                  <input
                    type="number"
                    min={0.5}
                    max={3.5}
                    step="0.01"
                    value={spMultiplier}
                    onChange={(e) => setSpMultiplier(e.target.value)}
                    className="mt-1 min-h-[42px] w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] px-3 font-mono text-sm text-[#241714]"
                  />
                </label>
              </div>

              <div className="flex items-center gap-3 rounded-2xl border border-[#241714]/10 bg-[#EFE7D8] px-3.5 py-2.5 text-xs">
                <span
                  className="h-7 w-7 shrink-0 rounded-full border border-[#241714]/20"
                  style={{ backgroundColor: previewTone }}
                />
                <span
                  className="h-7 w-7 shrink-0 rounded-full border border-[#241714]/20"
                  style={{ backgroundColor: previewGrain }}
                />
                <span className="text-[#241714]/80">
                  Live Swatch & Grain Preview ({previewTone} / {previewGrain})
                </span>
              </div>

              <label className="block text-xs font-semibold text-[#241714]">
                Grain Pattern & Hardness Notes
                <textarea
                  rows={3}
                  value={spGrainNote}
                  onChange={(e) => setSpGrainNote(e.target.value)}
                  placeholder="Describe timber hue, grain figure, and joinery strength..."
                  className="mt-1 w-full rounded-xl border border-[#241714]/18 bg-[#FBF8F1] p-3 text-sm text-[#241714]"
                />
              </label>

              {Object.values(spErrors)[0] && (
                <p className="text-xs font-semibold text-[#9e3b2b]">
                  {Object.values(spErrors)[0]}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSpeciesModalOpen(false)}
                className="rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={spSaving}
                className="rounded-full bg-[#C85A2A] px-5 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#A64419] cursor-pointer"
              >
                {spSaving ? 'Saving...' : editingSpecies ? 'Save Species' : 'Add Species'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Delete Tree Species Modal */}
      {deleteConfirmSpecies && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#241714]/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm delete tree species"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#241714]/15 bg-[#F7F3EA] p-6 shadow-2xl">
            <h3 className="font-display text-2xl font-semibold text-[#241714]">
              Delete &ldquo;{deleteConfirmSpecies.name}&rdquo;?
            </h3>
            <p className="mt-2 text-sm text-[#241714]/75">
              This removes <strong>{deleteConfirmSpecies.name}</strong> from the Timber Bar and
              species directory. Any listings using only this species will be reassigned to a
              remaining active species.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmSpecies(null)}
                className="rounded-full border border-[#241714]/18 bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#241714] cursor-pointer"
              >
                Keep Species
              </button>
              <button
                type="button"
                disabled={deletingSpeciesId === deleteConfirmSpecies.id}
                onClick={() => void handleConfirmDeleteSpecies()}
                className="rounded-full bg-[#9e3b2b] px-5 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#7d2c20] cursor-pointer"
              >
                {deletingSpeciesId ? 'Deleting...' : 'Delete Species'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
