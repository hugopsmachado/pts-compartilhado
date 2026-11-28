# PTS Compartilhado – Segurança da informação e LGPD

Documento de apoio para a coordenação, o jurídico e o encarregado de dados (DPO) da APAE Campo Grande.

## Quais dados o sistema trata

- **Dos profissionais:** nome, e-mail, área, registro no conselho e senha (guardada só como hash bcrypt, nunca em texto).
- **Dos usuários do CER (pacientes):** nome, prontuário, data de nascimento, hipótese diagnóstica, objetivos terapêuticos, diagnóstico ampliado (contexto familiar e social, endereço, genograma, ecomapa), plano de ações, mensagens da equipe e PDFs assinados.

Dados de saúde são **dados pessoais sensíveis** (Lei 13.709/2018, art. 5º, II). O tratamento se apoia na tutela da saúde, em procedimento realizado por profissionais e serviços de saúde (art. 11, II, "f").

## Medidas de segurança já implementadas (art. 46 da LGPD)

| Medida | Como funciona |
|---|---|
| Acesso só com login individual | Cada profissional tem e-mail e senha próprios. Não há conta compartilhada. |
| Senhas protegidas | Hash bcrypt. Mínimo de 8 caracteres. Bloqueio por 15 minutos após 5 tentativas erradas. |
| Saída automática | O site encerra a sessão depois de **15 minutos sem uso** (avisa 1 minuto antes) e apaga os dados da tela. O servidor também recusa qualquer sessão parada há mais de 30 minutos. Fechar o navegador encerra a sessão. Pensado para os computadores compartilhados do CER. |
| Sessão com prazo | Nenhuma sessão dura mais de 12 horas. Desativar um profissional ou redefinir a senha dele encerra as sessões na hora. |
| Verificação em duas etapas | Opcional para todos e recomendada para a coordenação. Além da senha, o login pede um código de 6 dígitos de um aplicativo autenticador (Google ou Microsoft Authenticator, padrão TOTP/RFC 6238). Um código já usado não é aceito de novo. Se alguém perder o celular, a coordenação desliga as duas etapas da conta dessa pessoa. |
| Acesso mínimo necessário | Cada profissional **só vê os PTS em que é responsável ou atende o paciente**. A coordenação vê todos. De PTS de outras equipes, o sistema só informa o número do prontuário e o responsável, para evitar abrir um PTS duplicado. Pedidos de abertura aparecem só para quem pediu, para quem recebeu e para a coordenação. PDFs assinados só são baixados por quem pode ver o PTS. |
| Banco fechado | As tabelas não podem ser lidas ou gravadas diretamente pela internet. Todo acesso passa por funções que conferem a sessão e as permissões. |
| Permissões por função | Cada profissional edita só a área dele no PTS. Só o responsável ou a coordenação exclui um PTS. Só a coordenação cadastra profissionais e muda configurações. |
| Conexão criptografada | HTTPS entre o navegador e o servidor. |
| Registro de ações | Login, exclusões e cadastros ficam registrados (`pts_auditoria`). Cada PTS tem um histórico de quem fez o quê e quando. |
| Registro de acessos | Cada vez que alguém abre um PTS, fica registrado quem abriu e quando (`pts_acessos`). O responsável e a coordenação veem essa lista na aba Histórico do PTS. |
| Dados no Brasil | No piloto, o servidor fica em São Paulo (Supabase, região sa-east-1). |

## Perfis de acesso

| Perfil | O que vê | O que faz |
| --- | --- | --- |
| Profissional | Só os PTS em que atende ou é responsável | Preenche a própria área, Caso e família, diagnóstico ampliado, plano e discussão; assina |
| Supervisão de área | Os PTS que têm alguém da sua área na equipe | Lê, comenta na discussão e cobra pendências. Não edita nem assina |
| Coordenação | Todos os PTS | Tudo, incluindo cadastros e configurações |
| TI (suporte técnico) | Nenhum PTS (nem o índice de prontuários) | Cadastra e ajusta contas, redefine senhas, desliga duas etapas. Não altera contas da coordenação |

As regras valem no servidor (funções do banco), não só na tela: mesmo que alguém altere a página, a supervisão não consegue gravar em um PTS e a TI não recebe dados de pacientes.

Além de quem vê, o servidor confere o que cada um pode mudar:

- cada profissional só registra a **própria** assinatura gov.br e só edita a **própria** área;
- dados de abertura, equipe, responsável, prazo e registro da assinatura da família: só o responsável pelo PTS e a coordenação;
- alta: só da própria área (ou responsável/coordenação);
- data e autor do histórico e das mensagens são definidos pelo servidor, não pelo navegador;
- tentativas recusadas ficam registradas em `pts_auditoria`.

## O que a APAE precisa definir antes de usar com dados reais

1. **Onde os dados ficam:** nuvem (com contrato e cláusulas de proteção de dados) ou servidor próprio.
2. **Controlador e encarregado:** a APAE como controladora, com um encarregado (DPO) nomeado.
3. **Quem tem acesso:** lista de profissionais autorizados e quem pode cadastrá-los.
4. **Prazo de guarda:** os PTS fazem parte do prontuário e seguem as regras de guarda de prontuário do serviço (ver também a Lei 13.787/2018).
5. **Backup e incidentes:** rotina de backup e um plano de resposta a incidentes (art. 48 da LGPD).
6. **Termo de uso** para os profissionais, com orientações de sigilo.

## Limitações conhecidas da versão piloto

- Dois profissionais editando **exatamente o mesmo campo** ao mesmo tempo: vale a última gravação. Campos diferentes do mesmo PTS (e itens diferentes do plano, do genograma ou do ecomapa) são gravados separadamente e não se perdem.
- Atualização entre computadores a cada 8 segundos, aproximadamente (não é instantânea).
- O sistema não guarda cópia do prontuário completo, só o PTS. A ficha assinada continua indo para o prontuário físico.

## Consulta de CEP

Na aba Diagnóstico ampliado, ao digitar o CEP, o navegador consulta o serviço público ViaCEP (e, se ele falhar, o BrasilAPI) para preencher rua e bairro. **Só os 8 números do CEP são enviados**; nome, prontuário e qualquer outro dado do paciente não saem do site. A política de segurança da versão com login libera apenas esses dois endereços, além do Supabase.
