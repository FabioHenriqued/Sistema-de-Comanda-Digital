# 🍔 Comanda Digital

<p align="center">
  Sistema web para gerenciamento de pedidos de uma lanchonete.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Java-17+-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" />
  <img src="https://img.shields.io/badge/Spring_Boot-Framework-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-Database-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/HTML5-Frontend-E34F26?style=for-the-badge&logo=html5&logoColor=white" />
  <img src="https://img.shields.io/badge/CSS3-Frontend-1572B6?style=for-the-badge&logo=css3&logoColor=white" />
  <img src="https://img.shields.io/badge/JavaScript-Frontend-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/Status-Release%201%20implementada-success?style=for-the-badge" />
</p>

---

## 📌 Sobre o projeto

O **Comanda Digital** é um sistema web desenvolvido com o objetivo de facilitar e organizar o gerenciamento de pedidos em uma lanchonete.

A aplicação substitui processos manuais por uma solução digital, permitindo que os usuários gerenciem produtos, criem pedidos por mesa, adicionem itens, acompanhem os pedidos em aberto e realizem sua finalização.

O sistema conta com uma interface responsiva, priorizando a facilidade de utilização tanto em computadores quanto em dispositivos móveis.

## ✨ Funcionalidades

- [x] 🔐 Autenticação de usuários
- [x] 🍔 Cadastro e gerenciamento de produtos
- [x] 📝 Criação de pedidos por mesa
- [x] ➕ Adição de produtos aos pedidos
- [x] ✏️ Edição de pedidos em aberto
- [x] 🗑️ Exclusão de pedidos em aberto
- [x] 💰 Cálculo automático do valor total
- [x] ✅ Finalização de pedidos
- [x] 📋 Listagem de pedidos em aberto
- [x] 🔎 Filtro de pedidos por mesa
- [x] 🔒 Controle de acesso e autenticação via JWT
- [x] 🕒 Registro de datas e horários dos pedidos
- [x] 🛡️ Proteção contra operações concorrentes na mesma mesa
- [ ] 📚 Histórico de pedidos (versão futura)

## 🛠️ Tecnologias utilizadas

### Backend

- **Java 17+** — Linguagem de programação utilizada no desenvolvimento do backend.
- **Spring Boot** — Framework utilizado para estruturar e desenvolver a API REST.
- **Spring Data JPA** — Facilita a persistência e o gerenciamento dos dados.
- **Spring Security** — Responsável pela segurança e controle de acesso.
- **JWT** — Utilizado para autenticação e validação das sessões dos usuários.
- **Maven** — Gerenciamento de dependências e execução do projeto.

### Banco de dados

- **PostgreSQL** — Banco de dados relacional utilizado para armazenar usuários, produtos, pedidos e itens dos pedidos.

### Frontend

- **HTML5** — Utilizado para estruturar as páginas e seus elementos.
- **CSS3** — Responsável pela estilização, identidade visual e responsividade da interface.
- **JavaScript** — Utilizado para implementar as interações, validações, manipulação de dados e comunicação com a API REST.

## 🏗️ Arquitetura do projeto

O sistema utiliza uma arquitetura cliente-servidor, com separação entre frontend, backend e banco de dados.

O backend segue uma arquitetura em camadas, separando as responsabilidades de cada componente.

### Estrutura do backend

```text
src/
├── main/
│   ├── java/
│   │   └── com/comandadigital/comanda_digital_api/
│   │       ├── configuration/
│   │       ├── controller/
│   │       ├── entity/
│   │       ├── exception/
│   │       ├── repository/
│   │       ├── security/
│   │       └── service/
│   └── resources/
│       └── application.properties/
└── test/
    ├── java/
    └── resources/
```

### Estrutura do frontend

```text
frontend/
├── css/
├── js/
├── pages/
└── tests/
```

### Responsabilidade das camadas

| Camada        | Responsabilidade                                |
| ------------- | ----------------------------------------------- |
| Controller    | Receber e responder às requisições HTTP.        |
| Service       | Implementar as regras de negócio.               |
| Repository    | Realizar operações de acesso ao banco de dados. |
| Entity        | Representar as entidades do sistema.            |
| DTO           | Transportar dados entre frontend e backend.     |
| Security      | Gerenciar autenticação e autorização.           |
| Configuration | Centralizar configurações da aplicação.         |

## 🔄 Integração entre frontend e backend

A comunicação entre frontend e backend é realizada por meio de uma **API REST**.

O frontend utiliza JavaScript para enviar requisições HTTP ao backend, que processa as operações, aplica as regras de negócio e interage com o PostgreSQL por meio do Spring Data JPA.

O sistema utiliza autenticação JWT para proteger as operações que exigem identificação do usuário.

## 🗄️ Banco de dados

O PostgreSQL é utilizado para armazenar e organizar as informações do sistema.

As principais entidades envolvidas são:

- **Usuário:** armazena os dados dos usuários e suas informações de autenticação.
- **Produto:** armazena os produtos cadastrados, incluindo nome, preço e disponibilidade.
- **Pedido:** registra os pedidos, número da mesa, usuário responsável, status, versão e valores.
- **Item do Pedido:** armazena os produtos associados a cada pedido, suas quantidades e preços unitários.

O sistema também utiliza restrições no banco de dados para garantir a integridade das informações e evitar pedidos em aberto duplicados para uma mesma mesa.

## 🚀 Como executar

### Pré-requisitos

- Java JDK 17 ou superior.
- PostgreSQL.
- Git.
- Navegador atualizado.

### 1. Clonar o repositório

```bash
git clone https://github.com/FabioHenriqued/Sistema-de-Comanda-Digital.git
```

### 2. Acessar a pasta do projeto

```bash
cd Sistema-de-Comanda-Digital
```

### 3. Configurar o banco de dados

Crie o banco de dados PostgreSQL e configure as informações de conexão no ambiente local, conforme as propriedades exigidas pela aplicação.

Configure também a chave secreta JWT por meio de variável de ambiente.

Não compartilhe senhas ou chaves secretas no repositório.

### 4. Executar o backend

No Windows, utilize:

```powershell
.\mvnw.cmd spring-boot:run
```

### 5. Acessar o sistema

Após iniciar o backend, acesse a aplicação pelo endereço disponibilizado pela configuração do projeto.

## 🧪 Testes

O projeto possui testes automatizados para verificar funcionalidades e regras de negócio, incluindo:

- Autenticação e validação de JWT.
- Criação, edição e exclusão de pedidos.
- Validação de preços e integridade dos produtos.
- Controle de concorrência e versões dos pedidos.
- Proteção contra pedidos duplicados na mesma mesa.
- Preservação dos dados durante operações rejeitadas.

## 🎯 Objetivo acadêmico

Este projeto foi desenvolvido como parte de uma atividade acadêmica, com o propósito de aplicar conhecimentos de Engenharia de Software, programação orientada a objetos, desenvolvimento web, APIs REST, segurança da informação e persistência de dados.

## 👥 Equipe

| Integrante                            | GitHub                                               |
| ------------------------------------- | ---------------------------------------------------- |
| **Fábio Henrique Duarte de Oliveira** | [@FabioHenriqued](https://github.com/FabioHenriqued) |
| **Venancio Borges Neto**              | [@venancioborges](https://github.com/venancioborges) |
| **Ennio Ryan Alexandre Bobô**         | [@ennioryan](https://github.com/ennioryan)           |

---

\<p align="center">
&#x20; Desenvolvido com ☕ e dedicação.
\</p>

