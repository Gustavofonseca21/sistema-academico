const chaves = {
    alunos: "academico_alunos",
    cursos: "academico_cursos",
    matriculas: "academico_matriculas",
    usuarios: "academico_usuarios"
};

function salvarLista(tipo, lista) {
    localStorage.setItem(chaves[tipo], JSON.stringify(lista));
}

function carregarLista(tipo) {
    const texto = localStorage.getItem(chaves[tipo]);

    if (texto === null) {
        salvarLista(tipo, dadosIniciais[tipo]);
        return JSON.parse(JSON.stringify(dadosIniciais[tipo]));
    }

    const lista = JSON.parse(texto);

    if (!Array.isArray(lista)) {
        throw new Error(`Os dados salvos em ${chaves[tipo]} são inválidos.`);
    }

    return lista;
}

function carregarSistema() {
    return {
        alunos: carregarLista("alunos"),
        cursos: carregarLista("cursos"),
        matriculas: carregarLista("matriculas"),
        usuarios: carregarLista("usuarios")
    };
}