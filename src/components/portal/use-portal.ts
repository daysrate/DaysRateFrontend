"use client";

import { useQuery } from "@tanstack/react-query";

import { getCountries, getCurrencies } from "@/lib/api/endpoints";
import { portal, rows, type Page } from "@/lib/portal/api";
import type { Institution, VerificationStatus } from "@/lib/portal/types";

export const useMyInstitutions = () => useQuery({ queryKey: ["my-institutions"], queryFn: async () => rows(await portal<Page<Institution>>("GET", "institutions/me")) });

export const useInstitution = (id: number) => useQuery({ queryKey: ["institution", id], queryFn: () => portal<Institution>("GET", `institutions/${id}`) });

export const useVerification = (id: number) => useQuery({ queryKey: ["verification", id], queryFn: () => portal<VerificationStatus>("GET", `institutions/${id}/verification`) });

export const useCountries = () => useQuery({ queryKey: ["countries"], queryFn: () => getCountries(), staleTime: 3600_000 });
export const useCurrencies = () => useQuery({ queryKey: ["currencies"], queryFn: () => getCurrencies(), staleTime: 3600_000 });
