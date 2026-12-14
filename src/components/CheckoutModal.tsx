import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Landmark,
  ShieldCheck,
  Smartphone,
  Truck,
  X,
} from 'lucide-react';
import {
  formatPeso,
  validateCheckoutPayload,
  type AuthUser,
  type CartItemInput,
  type CartQuote,
  type FurnitureProduct,
  type OrderRecord,
  type PaymentMethod,
  type UserNotification,
} from '../shared/catalog.ts';

interface CheckoutModalProps {
  open: boolean;
  products: FurnitureProduct[];
  quote: CartQuote;
  cartItems: CartItemInput[];
  authToken: string | null;
  user: AuthUser | null;
  onClose: () => void;
  onOrderSuccess: (orders: OrderRecord[], notification?: UserNotification) => void;
  onViewOrders: () => void;
}

function formatCardInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiryInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return digits;
}

export function CheckoutModal({
  open,
  products,
  quote,
  cartItems,
  authToken,
  user,
  onClose,
  onOrderSuccess,
  onViewOrders,
}: CheckoutModalProps) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [notes, setNotes] = useState('');

  const [method, setMethod] = useState<PaymentMethod>('card');
  const [cardHolder, setCardHolder] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');

  const [walletProvider, setWalletProvider] = useState<'GCash' | 'Maya' | 'GrabPay'>('GCash');
  const [walletPhone, setWalletPhone] = useState('');

  const [bankName, setBankName] = useState('BPI');
  const [accountHolder, setAccountHolder] = useState('');
  const [transferReference, setTransferReference] = useState('');

  const [codConfirmed, setCodConfirmed] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrders, setConfirmedOrders] = useState<OrderRecord[]>([]);

  useEffect(() => {
    if (!open) {
      setErrors({});
      setSubmitError('');
      setSubmitting(false);
      setConfirmedOrders([]);
    } else if (user) {
      setFullName((prev) => prev || user.fullName);
      setEmail((prev) => prev || user.email);
      setPhone((prev) => prev || user.phone || '');
    }
  }, [open, user]);

  if (!open) return null;

  const buildPayload = () => ({
    items: cartItems,
    shipping: {
      fullName,
      email,
      phone,
      address,
      city,
      postalCode,
      notes,
    },
    payment: {
      method,
      cardHolder,
      cardNumber,
      cardExpiry,
      cardCvc,
      walletProvider,
      walletPhone,
      bankName,
      accountHolder,
      transferReference,
      codConfirmed,
    },
  });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const payload = buildPayload();
    const clientValidation = validateCheckoutPayload(payload, products);
    if (!clientValidation.valid) {
      setErrors(clientValidation.errors);
      setSubmitError(
        clientValidation.errors.items ||
          'Please fix the highlighted fields before completing payment.'
      );
      return;
    }

    setErrors({});
    setSubmitting(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
      }
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        order?: OrderRecord;
        orders?: OrderRecord[];
        notification?: UserNotification;
        error?: string;
        errors?: Record<string, string>;
      };

      const createdOrders =
        data.orders && data.orders.length > 0
          ? data.orders
          : data.order
            ? [data.order]
            : [];

      if (!response.ok || createdOrders.length === 0) {
        if (data.errors) setErrors(data.errors);
        setSubmitError(data.error ?? 'Unable to process payment. Please check your details.');
        setSubmitting(false);
        return;
      }

      setConfirmedOrders(createdOrders);
      onOrderSuccess(createdOrders, data.notification);
    } catch {
      setSubmitError('Network error while contacting payment service. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setConfirmedOrders([]);
    onClose();
  };

  const combinedConfirmedTotal = confirmedOrders.reduce((sum, ord) => sum + ord.quote.total, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#241714]/72 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout and payment"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div className="relative max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-[#241714]/15 bg-[#F7F3EA] shadow-2xl sm:max-h-[92vh] sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#241714]/10 bg-[#F7F3EA] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#4F2117]" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-[#241714] sm:text-2xl">
              {confirmedOrders.length > 0
                ? confirmedOrders.length === 1
                  ? `Order ${confirmedOrders[0].orderNumber} Confirmed`
                  : `${confirmedOrders.length} Shop Orders Confirmed`
                : 'Direct Checkout & Payment'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close checkout"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full text-[#241714] hover:bg-[#E4D9C6] sm:h-9 sm:w-9 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {confirmedOrders.length > 0 ? (
          <div className="p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-8">
            <div className="rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-7 w-7 shrink-0 text-[#4F2117]" aria-hidden="true" />
                  <div>
                    <p className="font-mono text-xs font-medium text-[#241714]/65">
                      {confirmedOrders.map((o) => o.orderNumber).join(', ')} · {confirmedOrders[0].status}
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-semibold text-[#241714]">
                      Thank you, {confirmedOrders[0].shipping.fullName}
                    </h3>
                    <p className="mt-1 text-sm text-[#241714]/65">
                      Receipt sent to {confirmedOrders[0].shipping.email}
                      {confirmedOrders.length > 1
                        ? ` · Split into ${confirmedOrders.length} separate seller shipments`
                        : ''}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#EFE7D8] px-4 py-3 text-left sm:text-right">
                  <p className="text-xs text-[#241714]/65">Payment Status</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#241714]">
                    {confirmedOrders[0].paymentStatus}
                  </p>
                  <p className="font-mono text-xs text-[#241714]/65">
                    {confirmedOrders[0].paymentSummary} · {confirmedOrders[0].paymentReference}
                  </p>
                  {confirmedOrders.length > 1 && (
                    <p className="mt-1 font-mono text-xs font-semibold text-[#241714] tabular-nums">
                      Combined Total: {formatPeso(combinedConfirmedTotal)}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-6 border-t border-[#241714]/10 pt-5">
                <h4 className="text-xs font-semibold text-[#241714]/65">Delivery Destination</h4>
                <p className="mt-1.5 text-sm font-medium text-[#241714]">
                  {confirmedOrders[0].shipping.fullName} ·{' '}
                  <span className="font-mono text-xs font-normal text-[#241714]/65">
                    {confirmedOrders[0].shipping.phone}
                  </span>
                </p>
                <p className="text-sm text-[#241714]/80">
                  {confirmedOrders[0].shipping.address}, {confirmedOrders[0].shipping.city},{' '}
                  {confirmedOrders[0].shipping.postalCode}
                </p>
              </div>

              <div className="mt-5 space-y-4">
                {confirmedOrders.map((ord) => (
                  <div
                    key={ord.orderNumber}
                    className="rounded-xl border border-[#241714]/10 bg-[#F7F3EA] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#241714]/10 pb-2.5">
                      <div>
                        <span className="font-mono text-sm font-semibold text-[#241714]">
                          {ord.orderNumber}
                        </span>
                        {ord.sellerName && (
                          <span className="ml-2 text-xs font-medium text-[#241714]/65">
                            · {ord.sellerName}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-[#4F2117]">
                        Tracking: {ord.shipment.trackingNumber}
                      </span>
                    </div>

                    <ul className="mt-3 space-y-1.5">
                      {ord.quote.items.map((item) => (
                        <li
                          key={`${ord.orderNumber}:${item.productId}:${item.speciesId}`}
                          className="flex items-center justify-between text-sm"
                        >
                          <span className="text-[#241714]">
                            {item.quantity}× {item.name}{' '}
                            <span className="text-xs text-[#241714]/65">({item.speciesName})</span>
                          </span>
                          <span className="font-mono font-medium text-[#241714] tabular-nums">
                            {formatPeso(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <dl className="mt-3 space-y-1 border-t border-[#241714]/10 pt-2.5 text-xs text-[#241714]/65">
                      <div className="flex justify-between">
                        <dt>Freight Shipping</dt>
                        <dd className="font-mono text-[#241714] tabular-nums">
                          {ord.quote.shippingFee === 0 ? 'FREE' : formatPeso(ord.quote.shippingFee)}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt>Estimated VAT (12%)</dt>
                        <dd className="font-mono text-[#241714] tabular-nums">
                          {formatPeso(ord.quote.taxAmount)}
                        </dd>
                      </div>
                      <div className="flex justify-between pt-1 text-sm font-semibold text-[#241714]">
                        <dt>Shop Order Total</dt>
                        <dd className="font-mono tabular-nums">{formatPeso(ord.quote.total)}</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#241714]/10 pt-5">
                <button
                  type="button"
                  onClick={() => {
                    handleClose();
                    onViewOrders();
                  }}
                  className="rounded-full border border-[#241714]/20 bg-[#F7F3EA] px-4 py-2.5 text-sm font-semibold text-[#241714] hover:border-[#241714] cursor-pointer"
                >
                  Track Order History
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  className="rounded-full bg-[#4F2117] px-5 py-2.5 text-sm font-semibold text-[#F7F3EA] hover:bg-[#3B170F] cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left Form Column */}
            <div className="space-y-6 p-4 sm:p-6 lg:col-span-7 lg:p-8">
              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#9e3b2b]/45 bg-[#f9ece8] px-4 py-3 text-sm font-medium text-[#241714]"
                >
                  <p>{submitError}</p>
                  {errors.items && errors.items !== submitError && (
                    <p className="mt-1 text-xs font-normal">{errors.items}</p>
                  )}
                </div>
              )}

              {/* Step 1: Shipping Details */}
              <section>
                <h3 className="font-display text-xl font-semibold text-[#241714]">
                  1. Delivery Details
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label htmlFor="chk-name" className="block text-xs font-medium text-[#241714]">
                      Full Name
                    </label>
                    <input
                      id="chk-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Elena Cruz"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                    {errors.fullName && (
                      <p className="mt-1 text-xs text-[#9e3b2b]">{errors.fullName}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="chk-email" className="block text-xs font-medium text-[#241714]">
                      Email Address
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="elena@example.com"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                    {errors.email && (
                      <p className="mt-1 text-xs text-[#9e3b2b]">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="chk-phone" className="block text-xs font-medium text-[#241714]">
                      Phone Number
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0917 123 4567"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                    {errors.phone && (
                      <p className="mt-1 text-xs text-[#9e3b2b]">{errors.phone}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="chk-address" className="block text-xs font-medium text-[#241714]">
                      Street Address
                    </label>
                    <input
                      id="chk-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="420 Katipunan Avenue, Loyola Heights"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                    {errors.address && (
                      <p className="mt-1 text-xs text-[#9e3b2b]">{errors.address}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="chk-city" className="block text-xs font-medium text-[#241714]">
                      City / Municipality
                    </label>
                    <input
                      id="chk-city"
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Quezon City"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                    {errors.city && (
                      <p className="mt-1 text-xs text-[#9e3b2b]">{errors.city}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="chk-postal" className="block text-xs font-medium text-[#241714]">
                      Postal / ZIP Code
                    </label>
                    <input
                      id="chk-postal"
                      type="text"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="1108"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                    {errors.postalCode && (
                      <p className="mt-1 text-xs text-[#9e3b2b]">{errors.postalCode}</p>
                    )}
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="chk-notes" className="block text-xs font-medium text-[#241714]">
                      Delivery Instructions (Optional)
                    </label>
                    <input
                      id="chk-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Call upon gate arrival, elevator access available"
                      className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#FBF8F1] px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* Step 2: Payment Method */}
              <section className="border-t border-[#241714]/10 pt-5">
                <h3 className="font-display text-xl font-semibold text-[#241714]">
                  2. Payment Method
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[
                    { id: 'card' as const, label: 'Card', icon: CreditCard },
                    { id: 'ewallet' as const, label: 'E-Wallet', icon: Smartphone },
                    { id: 'bank_transfer' as const, label: 'Bank Transfer', icon: Landmark },
                    { id: 'cod' as const, label: 'Cash (COD)', icon: Truck },
                  ].map((opt) => {
                    const Icon = opt.icon;
                    const active = method === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setMethod(opt.id);
                          setErrors({});
                        }}
                        className={`flex min-h-[48px] flex-col items-start gap-1.5 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#4F2117] bg-[#EFE3DC] text-[#241714] ring-1 ring-[#4F2117]'
                            : 'border-[#241714]/15 bg-[#FBF8F1] text-[#241714] hover:border-[#241714]/40'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 ${active ? 'text-[#4F2117]' : 'text-[#241714]/60'}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold whitespace-nowrap">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Method-Specific Form Fields */}
                <div className="mt-4 rounded-2xl border border-[#241714]/12 bg-[#FBF8F1] p-4">
                  {method === 'card' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#241714]">
                          Credit or Debit Card
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setCardHolder(fullName || 'Elena Cruz');
                            setCardNumber('4111 1111 1111 1111');
                            setCardExpiry('12/29');
                            setCardCvc('424');
                          }}
                          className="text-xs font-semibold text-[#4F2117] hover:underline cursor-pointer"
                        >
                          Use sample Visa test card
                        </button>
                      </div>

                      <div>
                        <label htmlFor="card-holder" className="block text-xs font-medium text-[#241714]">
                          Cardholder Name
                        </label>
                        <input
                          id="card-holder"
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Elena Cruz"
                          className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                        />
                        {errors.cardHolder && (
                          <p className="mt-1 text-xs text-[#9e3b2b]">{errors.cardHolder}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="card-number" className="block text-xs font-medium text-[#241714]">
                          Card Number
                        </label>
                        <input
                          id="card-number"
                          type="text"
                          inputMode="numeric"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(formatCardInput(e.target.value))}
                          placeholder="4111 1111 1111 1111"
                          className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 font-mono text-sm text-[#241714] tabular-nums focus:border-[#4F2117] focus:outline-none"
                        />
                        {errors.cardNumber && (
                          <p className="mt-1 text-xs text-[#9e3b2b]">{errors.cardNumber}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="card-expiry" className="block text-xs font-medium text-[#241714]">
                            Expiry (MM/YY)
                          </label>
                          <input
                            id="card-expiry"
                            type="text"
                            inputMode="numeric"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(formatExpiryInput(e.target.value))}
                            placeholder="12/29"
                            className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 font-mono text-sm text-[#241714] tabular-nums focus:border-[#4F2117] focus:outline-none"
                          />
                          {errors.cardExpiry && (
                            <p className="mt-1 text-xs text-[#9e3b2b]">{errors.cardExpiry}</p>
                          )}
                        </div>
                        <div>
                          <label htmlFor="card-cvc" className="block text-xs font-medium text-[#241714]">
                            Security Code (CVC)
                          </label>
                          <input
                            id="card-cvc"
                            type="password"
                            inputMode="numeric"
                            maxLength={4}
                            value={cardCvc}
                            onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                            placeholder="424"
                            className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 font-mono text-sm text-[#241714] tabular-nums focus:border-[#4F2117] focus:outline-none"
                          />
                          {errors.cardCvc && (
                            <p className="mt-1 text-xs text-[#9e3b2b]">{errors.cardCvc}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {method === 'ewallet' && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#241714]">
                        Instant E-Wallet Payment
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {(['GCash', 'Maya', 'GrabPay'] as const).map((provider) => (
                          <button
                            key={provider}
                            type="button"
                            onClick={() => setWalletProvider(provider)}
                            className={`rounded-full border px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                              walletProvider === provider
                                ? 'border-[#241714] bg-[#241714] text-[#F7F3EA]'
                                : 'border-[#241714]/20 bg-[#F7F3EA] text-[#241714]'
                            }`}
                          >
                            {provider}
                          </button>
                        ))}
                      </div>
                      <div>
                        <label htmlFor="wallet-phone" className="block text-xs font-medium text-[#241714]">
                          Registered Mobile Number
                        </label>
                        <input
                          id="wallet-phone"
                          type="tel"
                          value={walletPhone}
                          onChange={(e) => setWalletPhone(e.target.value)}
                          placeholder="09171234567"
                          className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 font-mono text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                        />
                        {errors.walletPhone && (
                          <p className="mt-1 text-xs text-[#9e3b2b]">{errors.walletPhone}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {method === 'bank_transfer' && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-[#241714]">
                        Direct Online Bank Transfer
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label htmlFor="bank-name" className="block text-xs font-medium text-[#241714]">
                            Sending Bank
                          </label>
                          <select
                            id="bank-name"
                            value={bankName}
                            onChange={(e) => setBankName(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                          >
                            <option value="BPI">BPI</option>
                            <option value="BDO">BDO</option>
                            <option value="UnionBank">UnionBank</option>
                            <option value="Metrobank">Metrobank</option>
                            <option value="Landbank">Landbank</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="bank-holder" className="block text-xs font-medium text-[#241714]">
                            Account Holder Name
                          </label>
                          <input
                            id="bank-holder"
                            type="text"
                            value={accountHolder}
                            onChange={(e) => setAccountHolder(e.target.value)}
                            placeholder="Elena Cruz"
                            className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                          />
                          {errors.accountHolder && (
                            <p className="mt-1 text-xs text-[#9e3b2b]">{errors.accountHolder}</p>
                          )}
                        </div>
                      </div>
                      <div>
                        <label htmlFor="bank-ref" className="block text-xs font-medium text-[#241714]">
                          Transfer Reference Number
                        </label>
                        <input
                          id="bank-ref"
                          type="text"
                          value={transferReference}
                          onChange={(e) => setTransferReference(e.target.value)}
                          placeholder="TRX-884120"
                          className="mt-1 w-full rounded-xl border border-[#241714]/20 bg-[#F7F3EA]/40 px-3 py-2 font-mono text-sm text-[#241714] focus:border-[#4F2117] focus:outline-none"
                        />
                        {errors.transferReference && (
                          <p className="mt-1 text-xs text-[#9e3b2b]">{errors.transferReference}</p>
                        )}
                      </div>
                    </div>
                  )}

                  {method === 'cod' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between rounded-xl bg-[#EFE7D8] px-3.5 py-2.5">
                        <span className="text-xs font-medium text-[#241714]">
                          Amount Due Upon Delivery
                        </span>
                        <span className="font-mono text-base font-semibold text-[#241714] tabular-nums">
                          {formatPeso(quote.total)}
                        </span>
                      </div>
                      <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#241714] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={codConfirmed}
                          onChange={(e) => setCodConfirmed(e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-[#4F2117]"
                        />
                        <span>
                          I confirm my delivery address and phone number are reachable and I will pay{' '}
                          <strong className="font-mono">{formatPeso(quote.total)}</strong> in
                          cash after inspecting the timber furniture on arrival.
                        </span>
                      </label>
                      {errors.codConfirmed && (
                        <p className="text-xs text-[#9e3b2b]">{errors.codConfirmed}</p>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Right Summary Column */}
            <div className="flex flex-col justify-between border-t border-[#241714]/10 bg-[#EFE7D8] p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:p-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:p-8">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#241714]">
                  Order Summary
                </h3>

                <ul className="mt-4 space-y-3 border-b border-[#241714]/10 pb-4">
                  {quote.items.map((item) => (
                    <li
                      key={`${item.productId}:${item.speciesId}`}
                      className="flex items-start justify-between gap-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#241714]">
                          {item.quantity}× {item.name}
                        </p>
                        <p className="text-xs text-[#241714]/65">
                          Wood: {item.speciesName}
                          {item.sellerName ? ` · ${item.sellerName}` : ''}
                        </p>
                      </div>
                      <span className="font-mono font-medium text-[#241714] tabular-nums shrink-0">
                        {formatPeso(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>

                {(quote.shopCount ?? 1) > 1 && (
                  <p className="mt-3 rounded-xl border border-[#4F2117]/25 bg-[#EFE3DC] px-3 py-2 text-xs text-[#241714]">
                    Split into {quote.shopCount} separate seller shipments (each shop manages its own order tracker).
                  </p>
                )}

                <dl className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between text-[#241714]/65">
                    <dt>Subtotal</dt>
                    <dd className="font-mono font-medium text-[#241714] tabular-nums">
                      {formatPeso(quote.subtotal)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#241714]/65">
                    <dt>
                      Freight Shipping
                      {(quote.shopCount ?? 1) > 1 ? ` (${quote.shopCount} shops)` : ''}
                    </dt>
                    <dd className="font-mono font-medium text-[#241714] tabular-nums">
                      {quote.shippingFee === 0 ? 'FREE' : formatPeso(quote.shippingFee)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-[#241714]/65">
                    <dt>Estimated VAT (12%)</dt>
                    <dd className="font-mono font-medium text-[#241714] tabular-nums">
                      {formatPeso(quote.taxAmount)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#241714]/15 pt-3 text-base font-semibold text-[#241714]">
                    <dt>Total Due</dt>
                    <dd className="font-mono text-lg tabular-nums">
                      {formatPeso(quote.total)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6">
                <button
                  type="submit"
                  disabled={submitting}
                  className="min-h-[48px] w-full rounded-full bg-[#4F2117] px-5 py-3.5 text-sm font-semibold text-[#F7F3EA] transition-colors hover:bg-[#3B170F] disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                >
                  {submitting
                    ? 'Processing Payment...'
                    : method === 'cod'
                      ? `Place COD Order · ${formatPeso(quote.total)}`
                      : `Pay ${formatPeso(quote.total)} & Place Order`}
                </button>
                <p className="mt-2.5 text-center text-[11px] text-[#241714]/60">
                  Totals are verified server-side. Card digits are masked immediately on receipt.
                </p>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
