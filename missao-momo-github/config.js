// =====================================================================
//  CONFIGURAÇÃO DO JOGO — é só este arquivo que você precisa editar
// =====================================================================
self.CONFIG = {
  // Nome do jogo (aparece no topo, na notificação e no ícone instalado)
  APP_NAME: "MISSÃO MOMO",

  // Jogadoras. "id" precisa ser igual ao da aba Jogadoras da planilha.
  // "from" é quem aparece mandando as mensagens no celular do jogo de cada uma.
  PLAYERS: [
    { id: "momo",  name: "Momo",  from: "Paula",   avatar: "🙋🏻‍♀️", color: "#f06292" },
    { id: "paula", name: "Paula", from: "Central", avatar: "🙋🏻‍♀️", color: "#4fc3f7" }
  ],

  // URL do Google Apps Script (passo 2 do LEIA-ME).
  // Enquanto estiver vazia, o app roda em MODO DEMONSTRAÇÃO (dados só no navegador).
  API_URL: "https://script.google.com/macros/s/AKfycbysnMAZo1QLQi0a1k27jNbIiGqSX3MoRQdpd71-ieaVc_Nr0evg5kDm5QA29Wl2KSRQhA/exec",

  // Firebase (passo 3 do LEIA-ME). Deixe como está até chegar nesse passo.
  FIREBASE: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  },
  VAPID_KEY: "",

  // Centro do mapa da cidade (latitude, longitude) e zoom inicial
  CITY_CENTER: [-23.5505, -46.6333],
  CITY_ZOOM: 13,

  // ---------------- PLANTA DO APÊ ----------------
  // Tamanho da planta (grade). Tudo abaixo usa essa grade: x de 0 a 58, y de 0 a 100.
  HOUSE: { w: 58, h: 100 },

  // Cômodos: retângulo (x, y, w, h) ou polígono (pts). "\n" quebra o nome em duas linhas.
  // lx/ly = onde fica o nome; cx/cy = onde aparecem os ícones das missões.
  ROOMS: [
    { id: "hospedes",   name: "Quarto de\nhóspedes", x: 0,    y: 0,    w: 21,   h: 18 },
    { id: "suite",      name: "Suíte",  pts: [[21,0],[39,0],[39,10.5],[58,10.5],[58,27.5],[21,27.5]], lx: 27.5, ly: 10, cx: 31, cy: 20 },
    { id: "banho_suite",name: "Banheiro\nda suíte", x: 39,  y: 0,    w: 19,   h: 10.5, cx: 53.5, cy: 6 },
    { id: "banheiro",   name: "Banheiro",  x: 0,    y: 18,   w: 14.5, h: 24 },
    { id: "corredor",   name: "Corredor",  x: 14.5, y: 18,   w: 7,    h: 26.5, vertical: true },
    { id: "escritorio", name: "Escritório", x: 21.5, y: 27.5, w: 25.5, h: 17 },
    { id: "varanda",    name: "Varanda\ngourmet", x: 47, y: 27.5, w: 11, h: 51.5, cy: 44 },
    { id: "lavabo",     name: "Lavabo",    x: 0,    y: 42,   w: 14.5, h: 15 },
    { id: "sala",       name: "Sala e jantar", pts: [[14.5,44.5],[47,44.5],[47,79],[0,79],[0,57],[14.5,57]], lx: 15.5, ly: 58.5, cx: 25, cy: 63 },
    { id: "entrada",    name: "Entrada",   x: 0,    y: 79,   w: 11,   h: 21, vertical: true },
    { id: "cozinha",    name: "Cozinha",   x: 11,   y: 79,   w: 30.5, h: 21 },
    { id: "lavanderia", name: "Lavan-\nderia", x: 41.5, y: 79, w: 12, h: 21 },
    { id: "deposito",   name: "Depósito",  x: 53.5, y: 79,   w: 4.5,  h: 21, vertical: true }
  ],

  // Móveis desenhados no mapa (só enfeite)
  PROPS: [
    { label: "Armário", pts: [[21.3,0.3],[37.8,0.3],[37.8,6.5],[26.4,6.5],[26.4,27.2],[21.3,27.2]] },
    { label: "Cama",    x: 34.6, y: 15.2, w: 15.4, h: 12 },
    { label: "Rack / TV", x: 21.6, y: 45.3, w: 24.7, h: 5.5 },
    { label: "🤖 Max",  circle: [18, 48.2, 1.6] },
    { label: "Mesa",    x: 1,    y: 58,   w: 9.5,  h: 10 },
    { label: "Sofá",    x: 11.5, y: 70.7, w: 20.8, h: 6.7 },
    { label: "Frigobar", x: 33.6, y: 70.2, w: 6.9, h: 7.2 },
    { label: "Bancada", x: 20.6, y: 81.9, w: 16.2, h: 5.8 },
    { label: "Pia",     x: 23,   y: 95,   w: 6.5,  h: 4.4 },
    { label: "Fogão",   x: 32.5, y: 93.2, w: 6.8,  h: 6.3, burners: true },
    { label: "Tanque",  x: 42.2, y: 95,   w: 4,    h: 4.4 },
    // cantinho do Hiro na varanda
    { label: "Caminha", x: 48.5, y: 57,   w: 8,    h: 5.5 },
    { label: "Água",    circle: [50.5, 66, 1.3] },
    { label: "Ração",   circle: [54.5, 66, 1.3] },
    { label: "Tapete",  x: 48.5, y: 71,   w: 8,    h: 5 }
  ],

  // O Hiro passeia pelo mapa da casa entre estes pontos (x, y)
  HIRO_SPOTS: [[52, 60], [18, 30], [30, 38], [30, 58], [8, 74], [38, 66], [17, 35], [44, 40], [26, 86], [52, 50]],

  // Missões prontas por cômodo (aparecem no painel quando você escolhe o cômodo).
  // rec: "nenhuma" | "diaria" | "semanal" | "quinzenal" | "mensal". Ajuste valores e frequências à vontade.

  // Valem para TODOS os cômodos (o nome do cômodo é adicionado no fim)
  TEMPLATES_ALL: [
    { title: "Tirar pó", points: 15, xp: 10, rec: "semanal" },
    { title: "Varrer / aspirar", points: 15, xp: 10, rec: "semanal" },
    { title: "Passar pano no chão", points: 20, xp: 15, rec: "semanal" },
    { title: "Espirrar cheirinho no ambiente", points: 5, xp: 5, rec: "semanal" }
  ],

  // Cômodos que usam a mesma lista de outro
  TEMPLATE_ALIASES: { banho_suite: "banheiro", hospedes: "suite" },

  TEMPLATES: {
    banheiro: [
      { title: "Faxina completa do banheiro", points: 120, xp: 90, rec: "semanal", briefing:
        "1. Jogar água sanitária nos vasos, cantos e box\n2. Jogar água\n3. Lavar o box\n4. Lavar o vaso sanitário\n5. Tirar pó e passar pano no gabinete e na pia\n6. Organizar o gabinete\n7. Trocar as toalhas\n8. Tirar o lixo e colocar saquinho novo\n9. Trocar os tapetes e recolher os usados" },
      { title: "Água sanitária no vaso, cantos e box", points: 15, xp: 10, rec: "semanal", briefing: "Primeiro passo da faxina do banheiro." },
      { title: "Jogar água no banheiro", points: 10, xp: 5, rec: "semanal" },
      { title: "Lavar o box", points: 25, xp: 20, rec: "semanal" },
      { title: "Lavar o vaso sanitário", points: 20, xp: 15, rec: "semanal" },
      { title: "Tirar pó e passar pano no gabinete e na pia", points: 15, xp: 10, rec: "semanal" },
      { title: "Organizar o gabinete", points: 20, xp: 15, rec: "semanal" },
      { title: "Trocar as toalhas", points: 10, xp: 5, rec: "semanal" },
      { title: "Tirar o lixo do banheiro", points: 10, xp: 5, rec: "semanal" },
      { title: "Colocar saquinho novo na lixeira", points: 5, xp: 5, rec: "semanal" },
      { title: "Trocar os tapetes do banheiro", points: 10, xp: 5, rec: "semanal" },
      { title: "Recolher os tapetes usados", points: 5, xp: 5, rec: "semanal" }
    ],
    suite: [
      { title: "Faxina completa do quarto", points: 90, xp: 70, rec: "semanal", briefing:
        "1. Tirar pó dos armários e criados\n2. Limpar a parte de fora do guarda-roupa\n3. Limpar as janelas\n4. Trocar a roupa de cama\n5. Colocar a roupa de cama usada pra lavar\n6. Tirar pó, aspirar e passar pano no chão" },
      { title: "Tirar pó dos armários e criados", points: 15, xp: 10, rec: "semanal" },
      { title: "Limpar as janelas", points: 30, xp: 25, rec: "semanal" },
      { title: "Limpar a parte de fora do guarda-roupa", points: 15, xp: 10, rec: "semanal" },
      { title: "Trocar a roupa de cama", points: 25, xp: 20, rec: "semanal" },
      { title: "Colocar a roupa de cama usada pra lavar", points: 5, xp: 5, rec: "semanal" }
    ],
    escritorio: [
      { title: "Faxina completa do escritório", points: 60, xp: 45, rec: "semanal", briefing:
        "1. Tirar pó do armário de livros\n2. Tirar pó da mesa\n3. Passar pano na parte de fora do guarda-roupa\n4. Limpar o espelho\n5. Aspirar e passar pano no chão" },
      { title: "Tirar pó do armário de livros", points: 20, xp: 15, rec: "semanal" },
      { title: "Tirar pó da mesa do escritório", points: 10, xp: 5, rec: "semanal" },
      { title: "Passar pano no guarda-roupa do escritório", points: 15, xp: 10, rec: "semanal" },
      { title: "Limpar o espelho do escritório", points: 10, xp: 5, rec: "semanal" }
    ],
    lavabo: [
      { title: "Faxina completa do lavabo", points: 60, xp: 45, rec: "semanal", briefing:
        "1. Limpar o vaso sanitário\n2. Passar pano no gabinete\n3. Passar pano no espelho\n4. Trocar toalhas e tapetes\n5. Colocar toalhas e tapetes usados pra lavar" },
      { title: "Limpar o vaso do lavabo", points: 20, xp: 15, rec: "semanal" },
      { title: "Passar pano no gabinete do lavabo", points: 10, xp: 5, rec: "semanal" },
      { title: "Passar pano no espelho do lavabo", points: 10, xp: 5, rec: "semanal" },
      { title: "Trocar toalhas do lavabo", points: 10, xp: 5, rec: "semanal" },
      { title: "Trocar tapetes do lavabo", points: 10, xp: 5, rec: "semanal" },
      { title: "Colocar toalhas e tapetes do lavabo pra lavar", points: 5, xp: 5, rec: "semanal" }
    ],
    sala: [
      { title: "Faxina completa da sala", points: 100, xp: 75, rec: "semanal", briefing:
        "1. Passar pano na mesa e nas cadeiras\n2. Passar pano no rack e no frigobar\n3. Limpar espelhos e TV\n4. Aspirar o sofá\n5. Aspirar o tapete\n6. Passar pano na sapateira\n7. Tirar pó, aspirar e passar pano no chão" },
      { title: "Passar pano na mesa e nas cadeiras", points: 15, xp: 10, rec: "semanal" },
      { title: "Passar pano no rack", points: 10, xp: 5, rec: "semanal" },
      { title: "Passar pano no frigobar", points: 10, xp: 5, rec: "semanal" },
      { title: "Limpar os espelhos e a TV", points: 15, xp: 10, rec: "semanal" },
      { title: "Aspirar o sofá", points: 20, xp: 15, rec: "semanal" },
      { title: "Aspirar o tapete da sala", points: 15, xp: 10, rec: "semanal" },
      { title: "Passar pano na sapateira", points: 10, xp: 5, rec: "semanal" },
      { title: "Colocar a Max pra aspirar a casa", points: 5, xp: 5, rec: "diaria", briefing: "🤖 Ligar a Max e deixar a casa livre pra ela passar." },
      { title: "Esvaziar o reservatório da Max", points: 10, xp: 10, rec: "semanal" }
    ],
    cozinha: [
      { title: "Faxina completa da cozinha", points: 120, xp: 90, rec: "semanal", briefing:
        "1. Limpar a bancada\n2. Limpar o fogão\n3. Lavar e limpar a pia\n4. Tirar pó da geladeira (inclusive em cima)\n5. Passar pano nas banquetas\n6. Água sanitária nos ralos\n7. Trocar as esponjas\n8. Varrer e passar pano no chão" },
      { title: "Lavar a louça", points: 20, xp: 15, rec: "diaria" },
      { title: "Limpar a bancada", points: 10, xp: 5, rec: "semanal" },
      { title: "Limpar o fogão", points: 25, xp: 20, rec: "semanal" },
      { title: "Limpar a pia", points: 15, xp: 10, rec: "semanal" },
      { title: "Lavar a pia", points: 10, xp: 5, rec: "semanal" },
      { title: "Tirar pó da geladeira (em cima também)", points: 15, xp: 10, rec: "semanal" },
      { title: "Passar pano nas banquetas", points: 10, xp: 5, rec: "semanal" },
      { title: "Água sanitária nos ralos", points: 10, xp: 5, rec: "semanal" },
      { title: "Trocar as esponjas de limpeza", points: 5, xp: 5, rec: "semanal" },
      { title: "Olhar a despensa e a geladeira", points: 15, xp: 10, rec: "semanal", category: "compras", briefing: "Ver se tem algo vencido ou estragado pra jogar fora, e o que está acabando pra fazer mercado." }
    ],
    lavanderia: [
      { title: "Organizar o cesto de roupa suja", points: 10, xp: 5, rec: "semanal" },
      { title: "Lavar os itens recolhidos", points: 20, xp: 15, rec: "semanal", briefing: "Toalhas, tapetes e roupa de cama que foram recolhidos nos cômodos." },
      { title: "Roupa do começo ao fim", points: 80, xp: 60, rec: "semanal", briefing:
        "1. Lavar a roupa\n2. Colocar no varal\n3. Recolher\n4. Dobrar\n5. Passar\n6. Guardar" },
      { title: "Lavar a roupa", points: 15, xp: 10, rec: "semanal" },
      { title: "Colocar a roupa no varal", points: 10, xp: 10, rec: "semanal" },
      { title: "Recolher a roupa do varal", points: 10, xp: 5, rec: "semanal" },
      { title: "Dobrar a roupa", points: 15, xp: 10, rec: "semanal" },
      { title: "Passar a roupa", points: 25, xp: 20, rec: "semanal" },
      { title: "Guardar a roupa", points: 10, xp: 10, rec: "semanal" },
      { title: "Lavar roupa de cama", points: 20, xp: 15, rec: "semanal" },
      { title: "Lavar roupa de banho", points: 20, xp: 15, rec: "semanal" },
      { title: "Lavar os tapetes", points: 20, xp: 15, rec: "semanal" },
      { title: "Lavar os panos de chão", points: 15, xp: 10, rec: "semanal" },
      { title: "Lavar os itens do Hiro", points: 20, xp: 15, rec: "semanal", category: "hiro", briefing: "Caminha, mantinhas e brinquedos de pano." },
      { title: "Lavar os chinelos", points: 10, xp: 5, rec: "mensal" },
      { title: "Limpar a pia da lavanderia", points: 10, xp: 5, rec: "semanal" },
      { title: "Tirar pó do armário e da bancada da lavanderia", points: 15, xp: 10, rec: "semanal" }
    ],
    varanda: [
      { title: "Lavar a varanda com água e sabão", points: 40, xp: 30, rec: "semanal", briefing: "Antes de lavar, levar as coisas do Hiro pra um lugar seco." },
      { title: "Regar as plantas", points: 10, xp: 10, rec: "semanal" },
      { title: "Limpar a churrasqueira", points: 40, xp: 30, rec: "nenhuma" }
    ]
  },

  // Missões de casal (aparecem no painel e entram na rotina como "das duas")
  COUPLE_TEMPLATES: [
    { title: "Nota da semana 💌", points: 20, xp: 20, rec: "semanal", kind: "nota", briefing: "Dar a nota da semana pra ela: cumpriu o combinado, carinho, parceria, comunicação e paciência." },
    { title: "Assistir um filme juntas", points: 20, xp: 20, rec: "semanal" },
    { title: "Conversa sobre o relacionamento", points: 60, xp: 50, rec: "mensal", briefing: "Como foi o mês? O que foi bom, o que dá pra melhorar, o que cada uma precisa. Feedback com carinho. 💜" },
    { title: "Jogar um jogo juntas", points: 30, xp: 25, rec: "mensal" },
    { title: "Começar uma série juntas", points: 30, xp: 25, rec: "mensal" },
    { title: "Conhecer um lugar diferente", points: 50, xp: 40, rec: "mensal" },
    { title: "Passear com o Hiro juntas", points: 30, xp: 25, rec: "mensal", category: "hiro" },
    { title: "Passeio só nós duas", points: 50, xp: 40, rec: "mensal" },
    { title: "Ir ao cinema", points: 40, xp: 30, rec: "mensal" }
  ],

  // Missões especiais: pacotes de tarefas pra uma ocasião. "dias": quantos dias ANTES do dia marcado
  // é o prazo (0 = no próprio dia, negativo = depois). Valem mais que as do dia a dia.
  SPECIAL_PACKS: [
    { id: "visita", title: "Receber visita", icon: "🏠", tasks: [
      { title: "Montar o cardápio da visita", dias: 3, points: 30, xp: 25 },
      { title: "Fazer a lista de compras da visita", dias: 3, points: 20, xp: 15 },
      { title: "Fazer as compras da visita", dias: 2, points: 50, xp: 40, category: "compras" },
      { title: "Arrumar o quarto de hóspedes", dias: 1, points: 40, xp: 30, room: "hospedes" },
      { title: "Roupa de cama limpa no quarto de hóspedes", dias: 1, points: 25, xp: 20, room: "hospedes" },
      { title: "Separar toalhas pra visita", dias: 1, points: 15, xp: 10, room: "banheiro" },
      { title: "Faxina rápida no banheiro e no lavabo", dias: 1, points: 40, xp: 30, room: "banheiro" },
      { title: "Arrumar a sala", dias: 0, points: 25, xp: 20, room: "sala" },
      { title: "Abrir espaço na geladeira", dias: 2, points: 15, xp: 10, room: "cozinha" },
      { title: "Lavar a roupa de cama e as toalhas da visita", dias: -2, points: 30, xp: 20, room: "lavanderia" }
    ] },
    { id: "viagem", title: "Viajar", icon: "✈️", tasks: [
      { title: "Combinar quem cuida do Hiro", dias: 3, points: 30, xp: 25, category: "hiro" },
      { title: "Ver o que vence na geladeira durante a viagem", dias: 2, points: 20, xp: 15, room: "cozinha", briefing: "Consumir, congelar ou doar o que vai vencer enquanto vocês estiverem fora." },
      { title: "Adiantar a roupa pra lavar", dias: 2, points: 25, xp: 20, room: "lavanderia" },
      { title: "Arrumar as malas", dias: 1, points: 30, xp: 25 },
      { title: "Separar ração e coisas do Hiro", dias: 1, points: 20, xp: 15, category: "hiro", room: "varanda" },
      { title: "Deixar a casa organizada", dias: 0, points: 30, xp: 25, room: "sala" },
      { title: "Não deixar louça suja na pia", dias: 0, points: 20, xp: 15, room: "cozinha" },
      { title: "Tirar todo o lixo da casa", dias: 0, points: 20, xp: 15, room: "cozinha", briefing: "Cozinha, banheiros, lavabo e escritório." },
      { title: "Fechar janelas e desligar aparelhos", dias: 0, points: 15, xp: 10 },
      { title: "Desfazer as malas", dias: -1, points: 20, xp: 15 }
    ] },
    { id: "jantar", title: "Jantar especial em casa", icon: "🕯️", tasks: [
      { title: "Escolher o menu", dias: 2, points: 20, xp: 15 },
      { title: "Comprar os ingredientes", dias: 1, points: 30, xp: 25, category: "compras" },
      { title: "Arrumar a mesa", dias: 0, points: 20, xp: 15, room: "sala" },
      { title: "Cozinhar", dias: 0, points: 50, xp: 40, room: "cozinha" },
      { title: "Lavar tudo depois", dias: -1, points: 30, xp: 25, room: "cozinha" }
    ] }
  ],

  // Categorias da nota da semana (de 1 a 5 ⭐)
  NOTA_CATEGORIAS: ["Cumpriu o combinado", "Carinho", "Parceria", "Comunicação", "Paciência"],

  // Valor que cai com o tempo: 100% ao criar → MIN no prazo → LATE depois do prazo.
  // Se ficar sem cumprir (1 semana após o prazo, ou quando chega a da rotina seguinte): multa de PENALTY.
  DECAY: { MIN: 0.5, LATE: 0.25, PENALTY: 0.5 },

  // Missões prontas do Hiro 🐶 (aparecem sempre no painel, em qualquer cômodo)
  HIRO_TEMPLATES: [
    { title: "Jogar fora os tapetes higiênicos", points: 10, xp: 10, rec: "diaria", room: "varanda" },
    { title: "Pesar a porção diária de comida do Hiro", points: 5, xp: 5, rec: "diaria", room: "varanda" },
    { title: "Distribuir as porções do Hiro ao longo do dia", points: 15, xp: 10, rec: "diaria", room: "varanda" },
    { title: "Trocar a água do Hiro", points: 5, xp: 5, rec: "diaria", room: "varanda" },
    { title: "Organizar os brinquedos do Hiro", points: 10, xp: 5, rec: "diaria", room: "sala" },
    { title: "Escovar os dentes do Hiro", points: 10, xp: 10, rec: "diaria" },
    { title: "Banho no Hiro", points: 40, xp: 30, rec: "semanal" },
    { title: "Hidratar as patas do Hiro", points: 10, xp: 10, rec: "semanal" },
    { title: "Cortar unhas e pelos do Hiro", points: 30, xp: 25, rec: "mensal" },
    { title: "Deixar o Hiro na varanda antes de sair", points: 5, xp: 5, rec: "nenhuma", room: "varanda" },
    { title: "Lavar os potes e a caminha", points: 20, xp: 15, rec: "semanal", room: "varanda" },
    { title: "Levar o Hiro no veterinário", points: 50, xp: 40, rec: "nenhuma" },
    { title: "Comprar ração", points: 30, xp: 20, rec: "nenhuma", category: "compras" }
  ],

  // Títulos por nível (nível 1 = primeiro da lista)
  RANKS: ["Novata", "Aprendiz", "Faz-Tudo", "Profissional", "Especialista",
          "Veterana", "Lenda do Lar", "Chefona", "Mito", "Imperatriz da Casa"],

  // Categorias de missão (ícone + cor no mapa)
  CATEGORIES: {
    casa:        { label: "Casa",        icon: "🧹", color: "#f4c430" },
    compras:     { label: "Compras",     icon: "🛒", color: "#4fc3f7" },
    compromisso: { label: "Compromisso", icon: "📅", color: "#ba68c8" },
    saude:       { label: "Saúde",       icon: "💊", color: "#81c784" },
    nos:         { label: "Nós duas",    icon: "💜", color: "#f06292" },
    hiro:        { label: "Hiro",        icon: "🐶", color: "#c8a27a" },
    especial:    { label: "Especial",    icon: "🌟", color: "#ffd54f" },
    outro:       { label: "Outro",       icon: "⭐", color: "#ffb74d" }
  }
};
