'use strict';

// Conteúdo de diversão da Fase 4: zoação, julgamento e saudações.
// Tom aprovado pelo VØID: humor leve a moderado, deboche de gameplay e
// exagero cômico. Limites: sem slurs, sem ataque discriminatório, sem
// ameaça real, sem humilhação sobre aparência/família. A categoria "gay"
// é brincadeira de estilo/diva, nunca ofensa à orientação. Romance é
// deboche romântico leve, sem conteúdo sexual explícito.
//
// Cada categoria é um conjunto fechado de moldes próprios: o sorteio só
// enxerga a categoria pedida (o bug antigo do romance caindo em outra
// categoria é coberto por teste de isolamento).

const CATEGORIAS_ZOACAO = [
  'geral', 'humilhacao', 'gay', 'gamer', 'azarado', 'lerdo', 'otaku', 'romance', 'especial',
];

const ROTULOS_CATEGORIA = {
  geral: 'Geral',
  humilhacao: 'Humilhação (leve)',
  gay: 'Diva',
  gamer: 'Gamer',
  azarado: 'Azarado',
  lerdo: 'Lerdo',
  otaku: 'Otaku',
  romance: 'Romance',
  especial: 'Especial',
};

// 8 aberturas x 4 fechos por categoria = 32 respostas únicas por categoria.
// {nome} é substituído pela menção do alvo.
const MOLDES_ZOACAO = {
  geral: {
    aberturas: [
      '{nome} chegou e o nível da conversa caiu dois andares.',
      'A Central analisou {nome} e o relatório veio com uma página só: "tentou".',
      '{nome} tem um talento raro: complicar o que já estava resolvido.',
      'Se confiança fosse habilidade, {nome} já era rank S. Pena que não é.',
      '{nome} entrou no canal e até o bot fingiu que estava ocupado.',
      'O plano de {nome} tinha tudo para dar certo, menos o plano.',
      '{nome} é a prova viva de que o tutorial não é para todo mundo.',
      'A Central registrou {nome} na categoria "personagem secundário com autoestima de protagonista".',
    ],
    fechos: [
      ' A Central apenas observa, em silêncio respeitoso.',
      ' Registrado nos arquivos, sem direito a recurso.',
      ' Nem as sombras quiseram comentar.',
      ' Que sirva de lição para a frota inteira.',
    ],
  },
  humilhacao: {
    aberturas: [
      '{nome} tropeçou no próprio ego e ainda pediu replay.',
      'A vergonha alheia de {nome} foi tão forte que o canal inteiro desviou o olhar.',
      '{nome} tentou impressionar e conseguiu só um silêncio constrangedor de 10 segundos.',
      'O momento mais glorioso de {nome} foi quando ninguém estava olhando. Infelizmente, estavam.',
      '{nome} entrou confiante, saiu como exemplo do que não fazer.',
      'A Central arquivou a última atuação de {nome} na pasta "nunca mais mencionar".',
      '{nome} perdeu uma discussão para si mesmo. E ainda ficou em segundo.',
      'Se existisse troféu de mico do dia, {nome} já tinha prateleira cheia.',
    ],
    fechos: [
      ' A frota finge que não viu. A Central viu tudo.',
      ' Recuperação estimada: três dias úteis.',
      ' Nem o Igris conseguiu manter a postura formal.',
      ' Fica o registro para a posteridade.',
    ],
  },
  gay: {
    aberturas: [
      '{nome} entrou no canal e o brilho subiu três tons: diva detectada.',
      'O radar de estilo da Central apitou: {nome} está servindo presença.',
      '{nome} não anda, desfila. O canal virou passarela.',
      'A Central confirma: {nome} tem mais close certo que todo o servidor junto.',
      '{nome} chegou com uma energia de protagonista de musical e ninguém pediu, mas todo mundo aplaudiu.',
      'Se elegância fosse frota, {nome} já era capitão da CARMESIM.',
      '{nome} soltou um "oi" e já parecia entrada triunfal de diva pop.',
      'A pose de {nome} no perfil tem mais produção que muito banner de evento.',
    ],
    fechos: [
      ' Brilha, mas com moderação, soldado.',
      ' A Central aprova o look. O resto é inveja.',
      ' Serviu demais para um canal só.',
      ' Ícone reconhecido oficialmente pela Central.',
    ],
  },
  gamer: {
    aberturas: [
      '{nome} farmou três horas para dropar o item errado. Clássico.',
      'A mira de {nome} é tão ruim que o alvo pede desculpa por estar no caminho.',
      '{nome} perdeu para o boss, para o minion e quase para o menu inicial.',
      'O combo de {nome} é: apertar tudo, rezar, culpar o lag.',
      '{nome} entrou no PvP confiante e virou tutorial de como não jogar.',
      'A build de {nome} foi montada no escuro, com os olhos fechados, por um inimigo.',
      '{nome} tem reflexo de NPC parado esperando diálogo.',
      'Se morrer no jogo desse XP, {nome} já tinha reencarnado umas quatro vezes.',
    ],
    fechos: [
      ' Volta para o tutorial, soldado.',
      ' A Central recomenda treino. Muito treino.',
      ' Skill issue registrado em ata.',
      ' Nem a sombra dele quis entrar nessa party.',
    ],
  },
  azarado: {
    aberturas: [
      '{nome} jogou a moeda e caiu de pé. Do lado errado.',
      'A sorte de {nome} pediu demissão e deixou o cargo vago.',
      '{nome} abriu o baú raro e veio um item comum com vergonha de existir.',
      'Se {nome} comprar um guarda-chuva, chove dentro de casa.',
      'O drop rate foge de {nome} como se devesse dinheiro.',
      '{nome} é o único que perde no cara ou coroa jogando sozinho.',
      'A Central calculou a sorte de {nome}: resultado negativo, com juros.',
      '{nome} tropeça em linha reta e ainda acha o único buraco da rua.',
    ],
    fechos: [
      ' Que os deuses do RNG tenham piedade.',
      ' A Central não se responsabiliza por esse karma.',
      ' Recomenda-se não apostar nem par ou ímpar.',
      ' Azar documentado e arquivado.',
    ],
  },
  lerdo: {
    aberturas: [
      '{nome} entendeu a piada três dias depois e riu sozinho no canal vazio.',
      'O cérebro de {nome} carrega igual internet discada em dia de chuva.',
      '{nome} recebeu a ordem ontem, processou hoje, executa amanhã.',
      'A Central mandou um sinal de fumaça para {nome} acompanhar o raciocínio.',
      '{nome} demora tanto para responder que a conversa já virou arquivo histórico.',
      'Se pensar fosse corrida, {nome} ainda estava amarrando o tênis.',
      '{nome} leu as regras, releu, e ainda perguntou o que era para fazer.',
      'O tempo de reação de {nome} é medido em estações do ano.',
    ],
    fechos: [
      ' Sem pressa, soldado. A Central espera. Sentada.',
      ' Um dia chega lá. Talvez.',
      ' Registrado com carinho e um pouco de pena.',
      ' A frota já aprendeu a falar devagar perto dele.',
    ],
  },
  otaku: {
    aberturas: [
      '{nome} tem mais waifu que amigo e acha isso um currículo.',
      'A Central contou os episódios assistidos por {nome} e o número assustou o sistema.',
      '{nome} fala japonês de anime com uma confiança que nenhum professor aprovaria.',
      'Se {nome} gastasse no jogo o que gasta em figure, já era baleia lendária.',
      '{nome} chorou com abertura de anime e chamou de "treino emocional".',
      'O quarto de {nome} tem mais pôster que parede disponível.',
      '{nome} decorou a lore inteira, mas esqueceu o que ia fazer hoje.',
      'A playlist de {nome} é 90% opening e 10% vergonha de mostrar.',
    ],
    fechos: [
      ' Senpai notou. Infelizmente.',
      ' A Central respeita, mas registra.',
      ' Nível de otaku: preocupante, porém inofensivo.',
      ' Que o arco de redenção venha logo.',
    ],
  },
  romance: {
    aberturas: [
      'O coração de {nome} bateu tão forte no crush que a Central ouviu daqui.',
      '{nome} está apaixonado e disfarçando pior que NPC com exclamação na cabeça.',
      'O cupido mirou em {nome} e acertou em cheio: romance no ar.',
      '{nome} ensaiou a declaração no espelho umas quarenta vezes e travou no "oi".',
      'A Central detectou borboletas no estômago de {nome}: diagnóstico, paixão aguda.',
      '{nome} viu o crush online e o coração fez speedrun de batimentos.',
      'O romance de {nome} está em fase de tutorial: só olhares e zero coragem.',
      '{nome} guardou o print da conversa como se fosse carta de amor antiga.',
    ],
    fechos: [
      ' Que o coração tenha piedade, soldado apaixonado.',
      ' A Central torce pelo casal. Em silêncio, mas torce.',
      ' Romance registrado nos arquivos do cupido.',
      ' Coragem, soldado. O coração não espera para sempre.',
    ],
  },
  especial: {
    aberturas: [
      'A Central abriu o arquivo secreto de {nome} e até o Igris pediu para fechar.',
      '{nome} desbloqueou uma conquista que nem existia: constrangimento lendário.',
      'O relatório especial sobre {nome} veio lacrado, com aviso de "não ler em voz alta".',
      '{nome} é um evento raro: aparece pouco, causa muito.',
      'A Central classificou {nome} como fenômeno não explicado pela ciência nem pela frota.',
      'Se {nome} fosse boss secreto, o loot seria só vergonha alheia.',
      'O dossiê de {nome} tem mais páginas que o manual da Central.',
      '{nome} conseguiu ser o assunto do canal sem nem estar online.',
    ],
    fechos: [
      ' Arquivo especial selado novamente.',
      ' A Central nega qualquer envolvimento.',
      ' Lenda urbana confirmada.',
      ' Nem as sombras ousam comentar.',
    ],
  },
};

