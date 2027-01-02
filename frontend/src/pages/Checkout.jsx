import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

const DEFAULT_LAT = 27.677679891536005;
const DEFAULT_LNG = 84.39130112843563;
const MIN_FEE = 40;
const PER_KM_FEE = 20;
const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000').replace(/\/$/, '');

const styles = {
  shell: {
    maxWidth: 1020,
    margin: '32px auto',
    padding: '0 20px',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))',
    gap: 28,
    alignItems: 'start',
    fontFamily: 'inherit',
  },
  card: {
    background: '#ffffff',
    border: '1px solid #e4e1da',
    borderRadius: 14,
    padding: 24,
    boxShadow: '0 6px 20px rgba(17, 24, 39, 0.04)',
  },
  heading: {
    margin: '0 0 18px',
    fontSize: '1.35rem',
    fontWeight: 700,
    color: '#18221d',
  },
  subHeading: {
    margin: '0 0 14px',
    fontSize: '1.05rem',
    fontWeight: 700,
    color: '#18221d',
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    marginBottom: 16,
  },
  label: {
    fontSize: '0.88rem',
    fontWeight: 600,
    color: '#374151',
  },
  control: {
    width: '100%',
    boxSizing: 'border-box',
    padding: '10px 12px',
    fontSize: '0.95rem',
    fontFamily: 'inherit',
    color: '#111827',
    background: '#faf9f6',
    border: '1px solid #d4d0c8',
    borderRadius: 10,
    outline: 'none',
  },
  gpsRow: {
    display: 'flex',
    gap: 10,
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  gpsBtn: {
    padding: '10px 14px',
    fontSize: '0.9rem',
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#1b4332',
    background: '#eef5f0',
    border: '1px solid #b7d1c1',
    borderRadius: 10,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  submitBtn: {
    width: '100%',
    padding: '12px 18px',
    fontSize: '0.98rem',
    fontWeight: 600,
    fontFamily: 'inherit',
    color: '#ffffff',
    background: '#1b4332',
    border: 'none',
    borderRadius: 10,
    cursor: 'pointer',
    marginTop: 4,
  },
  mapBox: {
    height: 260,
    borderRadius: 12,
    overflow: 'hidden',
    border: '1px solid #e4e1da',
    background: '#f5f3ee',
    marginBottom: 16,
  },
  row: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '10px 0',
    borderBottom: '1px solid #f0ede6',
    fontSize: '0.94rem',
    color: '#374151',
  },
  totalRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    fontSize: '1.02rem',
    fontWeight: 700,
    color: '#111827',
  },
};

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calcDeliveryCharge(km) {
  return Math.max(MIN_FEE, Math.round(Math.max(0, Number(km || 0)) * PER_KM_FEE));
}

function resolveProductId(item) {
  const raw =
    item?.product_id ??
    item?.productId ??
    item?.id ??
    item?._id ??
    item?.product?.id ??
    item?.product?._id ??
    item?.product?.product_id;

  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? num : raw;
}

