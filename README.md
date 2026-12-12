# Simulado TAF · PM e CBM

App para um simulado de TAF: o candidato se cadastra pelo celular, o avaliador lança os resultados e todo mundo acompanha o ranking.

- **Telas:** GitHub Pages (pasta `public/`, publicada sozinha a cada push na `main`).
- **Dados:** Supabase (`supabase/schema.sql`).

## Telas

| Página | Para quem | O que faz |
| --- | --- | --- |
| `index.html` | todos | Início com os três botões e o QR code do link |
| `cadastro.html` | candidatos | Nome, telefone e sexo. Devolve o número do candidato |
| `avaliador.html` | avaliadores (PIN) | Escolhe o candidato, lança resultados, edita ou exclui cadastro |
| `ranking.html` | todos | Ranking geral, masculino e feminino, com botão de regras |
| `resultados.html` | avaliadores (PIN) | Tabela completa e planilha CSV |

## Banco (Supabase)

1. No SQL Editor do Supabase, rode `supabase/schema.sql`.
2. Defina o PIN do avaliador (troque 000000):

```sql
insert into public.segredo (id, pin_hash) values (1, extensions.crypt('000000', extensions.gen_salt('bf')))
on conflict (id) do update set pin_hash = excluded.pin_hash;
```

3. Ponha a URL do projeto e a chave **publishable** em `public/config.js`.

As tabelas ficam fechadas: a página só usa as funções do schema. Cadastro e ranking são públicos (o ranking não mostra telefone). Listar, lançar, editar e excluir exigem o PIN, que fica guardado como hash. Cinco erros seguidos bloqueiam por 1 minuto.

## Publicar no GitHub Pages

Em Settings → Pages → Source, escolha **GitHub Actions**. Cada push na `main` publica a pasta `public/`. No plano grátis o repositório precisa ser público.

## Servidor local (reserva)

`node server.js` serve as telas em `http://localhost:3000`. Com `TUNEL=1` também abre um link público pelo Cloudflare Tunnel (precisa do `cloudflared`). Os dados continuam no Supabase.

## Pontuação do ranking (índices do edital)

Índices mínimos do edital PMMA / CBMMA (a natação não entra no simulado):

| Prova | Masculino | Feminino |
| --- | --- | --- |
| Meio-sugado (1 min) | 25 | 20 |
| Abdominal remador (1 min) | 35 | 25 |
| Barra | 4 repetições | 15 s de isometria |
| Corrida 12 min | 2200 m | 1900 m |

- Cada exercício vale **100 pontos** quando o candidato faz exatamente o mínimo do edital: `pontos = marca ÷ meta × 100`. Abaixo da meta ganha menos de 100, acima ganha bônus proporcional. Corrida lançada como tempo: `12:00 ÷ tempo × 100`.
- Nota final: **soma** dos 4 exercícios (400 = bateu as 4 metas no limite).
- Ranking pela soma, todo mundo entra. Empate: mais pontos na corrida. Quem não terminou fica no fim, com a soma parcial.
- Selo **✓ apto** para quem fez 100 ou mais em todos (no edital real, ficar abaixo em um elimina).
- Exemplo masculino: 20 meio-sugados (80), 35 abdominais (100), 5 barras (125), 2000 m (90,9) = 395,9 pontos.
- A tela de ranking tem um botão **Regras** com tudo isso e os exemplos.

## Provas

Os índices ficam em `public/config.js`. Se mudar os ids dos exercícios, mude também `_campo_valido` em `supabase/schema.sql`.

## Logos

As imagens de `public/logos/` são listadas em `public/config.js`.