function respostasZoacao(categoria) {
  const moldes = MOLDES_ZOACAO[categoria];
  if (!moldes) return null;
  const respostas = [];
  for (const abertura of moldes.aberturas) {
    for (const fecho of moldes.fechos) respostas.push(abertura + fecho);
  }
  return respostas;
}

function normalizarCategoria(texto) {
  if (!texto) return null;
  const limpo = String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  return CATEGORIAS_ZOACAO.includes(limpo) ? limpo : null;
}

// Sorteia SOMENTE dentro da categoria pedida.
function sortearZoacao(categoria, nome, rng = Math.random) {
  const respostas = respostasZoacao(categoria);
  if (!respostas) return null;
  const molde = respostas[Math.floor(rng() * respostas.length)];
  return { categoria, texto: molde.replaceAll('{nome}', nome) };
}

// ---------------------------------------------------------------- julgamento
const ACUSACOES = [
  'navegar sem mapa e culpar o vento pela derrota',
  'farmar no lugar errado por três horas seguidas',
  'entrar no PvP sem build e chamar isso de estratégia',
  'perder a fruta rara para um NPC de nível baixo',
  'fugir da batalha naval e dizer que era "retirada tática"',
  'gastar todo o dinheiro do jogo em roupa e ficar sem barco',
  'desafiar o boss sozinho, sem vida, sem mana e sem noção',
  'copiar a build do vídeo errado e ainda defender no chat',
  'ficar AFK no meio da raid e voltar perguntando o loot',
  'tentar nadar com poder de fruta e culpar o mar',
];

