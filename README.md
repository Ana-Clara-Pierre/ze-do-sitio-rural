# Ze Do Sitio Rural

Recrie o aplicativo do arquivo meu-sisteminha.html anexado como um app web
(React + Supabase), mantendo EXATAMENTE as mesmas telas, textos, emojis, cores,
regras e comportamento. O arquivo é a especificação: não simplifique, não troque
os emojis por ícones e não mude o visual.

O QUE É
"Meu Sisteminha – Agricultura Familiar Inteligente": app para agricultores
familiares acompanharem a propriedade, baseado no Sisteminha Embrapa. Foi
pensado primeiro para quem não sabe ler: figuras grandes, botões grandes,
poucas opções por tela, áudio em todas as telas, quase nenhuma digitação.
Prioridade para celular Android (uma coluna, largura máxima de 520 px).

O QUE MANTER IGUAL AO ARQUIVO
- Cadastro inicial em 5 perguntas com figuras.
- Tela "Sítio" com a propriedade ilustrada, um lote por módulo, e o símbolo de
  situação em cada lote (✔ verde, ⏳ pendente, ! amarelo, ✖ vermelho).
- Semáforo da propriedade (cor + símbolo + rosto).
- "Meu dia na roça": tarefas com figura, botão ouvir, botão confirmar, bolinhas
  de progresso e animação de confirmação.
- Módulos: peixes, galinhas, codornas, coelhos, outros bichos, horta, roça,
  pomar, compostagem, minhocário, água. Mesmas ações e mesmas folhas de escolha
  (quantidade por botões, escolha de planta por figura).
- Telas Comida, Produção (com destino: família, vendido, doado, perdido),
  Dinheiro (valores por botões de notas), Painel (comparação antes/agora),
  Avisos (com "Resolvido") e Perfil (modo fácil e modo técnico).
- Zé do Sisteminha: perguntas por figura, frases de exemplo e o interpretador
  de frases por regras que está no arquivo (função parse), com confirmação
  antes de guardar.
- Todas as regras de tarefas e avisos (funções tasks e alerts) e os parâmetros
  ajustáveis da área do técnico.
- Os textos de fonte técnica e os avisos de que o app não diagnostica doenças
  nem indica doses.

O QUE TROCAR
1. Login: tela inicial com "Entrar com Google" e "Entrar com e-mail" (link
   mágico ou senha), usando Supabase Auth. Manter o botão "Entrar sem conta",
   que guarda os dados só no aparelho. Remover todo o código que usa
   window.claude (user, db, tts, dictation, sample).
2. Banco de dados: salvar os dados de cada usuário no Supabase, com Row Level
   Security para que cada pessoa leia e escreva apenas os próprios dados.
   Tabelas sugeridas: perfis (propriedade, módulos, parâmetros, modo),
   registros (data, módulo, ação, quantidade, opção, cultura, origem),
   financeiro, plantios, visitas e recomendações.
3. Uso sem internet: guardar tudo primeiro no aparelho (localStorage ou
   IndexedDB) e sincronizar com o Supabase quando houver conexão. Mostrar no
   perfil se está "salvo na conta", "salvando" ou "só no aparelho".
4. Voz: usar a Web Speech API do navegador em pt-BR para o Zé falar
   (speechSynthesis) e para ouvir o agricultor (SpeechRecognition). Se o
   navegador não tiver microfone, esconder o botão e manter as figuras.
5. Técnico: perfil de técnico com acesso apenas às propriedades cujo agricultor
   autorizou (uma tabela de autorizações, respeitada pelo RLS).
6. PWA: manifesto e service worker para instalar no celular e abrir sem
   internet.

O QUE NÃO FAZER
- Não inventar doses, quantidades de ração, prazos de cultivo ou diagnósticos.
Não por dados de exemplo, deixe tudo zerado até o usuário inserir os primeiros dados.
- Não transformar em painel administrativo com tabelas e menus escondidos.
- Não exigir digitação do agricultor fora do login.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://ze-do-sitio-rural.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/0589e904-8e6e-412c-b00c-9f14503ba707).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
