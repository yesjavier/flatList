import Link from "next/link";
import { ScanCapture } from "@/components/tickets/ScanCapture";

export default function NewTicketPage() {
  return (
    <div>
      <Link
        href="/tickets"
        className="stamp inline-flex items-center gap-1 pt-1 hover:text-ink"
      >
        ← Tickets
      </Link>

      <h1 className="display mt-3 text-[2.25rem] text-ink">
        Photograph
        <br />
        the ticket
      </h1>
      <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-slate">
        Every line gets read, priced and matched against what people asked for.
        You check it over before anything lands on the balance.
      </p>

      <div className="mt-7">
        <ScanCapture />
      </div>
    </div>
  );
}
