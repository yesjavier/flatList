"use client";

import { useState } from "react";
import { FlatProvider } from "@/components/FlatProvider";
import { ActiveRunBanner } from "@/components/runs/ActiveRunBanner";
import { ListScreen } from "@/components/list/ListScreen";
import { ShopScreen } from "@/components/shop/ShopScreen";
import { SubstituteScreen } from "@/components/shop/SubstituteScreen";
import { TicketReview } from "@/components/tickets/TicketReview";
import { BalanceScreen } from "@/components/balance/BalanceScreen";
import { SettingsScreen } from "@/components/settings/SettingsScreen";
import { TabBar } from "@/components/TabBar";
import { Avatar, cx } from "@/components/ui";
import {
  previewBalances,
  previewFlat,
  previewItems,
  previewLines,
  previewMe,
  previewMembers,
  previewPayments,
  previewPrices,
  previewRun,
  previewShares,
  previewShopCounts,
  previewStaples,
  previewTrip,
} from "@/lib/preview-data";

/**
 * Every screen, with sample data, no backend.
 *
 * These are the real components rather than mock-ups, so what you criticise
 * here is what ships. The trade is that anything which writes to the database
 * fails — the point of this page is looking, not using.
 */

const SCREENS = [
  { id: "list", label: "List" },
  { id: "shop", label: "Shop" },
  { id: "ticket", label: "Ticket" },
  { id: "balance", label: "Balance" },
  { id: "substitute", label: "Substitute" },
  { id: "settings", label: "Settings" },
] as const;

type ScreenId = (typeof SCREENS)[number]["id"];

export default function PreviewPage() {
  const [screen, setScreen] = useState<ScreenId>("list");
  const [showRun, setShowRun] = useState(true);

  return (
    <FlatProvider flat={previewFlat} members={previewMembers} me={previewMe}>
      <div className="min-h-dvh bg-chalk">
        {/* Preview chrome — not part of the app. */}
        <div className="sticky top-0 z-50 border-b border-hairline bg-surface/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-lg flex-wrap items-center gap-1.5 px-4 py-2.5">
            <span className="stamp mr-1">Preview</span>
            {SCREENS.map((option) => (
              <button
                key={option.id}
                onClick={() => setScreen(option.id)}
                aria-pressed={screen === option.id}
                className={cx(
                  "h-8 rounded-full px-3 text-[13px] font-medium transition-colors",
                  screen === option.id
                    ? "bg-cobalt text-white"
                    : "bg-sunk text-slate hover:text-ink",
                )}
              >
                {option.label}
              </button>
            ))}
            <button
              onClick={() => setShowRun((v) => !v)}
              aria-pressed={showRun}
              className={cx(
                "ml-auto h-8 rounded-full px-3 text-[13px] font-medium transition-colors",
                showRun ? "bg-citron text-ink" : "bg-sunk text-slate",
              )}
            >
              Shop run
            </button>
          </div>
        </div>

        {/* The app's own shell, reproduced so screens sit in real context. */}
        <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
          <header className="sticky top-[3.25rem] z-30 bg-chalk/90 px-5 pt-3 pb-3 backdrop-blur-sm">
            <div className="flex items-center justify-between gap-3">
              <span className="stamp block flex-1">{previewFlat.name}</span>
              <div className="flex items-center -space-x-2">
                {previewMembers.map((member) => (
                  <span key={member.id} className="rounded-full ring-2 ring-chalk">
                    <Avatar
                      emoji={member.avatar_emoji}
                      name={member.display_name}
                      size={26}
                    />
                  </span>
                ))}
              </div>
            </div>
          </header>

          <main className="flex-1 px-5 pb-28">
            <ActiveRunBanner initialRun={showRun ? previewRun : null} />

            {screen === "list" ? (
              <ListScreen initialItems={previewItems} staples={previewStaples} />
            ) : screen === "shop" ? (
              <ShopScreen items={previewItems} history={previewPrices} />
            ) : screen === "ticket" ? (
              <TicketReview
                trip={previewTrip}
                lines={previewLines}
                shares={previewShares}
              />
            ) : screen === "balance" ? (
              <BalanceScreen
                balances={previewBalances}
                payments={previewPayments}
                shopCounts={previewShopCounts}
                lookback={10}
              />
            ) : screen === "substitute" ? (
              <SubstituteScreen
                initialItem="Pan de molde integral"
                listNames={previewItems.map((i) => i.name)}
              />
            ) : (
              <SettingsScreen />
            )}
          </main>

          <TabBar />
        </div>
      </div>
    </FlatProvider>
  );
}
