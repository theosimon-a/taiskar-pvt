/* Scar's spoken milestones for Primeira Noite. The game save format stays independent. */
(function (root) {
  'use strict';

  const scenes = Object.freeze({
    abertura: Object.freeze(["Comprei esse terreno pra fazer festa. Por enquanto, o combinado é tocar só à noite: das 22h às 7h.","Antes de ligar o som, preciso montar o palco, instalar o gerador e pôr a portaria de pé. Por sorte, tem um terreno aqui do lado que dá pra usar de estacionamento.","Dá pra fazer a primeira noite e ir montando o resto com o que entrar no caixa. Se eu não fizer nenhuma burrada."]),
    patio: 'Agora dá pra espalhar melhor as coisas. Vou olhar onde a fila aperta antes de sair comprando balcão.',
    terraco: 'O Terraço já dá espaço pra montar a Central. Tô precisando de um canto pra cuidar dessa festa toda.',
    central: 'Pronto. Daqui eu cuido do caixa e da equipe. Quando tiver dinheiro pro alvará, é aqui que eu tiro.',
    templo: 'Ganhamos espaço na frente do palco. Quero ver o que a galera faz com ele.',
    circo: 'Agora dá pra trazer uma apresentação pro circo. Vou ver quem cabe na programação e no caixa.',
    alvara: 'Saiu o alvará. Agora a festa pode passar das sete. Vou ter que cuidar do diesel e do estoque de dia também.',
    bosque: 'Lá no Bosque cabe outra pista. Vou pensar se o caixa aguenta tocar duas festas ao mesmo tempo.',
    'palco-bosque': 'Esse palco tem som e gerador próprios. Antes de abrir a segunda pista, vou conferir o diesel daqui também.',
    vale: 'O Vale é nosso. Agora tem espaço pro Recife Lúmen. Falta juntar a grana pra botar ele de pé.',
    recife: 'O Recife tá de pé. Agora eu quero ver essa pista cheia de verdade.'
  });

  const plots = [null, 'patio', 'terraco', 'bosque', 'vale'];
  const builds = new Map([
    ['build-office', 'central'],
    ['stage-templo', 'templo'],
    ['build-circus', 'circo'],
    ['bosque-stage', 'palco-bosque'],
    ['stage-recife', 'recife']
  ]);
  const asset = '/__rave-story/scar-dialogo.png';
  const still = '/__rave-story/scar-dialogo-repouso.png';

  function create({ canShow, mount, portraitUrl = asset, stillUrl = still, slot, storage }) {
    const pending = [];
    const queued = new Set();
    const seenKey = /^rave:(?:base|[a-f0-9]{16})$/.test(slot ?? '') ? `pvt-rave-scar-seen-v1:${slot}` : null;
    const readSeen = () => {
      if (!seenKey) return [];
      try {
        const ids = JSON.parse((storage ?? root.localStorage).getItem(seenKey));
        return Array.isArray(ids) ? ids.filter(id => typeof id === 'string' && Object.hasOwn(scenes, id)) : [];
      } catch {
        return [];
      }
    };
    const seen = new Set(readSeen());
    let active = null;

    function enqueue(id) {
      if (!Object.hasOwn(scenes, id) || seen.has(id) || queued.has(id)) return false;
      pending.push(id);
      queued.add(id);
      return true;
    }

    function remember(id) {
      seen.add(id);
      if (!seenKey) return;
      try {
        const saved = new Set([...readSeen(), id]);
        (storage ?? root.localStorage).setItem(seenKey, JSON.stringify([...saved]));
      } catch {
        // Keep the in-memory guard if browser storage is unavailable.
      }
    }

    function pump() {
      if (!active && !pending.length) return;
      if (!canShow()) {
        active?.handle?.close();
        return;
      }
      if (active) return;

      const id = pending.shift();
      const presentation = { handle: null };
      active = presentation;
      try {
        const scene = scenes[id];
        presentation.handle = mount({
          lines: id==='alvara' ? [scene,...root.PVT_RAVE_MITOS.scripts.alvara] : Array.isArray(scene) ? scene : [scene],
          assetUrl: portraitUrl,
          stillUrl,
          onClose(reason) {
            if (active !== presentation) return;
            active = null;
            if (reason === 'dismiss') pending.unshift(id);
            else if (reason === 'complete' || reason === 'skip') remember(id);
          }
        });
      } catch (error) {
        // Dialogue failure must not block the game or retry at every UI tick.
        root.console?.warn('Não foi possível exibir a fala de Scar.', error);
      }
      if (!presentation.handle && active === presentation) active = null;
    }

    return Object.freeze({ enqueue, pump });
  }

  const api = Object.freeze({ create, scenes, plot: tier => plots[tier], build: kind => builds.get(kind) });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PVT_RAVE_STORY = api;
})(globalThis);
