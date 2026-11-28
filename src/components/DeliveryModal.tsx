import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  LocateFixed,
  MapPin,
  Navigation,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  DELIVERY_OPTIONS,
  detectBrowserLocation,
  getDeliveryFeePkr,
  getDeliveryOptionMeta,
  PAKISTAN_CITY_AREAS,
} from '../lib/deliveryPartners';
import { formatPkr, PAKISTAN_CITIES } from '../lib/formatters';
import type { DeliveryLocation } from '../types/marketplace';

interface DeliveryModalProps {
  open: boolean;
  onClose: () => void;
  onCheckout: () => void;
  onBrowse: () => void;
}

export function DeliveryModal({
  open,
  onClose,
  onCheckout,
  onBrowse,
}: DeliveryModalProps) {
  const { customerProfile } = useAuth();
  const {
    cart,
    cartSubtotalPkr,
    settings,
    deliveryMethod,
    setDeliveryMethod,
    deliveryLocation,
    setDeliveryLocation,
  } = useMarketplace();

  const [city, setCity] = useState(deliveryLocation.city || 'Karachi');
  const [area, setArea] = useState(deliveryLocation.area || '');
  const [address, setAddress] = useState(deliveryLocation.address || '');
  const [postalCode, setPostalCode] = useState(deliveryLocation.postalCode || '');
  const [phone, setPhone] = useState(deliveryLocation.phone || '');
  const [instructions, setInstructions] = useState(deliveryLocation.instructions || '');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    typeof deliveryLocation.latitude === 'number' && typeof deliveryLocation.longitude === 'number'
      ? { lat: deliveryLocation.latitude, lng: deliveryLocation.longitude }
      : null
  );
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [locSuccess, setLocSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCity(deliveryLocation.city || customerProfile?.city || 'Karachi');
    setArea(deliveryLocation.area || '');
    setAddress(deliveryLocation.address || customerProfile?.address || '');
    setPostalCode(deliveryLocation.postalCode || customerProfile?.postalCode || '');
    setPhone(deliveryLocation.phone || customerProfile?.phone || '');
    setInstructions(deliveryLocation.instructions || '');
    setCoords(
      typeof deliveryLocation.latitude === 'number' && typeof deliveryLocation.longitude === 'number'
        ? { lat: deliveryLocation.latitude, lng: deliveryLocation.longitude }
        : null
    );
    setLocError(null);
    setLocSuccess(null);
  }, [open, deliveryLocation, customerProfile]);

  if (!open) return null;

  const previewSubtotal = cartSubtotalPkr > 0 ? cartSubtotalPkr : 1000;
  const selectedMeta = getDeliveryOptionMeta(deliveryMethod);
  const selectedFee = getDeliveryFeePkr(deliveryMethod, previewSubtotal, settings);

  async function handleDetectLocation() {
    setLocating(true);
    setLocError(null);
    setLocSuccess(null);
    try {
      const detected = await detectBrowserLocation();
      setCity(detected.city);
      setArea(detected.area);
      setAddress(detected.address);
      if (detected.postalCode) setPostalCode(detected.postalCode);
      setCoords({ lat: detected.latitude, lng: detected.longitude });
      setDeliveryLocation({
        city: detected.city,
        area: detected.area,
        address: detected.address,
        postalCode: detected.postalCode || postalCode,
        phone: phone.trim(),
        instructions: instructions.trim(),
        latitude: detected.latitude,
        longitude: detected.longitude,
      });
      const sourceLabel =
        detected.source === 'gps'
          ? 'Live GPS Pin Detected'
          : detected.source === 'ip'
          ? 'Auto-Detected via Network'
          : 'Auto-Detected Karachi Hub';
      setLocSuccess(`${sourceLabel}: ${detected.city}${detected.area ? ` · ${detected.area}` : ''} (${detected.latitude}, ${detected.longitude})`);
    } catch (err) {
      setLocError(err instanceof Error ? err.message : 'Unable to detect location.');
    } finally {
      setLocating(false);
    }
  }

  function buildLocationPayload(): DeliveryLocation {
    const combinedAddress =
      area.trim() && address.trim() && !address.toLowerCase().includes(area.trim().toLowerCase())
        ? `${address.trim()}, ${area.trim()}`
        : address.trim();
    return {
      city,
      area: area.trim(),
      address: combinedAddress || address.trim(),
      postalCode: postalCode.trim(),
      phone: phone.trim(),
      instructions: instructions.trim(),
      ...(coords ? { latitude: coords.lat, longitude: coords.lng } : {}),
    };
  }

  function handleSave(nextAction?: 'checkout' | 'browse') {
    setDeliveryLocation(buildLocationPayload());
    onClose();
    if (nextAction === 'checkout') onCheckout();
    if (nextAction === 'browse') onBrowse();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E291F]/60 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Delivery and Location Options"
    >
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#E6D9B8] bg-[#FFF8E6] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-lg font-extrabold text-[#1E291F] flex items-center gap-2">
              <Truck className="w-5 h-5 text-[#4D694E]" />
              Delivery & Location Options
            </h2>
            <p className="text-xs text-[#475648] mt-0.5">
              Choose your rider or courier partner and set your delivery location across Pakistan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close delivery options"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#EFE4C6]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* 1. Delivery Partner Selection */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#1E291F] flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#4D694E]" />
                1. Delivery Partner & Rider Charges
              </h3>
              <span className="text-xs font-semibold text-[#4D694E] tabular-nums">
                Free courier over {formatPkr(settings.freeShippingThresholdPkr)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {DELIVERY_OPTIONS.map((opt) => {
                const fee = getDeliveryFeePkr(opt.id, previewSubtotal, settings);
                const selected = deliveryMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDeliveryMethod(opt.id)}
                    className={`p-3.5 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'border-[#4D694E] bg-[#EEF3EE]'
                        : 'border-[#E6D9B8] bg-[#FFFDF7] hover:border-[#B8CAB9]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-[#1E291F]">{opt.name}</div>
                        <div className="text-[11px] font-semibold text-[#4D694E] mt-0.5">{opt.eta}</div>
                        <div className="text-[11px] text-[#667567] mt-1">{opt.description}</div>
                      </div>
                      <span className="text-xs font-extrabold text-[#1E291F] tabular-nums shrink-0">
                        {fee === 0 ? 'Free' : formatPkr(fee)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Delivery Location, GPS & Complete Address */}
          <div className="space-y-4 pt-4 border-t border-[#E6D9B8]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#1E291F] flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#4D694E]" />
                  2. Delivery Location & Address
                </h3>
                <p className="text-xs text-[#667567] mt-0.5">
                  Auto-detect your GPS pin or enter your city, sector, and street address.
                </p>
              </div>

              <button
                type="button"
                disabled={locating}
                onClick={() => void handleDetectLocation()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                {locating ? 'Detecting GPS...' : 'Use Current GPS Location'}
              </button>
            </div>

            {locSuccess && (
              <div className="p-3 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] text-xs text-[#263627] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-[#4D694E] shrink-0" />
                  {locSuccess}
                </span>
                {coords && (
                  <a
                    href={`https://maps.google.com/?q=${coords.lat},${coords.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#4D694E] font-bold hover:underline shrink-0"
                  >
                    <Navigation className="w-3 h-3" />
                    Map Pin
                  </a>
                )}
              </div>
            )}

            {locError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                {locError}
              </div>
            )}

            {customerProfile?.savedAddresses && customerProfile.savedAddresses.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#354436] mb-1.5">Saved Account Addresses</div>
                <div className="flex flex-wrap gap-2">
                  {customerProfile.savedAddresses.map((saved) => (
                    <button
                      key={saved.id}
                      type="button"
                      onClick={() => {
                        setCity(saved.city);
                        setAddress(saved.address);
                        setPostalCode(saved.postalCode);
                        setPhone(saved.phone);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-xs font-semibold text-[#1E291F] hover:border-[#4D694E] hover:bg-[#EEF3EE] transition-colors"
                    >
                      {saved.label} · {saved.city}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] text-sm focus:outline-none focus:border-[#4D694E]"
                >
                  {PAKISTAN_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">
                  Area / Sector / Town
                </label>
                <input
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. DHA Phase 6, Clifton, Gulshan-e-Iqbal"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            {PAKISTAN_CITY_AREAS[city] && PAKISTAN_CITY_AREAS[city].length > 0 && (
              <div>
                <div className="text-xs font-semibold text-[#354436] mb-1.5">
                  Quick Select {city} Areas
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PAKISTAN_CITY_AREAS[city].map((preset) => {
                    const isSelected = area.toLowerCase() === preset.name.toLowerCase();
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setArea(preset.name);
                          setPostalCode(preset.postalCode);
                          setCoords({ lat: preset.lat, lng: preset.lng });
                          if (!address.trim() || address.startsWith('GPS Pin') || address.includes('Shahrah-e-Faisal')) {
                            setAddress(`${preset.name}, ${city}`);
                          }
                          setLocError(null);
                          setLocSuccess(`${city} area selected: ${preset.name} (${preset.postalCode})`);
                        }}
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-[#4D694E] text-[#FFF3D5] border-[#4D694E]'
                            : 'bg-[#FFF8E6] text-[#354436] border-[#D6C79E] hover:border-[#4D694E] hover:text-[#4D694E]'
                        }`}
                      >
                        {preset.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">
                Complete Street Address & Nearby Landmark
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / Flat #, Street, Block, Near Famous Landmark"
                className="w-full px-3.5 py-2 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">
                  Receiver Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#354436] mb-1">Postal Code</label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="54000"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm font-mono focus:outline-none focus:border-[#4D694E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#354436] mb-1">
                Rider Delivery Note (Optional)
              </label>
              <input
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. Call on arrival, leave parcel at main gate"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D6C79E] bg-[#FFF8E6] text-[#1E291F] placeholder:text-[#8B988C] text-sm focus:outline-none focus:border-[#4D694E]"
              />
            </div>
          </div>

          {/* 3. Summary Bar */}
          <div className="p-4 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] flex flex-wrap items-center justify-between gap-3 text-xs text-[#263627]">
            <div className="space-y-0.5">
              <div className="font-bold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#4D694E]" />
                {selectedMeta.name} · {city}
              </div>
              <div className="text-[#475648]">
                Cash on Delivery, JazzCash, Easypaisa & 4-digit Parcel Handoff PIN supported
              </div>
            </div>
            <div className="text-right tabular-nums">
              <div className="text-[11px] text-[#475648]">Estimated Delivery Fee</div>
              <div className="text-sm font-extrabold text-[#4D694E]">
                {selectedFee === 0 ? 'Free' : formatPkr(selectedFee)}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-[#E6D9B8] bg-[#FFF8E6] flex flex-wrap items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleSave()}
            className="px-4 py-2.5 rounded-xl border border-[#D6C79E] bg-[#FFFDF7] text-xs font-bold text-[#1E291F] hover:border-[#4D694E] hover:text-[#4D694E] transition-colors"
          >
            Save Location & Service
          </button>
          {cart.length > 0 ? (
            <button
              type="button"
              onClick={() => handleSave('checkout')}
              className="px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
            >
              Save & Proceed to Checkout →
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSave('browse')}
              className="px-5 py-2.5 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
            >
              Save & Browse Products →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
