const express = require('express');
const router = express.Router();
const { hash } = require('../helper');
const { requireAuth, requireRole } = require('../auth');
const pool = require('../db');

//Create
function createUser(pool) {
    return async (req, res) => {
        const { username, password, role } = req.body;
        if (!username || !password || !role) {
            return res.status(400).json({
                success: false,
                error: 'Username, password, and role required'
            });
        }
        try {
            const [rows] = await pool.query(
                'SELECT * FROM users WHERE username = ?',
                [username]
            );
            if (rows.length > 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Username already exists'
                });
            }
            const roleList = ['admin', 'analyst', 'viewer'];
            if (!roleList.includes(role)) {
                return res.status(400).json({
                    success: false,
                    error: 'Role must be [admin, analyst, viewer]'
                });
            }

            const hashedPassword = await hash(password);
            const [result] = await pool.query(
                'INSERT INTO users (username, password, role) VALUES (?, ?, ?)',
                [username, hashedPassword, role]
            );
            res.status(200).json({
                success: true,
                username: username,
                role: role
            });
        } catch (err) {
            console.error('Signup Error: ', err.message);
            res.status(500).json({
                success: false,
                error: 'Internal Server Error'
            });
        }
    };
}
//Read

function getUsers(pool) {
    return async (req, res) => {
        try {
            const [rows] = await pool.query(
                'SELECT * FROM users'
            );
            res.status(200).json({
                success: true,
                data: rows
            });
        }
        catch (err) {
            console.error('Get users error', err.message);
            res.status(500).json({
                success: false,
                error: 'Internal Server Error'
            });
        }
    };
}

//Update
function updateUser(pool) {
    return async (req, res) => {
        const id = parseInt(req.params.id);

        const { username, password, role } = req.body;
        if (!username || !password || !role) {
            return res.status(400).json({
                success: false,
                error: 'Username, password, and role required'
            });
        }
        try {
            const [rows] = await pool.query(
                'SELECT * FROM users WHERE username = ?',
                [username]
            );
            if (rows.length > 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Username already exists'
                });
            }
            const roleList = ['admin', 'analyst', 'viewer'];
            if (!roleList.includes(role)) {
                return res.status(400).json({
                    success: false,
                    error: 'Role must be [admin, analyst, viewer]'
                });
            }

            const hashedPassword = await hash(password);
            const [result] = await pool.query(
                'UPDATE users SET username = ?, password = ?, role = ? WHERE id = ?',
                [username, hashedPassword, role, id]
            );
            res.status(200).json({
                success: true,
                username: username,
                role: role
            });
        } catch (err) {
            console.error('Update Error: ', err.message);
            res.status(500).json({
                success: false,
                error: 'Internal Server Error'
            });
        }
    };
}
function deleteUser(pool) {
    return async (req, res) => {
        try {
            const id = parseInt(req.params.id);

            await pool.execute(
                'DELETE FROM users WHERE id = ?',
                [id]
            );

            res.status(200).send('Deleted');

        } catch (err) {
            console.error(err);
            res.status(500).send('DB error');
        }
    }
}
router.post('/', requireAuth, requireRole('admin'), createUser(pool));
router.get('/', requireAuth, requireRole('admin'), getUsers(pool));
router.post('/:id', requireAuth, requireRole('admin'), updateUser(pool));
router.delete('/:id', requireAuth, requireRole('admin'), deleteUser(pool));

module.exports = router;