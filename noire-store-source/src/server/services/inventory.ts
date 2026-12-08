import { and, eq, lte } from 'drizzle-orm';
import { db, runImmediateTransaction, sqlite } from '../../db/index.ts';
import { inventory, inventoryReservations, orders, payments } from '../../db/schema.ts';

/**
 * Atomically releases expired inventory reservations and marks unpaid
 * pending orders/payments as expired so reserved stock returns to pool.
 */
export function releaseExpiredReservations(): number {
  const nowIso = new Date().toISOString();

  return runImmediateTransaction(() => {
    const expiredList = db
      .select()
      .from(inventoryReservations)
      .where(
        and(
          eq(inventoryReservations.status, 'active'),
          lte(inventoryReservations.expiresAt, nowIso)
        )
      )
      .all();

    if (expiredList.length === 0) return 0;

    const affectedOrderIds = new Set<number>();

    for (const resv of expiredList) {
      db.update(inventoryReservations)
        .set({ status: 'expired', updatedAt: nowIso })
        .where(eq(inventoryReservations.id, resv.id))
        .run();

      sqlite
        .prepare(
          `UPDATE inventory
           SET reserved_quantity = MAX(0, reserved_quantity - ?),
               updated_at = ?
           WHERE variant_id = ?`
        )
        .run(resv.quantity, nowIso, resv.variantId);

      affectedOrderIds.add(resv.orderId);
    }

    for (const orderId of affectedOrderIds) {
      const order = db.select().from(orders).where(eq(orders.id, orderId)).get();
      if (order && order.paymentStatus === 'pending' && order.status === 'pending_payment') {
        db.update(orders)
          .set({ paymentStatus: 'expired', updatedAt: nowIso })
          .where(eq(orders.id, orderId))
          .run();

        db.update(payments)
          .set({
            status: 'expired',
            failureReason: 'مهلت رزرو موجودی و پرداخت به پایان رسید.',
            updatedAt: nowIso,
          })
          .where(and(eq(payments.orderId, orderId), eq(payments.status, 'pending')))
          .run();
      }
    }

    return expiredList.length;
  });
}

export function getVariantAvailableStock(variantId: number): number {
  const row = db
    .select()
    .from(inventory)
    .where(eq(inventory.variantId, variantId))
    .get();
  if (!row) return 0;
  return Math.max(0, row.stockQuantity - row.reservedQuantity);
}
