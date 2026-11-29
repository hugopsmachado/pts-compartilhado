# PTS Compartilhado – Guia de manutenção do código

Para quem vai manter o sistema (TI da APAE ou desenvolvedor). Leia junto com `LEIA-ME_INSTALACAO.md` (implantação) e `SEGURANCA_E_LGPD.md`.

## Visão geral

| Peça | Tecnologia | Onde está |
|---|---|---|
| Telas | HTML, CSS e JavaScript puro, sem framework | `src/` |
| Páginas publicadas | Arquivo único gerado pelo build | `index.html` (com login) e `demonstracao.html` |
| Banco de dados | PostgreSQL (Supabase), com funções `pts_*` | `sql/` |
| Testes | Node + Playwright + PostgreSQL de teste | `tests/` |
| Testes automáticos a cada envio | GitHub Actions | `.github/workflows/testes.yml` |

Não há servidor de aplicação. O navegador fala direto com o banco, mas **só por funções** `pts_*` (SECURITY DEFINER), que validam a sessão e as permissões. As tabelas não aceitam acesso direto.

## Organização de `src/`

```
src/
  pagina.html              esqueleto da página (o build preenche título, CSS e scripts)
  estilos.css              aparência (as duas versões)
  estilos-servidor.css     só da versão com login (tela de entrada, janelas)
  nucleo/                  código comum às duas versões, na ordem em que roda
    00-base.js             constantes (áreas, setores), utilidades, formato dos dados
    01-exemplos.js         pacientes fictícios da demonstração
    02-assinaturas.js      assinatura gov.br e assinatura no próprio site
    03-telas.js            telas principais (início, lista, PTS, ficha, equipe, supervisão)
    04-rotas-e-render.js   navegação (#endereço) e desenho da tela
    05-eventos.js          cliques e formulários
    06-genograma.js        desenho do genograma
    07-ecomapa.js          desenho do ecomapa
    08-diagnostico-telas.js / 09-diagnostico-eventos.js   aba Diagnóstico ampliado
    10-folha-complementar.js   PDF da folha complementar
    11-exemplo-assinatura.js   exemplo da demonstração
    12-arquivos.js         gerar e baixar arquivos
    13-notificacoes.js     sininho de notificações (calculadas a partir dos dados; o "visto" fica em pts_lidos com a chave __notif)
    14-indicadores.js      painel de indicadores da coordenação e da supervisão
    15-troca-profissional.js  troca de profissional numa área (rodízio), inclusive com PTS assinado
    16-filtros.js          filtros das listas (PTS, supervisão, pedidos, equipe): cada lista declara data-flt-lista e as linhas data-fr; a regra de cada tela fica em FLT_REGRAS
    17-bairros.js          74 bairros oficiais de Campo Grande, por região, e seus parcelamentos (fonte: Planurb); consulta de CEP (ViaCEP/BrasilAPI)
    18-documentos.js       resultado dos objetivos por área (areas[k].resultado), cópia do PTS anterior na renovação (p.anterior), plano de cuidado para a família, carta de contrarreferência e relatório de indicadores em PDF
  demo.js / demo-inicio.js           versão de demonstração (dados no navegador)
  servidor.js / servidor-inicio.js   versão com login (Supabase)
assets/    logos (usadas só na ficha impressa)
vendor/    bibliotecas embutidas: jsPDF 4.2.1 e qrcode-generator 1.4.4
```

Todo o JavaScript roda dentro de uma única função (sem variáveis globais). O estado fica no objeto `S`; toda mudança chama `save()` e depois `render()`, que redesenha a tela a partir de `S`.

## Como fazer uma mudança

1. Edite os arquivos em `src/` (nunca edite `index.html` ou `demonstracao.html` direto: eles são gerados).
2. Rode `node build.js`. As duas páginas são geradas de novo.
3. Rode os testes (abaixo).
4. Envie para o GitHub. O GitHub Actions roda os testes de novo e confere se as páginas publicadas foram geradas a partir de `src/`.

Para trocar de servidor (por exemplo, para o Supabase da APAE), mude `SUPABASE_URL` e `SUPABASE_CHAVE_PUBLICA` em `build.js` e gere de novo.

## Testes

