# Prompt completo — DailyWorkPlan

Copia este texto inteiro e usa-o como único briefing para criar a aplicação. Não acrescentes créditos, marcas nem notas que não estejam pedidos aqui. Não deixes no projecto nenhum registo de como o texto foi produzido.

## Objectivo

Constrói **DailyWorkPlan**: uma aplicação de marcações online para negócios locais, com **app iOS** e **website**.

Os clientes são negócios em Cascais e arredores:

- barbeiros
- esteticistas
- fisioterapeutas
- explicadores
- estúdios

A base funcional já existe no [SchedulingSystem](https://github.com/VidiPT89/SchedulingSystem): serviços com duração, calendário de horas livres, confirmação por email e lembrete uma hora antes. Esta versão tem de ser um produto apresentável, bonito e profissional, não um formulário interno.

O resultado tem de ser mais cuidado do que um protótipo: hierarquia clara, movimento suave, estados bem desenhados e aspecto de produto acabado, em telemóvel e em ecrã largo.

## Oferta comercial

Mostra estes valores na área para negócios. Não inventes outros preços.

- Preço: **1.800 €** de instalação + **35 €/mês**.
- Com 5 clientes: **9.000 € + 175 €/mês**, antes de impostos e custos.
- Risco: já há concorrentes.
- Vantagem: o site à medida, as fotografias feitas no local e o apoio local.

## Pessoas

1. **Cliente final** — escolhe o negócio, o serviço, o dia e a hora, deixa nome, email e telefone, recebe a confirmação e pode cancelar com o mesmo email.
2. **Negócio** — vê a agenda, as marcações e a caixa de correio da demonstração.
3. **Dono do produto** — apresenta a oferta aos negócios locais.

Os negócios da demonstração são fictícios e têm de estar assinalados como exemplos. Não uses dados pessoais reais.

Negócios de exemplo, com texto em português de Portugal:

- Barbearia Farol, Cascais centro
- Atelier Olival, Estoril
- Clínica Passo, Parede
- Casa das Contas, São João do Estoril
- Estúdio Maré, Guincho

Cada negócio tem 2 ou 3 serviços, com nome, descrição, duração, preço em euros e horário semanal, incluindo dias encerrados.

## Website

Stack: Next.js, TypeScript, Tailwind CSS e shadcn/ui. Animação com Framer Motion. Paleta inspirada em [ividi.dev](https://ividi.dev/): creme, tinta escura, laranja queimado e âmbar. Um tipo serifado para títulos e um sans para o texto.

O website tem de:

- Abrir com uma apresentação curta e animada. Ao fim de alguns segundos, ou ao toque em Entrar, a apresentação sai e a aplicação abre normalmente.
- Na apresentação, por baixo do nome da app, mostrar exactamente:
  - `Developed by David Arsénio Martins`
  - `https://ividi.dev/`
  - `https://github.com/VidiPT89/`
- Repetir o crédito e os dois links no rodapé.
- Ter navegação para Início, As minhas marcações, Balcão, Para negócios e Definições.
- Listar os negócios, filtrar por tipo e abrir a ficha de cada um.
- Na ficha: história, morada, horário, serviços, escolha do dia, horas livres e ocupadas, e confirmação.
- Impedir duas marcações sobrepostas no mesmo negócio.
- Guardar a marcação e escrever o email de confirmação na caixa de correio. Se não houver SMTP, a caixa de correio chega.
- Registar o lembrete quando faltam até 60 minutos e a marcação ainda não foi lembrada.
- Deixar o cliente procurar as marcações pelo email e cancelar uma marcação confirmada.
- No Balcão, listar marcações e emails. O email do cliente aparece mascarado.
- Cobrir estados vazios, de carregamento e de erro.
- Funcionar em telemóvel e em ecrã largo, sem cortes nem scroll horizontal.
- Respeitar `prefers-reduced-motion`.

### Idioma e aparência

Tudo isto vive em **Definições**:

- Um botão para escolher o idioma: **Português (PT-PT)** ou **English**. A escolha fica guardada e muda toda a interface. O português é de Portugal, não do Brasil.
- Aparência: **Claro**, **Escuro** e **Sistema**. O modo Sistema segue o dispositivo e reage se a preferência do sistema mudar.

O selector de tema fica só nas Definições.

### Dados

As marcações e os emails têm de persistir. Em desenvolvimento pode usar-se uma base local. Em produção usa PostgreSQL. O catálogo dos negócios de exemplo pode viver no código.

Fuso horário: `Europe/Lisbon`.

## App iOS

App nativa em SwiftUI, para iPhone e iPad, iOS 17 ou posterior.

Tem de incluir:

- A mesma apresentação inicial, com o nome da app, a frase, `Developed by David Arsénio Martins`, `https://ividi.dev/` e `https://github.com/VidiPT89/`. A apresentação sai sozinha e a app abre.
- A lista dos mesmos negócios de exemplo e a marcação de um serviço.
- A lista das marcações feitas no dispositivo, com cancelamento.
- Definições com idioma PT-PT / English e aparência Claro / Escuro / Sistema.
- Nesta versão, as marcações do iPhone podem ficar no dispositivo. O website é a agenda partilhada.

Gera o projecto Xcode com XcodeGen.

## Repositório

O código fica em [https://github.com/VidiPT89/DailyWorkPlan](https://github.com/VidiPT89/DailyWorkPlan).

O `README.md` segue a linha dos outros repositórios de [VidiPT89](https://github.com/VidiPT89/): título com emoji, frase de abertura, lista de funcionalidades, tabela de tecnologias, arranque rápido, utilização, testes, licença, autor e rodapé com o crédito.

A licença MIT fica só no GitHub, no ficheiro `LICENSE`. Não a mostres dentro da aplicação.

No GitHub, o único contributor é David Arsénio Martins.

Texto para o **About**:

`Online booking for local businesses in Cascais — barbers, beauty therapists, physiotherapists, tutors and studios — with a custom diary, email confirmation and a one-hour reminder, bilingual PT-PT/EN, with dark, light and system themes.`

Website do About: `https://ividi.dev/`

**Topics**:

`appointment-booking`, `bilingual`, `cascais`, `dark-mode`, `english`, `ios`, `localization`, `nextjs`, `portuguese`, `scheduling`, `swiftui`, `typescript`

## Qualidade

- Texto real, sem lorem ipsum.
- Sem contas de utilizador nesta primeira versão.
- Pedidos que alteram dados recusam `Sec-Fetch-Site` quando o valor não é `same-origin` nem `none`. Se o cabeçalho não vier, o pedido segue.
- Testes para a sobreposição de horas e para a janela do lembrete de uma hora.
- README a explicar o que é o projecto e como o correr.

## O que não fazer

- Não uses dados reais de clientes.
- Não prometas envio SMTP se não estiver configurado.
- Não escondas que os negócios da demonstração são exemplos.
- Não menciones ferramentas de geração de texto no código, no README, nos commits nem na interface.
