# Taiskar PVT — Festival Simulator Tycoon
**Primeira Noite · V0.9.0** | Versão pública de desenvolvimento, 25/12/2026

Simulador gratuito e autoral de gestão de festival por Taiskar PVT / SCAR CORP. Este repositório conserva código de jogo e ativos da V0.9.0 publicada para Windows, com somente a adaptação necessária da estrutura pública de fontes. Não é a própria distribuição Windows: binários de Node, lançadores nativos e intermediários de compilação ficam de fora. Não contém saves de jogadores, trilhas ou efeitos sonoros incluídos. Importe um MP3/WAV próprio e autorizado, aguarde a análise e dê Play para iniciar o festival.

## Executar a partir das fontes
1. Instale Node.js 26.x (a edição Windows usou 26.15.0).
2. Na raiz do repositório execute `npm start`. O servidor local não exige dependências npm.
3. Abra `http://127.0.0.1:8782/adm.html` em um navegador com WebGL; use um perfil novo, se desejar uma partida virgem. Nenhum progresso de jogador é distribuído.
4. Encerre com Ctrl+C.

O servidor escuta somente em loopback. A versão inclui o mapa Primeira Noite, Carreira e Sandbox (dinheiro ilimitado). Pacote Windows: https://scarcorp.com.br/downloads ou https://gamejolt.com/games/taiskar-pvt-tycoon/1136517.

Código: MIT, segundo [LICENSING.md](LICENSING.md). Avisos dos ativos e terceiros: [LICENSES/](LICENSES/). Integridade: SHA256SUMS.txt e PROVENANCE.json.
