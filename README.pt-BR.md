# Crunchyroll → Trakt

🇺🇸 [Read in English](README.md)

Um userscript que envia seu **histórico da Crunchyroll para o [Trakt](https://trakt.tv)**: episódios e filmes.

O Streaming Scrobbler oficial do Trakt não suporta a Crunchyroll, e este script cobre essa lacuna. Ele lê o histórico direto da sua conta da Crunchyroll, então também pega o que você assistiu no celular ou na TV, não só no navegador.

<p align="center"><img src="docs/panel-pt.png" alt="Painel com episódios da Crunchyroll casados com o Trakt" width="620"></p>

## Recursos

- 📋 **Prévia antes de enviar:** cada episódio aparece ao lado do par que ele encontrou no Trakt. Nada é enviado até você clicar.
- 🧠 **Correspondência inteligente:** usa o número da temporada e do episódio, conferido pela **data de exibição** e pelo **título do episódio**. Assim, temporadas divididas (a "Temporada 2" da Crunchyroll sendo a segunda metade da Temporada 1 no Trakt) casam sozinhas.
- ✅ **Etiquetas de confiança:** os pares seguros já vêm marcados. Os chutes (numeração absoluta) ficam sinalizados para você conferir.
- 🔁 **Sem duplicatas:** o que já está no seu Trakt ou já foi enviado vai para a aba "Já enviados".
- 🕒 **Mantém a data real** em que você assistiu cada episódio.
- 🔧 **Corrige pares errados:** você aponta a série para a página certa do Trakt, ou corrige um episódio e aplica a mesma regra à temporada inteira. As correções ficam salvas.
- 📌 **Watchlist:** adiciona os animes e filmes da sua lista da Crunchyroll à watchlist do Trakt.
- 🔴 **Scrobble em tempo real (experimental):** enquanto você assiste no navegador, o Trakt mostra "assistindo agora" e marca o episódio ao chegar em 90%.
- ⚡ **Modo automático (opcional):** ao abrir a Crunchyroll, os pares confiáveis são enviados sozinhos, e o botão mostra quantos esperam sua conferência.
- 🛟 **Desfazer:** um clique remove do Trakt o último lote enviado.
- 🔎 **Filtro** por nome ou data, e **ajustes** do percentual para contar como assistido e do intervalo do modo automático.
- 🎧 **Dublado e legendado juntos:** se você viu as duas versões de um episódio, conta como uma exibição só.
- 🌎 **Português e inglês**, conforme o idioma do navegador.
- 🔒 **Privado:** tudo fica no seu navegador. Sem servidor e sem rastreamento. Sua senha da Crunchyroll nunca é usada.

## Instalação

1. Instale um gerenciador de userscripts: [Tampermonkey](https://www.tampermonkey.net/) (Chrome, Edge, Firefox, Vivaldi, Opera…).
2. **Chrome, Edge, Vivaldi, Brave, Opera:** libere o Tampermonkey para rodar scripts. Veja [Liberando scripts de usuário em navegadores Chromium](#liberando-scripts-de-usuário-em-navegadores-chromium) logo abaixo. No Firefox não precisa de nada.
3. Clique para instalar: **[crunchyroll-trakt.user.js](https://raw.githubusercontent.com/ErisonMachinski/crunchyroll-trakt-sync/main/crunchyroll-trakt.user.js)**. O Tampermonkey abre a tela de instalação.

Também disponível no **[Greasy Fork](https://greasyfork.org/pt-BR/scripts/609425-crunchyroll-trakt)**.

O Tampermonkey instala as atualizações sozinho.

### Liberando scripts de usuário em navegadores Chromium

As versões recentes do Chrome e de outros navegadores baseados no Chromium bloqueiam userscripts até você liberar. Se o botão **Trakt ⇄** não aparecer, quase sempre o motivo é este.

1. Abra a página de extensões do seu navegador digitando o endereço na barra:

   | Navegador | Endereço |
   |---|---|
   | Chrome | `chrome://extensions` |
   | Edge | `edge://extensions` |
   | Vivaldi | `vivaldi://extensions` |
   | Brave | `brave://extensions` |
   | Opera | `opera://extensions` |

2. Ligue o **Modo do desenvolvedor** (chave no canto superior direito; no Edge fica na barra lateral esquerda).
3. No card do Tampermonkey, clique em **Detalhes**.
4. Ative **Permitir scripts de usuário**. Se essa opção não aparecer, sua versão do navegador não exige isso e o Modo do desenvolvedor basta.
5. Em **Acesso ao site**, escolha **Em todos os sites**.
6. **Feche a aba da Crunchyroll e abra numa aba nova.** Depois de mudar essas configurações, só recarregar às vezes não basta.

## Configuração

Você precisa de um app próprio (grátis) na API do Trakt. Leva uns dois minutos:

1. Entre em **[Trakt Developer → My Apps](https://app.trakt.tv/settings/apps/api/new)** logado no Trakt.
2. Clique em **Connect GitHub**. O Trakt agora exige uma conta do GitHub para criar apps, mas só lê seu nome de usuário público.
3. Clique em **Create app** e preencha:
   - **Name:** qualquer nome, ex.: `CR Sync`
   - **Redirect URI:** `https://www.crunchyroll.com/`
4. Salve e copie o **Client ID**. Os apps novos do Trakt usam PKCE e não têm Client Secret, e isso é normal.
5. Abra a [crunchyroll.com](https://www.crunchyroll.com) logado, clique no botão vermelho **Trakt ⇄** (canto inferior direito), cole o Client ID e clique em **Salvar e entrar no Trakt**.
6. Autorize no Trakt. Você volta para a Crunchyroll já conectado.

## Como usar

1. Clique em **Trakt ⇄** → **Buscar histórico e comparar**.
   Dica: na primeira vez, coloque um limite de itens (ex.: 30) para testar.
2. Confira a lista (mais recentes primeiro):
   - 🟢 **confiável:** casou por temporada/episódio, data de exibição, título ou por uma correção sua. Já vem marcado.
   - 🟡 **conferir:** a numeração não bateu, e o script chutou pelo número absoluto. Vem desmarcado.
   - 🔴 **sem par:** episódio não encontrado no Trakt.
   - Série errada? Clique em **trocar série** e cole o link certo do Trakt.
   - Episódio errado? Clique em **corrigir episódio**, digite o certo (ex.: `T2E1`) e escolha se vale para a temporada inteira.
3. Clique em **Enviar N para o Trakt**. Enviou algo errado? Clique em **↶ Desfazer último envio**.

Com o **Modo automático** ligado, um aviso discreto mostra o que foi enviado, e o botão mostra quantos itens estão esperando:

<img src="docs/auto-pt.png" alt="Aviso do modo automático e contador" width="320">

Para copiar sua **watchlist**, abra a aba **Watchlist** → **Comparar watchlist** → **Adicionar N à watchlist do Trakt**.

Rode de novo quando quiser: só aparecem os episódios novos. Ou ligue o **Modo automático** no painel e deixe rodar sozinho.

## Limitações

- A Crunchyroll e o Trakt às vezes numeram temporadas de jeitos diferentes. A maioria dos casos se resolve pela data ou pelo título; o resto aparece como 🟡 e pode ser corrigido uma vez por temporada.
- O script usa a **API interna não oficial** da Crunchyroll, que pode mudar sem aviso e quebrar o script. Se isso acontecer, [abra uma issue](https://github.com/ErisonMachinski/crunchyroll-trakt-sync/issues).
- Ele sincroniza quando você abre a Crunchyroll num navegador de computador, não em segundo plano.
- O scrobble em tempo real depende de como o player da Crunchyroll funciona por dentro e está marcado como experimental. Se ele não reagir, a sincronização pelo histórico continua cobrindo o episódio.

## Problemas comuns

- **O botão não aparece:** siga [Liberando scripts de usuário em navegadores Chromium](#liberando-scripts-de-usuário-em-navegadores-chromium), confira no menu do Tampermonkey se o script está ligado e abra a Crunchyroll numa **aba nova** (recarregar a antiga pode não bastar).
- **O login falha na volta do Trakt:** o Redirect URI do seu app no Trakt tem que ser exatamente `https://www.crunchyroll.com/`, igual ao que está no painel.
- **Outros erros:** abra o painel → **Ferramentas** → **Copiar informações de erro** e cole numa [issue](https://github.com/ErisonMachinski/crunchyroll-trakt-sync/issues). Não vai nenhuma senha nem token.

## Usando mais de um computador

Instale o script em cada computador e conecte com o **mesmo Client ID**. O que já está no seu Trakt é reconhecido em todos os computadores, então nada é enviado duas vezes. As suas correções (séries trocadas, regras de episódio) ficam em cada computador: use **Ferramentas → Exportar correções** em um e **Importar correções** no outro.

## Privacidade

- Os dados ficam só no armazenamento local do Tampermonkey, no seu navegador: o Client ID, o token do Trakt, a lista de episódios enviados e os pares de séries.
- O script só se comunica com `crunchyroll.com` (usando a sessão que você já tem aberta) e `api.trakt.tv`. Ele também roda em `static.crunchyroll.com`, apenas para ler os eventos de play/pause do player.

## Aviso

Este projeto não tem vínculo com a Crunchyroll nem com o Trakt, e nenhum dos dois o endossa. Use por sua conta e risco.

## Licença

[MIT](LICENSE)