function submitEsewaForm(esewa) {
  if (!esewa?.form_url || !esewa?.fields || typeof esewa.fields !== 'object') {
    return false;
  }

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = esewa.form_url;

  for (const [key, value] of Object.entries(esewa.fields)) {
    if (value === undefined || value === null) continue;
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = String(value);
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
  return true;
}

function DeliveryMap({ lat, lng, onSelectLocation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onSelectRef = useRef(onSelectLocation);

  useEffect(() => {
    onSelectRef.current = onSelectLocation;
  }, [onSelectLocation]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const initialLat = typeof lat === 'number' ? lat : DEFAULT_LAT;
    const initialLng = typeof lng === 'number' ? lng : DEFAULT_LNG;

    const map = L.map(containerRef.current).setView([initialLat, initialLng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([initialLat, initialLng], { draggable: true }).addTo(map);

    map.on('click', (e) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([nextLat, nextLng]);
      onSelectRef.current?.(nextLat, nextLng);
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      const nextLat = Number(pos.lat.toFixed(6));
      const nextLng = Number(pos.lng.toFixed(6));
      onSelectRef.current?.(nextLat, nextLng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (typeof lat !== 'number' || typeof lng !== 'number') return;

    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.panTo([lat, lng], { animate: true });
  }, [lat, lng]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}

export default function Checkout({ items = [], onOrderSuccess }) {
  const { user, token } = useAuth();
  const cart = useCart?.() || {};
  const cartItems = items.length ? items : (cart.items ?? []);

  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [storeOrigin, setStoreOrigin] = useState({ lat: DEFAULT_LAT, lng: DEFAULT_LNG });
  const [lat, setLat] = useState(null);
  const [lng, setLng] = useState(null);
  const [distanceKm, setDistanceKm] = useState(0);
  const [distanceSource, setDistanceSource] = useState('');
  const [deliveryFee, setDeliveryFee] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('esewa');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const estimateSeqRef = useRef(0);

  useEffect(() => {
    if (!user) return;
    setPhone((prev) => prev || user.phone || '');
    setAddress((prev) => prev || user.address || '');
  }, [user]);

  async function fetchEstimate(targetLat, targetLng, originFallback = storeOrigin) {
    const seq = ++estimateSeqRef.current;
    const localKm = Number(
      haversineKm(originFallback.lat, originFallback.lng, targetLat, targetLng).toFixed(2)
    );
    const localFee = calcDeliveryCharge(localKm);

    setDistanceKm(localKm);
    setDeliveryFee(localFee);
    setDistanceSource('haversine-fallback');

    try {
      const res = await fetch(
        `${API_BASE}/api/delivery/estimate?lat=${encodeURIComponent(targetLat)}&lng=${encodeURIComponent(targetLng)}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (seq !== estimateSeqRef.current) return;

      const nextOrigin =
        data?.origin &&
        typeof data.origin.lat === 'number' &&
        typeof data.origin.lng === 'number'
          ? { lat: data.origin.lat, lng: data.origin.lng }
          : originFallback;
      setStoreOrigin(nextOrigin);

      const km =
        typeof data.distanceKm === 'number' && Number.isFinite(data.distanceKm)
          ? data.distanceKm
          : localKm;
      const fee =
        typeof data.fee === 'number' && Number.isFinite(data.fee)
          ? data.fee
          : calcDeliveryCharge(km);

      setDistanceKm(km);
      setDeliveryFee(fee);
      if (typeof data.source === 'string') setDistanceSource(data.source);
    } catch {
      // Keep the computed fallback distance and fee
    }
  }

  async function applyPinnedLocation(nextLat, nextLng, noticeText, fillEmptyAddress = false) {
    setLat(nextLat);
    setLng(nextLng);
    if (fillEmptyAddress) {
      setAddress((prev) => prev.trim() || `GPS: ${nextLat}, ${nextLng}`);
    }
    if (noticeText) setLocationNotice(noticeText);
    await fetchEstimate(nextLat, nextLng);
  }

  useEffect(() => {
    if (!token) return;
    let active = true;

    (async () => {
      try {
        const res = await fetch(`${API_BASE}/api/orders/latest-location`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        const loc = data?.location;
        if (!active || !loc) return;

        if (loc.delivery_address) {
          setAddress((prev) => prev || loc.delivery_address);
        }
        if (typeof loc.delivery_lat === 'number' && typeof loc.delivery_lng === 'number') {
          await applyPinnedLocation(
            loc.delivery_lat,
            loc.delivery_lng,
            'Loaded location from your previous order.'
          );
        }
      } catch {
        // Ignore if no previous order location exists
      }
    })();

    return () => {
      active = false;
    };
  }, [token]);

  async function handleUseGpsLocation() {
    setError('');
    setLocationNotice('');

    if (!navigator.geolocation) {
      setError('GPS is unavailable in this browser. Click the map or type your address manually.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const nextLat = Number(coords.latitude.toFixed(6));
        const nextLng = Number(coords.longitude.toFixed(6));
        await applyPinnedLocation(
          nextLat,
          nextLng,
          `GPS pinned (${nextLat}, ${nextLng}).`,
          true
        );
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocationNotice('GPS skipped — click the map or continue with your typed address.');
        } else {
          setError(err.message || 'Could not read GPS location.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!cartItems.length) {
      setError('Your cart is empty.');
      return;
    }

    const cleanPhone = String(phone || '').replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setError('Please enter a valid 10-digit delivery phone number.');
      return;
    }
    if (!address.trim()) {
      setError('Please enter a delivery address.');
      return;
    }

    const normalizedItems = cartItems.map((item) => ({
      product_id: resolveProductId(item),
      quantity: Math.max(1, Number(item?.quantity) || 1),
    }));

    if (normalizedItems.some((item) => item.product_id === null)) {
      setError('One or more cart items is missing a valid product ID.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/api/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({
          items: normalizedItems,
          delivery_address: address.trim(),
          delivery_phone: cleanPhone,
          delivery_lat: lat,
          delivery_lng: lng,
          distance_km: distanceKm,
          payment_method: paymentMethod,
          notes: notes.trim() || undefined,
        }),
      });

      const rawText = await res.text();
      let data = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          throw new Error(`Invalid JSON (${res.status}): ${rawText.slice(0, 120)}`);
        }
      }
      if (!res.ok) {
        throw new Error(data.error || `Could not place order (${res.status}).`);
      }

      if (paymentMethod === 'esewa') {
        if (!submitEsewaForm(data?.esewa)) {
          throw new Error('Missing esewa.form_url or esewa.fields in /api/orders response.');
        }
        return;
      }

      cart.clearCart?.();
      if (onOrderSuccess) onOrderSuccess(data);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  const hasCoords = lat !== null && lng !== null;

  return (
    <section style={styles.shell}>
      <div style={styles.card}>
        <h2 style={styles.heading}>Delivery Details</h2>

        {error && (
          <div
            style={{
              background: '#fef2f2',
              color: '#991b1b',
              border: '1px solid #fecaca',
              borderRadius: 10,
              padding: '10px 12px',
              marginBottom: 14,
              fontSize: '0.9rem',
            }}
          >
            {error}
          </div>
        )}

        {locationNotice && (
          <div
            style={{
              background: '#eef5f0',
              color: '#1b4332',
              border: '1px solid #b7d1c1',
              borderRadius: 10,
              padding: '10px 12px',
              marginBottom: 14,
              fontSize: '0.9rem',
            }}
          >
            {locationNotice}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={styles.field}>
            <label htmlFor="checkout-phone" style={styles.label}>
              Delivery Phone
            </label>
            <input
              id="checkout-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="97798XXXXXXXX"
              style={styles.control}
              required
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="checkout-address" style={styles.label}>
              Delivery Address
            </label>
            <div style={styles.gpsRow}>
              <input
                id="checkout-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Street / Landmark"
                style={{ ...styles.control, flex: '1 1 200px' }}
                required
              />
              <button
                type="button"
                onClick={handleUseGpsLocation}
                disabled={locating}
                style={{ ...styles.gpsBtn, opacity: locating ? 0.7 : 1 }}
              >
                {locating ? 'Locating…' : 'GPS'}
              </button>
            </div>
          </div>

          <div style={styles.field}>
            <label htmlFor="checkout-payment" style={styles.label}>
              Payment Method
            </label>
            <select
              id="checkout-payment"
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              style={styles.control}
            >
              <option value="esewa">eSewa</option>
              <option value="cod">Cash on Delivery</option>
            </select>
          </div>

          <div style={styles.field}>
            <label htmlFor="checkout-notes" style={styles.label}>
              Notes (optional)
            </label>
            <input
              id="checkout-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Gate code, call on arrival, etc."
              style={styles.control}
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !cartItems.length}
            style={{ ...styles.submitBtn, opacity: submitting || !cartItems.length ? 0.7 : 1 }}
          >
            {submitting ? 'Placing order…' : 'Place Order'}
          </button>
        </form>
      </div>

      <aside style={styles.card}>
        <h3 style={styles.subHeading}>Map & Delivery Amount</h3>

        <div style={styles.mapBox}>
          <DeliveryMap
            lat={lat}
            lng={lng}
            onSelectLocation={(nextLat, nextLng) =>
              applyPinnedLocation(nextLat, nextLng, `Pin moved to ${nextLat}, ${nextLng}.`)
            }
          />
        </div>

        <div style={styles.row}>
          <span>Items</span>
          <strong>{cartItems.length}</strong>
        </div>
        <div style={styles.row}>
          <span>Location</span>
          <span>{hasCoords ? `${lat}, ${lng}` : 'GPS'}</span>
        </div>
        <div style={styles.row}>
          <span>Road Distance</span>
          <span>
            {hasCoords
              ? `${distanceKm} km${distanceSource === 'haversine-fallback' ? ' (est.)' : ''}`
              : '—'}
          </span>
        </div>
        <div style={styles.totalRow}>
          <span>Delivery Amount</span>
          <span>{deliveryFee !== null ? `Rs. ${deliveryFee}` : '—'}</span>
        </div>
      </aside>
    </section>
  );
}
