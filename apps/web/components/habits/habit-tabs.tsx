"use client";

import type { ComponentType, ReactNode } from "react";
import { Button } from "@repo/ui/button";

import { fontMono, navItems } from "./constants";
import type { HabitTabId } from "./constants";

type HabitTabsShellProps = {
  activeTab: HabitTabId;
  onTabChange: (tab: HabitTabId) => void;
  children: ReactNode;
};

type WithHabitTabsProps = {
  activeTab: HabitTabId;
  onTabChange: (tab: HabitTabId) => void;
};

type HabitTabOutletProps = {
  activeTab: HabitTabId;
  views: Record<HabitTabId, ReactNode>;
};

type HabitTabsProps = Omit<HabitTabOutletProps, "activeTab"> & WithHabitTabsProps;

function HabitTabsShell({ activeTab, onTabChange, children }: HabitTabsShellProps) {
  return (
    <section aria-label="Habit workspace">
      <div className="flex flex-col gap-3 rounded-[20px] border border-[var(--c-border)] bg-[var(--c-surface)] p-2 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto overflow-y-hidden"
          role="tablist"
          aria-label="Habit sections"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;

            return (
              <Button
                key={item.id}
                type="button"
                variant="ghost"
                role="tab"
                aria-selected={isActive}
                aria-controls={`habit-tabpanel-${item.id}`}
                id={`habit-tab-${item.id}`}
                onClick={() => onTabChange(item.id)}
                className={`relative h-10 rounded-[13px] px-4 text-sm transition-all duration-200 cursor-pointer ${
                  isActive
                    ? "app-gradient-btn font-semibold border border-[#3ae484]/60 text-[#07140c]"
                    : "text-[var(--c-muted)] hover:bg-[var(--c-inset)] hover:text-[var(--c-text)]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Button>
            );
          })}
        </div>

        <div
          className="app-inset hidden shrink-0 items-center gap-2 rounded-[12px] px-3 py-2 text-[11px] uppercase tracking-[0.18em] text-[var(--c-muted)] sm:flex"
          style={fontMono}
        >
          <span className="h-2 w-2 rounded-full bg-[#3ae484]" />
          {activeTab}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`habit-tabpanel-${activeTab}`}
        aria-labelledby={`habit-tab-${activeTab}`}
        className="pt-7"
      >
        {children}
      </div>
    </section>
  );
}

function HabitTabOutlet({ activeTab, views }: HabitTabOutletProps) {
  return <>{views[activeTab]}</>;
}

export function withHabitTabs(WrappedComponent: ComponentType<HabitTabOutletProps>) {
  function HabitTabsController({ activeTab, onTabChange, views }: HabitTabsProps) {
    return (
      <HabitTabsShell activeTab={activeTab} onTabChange={onTabChange}>
        <WrappedComponent activeTab={activeTab} views={views} />
      </HabitTabsShell>
    );
  }

  HabitTabsController.displayName = `withHabitTabs(${
    WrappedComponent.displayName || WrappedComponent.name || "Component"
  })`;

  return HabitTabsController;
}

export const HabitTabs = withHabitTabs(HabitTabOutlet);
