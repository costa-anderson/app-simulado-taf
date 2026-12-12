# Simulado TAF · PM e CBM

App simples para um simulado de TAF: o candidato se cadastra pelo celular, o avaliador lança os resultados e todo mundo acompanha o ranking. Roda num PC comum, sem banco de dados e sem internet obrigatória.

## Telas

| Endereço | Para quem | O que faz |
| --- | --- | --- |
| `/` | todos | Início com os três botões e o QR code do link |
| `/cadastro` | candidatos | Nome, telefone e sexo. Devolve o número do candidato |
| `/avaliador` | avaliadores (PIN) | Escolhe o candidato e lança repetições, segundos e corrida |
| `/ranking` | todos | Ranking geral, masculino e feminino, com filtro por prova |
| `/resultados` | avaliadores (PIN) | Tabela completa e planilha CSV |

## Como ligar

1. Instale o [Node.js](https://nodejs.org) 18 ou mais novo.
2. Clique duas vezes em `iniciar.bat`. Na primeira vez ele instala as dependências.
3. A janela mostra o link da rede, o link público (se o túnel estiver instalado) e o PIN.
4. Deixe a janela aberta e o PC na tomada, sem suspensão.

O PIN fica em `data/pin.txt`. Para trocar, edite o arquivo e reinicie.

## Link para quem está fora do Wi-Fi

O link `http://192.168...` só funciona na mesma rede. Para gerar um link `https://` que funciona no 4G (e deixa o celular instalar o app), instale uma vez o Cloudflare Tunnel:

```powershell
winget install Cloudflare.cloudflared
```

Depois disso o `iniciar.bat` abre o túnel sozinho e mostra o link `https://xxxx.trycloudflare.com` na janela e no QR code da tela inicial. O link muda cada vez que o servidor reinicia. Para desligar o túnel, ponha `"tunel": false` no `config.json`.

## Dados e backup

- Tudo fica em `data/db.json`. Cada valor lançado é gravado em menos de 1 segundo.
- A cada 5 minutos (se algo mudou) e ao fechar com Ctrl+C, uma cópia vai para `data/backups/`. Ficam as 50 mais recentes.
- Para zerar o simulado, feche o servidor e apague `data/db.json`.
- A pasta `data/` não vai para o GitHub: nomes, telefones e PIN ficam só no PC.

## Pontuação do ranking (índices do edital)

Índices mínimos do edital PMMA / CBMMA (a natação não entra no simulado):

| Prova | Masculino | Feminino |
| --- | --- | --- |
| Meio-sugado (1 min) | 25 | 20 |
| Abdominal remador (1 min) | 35 | 25 |
| Barra | 4 repetições | 15 s de isometria |
| Corrida 12 min | 2200 m | 1900 m |

- Cada prova é **apta** se bater o mínimo. Apto no TAF = apto nas 4.
- O índice mínimo do edital vale **100 pontos** em cada prova (ex.: 25 meio-sugados no masculino, 20 no feminino). Pontos = `resultado ÷ mínimo × 100`. Na corrida por tempo: `12:00 ÷ tempo até a distância mínima`.
- Nota final: média dos pontos das 4 provas. Todo mundo recebe posição: aptos pela nota, depois inaptos, depois quem não terminou.
- A tela de ranking tem um botão **Regras** que explica tudo isso para os candidatos.

## Provas

Ficam em `config.json`: nomes dos exercícios, tempo de cada um (60 = 1 min), distância da corrida (2200 m masculino, 1900 m feminino) e minutos do teste de corrida (12). Reinicie o servidor depois de mudar.

## Logos

As imagens em `public/logos/` aparecem no topo de todas as telas, em ordem alfabética do nome do arquivo.
