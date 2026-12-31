"use client";

import { createContext, useContext, type ReactNode } from "react";
import { NAV_ITEMS, withTechnologyMenuLinks, type TechnologyMenuLink } from "./navigation-items";

const SiteNavigationContext = createContext(NAV_ITEMS);

export function SiteNavigationProvider({ technologyLinks, children }: {
  technologyLinks: readonly TechnologyMenuLink[];
  children: ReactNode;
}) {
  return (
    <SiteNavigationContext.Provider value={withTechnologyMenuLinks(technologyLinks)}>
      {children}
    </SiteNavigationContext.Provider>
  );
}

export function useSiteNavigation() {
  return useContext(SiteNavigationContext);
}
