'use strict';

const { EmbedBuilder } = require('discord.js');
const { FRASE, COR, COR_PRETO } = require('../identity');
const { ROTULOS } = require('../services/central');

function base(titulo) {
  return new EmbedBuilder().setColor(COR).setTitle(titulo)
    .setFooter({ text: 'Central de Comando · Igris' });
}

function embedApresentacao(config, status) {
  return base('⚔️ IGRIS — Central de Comando')
    .setDescription(
      `*“${FRASE}”*\n\n`
      + 'Cavaleiro das Sombras a serviço desta Central. '
      + 'Guardo as frotas, as sombras e a ordem deste servidor.',
    )
    .addFields(
      { name: 'Sistema', value: ROTULOS[status] || ROTULOS.ligada, inline: true },
      { name: 'Prefixo', value: `\`${config.prefixo}\``, inline: true },
      { name: 'Ordens disponíveis', value: `\`${config.prefixo}ajuda\``, inline: true },
    );
}

const ATRIBUTOS = [
  ['⚔️ Poder de combate', ['Lendário', 'Respeitável', 'Em treinamento', 'Questionável', 'Só no papel']],
  ['🧠 Estratégia', ['Mente de general', 'Pensa antes de agir', 'Age e depois pensa', 'Confia no destino']],
  ['🍀 Sorte', ['Abençoado pelas sombras', 'Normal', 'Zerada', 'Deve ter quebrado um espelho']],
  ['😴 Disciplina', ['Acorda antes do sol', 'Pontual', 'Atrasado crônico', 'Vive no fuso de outro planeta']],
  ['🖤 Lealdade', ['Inabalável', 'Firme', 'Depende do lanche', 'Em observação']],
];

function analiseHumoristica(nome, rng = Math.random) {
  const linhas = ATRIBUTOS.map(([rotulo, opcoes]) => {
    const valor = opcoes[Math.floor(rng() * opcoes.length)];
    const nota = 1 + Math.floor(rng() * 10);
    return `${rotulo}: **${valor}** (${nota}/10)`;
  });
  return { nome, linhas };
}

function embedAnalise(nome, rng) {
  const { linhas } = analiseHumoristica(nome, rng);
  return base('🔎 Análise da Central')
    .setDescription(`Relatório sobre **${nome}**, conforme solicitado.\n\n${linhas.join('\n')}`)
    .setFooter({ text: 'Análise humorística da Central · sem valor militar oficial' });
}

function embedAjuda(grupos, prefixo) {
  const embed = base('📜 Ordens da Central — Ajuda')
    .setDescription(`Comandos de prefixo usam \`${prefixo}\`. Comandos com \`/\` são slash commands.`);
  for (const [categoria, comandos] of Object.entries(grupos)) {
    if (!comandos.length) continue;
    embed.addFields({
      name: categoria,
      value: comandos.map((c) => `\`${c.uso}\` — ${c.descricao}`).join('\n'),
    });
  }
  return embed;
}

function formatarData(data) {
  if (!data) return 'Desconhecida';
  const d = data instanceof Date ? data : new Date(data);
  if (Number.isNaN(d.getTime())) return 'Desconhecida';
  return `<t:${Math.floor(d.getTime() / 1000)}:D> (<t:${Math.floor(d.getTime() / 1000)}:R>)`;
}

// dados: { nome, id, entrada, contaCriada, cargos:[], frota }
function embedUserinfo(dados) {
  return base(`👤 ${dados.nome}`)
    .addFields(
      { name: 'ID', value: `\`${dados.id}\``, inline: true },
      { name: 'Frota', value: dados.frota || 'Sem frota', inline: true },
      { name: 'Entrou no servidor', value: formatarData(dados.entrada) },
      { name: 'Conta criada', value: formatarData(dados.contaCriada) },
      { name: 'Cargos', value: dados.cargos && dados.cargos.length ? dados.cargos.join(', ') : 'Nenhum cargo' },
    );
}

function embedAnuncio(texto, autorNome) {
  return new EmbedBuilder().setColor(COR)
    .setTitle('📣 COMUNICADO DA CENTRAL')
    .setDescription(texto)
    .setFooter({ text: autorNome ? `Ordem de ${autorNome} · Central de Comando` : 'Central de Comando' })
    .setTimestamp();
}

function embedCentral(resultado) {
  return new EmbedBuilder()
    .setColor(resultado.status === 'desligada' ? COR_PRETO : COR)
    .setTitle(resultado.titulo)
    .setDescription(`${resultado.texto}\n\n*“${FRASE}”*`)
    .setFooter({ text: 'Central de Comando · Igris' })
    .setTimestamp();
}

function embedRecusa() {
  return base('⛔ Ordem recusada')
    .setDescription('Perdão, soldado. Esta ordem é restrita ao proprietário e aos Developers da Central.');
}

module.exports = {
  embedApresentacao, embedAnalise, analiseHumoristica, embedAjuda,
  embedUserinfo, formatarData, embedAnuncio, embedCentral, embedRecusa,
};
