import { describe, expect, it } from "vitest";
import { selectHomeVsl } from "../lib/types";

describe("VSL principal da página inicial", () => {
  it("ativa o vídeo enviado e preserva textos, oferta e capa", () => {
    const home = { hero_title: "Meu título", cta_offer: "oferta-29", cover_url: "/capa.jpg", external_video_url: "https://video.example/vsl", video_id: "antigo" };
    expect(selectHomeVsl(home, "novo", true)).toEqual({ ...home, video_id: "novo", external_video_url: "" });
  });
  it("desativa o principal sem apagar as demais configurações", () => {
    expect(selectHomeVsl({ video_id: "principal", hero_title: "Meu título" }, "principal", false)).toEqual({ video_id: null, hero_title: "Meu título" });
  });
  it("não desativa outro vídeo que já está selecionado", () => {
    expect(selectHomeVsl({ video_id: "novo" }, "antigo", false)).toEqual({ video_id: "novo" });
  });
});