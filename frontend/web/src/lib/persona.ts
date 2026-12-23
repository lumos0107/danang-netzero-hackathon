"use client";

import { useApi } from "./api";

/**
 * Phase-0 fake sign-in: the chosen sample persona is a cookie the API reads.
 * There is no password and no real account. Keycloak replaces this in phase 1.
 */
export type Persona = {
  id: string;
  name: string;
  initials: string;
  site: "corp" | "admin" | "resident";
  role: string;
  region: string | null;
  orgs: { id: string; name: string; role: string }[];
  is_sample: boolean;
};

export function setPersona(id: string) {
  document.cookie = `persona=${encodeURIComponent(id)}; path=/; SameSite=Lax; max-age=${60 * 60 * 24 * 7}`;
}

export function clearPersona() {
  document.cookie = "persona=; path=/; SameSite=Lax; max-age=0";
}

export function useMe() {
  return useApi<Persona>("/api/me");
}
