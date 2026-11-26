import type { SessionReceipt } from "../lib/receipt";

/** The closed session, in the logbook's voice. One action leaves it. */
export function SessionReceiptView({
  receipt,
  onDone,
}: {
  receipt: SessionReceipt;
  onDone: () => void;
}) {
  return (
    <section className="session-receipt" aria-labelledby="session-receipt-title">
      <header>
        <h1 id="session-receipt-title" className="page-title">
          {receipt.dayName}
        </h1>
        <p className="page-subtitle">{receipt.date}</p>
      </header>
      <p className="session-receipt-summary">{receipt.summary}</p>
      <div className="glass session-receipt-panel">
        <ul>
          {receipt.rows.map((row) => (
            <li key={row.label} className="session-receipt-row">
              <span>{row.label}</span>
              <span className="tnum">{row.value}</span>
            </li>
          ))}
        </ul>
        {receipt.records.length > 0 ? (
          <>
            <h2 className="session-receipt-heading">New best estimates</h2>
            <ul>
              {receipt.records.map((record) => (
                <li key={record.id} className="session-receipt-row">
                  <span className="session-receipt-name">{record.name}</span>
                  <span className="tnum">{record.estimate}</span>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
      <button
        type="button"
        className="btn-primary h-12 w-full rounded-pill text-[15px] font-semibold"
        onClick={onDone}
      >
        Done
      </button>
    </section>
  );
}
