const session = require('express-session');
const bcrypt = require('bcrypt');
const { hash } = require('./helper');

const sessionMiddleware = session({
    secret: '5e3b4d7c6a19c0a1f0d91b5a9d6a8c2f2d3a1c7b8f9e4d6a5c3b2f1a9d8c7b6e4a2f1c3b5d7e9a0c6b8d4f2a1c3e5d7f',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false,
        maxAge: 24 * 60 * 60 * 1000,
    },
});

function loginRoute(pool) {
    return async (req, res) => {
        const { username, password } = req.body;
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                error: 'Username and password required'
            });
        }
        try {
            const [rows] = await pool.query(
                'SELECT * FROM users WHERE username = ?',
                [username]
            );
            if (rows.length === 0) {
                return res.status(401).json({
                    success: false,
                    error: 'Invalid Credentials'
                });
            }
            const user = rows[0];
            const match = await bcrypt.compare(password, user.password);
            if (!match) {
                return res.status(401).json({
                    success: false,
                    error: 'Invalid Credentials'
                });
            }
            req.session.user = {
                id: user.id,
                username: user.username,
                role: user.role
            };
            res.json({
                success: true,
                data: {
                    username: user.username
                }
            });
        } catch (err) {
            console.error('Login error:', err.message);
            res.status(500).json({
                success: false,
                error: 'Internal Server Error'
            });
        }
    };
}

function logoutRoute(req, res) {
    req.session.destroy(() => {
        res.json({
            success: true
        });
    });
}

function requireAuth(req, res, next) {
    if (!req.session.user) {
        return res.status(401).json({
            success: false,
            error: 'Authentication required'
        });
    }
    next();
}

function requireRole(minRole) {
    const hierarchy = { viewer: 1, analyst: 2, admin: 3 };
    return (req, res, next) => {
        const userRole = req.session.user.role;
        if (hierarchy[userRole] < hierarchy[minRole]) {
            return res.status(403).json({
                success: false,
                error: 'Insufficient permissions'
            });
        }
        next();
    }
}
module.exports = {
    sessionMiddleware,
    loginRoute,
    logoutRoute,
    requireAuth,
    requireRole,
};