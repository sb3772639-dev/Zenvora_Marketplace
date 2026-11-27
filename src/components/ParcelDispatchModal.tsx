import React, { useState } from 'react';
import { Check, Copy, MapPin, Phone, Printer, Store, Truck, X } from 'lucide-react';
import { buildRiderDispatchBrief, getDeliveryOptionMeta } from '../lib/deliveryPartners';
import { formatPkr } from '../lib/formatters';
import type { Order, SellerOrder } from '../types/marketplace';

interface ParcelDispatchModalProps {
  subOrder: SellerOrder;
  parentOrder?: Order;
  onClose: () => void;
}

export function ParcelDispatchModal({
  subOrder,
  parentOrder,
  onClose,
}: ParcelDispatchModalProps) {
  const [copied, setCopied] = useState(false);

  const deliveryMeta = getDeliveryOptionMeta(subOrder.deliveryMethod ?? parentOrder?.deliveryMethod);
  const serviceName = subOrder.courier || parentOrder?.deliveryLabel || deliveryMeta.name;
  const deliveryFee = subOrder.deliveryFeePkr ?? parentOrder?.shippingPkr ?? 0;
  const codCollect =
    subOrder.paymentMethod === 'cod' && subOrder.paymentStatus !== 'paid'
      ? parentOrder?.totalPkr ?? subOrder.subtotalPkr + deliveryFee
      : 0;

  async function handleCopyBrief() {
    const brief = buildRiderDispatchBrief(subOrder, parentOrder);
    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E291F]/60 p-4 overflow-y-auto">
      <div className="bg-[#FFFDF7] border border-[#E6D9B8] rounded-2xl w-full max-w-xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#EFE4C6]">
          <div>
            <div className="text-xs font-semibold text-[#4D694E]">Zenvora Parcel Dispatch Slip</div>
            <h2 className="text-lg font-extrabold text-[#1E291F] font-mono">
              Order #{subOrder.orderNumber}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dispatch slip"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#475648] hover:bg-[#FFF8E6]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8] space-y-1">
            <div className="font-bold text-[#4D694E] flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" />
              Pickup From (Seller)
            </div>
            <div className="font-bold text-[#1E291F]">{subOrder.storeName}</div>
            <div className="text-[#475648]">Dispatch Service: {serviceName}</div>
            {subOrder.trackingNumber && (
              <div className="font-mono text-[#1E291F]">Ref: {subOrder.trackingNumber}</div>
            )}
          </div>

          <div className="p-3.5 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6] space-y-1">
            <div className="font-bold text-[#4D694E] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              Deliver To (Customer)
            </div>
            <div className="font-bold text-[#1E291F]">{subOrder.customerName}</div>
            {subOrder.customerPhone && (
              <div className="font-mono text-[#1E291F] flex items-center gap-1">
                <Phone className="w-3 h-3 text-[#4D694E]" />
                {subOrder.customerPhone}
              </div>
            )}
            <div className="text-[#354436]">
              {subOrder.shippingAddress}, {subOrder.shippingCity}
            </div>
          </div>
        </div>

        {(subOrder.riderName || subOrder.riderPhone) && (
          <div className="p-3.5 rounded-xl bg-[#FFF8E6] border border-[#D6C79E] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-[#1E291F]">
              <Truck className="w-4 h-4 text-[#4D694E]" />
              <span>Assigned Rider: {subOrder.riderName || 'Courier Rider'}</span>
            </div>
            {subOrder.riderPhone && (
              <span className="font-mono font-bold text-[#4D694E]">{subOrder.riderPhone}</span>
            )}
          </div>
        )}

        <div className="rounded-xl border border-[#E6D9B8] overflow-hidden">
          <div className="px-4 py-2 bg-[#FFF8E6] border-b border-[#E6D9B8] text-xs font-bold text-[#1E291F]">
            Parcel Contents ({subOrder.items.reduce((s, i) => s + i.quantity, 0)} items)
          </div>
          <div className="p-4 space-y-1.5 text-xs text-[#354436]">
            {subOrder.items.map((item, idx) => (
              <div key={idx} className="flex justify-between gap-2">
                <span>
                  {item.quantity}x {item.productName} ({item.variantLabel})
                </span>
                <span className="font-semibold tabular-nums text-[#1E291F]">
                  {formatPkr(item.lineTotalPkr)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
          <div className="p-3 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8]">
            <div className="text-[#667567]">Delivery Fee</div>
            <div className="font-bold text-[#1E291F] mt-0.5">
              {deliveryFee === 0 ? 'Free' : formatPkr(deliveryFee)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#FFF8E6] border border-[#E6D9B8]">
            <div className="text-[#667567]">Collect on Delivery</div>
            <div className="font-extrabold text-[#4D694E] mt-0.5">
              {codCollect > 0 ? formatPkr(codCollect) : 'PAID (PKR 0)'}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#EEF3EE] border border-[#C5D5C6]">
            <div className="text-[#475648]">Handoff PIN</div>
            <div className="font-mono font-extrabold text-[#1E291F] mt-0.5">
              {subOrder.deliveryPin || 'N/A'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2.5 pt-2 border-t border-[#EFE4C6]">
          <button
            type="button"
            onClick={() => void handleCopyBrief()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4D694E] text-[#FFF3D5] text-xs font-bold hover:bg-[#3B523C] transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied for InDrive / Yango / Bykea' : 'Copy Rider Dispatch Details'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#D6C79E] bg-[#FFF8E6] text-xs font-bold text-[#1E291F] hover:border-[#4D694E]"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Label
          </button>
        </div>
      </div>
    </div>
  );
}
