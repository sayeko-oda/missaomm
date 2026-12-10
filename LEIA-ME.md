# MISSÃO MOMO — passo a passo

Tarefas e compromissos da casa em formato de jogo, para duas jogadoras (Momo e Paula): mapa da casa e da cidade, celular do jogo, grana, níveis, prêmios reais e notificações no Android.

**O que tem aqui**

| Arquivo | Para quê |
|---|---|
| `index.html`, `app.js` | O jogo, que vocês duas usam (cada uma entra com o próprio código) |
| `admin.html`, `admin.js` | A sua Central de Comando, onde você cria as missões |
| `config.js` | **Único arquivo que você edita**: nomes, cômodos, chaves |
| `core.js`, `style.css`, `sw.js`, `manifest.json`, imagens `.png` | Partes internas do app (ícones) |
| `Code.gs` (fica fora da pasta do site) | O "servidor": vai no Google Apps Script, ligado a uma planilha |

Tempo total: uns 40 minutos. Você não paga nada e não precisa de cartão.

---

## Passo 1 — Publicar o app no GitHub Pages (10 min)

O repositório fica **público**: dá pra ver o código, os nomes e a planta, mas missões, grana e agenda ficam só na sua planilha do Google.

1. Entre em <https://github.com> (crie uma conta se ainda não tiver).
2. Clique em **+** (canto de cima) → **New repository**. Nome neutro, por exemplo `app-casa`. Marque **Public** → **Create repository**.
3. Na tela seguinte, clique no link **uploading an existing file**.
4. Descompacte o `site-missao-momo.zip`, selecione os 13 arquivos (Ctrl+A no Windows, Cmd+A no Mac) e arraste para a página do GitHub.
5. Desça a página e clique em **Commit changes**.
6. Vá em **Settings** → **Pages** (menu da esquerda) → em *Branch*, escolha **main** e **/(root)** → **Save**.
7. Espere uns 2 minutos e recarregue. O endereço aparece no topo, tipo `https://seuusuario.github.io/app-casa/`.

👉 Nesse ponto o app já funciona em **modo demonstração**, com dados de exemplo guardados só no aparelho. Abra também `.../app-casa/admin.html` para ver a Central.

**Quando mudar algum arquivo** (por exemplo, o `config.js` nos passos 2 e 3): dá pra editar direto no GitHub. Clique no arquivo → ícone de lápis ✏️ → edite → **Commit changes**. Para trocar vários de uma vez, use **Add file → Upload files** e arraste os arquivos novos por cima. O site atualiza em 1 ou 2 minutos.

## Passo 2 — Criar a planilha e o servidor (10 min)

1. Abra <https://sheets.new> e dê um nome à planilha, por exemplo *Missão Momo*.
2. Menu **Extensões** → **Apps Script**.
3. Apague o que estiver no editor, cole **todo** o conteúdo do arquivo `Code.gs` e clique em 💾 **Salvar**.
4. No topo do editor, escolha a função **`configurar`** e clique em ▶ **Executar**.
   - O Google vai pedir autorização: **Revisar permissões** → sua conta → *"O Google não verificou este app"* → **Avançado** → **Acessar (não seguro)** → **Permitir**. Esse aviso é normal, porque o app é seu. Ele pede acesso à planilha, à agenda e para enviar notificações.
5. Volte à planilha. Os códigos foram gerados sozinhos:
   - Aba **Jogadoras**: o código de acesso da **Momo** e o **seu** (coluna `key`). É por eles que o app sabe quem está jogando.
   - Aba **Config**, linha `ADMIN_KEY`: o código da **Central de Comando**, onde você cria as missões das duas.
   - Ainda na aba Config, em `APP_URL`, cole o endereço do passo 1 (ex.: `https://seuusuario.github.io/app-casa/`).
6. No Apps Script: **Implantar** → **Nova implantação** → engrenagem ⚙ → **App da Web**:
   - *Executar como*: **Eu**
   - *Quem pode acessar*: **Qualquer pessoa**
   - **Implantar** → copie a **URL do app da Web** (termina em `/exec`).
7. No GitHub, abra o `config.js` → lápis ✏️ → cole a URL entre as aspas de `API_URL: "",` → **Commit changes**.

👉 Agora o app sai do modo demonstração e usa a planilha de verdade. Tudo fica nas abas *Missoes*, *Premios*, *Resgates* e *Historico*, e você pode consultar por lá quando quiser.

> Se um dia você mudar o código do Apps Script: **Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão → Implantar**. A URL continua a mesma.

### Agenda do Google

A função `configurar` também cria no seu Google Agenda uma agenda chamada **"Missão Momo"**. Toda missão com prazo e com a opção 📅 marcada vira um evento lá, com a cor de cada uma e o nome na frente (ex.: `[Momo] Dentista`). Quando é cumprida, o evento ganha um ✔. Se a missão for apagada, o evento some.

