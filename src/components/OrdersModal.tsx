import { useEffect, useState, type FormEvent } from 'react';
import { Check, Lock, Mail, MapPin, Package, Search, Truck, X } from 'lucide-react';
import {
  ORDER_STATUS_STEPS,
  formatPeso,
  type AuthUser,
  type OrderRecord,
} from '../shared/catalog.ts';

interface OrdersModalProps {
  open: boolean;
  authToken: string | null;
  user: AuthUser | null;
  initialOrderNumber?: string;
  defaultLookupEmail?: string;
  onClose: () => void;
}

export function OrdersModal({
  open,
  authToken,
  user,
  initialOrderNumber,
  defaultLookupEmail,
  onClose,
}: OrdersModalProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchOrders = async (query = '', emailParam = '') => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (query.trim()) {
        params.set('orderNumber', query.trim());
      }
      if (emailParam.trim()) {
        params.set('email', emailParam.trim());
      }
      const qs = params.toString();
      const url = qs ? `/api/orders?${qs}` : '/api/orders';
      const headers: Record<string, string> = {};
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const res = await fetch(url, { headers });
      const data = (await res.json()) as { orders?: OrderRecord[]; error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Could not load orders.');
      } else {
        setOrders(data.orders ?? []);
      }
    } catch {
      setError('Unable to reach the order tracking service.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      const seed = initialOrderNumber ?? '';
      const seedEmail = user?.email ?? defaultLookupEmail ?? '';
      setLookupQuery(seed);
      setLookupEmail(seedEmail);
      void fetchOrders(seed, seedEmail);
    }
  }, [open, initialOrderNumber, defaultLookupEmail, authToken, user?.email]);

  if (!open) return null;

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    void fetchOrders(lookupQuery, lookupEmail);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#241714]/68 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Order tracking and history"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-[#241714]/15 bg-[#F7F3EA] shadow-2xl sm:max-h-[90vh] sm:rounded-3xl">
        <div className="flex items-center justify-between border-b border-[#241714]/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5 text-[#4F2117]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#241714] sm:text-2xl">
              Orders & Shipment Tracker
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close orders dialog"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#241714] hover:bg-[#E4D9C6] sm:h-9 sm:w-9 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSearch}
          className="flex flex-wrap items-center gap-2 border-b border-[#241714]/10 bg-[#EFE7D8] px-4 py-3 sm:px-6"
        >
          <div className="relative min-w-[180px] flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
              aria-hidden="true"
            />
            <input
              type="search"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Order # (e.g. FC-1001)"
              aria-label="Track by order number"
              className="min-h-[42px] w-full rounded-full border border-[#241714]/15 bg-[#FBF8F1] py-2 pl-9 pr-3 font-mono text-sm text-[#241714] placeholder:font-sans placeholder:text-[#241714]/50 focus:border-[#4F2117] focus:outline-none"
            />
          </div>
          {!user && (
            <div className="relative min-w-[180px] flex-1">
              <Mail
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#241714]/55"
                aria-hidden="true"
              />
              <input
                type="email"
                value={lookupEmail}
                onChange={(e) => setLookupEmail(e.target.value)}
                placeholder="Checkout email (optional)"
                aria-label="Checkout email for full delivery details"
                className="min-h-[42px] w-full rounded-full border border-[#241714]/15 bg-[#FBF8F1] py-2 pl-9 pr-3 text-sm text-[#241714] placeholder:text-[#241714]/50 focus:border-[#4F2117] focus:outline-none"
              />
            </div>
          )}
          <button
            type="submit"
            className="min-h-[42px] rounded-full bg-[#241714] px-4 py-2 text-xs font-semibold text-[#F7F3EA] hover:bg-[#4F2117] cursor-pointer"
          >
            Look Up
          </button>
          {lookupQuery && (
            <button
              type="button"
              onClick={() => {
                setLookupQuery('');
                void fetchOrders('', lookupEmail);
              }}
              className="min-h-[42px] rounded-full border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-xs font-medium text-[#241714] hover:border-[#241714] cursor-pointer"
            >
              Show All
            </button>
          )}
        </form>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading ? (
            <p className="py-10 text-center text-sm text-[#241714]/60">Loading orders...</p>
          ) : error ? (
            <p className="py-10 text-center text-sm text-[#9e3b2b]">{error}</p>
          ) : orders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-display text-xl font-semibold text-[#241714]">
                {lookupQuery
                  ? 'No matching order found'
                  : user
                    ? 'No orders on your account yet'
                    : 'Enter an order number or log in'}
              </p>
              <p className="mt-1 text-sm text-[#241714]/65">
                {lookupQuery
                  ? `No order matched "${lookupQuery}".`
                  : user
                    ? 'Complete checkout on any furniture piece to see your live shipment tracker here.'
                    : 'Look up any order by number above (e.g. FC-1001), or log in to view your saved order history.'}
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {orders.map((order) => {
                const isCancelled = order.status === 'Cancelled';
                const currentStepIndex = isCancelled
                  ? -1
                  : Math.max(0, ORDER_STATUS_STEPS.indexOf(order.status));
                const shipment = order.shipment;

                return (
                  <article
                    key={order.orderNumber}
                    className="rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4 sm:p-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#241714]/10 pb-3">
                      <div>
                        <p className="font-mono text-sm font-semibold text-[#241714]">
                          {order.orderNumber}
                          {order.sellerName ? (
                            <span className="ml-2 font-sans text-xs font-medium text-[#241714]/60">
                              · {order.sellerName}
                            </span>
                          ) : null}
                        </p>
                        <p className="text-xs text-[#241714]/60">
                          {new Date(order.createdAt).toLocaleString()} · {order.shipping.fullName}
                        </p>
                      </div>
                      <div className="text-left sm:text-right">
                        <p
                          className={`text-xs font-semibold ${
                            isCancelled ? 'text-[#9e3b2b]' : 'text-[#4F2117]'
                          }`}
                        >
                          {order.status} · {order.paymentStatus}
                        </p>
                        <p className="font-mono text-xs text-[#241714]/60">{order.paymentSummary}</p>
                      </div>
                    </div>

                    {/* Live Shipment Stepper & Courier Metadata */}
                    <div className="mt-4 rounded-xl border border-[#241714]/10 bg-[#F7F3EA] p-3.5 sm:p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 text-[#241714]">
                          <Truck className="h-4 w-4 text-[#4F2117]" aria-hidden="true" />
                          <span className="font-semibold">{shipment.courier}</span>
                          <span aria-hidden="true" className="text-[#241714]/50">·</span>
                          <span className="font-mono text-[#241714]/75 tabular-nums">
                            {shipment.trackingNumber}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[#241714]/75">
                          <MapPin className="h-3.5 w-3.5 text-[#4F2117]" aria-hidden="true" />
                          <span>{shipment.currentLocation}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {isCancelled ? 'Order Cancelled' : `ETA ${shipment.estimatedDelivery}`}
                          </span>
                        </div>
                      </div>

                      {isCancelled ? (
                        <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-[#9e3b2b]/30 bg-[#9e3b2b]/8 px-3.5 py-2.5 text-xs font-medium text-[#9e3b2b]">
                          <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>
                            This order was cancelled. Any reserved workshop stock has been released.
                          </span>
                        </div>
                      ) : (
                        /* 6-Stage Fulfillment Stepper */
                        <ol
                          aria-label={`Shipment progress for ${order.orderNumber}`}
                          className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2.5 sm:grid-cols-6 sm:gap-2"
                        >
                          {ORDER_STATUS_STEPS.map((step, idx) => {
                            const completed = idx <= currentStepIndex;
                            const isCurrent = idx === currentStepIndex;
                            return (
                              <li key={step} className="flex flex-col items-start gap-1.5">
                                <div className="flex w-full items-center gap-1.5">
                                  <span
                                    className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                                      isCurrent
                                        ? 'bg-[#4F2117] text-[#F7F3EA]'
                                        : completed
                                          ? 'bg-[#241714] text-[#F7F3EA]'
                                          : 'border border-[#241714]/20 bg-[#FBF8F1] text-[#241714]/60'
                                    }`}
                                  >
                                    {completed ? (
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                    ) : (
                                      idx + 1
                                    )}
                                  </span>
                                  <span
                                    aria-hidden="true"
                                    className={`h-0.5 flex-1 ${
                                      idx < currentStepIndex ? 'bg-[#241714]' : 'bg-[#241714]/12'
                                    }`}
                                  />
                                </div>
                                <span
                                  className={`text-[11px] leading-tight ${
                                    isCurrent
                                      ? 'font-semibold text-[#4F2117]'
                                      : completed
                                        ? 'font-medium text-[#241714]'
                                        : 'text-[#241714]/55'
                                  }`}
                                >
                                  {step}
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      )}

                      {/* Chronological Shipment Timeline */}
                      {shipment.history.length > 0 && (
                        <ul className="mt-4 space-y-2 border-t border-[#241714]/10 pt-3">
                          {shipment.history.slice(0, 4).map((evt) => (
                            <li
                              key={evt.id}
                              className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
                            >
                              <div className="text-[#241714]/80">
                                <span className="font-semibold text-[#241714]">{evt.status}</span>
                                <span className="text-[#241714]/60"> — {evt.location}: </span>
                                <span>{evt.note}</span>
                              </div>
                              <span className="font-mono text-[11px] text-[#241714]/55 tabular-nums">
                                {new Date(evt.timestamp).toLocaleString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <ul className="mt-4 space-y-1.5 text-sm">
                      {order.quote.items.map((item) => (
                        <li
                          key={`${order.orderNumber}:${item.productId}:${item.speciesId}`}
                          className="flex justify-between gap-3"
                        >
                          <span className="text-[#241714]/85">
                            {item.quantity}× {item.name}{' '}
                            <span className="text-xs text-[#241714]/60">({item.speciesName})</span>
                          </span>
                          <span className="font-mono font-medium text-[#241714] tabular-nums">
                            {formatPeso(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#241714]/10 pt-3 text-sm font-semibold text-[#241714]">
                      <span className="inline-flex items-center gap-1.5 text-xs font-normal text-[#241714]/65">
                        {order.piiRedacted && (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#4F2117]" aria-hidden="true" />
                        )}
                        <span>
                          Deliver to: {order.shipping.address}, {order.shipping.city}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums">
                        Total: {formatPeso(order.quote.total)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

