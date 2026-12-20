"use client";

import { useState } from "react";
import { findProduct } from "@/data/catalog";
import { amount, qtyText, rupiah, wibClock } from "@/lib/format";
import type { Strings } from "@/lib/i18n";
import { confirmationText, deliveryLabel, lineIssues, orderSubtotal, paymentLabel, productName } from "@/lib/order";
import type { Lang, Line, Order } from "@/lib/types";
import { CheckIcon, WarnIcon } from "./icons";

function LineRow({ line, lang, t, index }: { line: Line; lang: Lang; t: Strings; index: number }) {
  const cancelled = line.flags.includes("cancelled");
  const unknown = !line.productId;
  const product = line.productId ? findProduct(line.productId) : undefined;
  const other = product && lang === "en" ? product.name.id : undefined;
  const issues = lineIssues(line);
  const priced = line.sellUnit && line.unit !== line.sellUnit && !unknown ? `${amount(line.sellQty, lang)} ${line.sellUnit} × ${rupiah(line.price)}` : !unknown ? `@ ${rupiah(line.price)}` : "";
  return (
    <li className={`tl ${cancelled ? "tl-cancel" : ""} ${issues.length ? "tl-warn" : ""}`} style={{ animationDelay: `${index * 110}ms` }}>
      <div className="tl-main">
        <span className="tl-name">
          <i className={`cat cat-${product?.cat ?? "none"}`} aria-hidden="true" />
          <span>
            {productName(line, lang)}
            {other && <small> · {other}</small>}
          </span>
        </span>
        <span className="tl-qty">
          {line.previous && (
            <s className="tl-was" title={t.previously}>
              {qtyText(line.previous.qty, line.previous.unit, lang)}
            </s>
          )}
          {qtyText(line.qty, line.unit, lang)}
        </span>
        <span className="tl-sub">{unknown ? "—" : rupiah(line.subtotal)}</span>
      </div>
      {(line.note || priced || line.flags.length > 0) && (
        <div className="tl-meta">
          {priced && <span className="tl-price">{priced}</span>}
          {line.note && <span className="tl-note">↳ {line.note}</span>}
          {line.flags
            .filter((flag) => flag !== "unknown" || unknown)
            .map((flag) => (
              <span key={flag} className={`flag flag-${flag}`}>
                {flag === "corrected" ? "✎" : flag === "cancelled" ? "✕" : <WarnIcon size={11} />} {t.flags[flag]}
              </span>
            ))}
        </div>
      )}
    </li>
  );
}

export function Ticket({ t, lang, order, building, confirmed, onConfirm }: { t: Strings; lang: Lang; order?: Order; building: boolean; confirmed: boolean; onConfirm: (order: Order) => void }) {
  const [copied, setCopied] = useState(false);
  if (!order) {
    return (
      <div className="ticket-col">
        <div className="ticket ticket-empty">
          <div className="ticket-ghost" aria-hidden="true">
            {Array.from({ length: 6 }, (_, i) => (
              <i key={i} style={{ width: `${88 - i * 9}%` }} />
            ))}
          </div>
          <p>{t.ticketEmpty}</p>
        </div>
      </div>
    );
  }
  const subtotal = orderSubtotal(order);
  const fee = order.total - subtotal;
  const now = Date.now();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(confirmationText(order, lang, now).replace(/\*/g, ""));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <div className="ticket-col">
      <article className={`ticket ${building ? "is-building" : ""}`} aria-label={t.ticketTitle}>
        <header className="ticket-head">
          <div>
            <span className="ticket-kicker">{t.ticketTitle}</span>
            <h3>{order.code}</h3>
          </div>
          <span className="ticket-time">
            {wibClock(order.createdAt)} WIB
            <small>{order.mode === "ai" ? "AI" : "Quick"}</small>
          </span>
        </header>

        <dl className="ticket-info">
          <div>
            <dt>{t.customer}</dt>
            <dd>
              <span className="dot" style={{ background: order.customer.color }} />
              {order.customer.name || t.newCustomer}
              <em className={order.customer.known ? "badge" : "badge badge-new"}>{order.customer.known ? t.regular : t.newCustomer}</em>
            </dd>
          </div>
          <div>
            <dt>{t.deliver}</dt>
            <dd>{deliveryLabel(order.delivery, lang, order.createdAt)}</dd>
          </div>
          <div>
            <dt>{t.address}</dt>
            <dd className={order.address ? "" : "warn-text"}>
              {order.address || t.addressMissing}
              {order.addressFromHistory && <em className="badge">{t.addressHistory}</em>}
            </dd>
          </div>
          <div>
            <dt>{t.payment}</dt>
            <dd className={order.payment ? "" : "warn-text"}>{paymentLabel(order.payment, lang)}</dd>
          </div>
        </dl>

        <div className="ticket-cols" aria-hidden="true">
          <span>{t.item}</span>
          <span>{t.qty}</span>
          <span>{t.subtotal}</span>
        </div>
        <ul className="ticket-lines">
          {order.lines.map((line, i) => (
            <LineRow key={`${line.productId ?? line.heard}-${i}`} line={line} lang={lang} t={t} index={i} />
          ))}
        </ul>

        <div className="ticket-sum">
          <div>
            <span>{t.subtotal}</span>
            <span>{rupiah(subtotal)}</span>
          </div>
          <div>
            <span>{t.delivery}</span>
            <span>{fee ? rupiah(fee) : t.free}</span>
          </div>
          <div className="ticket-total">
            <span>{t.total}</span>
            <b>{rupiah(order.total)}</b>
          </div>
        </div>

        <div className={`ticket-check ${order.issues ? "has-issues" : ""}`}>
          {order.issues ? <WarnIcon /> : <CheckIcon />} {order.issues ? t.issues(order.issues) : t.issuesNone}
        </div>

        <div className="ticket-actions">
          <button type="button" className="btn btn-wa" onClick={() => onConfirm(order)} disabled={confirmed || building}>
            {confirmed ? (
              <>
                <CheckIcon /> {t.confirmed}
              </>
            ) : (
              t.confirm
            )}
          </button>
          <button type="button" className="btn btn-line" onClick={() => void copy()}>
            {copied ? t.copied : t.copy}
          </button>
        </div>
      </article>
    </div>
  );
}
