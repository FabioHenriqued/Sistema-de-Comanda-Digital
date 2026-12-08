# 🍔 Comanda Digital

<p align="center">
  <img src="https://img.shields.io/badge/Java-21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white" alt="Java 21"/>
  <img src="https://img.shields.io/badge/Spring%20Boot-6DB33F?style=for-the-badge&logo=springboot&logoColor=white" alt="Spring Boot"/>
  <img src="https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" alt="PostgreSQL"/>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5"/>
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" alt="CSS3"/>
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript"/>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/Apache%20Maven-C71A36?style=for-the-badge&logo=apachemaven&logoColor=white" alt="Apache Maven" />
  <img src="https://img.shields.io/badge/Spring_Security-6DB33F?style=for-the-badge&logo=springsecurity&logoColor=white" alt="Spring Security"/>
  <img src="https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white" alt="JWT"/>
</p>

Sistema web para gerenciamento de pedidos de uma lanchonete, desenvolvido para digitalizar o controle de produtos, comandas e pedidos realizados por mesa.

A aplicação possui uma interface responsiva, permitindo o acesso por computadores e dispositivos móveis. O frontend se comunica com uma API REST desenvolvida em Java e Spring Boot, responsável pelas regras de negócio, autenticação e persistência dos dados.

## 📌 Sobre o projeto

O Comanda Digital tem como objetivo facilitar o gerenciamento dos pedidos de um estabelecimento, substituindo o controle manual por uma solução digital centralizada.

O sistema permite cadastrar produtos, abrir pedidos associados a mesas, adicionar e editar itens, acompanhar pedidos em aberto e realizar sua finalização.

A aplicação utiliza autenticação por JWT e controle de acesso baseado em perfis de usuário.

A implantação planejada é em rede local (LAN), permitindo que os funcionários acessem o sistema por meio de seus celulares conectados à mesma rede Wi-Fi do estabelecimento.

## ✨ Funcionalidades

### 🔐 Autenticação e usuários
- Autenticação de usuários por email e senha.
- Geração e validação de tokens JWT.
- Senhas protegidas com BCrypt.
- Controle de acesso por perfil: ADMIN e FUNCIONARIO.
- Cadastro, consulta e exclusão de usuários pelo administrador.
- Edição da própria conta pelo usuário autenticado.

### 🍔 Gerenciamento de produtos
- Cadastro de produtos.
- Listagem de produtos.
- Edição de produtos.
- Exclusão de produtos.

### 📝 Gerenciamento de pedidos
- Criação de pedidos associados a uma mesa.
- Adição de produtos aos pedidos.
- Edição de pedidos em aberto.
- Exclusão de pedidos.
- Listagem de pedidos.
- Filtro de pedidos pelo número da mesa.
- Cálculo automático do valor total.
- Finalização de pedidos.
- Registro de data e horário de abertura e fechamento.
- Associação do pedido ao usuário responsável.

### 🛡️ Integridade e concorrência
- Controle de concorrência otimista utilizando `@Version`.
- Validação da versão do pedido durante operações de edição, finalização e exclusão.
- Restrição para evitar pedidos em aberto duplicados para uma mesma mesa.

## 🛠️ Tecnologias utilizadas

### Backend

| Tecnologia | Finalidade |
|---|---|
| Java 21 | Linguagem de programação |
| Spring Boot 4.1.2 | Framework para desenvolvimento da API |
| Spring Web MVC | Construção dos endpoints REST |
| Spring Data JPA | Persistência e acesso aos dados |
| Hibernate | Mapeamento objeto-relacional |
| Spring Security | Autenticação e autorização |
| JWT | Geração e validação de tokens |
| BCrypt | Proteção de senhas |
| Lombok | Redução de código repetitivo |
| Maven | Gerenciamento de dependências e build |

### Banco de dados

- PostgreSQL — armazenamento dos usuários, produtos, pedidos e itens dos pedidos.

### Frontend

| Tecnologia | Finalidade |
|---|---|
| HTML5 | Estrutura das páginas |
| CSS3 | Estilização e responsividade |
| JavaScript | Interações e comunicação com a API |

### Ferramentas

- Git e GitHub — versionamento e colaboração.
- Maven Wrapper — execução do Maven sem exigir instalação global do Maven.

## 🏗️ Arquitetura do projeto

O sistema utiliza arquitetura cliente-servidor, com separação entre frontend, backend e banco de dados.

