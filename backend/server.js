const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const DADOS_INICIAIS = require('./dados-iniciais');

const app = express();
const PORT = 3000;
const CATEGORIAS = ['doce', 'salgado', 'bebida'];
const STATUS = ['pendente', 'aprovada'];

app.use(cors());
app.use(express.json());

const db = new sqlite3.Database('./database.sqlite', (err) => {
  if (err) {
    console.error('Erro ao conectar ao banco:', err.message);
  } else {
    console.log('Conectado ao banco de dados SQLite.');
    criarTabela();
  }
});

// os ingredientes são guardados como texto JSON no banco
// e voltam para o front-end como lista (array)
function converterLinha(row) {
  return { ...row, ingredientes: JSON.parse(row.ingredientes) };
}

function criarTabela() {
  const sql = `
    CREATE TABLE IF NOT EXISTS receitas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nome TEXT NOT NULL,
      categoria TEXT NOT NULL,
      ingredientes TEXT NOT NULL,
      modoPreparo TEXT NOT NULL,
      tempoPreparo INTEGER NOT NULL,
      porcoes INTEGER NOT NULL,
      autor TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pendente',
      criadoEm TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `;

  db.run(sql, (err) => {
    if (err) {
      console.error('Erro ao criar tabela:', err.message);
    } else {
      inserirDadosIniciais();
    }
  });
}

function inserirDadosIniciais() {
  db.get('SELECT COUNT(*) AS total FROM receitas', (err, row) => {
    if (!err && row.total === 0) {
      const insert = `INSERT INTO receitas (nome, categoria, ingredientes, modoPreparo, tempoPreparo, porcoes, autor, status)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
      for (const r of DADOS_INICIAIS) {
        db.run(insert, [r.nome, r.categoria, JSON.stringify(r.ingredientes), r.modoPreparo, r.tempoPreparo, r.porcoes, r.autor, r.status]);
      }
      console.log('Receitas iniciais cadastradas!');
    }
  });
}

// confere os dados enviados pelo formulário (o front-end também valida,
// mas a API não pode confiar só nele)
function validarReceita(body) {
  const { nome, categoria, ingredientes, modoPreparo, tempoPreparo, porcoes, autor } = body;
  const erros = [];

  if (typeof nome !== 'string' || nome.trim().length < 3 || nome.trim().length > 80) {
    erros.push('O nome deve ter entre 3 e 80 caracteres.');
  }
  if (!CATEGORIAS.includes(categoria)) {
    erros.push('Categoria inválida.');
  }
  if (!Array.isArray(ingredientes) || ingredientes.length === 0 ||
      ingredientes.some((i) => typeof i !== 'string' || i.trim() === '')) {
    erros.push('Informe pelo menos um ingrediente.');
  }
  if (typeof modoPreparo !== 'string' || modoPreparo.trim().length < 10) {
    erros.push('O modo de preparo deve ter pelo menos 10 caracteres.');
  }
  if (!Number.isInteger(tempoPreparo) || tempoPreparo < 1 || tempoPreparo > 1440) {
    erros.push('O tempo de preparo deve ser um número inteiro entre 1 e 1440 minutos.');
  }
  if (!Number.isInteger(porcoes) || porcoes < 1 || porcoes > 100) {
    erros.push('As porções devem ser um número inteiro entre 1 e 100.');
  }
  if (typeof autor !== 'string' || autor.trim().length < 2 || autor.trim().length > 50) {
    erros.push('O nome do autor deve ter entre 2 e 50 caracteres.');
  }
  return erros;
}

// GET /api/receitas?status=aprovada&categoria=doce&nome=bolo
app.get('/api/receitas', (req, res) => {
  const status = req.query.status || 'aprovada';
  const { categoria, nome } = req.query;

  if (!STATUS.includes(status)) {
    return res.status(400).json({ mensagem: 'Status inválido.' });
  }

  let sql = 'SELECT * FROM receitas WHERE status = ?';
  const params = [status];

  if (categoria) {
    sql += ' AND categoria = ?';
    params.push(categoria);
  }
  if (nome) {
    sql += ' AND LOWER(nome) LIKE LOWER(?)';
    params.push(`%${nome}%`);
  }
  sql += ' ORDER BY nome';

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ erro: err.message });
    res.json(rows.map(converterLinha));
  });
});

app.get('/api/receitas/pendentes', (req, res) => {
  db.all("SELECT * FROM receitas WHERE status = 'pendente' ORDER BY nome", [], (err, rows) => {
    if (err) return res.status(500).json({ erro: err.message });
    res.json(rows.map(converterLinha));
  });
});

app.get('/api/receitas/:id', (req, res) => {
  const { id } = req.params;
  db.get('SELECT * FROM receitas WHERE id = ?', [id], (err, row) => {
    if (err) return res.status(500).json({ erro: err.message });
    if (!row) return res.status(404).json({ mensagem: 'Receita não encontrada.' });
    res.json(converterLinha(row));
  });
});

app.post('/api/receitas', (req, res) => {
  const erros = validarReceita(req.body);
  if (erros.length > 0) {
    return res.status(400).json({ mensagem: erros.join(' ') });
  }

  const { nome, categoria, ingredientes, modoPreparo, tempoPreparo, porcoes, autor } = req.body;
  const sql = `INSERT INTO receitas (nome, categoria, ingredientes, modoPreparo, tempoPreparo, porcoes, autor, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, 'pendente')`;
  const params = [nome.trim(), categoria, JSON.stringify(ingredientes.map((i) => i.trim())),
    modoPreparo.trim(), tempoPreparo, porcoes, autor.trim()];

  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ erro: err.message });
    db.get('SELECT * FROM receitas WHERE id = ?', [this.lastID], (err2, row) => {
      if (err2) return res.status(500).json({ erro: err2.message });
      res.status(201).json(converterLinha(row));
    });
  });
});

app.patch('/api/receitas/:id/aprovar', (req, res) => {
  const { id } = req.params;
  db.run("UPDATE receitas SET status = 'aprovada' WHERE id = ? AND status = 'pendente'", [id], function (err) {
    if (err) return res.status(500).json({ erro: err.message });
    if (this.changes === 0) return res.status(404).json({ mensagem: 'Receita pendente não encontrada.' });
    db.get('SELECT * FROM receitas WHERE id = ?', [id], (err2, row) => {
      if (err2) return res.status(500).json({ erro: err2.message });
      res.json(converterLinha(row));
    });
  });
});

app.delete('/api/receitas/:id', (req, res) => {
  const { id } = req.params;
  db.run('DELETE FROM receitas WHERE id = ?', [id], function (err) {
    if (err) return res.status(500).json({ erro: err.message });
    if (this.changes === 0) return res.status(404).json({ mensagem: 'Receita não encontrada.' });
    res.json({ mensagem: 'Receita recusada e removida.' });
  });
});

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
});
