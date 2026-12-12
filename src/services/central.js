'use strict';

// Status da Central de Comando, persistido no banco (settings chave/valor).
// Estados internos: 'ligada' | 'manutencao' | 'desligada'.
// A ação 'reativada' volta para 'ligada' com mensagem própria.
const ACOES = {
  ligada: { status: 'ligada', titulo: '🟢 CENTRAL LIGADA', texto: 'Todos os sistemas operacionais. A Central de Igris está online e aguardando ordens.' },
  manutencao: { status: 'manutencao', titulo: '🟡 CENTRAL EM MANUTENÇÃO', texto: 'Sistemas em manutenção programada. Comandos restritos às autoridades até novo aviso.' },
  desligada: { status: 'desligada', titulo: '🔴 CENTRAL DESLIGADA', texto: 'Central desligada por ordem superior. Sistemas em repouso até a reativação.' },
  reativada: { status: 'ligada', titulo: '🟢 CENTRAL REATIVADA', texto: 'Central reativada. Todos os sistemas restaurados e operacionais.' },
};

const ROTULOS = {
  ligada: '🟢 Ligada',
  manutencao: '🟡 Em manutenção',
  desligada: '🔴 Desligada',
};

function normalizarAcao(texto) {
  if (!texto) return null;
  const limpo = String(texto).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  return ACOES[limpo] ? limpo : null;
}

function createCentralService(store) {
  const chave = (guildId) => `central_status:${guildId}`;
  return {
    async getStatus(guildId) {
      const valor = await store.getSetting(chave(guildId));
      return ROTULOS[valor] ? valor : 'ligada';
    },
    async setAcao(guildId, acao) {
      const def = ACOES[acao];
      if (!def) return null;
      await store.setSetting(chave(guildId), def.status);
      return { acao, ...def };
    },
    // Regra de bloqueio para comandos de prefixo de quem não é autoridade:
    //  manutencao -> só !igris e !ajuda passam, o resto recebe aviso curto
    //  desligada  -> tudo é ignorado em silêncio
    // Slash commands de sombras nunca são bloqueados aqui.
    podeUsar(status, comando, autoridade) {
      if (autoridade) return { permitido: true };
      if (status === 'desligada') return { permitido: false, silencioso: true };
      if (status === 'manutencao' && !['igris', 'ajuda'].includes(comando)) {
        return { permitido: false, aviso: '🟡 A Central está em manutenção, soldado. Aguarde a reativação.' };
      }
      return { permitido: true };
    },
  };
}

module.exports = { ACOES, ROTULOS, normalizarAcao, createCentralService };
