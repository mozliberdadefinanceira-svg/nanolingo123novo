# NanoLingo — expansão da trilha

## Targeted storage security finding
- [x] Load and fix only `lov_db_storage_objects_owner_unbound_v1_2a56cdb9d6d605d7`.
- [x] Remove broad student reads, preserve authenticated signed checkout images, verify direct access is denied, and mark the finding resolved; no other finding changed.

## Áudios prontos das aulas e boas-vindas
- [x] Gerar 5.408 trechos bilingues reais em 39 coleções, sem depender do motor de voz do aparelho.
- [x] Reproduzir automaticamente as explicações das aulas e as boas-vindas no primeiro toque, com alternativa segura.
- [x] Verificar aula, pronúncia, boas-vindas e dois turnos automáticos de microfone no navegador com conta temporária; 280 testes passam, sem teste em Android físico.

## Ritmo falado e microfone no Android
- [x] Corrigir fallback português pt-BR e recuperação sem saltar explicações.
- [x] Ensinar inglês → significado → repetir inglês → microfone → elogio → compreensão em português, com transições curtas.
- [x] Testar falhas de voz e verificar a aula autenticada com motores simulados; 268 testes passam, microfone abre 13–21 ms após a fala, sem teste em Android físico.

## Organização administrativa
- [x] Separar saques pendentes do histórico e filtrar por país e período.
- [x] Filtrar alunos por contas de hoje, ontem ou desta semana, mantendo país em destaque.
- [x] Destacar pagamentos pendentes no topo e ligar às solicitações.
- [x] Testar regras de filtragem e verificar o painel autenticado; 263 testes passam.

## Layout sem rolagem
- [x] Compactar autenticação e escolha de país, sem mascote inicial e sem rolagem.
- [x] Adaptar lição e sessão prática a uma única tela, mantendo voz e controlos.
- [x] Verificar autenticação e lição em celular e computador, sem overflow vertical; 257 testes passam.

## Comprovativos e acesso temporário
- [x] Liberar o plano temporariamente após envio e tornar aprovação/rejeição atómicas e protegidas.
- [x] Pedir motivo de rejeição, avisar o aluno e oferecer WhatsApp de suporte.
- [x] Testar envio de ficheiro, Básico temporário e aprovado, upgrade Avançado temporário, rejeição para Grátis e aviso com conta temporária; 248 testes passam.

## Partilha de progresso no WhatsApp
- [x] Adicionar mensagem com ofensiva, XP e convite pessoal nas comemorações, convites e Início.
- [x] Testar o link e verificar a partilha com uma conta temporária autenticada em computador e celular; lição concluída com voz simulada.

- [x] Destacar a escolha do país antes do cadastro, com bandeiras e avanço para o formulário.
- [x] Fixar bandeira/prefixo no celular e limitar os dígitos pelo país, com testes.
- [x] Confirmar no acesso e no fluxo real que o progresso continua sincronizado na nuvem.

- [x] Cápsula local da própria voz, comparação antes/depois e gestão das gravações.
- [x] Reações afetivas e animadas do NanoLingo nas lições e jogos.
- [x] Baús surpresa por vitória, combo e recorde, com coleção no Livro B2.
- [x] Testar regras (158 testes) e verificar gravação, comparação, exclusão, combo, recorde e coleção persistente no navegador; captação com microfone sintético, sem teste em telefone físico.

- [x] Corrigir áudio automático e botões na etapa de significado em português, com idioma regional e testes.
- [x] Apresentar telas e botões apenas na primeira utilização, com áudio português e destaques visuais; manter orientação falada em cada etapa das lições sempre.

- [x] Criar 10 módulos progressivos com 60 lições e 360 expressões reais, priorizando inglês americano nos áudios e expressões.
- [x] Acrescentar contexto de uso às lições e melhorar a apresentação da trilha.
- [x] Adaptar exames aos módulos maiores, mantendo desbloqueio, recuperação e 80% de acerto.
- [x] Atualizar minijogos para usar o vocabulário ampliado.
- [x] Testar regras, navegação, lição avançada e exame completo no navegador.
- [x] Tornar as lições ativas por voz, com cartões claros, confirmação da fala e sem introduções passivas.
- [x] Destacar o idioma exigido junto ao microfone com símbolos fixos.
- [x] Manter o ensino na mesma palavra até acertar, com tolerância de pronúncia; testes continuam avançando após erro.
- [x] Adicionar guia fonético aproximado, áudio normal/pausado e destaque sincronizado das palavras.
- [x] Testar as regras e o fluxo no navegador, com áudio simulado e respostas por teclado.
- [x] Classes (MZ) / Séries (BR), confirmação de respostas quase certas e 2 tentativas por exercício.
- [x] Criar objetos pessoais com quatro itens iniciais, fotos, tradução editável, voz e guia fonético.
- [x] Adicionar aquecimento diário e misturar 1–2 objetos pessoais nas práticas.
- [x] Substituir números das subetapas por temas nomeados em toda a navegação.
- [x] Bloquear o tema seguinte após tropeços até uma rodada de confirmação com 100% sem ajuda.
- [x] Testar regras e fluxos novos no navegador e guardar as alterações.
- [x] Corrigir artigos e transcrições próximas de palavras curtas, com alternativas pessoais separadas por idioma.
- [x] Validar reconhecimento no aquecimento e nas lições com voz simulada e executar todos os 67 testes.
- [x] Tolerância fonética, jogos com curva fácil e revanche, botão Limpar erros, foto opcional, fim de lição suave.
- [x] Modo Diálogo com 4 cenários guiados por voz, sugestões, XP e progresso.
- [x] Diagnóstico fonético por sílaba com dicas nas lições, diálogos e revisão.
- [x] Repetição espaçada local e explicações "Porquê?" por regras, sem IA.
- [x] Missão inicial de vitória, espelho de voz, sons de conquista, combo de fala, tempo falado hoje, jogos casuais de 60s, tom caloroso.
- [x] Celebração ao fim de lições/vitórias com convite "mais 60 segundos" e frases acolhedoras.
- [x] Polimento: feedback sonoro/visual instantâneo em todos os exercícios e jogos, sensação de conquista contínua.
- [x] Integrar a arte oficial em três recortes transparentes, boas-vindas e livro B2 com vocabulário, notas locais e regras.
- [x] Mostrar o mentor nas práticas, combos, celebrações e revisão vazia; verificar em tema claro/escuro, celular e computador. Áudio verificado por chamada en-US, não por escuta real.