Precisam de Node 18 ou mais novo e de um PostgreSQL **vazio, só para teste** (os testes apagam e recriam o schema `public`).

```bash
npm ci
npx playwright install chromium
export DATABASE_URL=postgres://postgres:senha@localhost:5432/postgres   # banco de TESTE
npm test
```

- `tests/sql.test.js`: regras do banco (quem vê, quem pode mudar o quê, duas etapas, gravação por campo, carga incremental).
- `tests/ui.test.js`: o site num navegador de verdade. Na versão com login, as chamadas ao Supabase são respondidas pelo PostgreSQL de teste, com os mesmos scripts de `sql/`. Assim os testes usam as regras reais do banco, não uma simulação.
- `tests/dados-exemplo.json`: pacientes e profissionais fictícios usados nos testes (senha de todos: `12345678`).

Toda mudança de regra deve vir com um teste novo.

## Banco de dados

Os scripts de `sql/` rodam em ordem e podem ser rodados de novo sem estragar nada:

| Script | Conteúdo |
|---|---|
| 01 | Tabelas, login, sessões, leitura e gravação |
| 02 | Dados fictícios de demonstração (opcional, não usar em produção) |
| 03 | Rede de serviços de Campo Grande |
| 04 | Segurança: visibilidade por equipe, inatividade, registro de acessos, duas etapas |
| 05 | Foto de perfil |
| 06 | Perfis de supervisão e TI, cobranças |
| 07 | Regras de negócio, gravação por campo e carga incremental |
| 08 | Troca de profissional numa área |

Para mudar o banco, crie um script novo (`09_...sql`), acrescente-o à lista `SCRIPTS` em `tests/banco.js`, escreva o teste e aplique no Supabase pelo *SQL Editor*.

### Como a gravação funciona

- O navegador guarda uma cópia do que veio do servidor. A cada alteração, calcula a diferença e envia só os campos que mudaram (`op: 'patch'`, com caminhos como `["plano", "#id", "acao"]`).
- O servidor aplica cada alteração sobre a versão atual (`pts__aplicar`) e confere se a pessoa pode mudar aqueles campos (`pts__cab_ok`). Assim, duas pessoas editando campos diferentes não se atrapalham. No mesmo campo, vale a última gravação.
- Cada gravação aumenta a versão geral (`pts_versao.n`) e marca os PTS tocados (`pts_pts.ver`). O navegador pergunta a versão a cada 8 segundos e, quando muda, busca só os PTS alterados (`pts_carregar(..., p_desde)`).
- Alterações recusadas voltam em `rejeitadas`, ficam registradas em `pts_auditoria`, e o navegador recarrega os dados do servidor.

### Formato dos dados

Cada PTS é um documento JSON (`pts_pts.dados`), com tabelas separadas para áreas, mensagens, histórico e assinaturas. O campo `formato` indica a versão da estrutura. Ao mudar a estrutura, aumente `FORMATO` em `src/nucleo/00-base.js` e trate a conversão em `normalizarPTS()`, que roda sempre que os dados são carregados.

## Dependências

- **jsPDF** e **qrcode-generator** estão em `vendor/` e são embutidas na página. O site não carrega código de terceiros pela internet. Para atualizar, troque o arquivo em `vendor/`, ajuste o nome em `build.js` e rode os testes: o teste de PDF confere se a ficha continua saindo com 2 páginas.
- Fontes do Google Fonts: só aparência. Se forem bloqueadas, o site usa as fontes do sistema.
- A versão com login tem uma política de segurança de conteúdo (CSP, em `build.js`) que só permite falar com o endereço do Supabase.

## Pontos de atenção conhecidos

- **Backup:** no plano gratuito do Supabase não há backup automático. Antes de usar com pacientes reais, a TI precisa definir onde o banco fica e a rotina de backup (ver `LEIA-ME_INSTALACAO.md`).
- **Projeto compartilhado:** no piloto, as tabelas `pts_*` estão num projeto Supabase que também hospeda outro sistema. Para produção, use um projeto exclusivo.
- **Mesmo campo ao mesmo tempo:** se duas pessoas editarem exatamente o mesmo campo ao mesmo tempo, vale a última gravação.
