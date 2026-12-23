import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef } from "react";
import { getPublicConfig } from "@/lib/public.functions";
import { initPixel, track } from "@/lib/tracking";

/** Carrega o Pixel (quando ativo) e registra a visualização da página comercial uma vez. */
export function usePageTracking(offer?: string): { ready: boolean } {
  const fetchConfig = useServerFn(getPublicConfig);
  const { data, isFetched } = useQuery({ queryKey: ["public-config"], queryFn: () => fetchConfig(), staleTime: 5 * 60_000 });
  const sent = useRef(false);
  useEffect(() => {
    if (!isFetched || sent.current) return;
    sent.current = true;
    initPixel(data?.pixelId ?? null);
    track("PageView", offer ? { offer } : {});
  }, [isFetched, data, offer]);
  return { ready: isFetched };
}