- [x] Manter todas as falas de acolhimento e orientação em português, aguardar o carregamento de vozes portuguesas e avisar quando não instaladas; testes e fluxo no navegador com áudio simulado em pt-PT/pt-BR.

## Administração
- [x] Resumos completos, tabela, pesquisa e filtros por país, Classe e atividade.
- [x] Acesso total liberado/gratuito com ação direta por aluno e proteção de administrador.
- [x] Registar acessos na nuvem sem alterar a sincronização do progresso.
- [x] Validar regras, segurança e fluxo do painel: 184 testes, liberação/revogação persistente e proteção contra promoção própria.
- [x] Manter acesso liberado apenas como marcação, sem bloquear prática gratuita.
- [x] Designar mozliberdadefinanceira@gmail.com como administrador — conta confirmada e papel admin atribuído em user_roles.

## Ducma008x
- [x] Automatizar fala, abertura do microfone, acertos e novas tentativas nas lições, com alternativas manuais e pausa.
- [x] Articular em 2D boca, olhos, cabeça, braços e pernas da arte oficial, junto ao microfone; movimento da boca acompanha eventos de fala, não fonemas individuais.
- [ ] Perfil/três quartos verdadeiro — aguarda vista oficial lateral ou modelo 3D; a imagem frontal atual não contém essa vista.
- [x] Validar turnos, recuperação, cancelamento e apresentação: 209 testes; lição autenticada completa com 32 respostas, vitória e progresso após recarregar, em voz simulada. Microfone/áudio em telefone físico não verificados; permissões e desbloqueio inicial do navegador continuam necessários.
- [x] Isolar progresso, objetos e cápsulas por conta e limpar dados no logout.
- [x] Reforçar campos obrigatórios do cadastro e destacar administração para administradores.
- [x] Simplificar o início e recolher a trilha completa numa consulta opcional.
- [x] Destacar a arte oficial de corpo inteiro no cadastro, boas-vindas e vitórias.
- [x] Testar isolamento e validar os fluxos no navegador: 198 testes; conta temporária, gravação sintética, persistência e limpeza no logout, link/painel de administrador e lição completa com progresso recuperado.
- [x] Dar ao NanoLingo espaço de respiro, fundo limpo e presença confiante sem alterar a arte oficial.
- [x] Mãos-livres por padrão: 1 toque para começar, microfone automático, feedback falado e avanço sozinho em lições, treinos, revisão, exames e diálogos.
- [x] Papel de administrador para mozliberdadefinanceira@gmail.com.
- [x] Guias falados nas telas principais com pausar/repetir.
- [x] Convidar amigos: código, link, copiar/partilhar e lista de convidados (pontos pausados).
- [x] Saudação do NanoLingo (balão + voz): primeiro acesso, regresso diário com progresso, regresso após dias ausente; pausar/fechar.

- [x] Lesson audio plays automatically on entry (no tap to hear, speak or continue); fully hands-free word → meaning → mic → praise → next
- [x] Fix stuck microphone (lease/busy) and mute speech (simpler tutor utterances)

## Definições e planos abertos
- [x] Mostrar Básico e Avançado abertos após a Classe 10, antes do idioma de apoio, com vantagens, preços e pagamento.
- [x] Remover o atalho separado “Planos e pagamento” das definições.
- [x] Substituir os controlos confusos por botões diretos para ativar/desativar a voz e as orientações faladas.
- [x] Verificar a página autenticada em celular e computador e executar os testes relevantes.

## Início automático das aulas
- [x] Verificar e corrigir a fala imediata da instrução, significado e pedido de repetição ao começar, mantendo o fluxo sem cliques.
- [x] Testar a sequência de áudio e microfone no navegador e executar os testes de voz; 264 testes passam.

## Hierarquia visual na tela de aprendizagem
- [x] Palavras em inglês e português como destaque absoluto (tipografia gigante), botão "Ouvir" compacto e discreto abaixo da palavra.
- [x] Bloco principal centrado vertical e horizontalmente, sem vazio entre cartões e a zona do microfone, equilibrado em celular e computador.
- [x] Verificar a tela autenticada em celular e computador e correr os testes da lição.
- [x] Cartões empilhados: inglês em cima, português embaixo, palavras grandes; botões de áudio de tamanho natural; conjunto centrado.

## Mentor de Bolso (didática)
- [x] Cenas práticas do dia a dia (cumprimentar alguém, trabalho, quotidiano) no lugar de frases soltas.
- [x] "Dica de ouro": uma única frase curta e direta (formal vs informal, proximidade).
- [x] Áudio claro com pronúncia nativa, com opção normal e lenta.
- [x] Prática ativa e dinâmica logo a seguir à dica.

## Pendente
- [ ] Passo "Agora diz o significado" não pôde ser aberto no browser de teste (sem microfone real no ambiente); layout verificado só por código, com a mesma regra de tamanho dos cartões principais.
