const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

const SECRET_KEY = 'servicehub_secreto_2026';

const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',      
    password: 'azareobeza', // Insira a sua senha do MySQL aqui
    database: 'servicehub'
});

db.connect((err) => {
    if (err) {
        console.error('Erro crítico ao conectar ao MySQL:', err);
    } else {
        console.log('Conectado ao MySQL com sucesso!');
        criarAdminPadrao();
    }
});

async function criarAdminPadrao() {
    db.query('SELECT id FROM usuarios WHERE perfil = "ADM"', async (err, results) => {
        if (err) return console.error('Erro ao verificar ADM no banco:', err);
        
        if (results.length === 0) {
            const hash = await bcrypt.hash('admin123', 10);
            db.query('INSERT INTO usuarios (email, senha, perfil, cliente_id) VALUES (?, ?, ?, NULL)', 
            ['admin@servicehub.com', hash, 'ADM'], (errInsert) => {
                if (errInsert) console.error('Erro ao criar conta ADM:', errInsert);
                else console.log('⭐ CONTA ADM RECRIADA -> E-mail: admin@servicehub.com | Senha: admin123');
            });
        }
    });
}

function verificarToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    if (!authHeader) return res.status(403).json({ error: 'Acesso negado.' });

    const token = authHeader.split(' ')[1];
    jwt.verify(token, SECRET_KEY, (err, decoded) => {
        if (err) return res.status(401).json({ error: 'Sessão inválida.' });
        req.user = decoded;
        next();
    });
}

app.post('/api/login', (req, res) => {
    const { email, senha } = req.body;
    db.query('SELECT * FROM usuarios WHERE email = ?', [email], async (err, results) => {
        if (err || results.length === 0) return res.status(401).json({ error: 'Utilizador não encontrado.' });
        
        const usuario = results[0];
        const senhaValida = await bcrypt.compare(senha, usuario.senha);
        
        if (!senhaValida) return res.status(401).json({ error: 'Senha incorreta.' });

        const token = jwt.sign({ id: usuario.id, perfil: usuario.perfil, cliente_id: usuario.cliente_id }, SECRET_KEY, { expiresIn: '8h' });
        res.json({ token, perfil: usuario.perfil });
    });
});

app.post('/api/registrar', (req, res) => {
    const { nome, cpf, email, senha } = req.body;

    db.query('SELECT id FROM usuarios WHERE email = ?', [email], (err, resultUser) => {
        if (err) return res.status(500).json({ error: 'Erro de comunicação interna.' });
        if (resultUser.length > 0) return res.status(400).json({ error: 'Este e-mail já está em uso.' });

        db.query('SELECT id FROM clientes WHERE cpf = ?', [cpf], async (err, resultCliente) => {
            if (err) return res.status(500).json({ error: 'Erro ao validar o CPF.' });

            let clienteId;

            if (resultCliente.length > 0) {
                clienteId = resultCliente[0].id;
                
                db.query('SELECT id FROM usuarios WHERE cliente_id = ?', [clienteId], async (err, checkVinc) => {
                    if (err) return res.status(500).json({ error: 'Erro de vinculação.' });
                    if (checkVinc.length > 0) return res.status(400).json({ error: 'Já existe uma conta vinculada a este CPF.' });
                    criarUsuario(clienteId);
                });
            } else {
                db.query('INSERT INTO clientes (nome, cpf, email, telefone, endereco) VALUES (?, ?, ?, ?, ?)',
                [nome, cpf, email, 'Não informado', 'Não informado'], (err, resultInsert) => {
                    if (err) return res.status(500).json({ error: 'Erro ao criar registo de cliente.' });
                    clienteId = resultInsert.insertId;
                    criarUsuario(clienteId);
                });
            }

            async function criarUsuario(idDoCliente) {
                try {
                    const hash = await bcrypt.hash(senha, 10);
                    db.query('INSERT INTO usuarios (email, senha, perfil, cliente_id) VALUES (?, ?, ?, ?)',
                        [email, hash, 'CLIENTE', idDoCliente],
                        (err) => {
                            if (err) return res.status(500).json({ error: 'Erro ao gerar o acesso.' });
                            res.json({ mensagem: 'Conta criada com sucesso!' });
                        }
                    );
                } catch (hashError) {
                    res.status(500).json({ error: 'Erro de segurança.' });
                }
            }
        });
    });
});

app.get('/api/clientes', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    db.query('SELECT * FROM clientes ORDER BY id DESC', (err, results) => res.json(results));
});