```text
Sistema-de-Comanda-Digital/
│
├── frontend/
│   ├── css/
│   ├── js/
│   ├── pages/
│   └── tests/
│
├── src/
│   ├── main/
│   │   ├── java/
│   │   │   └── com/comandadigital/comanda_digital_api/
│   │   │       ├── configuration/
│   │   │       ├── controller/
│   │   │       ├── entity/
│   │   │       ├── exception/
│   │   │       ├── repository/
│   │   │       ├── security/
│   │   │       └── service/
│   │   │
│   │   └── resources/
│   │       └── application.properties
│   │
│   └── test/
│       ├── java/
│       └── resources/
│
├── db/
├── .gitignore
├── mvnw
├── mvnw.cmd
├── pom.xml
└── README.md
```

### Responsabilidade das camadas

| Camada | Responsabilidade |
|---|---|
| Controller | Receber requisições HTTP e retornar respostas |
| Service | Implementar as regras de negócio |
| Repository | Realizar operações no banco de dados |
| Entity | Representar as entidades persistidas |
| DTO | Transportar dados entre as camadas e a API |
| Security | Gerenciar autenticação e autorização |
| Configuration | Centralizar configurações da aplicação |

O backend segue o fluxo:

`Controller → Service → Repository → PostgreSQL`

## 🔄 Integração entre frontend e backend

A comunicação entre as duas partes é realizada por meio de uma API REST.

O frontend utiliza JavaScript para enviar requisições HTTP ao backend. A API processa as solicitações, aplica as regras de negócio e consulta ou modifica os dados armazenados no PostgreSQL.

As operações protegidas exigem um token JWT válido, enviado no cabeçalho:

```http
Authorization: Bearer SEU_TOKEN
```

## 🔑 Controle de acesso

O sistema possui dois perfis de usuário:

| Funcionalidade | ADMIN | FUNCIONARIO |
|---|:---:|:---:|
| Gerenciar produtos | ✅ | ✅ |
| Gerenciar pedidos | ✅ | ✅ |
| Consultar pedidos | ✅ | ✅ |
| Finalizar pedidos | ✅ | ✅ |
| Cadastrar usuários | ✅ | ❌ |
| Listar usuários | ✅ | ❌ |
| Consultar usuários | ✅ | ❌ |
| Excluir usuários | ✅ | ❌ |
| Editar a própria conta | ✅ | ✅ |

A edição de usuários é restrita à própria conta autenticada, inclusive para administradores.

## 🌐 Principais endpoints da API

### Autenticação

| Método | Endpoint | Descrição |
|---|---|---|
| POST | `/auth/login` | Realizar login e obter token JWT |

### Produtos

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/produto` | Listar produtos |
| POST | `/api/produto` | Cadastrar produto |
| PUT | `/api/produto/{id}` | Editar produto |
| DELETE | `/api/produto/{id}` | Excluir produto |

### Pedidos

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/pedido` | Listar pedidos |
| GET | `/api/pedido?numeroMesa=5` | Filtrar pedidos por mesa |
| POST | `/api/pedido` | Cadastrar pedido |
| PUT | `/api/pedido/{id}` | Editar pedido |
| PATCH | `/api/pedido/{id}/finalizar` | Finalizar pedido |
| DELETE | `/api/pedido/{id}` | Excluir pedido |

As operações de edição, finalização e exclusão de pedidos utilizam o cabeçalho `X-Pedido-Versao` para validar a versão do pedido.

### Usuários

| Método | Endpoint | Descrição |
|---|---|---|
| GET | `/api/usuario` | Listar usuários |
| POST | `/api/usuario` | Cadastrar usuário |
| GET | `/api/usuario/{id}` | Consultar usuário |
| PUT | `/api/usuario/{id}` | Editar usuário |
| DELETE | `/api/usuario/{id}` | Excluir usuário |

As permissões de cada endpoint são controladas pelo Spring Security.

## 🗄️ Banco de dados

O PostgreSQL é utilizado como banco de dados relacional da aplicação.

As principais entidades são:

- **Usuario:** armazena os dados dos usuários e suas credenciais.
- **Produto:** armazena os produtos cadastrados, incluindo nome e preço.
- **Pedido:** representa os pedidos associados às mesas, contendo status, usuário responsável, horários e valor total.
- **ItemPedido:** representa os produtos associados a cada pedido, incluindo quantidade e preço unitário.

O relacionamento entre pedidos e itens permite que um pedido possua vários produtos.

O sistema utiliza `@Version` para controle de concorrência otimista e validações para preservar a integridade das informações.

## 🚀 Como executar o projeto

### Pré-requisitos

- Java JDK 21.
- PostgreSQL.
- Git.
- Navegador atualizado.

O Maven não precisa ser instalado globalmente, pois o projeto possui Maven Wrapper.

### 1. Clonar o repositório

```bash
git clone https://github.com/FabioHenriqued/Sistema-de-Comanda-Digital.git
```

### 2. Acessar a pasta do projeto

```bash
cd Sistema-de-Comanda-Digital
```

