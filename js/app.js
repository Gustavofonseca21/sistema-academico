function iniciarSistema() {
    const principal = document.querySelector("main");
    if (!principal) return;

    let sistema;

    try {
        sistema = carregarSistema();
    } catch (erro) {
        principal.textContent = "Não foi possível carregar os dados do navegador.";
        console.error(erro);
        return;
    }

    principal.innerHTML = `
        <section class="painel" id="dashboard">
            <h2>Indicadores acadêmicos</h2>
            <dl class="indicadores">
                <div><dt>Alunos</dt><dd id="total-alunos"></dd></div>
                <div><dt>Cursos</dt><dd id="total-cursos"></dd></div>
                <div><dt>Matrículas</dt><dd id="total-matriculas"></dd></div>
                <div><dt>Usuários</dt><dd id="total-usuarios"></dd></div>
            </dl>
        </section>

        <section class="painel" id="cadastro">
            <h2>Cadastrar aluno</h2>
            <form id="form-aluno" class="linha">
                <label>Nome
                    <input name="nome" required maxlength="100">
                </label>
                <label>E-mail
                    <input name="email" type="email" required maxlength="150">
                </label>
                <label>Status
                    <select name="status">
                        <option>Ativo</option>
                        <option>Inativo</option>
                    </select>
                </label>
                <button type="submit">Cadastrar</button>
            </form>
            <p id="mensagem" role="status"></p>
        </section>

        <section class="painel" id="alunos">
            <h2>Alunos cadastrados</h2>
            <div class="linha">
                <label>Buscar por nome
                    <input id="busca" type="search">
                </label>
                <label>Filtrar por status
                    <select id="filtro">
                        <option value="">Todos</option>
                        <option>Ativo</option>
                        <option>Inativo</option>
                    </select>
                </label>
            </div>
            <div class="tabela">
                <table>
                    <thead>
                        <tr><th>Nome</th><th>Status</th><th>Ações</th></tr>
                    </thead>
                    <tbody id="lista-alunos"></tbody>
                </table>
            </div>
            <p id="lista-vazia" hidden>Nenhum aluno encontrado.</p>
        </section>

        <section class="painel">
            <h2>Registros acadêmicos</h2>
            <details id="cursos">
                <summary>Cursos</summary><ul id="lista-cursos"></ul>
            </details>
            <details id="matriculas">
                <summary>Matrículas</summary><ul id="lista-matriculas"></ul>
            </details>
            <details id="usuarios">
                <summary>Usuários</summary><ul id="lista-usuarios"></ul>
            </details>
        </section>

        <section class="painel" id="avisos">
            <h2>Avisos</h2>
            <p>Matrículas abertas até sexta-feira.</p>
        </section>

        <dialog id="detalhes-aluno" aria-labelledby="titulo-detalhes">
            <h2 id="titulo-detalhes">Detalhes do aluno</h2>
            <p id="detalhe-nome"></p>
            <p id="detalhe-email"></p>
            <p id="detalhe-status"></p>
            <p id="detalhe-cursos"></p>
            <form method="dialog"><button>Fechar</button></form>
        </dialog>
    `;

    const porId = (id) => document.getElementById(id);
    const formulario = porId("form-aluno");
    const busca = porId("busca");
    const filtro = porId("filtro");

    function normalizar(texto) {
        return texto.normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toLowerCase();
    }

    function nomeCurso(id) {
        return sistema.cursos.find(curso => curso.id === id)?.nome
            ?? "Curso não localizado";
    }

    function mostrarDetalhes(aluno) {
        const cursos = sistema.matriculas
            .filter(matricula => matricula.alunoId === aluno.id)
            .map(matricula => nomeCurso(matricula.cursoId));

        porId("detalhe-nome").textContent = `Nome: ${aluno.nome}`;
        porId("detalhe-email").textContent = `E-mail: ${aluno.email}`;
        porId("detalhe-status").textContent = `Status: ${aluno.status}`;
        porId("detalhe-cursos").textContent =
            `Cursos: ${cursos.join(", ") || "Sem matrícula"}`;
        porId("detalhes-aluno").showModal();
    }

    function criarBotao(texto, acao, classe = "") {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.textContent = texto;
        botao.className = classe;
        botao.addEventListener("click", acao);
        return botao;
    }

    function gravarAlunos(alunos, mensagem) {
        try {
            salvarLista("alunos", alunos);
        } catch (erro) {
            porId("mensagem").textContent = "Não foi possível salvar a alteração.";
            console.error(erro);
            return false;
        }

        sistema.alunos = alunos;
        atualizarTela();
        porId("mensagem").textContent = mensagem;
        return true;
    }

    function alterarStatus(aluno) {
        const status = aluno.status === "Ativo" ? "Inativo" : "Ativo";
        const alunos = sistema.alunos.map(item =>
            item.id === aluno.id ? { ...item, status } : item
        );

        gravarAlunos(alunos, `Status de ${aluno.nome} alterado para ${status}.`);
    }

    function removerAluno(aluno) {
        if (!confirm(`Remover ${aluno.nome} e suas matrículas?`)) return;

        const alunos = sistema.alunos.filter(item => item.id !== aluno.id);
        const matriculas = sistema.matriculas.filter(item => item.alunoId !== aluno.id);

        // Grava as matrículas primeiro para evitar referências a um aluno removido.
        try {
            salvarLista("matriculas", matriculas);
            sistema.matriculas = matriculas;
            atualizarTela();
        } catch (erro) {
            porId("mensagem").textContent = "Não foi possível atualizar as matrículas.";
            console.error(erro);
            return;
        }

        gravarAlunos(alunos, `${aluno.nome} foi removido.`);
    }

    function mostrarAlunos() {
        const corpo = porId("lista-alunos");
        const termo = normalizar(busca.value);
        const alunos = sistema.alunos.filter(aluno =>
            normalizar(aluno.nome).includes(termo) &&
            (!filtro.value || aluno.status === filtro.value)
        );

        corpo.replaceChildren();
        porId("lista-vazia").hidden = alunos.length > 0;

        for (const aluno of alunos) {
            const linha = corpo.insertRow();
            linha.insertCell().textContent = aluno.nome;
            linha.insertCell().textContent = aluno.status;

            const acoes = document.createElement("div");
            acoes.className = "acoes";
            acoes.append(
                criarBotao("Detalhes", () => mostrarDetalhes(aluno)),
                criarBotao(
                    aluno.status === "Ativo" ? "Desativar" : "Ativar",
                    () => alterarStatus(aluno)
                ),
                criarBotao("Remover", () => removerAluno(aluno), "remover")
            );
            linha.insertCell().append(acoes);
        }
    }

    function preencherLista(id, textos) {
        const lista = porId(id);
        lista.replaceChildren();

        for (const texto of textos.length ? textos : ["Nenhum registro."]) {
            const item = document.createElement("li");
            item.textContent = texto;
            lista.append(item);
        }
    }

    function atualizarTela() {
        for (const tipo of Object.keys(chaves)) {
            porId(`total-${tipo}`).textContent = sistema[tipo].length;
        }

        mostrarAlunos();
        preencherLista("lista-cursos", sistema.cursos.map(curso => curso.nome));
        preencherLista("lista-usuarios", sistema.usuarios.map(usuario =>
            `${usuario.nome} — ${usuario.perfil}`
        ));
        preencherLista("lista-matriculas", sistema.matriculas.map(matricula => {
            const aluno = sistema.alunos.find(item => item.id === matricula.alunoId);
            return `${aluno?.nome ?? "Aluno não localizado"} — ${nomeCurso(matricula.cursoId)}`;
        }));
    }

    formulario.addEventListener("submit", evento => {
        evento.preventDefault();

        const campos = new FormData(formulario);
        const nome = campos.get("nome").trim();
        const email = campos.get("email").trim().toLowerCase();

        if (!nome) {
            porId("mensagem").textContent = "Digite o nome do aluno.";
            formulario.elements.nome.focus();
            return;
        }

        if (sistema.alunos.some(aluno => aluno.email.toLowerCase() === email)) {
            porId("mensagem").textContent = "Já existe um aluno com esse e-mail.";
            return;
        }

        const aluno = {
            id: crypto.randomUUID(),
            nome,
            email,
            status: campos.get("status")
        };

        if (gravarAlunos([...sistema.alunos, aluno], `${nome} cadastrado com sucesso.`)) {
            formulario.reset();
            busca.value = "";
            filtro.value = "";
            mostrarAlunos();
        }
    });

    busca.addEventListener("input", mostrarAlunos);
    filtro.addEventListener("change", mostrarAlunos);
    atualizarTela();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarSistema);
} else {
    iniciarSistema();
}