É **só de ida**: o que vocês criam no app vai para o Google Agenda, mas nada do Google Agenda entra no app. Não adianta criar evento direto nessa agenda, porque ele não vira missão.

**Para as missões da Momo aparecerem na agenda dela:** na aba **Jogadoras** da planilha, preencha a coluna **email** de cada uma com o e-mail do Google. A partir daí, toda missão da Momo com 📅 vira um evento em que ela é **convidada**, e ele aparece sozinho no Google Agenda dela. Suas missões aparecem na sua agenda direto, porque a agenda é sua.

⚠️ Coloque os e-mails **só na planilha**, nunca no GitHub, porque lá é público.

Se os eventos não aparecerem pra ela: no Google Agenda dela (computador) → ⚙ **Configurações** → **Eventos de e-mail / Convites** → em *Adicionar convites à minha agenda*, escolha **De todos** ou **Apenas remetentes conhecidos**.

## Passo 3 — Notificações com Firebase (15 min)

1. Entre em <https://console.firebase.google.com> → **Criar um projeto** → nome `missao-momo`. Pode desligar o Google Analytics.
2. Na tela do projeto, clique no ícone **Web `</>`** → apelido `app` → **Registrar app**. Vai aparecer um bloco `firebaseConfig = { apiKey: ..., ... }`.
   Copie esses 6 valores para dentro de `FIREBASE: { ... }` no `config.js`.
3. Engrenagem ⚙ → **Configurações do projeto** → aba **Cloud Messaging** → seção *Configuração da Web* → **Certificados push da Web** → **Gerar par de chaves**. Copie a chave para `VAPID_KEY: "..."` no `config.js` → **Commit**.
4. Ainda em Configurações do projeto → aba **Contas de serviço** → **Gerar nova chave privada** → **Gerar chave**. Isso baixa um arquivo `.json`.
   Abra esse arquivo no Bloco de Notas, **copie tudo** e cole na célula ao lado de `SERVICE_ACCOUNT` na aba **Config** da planilha.
   ⚠️ Esse arquivo é uma senha: não compartilhe a planilha nem coloque o `.json` dentro da pasta do app. Depois de colar, pode apagar o arquivo baixado.

## Passo 4 — Instalar o jogo nos celulares (Android)

Faça isso no celular da Momo (com o código dela) e no seu (com o seu código de jogadora).

1. No **Chrome**, abra o endereço do GitHub Pages (ex.: `https://seuusuario.github.io/app-casa/`) e digite o código da aba **Jogadoras**.
2. Menu **⋮** → **Instalar app** (ou *Adicionar à tela inicial*). O ícone aparece com os outros apps.
3. Abra pelo ícone → aba **Celular** → **Ajustes** → **Ativar notificações** → **Permitir**.
4. Recomendado: em *Configurações do Android → Apps → Chrome → Bateria*, deixe **Sem restrições**, pra notificação não atrasar.

## Passo 5 — A sua Central

1. No seu celular, abra `https://seuusuario.github.io/app-casa/admin.html` (com o seu endereço), digite o `ADMIN_KEY` e instale também (⋮ → Adicionar à tela inicial).
   Você vai ter dois ícones: o jogo (como jogadora) e a Central (para criar missões).
2. Aba **Mais** → escolha a jogadora → **Mandar notificação de teste**. Se chegar no celular certo, está tudo funcionando. 🎉

---

## Rotina automática, missões especiais e compromissos

- **Rotina:** na Central, aba **Rotina** → **Montar a rotina**. Isso copia o cardápio de tarefas (cômodos, Hiro e casal) para a aba **Rotina** da planilha. Lá dá pra ajustar cada tarefa:
  - `quem`: *alternar* (troca toda semana), *ambas*, *momo* ou *paula*
  - `ativa`: *não* para pausar
  - `freq`: diaria, semanal, quinzenal, mensal
  - `dia`: o dia do prazo das semanais (dom, seg…)

  A planilha cria as missões sozinha toda manhã. Os prazos padrão são: diárias às 20h do mesmo dia, semanais no domingo às 20h, mensais no último dia do mês às 20h.
- **Missão especial:** na Central, aba **🌟 Especial**. Escolha a ocasião (receber visita, viajar, jantar especial), o dia e quem faz, e todas as tarefas são criadas de uma vez, valendo 50% a mais.
- **Compromissos:** no jogo, **Celular → Agenda → + Compromisso**. As duas podem criar, e só quem criou edita. Eles vão pro Google Agenda. Marcando **✈️ Fora de casa**, a rotina se ajusta: as diárias de quem viajou vão pra quem ficou, prazos que caem na viagem são adiados pra depois da volta, e não tem multa durante a viagem.
- **Nota da semana:** toda semana, cada uma dá uma nota pra outra (cumpriu o combinado, carinho, parceria, comunicação, paciência). Fica em **Celular → Notas**.
- **Coração da semana:** a aba 💜 mostra as duas andando até o coração com o XP da semana. A meta fica na aba Config (`META_CORACAO`, padrão 1200). Recomeça toda segunda.
- **Valor que cai com o tempo:** a missão começa valendo 100% e vai caindo até 50% no prazo. Depois do prazo, vale 25%. Se ficar sem cumprir (1 semana depois do prazo, ou quando chega a da rotina seguinte), vira **perdida** e desconta 50% do valor da grana.