const PENAS = [
  'remar o barco da frota por uma semana, sem reclamar',
  'farmar material básico até a Central dizer chega',
  'usar o título "Grande Navegador do Tutorial" por três dias',
  'limpar o convés enquanto a frota assiste de camarote',
  'treinar o combo básico cem vezes antes do próximo PvP',
  'pagar uma rodada de suco imaginário para toda a tripulação',
];

const VEREDITOS = [
  'CULPADO, sem apelação',
  'CULPADO com louvor',
  'CULPADO e ainda deve explicação',
  'CULPADO por unanimidade da tripulação',
];

function julgamentos() {
  const lista = [];
  for (const acusacao of ACUSACOES) {
    for (const pena of PENAS) lista.push({ acusacao, pena });
  }
  return lista;
}

function sortearJulgamento(nome, rng = Math.random) {
  const lista = julgamentos();
  const { acusacao, pena } = lista[Math.floor(rng() * lista.length)];
  const veredito = VEREDITOS[Math.floor(rng() * VEREDITOS.length)];
  return { nome, acusacao, veredito, pena };
}

// ----------------------------------------------------------------- saudações
// 8 aberturas x 8 complementos = 64 variações por período (bom dia inclui
// ainda o modelo da especificação como variação própria).
const SAUDACOES = {
  bomdia: {
    titulo: '🌅 BOM DIA, CENTRAL!',
    aberturas: [
      'A CENTRAL DE IGRIS ESTÁ ONLINE.',
      'As sombras despertaram e a frota também.',
      'Novo dia, novas ordens, mesmo café imaginário.',
      'O sol nasceu e a Central já está de pé.',
      'Relatório matinal: todo mundo vivo, milagre confirmado.',
      'A frota acordou. O servidor que se prepare.',
      'Bom dia, soldados. A preguiça foi oficialmente demitida.',
      'A Central abre as portas para mais um dia de glória duvidosa.',
    ],
    complementos: [
      'Sistema: ONLINE · Igris: ATIVO · Sanidade: QUESTIONÁVEL',
      'Missão de hoje: farmar sem passar vergonha.',
      'Quem acordou cedo ganha respeito. Quem não, ganha zoação.',
      'Café primeiro, PvP depois. Ordem da Central.',
      'Que o RNG de hoje seja menos cruel que o de ontem.',
      'A sombra de cada um já está esperando cuidado.',
      'Disciplina, soldados. E um pouco de sorte, por favor.',
      'O dia promete. A frota, nem tanto.',
    ],
    modeloSpec: 'BOM DIA, CENTRAL!\nA CENTRAL DE IGRIS ESTÁ ONLINE.\n\nSistema: ONLINE\nIgris: ATIVO\nSanidade: QUESTIONÁVEL',
  },
  boatarde: {
    titulo: '☀️ BOA TARDE, CENTRAL!',
    aberturas: [
      'A CENTRAL DE IGRIS SEGUE ONLINE.',
      'Metade do dia vencida, soldados.',
      'O sol está alto e a frota continua de pé.',
      'Relatório da tarde: ninguém afundou o barco ainda.',
      'Boa tarde para quem já farmou e para quem só fingiu.',
      'A Central mantém a guarda enquanto o servidor almoça.',
      'Tarde de treino, tarde de glória. Ou de cochilo.',
      'As sombras observam a tarde em silêncio respeitoso.',
    ],
    complementos: [
      'Sistema: ONLINE · Igris: ATIVO · Fome: PRESENTE',
      'Pausa para o lanche autorizada pela Central.',
      'Quem ainda não cuidou da sombra, a hora é agora.',
      'O PvP da tarde não vai se vencer sozinho.',
      'Energia recarregando. Vergonha, nem tanto.',
      'Que a tarde traga drop raro e lag zero.',
      'A frota segue firme, apesar de tudo.',
      'Ordem da tarde: sobreviver com estilo.',
    ],
  },
  boanoite: {
    titulo: '🌙 BOA NOITE, CENTRAL!',
    aberturas: [
      'A CENTRAL DE IGRIS ENTRA EM VIGÍLIA NOTURNA.',
      'A noite caiu e as sombras assumiram o turno.',
      'Boa noite, soldados. A frota pode descansar.',
      'Relatório noturno: servidor em paz, por enquanto.',
      'A lua subiu e o Igris continua de guarda.',
      'Hora de recolher as velas e guardar as espadas.',
      'A Central baixa as luzes, mas nunca fecha os olhos.',
      'Boa noite para quem farmou e para quem só sonhou com o drop.',
    ],
    complementos: [
      'Sistema: VIGÍLIA · Igris: ATIVO · Sono: ACUMULADO',
      'Durmam bem. Amanhã o RNG cobra de novo.',
      'Que os sonhos tragam fruta rara e PvP vencido.',
      'A sombra de cada um descansa junto. Cuidem dela amanhã.',
      'Silêncio no convés. Ordem da Central.',
      'Quem ficar acordado até tarde, a zoação de amanhã já está pronta.',
      'Boa noite, frota. A Central guarda o porto.',
      'Descanso merecido, soldados. Até o amanhecer.',
    ],
  },
};

function variacoesSaudacao(periodo) {
  const def = SAUDACOES[periodo];
  if (!def) return null;
  const lista = [];
  if (def.modeloSpec) lista.push(def.modeloSpec);
  for (const abertura of def.aberturas) {
    for (const complemento of def.complementos) {
      lista.push(`${abertura}\n\n${complemento}`);
    }
  }
  return [...new Set(lista)];
}

function sortearSaudacao(periodo, rng = Math.random) {
  const def = SAUDACOES[periodo];
  const lista = variacoesSaudacao(periodo);
  if (!def || !lista) return null;
  return { periodo, titulo: def.titulo, texto: lista[Math.floor(rng() * lista.length)] };
}

module.exports = {
  CATEGORIAS_ZOACAO,
  ROTULOS_CATEGORIA,
  respostasZoacao,
  normalizarCategoria,
  sortearZoacao,
  julgamentos,
  sortearJulgamento,
  variacoesSaudacao,
  sortearSaudacao,
};