### 3. Configurar o banco de dados

Crie um banco de dados PostgreSQL para a aplicação.

```sql
CREATE DATABASE comanda_digital;
```

Configure as variáveis de ambiente utilizadas pelo backend:

| Variável | Descrição |
|---|---|
| `DB_URL` | URL JDBC do PostgreSQL |
| `DB_USERNAME` | Usuário do banco |
| `DB_PASSWORD` | Senha do banco |
| `JWT_SECRET` | Chave secreta utilizada na assinatura dos tokens JWT |

Exemplo de configuração no Linux:

```bash
export DB_URL="jdbc:postgresql://localhost:5432/comanda_digital"
export DB_USERNAME="postgres"
export DB_PASSWORD="sua_senha"
export JWT_SECRET="sua_chave_secreta"
```

A chave JWT deve ser forte e mantida em segredo. Ela pode ser gerada com:

```bash
openssl rand -base64 32
```

**Importante:** o Spring Boot não carrega arquivos `.env` automaticamente. As variáveis precisam ser exportadas no ambiente ou disponibilizadas por um mecanismo de configuração local.

Nunca envie senhas ou chaves secretas para o GitHub.

O Hibernate está configurado com `ddl-auto=validate`, portanto o banco precisa possuir a estrutura esperada pela aplicação antes da inicialização.

### 4. Executar o backend
Protótipo: https://comanda-digital-prototipo.netlify.app/

Linux:

```bash
./mvnw spring-boot:run
```

Windows:

```powershell
.\mvnw.cmd spring-boot:run
```

Após a inicialização, o backend estará disponível, por padrão, em:

```text
http://localhost:8080
```

### 5. Executar o frontend

O frontend deve ser servido por um servidor HTTP local, como o Live Server durante o desenvolvimento.

Não é recomendado abrir diretamente o arquivo HTML pelo endereço `file://`, pois isso pode interferir na comunicação com a API.

Configure o endereço da API no frontend de acordo com o ambiente em que a aplicação estiver sendo executada.

## 🧪 Testes

O projeto possui estrutura de testes automatizados.

Para executar os testes do backend:

Linux:

```bash
./mvnw test
```

Windows:

```powershell
.\mvnw.cmd test
```

## 🏠 Implantação em rede local

A implantação planejada é destinada ao uso dentro do próprio estabelecimento, utilizando a mesma rede Wi-Fi.

```text
          Rede Wi-Fi
              |
      -----------------
      |               |
   Celular 1       Celular 2
      |               |
      -----------------
              |
       Notebook servidor
              |
      ---------------------
      |         |         |
   Frontend  Backend  PostgreSQL
```

O notebook será responsável por executar o frontend, a API e o banco de dados.

Os celulares acessarão o sistema pelo navegador, utilizando o endereço IP local do notebook.

Para que o acesso funcione, o notebook deverá permanecer ligado e conectado à rede Wi-Fi durante o funcionamento do estabelecimento.

## 🐳 Docker

A utilização de Docker e Docker Compose está prevista como uma melhoria para facilitar a implantação e a execução dos serviços em outros computadores.

A proposta é executar frontend, backend e PostgreSQL em containers separados, com persistência dos dados do banco por meio de volumes Docker.

**Observação:** a configuração de Docker Compose ainda precisa ser implementada no repositório. Portanto, as instruções de execução apresentadas nesta versão utilizam a configuração convencional do projeto.

## 🔒 Segurança

O sistema utiliza:

- Spring Security para autenticação e autorização.
- JWT para autenticação das requisições.
- BCrypt para proteção das senhas.
- Controle de acesso baseado em perfis.
- Validação da identidade do usuário autenticado.
- Variáveis de ambiente para informações sensíveis.
- Controle de concorrência otimista para pedidos.

A chave JWT deve permanecer privada e não deve ser armazenada diretamente no código-fonte ou enviada ao repositório.

## 🎯 Objetivo do projeto

O projeto foi desenvolvido com o propósito de aplicar conhecimentos de desenvolvimento de software, programação orientada a objetos, desenvolvimento web, construção de APIs REST, segurança da informação e persistência de dados.

Além do objetivo acadêmico, a aplicação busca oferecer uma solução prática para digitalizar o gerenciamento de pedidos de um estabelecimento.

## 👥 Equipe

| Integrante | GitHub |
|---|---|
| Fábio Henrique Duarte de Oliveira | [@FabioHenriqued](https://github.com/FabioHenriqued) |
| Venancio Borges Neto | [@venancioborges](https://github.com/venancioborges) |
| Ennio Ryan Alexandre Bobô | [@ennioryan](https://github.com/ennioryan) |

---

<p align="center">
  Desenvolvido com ☕ e dedicação.
</p>
