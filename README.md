# PTS Compartilhado

Ferramenta para a construção colaborativa do **Projeto Terapêutico Singular (PTS)** no CER IV – APAE Campo Grande.

- **Acessar o sistema:** abra a página publicada deste repositório (GitHub Pages) e entre com o e-mail e a senha cadastrados pela coordenação.
- **Demonstração sem login** (dados salvos só no navegador): `demonstracao.html`.

> Ambiente de teste. Use apenas dados fictícios até a aprovação da APAE.

## Conteúdo

| Caminho | Descrição |
|---|---|
| `index.html` | Sistema ligado ao servidor (login, dados compartilhados entre a equipe). Gerado por `node build.js`. |
| `demonstracao.html` | Versão de demonstração, sem servidor. Gerado por `node build.js`. |
| `tutoriais.html` | Tutoriais em vídeo. |
| `src/` | Código-fonte das telas (editar aqui, não nos arquivos gerados). |
| `sql/` | Scripts do banco de dados (PostgreSQL/Supabase). |
| `tests/` | Testes automáticos (rodam no GitHub Actions a cada envio). |
| `docs/MANUTENCAO.md` | Guia de manutenção do código. |
| `docs/LEIA-ME_INSTALACAO.md` | Manual de instalação para a TI. |
| `docs/SEGURANCA_E_LGPD.md` | Segurança da informação e LGPD. |

Nenhum dado de paciente fica neste repositório. Os dados ficam apenas no banco de dados, acessível somente com login.

Autor: Hugo Machado – Fisioterapeuta residente, CER IV – APAE Campo Grande.
