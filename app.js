const express = require("express");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const app = express();
const PORT = 8080;

// Middleware
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// Set the view engine to EJS
app.set('view engine', 'ejs');

// Set the directory where templates are located
app.set('views', './views');

// Conexão com o banco de dados
const db = new sqlite3.Database("./database.db");

db.run(`
CREATE TABLE if not exists participante (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  email TEXT NOT NULL
);
`);

db.run(`
CREATE TABLE if not exists palestra (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    titulo TEXT NOT NULL,
    palestrante TEXT NOT NULL,
    horario TEXT NOT NULL);
`);
db.run(`CREATE TABLE if not exists inscricao(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  id_participante INTEGER NOT NULL,
  id_palestra INTEGER NOT NULL,
  data TEXT NOT NULL,
  foreign key (id_participante) references participante(id),
  foreign key (id_palestra) references palestra(id)
)`);

db.run(`PRAGMA foreign_keys = on;`);

// Rota para cadastrar participante
app.post("/api/participante", (req, res) => {
  const { nome, email} = req.body;
  if (!nome || !email) {
    return res.status(400).json({ error: "Nome e email são obrigatórios" });
  }

  const stmt = db.prepare("INSERT INTO participante (nome, email) VALUES (?, ?)");
  stmt.run(nome, email, function (err) {
    if (err) {
      return res.status(500).json({ error: "Erro ao inserir participante" });
    }
    res.json({ id: this.lastID, nome, email });
  });
  stmt.finalize();
});

app.get("/api/inscricao", (req, res) => {
  const filtro = req.query.nome ? `%${req.query.nome}%` : "%";
  let sql = `
    SELECT i.id, p.id, pa.id, data_inscrição, pa.titulo, p.nome
    FROM inscricao i
    LEFT JOIN participante p
    ON  p.id = i.id_participante
    LEFT JOIN palestra pa
    ON i.id_palestra = pa.id
    WHERE data LIKE ? ORDER BY p.id DESC
  ` ;
  db.all(
    sql,
    [filtro],
    (err, rows) => {
      if (err) {
        console.log(err);
        return res.status(500).json({ error: "Erro ao consultar inscrição" });
      }
      res.json(rows);
    }
  );
});

app.post("/api/inscricao", (req, res) => {
  const { id_participante, id_palestra, data_inscrição } = req.body;
  if (!id_participante || !id_palestra || !data_inscrição) {
    return res.status(400).json({ error: "Nome e email são obrigatórios" });
  }

  const stmt = db.prepare("INSERT INTO inscricao (id_participante, id_palestra, data_inscrição) VALUES (?,?,?)");
  stmt.run(id_participante, id_palestra, data_inscrição, function (err) {
    if (err) {
      console.log(err);
      return res.status(500).json({ error: "Erro ao inserir participante" });
    }
    res.json({ id: this.lastID, id_participante, id_palestra, data_inscrição });
  });
  stmt.finalize();
});


// Rota para listar participante (com filtro opcional por nome)
app.get("/api/participante", (req, res) => {
  const filtro = req.query.nome ? `%${req.query.nome}%` : "%";
  let sql = `
    SELECT p.id, p.nome, p.email
    FROM participante p
    LEFT JOIN inscricao i
    ON i.id_participante = p.id
    LEFT JOIN palestra pa
    ON i.id_palestra = pa.id
    WHERE p.nome LIKE ? ORDER BY p.id DESC
  ` ;
  db.all(
    sql,
    [filtro],
    (err, rows) => {
      if (err) {
        console.log(err);
        return res.status(500).json({ error: "Erro ao consultar participante" });
      }
      res.json(rows);
    }
  );
});

app.delete("/api/participante/:id", (req, res) => {
    const { id } = req.params;
    db.run("DELETE FROM participante WHERE id = ?", [id], function (err) {
    if (err) {
      return res.status(500).json({ error: "Erro ao deletar participante" });
    }
    res.json({ deleted: this.changes > 0 });
    });
});

app.put("/api/participante/:id", (req, res) => {
    const { id } = req.params;
    const {nome, email} = req.body;
    db.run("UPDATE participante SET nome = ?, email = ? WHERE id = ?", [nome, email, id], function (err) {
    if (err) {
      return res.status(500).json({ error: "Erro ao atualizar participante" });
    }
    res.json({ updated: this.changes > 0 });
    });
});

// Rota para cadastrar palestras
app.post("/api/palestra", (req, res) => {
  const { titulo, palestrante, horario } = req.body;
  if (!titulo || !palestrante || !horario) {
    return res.status(400).json({ error: "Título, palestrante e horário são obrigatório" });
  }

  const stmt = db.prepare("INSERT INTO palestra (titulo, palestrante, horario) VALUES (?,?,?)");
  stmt.run(titulo,palestrante, horario, function (err) {
    if (err) {
      console.log(err);
      return res.status(500).json({ error: "Erro ao inserir palestra" });
    }
    res.json({ id: this.lastID, titulo });
  });
  stmt.finalize();
});

// Rota para listar paletras (com filtro opcional por titulo)
app.get("/api/palestra", (req, res) => {
  const filtro = req.query.titulo ? `%${req.query.titulo}%` : "%";
  db.all(
    `SELECT pa.id, pa.titulo, pa.palestrante, pa.horario
    FROM palestra pa
    LEFT JOIN inscricao i
    ON i.id_palestra = pa.id
    LEFT JOIN participante p on p.id = i.id_participante 
    WHERE pa.titulo LIKE ?
    GROUP BY pa.id 
    ORDER BY pa.id DESC    
    `,
    [filtro],
    (err, rows) => {
      if (err) {
        console.log(err);
        return res.status(500).json({ error: "Erro ao consultar palestras" });
      }
      res.json(rows);
    }
  );
});

app.delete("/api/palestra/:id", (req, res) => {
    const { id } = req.params;
    db.run("DELETE FROM palestra WHERE id = ?", [id], function (err) {
    if (err) {
      return res.status(500).json({ error: "Erro ao deletar palestra" });
    }
    res.json({ deleted: this.changes > 0 });
    });
});

app.put("/api/palestra/:id", (req, res) => {
    const { id } = req.params;
    const { titulo, palestrante, horario } = req.body;
    db.run("UPDATE palestra SET titulo = ?, palestrante = ?, horario = ? WHERE id = ?", [titulo, palestrante, horario, id], function (err) {
    if (err) {
      return res.status(500).json({ error: "Erro ao atualizar palestra" });
    }
    res.json({ updated: this.changes > 0 });
    });
});

// Inicia servidor
app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
