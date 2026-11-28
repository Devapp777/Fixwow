import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Trash2, ShoppingBag, CircleAlert, Check, MessageCircle } from 'lucide-react';
import Drawer from '../ui/Drawer';
import CheckDraw from '../ui/CheckDraw';
import EmptyState from '../ui/EmptyState';
import { useApp } from '../../context/AppContext';
import { createOrder } from '../../lib/api';
import { inr } from '../../lib/format';
import { normalizeIndianPhone, phoneError } from '../../lib/validation';
import { checkPincode } from '../../data/cities';
import { companyInfo } from '../../data/companyInfo';
import { waLink } from '../../lib/whatsapp';
import { read, write } from '../../lib/storage';
import './cart.css';

export default function CartDrawer() {
  const { cart, cartOpen, setCartOpen, updateQuantity, removeFromCart, clearCart } = useApp();
  const [stage, setStage] = useState('cart'); // cart | checkout | done
  const saved = read('customer', {});
  const [form, setForm] = useState({ name: saved.name || '', phone: saved.phone?.replace('+91', '') || '', pincode: saved.pincode || '', line: saved.line || '' });
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState('');

  const subtotal = cart.reduce((a, i) => a + i.price * i.quantity, 0);
  const { deliveryFreeAbove, deliveryFee } = companyInfo.policy;
  const delivery = subtotal === 0 || subtotal > deliveryFreeAbove ? 0 : deliveryFee;
  const total = subtotal + delivery;
  const pin = form.pincode.length === 6 ? checkPincode(form.pincode) : null;
  const pinOk = pin?.ok && pin.kind === 'live';
  const errors = {
    name: form.name.trim().length < 2 ? 'Enter your name' : null,
    phone: phoneError(form.phone),
    pincode: !/^\d{6}$/.test(form.pincode) ? 'Enter a 6-digit pincode' : !pinOk ? 'We deliver within live cities only for now' : null,
    line: form.line.trim().length < 5 ? 'Add a delivery address' : null,
  };
  const valid = !Object.values(errors).some(Boolean);

  const close = () => {
    setCartOpen(false);
    if (stage === 'done') setTimeout(() => setStage('cart'), 300);
  };

  const place = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setErr('');
    try {
      const phone = normalizeIndianPhone(form.phone);
      write('customer', { ...read('customer', {}), name: form.name.trim(), phone, pincode: form.pincode, line: form.line });
      const o = await createOrder({
        items: cart,
        customer: { name: form.name.trim(), phone },
        address: { line: form.line.trim(), pincode: form.pincode, citySlug: pin.city.slug, cityName: pin.city.name, zoneId: pin.zone?.id || null, zoneName: pin.zone?.name || null },
        totals: { subtotal, delivery, total },
      });
      setOrder(o);
      clearCart();
      setStage('done');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const title = stage === 'done' ? 'Order placed' : stage === 'checkout' ? 'Checkout' : `Your cart (${cart.length})`;

  const footer =
    stage === 'done' || cart.length === 0 ? null : (
      <div className="cart__foot">
        <div className="cart__totals">
          <div><span>Subtotal</span><span className="num">{inr(subtotal)}</span></div>
          <div><span>Delivery & installation</span><span>{delivery ? inr(delivery) : 'Free'}</span></div>
          <div className="cart__total"><span>Total · pay on delivery</span><span className="num">{inr(total)}</span></div>
        </div>
        {stage === 'cart' ? (
          <button className="btn btn--primary btn--block btn--lg" onClick={() => setStage('checkout')}>Checkout</button>
        ) : (
          <div className="cart__btns">
            <button className="btn btn--ghost" onClick={() => setStage('cart')}>Back</button>
            <button className="btn btn--primary" form="checkout-form" type="submit" disabled={busy}>{busy ? 'Placing…' : `Place order · ${inr(total)}`}</button>
          </div>
        )}
      </div>
    );

  return (
    <Drawer open={cartOpen} onClose={close} title={title} footer={footer}>
      {stage === 'done' && order ? (
        <div className="cart__done">
          <CheckDraw />
          <p>Order <strong className="mono">{order.id}</strong> is placed.</p>
          <p className="muted">Our team calls {order.customer.phone.replace('+91', '+91 ')} within 2 hours (7 AM – 10 PM) to fix a delivery slot. Pay by UPI, card or cash on delivery. 7-day returns on refurbished items.</p>
          <a className="btn btn--whatsapp" href={waLink(`Hi FixWow, about my order ${order.id}`)} target="_blank" rel="noreferrer"><MessageCircle size={16} /> WhatsApp about this order</a>
          <button className="btn btn--ghost" onClick={close}>Continue browsing</button>
        </div>
      ) : cart.length === 0 ? (
        <EmptyState icon={<ShoppingBag size={32} />} title="Your cart is empty" action={<Link to="/marketplace" className="btn btn--dark" onClick={close}>Browse refurbished items</Link>}>
          Certified pre-owned cars, bikes, gadgets and appliances — each with a FixWow warranty.
        </EmptyState>
      ) : stage === 'cart' ? (
        <ul className="cart__list" role="list">
          {cart.map((item) => (
            <li key={item.id} className="cart__item">
              {item.image && <img src={item.image} alt="" width="72" height="72" loading="lazy" className="cart__img" />}
              <div className="cart__info">
                <p className="cart__name">{item.name}</p>
                <p className="cart__cat">{item.category}</p>
                <p className="num cart__price">{inr(item.price)}</p>
              </div>
              <div className="cart__qty">
                <button className="icon-btn" onClick={() => updateQuantity(item.id, item.quantity - 1)} aria-label={`Decrease quantity of ${item.name}`}><Minus size={14} /></button>
                <span aria-live="polite">{item.quantity}</span>
                <button className="icon-btn" onClick={() => updateQuantity(item.id, item.quantity + 1)} aria-label={`Increase quantity of ${item.name}`}><Plus size={14} /></button>
                <button className="icon-btn" onClick={() => removeFromCart(item.id)} aria-label={`Remove ${item.name}`}><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <form id="checkout-form" className="form-grid" onSubmit={place} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="co-name">Full name</label>
            <input id="co-name" className="input" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-invalid={touched && Boolean(errors.name)} data-autofocus />
            {touched && errors.name && <span className="field__error">{errors.name}</span>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="co-phone">Mobile number</label>
            <div className="input-group">
              <span className="input-group__prefix">+91</span>
              <input id="co-phone" className="input" type="tel" inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} aria-invalid={touched && Boolean(errors.phone)} />
            </div>
            {touched && errors.phone && <span className="field__error">{errors.phone}</span>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="co-pin">Delivery pincode</label>
            <input id="co-pin" className="input" inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} aria-invalid={touched && Boolean(errors.pincode)} />
            {pin && pinOk && <span className="field__hint cart__ok"><Check size={13} /> Delivering in {pin.zone ? pin.zone.name : pin.city.name}</span>}
            {pin && !pinOk && pin.ok !== undefined && form.pincode.length === 6 && (
              <span className="notice notice--warn"><CircleAlert size={15} /> {pin.kind === 'soon' ? `${pin.city?.name || 'Your city'} is launching soon. Marketplace delivery starts with service launch.` : 'We deliver within Karnataka live cities only for now.'}</span>
            )}
            {touched && errors.pincode && !pin && <span className="field__error">{errors.pincode}</span>}
          </div>
          <div className="field">
            <label className="field__label" htmlFor="co-line">Address</label>
            <textarea id="co-line" className="input" rows={3} value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} aria-invalid={touched && Boolean(errors.line)} placeholder="House / flat, street, landmark" />
            {touched && errors.line && <span className="field__error">{errors.line}</span>}
          </div>
          <p className="field__hint">No online payment needed. Inspect the item at delivery, then pay by UPI, card or cash.</p>
          {err && <p className="notice notice--error" role="alert"><CircleAlert size={15} /> {err}</p>}
        </form>
      )}
    </Drawer>
  );
}