app.post('/api/clientes', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    const { nome, cpf, telefone, email, endereco } = req.body;
    db.query('INSERT INTO clientes (nome, cpf, telefone, email, endereco) VALUES (?, ?, ?, ?, ?)',
        [nome, cpf, telefone, email, endereco],
        (err, results) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: results.insertId, mensagem: 'Cliente criado com sucesso!' });
        }
    );
});

app.get('/api/clientes/:id', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    db.query('SELECT * FROM clientes WHERE id = ?', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results[0] || {});
    });
});

app.put('/api/clientes/:id', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    const { nome, cpf, telefone, email, endereco } = req.body;
    db.query('UPDATE clientes SET nome = ?, cpf = ?, telefone = ?, email = ?, endereco = ? WHERE id = ?',
        [nome, cpf, telefone, email, endereco, req.params.id],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ mensagem: 'Cliente atualizado com sucesso!' });
        }
    );
});

app.get('/api/os', verificarToken, (req, res) => {
    let query = `SELECT os.*, c.nome as cliente_nome FROM ordens_servico os JOIN clientes c ON os.cliente_id = c.id ORDER BY os.id DESC`;
    let params = [];
    if (req.user.perfil === 'CLIENTE') {
        query = `SELECT os.*, c.nome as cliente_nome FROM ordens_servico os JOIN clientes c ON os.cliente_id = c.id WHERE os.cliente_id = ? ORDER BY os.id DESC`;
        params = [req.user.cliente_id];
    }
    db.query(query, params, (err, results) => res.json(results));
});

app.post('/api/os', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    const { numero, cliente_id, equipamento, problema } = req.body;
    const data_abertura = new Date().toISOString().split('T')[0];
    db.query('INSERT INTO ordens_servico (numero, cliente_id, equipamento, problema, status, data_abertura) VALUES (?, ?, ?, ?, ?, ?)',
        [numero, cliente_id, equipamento, problema, 'Aberta', data_abertura],
        (err, results) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: results.insertId, mensagem: 'Ordem de serviço criada com sucesso!' });
        }
    );
});

app.put('/api/os/:id', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    const { status, resolucao } = req.body;
    db.query('UPDATE ordens_servico SET status = ?, resolucao = ? WHERE id = ?',
        [status, resolucao, req.params.id],
        (err) => res.json({ mensagem: 'OS atualizada' })
    );
});
// ==========================================
// ROTAS DO MÓDULO FINANCEIRO E ORÇAMENTOS
// ==========================================

app.post('/api/os/:id/orcamento', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    
    const { descricao, tipo, quantidade, valor_unitario } = req.body;
    
    db.query('INSERT INTO orcamentos (os_id, descricao, tipo, quantidade, valor_unitario) VALUES (?, ?, ?, ?, ?)',
        [req.params.id, descricao, tipo, quantidade, valor_unitario],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ mensagem: 'Item adicionado ao orçamento com sucesso!' });
        }
    );
});

app.get('/api/os/:id/orcamento', verificarToken, (req, res) => {
    db.query('SELECT * FROM orcamentos WHERE os_id = ? ORDER BY adicionado_em ASC', [req.params.id], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

app.post('/api/financeiro', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    
    const { os_id, tipo, descricao, valor, data_transacao, forma_pagamento } = req.body;
    const id_os = os_id ? os_id : null; 

    db.query('INSERT INTO transacoes_financeiras (os_id, tipo, descricao, valor, data_transacao, forma_pagamento) VALUES (?, ?, ?, ?, ?, ?)',
        [id_os, tipo, descricao, valor, data_transacao, forma_pagamento],
        (err) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ mensagem: 'Transação financeira registada!' });
        }
    );
});

app.get('/api/financeiro/resumo', verificarToken, (req, res) => {
    if (req.user.perfil !== 'ADM') return res.status(403).json({ error: 'Sem permissão.' });
    
    const query = `
        SELECT 
            SUM(CASE WHEN tipo = 'Receita' THEN valor ELSE 0 END) AS total_receitas,
            SUM(CASE WHEN tipo = 'Despesa' THEN valor ELSE 0 END) AS total_despesas
        FROM transacoes_financeiras
        WHERE MONTH(data_transacao) = MONTH(CURRENT_DATE()) 
        AND YEAR(data_transacao) = YEAR(CURRENT_DATE())
    `;
    
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        
        const resumo = results[0];
        const receitas = parseFloat(resumo.total_receitas) || 0;
        const despesas = parseFloat(resumo.total_despesas) || 0;
        
        res.json({
            receitas: receitas,
            despesas: despesas,
            saldo: receitas - despesas
        });
    });
});
app.listen(3000, () => console.log('⚡ Servidor ServiceHub ONLINE na porta 3000'));