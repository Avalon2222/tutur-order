"use client";

import { categories, findProduct } from "@/data/catalog";
import { qtyText, rupiah } from "@/lib/format";
import type { Strings } from "@/lib/i18n";
import { deliveryLabel, shoppingList } from "@/lib/order";
import type { Lang, Order, OrderStatus } from "@/lib/types";

const COLUMNS: OrderStatus[] = ["new", "confirmed", "packed", "sent"];

export function Board({ t, lang, orders, onAdvance, onReset }: { t: Strings; lang: Lang; orders: Order[]; onAdvance: (id: string) => void; onReset: () => void }) {
  const list = shoppingList(orders);
  const revenue = orders.reduce((sum, o) => sum + o.total, 0);
  const minutes = Math.round(orders.reduce((sum, o) => sum + (o.durationSec * 2.5) / 60 + 1.5, 0));

  return (
    <section className="section board" id="board">
      <div className="section-head row">
        <div>
          <h2>{t.boardTitle}</h2>
          <p>{t.boardLead}</p>
        </div>
        {orders.length > 0 && (
          <button type="button" className="btn btn-line small" onClick={onReset}>
            ↺ {t.reset}
          </button>
        )}
      </div>

      <div className="kpis">
        <div className="kpi">
          <span>{t.ordersLabel}</span>
          <b>{orders.length}</b>
        </div>
        <div className="kpi">
          <span>{t.revenue}</span>
          <b>{rupiah(revenue)}</b>
        </div>
        <div className="kpi kpi-accent" title={t.savedNote}>
          <span>{t.minutesSaved}</span>
          <b>{t.minutesValue(minutes)}</b>
          <small>{t.savedNote}</small>
        </div>
      </div>

      <div className="board-grid">
        <div className="kanban">
          {COLUMNS.map((status) => {
            const inColumn = orders.filter((o) => o.status === status);
            return (
              <div key={status} className={`kcol kcol-${status}`}>
                <h3>
                  {t.statuses[status]} <span>{inColumn.length}</span>
                </h3>
                {inColumn.length === 0 && <p className="kempty">—</p>}
                {inColumn.map((order) => (
                  <article key={order.id} className="kcard">
                    <div className="kcard-top">
                      <span className="dot" style={{ background: order.customer.color }} />
                      <b>{order.customer.name || t.newCustomer}</b>
                      <code>{order.code}</code>
                    </div>
                    <p>
                      {order.itemCount} item · <b>{rupiah(order.total)}</b>
                    </p>
                    <small>{deliveryLabel(order.delivery, lang, order.createdAt).split(" · ")[1]}</small>
                    {order.issues > 0 && <em className="kissue">⚠ {order.issues}</em>}
                    {status !== "sent" && (
                      <button type="button" className="link-btn" onClick={() => onAdvance(order.id)}>
                        {t.advance}: {t.statuses[COLUMNS[COLUMNS.indexOf(status) + 1]!]} →
                      </button>
                    )}
                  </article>
                ))}
              </div>
            );
          })}
          {orders.length === 0 && <p className="board-empty">{t.boardEmpty}</p>}
        </div>

        <aside className="shopping">
          <h3>🛒 {t.shoppingTitle}</h3>
          <p>{t.shoppingLead}</p>
          {list.length === 0 ? (
            <p className="kempty">{t.shoppingEmpty}</p>
          ) : (
            <ul>
              {list.map((entry) => {
                const product = findProduct(entry.productId)!;
                return (
                  <li key={`${entry.productId}-${entry.unit}`}>
                    <i className="cat-dot" style={{ background: categories[product.cat].color }} aria-hidden="true" />
                    <span className="sl-name">{product.name[lang]}</span>
                    <b>{qtyText(entry.qty, entry.unit, lang)}</b>
                    <small>{t.fromOrders(entry.orders)}</small>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </section>
  );
}
