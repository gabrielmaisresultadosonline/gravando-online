import { describe, expect, it } from "vitest";
import { orderAmount } from "@/lib/types";

describe("valor do pedido com o suporte de cabeça", () => {
  it("soma R$ 19,90 à oferta de R$ 29,00 quando o comprador aceita", () => {
    expect(orderAmount(2900, "oferta-29", true)).toEqual({ total: 4890, addonCents: 1990, addonName: "Suporte de cabeça para celular" });
  });
  it("mantém R$ 29,00 quando o comprador recusa", () => {
    expect(orderAmount(2900, "oferta-29", false).total).toBe(2900);
  });
  it("não soma em ofertas sem o adicional, mesmo que o navegador peça", () => {
    expect(orderAmount(9700, "oferta-97", true).total).toBe(9700);
  });
});
