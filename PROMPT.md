# Prompt completo — DailyWorkPlan

Usa este texto como briefing único para construir a aplicação. Não acrescentes marcas, créditos ou notas que não estejam pedidos aqui.

## Objetivo

Constrói **DailyWorkPlan**: uma aplicação de marcações online para negócios locais, com **website** e **app iOS**.

O produto serve clientes em Cascais e arredores: barbeiros, esteticistas, fisioterapeutas, explicadores e estúdios. A base funcional já existe no SchedulingSystem: serviços com duração, calendário de horas livres, confirmação por email e lembrete uma hora antes. Esta versão tem de ser um produto apresentável, não um formulário interno.

## Oferta comercial a mostrar na área “Para negócios”

- Preço: **1.800 €** de instalação + **35 €/mês**.
- Com 5 clientes: **9.000 € + 175 €/mês**, antes de impostos e custos.
- Risco: já há concorrentes.
- Vantagem: site à medida, fotografias feitas no local e apoio local.

Não inventes outros preços.

## Pessoas

1. **Cliente final** — escolhe o negócio, o serviço, o dia e a hora, deixa nome, email e telefone, recebe confirmação e pode cancelar com o mesmo email.
2. **Negócio** — vê a agenda, as marcações e a caixa de correio da demonstração.
3. **Dono do produto** — apresenta a oferta a negócios locais.

Os negócios da demonstração são fictícios e têm de estar assinalados como exemplos. Não uses dados pessoais reais.

Negócios de exemplo, todos em português de Portugal:

- Barbearia Farol, Cascais centro
- Atelier Olival, Estoril
- Clínica Passo, Parede
- Casa das Contas, São João do Estoril
- Estúdio Maré, Guincho

Cada um tem 2 ou 3 serviços, duração, preço em euros e horário semanal, incluindo dias encerrados.

## Website

Stack: Next.js, TypeScript, Tailwind CSS e componentes shadcn/ui. Animação com Framer Motion. Interface cuidada, com movimento, hierarquia clara e aspecto profissional. Paleta quente inspirada em ividi.dev: creme, tinta escura, laranja queimado e âmbar. Tipografia com um serifado de título e um sans de texto.

O website tem de:

- Abrir com uma apresentação curta e animada. Depois de alguns segundos, ou ao toque em Entrar, a apresentação sai e a aplicação abre normalmente.
- Na apresentação, e também no rodapé, mostrar exactamente:
  - `Developed by David Arsénio Martins`
  - `https://ividi.dev/`
  - `https://github.com/VidiPT89/`
- Ter navegação para Início, As minhas marcações, Balcão, Para negócios e Definições.
- Listar os negócios, filtrar por tipo e abrir a ficha de cada um.
- Na ficha: história, morada, horário, serviços, escolha de dia, horas livres e ocupadas, e confirmação.
- Impedir duas marcações sobrepostas no mesmo negócio.
- Guardar a marcação e escrever o email de confirmação na caixa de correio. Se não houver SMTP, a caixa de correio chega.
- Enviar, ou registar, o lembrete quando faltam até 60 minutos e a marcação ainda não foi lembrada.
- Deixar o cliente procurar as marcações pelo email e cancelar uma marcação confirmada.
- No balcão, listar marcações e emails. No balcão, o email do cliente aparece mascarado.
- Cobrir estados vazios, de carregamento e de erro.
- Funcionar bem em telemóvel e em ecrã largo.
- Respeitar `prefers-reduced-motion`.

### Idioma e aparência

Tudo isto vive em **Definições**:

- Idioma: botão para **Português (PT-PT)** ou **English**. A escolha fica guardada e muda toda a interface. O português é de Portugal, não do Brasil.
- Aparência: **Claro**, **Escuro** e **Sistema**. Sistema segue o dispositivo e reage se a preferência do sistema mudar.

Não coloques o selector de tema fora das Definições.

### Dados

As marcações e os emails têm de persistir. Em desenvolvimento local pode usar-se uma base local. Em produção usa PostgreSQL. O catálogo dos negócios de exemplo pode viver no código.

Fuso horário: `Europe/Lisbon`.

## App iOS

App nativa em SwiftUI, iPhone e iPad, iOS 17 ou posterior.

Tem de incluir:

- A mesma apresentação inicial, com o nome da app, a frase, `Developed by David Arsénio Martins`, `https://ividi.dev/` e `https://github.com/VidiPT89/`. A apresentação sai sozinha e a app abre.
- Lista dos mesmos negócios de exemplo e marcação de um serviço.
- Lista das marcações feitas no dispositivo, com cancelamento.
- Definições com idioma PT-PT / English e aparência Claro / Escuro / Sistema.
- As marcações do iPhone podem ficar no dispositivo nesta versão. O website é a agenda partilhada.

Gera o projecto Xcode com XcodeGen a partir de `ios/project.yml`.

## Qualidade

- Texto real, sem lorem ipsum.
- Sem contas de utilizador nesta primeira versão.
- Pedidos que alteram dados recusam `Sec-Fetch-Site` quando o valor não é `same-origin` nem `none`. Se o cabeçalho não vier, o pedido segue.
- Testes para sobreposição de horas e para a janela do lembrete de uma hora.
- README a explicar o que é o projecto e como o correr.
- Licença MIT no repositório.

## O que não fazer

- Não uses dados reais de clientes.
- Não prometas envio SMTP se não estiver configurado.
- Não escondas que os negócios da demonstração são exemplos.
