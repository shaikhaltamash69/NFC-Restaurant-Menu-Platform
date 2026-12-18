import { retryFailedOrderRefund } from "@/app/actions/order-refunds";

export type RefundFailure = {
  orderId: string;
  restaurantId: string;
  restaurantName?: string;
  orderNumber: number;
  customerName: string;
  totalPaise: number;
  errorCode: string | null;
  attemptCount: number;
  nextAttemptAt: string | Date | null;
  manualRequired: boolean;
  updatedAt: string | Date;
};

export function RefundFailurePanel({ failures, allowRetry = false }: { failures: RefundFailure[]; allowRetry?: boolean }) {
  if (!failures.length) return null;
  return (
    <section aria-labelledby="refund-failures-title" className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
      <div className="mb-3">
        <h2 id="refund-failures-title" className="font-semibold">Refunds need attention</h2>
        <p className="mt-1 text-sm opacity-80">Check these orders. Automatic retries stop after five attempts.</p>
      </div>
      <ul className="space-y-3">
        {failures.map((failure) => {
          const retryAt = failure.nextAttemptAt ? new Date(failure.nextAttemptAt) : null;
          const canRetry = !failure.manualRequired && failure.attemptCount < 5 && (!retryAt || retryAt.getTime() <= Date.now());
          return (
            <li key={failure.orderId} className="flex flex-col gap-2 rounded-xl border border-amber-300/70 bg-white/60 p-3 dark:border-amber-800/70 dark:bg-black/10 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 text-sm">
                <p className="font-medium">{failure.restaurantName ? `${failure.restaurantName} · ` : ""}Order #{failure.orderNumber} · {failure.customerName}</p>
                <p className="mt-0.5 text-xs opacity-75">₹{(failure.totalPaise / 100).toFixed(2)} · {failure.errorCode ?? "Refund status requires review"} · {failure.attemptCount}/5 attempts</p>
                {failure.manualRequired && <p className="mt-1 text-xs font-semibold">Retry limit reached. Contact the customer and resolve this in Razorpay.</p>}
                {!failure.manualRequired && retryAt && retryAt.getTime() > Date.now() && <p className="mt-1 text-xs">Next retry available {retryAt.toLocaleString("en-IN")}.</p>}
              </div>
              {allowRetry && canRetry && (
                <form action={retryFailedOrderRefund} className="shrink-0">
                  <input type="hidden" name="orderId" value={failure.orderId} />
                  <input type="hidden" name="restaurantId" value={failure.restaurantId} />
                  <button type="submit" className="rounded-lg bg-amber-700 px-3 py-2 text-sm font-semibold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400">Retry refund</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
