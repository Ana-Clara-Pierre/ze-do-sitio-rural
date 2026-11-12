import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { SisteminhaApp } from "@/sisteminha/views/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Meu Sisteminha – Agricultura Familiar Inteligente" },
      { name: "description", content: "Acompanhe o seu Sisteminha Embrapa: peixes, galinhas, horta, compostagem e água, com figuras grandes, áudio e o Zé do Sisteminha." },
      { property: "og:title", content: "Meu Sisteminha – Agricultura Familiar Inteligente" },
      { property: "og:description", content: "Produzir, cuidar e acompanhar. Tudo na palma da mão!" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <ClientOnly fallback={<div id="app" />}>
      <SisteminhaApp />
    </ClientOnly>
  );
}