## Como o jogo funciona

- **Missão nova**: chega na hora como notificação (se "Mandar notificação agora" estiver marcado) e como mensagem no celular do jogo.
- **Lembrete extra**: notificação no horário escolhido (1h antes, 1 dia antes etc.).
- **Missões prontas**: no painel, ao escolher um cômodo aparecem as tarefas comuns dele (tipo "Limpar o fogão · toda semana"). As do Hiro ficam numa caixinha no topo do formulário. Um toque preenche tudo.
- **Para quem**: na Central, cada missão é de uma pessoa só. Cada uma vê e recebe aviso só das próprias missões.
- **Prazo vencido**: notificação *"Você está sendo procurada!"*, a missão fica vermelha, acende uma ★ no topo e a grana cai pela metade.
- **Missão cumprida**: tela de vitória, grana e XP. Missões que se repetem (todo dia/semana/mês) se recriam sozinhas com o próximo prazo.
- **Níveis**: 100 XP para o nível 2, 300 para o 3, 600 para o 4… Cada nível tem um título (Novata → Imperatriz da Casa).
- **Agenda**: no celular do jogo, o app 📅 **Agenda** mostra as missões com data, separadas por dia.
- **Google Maps**: missões na cidade têm o botão **Como chegar**, que abre a rota no Google Maps. No painel, dá pra colar coordenadas ou um link do Google Maps para marcar o ponto.
- **Grana e níveis separados**: cada uma tem a sua. No celular do jogo, o app **Placar** mostra quem está na frente (conta o XP total).
- **Prêmios**: cada uma troca a própria grana por recompensas. Ao cadastrar um prêmio, você escolhe se vale para as duas ou só para uma. Os pedidos aparecem em **Resgates** na Central, e você marca "Entreguei".
- **Bônus/multa**: aba Mais da Central.
- Os avisos agendados são conferidos a cada 5 minutos, então podem chegar com até 5 minutos de diferença.

## Personalizar (`config.js`)

- `APP_NAME`: nome do jogo.
- `PLAYERS`: as jogadoras. O `id` precisa ser igual à coluna `id` da aba **Jogadoras**; `from` é quem aparece mandando as mensagens no celular do jogo de cada uma.
- `ROOMS` e `PROPS`: a planta do apê e os móveis desenhados (grade de 58 × 100).
- `TEMPLATES`: as missões prontas de cada cômodo; `HIRO_TEMPLATES`: as do Hiro 🐶. Edite à vontade.
- `CITY_CENTER`: latitude e longitude do centro do mapa da cidade (dá pra pegar no Google Maps: botão direito no ponto → clicar nas coordenadas).
- `RANKS` e `CATEGORIES`: títulos de nível e categorias (ícone e cor).
- Na planilha, aba **Jogadoras**: dá pra mudar o nome ou trocar o código de alguém a qualquer momento.

## Se algo der errado

| Problema | Solução |
|---|---|
| "Código de acesso inválido" | Confira o código na aba Jogadoras (ou `ADMIN_KEY` na Config, para a Central). Maiúsculas contam. |
| App não carrega dados | Confira se `API_URL` termina em `/exec` e se a implantação está como **Qualquer pessoa**. |
| Teste diz "Nenhum aparelho cadastrado" | A jogadora precisa tocar em *Ativar notificações* no app instalado, no próprio celular. |
| Notificação não chega | Apps Script → ▶ `testarNotificacao` → **Execuções** mostra o erro. Se aparecer *403 / API not enabled*, ative a **Firebase Cloud Messaging API** no link que vem na mensagem de erro. |
| Lembretes não disparam | Apps Script → ⏰ **Acionadores**: precisa ter `verificarLembretes` a cada 5 minutos. Se não tiver, rode `configurar` de novo (os dados não são apagados). |
| Mudei o `config.js` e nada mudou | O GitHub leva 1 ou 2 minutos para publicar. Depois feche e abra o app. |

**Alternativa sem Firebase:** coloque um prefixo difícil de adivinhar em `NTFY_TOPIC` na aba Config (ex.: `mm-x7k29q`). Cada uma instala o app **ntfy** e assina o canal `<prefixo>-<id>`: a Momo assina `mm-x7k29q-momo` e você assina `mm-x7k29q-paula`. Os avisos passam a chegar por lá também.
